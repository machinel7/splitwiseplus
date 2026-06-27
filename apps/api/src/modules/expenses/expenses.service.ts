import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { PrismaService } from '../../prisma/prisma.service';
import { GroupsService } from '../groups/groups.service';
import { CreateExpenseDto, SplitType, ShareInputDto } from './dto/create-expense.dto';

@Injectable()
export class ExpensesService {
  constructor(
    private prisma: PrismaService,
    private groupsService: GroupsService,
  ) {}

  async create(groupId: string, userId: string, dto: CreateExpenseDto) {
    await this.groupsService.assertMember(groupId, userId);

    const computedShares = this.computeShares(dto.amount, dto.splitType, dto.shares);

    const expense = await this.prisma.expense.create({
      data: {
        groupId,
        paidById: dto.paidById,
        description: dto.description,
        amount: dto.amount,
        category: dto.category || 'OTHER',
        splitType: dto.splitType,
        date: dto.date ? new Date(dto.date) : new Date(),
        shares: {
          create: computedShares.map((s) => ({
            userId: s.userId,
            amount: s.amount,
            percentage: s.percentage ?? null,
            shares: s.shares ?? null,
          })),
        },
      },
      include: {
        paidBy: { select: { id: true, name: true, avatarUrl: true } },
        shares: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
      },
    });

    return expense;
  }

  async findByGroup(
    groupId: string,
    userId: string,
    filters: { category?: string; from?: string; to?: string; paidById?: string },
  ) {
    await this.groupsService.assertMember(groupId, userId);

    const where: any = { groupId };
    if (filters.category) where.category = filters.category;
    if (filters.paidById) where.paidById = filters.paidById;
    if (filters.from || filters.to) {
      where.date = {};
      if (filters.from) where.date.gte = new Date(filters.from);
      if (filters.to) where.date.lte = new Date(filters.to);
    }

    return this.prisma.expense.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        paidBy: { select: { id: true, name: true, avatarUrl: true } },
        shares: { include: { user: { select: { id: true, name: true } } } },
      },
    });
  }

  async update(expenseId: string, userId: string, dto: Partial<CreateExpenseDto>) {
    const expense = await this.prisma.expense.findUnique({ where: { id: expenseId } });
    if (!expense) throw new NotFoundException('Despesa não encontrada');

    await this.groupsService.assertMember(expense.groupId, userId);

    if (dto.amount && dto.splitType && dto.shares) {
      const computedShares = this.computeShares(dto.amount, dto.splitType, dto.shares);

      await this.prisma.expenseShare.deleteMany({ where: { expenseId } });

      return this.prisma.expense.update({
        where: { id: expenseId },
        data: {
          description: dto.description,
          amount: dto.amount,
          category: dto.category,
          splitType: dto.splitType,
          date: dto.date ? new Date(dto.date) : undefined,
          paidById: dto.paidById,
          shares: {
            create: computedShares.map((s) => ({
              userId: s.userId,
              amount: s.amount,
              percentage: s.percentage ?? null,
              shares: s.shares ?? null,
            })),
          },
        },
        include: {
          paidBy: { select: { id: true, name: true, avatarUrl: true } },
          shares: { include: { user: { select: { id: true, name: true } } } },
        },
      });
    }

    return this.prisma.expense.update({
      where: { id: expenseId },
      data: {
        description: dto.description,
        category: dto.category,
        date: dto.date ? new Date(dto.date) : undefined,
      },
      include: {
        paidBy: { select: { id: true, name: true, avatarUrl: true } },
        shares: { include: { user: { select: { id: true, name: true } } } },
      },
    });
  }

  async delete(expenseId: string, userId: string) {
    const expense = await this.prisma.expense.findUnique({ where: { id: expenseId } });
    if (!expense) throw new NotFoundException('Despesa não encontrada');

    await this.groupsService.assertMember(expense.groupId, userId);

    return this.prisma.expense.delete({ where: { id: expenseId } });
  }

  async createSettlement(
    groupId: string,
    fromUserId: string,
    toUserId: string,
    amount: number,
    note?: string,
  ) {
    await this.groupsService.assertMember(groupId, fromUserId);

    return this.prisma.settlement.create({
      data: { groupId, fromUserId, toUserId, amount, note },
      include: {
        fromUser: { select: { id: true, name: true } },
        toUser: { select: { id: true, name: true } },
      },
    });
  }

  // ─── Cálculo de shares por tipo de divisão ────────────────────────────────

  private computeShares(
    total: number,
    splitType: SplitType,
    shares: ShareInputDto[],
  ): Array<ShareInputDto & { amount: number }> {
    switch (splitType) {
      case SplitType.EQUALLY:
        return this.splitEqually(total, shares);
      case SplitType.BY_PERCENTAGE:
        return this.splitByPercentage(total, shares);
      case SplitType.BY_AMOUNT:
        return this.splitByAmount(total, shares);
      case SplitType.BY_SHARES:
        return this.splitByShares(total, shares);
      default:
        throw new BadRequestException('Tipo de divisão inválido');
    }
  }

  private splitEqually(
    total: number,
    shares: ShareInputDto[],
  ): Array<ShareInputDto & { amount: number }> {
    const n = shares.length;
    if (n === 0) throw new BadRequestException('Nenhum participante informado');

    const baseAmount = Math.floor((total / n) * 100) / 100;
    const remainder = Math.round((total - baseAmount * n) * 100);

    return shares.map((s, i) => ({
      ...s,
      // Distribui o centavo restante para o primeiro participante
      amount: i === 0 ? baseAmount + remainder / 100 : baseAmount,
    }));
  }

  private splitByPercentage(
    total: number,
    shares: ShareInputDto[],
  ): Array<ShareInputDto & { amount: number }> {
    const sumPct = shares.reduce((acc, s) => acc + (s.percentage || 0), 0);
    if (Math.abs(sumPct - 100) > 0.01) {
      throw new BadRequestException('A soma dos percentuais deve ser 100%');
    }

    let distributed = 0;
    return shares.map((s, i) => {
      if (i === shares.length - 1) {
        return { ...s, amount: Math.round((total - distributed) * 100) / 100 };
      }
      const amount = Math.round(total * (s.percentage! / 100) * 100) / 100;
      distributed += amount;
      return { ...s, amount };
    });
  }

  private splitByAmount(
    total: number,
    shares: ShareInputDto[],
  ): Array<ShareInputDto & { amount: number }> {
    const sum = shares.reduce((acc, s) => acc + (s.amount || 0), 0);
    if (Math.abs(sum - total) > 0.01) {
      throw new BadRequestException(
        `A soma dos valores (${sum}) deve ser igual ao total (${total})`,
      );
    }
    return shares.map((s) => ({ ...s, amount: s.amount! }));
  }

  private splitByShares(
    total: number,
    shares: ShareInputDto[],
  ): Array<ShareInputDto & { amount: number }> {
    const totalShares = shares.reduce((acc, s) => acc + (s.shares || 1), 0);
    let distributed = 0;

    return shares.map((s, i) => {
      if (i === shares.length - 1) {
        return { ...s, amount: Math.round((total - distributed) * 100) / 100 };
      }
      const amount = Math.round((total * ((s.shares || 1) / totalShares)) * 100) / 100;
      distributed += amount;
      return { ...s, amount };
    });
  }
}
