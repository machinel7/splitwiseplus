import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { InviteMemberDto } from './dto/invite-member.dto';

@Injectable()
export class GroupsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreateGroupDto) {
    const group = await this.prisma.group.create({
      data: {
        ...dto,
        members: {
          create: { userId, role: 'ADMIN' },
        },
      },
      include: { members: { include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } } } },
    });
    return group;
  }

  async findMyGroups(userId: string) {
    return this.prisma.group.findMany({
      where: { members: { some: { userId } } },
      include: {
        members: {
          include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        },
        _count: { select: { expenses: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findById(groupId: string, userId: string) {
    await this.assertMember(groupId, userId);

    return this.prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        },
        expenses: {
          orderBy: { date: 'desc' },
          take: 20,
          include: {
            paidBy: { select: { id: true, name: true, avatarUrl: true } },
            shares: { include: { user: { select: { id: true, name: true } } } },
          },
        },
      },
    });
  }

  async inviteByEmail(groupId: string, requesterId: string, dto: InviteMemberDto) {
    await this.assertAdmin(groupId, requesterId);

    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new NotFoundException('Usuário não encontrado com este e-mail');

    const existing = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });
    if (existing) throw new ConflictException('Usuário já é membro do grupo');

    return this.prisma.groupMember.create({
      data: { groupId, userId: user.id, role: 'MEMBER' },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });
  }

  async joinByInviteCode(inviteCode: string, userId: string) {
    const group = await this.prisma.group.findUnique({ where: { inviteCode } });
    if (!group) throw new NotFoundException('Link de convite inválido');

    const existing = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId } },
    });
    if (existing) throw new ConflictException('Você já é membro deste grupo');

    await this.prisma.groupMember.create({
      data: { groupId: group.id, userId, role: 'MEMBER' },
    });

    return this.findById(group.id, userId);
  }

  async removeMember(groupId: string, requesterId: string, memberId: string) {
    await this.assertAdmin(groupId, requesterId);

    const member = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: memberId } },
    });
    if (!member) throw new NotFoundException('Membro não encontrado');

    return this.prisma.groupMember.delete({
      where: { groupId_userId: { groupId, userId: memberId } },
    });
  }

  async getInviteLink(groupId: string, userId: string) {
    await this.assertMember(groupId, userId);
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      select: { inviteCode: true },
    });
    if (!group) throw new NotFoundException('Grupo não encontrado');
    return { inviteCode: group.inviteCode };
  }

  async assertMember(groupId: string, userId: string) {
    const member = await this.prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!member) throw new ForbiddenException('Você não é membro deste grupo');
    return member;
  }

  private async assertAdmin(groupId: string, userId: string) {
    const member = await this.assertMember(groupId, userId);
    if (member.role !== 'ADMIN') {
      throw new ForbiddenException('Apenas administradores podem realizar esta ação');
    }
  }
}
