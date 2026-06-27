'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Plus, Users, TrendingUp } from 'lucide-react';
import api from '../../../lib/api';
import { useAuthStore } from '../../../store/auth.store';
import { formatCurrency } from '../../../lib/utils';
import type { Group } from '../../../types';

export default function DashboardPage() {
  const { user } = useAuthStore();

  const { data: groups = [], isLoading } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => api.get('/groups').then((r) => r.data),
  });

  const totalGroups = groups.length;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">
          Olá, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-slate-500 mt-1">Aqui está um resumo das suas divisões</p>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <Users size={20} className="text-green-600" />
            </div>
            <span className="text-sm text-slate-500">Grupos ativos</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{totalGroups}</p>
        </div>

        <div className="card p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <TrendingUp size={20} className="text-blue-600" />
            </div>
            <span className="text-sm text-slate-500">Despesas registradas</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">
            {groups.reduce((acc, g) => acc + (g._count?.expenses || 0), 0)}
          </p>
        </div>

        <div className="card p-6 flex items-center justify-center">
          <Link
            href="/groups"
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={18} />
            Novo grupo
          </Link>
        </div>
      </div>

      {/* Lista de grupos */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Meus grupos</h2>
        {isLoading ? (
          <div className="text-slate-400 text-sm">Carregando...</div>
        ) : groups.length === 0 ? (
          <div className="card p-12 text-center">
            <p className="text-4xl mb-3">🏖️</p>
            <p className="text-slate-600 font-medium">Nenhum grupo ainda</p>
            <p className="text-slate-400 text-sm mt-1">Crie um grupo para começar a dividir despesas</p>
            <Link href="/groups" className="btn-primary inline-flex items-center gap-2 mt-4">
              <Plus size={16} /> Criar grupo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((group) => (
              <Link key={group.id} href={`/groups/${group.id}`} className="card p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{group.name}</h3>
                    {group.description && (
                      <p className="text-sm text-slate-500 mt-0.5 line-clamp-1">{group.description}</p>
                    )}
                  </div>
                  <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                    {group.currency}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm text-slate-500">
                  <span className="flex items-center gap-1">
                    <Users size={14} />
                    {group.members.length} membros
                  </span>
                  <span>{group._count?.expenses || 0} despesas</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
