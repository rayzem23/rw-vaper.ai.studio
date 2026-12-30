import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type {
  AppliedCoupon,
  CartItem,
  CustomerFormValues,
  OrderReceipt,
  Region,
} from '../../types/store';
import { buildWhatsAppUrl, formatCepMask, formatCurrency, formatPhoneMask } from '../../utils/format';
import { CouponField } from './CouponField';

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  selectedRegion: Region | null;
  appliedCoupon: AppliedCoupon | null;
  onApplyCoupon: (coupon: AppliedCoupon) => void;
  onRemoveCoupon: () => void;
  onClose: () => void;
  onOrderSuccess: (receipt: OrderReceipt) => void;
}

export function CheckoutModal({
  isOpen,
  items,
  selectedRegion,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
  onClose,
  onOrderSuccess,
}: CheckoutModalProps) {
  const [form, setForm] = useState<CustomerFormValues>({
    fullName: '',
    phone: '',
    cep: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: selectedRegion?.name ?? '',
    reference: '',
  });
  const [notes, setNotes] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);

  const [cepLoading, setCepLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  useEffect(() => {
    if (isOpen && selectedRegion && !receipt) {
      setForm((prev) => ({
        ...prev,
        city: prev.city || selectedRegion.name,
      }));
    }
  }, [isOpen, selectedRegion, receipt]);

  if (!isOpen) return null;

  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discountAmount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const total = Math.max(0, subtotal - discountAmount);

  const handleCepLookup = async (rawCep?: string) => {
    const clean = (rawCep ?? form.cep).replace(/\D/g, '');
    if (clean.length !== 8) return;
    setCepLoading(true);
    try {
      const data = await api.lookupCep(clean);
      setForm((prev) => ({
        ...prev,
        street: data.street || prev.street,
        neighborhood: data.neighborhood || prev.neighborhood,
        city: data.city || prev.city,
      }));
    } catch {
      // Usuário pode preencher manualmente caso o serviço externo não responda
    } finally {
      setCepLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedRegion) {
      setError('Selecione uma região de atendimento antes de finalizar.');
      return;
    }
    if (items.length === 0) {
      setError('Seu carrinho está vazio.');
      return;
    }
    if (!ageConfirmed) {
      setError('Confirme ser maior de 18 anos para prosseguir conforme exigência legal.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createOrder({
        regionSlug: selectedRegion.slug,
        ageConfirmed,
        couponCode: appliedCoupon?.code || undefined,
        customer: form,
        notes,
        payment: { method: 'pix' },
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
        })),
      });
      setReceipt(res.order);
      onOrderSuccess(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (receipt) {
      setReceipt(null);
      setNotes('');
      setAgeConfirmed(false);
    }
    setError(null);
    onClose();
  };

  const whatsappSummaryUrl = receipt
    ? buildWhatsAppUrl(
        receipt.regionWhatsapp,
        [
          `*Novo Pedido RW VAPER #${receipt.orderCode}*`,
          `Região: ${receipt.regionName}`,
          `Cliente: ${receipt.customer.fullName}`,
          `Telefone: ${receipt.customer.phone}`,
          `Endereço: ${receipt.customer.street}, ${receipt.customer.number}${
            receipt.customer.complement ? ` (${receipt.customer.complement})` : ''
          } - ${receipt.customer.neighborhood}, ${receipt.customer.city} · CEP ${receipt.customer.cep}`,
          `Referência: ${receipt.customer.reference}`,
          '',
          '*Itens:*',
          ...receipt.items.map(
            (it) => `• ${it.quantity}x ${it.productName} (${it.variantName}) - ${formatCurrency(it.lineTotal)}`
          ),
          '',
          ...(receipt.discountAmount && receipt.discountAmount > 0
            ? [
                `Subtotal: ${formatCurrency(receipt.subtotal)}`,
                `Cupom ${receipt.couponCode || ''}: -${formatCurrency(receipt.discountAmount)}`,
              ]
            : []),
          `Total: *${formatCurrency(receipt.total)}*`,
        ].join('\n')
      )
    : '#';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {receipt ? 'Pedido Confirmado' : 'Finalizar Pedido'}
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              {receipt
                ? `Protocolo ${receipt.orderCode} registrado para ${receipt.regionName}`
                : `Entrega em ${selectedRegion?.name ?? 'Pernambuco - PE'} · ${selectedRegion?.deliveryTime ?? ''}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar checkout"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {receipt ? (
            <div className="space-y-6">
              <div className="flex items-start gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Pedido #{receipt.orderCode} confirmado com sucesso
                  </h3>
                  <p className="mt-1 text-sm text-[#A1A1AA]">
                    Seu pedido foi registrado no estoque de <strong className="text-white">{receipt.regionName}</strong>{' '}
                    com prazo estimado de <strong className="text-white">{receipt.deliveryTime}</strong>. Clique abaixo
                    para enviar o resumo no WhatsApp e combinar o pagamento.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-5">
                  <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    <MapPin className="h-3.5 w-3.5 text-[#DC2626]" />
                    <span>Informações de Entrega</span>
                  </h4>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="font-medium text-white">{receipt.customer.fullName}</div>
                    <div className="font-mono text-xs text-[#A1A1AA]">{receipt.customer.phone}</div>
                    <div className="pt-1 text-[#FAFAFA]">
                      {receipt.customer.street}, {receipt.customer.number}
                      {receipt.customer.complement ? ` · ${receipt.customer.complement}` : ''}
                    </div>
                    <div className="text-[#A1A1AA]">
                      {receipt.customer.neighborhood} · {receipt.customer.city}
                    </div>
                    <div className="font-mono text-xs text-[#A1A1AA]">CEP: {receipt.customer.cep}</div>
                    <div className="pt-1 text-xs text-[#A1A1AA]">
                      <span className="text-white">Referência:</span> {receipt.customer.reference}
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">Resumo dos Itens</h4>
                  <ul className="mt-3 divide-y divide-white/10 text-sm">
                    {receipt.items.map((item, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2 py-2 first:pt-0">
                        <div>
                          <span className="font-medium text-white">
                            {item.quantity}x {item.productName}
                          </span>
                          <span className="block text-xs text-[#A1A1AA]">{item.variantName}</span>
                        </div>
                        <span className="font-mono tabular-nums text-[#FAFAFA]">
                          {formatCurrency(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs">
                    <div className="flex justify-between text-[#A1A1AA]">
                      <span>Subtotal</span>
                      <span className="font-mono tabular-nums">{formatCurrency(receipt.subtotal)}</span>
                    </div>
                    {receipt.discountAmount && receipt.discountAmount > 0 ? (
                      <div className="flex justify-between text-emerald-400">
                        <span>Desconto {receipt.couponCode ? `(${receipt.couponCode})` : ''}</span>
                        <span className="font-mono tabular-nums">-{formatCurrency(receipt.discountAmount)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between pt-1 text-sm font-bold text-white">
                      <span>Total</span>
                      <span className="font-mono tabular-nums">{formatCurrency(receipt.total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href={whatsappSummaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#EF4444]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Enviar resumo ao WhatsApp ({receipt.regionName})</span>
                </a>
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex h-12 items-center justify-center rounded-lg border border-white/15 bg-[#18181D] px-6 text-sm font-medium text-white hover:bg-white/10"
                >
                  Voltar ao catálogo
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-sm text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>{error}</span>
                </div>
              )}

              {/* Conferência rápida dos itens + Cupom */}
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <span>Itens do pedido ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-mono tabular-nums text-white">Total: {formatCurrency(total)}</span>
                </div>
                <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
                  {items.map((item) => (
                    <div key={`${item.productId}-${item.variantId}`} className="flex justify-between text-[#FAFAFA]">
                      <span>
                        {item.quantity}x {item.productName} · <span className="text-[#A1A1AA]">{item.variantName}</span>
                      </span>
                      <span className="font-mono tabular-nums">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-white/10 pt-3">
                  <CouponField
                    items={items}
                    appliedCoupon={appliedCoupon}
                    onApplyCoupon={onApplyCoupon}
                    onRemoveCoupon={onRemoveCoupon}
                    compact
                  />
                  {discountAmount > 0 && appliedCoupon && (
                    <div className="mt-2 flex items-center justify-between text-xs text-emerald-400">
                      <span>
                        Subtotal {formatCurrency(subtotal)} · Cupom {appliedCoupon.code}
                      </span>
                      <span className="font-mono tabular-nums">-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Dados do cliente e entrega */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Nome completo *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Seu nome completo"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Telefone / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: formatPhoneMask(e.target.value) })}
                    placeholder="(81) 99999-9999"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">CEP *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={form.cep}
                      onChange={(e) => {
                        const masked = formatCepMask(e.target.value);
                        setForm({ ...form, cep: masked });
                        if (masked.replace(/\D/g, '').length === 8) {
                          void handleCepLookup(masked);
                        }
                      }}
                      placeholder="00000-000"
                      className="h-11 flex-1 rounded-lg border border-white/10 bg-[#09090B] px-3.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCepLookup()}
                      disabled={cepLoading}
                      title="Buscar endereço pelo CEP"
                      className="flex h-11 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] px-3 text-xs text-[#FAFAFA] hover:border-white/25"
                    >
                      {cepLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Rua / Avenida *</label>
                  <input
                    type="text"
                    required
                    value={form.street}
                    onChange={(e) => setForm({ ...form, street: e.target.value })}
                    placeholder="Nome da rua"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Número *</label>
                  <input
                    type="text"
                    required
                    value={form.number}
                    onChange={(e) => setForm({ ...form, number: e.target.value })}
                    placeholder="Ex: 245"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Complemento</label>
                  <input
                    type="text"
                    value={form.complement}
                    onChange={(e) => setForm({ ...form, complement: e.target.value })}
                    placeholder="Apto, bloco, casa"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Bairro *</label>
                  <input
                    type="text"
                    required
                    value={form.neighborhood}
                    onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                    placeholder="Bairro"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Cidade *</label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Cidade"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">
                    Referência para localização *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.reference}
                    onChange={(e) => setForm({ ...form, reference: e.target.value })}
                    placeholder="Ex: Próximo à praça principal, portão preto"
                    className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Observações (opcional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Instruções adicionais para o entregador ou atendimento"
                    className="w-full rounded-lg border border-white/10 bg-[#09090B] p-3 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-[#0B0B0E] p-3.5">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#09090B] accent-[#DC2626]"
                />
                <span className="text-xs leading-relaxed text-[#A1A1AA]">
                  Declaro ter <strong className="text-white">18 anos ou mais</strong> e estar ciente das exigências
                  legais aplicáveis e das condições de disponibilidade em{' '}
                  <strong className="text-white">{selectedRegion?.name}</strong>.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-sm font-semibold text-white transition-colors hover:bg-[#EF4444] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Confirmando pedido...</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="h-4 w-4" />
                    <span>Confirmar pedido · {formatCurrency(total)}</span>
                  </>
                )}
              </button>
              <p className="text-center text-[11px] text-[#A1A1AA]">
                Ao confirmar, você será direcionado para enviar o resumo e combinar o pagamento pelo WhatsApp.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
