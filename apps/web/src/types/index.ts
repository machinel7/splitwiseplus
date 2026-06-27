export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export type Category =
  | 'FOOD'
  | 'TRANSPORT'
  | 'ACCOMMODATION'
  | 'ENTERTAINMENT'
  | 'SHOPPING'
  | 'HEALTH'
  | 'UTILITIES'
  | 'OTHER';

export type SplitType = 'EQUALLY' | 'BY_PERCENTAGE' | 'BY_AMOUNT' | 'BY_SHARES';

export interface ExpenseShare {
  id: string;
  userId: string;
  amount: number;
  user: { id: string; name: string; avatarUrl: string | null };
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  amount: number;
  category: Category;
  splitType: SplitType;
  date: string;
  paidById: string;
  paidBy: { id: string; name: string; avatarUrl: string | null };
  shares: ExpenseShare[];
}

export interface GroupMember {
  id: string;
  userId: string;
  role: 'ADMIN' | 'MEMBER';
  user: { id: string; name: string; email: string; avatarUrl: string | null };
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  inviteCode: string;
  members: GroupMember[];
  expenses?: Expense[];
  _count?: { expenses: number };
}

export interface MemberBalance {
  userId: string;
  name: string;
  avatarUrl: string | null;
  totalPaid: number;
  totalOwed: number;
  netBalance: number;
}

export interface DebtTransaction {
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  amount: number;
}

export interface DebtSummary {
  balances: MemberBalance[];
  transactions: DebtTransaction[];
  totalExpenses: number;
  algorithm: 'greedy' | 'exact';
}

export const CATEGORY_LABELS: Record<Category, string> = {
  FOOD: 'Alimentação',
  TRANSPORT: 'Transporte',
  ACCOMMODATION: 'Hospedagem',
  ENTERTAINMENT: 'Entretenimento',
  SHOPPING: 'Compras',
  HEALTH: 'Saúde',
  UTILITIES: 'Contas',
  OTHER: 'Outros',
};

export const CATEGORY_COLORS: Record<Category, string> = {
  FOOD: '#f97316',
  TRANSPORT: '#3b82f6',
  ACCOMMODATION: '#8b5cf6',
  ENTERTAINMENT: '#ec4899',
  SHOPPING: '#f59e0b',
  HEALTH: '#10b981',
  UTILITIES: '#6b7280',
  OTHER: '#94a3b8',
};
