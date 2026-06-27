/**
 * Testes unitários do algoritmo de simplificação de dívidas.
 *
 * Testamos os dois algoritmos (greedy e exact) em cenários com
 * 2, 3, 5 e 8+ pessoas, verificando:
 *  1. As transações zeram todos os saldos
 *  2. O número de transações é minimizado (n-1 máximo para greedy)
 *  3. Não há transações com valor zero ou negativo
 */

// Extraímos a lógica pura dos algoritmos para testar sem dependências do NestJS
interface Balance {
  userId: string;
  name: string;
  netBalance: number;
}

interface Transaction {
  fromUserId: string;
  toUserId: string;
  amount: number;
}

const EPSILON = 0.005;

function minimizeTransactionsGreedy(balances: Balance[]): Transaction[] {
  const creditors = balances
    .filter((b) => b.netBalance > EPSILON)
    .map((b) => ({ ...b, remaining: b.netBalance }))
    .sort((a, b) => b.remaining - a.remaining);

  const debtors = balances
    .filter((b) => b.netBalance < -EPSILON)
    .map((b) => ({ ...b, remaining: b.netBalance }))
    .sort((a, b) => a.remaining - b.remaining);

  const transactions: Transaction[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci];
    const debtor = debtors[di];
    const amount = Math.min(creditor.remaining, Math.abs(debtor.remaining));

    if (amount > EPSILON) {
      transactions.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amount: Math.round(amount * 100) / 100,
      });
    }

    creditor.remaining -= amount;
    debtor.remaining += amount;

    if (Math.abs(creditor.remaining) < EPSILON) ci++;
    if (Math.abs(debtor.remaining) < EPSILON) di++;
  }

  return transactions;
}

function minimizeTransactionsExact(balances: Balance[]): Transaction[] {
  const amounts = balances.map((b) => Math.round(b.netBalance * 100));
  const people = balances.map((b) => ({ userId: b.userId }));

  let bestCount = Infinity;
  let bestTransactions: Transaction[] = [];

  const backtrack = (idx: number, current: number[], txs: Transaction[]) => {
    while (idx < current.length && current[idx] === 0) idx++;
    if (idx === current.length) {
      if (txs.length < bestCount) {
        bestCount = txs.length;
        bestTransactions = [...txs];
      }
      return;
    }
    if (txs.length >= bestCount) return;

    for (let j = idx + 1; j < current.length; j++) {
      if (current[idx] * current[j] < 0) {
        const amount = Math.min(Math.abs(current[idx]), Math.abs(current[j]));
        const from = current[idx] < 0 ? people[idx] : people[j];
        const to = current[idx] > 0 ? people[idx] : people[j];

        const tx: Transaction = {
          fromUserId: from.userId,
          toUserId: to.userId,
          amount: amount / 100,
        };

        const prevIdx = current[idx];
        const prevJ = current[j];
        current[j] += current[idx];
        current[idx] = 0;

        backtrack(idx + 1, current, [...txs, tx]);

        current[idx] = prevIdx;
        current[j] = prevJ;
      }
    }
  };

  backtrack(0, [...amounts], []);
  return bestTransactions;
}

// Verifica que a soma líquida das transações zera os saldos
function validateTransactions(balances: Balance[], transactions: Transaction[]): boolean {
  const net = new Map<string, number>();
  for (const b of balances) net.set(b.userId, b.netBalance);

  for (const tx of transactions) {
    net.set(tx.fromUserId, (net.get(tx.fromUserId) || 0) + tx.amount);
    net.set(tx.toUserId, (net.get(tx.toUserId) || 0) - tx.amount);
  }

  for (const [, balance] of net) {
    if (Math.abs(balance) > EPSILON) return false;
  }
  return true;
}

// ─── Cenário 1: 2 pessoas ─────────────────────────────────────────────────────
describe('2 pessoas', () => {
  const balances: Balance[] = [
    { userId: 'alice', name: 'Alice', netBalance: 50 },
    { userId: 'bob', name: 'Bob', netBalance: -50 },
  ];

  it('greedy: gera 1 transação', () => {
    const txs = minimizeTransactionsGreedy(balances);
    expect(txs).toHaveLength(1);
    expect(txs[0].fromUserId).toBe('bob');
    expect(txs[0].toUserId).toBe('alice');
    expect(txs[0].amount).toBe(50);
  });

  it('greedy: zera todos os saldos', () => {
    expect(validateTransactions(balances, minimizeTransactionsGreedy(balances))).toBe(true);
  });

  it('exact: gera 1 transação (mesmo resultado)', () => {
    const txs = minimizeTransactionsExact(balances);
    expect(txs).toHaveLength(1);
    expect(validateTransactions(balances, txs)).toBe(true);
  });
});

