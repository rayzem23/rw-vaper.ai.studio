import { Loader2, LogOut, MapPin, Package, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { CustomerOrderSummary, CustomerProfile } from '../../types/store';
import { formatCurrency } from '../../utils/format';

interface CustomerAccountModalProps {
  isOpen: boolean;
  token: string | null;
  customer: CustomerProfile | null;
  onClose: () => void;
  onProfileRefreshed: (customer: CustomerProfile) => void;
  onLogout: () => void;
}

export function CustomerAccountModal({
  isOpen,
  token,
  customer,
  onClose,
  onProfileRefreshed,
  onLogout,
}: CustomerAccountModalProps) {
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);

  useEffect(() => {
    if (!isOpen || !token) return;
    let active = true;
    setLoading(true);
    api
      .getCustomerMe(token)
      .then((res) => {
        if (!active) return;
        onProfileRefreshed(res.customer);
        setOrders(res.orders);
      })
      .catch(() => {
        // Caso o token tenha expirado, o usuário pode sair
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, token, onProfileRefreshed]);

  if (!isOpen || !customer) return null;

  const hasAddress = Boolean(customer.street && customer.city);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DC2626]/40 bg-[#DC2626]/15 text-[#DC2626]">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">{customer.fullName}</h2>
              <p className="text-xs text-[#A1A1AA]">{customer.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar minha conta"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Endereço salvo */}
          <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
              <MapPin className="h-3.5 w-3.5 text-[#DC2626]" />
              <span>Endereço salvo para entregas</span>
            </div>
            {hasAddress ? (
              <div className="mt-2.5 space-y-1 text-sm text-[#FAFAFA]">
                <p>
                  {customer.street}, {customer.number}
                  {customer.complement ? ` · ${customer.complement}` : ''}
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  {customer.neighborhood} · {customer.city} · CEP {customer.cep}
                </p>
                {customer.phone && <p className="font-mono text-xs text-[#A1A1AA]">{customer.phone}</p>}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#A1A1AA]">
                Seu endereço será salvo automaticamente ao concluir seu próximo pedido para preencher o checkout mais
                rápido.
              </p>
            )}
          </div>

          {/* Meus Pedidos */}
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
              <Package className="h-3.5 w-3.5 text-[#DC2626]" />
              <span>Meus Pedidos</span>
            </div>

            {loading ? (
              <div className="flex items-center justify-center rounded-xl border border-white/10 bg-[#0B0B0E] py-10 text-xs text-[#A1A1AA]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#DC2626]" />
                <span>Carregando pedidos...</span>
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0B0E] px-4 py-8 text-center text-xs text-[#A1A1AA]">
                Você ainda não realizou pedidos conectado nesta conta.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div key={order.id} className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-white">#{order.orderCode}</span>
                        <span className="ml-2 text-xs text-[#A1A1AA]">{order.regionName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-white/5 px-2 py-0.5 text-[11px] font-medium text-[#FAFAFA]">
                          {order.status}
                        </span>
                        <span className="font-mono text-sm font-bold text-white">{formatCurrency(order.total)}</span>
                      </div>
                    </div>
                    <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5 text-xs text-[#A1A1AA]">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span>
                            {item.quantity}x {item.productName} ({item.variantName})
                          </span>
                          <span className="font-mono tabular-nums text-[#FAFAFA]">
                            {formatCurrency(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
          <button
            type="button"
            onClick={() => {
              onLogout();
              onClose();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-[#18181D] px-4 text-xs font-medium text-[#A1A1AA] hover:border-[#DC2626]/50 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5 text-[#DC2626]" />
            <span>Sair da conta</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#DC2626] px-5 text-xs font-semibold text-white hover:bg-[#EF4444]"
          >
            Voltar à loja
          </button>
        </div>
      </div>
    </div>
  );
}
