'use client';

import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import type { GroupMember } from '../../types';
import { CATEGORY_LABELS } from '../../types';

const schema = z.object({
  description: z.string().min(1, 'Descrição obrigatória'),
  amount: z.coerce.number().positive('Valor deve ser positivo'),
  paidById: z.string().min(1, 'Selecione quem pagou'),
  category: z.string().default('OTHER'),
  splitType: z.enum(['EQUALLY', 'BY_PERCENTAGE', 'BY_AMOUNT', 'BY_SHARES']),
  date: z.string().optional(),
  shares: z.array(z.object({
    userId: z.string(),
    name: z.string(),
    percentage: z.coerce.number().optional(),
    amount: z.coerce.number().optional(),
    shares: z.coerce.number().optional(),
  })).min(1),
});

type FormData = z.infer<typeof schema>;

interface Props {
  groupId: string;
  members: GroupMember[];
  onClose: () => void;
}

export function AddExpenseModal({ groupId, members, onClose }: Props) {
  const qc = useQueryClient();
  const [splitType, setSplitType] = useState<'EQUALLY' | 'BY_PERCENTAGE' | 'BY_AMOUNT' | 'BY_SHARES'>('EQUALLY');

  const { register, handleSubmit, control, watch, formState: { errors, isSubmitting } } =
    useForm<FormData>({
      resolver: zodResolver(schema),
      defaultValues: {
        splitType: 'EQUALLY',
        category: 'OTHER',
        date: new Date().toISOString().split('T')[0],
        shares: members.map((m) => ({ userId: m.userId, name: m.user.name })),
      },
    });

  const { fields } = useFieldArray({ control, name: 'shares' });

  const createExpense = useMutation({
    mutationFn: (data: FormData) =>
      api.post(`/groups/${groupId}/expenses`, {
        ...data,
        shares: data.shares.map((s) => ({
          userId: s.userId,
          percentage: s.percentage,
          amount: s.amount,
          shares: s.shares,
        })),
      }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId] });
      qc.invalidateQueries({ queryKey: ['debts', groupId] });
      toast.success('Despesa adicionada!');
      onClose();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Erro ao adicionar despesa'),
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-auto">
      <div className="card w-full max-w-lg p-6 my-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Adicionar despesa</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit((d) => createExpense.mutate(d))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label">Descrição *</label>
              <input {...register('description')} placeholder="Ex: Jantar no restaurante" className="input" />
              {errors.description && <p className="text-red-500 text-xs mt-1">{errors.description.message}</p>}
            </div>

            <div>
              <label className="label">Valor (R$) *</label>
              <input {...register('amount')} type="number" step="0.01" placeholder="0,00" className="input" />
              {errors.amount && <p className="text-red-500 text-xs mt-1">{errors.amount.message}</p>}
            </div>

            <div>
              <label className="label">Data</label>
              <input {...register('date')} type="date" className="input" />
            </div>

            <div>
              <label className="label">Quem pagou *</label>
              <select {...register('paidById')} className="input">
                <option value="">Selecione...</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>{m.user.name}</option>
                ))}
              </select>
              {errors.paidById && <p className="text-red-500 text-xs mt-1">{errors.paidById.message}</p>}
            </div>

            <div>
              <label className="label">Categoria</label>
              <select {...register('category')} className="input">
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Tipo de divisão */}
          <div>
            <label className="label">Como dividir</label>
            <div className="grid grid-cols-2 gap-2">
              {(['EQUALLY', 'BY_PERCENTAGE', 'BY_AMOUNT', 'BY_SHARES'] as const).map((type) => (
                <label
                  key={type}
                  className={`flex items-center gap-2 p-2 border rounded-lg cursor-pointer text-sm transition-colors ${
                    splitType === type ? 'border-green-500 bg-green-50 text-green-700' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <input
                    {...register('splitType')}
                    type="radio"
                    value={type}
                    className="hidden"
                    onChange={() => setSplitType(type)}
                  />
                  {type === 'EQUALLY' && 'Igualmente'}
                  {type === 'BY_PERCENTAGE' && 'Por %'}
                  {type === 'BY_AMOUNT' && 'Por valor'}
                  {type === 'BY_SHARES' && 'Por partes'}
                </label>
              ))}
            </div>
          </div>

          {/* Participantes e seus valores */}
          {splitType !== 'EQUALLY' && (
            <div>
              <label className="label">Participantes</label>
              <div className="space-y-2">
                {fields.map((field, i) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <span className="text-sm text-slate-700 w-24 truncate">{field.name}</span>
                    {splitType === 'BY_PERCENTAGE' && (
                      <input {...register(`shares.${i}.percentage`)} type="number" step="0.01" placeholder="%" className="input" />
                    )}
                    {splitType === 'BY_AMOUNT' && (
                      <input {...register(`shares.${i}.amount`)} type="number" step="0.01" placeholder="R$" className="input" />
                    )}
                    {splitType === 'BY_SHARES' && (
                      <input {...register(`shares.${i}.shares`)} type="number" min="1" placeholder="partes" className="input" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {splitType === 'EQUALLY' && (
            <p className="text-sm text-slate-500 bg-slate-50 rounded-lg p-3">
              Dividido igualmente entre todos os {members.length} membros.
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancelar</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting ? 'Salvando...' : 'Adicionar despesa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