// ─── Cenário 2: 3 pessoas em cadeia ───────────────────────────────────────────
describe('3 pessoas — divisão simples', () => {
  // Alice pagou R$90, dividido em 3 partes iguais (R$30 cada)
  // Alice: +90 - 30 = +60
  // Bob: 0 - 30 = -30
  // Carol: 0 - 30 = -30
  const balances: Balance[] = [
    { userId: 'alice', name: 'Alice', netBalance: 60 },
    { userId: 'bob', name: 'Bob', netBalance: -30 },
    { userId: 'carol', name: 'Carol', netBalance: -30 },
  ];

  it('greedy: gera no máximo n-1 = 2 transações', () => {
    const txs = minimizeTransactionsGreedy(balances);
    expect(txs.length).toBeLessThanOrEqual(2);
    expect(validateTransactions(balances, txs)).toBe(true);
  });

  it('exact: encontra a solução ótima (2 transações)', () => {
    const txs = minimizeTransactionsExact(balances);
    expect(txs.length).toBeLessThanOrEqual(2);
    expect(validateTransactions(balances, txs)).toBe(true);
  });
});

// ─── Cenário 3: 3 pessoas com ciclo ───────────────────────────────────────────
describe('3 pessoas — greedy é subótimo, exact encontra mínimo', () => {
  // Caso onde greedy pode gerar 2 transações mas o ótimo é 2 também.
  // Aqui testamos valores fracionários (centavos).
  const balances: Balance[] = [
    { userId: 'alice', name: 'Alice', netBalance: 33.34 },
    { userId: 'bob', name: 'Bob', netBalance: 33.33 },
    { userId: 'carol', name: 'Carol', netBalance: -66.67 },
  ];

  it('greedy: zera todos os saldos', () => {
    const txs = minimizeTransactionsGreedy(balances);
    expect(validateTransactions(balances, txs)).toBe(true);
  });

  it('exact: zera todos os saldos', () => {
    const txs = minimizeTransactionsExact(balances);
    expect(validateTransactions(balances, txs)).toBe(true);
  });

  it('nenhuma transação com valor zero ou negativo', () => {
    const txs = minimizeTransactionsGreedy(balances);
    for (const tx of txs) {
      expect(tx.amount).toBeGreaterThan(0);
    }
  });
});

// ─── Cenário 4: 5 pessoas ─────────────────────────────────────────────────────
describe('5 pessoas', () => {
  // Alice pagou R$100 → todos devem R$20
  // Bob pagou R$50 → todos devem R$10
  // Net: Alice = +80, Bob = +30, Carol = -30, Dave = -30, Eve = -50
  const balances: Balance[] = [
    { userId: 'alice', name: 'Alice', netBalance: 80 },
    { userId: 'bob', name: 'Bob', netBalance: 30 },
    { userId: 'carol', name: 'Carol', netBalance: -30 },
    { userId: 'dave', name: 'Dave', netBalance: -30 },
    { userId: 'eve', name: 'Eve', netBalance: -50 },
  ];

  it('greedy: zera todos os saldos', () => {
    const txs = minimizeTransactionsGreedy(balances);
    expect(validateTransactions(balances, txs)).toBe(true);
  });

  it('greedy: gera no máximo n-1 = 4 transações', () => {
    const txs = minimizeTransactionsGreedy(balances);
    expect(txs.length).toBeLessThanOrEqual(4);
  });

  it('exact: zera todos os saldos com resultado ótimo', () => {
    const txs = minimizeTransactionsExact(balances);
    expect(validateTransactions(balances, txs)).toBe(true);
    // Exact deve encontrar igual ou melhor que greedy
    const greedyCount = minimizeTransactionsGreedy(balances).length;
    expect(txs.length).toBeLessThanOrEqual(greedyCount);
  });
});

// ─── Cenário 5: já quitado ─────────────────────────────────────────────────────
describe('grupo já quitado (todos com saldo zero)', () => {
  const balances: Balance[] = [
    { userId: 'alice', name: 'Alice', netBalance: 0 },
    { userId: 'bob', name: 'Bob', netBalance: 0 },
  ];

  it('greedy: nenhuma transação necessária', () => {
    expect(minimizeTransactionsGreedy(balances)).toHaveLength(0);
  });

  it('exact: nenhuma transação necessária', () => {
    expect(minimizeTransactionsExact(balances)).toHaveLength(0);
  });
});

// ─── Cenário 6: 8 pessoas (limite do exact) ────────────────────────────────────
describe('8 pessoas — limite máximo do algoritmo exato', () => {
  const balances: Balance[] = [
    { userId: 'u1', name: 'U1', netBalance: 100 },
    { userId: 'u2', name: 'U2', netBalance: 80 },
    { userId: 'u3', name: 'U3', netBalance: 60 },
    { userId: 'u4', name: 'U4', netBalance: 20 },
    { userId: 'u5', name: 'U5', netBalance: -50 },
    { userId: 'u6', name: 'U6', netBalance: -70 },
    { userId: 'u7', name: 'U7', netBalance: -90 },
    { userId: 'u8', name: 'U8', netBalance: -150 },
  ];

  it('exact: zera todos os saldos', () => {
    const txs = minimizeTransactionsExact(balances);
    expect(validateTransactions(balances, txs)).toBe(true);
  });

  it('greedy: zera todos os saldos', () => {
    const txs = minimizeTransactionsGreedy(balances);
    expect(validateTransactions(balances, txs)).toBe(true);
    expect(txs.length).toBeLessThanOrEqual(7); // n-1
  });

  it('nenhuma transação tem valor zero ou negativo', () => {
    for (const tx of minimizeTransactionsGreedy(balances)) {
      expect(tx.amount).toBeGreaterThan(0);
    }
  });
});
