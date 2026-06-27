export interface MemberBalance {
  userId: string;
  name: string;
  avatarUrl: string | null;
  totalPaid: number;   // Quanto pagou nas despesas
  totalOwed: number;   // Quanto deve (soma dos shares)
  netBalance: number;  // totalPaid - totalOwed (positivo = credor, negativo = devedor)
}

export interface Transaction {
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  amount: number;
}

export interface DebtSummary {
  balances: MemberBalance[];
  transactions: Transaction[];
  totalExpenses: number;
  algorithm: 'greedy' | 'exact';
}
