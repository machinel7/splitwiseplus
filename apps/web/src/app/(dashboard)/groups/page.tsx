'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Plus, Users, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import api from '../../../lib/api';
import type { Group } from '../../../types';

const schema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  description: z.string().optional(),
  currency: z.string().default('BRL'),
});
type FormData = z.infer<typeof schema>;

export default function GroupsPage() {
  const [showModal, setShowModal] = useState(false);
  const qc = useQueryClient();

  const { data: groups = [], isLoading } = useQuery<Group[]>({
    queryKey: ['groups'],
    queryFn: () => api.get('/groups').then((r) => r.data),
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<FormData>({ resolver: zodResolver(schema) });

  const createGroup = useMutation({
    mutationFn: (data: FormData) => api.post('/groups', data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Grupo criado!');
      setShowModal(false);
      reset();
    },
    onError: () => toast.error('Erro ao criar grupo'),
  });

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Meus Grupos</h1>
          <p className="text-slate-500 mt-1">{groups.length} grupo(s) encontrado(s)</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus size={18} />
          Novo grupo
        </button>
      </div>

      {isLoading ? (
        <div className="text-slate-400">Carregando...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((group) => (
            <Link key={group.id} href={`/groups/${group.id}`} className="card p-5 hover:shadow-md transition-shadow">
              <h3 className="font-semibold text-slate-900 mb-1">{group.name}</h3>
              {group.description && (
                <p className="text-sm text-slate-500 mb-3 line-clamp-2">{group.description}</p>
              )}
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <span className="flex items-center gap-1"><Users size={14} />{group.members.length}</span>
                <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">{group.currency}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Modal criar grupo */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Criar novo grupo</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit((d) => createGroup.mutate(d))} className="space-y-4">
              <div>
                <label className="label">Nome do grupo *</label>
                <input {...register('name')} placeholder="Ex: Viagem para Floripa" className="input" />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
              </div>

              <div>
                <label className="label">Descrição</label>
                <textarea {...register('description')} placeholder="Opcional..." className="input resize-none h-20" />
              </div>

              <div>
                <label className="label">Moeda</label>
                <select {...register('currency')} className="input">
                  <option value="BRL">BRL — Real Brasileiro</option>
                  <option value="USD">USD — Dólar Americano</option>
                  <option value="EUR">EUR — Euro</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">
                  Cancelar
                </button>
                <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
                  {isSubmitting ? 'Criando...' : 'Criar grupo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
