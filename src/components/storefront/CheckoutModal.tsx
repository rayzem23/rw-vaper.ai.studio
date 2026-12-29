import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  QrCode,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type {
  AppliedCoupon,
  CartItem,
  CustomerFormValues,
  OrderReceipt,
  PaymentConfig,
  PaymentMethod,
  Region,
} from '../../types/store';
import { buildWhatsAppUrl, formatCepMask, formatCurrency, formatPhoneMask } from '../../utils/format';
import { CouponField } from './CouponField';
import { PixQrCanvas } from './PixQrCanvas';

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  selectedRegion: Region | null;
  paymentConfig: PaymentConfig;
  appliedCoupon: AppliedCoupon | null;
  onApplyCoupon: (coupon: AppliedCoupon) => void;
  onRemoveCoupon: () => void;
  onClose: () => void;
  onOrderSuccess: (receipt: OrderReceipt) => void;
}

const CARD_BRANDS = ['', 'Mastercard', 'Visa', 'Elo', 'Hipercard', 'Amex', 'Outra'];

function formatPaymentSummaryLines(receipt: OrderReceipt): string[] {
  const { payment } = receipt;
  if (payment.method === 'pix') {
    return [
      `Pagamento: *Pix* (${payment.status})`,
      payment.pixPayload ? `TxID Pix: ${payment.pixTxid}` : 'Pix: Solicitar chave/QR pelo atendimento',
    ];
  }

  const instLabel =
    payment.cardType === 'Crédito'
      ? `${payment.cardInstallments}x de ${formatCurrency(receipt.total / Math.max(1, payment.cardInstallments))}`
      : 'à vista';
  const brandLabel = payment.cardBrand ? ` · ${payment.cardBrand}` : '';
  return [
    `Pagamento: *Cartão de ${payment.cardType || 'Crédito'}* (${instLabel}${brandLabel})`,
    `Cobrança: ${payment.cardChannel || 'Maquininha na entrega'} (${payment.status})`,
  ];
}

