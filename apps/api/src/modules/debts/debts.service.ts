import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GroupsService } from '../groups/groups.service';
import { MemberBalance, Transaction, DebtSummary } from './debts.types';

// Threshold para considerar um valor "zero" (evita problemas de ponto flutuante)
const EPSILON = 0.005;

@Injectable()
export class DebtsService {
  constructor(
    private prisma: PrismaService,
    private groupsService: GroupsService,
  ) {}

  async calculateForGroup(groupId: string, requesterId: string): Promise<DebtSummary> {
    await this.groupsService.assertMember(groupId, requesterId);

    // 1. Busca todos os membros, despesas e liquidações do grupo
    const [members, expenses, settlements] = await Promise.all([
      this.prisma.groupMember.findMany({
        where: { groupId },
        include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      }),
      this.prisma.expense.findMany({
        where: { groupId },
        include: { shares: true },
      }),
      this.prisma.settlement.findMany({ where: { groupId } }),
    ]);

    // 2. Inicializa o mapa de saldos
    const balanceMap = new Map<string, MemberBalance>();
    for (const m of members) {
      balanceMap.set(m.userId, {
        userId: m.userId,
        name: m.user.name,
        avatarUrl: m.user.avatarUrl,
        totalPaid: 0,
        totalOwed: 0,
        netBalance: 0,
      });
    }

    // 3. Processa despesas
    let totalExpenses = 0;
    for (const expense of expenses) {
      const amount = Number(expense.amount);
      totalExpenses += amount;

      // Quem pagou recebe crédito pelo valor total
      const payer = balanceMap.get(expense.paidById);
      if (payer) payer.totalPaid += amount;

      // Cada share é um débito para o participante
      for (const share of expense.shares) {
        const participant = balanceMap.get(share.userId);
        if (participant) participant.totalOwed += Number(share.amount);
      }
    }

    // 4. Processa liquidações já realizadas (ajusta saldo líquido)
    //    fromUser pagou toUser → fromUser ganha crédito, toUser ganha débito
    for (const s of settlements) {
      const from = balanceMap.get(s.fromUserId);
      const to = balanceMap.get(s.toUserId);
      const amount = Number(s.amount);
      if (from) from.totalPaid += amount;
      if (to) to.totalOwed += amount;
    }

    // 5. Calcula saldo líquido de cada membro
    const balances: MemberBalance[] = [];
    for (const b of balanceMap.values()) {
      b.netBalance = Math.round((b.totalPaid - b.totalOwed) * 100) / 100;
      balances.push(b);
    }

    // 6. Escolhe o algoritmo baseado no tamanho do grupo
    const activeBalances = balances.filter((b) => Math.abs(b.netBalance) > EPSILON);
    const useExact = activeBalances.length <= 8;

    const transactions = useExact
      ? this.minimizeTransactionsExact(activeBalances, balanceMap)
      : this.minimizeTransactionsGreedy(activeBalances, balanceMap);

    return {
      balances,
      transactions,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      algorithm: useExact ? 'exact' : 'greedy',
    };
  }

  // ─── Algoritmo Greedy O(n log n) ──────────────────────────────────────────
  //
  // Estratégia: a cada iteração, o maior devedor paga o maior credor.
  // Isso minimiza o número de transações para a maioria dos casos práticos.
  // Complexidade: O(n log n) pelas operações de heap (inserção/remoção).
  // Número máximo de transações geradas: n - 1.
  //
  private minimizeTransactionsGreedy(
    balances: MemberBalance[],
    balanceMap: Map<string, MemberBalance>,
  ): Transaction[] {
    // Cria arrays mutáveis de credores e devedores ordenados por valor absoluto
    const creditors = balances
      .filter((b) => b.netBalance > EPSILON)
      .map((b) => ({ ...b, remaining: b.netBalance }))
      .sort((a, b) => b.remaining - a.remaining); // maior credor primeiro

    const debtors = balances
      .filter((b) => b.netBalance < -EPSILON)
      .map((b) => ({ ...b, remaining: b.netBalance }))
      .sort((a, b) => a.remaining - b.remaining); // maior devedor primeiro (mais negativo)

    const transactions: Transaction[] = [];

    let ci = 0; // índice do credor atual
    let di = 0; // índice do devedor atual

    while (ci < creditors.length && di < debtors.length) {
      const creditor = creditors[ci];
      const debtor = debtors[di];

      // O valor da transação é o mínimo entre o que o credor precisa receber
      // e o que o devedor deve pagar
      const amount = Math.min(creditor.remaining, Math.abs(debtor.remaining));

      if (amount > EPSILON) {
        transactions.push({
          fromUserId: debtor.userId,
          fromUserName: debtor.name,
          toUserId: creditor.userId,
          toUserName: creditor.name,
          amount: Math.round(amount * 100) / 100,
        });
      }

      creditor.remaining -= amount;
      debtor.remaining += amount;

      // Avança o ponteiro de quem foi zerado
      if (Math.abs(creditor.remaining) < EPSILON) ci++;
      if (Math.abs(debtor.remaining) < EPSILON) di++;
    }

    return transactions;
  }

  // ─── Algoritmo Exato via Backtracking O(n! / (n/2)!) ─────────────────────
  //
  // Para grupos pequenos (≤ 8 pessoas), encontra o número MÍNIMO GLOBAL de
  // transações usando busca exaustiva com poda.
  //
  // Ideia: dois participantes com sinais opostos podem se "cancelar" parcial
  // ou totalmente. Tentamos todas as combinações possíveis de pares e
  // escolhemos a que gera menos transações.
  //
  // Retorna as transações correspondentes ao caminho ótimo.
  //
  private minimizeTransactionsExact(
    balances: MemberBalance[],
    balanceMap: Map<string, MemberBalance>,
  ): Transaction[] {
    // Trabalha com centavos (inteiros) para evitar problemas de precisão
    const amounts = balances.map((b) => Math.round(b.netBalance * 100));
    const people = balances.map((b) => ({ userId: b.userId, name: b.name }));

    let bestCount = Infinity;
    let bestTransactions: Transaction[] = [];

    const backtrack = (idx: number, current: number[], txs: Transaction[]) => {
      // Pula zeros
      while (idx < current.length && current[idx] === 0) idx++;

      // Base: todos zerados → encontrou solução
      if (idx === current.length) {
        if (txs.length < bestCount) {
          bestCount = txs.length;
          bestTransactions = [...txs];
        }
        return;
      }

      // Poda: se já atingiu ou superou o melhor, abandona
      if (txs.length >= bestCount) return;

      for (let j = idx + 1; j < current.length; j++) {
        // Só tenta pares com sinais opostos (um deve ao outro)
        if (current[idx] * current[j] < 0) {
          const amount = Math.min(Math.abs(current[idx]), Math.abs(current[j]));

          // Determina direção: quem paga quem
          const from = current[idx] < 0 ? people[idx] : people[j];
          const to = current[idx] > 0 ? people[idx] : people[j];

          const tx: Transaction = {
            fromUserId: from.userId,
            fromUserName: from.name,
            toUserId: to.userId,
            toUserName: to.name,
            amount: amount / 100,
          };

          // Aplica
          const prevIdx = current[idx];
          const prevJ = current[j];
          current[j] += current[idx];
          current[idx] = 0;

          backtrack(idx + 1, current, [...txs, tx]);

          // Backtrack
          current[idx] = prevIdx;
          current[j] = prevJ;
        }
      }
    };

    backtrack(0, [...amounts], []);

    // Se backtracking não encontrou nada (todos já zerados), retorna vazio
    return bestTransactions;
  }
}
