import { Edit3, Plus, Power, Tag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../services/api';
import type { AdminCoupon, DiscountType } from '../../types/store';
import { formatCurrency } from '../../utils/format';

interface AdminCouponsTabProps {
  token: string;
  coupons: AdminCoupon[];
  onReload: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

interface CouponFormState {
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: string;
  minOrderValue: string;
  maxUses: string;
  expiresAt: string;
  isActive: boolean;
}

const EMPTY_FORM: CouponFormState = {
  code: '',
  description: '',
  discountType: 'percent',
  discountValue: '10',
  minOrderValue: '0',
  maxUses: '',
  expiresAt: '',
  isActive: true,
};

export function AdminCouponsTab({ token, coupons, onReload, onError, onSuccess }: AdminCouponsTabProps) {
  const [form, setForm] = useState<CouponFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleEdit = (coupon: AdminCoupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      minOrderValue: String(coupon.minOrderValue ?? 0),
      maxUses: coupon.maxUses === null ? '' : String(coupon.maxUses),
      expiresAt: coupon.expiresAt || '',
      isActive: coupon.isActive,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderValue: form.minOrderValue ? Number(form.minOrderValue) : 0,
        maxUses: form.maxUses.trim() === '' ? null : Number(form.maxUses),
        expiresAt: form.expiresAt.trim(),
        isActive: form.isActive,
      };
      if (editingId !== null) {
        await api.updateAdminCoupon(token, editingId, payload);
        onSuccess(`Cupom "${payload.code}" atualizado com sucesso.`);
      } else {
        await api.createAdminCoupon(token, payload);
        onSuccess(`Cupom "${payload.code}" criado com sucesso.`);
      }
      resetForm();
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao salvar cupom.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon: AdminCoupon) => {
    try {
      await api.toggleAdminCoupon(token, coupon.id);
      onSuccess(`Cupom "${coupon.code}" ${coupon.isActive ? 'desativado' : 'ativado'}.`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao alterar status do cupom.');
    }
  };

  const handleDelete = async (coupon: AdminCoupon) => {
    try {
      await api.deleteAdminCoupon(token, coupon.id);
      setDeletingId(null);
      if (editingId === coupon.id) resetForm();
      onSuccess(`Cupom "${coupon.code}" excluído.`);
      await onReload();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao excluir cupom.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Cupons de Desconto</h1>
        <p className="text-xs text-[#A1A1AA]">
          Crie códigos promocionais em porcentagem (%) ou valor fixo (R$), defina pedido mínimo, validade e limite de usos.
        </p>
      </div>

      {/* Formulário de Criação / Edição */}
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-white/10 bg-[#121216] p-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Tag className="h-4 w-4 text-[#F5C451]" />
            <span>{editingId !== null ? `Editando cupom ${form.code}` : 'Novo cupom promocional'}</span>
          </h2>
          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancelar edição</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Código *</label>
            <input
              type="text"
              required
              maxLength={24}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })}
              placeholder="Ex: NATAL15"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-sm uppercase text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Tipo de desconto *</label>
            <select
              value={form.discountType}
              onChange={(e) => setForm({ ...form, discountType: e.target.value as DiscountType })}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
            >
              <option value="percent">Porcentagem (%)</option>
              <option value="fixed">Valor fixo (R$)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">
              Valor do desconto ({form.discountType === 'percent' ? '%' : 'R$'}) *
            </label>
            <input
              type="number"
              required
              min="0.01"
              max={form.discountType === 'percent' ? '100' : undefined}
              step="0.01"
              value={form.discountValue}
              onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-sm text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Pedido mínimo (R$)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.minOrderValue}
              onChange={(e) => setForm({ ...form, minOrderValue: e.target.value })}
              placeholder="0"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-sm text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Limite de usos (vazio = ilimitado)</label>
            <input
              type="number"
              min="1"
              step="1"
              value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
              placeholder="Ilimitado"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-sm text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Válido até (opcional)</label>
            <input
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Descrição (opcional)</label>
            <input
              type="text"
              maxLength={120}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ex: Promoção de Natal para pedidos acima de R$ 100"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="flex h-10 cursor-pointer items-center gap-2 text-xs text-white">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 accent-[#DC2626]"
              />
              <span>Cupom ativo</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-5 text-xs font-semibold text-white hover:bg-[#EF4444] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>{editingId !== null ? 'Salvar alterações' : 'Criar cupom'}</span>
          </button>
        </div>
      </form>

      {/* Lista de Cupons */}
      <div className="space-y-3">
        {coupons.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#121216] p-10 text-center text-sm text-[#A1A1AA]">
            Nenhum cupom cadastrado ainda. Crie seu primeiro cupom acima.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {coupons.map((coupon) => (
              <div key={coupon.id} className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#121216] p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-md border border-[#F5C451]/35 bg-[#F5C451]/10 px-2.5 py-0.5 font-mono text-sm font-bold text-[#F5C451]">
                        {coupon.code}
                      </span>
                      <span className="ml-2 text-sm font-semibold text-white">
                        {coupon.discountType === 'percent'
                          ? `${coupon.discountValue}% OFF`
                          : `${formatCurrency(coupon.discountValue)} OFF`}
                      </span>
                    </div>
                    <span className={`text-xs font-medium ${coupon.isActive ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {coupon.isActive ? 'Ativo' : 'Pausado'}
                    </span>
                  </div>
                  {coupon.description && <p className="mt-1.5 text-xs text-[#A1A1AA]">{coupon.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#A1A1AA]">
                    <span>Mínimo: {formatCurrency(coupon.minOrderValue)}</span>
                    <span>
                      Usos: {coupon.usedCount} / {coupon.maxUses ?? '∞'}
                    </span>
                    {coupon.expiresAt && <span>Validade: {coupon.expiresAt.split('-').reverse().join('/')}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => handleEdit(coupon)}
                    className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#18181D] text-xs font-medium text-white hover:border-[#DC2626]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggle(coupon)}
                    title={coupon.isActive ? 'Pausar cupom' : 'Ativar cupom'}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18181D] text-[#FAFAFA] hover:border-amber-400/50"
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  {deletingId === coupon.id ? (
                    <button
                      type="button"
                      onClick={() => void handleDelete(coupon)}
                      className="h-8 rounded-md bg-[#DC2626] px-2.5 text-xs font-semibold text-white"
                    >
                      Confirmar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeletingId(coupon.id)}
                      title="Excluir cupom"
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:border-[#DC2626] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
