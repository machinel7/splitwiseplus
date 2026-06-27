import { Injectable } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit') as typeof import('pdfkit');
import { PrismaService } from '../../prisma/prisma.service';
import { GroupsService } from '../groups/groups.service';
import { DebtsService } from '../debts/debts.service';

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private groupsService: GroupsService,
    private debtsService: DebtsService,
  ) {}

  async generateGroupPdf(groupId: string, userId: string): Promise<Buffer> {
    await this.groupsService.assertMember(groupId, userId);

    const [group, expenses, debtSummary] = await Promise.all([
      this.prisma.group.findUnique({
        where: { id: groupId },
        include: {
          members: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      }),
      this.prisma.expense.findMany({
        where: { groupId },
        orderBy: { date: 'desc' },
        include: {
          paidBy: { select: { name: true } },
          shares: { include: { user: { select: { name: true } } } },
        },
      }),
      this.debtsService.calculateForGroup(groupId, userId),
    ]);

    if (!group) throw new Error('Grupo não encontrado');

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // ── Cabeçalho ──────────────────────────────────────────────────────────
      doc
        .fontSize(22)
        .font('Helvetica-Bold')
        .text('SplitWise++', { align: 'center' });

      doc
        .fontSize(16)
        .font('Helvetica-Bold')
        .text(`Relatório: ${group.name}`, { align: 'center' });

      doc
        .fontSize(10)
        .font('Helvetica')
        .text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, {
          align: 'center',
        });

      doc.moveDown(1.5);
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown(1);

      // ── Resumo ─────────────────────────────────────────────────────────────
      doc.fontSize(13).font('Helvetica-Bold').text('Resumo');
      doc.moveDown(0.5);
      doc
        .fontSize(11)
        .font('Helvetica')
        .text(`Total de despesas: R$ ${debtSummary.totalExpenses.toFixed(2)}`)
        .text(`Número de membros: ${group.members.length}`)
        .text(`Número de despesas: ${expenses.length}`);

      doc.moveDown(1);

      // ── Saldos por membro ──────────────────────────────────────────────────
      doc.fontSize(13).font('Helvetica-Bold').text('Saldo por membro');
      doc.moveDown(0.5);

      for (const balance of debtSummary.balances) {
        const sign = balance.netBalance >= 0 ? '+' : '';
        doc
          .fontSize(11)
          .font('Helvetica')
          .text(
            `${balance.name}: R$ ${sign}${balance.netBalance.toFixed(2)} ${
              balance.netBalance > 0
                ? '(a receber)'
                : balance.netBalance < 0
                  ? '(a pagar)'
                  : '(quitado)'
            }`,
          );
      }

      doc.moveDown(1);

      // ── Transações simplificadas ───────────────────────────────────────────
      doc.fontSize(13).font('Helvetica-Bold').text('Pagamentos necessários');
      doc.moveDown(0.5);

      if (debtSummary.transactions.length === 0) {
        doc.fontSize(11).font('Helvetica').text('Nenhum pagamento pendente. Tudo quitado!');
      } else {
        for (const tx of debtSummary.transactions) {
          doc
            .fontSize(11)
            .font('Helvetica')
            .text(`• ${tx.fromUserName} → ${tx.toUserName}: R$ ${tx.amount.toFixed(2)}`);
        }
      }

      doc.moveDown(1);
      doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
      doc.moveDown(1);

      // ── Histórico de despesas ──────────────────────────────────────────────
      doc.fontSize(13).font('Helvetica-Bold').text('Histórico de despesas');
      doc.moveDown(0.5);

      for (const expense of expenses) {
        doc.fontSize(11).font('Helvetica-Bold').text(expense.description, { continued: true });
        doc
          .font('Helvetica')
          .text(
            `  R$ ${Number(expense.amount).toFixed(2)} — pago por ${expense.paidBy.name} em ${new Date(expense.date).toLocaleDateString('pt-BR')}`,
          );

        const shareText = expense.shares
          .map((s) => `${s.user.name}: R$ ${Number(s.amount).toFixed(2)}`)
          .join(', ');
        doc.fontSize(9).fillColor('#666666').text(`  Divisão: ${shareText}`).fillColor('#000000');
        doc.moveDown(0.3);
      }

      doc.end();
    });
  }
}
