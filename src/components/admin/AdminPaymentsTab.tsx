import { Check, CreditCard, Loader2, QrCode, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../services/api';
import type {
  AdminOrder,
  AdminPaymentSettings,
  CardMode,
  PaymentStatus,
  PixKeyType,
} from '../../types/store';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { PixQrCanvas } from '../storefront/PixQrCanvas';

interface AdminPaymentsTabProps {
  token: string;
  orders: AdminOrder[];
  initialSettings: AdminPaymentSettings;
  onSavedSettings: (settings: AdminPaymentSettings) => void;
  onUpdatedPaymentStatus: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

const PAYMENT_STATUS_OPTIONS: PaymentStatus[] = ['Aguardando pagamento', 'Pago', 'Estornado'];

export function AdminPaymentsTab({
  token,
  orders,
  initialSettings,
  onSavedSettings,
  onUpdatedPaymentStatus,
  onError,
  onSuccess,
}: AdminPaymentsTabProps) {
  const [settings, setSettings] = useState<AdminPaymentSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [filterMethod, setFilterMethod] = useState<'all' | 'pix' | 'card'>('all');

  const stats = useMemo(() => {
    const pixOrders = orders.filter((o) => (o.payment_method || 'pix') === 'pix');
    const cardOrders = orders.filter((o) => o.payment_method === 'card');
    const pending = orders.filter((o) => (o.payment_status || 'Aguardando pagamento') === 'Aguardando pagamento');
    const paid = orders.filter((o) => o.payment_status === 'Pago');
    return {
      pixCount: pixOrders.length,
      cardCount: cardOrders.length,
      pendingCount: pending.length,
      paidTotal: paid.reduce((acc, o) => acc + Number(o.total || 0), 0),
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filterMethod === 'all') return orders;
    return orders.filter((o) => (o.payment_method || 'pix') === filterMethod);
  }, [orders, filterMethod]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updatePaymentSettings(token, settings);
      setSettings(res.paymentSettings);
      onSavedSettings(res.paymentSettings);
      onSuccess('Configurações de pagamento salvas com sucesso.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao salvar configurações de pagamento.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewPix = async () => {
    setPreviewLoading(true);
    try {
      const res = await api.previewPixQr(token, {
        pixKeyType: settings.pixKeyType,
        pixKey: settings.pixKey,
        pixReceiverName: settings.pixReceiverName,
        pixCity: settings.pixCity,
        amount: 10,
      });
      setPreviewPayload(res.payload);
      onSuccess('QR Code Pix de teste (R$ 10,00) gerado.');
    } catch (err) {
      setPreviewPayload('');
      onError(err instanceof Error ? err.message : 'Informe uma chave Pix válida para testar.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleStatusChange = async (orderId: number, status: PaymentStatus) => {
    try {
      await api.updateOrderPaymentStatus(token, orderId, status);
      onSuccess(`Status de pagamento atualizado para "${status}".`);
      await onUpdatedPaymentStatus();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao atualizar status de pagamento.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Pagamentos</h1>
        <p className="text-xs text-[#A1A1AA]">
          Configure seu QR Code Pix, as opções de Cartão e acompanhe o status financeiro de cada pedido.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <span className="text-xs text-[#A1A1AA]">Pedidos via Pix</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">{stats.pixCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <span className="text-xs text-[#A1A1AA]">Pedidos via Cartão</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">{stats.cardCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <span className="text-xs text-[#A1A1AA]">Aguardando Pagamento</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-400">{stats.pendingCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <span className="text-xs text-[#A1A1AA]">Total Confirmado (Pago)</span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {formatCurrency(stats.paidTotal)}
          </p>
        </div>
      </div>

      {/* Formulário de Configuração Pix + Cartão */}
      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Card Pix */}
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#121216] p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#DC2626]" />
              <h2 className="font-display text-base font-semibold text-white">Configuração Pix (QR Code)</h2>
            </div>
            <span
              className={`text-xs font-medium ${settings.pixKey.trim() ? 'text-emerald-400' : 'text-amber-400'}`}
            >
              {settings.pixKey.trim() ? 'Ativo' : 'Chave pendente'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">Tipo da Chave</label>
              <select
                value={settings.pixKeyType}
                onChange={(e) => setSettings({ ...settings, pixKeyType: e.target.value as PixKeyType })}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
              >
                <option value="evp">Chave aleatória (EVP)</option>
                <option value="phone">Telefone / Celular</option>
                <option value="cpf">CPF</option>
                <option value="cnpj">CNPJ</option>
                <option value="email">E-mail</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">Cidade do Recebedor</label>
              <input
                type="text"
                value={settings.pixCity}
                onChange={(e) => setSettings({ ...settings, pixCity: e.target.value })}
                placeholder="RECIFE"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">Sua Chave Pix</label>
            <input
              type="text"
              value={settings.pixKey}
              onChange={(e) => setSettings({ ...settings, pixKey: e.target.value })}
              placeholder="Cole sua chave Pix real aqui"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">Nome do Recebedor / Loja</label>
            <input
              type="text"
              value={settings.pixReceiverName}
              onChange={(e) => setSettings({ ...settings, pixReceiverName: e.target.value })}
              placeholder="RW VAPER"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handlePreviewPix()}
              disabled={previewLoading}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-[#18181D] px-3.5 text-xs font-medium text-white hover:border-[#DC2626]"
            >
              {previewLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <QrCode className="h-3.5 w-3.5" />}
              <span>Testar QR Code (R$ 10,00)</span>
            </button>
          </div>

          {previewPayload && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-[#0B0B0E] p-4 sm:flex-row">
              <PixQrCanvas payload={previewPayload} size={132} className="shrink-0" />
              <div className="w-full space-y-1 text-xs">
                <p className="font-semibold text-white">Prévia pronta para escanear</p>
                <p className="text-[#A1A1AA]">
                  Aponte a câmera do app do banco para confirmar se os dados do recebedor aparecem corretamente.
                </p>
                <p className="break-all font-mono text-[10px] text-zinc-500">{previewPayload}</p>
              </div>
            </div>
          )}
        </section>

        {/* Card Cartão */}
        <section className="flex flex-col justify-between space-y-4 rounded-xl border border-white/10 bg-[#121216] p-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#DC2626]" />
                <h2 className="font-display text-base font-semibold text-white">Configuração de Cartão</h2>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-white">
                <input
                  type="checkbox"
                  checked={settings.cardEnabled}
                  onChange={(e) => setSettings({ ...settings, cardEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#DC2626]"
                />
                <span>Ativo no checkout</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">Modo de Cobrança</label>
                <select
                  value={settings.cardMode}
                  onChange={(e) => setSettings({ ...settings, cardMode: e.target.value as CardMode })}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
                >
                  <option value="delivery">Maquininha na entrega</option>
                  <option value="link">Link seguro externo</option>
                  <option value="both">Ambos (cliente escolhe)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">Máximo de Parcelas</label>
                <select
                  value={settings.cardMaxInstallments}
                  onChange={(e) => setSettings({ ...settings, cardMaxInstallments: Number(e.target.value) })}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-xs text-white focus:border-[#DC2626] focus:outline-none"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      Até {n}x no crédito
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#FAFAFA]">
                Link externo de pagamento (HTTPS opcional)
              </label>
              <input
                type="url"
                value={settings.cardPaymentLink}
                onChange={(e) => setSettings({ ...settings, cardPaymentLink: e.target.value })}
                placeholder="https://link.mercadopago.com.br/..."
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#A1A1AA]">
                Use o link oficial do seu provedor (Mercado Pago, InfinitePay, PagBank, SumUp ou Stone).
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-[11px] text-emerald-200/90">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Por segurança e proteção aos clientes, este painel registra apenas a preferência de pagamento
                (crédito/débito, parcelas, bandeira e canal). Número de cartão, validade e CVV nunca são coletados nem
                salvos no servidor.
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#EF4444] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Salvar configurações de pagamento</span>
            </button>
          </div>
        </section>
      </form>

      {/* Tabela de Registros de Pagamento */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Registros de Pagamento ({filteredOrders.length})
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Acompanhe todos os dados de cobrança enviados pelos clientes em cada pedido.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {([
              ['all', 'Todos'],
              ['pix', 'Pix'],
              ['card', 'Cartão'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterMethod(key)}
                className={`h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                  filterMethod === key
                    ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                    : 'border-white/10 bg-[#121216] text-[#A1A1AA] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#121216] p-8 text-center text-sm text-[#A1A1AA]">
            Nenhum registro de pagamento encontrado para este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#121216]">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-white/10 bg-[#0D0D11] uppercase tracking-wider text-[#A1A1AA]">
                <tr>
                  <th className="px-4 py-3">Pedido / Data</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Método</th>
                  <th className="px-4 py-3">Detalhes da Cobrança</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-right">Status do Pagamento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredOrders.map((order) => {
                  const method = order.payment_method || 'pix';
                  const payStatus = (order.payment_status || 'Aguardando pagamento') as PaymentStatus;
                  return (
                    <tr key={order.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono font-bold text-white">{order.order_code}</p>
                        <p className="text-[11px] text-[#A1A1AA]">{formatDateTime(order.created_at)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{order.customer_name}</p>
                        <p className="font-mono text-[11px] text-[#A1A1AA]">{order.customer_phone}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            method === 'pix' ? 'text-emerald-400' : 'text-sky-400'
                          }`}
                        >
                          {method === 'pix' ? (
                            <QrCode className="h-3.5 w-3.5" />
                          ) : (
                            <CreditCard className="h-3.5 w-3.5" />
                          )}
                          <span>{method === 'pix' ? 'Pix' : 'Cartão'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#FAFAFA]">
                        {method === 'pix' ? (
                          <div>
                            <p>QR Code / Copia e Cola</p>
                            <p className="font-mono text-[11px] text-[#A1A1AA]">
                              {order.pix_txid ? `TxID: ${order.pix_txid}` : 'Aguardando chave/confirmação'}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p>
                              {order.card_type || 'Crédito'}
                              {order.card_type === 'Crédito' ? ` · ${order.card_installments || 1}x` : ' · à vista'}
                              {order.card_brand ? ` · ${order.card_brand}` : ''}
                            </p>
                            <p className="text-[11px] text-[#A1A1AA]">
                              {order.card_channel || 'Maquininha na entrega'}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-white">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <select
                          value={payStatus}
                          onChange={(e) => void handleStatusChange(order.id, e.target.value as PaymentStatus)}
                          className={`h-8 rounded-lg border bg-[#09090B] px-2.5 text-[11px] font-medium focus:border-[#DC2626] focus:outline-none ${
                            payStatus === 'Pago'
                              ? 'border-emerald-500/40 text-emerald-300'
                              : payStatus === 'Estornado'
                                ? 'border-[#DC2626]/40 text-red-300'
                                : 'border-amber-500/40 text-amber-300'
                          }`}
                        >
                          {PAYMENT_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="bg-[#09090B] text-white">
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
