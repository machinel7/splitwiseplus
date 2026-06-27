'use client';

import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line,
} from 'recharts';
import type { Expense, MemberBalance } from '../../types';
import { CATEGORY_LABELS, CATEGORY_COLORS } from '../../types';
import { formatCurrency } from '../../lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Props {
  expenses: Expense[];
  balances: MemberBalance[];
  currency?: string;
}

export function GroupCharts({ expenses, balances, currency = 'BRL' }: Props) {
  // Gráfico 1: Gastos por categoria (pizza)
  const categoryData = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + Number(e.amount);
      return acc;
    }, {}),
  ).map(([key, value]) => ({
    name: CATEGORY_LABELS[key as keyof typeof CATEGORY_LABELS] || key,
    value: Math.round(value * 100) / 100,
    color: CATEGORY_COLORS[key as keyof typeof CATEGORY_COLORS] || '#94a3b8',
  }));

  // Gráfico 2: Gastos por membro (barras)
  const memberData = balances.map((b) => ({
    name: b.name.split(' ')[0],
    pago: Math.round(b.totalPaid * 100) / 100,
    devido: Math.round(b.totalOwed * 100) / 100,
  }));

  // Gráfico 3: Evolução de gastos no tempo (linha)
  const timeData = expenses
    .slice()
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .reduce<Record<string, number>>((acc, e) => {
      const month = format(new Date(e.date), 'MMM/yy', { locale: ptBR });
      acc[month] = (acc[month] || 0) + Number(e.amount);
      return acc;
    }, {});

  const lineData = Object.entries(timeData).map(([month, total]) => ({
    month,
    total: Math.round(total * 100) / 100,
  }));

  const fmt = (v: number) => formatCurrency(v, currency);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Gráfico de pizza — categorias */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">Gastos por categoria</h3>
        {categoryData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={categoryData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                paddingAngle={2}
                dataKey="value"
              >
                {categoryData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Legend iconType="circle" iconSize={8} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Gráfico de barras — por membro */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">Pago vs Devido por membro</h3>
        {memberData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={memberData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `R$${v}`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Legend iconType="circle" iconSize={8} />
              <Bar dataKey="pago" name="Pagou" fill="#22c55e" radius={[4, 4, 0, 0]} />
              <Bar dataKey="devido" name="Deveu" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Gráfico de linha — evolução no tempo */}
      <div className="card p-5 lg:col-span-2">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">Evolução dos gastos no tempo</h3>
        {lineData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={lineData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `R$${v}`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => fmt(v)} />
              <Line
                type="monotone"
                dataKey="total"
                name="Total"
                stroke="#22c55e"
                strokeWidth={2}
                dot={{ r: 4, fill: '#22c55e' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="h-40 flex items-center justify-center text-slate-400 text-sm">
      Nenhuma despesa ainda
    </div>
  );
}
