'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Trash2, FileDown, Users, Receipt,
  BarChart3, ArrowLeftRight, Copy, Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../../lib/api';
import { useAuthStore } from '../../../../store/auth.store';
import { useSocket, SocketEvent } from '../../../../hooks/useSocket';
import { formatCurrency, formatDate, getInitials } from '../../../../lib/utils';
import { AddExpenseModal } from '../../../../components/expenses/AddExpenseModal';
import { GroupCharts } from '../../../../components/charts/GroupCharts';
import { DebtSummaryCard } from '../../../../components/debts/DebtSummaryCard';
import { CATEGORY_LABELS } from '../../../../types';
import type { Group, DebtSummary, Expense } from '../../../../types';

type Tab = 'expenses' | 'debts' | 'charts' | 'members';

export default function GroupPage() {
  const params = useParams<{ id: string }>();
  const groupId = params.id;
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>('expenses');
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);

  const { on } = useSocket(groupId);

  const { data: group, isLoading } = useQuery<Group>({
    queryKey: ['group', groupId],
    queryFn: () => api.get(`/groups/${groupId}`).then((r) => r.data),
  });

  const { data: expenses = [] } = useQuery<Expense[]>({
    queryKey: ['expenses', groupId],
    queryFn: () => api.get(`/groups/${groupId}/expenses`).then((r) => r.data),
  });

  const { data: debtSummary } = useQuery<DebtSummary>({
    queryKey: ['debts', groupId],
    queryFn: () => api.get(`/groups/${groupId}/debts`).then((r) => r.data),
  });

  useEffect(() => {
    const offExpenseCreated = on<Expense>(SocketEvent.EXPENSE_CREATED, (expense) => {
      qc.invalidateQueries({ queryKey: ['expenses', groupId] });
      qc.invalidateQueries({ queryKey: ['debts', groupId] });
      toast(`${expense.paidBy?.name ?? 'Alguém'} adicionou: ${expense.description}`, { icon: '💰' });
    });

    const offExpenseDeleted = on<{ id: string }>(SocketEvent.EXPENSE_DELETED, () => {
      qc.invalidateQueries({ queryKey: ['expenses', groupId] });
      qc.invalidateQueries({ queryKey: ['debts', groupId] });
    });

    const offOnlineUsers = on<{ userIds: string[] }>(SocketEvent.ONLINE_USERS, ({ userIds }) => {
      setOnlineUsers(userIds);
    });

    return () => { offExpenseCreated(); offExpenseDeleted(); offOnlineUsers(); };
  }, [groupId, on, qc]);

  const deleteExpense = useMutation({
    mutationFn: (id: string) => api.delete(`/groups/${groupId}/expenses/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['expenses', groupId] });
      qc.invalidateQueries({ queryKey: ['debts', groupId] });
      toast.success('Despesa removida');
    },
  });

  const copyInviteLink = async () => {
    const { data } = await api.get(`/groups/${groupId}/invite`);
    const link = `${window.location.origin}/join/${data.inviteCode}`;
    await navigator.clipboard.writeText(link);
    setCopiedLink(true);
    toast.success('Link de convite copiado!');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const exportPdf = () => {
    const base = process.env.NEXT_PUBLIC_API_URL || '';
    const token = localStorage.getItem('accessToken');
    window.open(`${base}/api/groups/${groupId}/report/pdf?token=${token}`, '_blank');
  };

  if (isLoading || !group) {
    return <div className="p-8 flex items-center justify-center text-slate-400">Carregando grupo...</div>;
  }

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'expenses', label: 'Despesas', icon: <Receipt size={16} /> },
    { key: 'debts', label: 'Dívidas', icon: <ArrowLeftRight size={16} /> },
    { key: 'charts', label: 'Gráficos', icon: <BarChart3 size={16} /> },
    { key: 'members', label: 'Membros', icon: <Users size={16} /> },
  ];

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{group.name}</h1>
          {group.description && <p className="text-slate-500 mt-0.5">{group.description}</p>}
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-600">{group.currency}</span>
            <span className="text-xs text-slate-400">{group.members.length} membros</span>
            {onlineUsers.length > 0 && (
              <span className="text-xs text-green-600 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full inline-block" />
                {onlineUsers.length} online
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={copyInviteLink} className="btn-secondary flex items-center gap-2 text-sm">
            {copiedLink ? <Check size={14} /> : <Copy size={14} />}
            Convidar
          </button>
          <button onClick={exportPdf} className="btn-secondary flex items-center gap-2 text-sm">
            <FileDown size={14} />
            PDF
          </button>
          <button onClick={() => setShowAddExpense(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} />
            Despesa
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-green-500 text-green-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Despesas */}
      {activeTab === 'expenses' && (
        <div>
          {expenses.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-4xl mb-3">🧾</p>
              <p className="text-slate-600 font-medium">Nenhuma despesa ainda</p>
              <button onClick={() => setShowAddExpense(true)} className="btn-primary mt-4 inline-flex items-center gap-2">
                <Plus size={16} /> Adicionar primeira despesa
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {expenses.map((expense) => (
                <div key={expense.id} className="card p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-lg flex-shrink-0">
                    {getCategoryEmoji(expense.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-900 truncate">{expense.description}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pago por <span className="font-medium">{expense.paidBy.name}</span> · {formatDate(expense.date)}
                      {' · '}{CATEGORY_LABELS[expense.category]}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-slate-900">
                      {formatCurrency(Number(expense.amount), group.currency)}
                    </p>
                  </div>
                  {expense.paidBy.id === user?.id && (
                    <button
                      onClick={() => deleteExpense.mutate(expense.id)}
                      className="text-slate-300 hover:text-red-500 transition-colors ml-2 flex-shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Dívidas */}
      {activeTab === 'debts' && debtSummary && user && (
        <DebtSummaryCard summary={debtSummary} currentUserId={user.id} currency={group.currency} />
      )}

      {/* Tab: Gráficos */}
      {activeTab === 'charts' && debtSummary && (
        <GroupCharts expenses={expenses} balances={debtSummary.balances} currency={group.currency} />
      )}

      {/* Tab: Membros */}
      {activeTab === 'members' && (
        <div className="card divide-y divide-slate-100">
          {group.members.map((member) => (
            <div key={member.id} className="flex items-center gap-3 p-4">
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-sm font-bold text-green-700">
                {getInitials(member.user.name)}
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">
                  {member.user.name}
                  {member.userId === user?.id && <span className="text-xs text-slate-400 ml-2">(você)</span>}
                </p>
                <p className="text-xs text-slate-500">{member.user.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {onlineUsers.includes(member.userId) && (
                  <span className="w-2 h-2 bg-green-500 rounded-full" title="Online" />
                )}
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  member.role === 'ADMIN' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {member.role === 'ADMIN' ? 'Admin' : 'Membro'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddExpense && (
        <AddExpenseModal
          groupId={groupId}
          members={group.members}
          onClose={() => setShowAddExpense(false)}
        />
      )}
    </div>
  );
}

function getCategoryEmoji(category: string): string {
  const map: Record<string, string> = {
    FOOD: '🍽️', TRANSPORT: '🚗', ACCOMMODATION: '🏠',
    ENTERTAINMENT: '🎉', SHOPPING: '🛍️', HEALTH: '💊',
    UTILITIES: '💡', OTHER: '📦',
  };
  return map[category] ?? '📦';
}
