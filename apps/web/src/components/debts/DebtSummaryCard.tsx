'use client';

import { ArrowRight, CheckCircle, Cpu } from 'lucide-react';
import type { DebtSummary } from '../../types';
import { formatCurrency } from '../../lib/utils';

interface Props {
  summary: DebtSummary;
  currentUserId: string;
  currency?: string;
}

export function DebtSummaryCard({ summary, currentUserId, currency = 'BRL' }: Props) {
  const fmt = (v: number) => formatCurrency(v, currency);

  const myBalance = summary.balances.find((b) => b.userId === currentUserId);

  return (
    <div className="space-y-4">
      {/* Meu saldo */}
      {myBalance && (
        <div
          className={`card p-4 border-l-4 ${
            myBalance.netBalance > 0
              ? 'border-l-green-500 bg-green-50'
              : myBalance.netBalance < 0
                ? 'border-l-red-500 bg-red-50'
                : 'border-l-slate-300'
          }`}
        >
          <p className="text-xs text-slate-500 mb-1">Seu saldo neste grupo</p>
          <p
            className={`text-2xl font-bold ${
              myBalance.netBalance > 0 ? 'text-green-600' : myBalance.netBalance < 0 ? 'text-red-600' : 'text-slate-400'
            }`}
          >
            {myBalance.netBalance >= 0 ? '+' : ''}
            {fmt(myBalance.netBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {myBalance.netBalance > 0 ? 'você tem a receber' : myBalance.netBalance < 0 ? 'você deve ao grupo' : 'tudo quitado!'}
          </p>
        </div>
      )}

      {/* Transações simplificadas */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-700">Pagamentos necessários</h3>
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <Cpu size={12} />
            {summary.algorithm === 'exact' ? 'ótimo' : 'greedy'}
          </span>
        </div>

        {summary.transactions.length === 0 ? (
          <div className="flex items-center gap-2 text-green-600 text-sm">
            <CheckCircle size={16} />
            <span>Tudo quitado! Nenhum pagamento necessário.</span>
          </div>
        ) : (
          <div className="space-y-2">
            {summary.transactions.map((tx, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 p-3 rounded-lg text-sm ${
                  tx.fromUserId === currentUserId
                    ? 'bg-red-50 border border-red-100'
                    : tx.toUserId === currentUserId
                      ? 'bg-green-50 border border-green-100'
                      : 'bg-slate-50'
                }`}
              >
                <span className="font-medium text-slate-700">{tx.fromUserName}</span>
                <ArrowRight size={14} className="text-slate-400 flex-shrink-0" />
                <span className="font-medium text-slate-700">{tx.toUserName}</span>
                <span className="ml-auto font-bold text-slate-900">{fmt(tx.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saldo de todos os membros */}
      <div className="card p-4">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Saldo por membro</h3>
        <div className="space-y-2">
          {summary.balances.map((b) => (
            <div key={b.userId} className="flex items-center justify-between text-sm">
              <span className="text-slate-700">{b.name}</span>
              <span
                className={`font-medium ${
                  b.netBalance > 0 ? 'text-green-600' : b.netBalance < 0 ? 'text-red-600' : 'text-slate-400'
                }`}
              >
                {b.netBalance >= 0 ? '+' : ''}
                {fmt(b.netBalance)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