export function CheckoutModal({
  isOpen,
  items,
  selectedRegion,
  paymentConfig,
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

  // Forma de pagamento
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [cardType, setCardType] = useState<'Crédito' | 'Débito'>('Crédito');
  const [installments, setInstallments] = useState<number>(1);
  const [cardBrand, setCardBrand] = useState<string>('');
  const [cardChannel, setCardChannel] = useState<'Maquininha na entrega' | 'Link de pagamento'>(
    paymentConfig.cardMode === 'link' ? 'Link de pagamento' : 'Maquininha na entrega'
  );

  const [cepLoading, setCepLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  useEffect(() => {
    if (isOpen && selectedRegion && !receipt) {
      setForm((prev) => ({
        ...prev,
        city: prev.city || selectedRegion.name,
      }));
    }
  }, [isOpen, selectedRegion, receipt]);

  useEffect(() => {
    if (!paymentConfig.cardEnabled && paymentMethod === 'card') {
      setPaymentMethod('pix');
    }
    if (paymentConfig.cardMode === 'delivery') {
      setCardChannel('Maquininha na entrega');
    } else if (paymentConfig.cardMode === 'link' && paymentConfig.cardPaymentLink) {
      setCardChannel('Link de pagamento');
    }
    if (installments > paymentConfig.cardMaxInstallments) {
      setInstallments(1);
    }
  }, [paymentConfig, paymentMethod, installments]);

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

  const handleCopyPix = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2600);
    } catch {
      // Fallback silencioso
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
        payment:
          paymentMethod === 'pix'
            ? { method: 'pix' }
            : {
                method: 'card',
                cardType,
                installments: cardType === 'Crédito' ? installments : 1,
                cardBrand,
                cardChannel,
              },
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
      setCopiedPix(false);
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
          ...formatPaymentSummaryLines(receipt),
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

  const installmentOptions = Array.from({ length: Math.max(1, paymentConfig.cardMaxInstallments) }, (_, idx) => idx + 1);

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
                    com prazo estimado de <strong className="text-white">{receipt.deliveryTime}</strong>.
                  </p>
                </div>
              </div>

              {/* Bloco de Pagamento no Comprovante */}
              {receipt.payment.method === 'pix' ? (
                <div className="rounded-xl border border-[#DC2626]/30 bg-[#0B0B0E] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
                    <QrCode className="h-4 w-4" />
                    <span>Pagamento via Pix</span>
                  </div>

                  {receipt.payment.pixPayload ? (
                    <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                      <PixQrCanvas payload={receipt.payment.pixPayload} size={196} className="shrink-0" />

                      <div className="w-full flex-1 space-y-3 text-xs">
                        <div>
                          <p className="text-sm font-semibold text-white">
                            Escaneie o QR Code no aplicativo do seu banco
                          </p>
                          <p className="mt-0.5 text-[#A1A1AA]">
                            Valor exato: <strong className="font-mono text-white">{formatCurrency(receipt.total)}</strong>
                            {' · '}Recebedor: <strong className="text-white">{receipt.payment.pixReceiverName}</strong>
                            {' · '}
                            {receipt.payment.pixCity}
                          </p>
                        </div>

                        <div className="rounded-lg border border-white/10 bg-[#121216] p-2.5">
                          <span className="block text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                            Chave Pix
                          </span>
                          <span className="mt-0.5 block break-all font-mono text-xs text-white">
                            {receipt.payment.pixKey}
                          </span>
                        </div>

                        <div className="rounded-lg border border-white/10 bg-[#121216] p-2.5">
                          <span className="block text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                            Pix Copia e Cola
                          </span>
                          <p className="mt-0.5 max-h-14 overflow-y-auto break-all font-mono text-[11px] text-[#A1A1AA]">
                            {receipt.payment.pixPayload}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCopyPix(receipt.payment.pixPayload)}
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EF4444]"
                        >
                          {copiedPix ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          <span>{copiedPix ? 'Código Pix copiado!' : 'Copiar código Pix Copia e Cola'}</span>
                        </button>

                        <p className="text-[11px] text-[#A1A1AA]">
                          Após efetuar o pagamento, envie o comprovante no botão do WhatsApp abaixo para agilizar a
                          separação.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
                      A chave Pix da loja ainda não foi configurada no painel administrativo. Envie o resumo do pedido
                      pelo WhatsApp abaixo para receber a chave Pix oficial e concluir o pagamento.
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 bg-[#0B0B0E] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
                    <CreditCard className="h-4 w-4" />
                    <span>Pagamento no Cartão</span>
                  </div>
                  <div className="mt-3 space-y-2 text-sm text-[#FAFAFA]">
                    <p>
                      Modalidade:{' '}
                      <strong className="text-white">
                        {receipt.payment.cardType}
                        {receipt.payment.cardType === 'Crédito'
                          ? ` (${receipt.payment.cardInstallments}x de ${formatCurrency(
                              receipt.total / Math.max(1, receipt.payment.cardInstallments)
                            )})`
                          : ' (à vista)'}
                      </strong>
                      {receipt.payment.cardBrand ? ` · ${receipt.payment.cardBrand}` : ''}
                    </p>
                    <p className="text-xs text-[#A1A1AA]">
                      Forma de cobrança:{' '}
                      <strong className="text-white">{receipt.payment.cardChannel}</strong>
                    </p>
                  </div>

                  {receipt.payment.cardChannel === 'Link de pagamento' && receipt.payment.cardPaymentLink ? (
                    <div className="mt-4 space-y-2">
                      <a
                        href={receipt.payment.cardPaymentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EF4444]"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>Abrir link seguro de pagamento</span>
                      </a>
                      <p className="text-[11px] text-[#A1A1AA]">
                        Você será direcionado para o ambiente seguro da operadora de pagamento.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg border border-white/10 bg-[#121216] p-3 text-xs text-[#A1A1AA]">
                      O entregador levará a maquininha no endereço informado. Confirme seu pedido no WhatsApp abaixo
                      para iniciar o envio.
                    </p>
                  )}
                </div>
              )}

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

              {/* Forma de Pagamento */}
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#0B0B0E] p-4 sm:p-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Forma de Pagamento</h3>
                  <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                    Escolha Pix com QR Code ou pagamento no cartão.
                  </p>
                </div>

                <div className={`grid grid-cols-1 gap-3 ${paymentConfig.cardEnabled ? 'sm:grid-cols-2' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pix')}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      paymentMethod === 'pix'
                        ? 'border-[#DC2626] bg-[#DC2626]/10'
                        : 'border-white/10 bg-[#121216] hover:border-white/25'
                    }`}
                  >
                    <QrCode
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        paymentMethod === 'pix' ? 'text-[#DC2626]' : 'text-[#A1A1AA]'
                      }`}
                    />
                    <div>
                      <span className="block text-sm font-semibold text-white">Pix (QR Code)</span>
                      <span className="block text-[11px] text-[#A1A1AA]">
                        {paymentConfig.pixConfigured
                          ? 'Gera QR Code e Copia e Cola na confirmação'
                          : 'Chave enviada após confirmação no WhatsApp'}
                      </span>
                    </div>
                  </button>

                  {paymentConfig.cardEnabled && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        paymentMethod === 'card'
                          ? 'border-[#DC2626] bg-[#DC2626]/10'
                          : 'border-white/10 bg-[#121216] hover:border-white/25'
                      }`}
                    >
                      <CreditCard
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          paymentMethod === 'card' ? 'text-[#DC2626]' : 'text-[#A1A1AA]'
                        }`}
                      />
                      <div>
                        <span className="block text-sm font-semibold text-white">Cartão (Crédito / Débito)</span>
                        <span className="block text-[11px] text-[#A1A1AA]">
                          {paymentConfig.cardMode === 'link'
                            ? 'Via link seguro de pagamento'
                            : paymentConfig.cardMode === 'both'
                              ? 'Maquininha na entrega ou link seguro'
                              : 'Na maquininha durante a entrega'}
                        </span>
                      </div>
                    </button>
                  )}
                </div>

                {paymentMethod === 'card' && paymentConfig.cardEnabled && (
                  <div className="space-y-4 rounded-xl border border-white/10 bg-[#121216] p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium text-[#FAFAFA]">Modalidade *</label>
                        <select
                          value={cardType}
                          onChange={(e) => {
                            const val = e.target.value as 'Crédito' | 'Débito';
                            setCardType(val);
                            if (val === 'Débito') setInstallments(1);
                          }}
                          className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
                        >
                          <option value="Crédito">Crédito</option>
                          <option value="Débito">Débito</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium text-[#FAFAFA]">Parcelamento</label>
                        <select
                          value={cardType === 'Débito' ? 1 : installments}
                          disabled={cardType === 'Débito'}
                          onChange={(e) => setInstallments(Number(e.target.value))}
                          className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none disabled:opacity-50"
                        >
                          {installmentOptions.map((n) => (
                            <option key={n} value={n}>
                              {n}x de {formatCurrency(total / n)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium text-[#FAFAFA]">
                          Bandeira (opcional)
                        </label>
                        <select
                          value={cardBrand}
                          onChange={(e) => setCardBrand(e.target.value)}
                          className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
                        >
                          {CARD_BRANDS.map((brand) => (
                            <option key={brand || 'none'} value={brand}>
                              {brand || 'Não informar'}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {paymentConfig.cardMode === 'both' && paymentConfig.cardPaymentLink && (
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium text-[#FAFAFA]">
                          Como prefere pagar no cartão?
                        </label>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(['Maquininha na entrega', 'Link de pagamento'] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => setCardChannel(option)}
                              className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                                cardChannel === option
                                  ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                                  : 'border-white/10 bg-[#09090B] text-[#A1A1AA] hover:text-white'
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-[11px] text-emerald-200/90">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        Por segurança, nunca solicitamos nem armazenamos número do cartão, validade ou CVV neste site.
                        A cobrança é feita diretamente na maquininha ou pelo link seguro da operadora.
                      </span>
                    </div>
                  </div>
                )}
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
                  <span>
                    {paymentMethod === 'pix'
                      ? `Confirmar e gerar Pix · ${formatCurrency(total)}`
                      : `Confirmar pedido (Cartão) · ${formatCurrency(total)}`}
                  </span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
