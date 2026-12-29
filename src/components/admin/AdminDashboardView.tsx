import {
  AlertTriangle,
  BarChart3,
  Check,
  ClipboardList,
  CreditCard,
  Edit3,
  FolderTree,
  History,
  LogOut,
  MapPin,
  Package,
  Plus,
  Power,
  QrCode,
  Search,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import type {
  AdminCoupon,
  AdminDashboardData,
  AdminOrder,
  AdminPaymentSettings,
  AdminProduct,
  AuditLogEntry,
  Category,
} from '../../types/store';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { BrandWordmark } from '../BrandWordmark';
import { AdminCouponsTab } from './AdminCouponsTab';
import { AdminPaymentsTab } from './AdminPaymentsTab';
import { AdminProductFormModal } from './AdminProductFormModal';

interface AdminDashboardViewProps {
  token: string;
  adminUsername: string;
  onLogout: () => void;
  onDataChanged: () => void;
}

type AdminTab = 'overview' | 'products' | 'categories' | 'coupons' | 'orders' | 'payments' | 'history';

const ORDER_STATUS_OPTIONS = ['Recebido', 'Em separação', 'Saiu para entrega', 'Concluído', 'Cancelado'];

const DEFAULT_ADMIN_PAYMENT_SETTINGS: AdminPaymentSettings = {
  pixKeyType: 'evp',
  pixKey: '',
  pixReceiverName: 'RW VAPER',
  pixCity: 'RECIFE',
  cardEnabled: true,
  cardMode: 'delivery',
  cardPaymentLink: '',
  cardMaxInstallments: 6,
};

export function AdminDashboardView({
  token,
  adminUsername,
  onLogout,
  onDataChanged,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [regionsMeta, setRegionsMeta] = useState<Array<{ id: number; slug: string; name: string }>>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [adminRegions, setAdminRegions] = useState<
    Array<{
      id: number;
      slug: string;
      name: string;
      state: string;
      is_active: number;
      delivery_fee: number;
      delivery_time: string;
      whatsapp: string;
      pickup_info: string;
      notice: string;
    }>
  >([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<AdminPaymentSettings>(DEFAULT_ADMIN_PAYMENT_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Filtros de produtos
  const [prodSearch, setProdSearch] = useState('');
  const [prodStatusFilter, setProdStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Modal de produto
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);

  // Formulário de nova categoria
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      api.getAdminDashboard(token),
      api.getAdminProducts(token),
      api.getAdminCategories(token),
      api.getAdminRegions(token),
      api.getAdminOrders(token),
      api.getAuditLogs(token),
      api.getPaymentSettings(token),
      api.getAdminCoupons(token),
    ]);

    const [dashRes, prodRes, catRes, regRes, ordRes, logRes, payRes, coupRes] = results;
    const failedLabels: string[] = [];

    if (dashRes.status === 'fulfilled') setDashboard(dashRes.value);
    else failedLabels.push('indicadores');

    if (prodRes.status === 'fulfilled') {
      setProducts(prodRes.value.products);
      setRegionsMeta(prodRes.value.regions);
    } else {
      failedLabels.push('produtos');
    }

    if (catRes.status === 'fulfilled') setCategories(catRes.value.categories);
    else failedLabels.push('categorias');

    if (regRes.status === 'fulfilled') setAdminRegions(regRes.value.regions);
    else failedLabels.push('regiões');

    if (ordRes.status === 'fulfilled') setOrders(ordRes.value.orders);
    else failedLabels.push('pedidos');

    if (logRes.status === 'fulfilled') setAuditLogs(logRes.value.logs);
    else failedLabels.push('histórico');

    if (payRes.status === 'fulfilled') setPaymentSettings(payRes.value.paymentSettings);
    else failedLabels.push('pagamentos');

    if (coupRes.status === 'fulfilled') setCoupons(coupRes.value.coupons);
    else failedLabels.push('cupons');

    if (failedLabels.length > 0) {
      const firstRejected = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      const detail =
        firstRejected?.reason instanceof Error ? firstRejected.reason.message : 'Verifique a conexão com o servidor.';
      setError(`Não foi possível carregar: ${failedLabels.join(', ')}. ${detail}`);
    }

    setLoading(false);
  }, [token]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodStatusFilter === 'active' && !p.isActive) return false;
      if (prodStatusFilter === 'inactive' && p.isActive) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.variants.some((v) => v.name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [products, prodSearch, prodStatusFilter]);

  const handleToggleProduct = async (product: AdminProduct) => {
    try {
      await api.toggleProduct(token, product.id);
      showToast(`Produto "${product.name}" ${product.isActive ? 'desativado' : 'ativado'}.`);
      await loadAllAdminData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar status.');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await api.deleteProduct(token, id);
      setDeletingId(null);
      showToast('Produto excluído com sucesso.');
      await loadAllAdminData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir produto.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await api.createCategory(token, {
        name: newCatName.trim(),
        description: newCatDesc.trim(),
        displayOrder: categories.length + 1,
      });
      setNewCatName('');
      setNewCatDesc('');
      showToast('Categoria criada com sucesso.');
      await loadAllAdminData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar categoria.');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await api.deleteCategory(token, id);
      showToast('Categoria excluída.');
      await loadAllAdminData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir a categoria.');
    }
  };

  const handleSaveRegion = async (reg: (typeof adminRegions)[number]) => {
    try {
      await api.updateRegion(token, reg.id, {
        isActive: Boolean(reg.is_active),
        deliveryFee: 0,
        deliveryTime: reg.delivery_time,
        whatsapp: reg.whatsapp,
        pickupInfo: reg.pickup_info,
        notice: reg.notice,
      });
      showToast(`Região ${reg.name} atualizada.`);
      await loadAllAdminData();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar região.');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      await api.updateOrderStatus(token, orderId, status);
      showToast(`Status atualizado para "${status}".`);
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar pedido.');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Indicadores & Alertas', icon: BarChart3 },
    { id: 'products', label: 'Produtos & Estoque', icon: Package },
    { id: 'categories', label: 'Categorias & Regiões', icon: FolderTree },
    { id: 'coupons', label: 'Cupons de Desconto', icon: Tag },
    { id: 'orders', label: 'Pedidos', icon: ClipboardList },
    { id: 'payments', label: 'Pagamentos', icon: Wallet },
    { id: 'history', label: 'Histórico', icon: History },
  ];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-72px)] max-w-7xl flex-col lg:flex-row">
      {/* Barra lateral administrativa */}
      <aside className="w-full shrink-0 border-b border-white/10 bg-[#0D0D11] p-4 lg:w-64 lg:border-b-0 lg:border-r lg:p-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-4 lg:block">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Painel <BrandWordmark className="text-xs" />
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white">Olá, {adminUsername}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181D] px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-white lg:mt-3 lg:w-full lg:justify-center"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair da sessão</span>
          </button>
        </div>

        <nav className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#A1A1AA] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Área Principal */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        {feedback && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            <Check className="h-4 w-4 text-emerald-400" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 px-4 py-2.5 text-xs text-red-200">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="underline">
              Dispensar
            </button>
          </div>
        )}

        {loading && products.length === 0 && !dashboard ? (
          <div className="py-20 text-center text-sm text-[#A1A1AA]">Carregando painel administrativo...</div>
        ) : (
          <>
            {/* ABA 1: INDICADORES E ALERTAS DE ESTOQUE BAIXO */}
            {activeTab === 'overview' && dashboard && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">Indicadores de Operação</h1>
                    <p className="text-xs text-[#A1A1AA]">
                      Visão geral de catálogo, inventário regional e alertas de reposição.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-[#18181D] px-4 text-xs font-semibold text-white hover:border-[#DC2626]"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>Editar produtos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(null);
                        setProductModalOpen(true);
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#EF4444]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Novo produto</span>
                    </button>
                  </div>
                </div>

                {/* KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
                    <span className="text-xs text-[#A1A1AA]">Produtos Ativos</span>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                      {dashboard.stats.activeProducts}{' '}
                      <span className="text-sm font-normal text-[#A1A1AA]">/ {dashboard.stats.totalProducts}</span>
                    </p>
                  </div>
                  {dashboard.stockByRegion.map((reg) => (
                    <div key={reg.regionId} className="rounded-xl border border-white/10 bg-[#121216] p-4">
                      <span className="text-xs text-[#A1A1AA]">Estoque em {reg.regionName}</span>
                      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                        {reg.totalUnits} <span className="text-sm font-normal text-[#A1A1AA]">un.</span>
                      </p>
                    </div>
                  ))}
                  <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
                    <span className="text-xs text-[#A1A1AA]">Pedidos ({dashboard.stats.totalOrders})</span>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                      {formatCurrency(dashboard.stats.totalRevenue)}
                    </p>
                  </div>
                </div>

                {/* Alertas de Estoque Baixo */}
                <section className="rounded-xl border border-white/10 bg-[#121216]">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                      <h2 className="font-display text-base font-semibold text-white">
                        Alertas de Estoque Baixo ({dashboard.lowStockAlerts.length})
                      </h2>
                    </div>
                    <span className="text-xs text-[#A1A1AA]">Itens abaixo ou no limite mínimo</span>
                  </div>

                  {dashboard.lowStockAlerts.length === 0 ? (
                    <p className="p-6 text-sm text-[#A1A1AA]">
                      Todos os produtos e variantes estão com estoque saudável nas duas regiões.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {dashboard.lowStockAlerts.map((alert) => (
                        <div
                          key={`${alert.variantId}-${alert.regionId}`}
                          className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={alert.imageUrl}
                              alt={alert.productName}
                              referrerPolicy="no-referrer"
                              className="h-11 w-9 rounded border border-white/10 bg-black object-contain"
                            />
                            <div>
                              <p className="text-sm font-medium text-white">
                                {alert.productName} · <span className="text-[#A1A1AA]">{alert.variantName}</span>
                              </p>
                              <p className="text-xs text-[#A1A1AA]">
                                Região: <strong className="text-white">{alert.regionName}</strong> · Limite mínimo:{' '}
                                <span className="font-mono">{alert.threshold}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ${
                                alert.quantity === 0 ? 'text-[#EF4444]' : 'text-amber-400'
                              }`}
                            >
                              {alert.quantity === 0 ? 'Esgotado (0)' : `${alert.quantity} restantes`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const target = products.find((p) => p.id === alert.productId);
                                if (target) {
                                  setEditingProduct(target);
                                  setProductModalOpen(true);
                                }
                              }}
                              className="rounded-lg border border-white/15 bg-[#18181D] px-3 py-1.5 text-xs font-medium text-white hover:border-[#DC2626]"
                            >
                              Repor estoque
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ABA 2: PRODUTOS & ESTOQUE */}
            {activeTab === 'products' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-white">Produtos & Estoques</h1>
                    <p className="text-xs text-[#A1A1AA]">
                      Cadastre, edite, envie fotos e controle quantidades para Pernambuco - PE.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductModalOpen(true);
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#EF4444]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Adicionar produto</span>
                  </button>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
                    <input
                      type="search"
                      value={prodSearch}
                      onChange={(e) => setProdSearch(e.target.value)}
                      placeholder="Filtrar produtos ou sabores..."
                      className="h-10 w-full rounded-lg border border-white/10 bg-[#121216] pl-9 pr-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['all', 'active', 'inactive'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setProdStatusFilter(status)}
                        className={`h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                          prodStatusFilter === status
                            ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                            : 'border-white/10 bg-[#121216] text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {status === 'all' ? 'Todos' : status === 'active' ? 'Ativos' : 'Inativos'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cards compactos no mobile para editar sem rolagem lateral */}
                <div className="space-y-3 md:hidden">
                  {filteredProducts.map((product) => {
                    const totalQty = product.variants.reduce(
                      (acc, v) =>
                        acc +
                        regionsMeta.reduce((sum, r) => sum + (v.stockByRegion[r.id]?.quantity ?? 0), 0),
                      0
                    );
                    return (
                      <div key={product.id} className="rounded-xl border border-white/10 bg-[#121216] p-4">
                        <div className="flex items-start gap-3">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="h-16 w-12 shrink-0 rounded border border-white/10 bg-black object-contain"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{product.name}</p>
                            <p className="text-xs text-[#A1A1AA]">{product.categoryName}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                              <span className="font-mono font-bold text-white">{formatCurrency(product.price)}</span>
                              <span className={totalQty <= product.lowStockThreshold ? 'text-amber-400' : 'text-[#A1A1AA]'}>
                                {totalQty} un.
                              </span>
                              <span className={product.isActive ? 'text-emerald-400' : 'text-zinc-500'}>
                                {product.isActive ? 'Ativo' : 'Desativado'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(product);
                              setProductModalOpen(true);
                            }}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white hover:bg-[#EF4444]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleProduct(product)}
                            title={product.isActive ? 'Desativar produto' : 'Ativar produto'}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#FAFAFA]"
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          {deletingId === product.id ? (
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(product.id)}
                              className="h-9 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeletingId(product.id)}
                              title="Excluir produto"
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tabela completa no desktop */}
                <div className="hidden overflow-x-auto rounded-xl border border-white/10 bg-[#121216] md:block">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="border-b border-white/10 bg-[#0D0D11] text-xs uppercase tracking-wider text-[#A1A1AA]">
                      <tr>
                        <th className="px-4 py-3">Produto</th>
                        <th className="px-4 py-3">Categoria</th>
                        <th className="px-4 py-3 text-right">Preço</th>
                        <th className="px-4 py-3">Estoque Regional</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {filteredProducts.map((product) => {
                        const regionTotals = regionsMeta.map((r) => {
                          const sum = product.variants.reduce(
                            (acc, v) => acc + (v.stockByRegion[r.id]?.quantity ?? 0),
                            0
                          );
                          return { name: r.name, sum };
                        });

                        return (
                          <tr key={product.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <img
                                  src={product.imageUrl}
                                  alt={product.name}
                                  referrerPolicy="no-referrer"
                                  className="h-12 w-9 shrink-0 rounded border border-white/10 bg-black object-contain"
                                />
                                <div>
                                  <p className="font-medium text-white">{product.name}</p>
                                  <p className="text-xs text-[#A1A1AA]">
                                    {product.variants.length} variante(s){product.isFeatured ? ' · Destaque' : ''}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#A1A1AA]">{product.categoryName}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                              {formatCurrency(product.price)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-col gap-0.5 font-mono text-xs tabular-nums">
                                {regionTotals.map((rt) => (
                                  <span
                                    key={rt.name}
                                    className={rt.sum <= product.lowStockThreshold ? 'text-amber-400' : 'text-[#FAFAFA]'}
                                  >
                                    {rt.name}: {rt.sum} un.
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`text-xs font-medium ${
                                  product.isActive ? 'text-emerald-400' : 'text-zinc-500'
                                }`}
                              >
                                {product.isActive ? 'Ativo' : 'Desativado'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setProductModalOpen(true);
                                  }}
                                  title="Editar produto"
                                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#DC2626]/40 bg-[#DC2626]/15 px-2.5 text-xs font-semibold text-white hover:bg-[#DC2626]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleProduct(product)}
                                  title={product.isActive ? 'Desativar produto' : 'Ativar produto'}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18181D] text-[#FAFAFA] hover:border-amber-400/50"
                                >
                                  <Power className="h-3.5 w-3.5" />
                                </button>
                                {deletingId === product.id ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteProduct(product.id)}
                                    className="h-8 rounded-md bg-[#DC2626] px-2.5 text-xs font-semibold text-white"
                                  >
                                    Confirmar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDeletingId(product.id)}
                                    title="Excluir produto"
                                    className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:border-[#DC2626] hover:text-[#EF4444]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ABA 3: CATEGORIAS & REGIÕES */}
            {activeTab === 'categories' && (
              <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
                {/* Categorias */}
                <section className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Categorias</h2>
                    <p className="text-xs text-[#A1A1AA]">Crie e gerencie as categorias de navegação do catálogo.</p>
                  </div>

                  <form
                    onSubmit={handleCreateCategory}
                    className="space-y-3 rounded-xl border border-white/10 bg-[#121216] p-4"
                  >
                    <input
                      type="text"
                      required
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Nome da nova categoria (ex: Pod System)"
                      className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="Descrição curta (opcional)"
                      className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#EF4444]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Criar categoria</span>
                    </button>
                  </form>

                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#121216]">
                    {categories.map((cat) => (
                      <div key={cat.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-white">{cat.name}</p>
                          <p className="text-xs text-[#A1A1AA]">
                            {cat.productCount ?? 0} produto(s) vinculado(s)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(cat.id)}
                          disabled={(cat.productCount ?? 0) > 0}
                          title={
                            (cat.productCount ?? 0) > 0
                              ? 'Remova ou mova os produtos antes de excluir'
                              : 'Excluir categoria'
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-[#EF4444] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Regiões de Atendimento */}
                <section className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">Configurações Regionais</h2>
                    <p className="text-xs text-[#A1A1AA]">
                      Ajuste disponibilidade, prazo e WhatsApp da região atendida.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {adminRegions.map((reg) => (
                      <div key={reg.id} className="space-y-3 rounded-xl border border-white/10 bg-[#121216] p-4">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 font-display text-base font-bold text-white">
                            <MapPin className="h-4 w-4 text-[#DC2626]" />
                            {reg.name}
                          </span>
                          <label className="flex cursor-pointer items-center gap-2 text-xs text-white">
                            <input
                              type="checkbox"
                              checked={Boolean(reg.is_active)}
                              onChange={(e) =>
                                setAdminRegions((prev) =>
                                  prev.map((r) =>
                                    r.id === reg.id ? { ...r, is_active: e.target.checked ? 1 : 0 } : r
                                  )
                                )
                              }
                              className="h-4 w-4 accent-[#DC2626]"
                            />
                            <span>Atendimento ativo</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] text-[#A1A1AA]">Prazo / Cobertura</label>
                            <input
                              type="text"
                              value={reg.delivery_time}
                              onChange={(e) =>
                                setAdminRegions((prev) =>
                                  prev.map((r) => (r.id === reg.id ? { ...r, delivery_time: e.target.value } : r))
                                )
                              }
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#09090B] px-2.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] text-[#A1A1AA]">WhatsApp (somente dígitos)</label>
                            <input
                              type="text"
                              value={reg.whatsapp}
                              onChange={(e) =>
                                setAdminRegions((prev) =>
                                  prev.map((r) => (r.id === reg.id ? { ...r, whatsapp: e.target.value } : r))
                                )
                              }
                              className="h-9 w-full rounded-lg border border-white/10 bg-[#09090B] px-2.5 font-mono text-xs text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] text-[#A1A1AA]">Descrição de atendimento</label>
                          <input
                            type="text"
                            value={reg.pickup_info}
                            onChange={(e) =>
                              setAdminRegions((prev) =>
                                prev.map((r) => (r.id === reg.id ? { ...r, pickup_info: e.target.value } : r))
                              )
                            }
                            className="h-9 w-full rounded-lg border border-white/10 bg-[#09090B] px-2.5 text-xs text-white"
                          />
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => void handleSaveRegion(reg)}
                            className="h-9 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#EF4444]"
                          >
                            Salvar {reg.name}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* ABA 4: PEDIDOS */}
            {activeTab === 'orders' && (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">Pedidos Recebidos ({orders.length})</h1>
                  <p className="text-xs text-[#A1A1AA]">
                    Acompanhe endereços, itens comprados e atualize o status da entrega.
                  </p>
                </div>

                {orders.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#121216] p-10 text-center text-sm text-[#A1A1AA]">
                    Nenhum pedido registrado ainda.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div key={order.id} className="rounded-xl border border-white/10 bg-[#121216] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-white">{order.order_code}</span>
                              <span className="text-xs text-[#A1A1AA]">· {order.region_name}</span>
                              <span className="text-xs text-[#A1A1AA]">· {formatDateTime(order.created_at)}</span>
                            </div>
                            <p className="mt-0.5 text-sm font-medium text-white">
                              {order.customer_name} · <span className="font-mono text-xs">{order.customer_phone}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="font-mono text-base font-bold tabular-nums text-white">
                                {formatCurrency(order.total)}
                              </span>
                              {order.coupon_code && (order.discount_amount ?? 0) > 0 ? (
                                <p className="font-mono text-[11px] text-emerald-400">
                                  {order.coupon_code} (-{formatCurrency(order.discount_amount ?? 0)})
                                </p>
                              ) : null}
                            </div>
                            <select
                              value={order.status}
                              onChange={(e) => void handleUpdateOrderStatus(order.id, e.target.value)}
                              className="h-9 rounded-lg border border-white/15 bg-[#09090B] px-3 text-xs font-medium text-white focus:border-[#DC2626] focus:outline-none"
                            >
                              {ORDER_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[#A1A1AA]">Endereço</p>
                            <p className="mt-1 text-[#FAFAFA]">
                              {order.street}, {order.number}
                              {order.complement ? ` (${order.complement})` : ''} — {order.neighborhood}, {order.city}
                            </p>
                            <p className="font-mono text-[#A1A1AA]">CEP: {order.cep}</p>
                            <p className="text-[#A1A1AA]">Ref.: {order.reference}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1 font-semibold text-white">
                                {(order.payment_method || 'pix') === 'pix' ? (
                                  <QrCode className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <CreditCard className="h-3.5 w-3.5 text-sky-400" />
                                )}
                                {(order.payment_method || 'pix') === 'pix'
                                  ? 'Pix'
                                  : `Cartão ${order.card_type || 'Crédito'}${
                                      order.card_type === 'Crédito' ? ` ${order.card_installments || 1}x` : ''
                                    }`}
                              </span>
                              <span
                                className={
                                  order.payment_status === 'Pago'
                                    ? 'text-emerald-400'
                                    : order.payment_status === 'Estornado'
                                      ? 'text-[#EF4444]'
                                      : 'text-amber-400'
                                }
                              >
                                · {order.payment_status || 'Aguardando pagamento'}
                              </span>
                            </div>
                          </div>
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[#A1A1AA]">Itens</p>
                            <ul className="mt-1 space-y-1 text-[#FAFAFA]">
                              {order.items.map((it) => (
                                <li key={it.id} className="flex justify-between">
                                  <span>
                                    {it.quantity}x {it.product_name} ({it.variant_name})
                                  </span>
                                  <span className="font-mono tabular-nums">{formatCurrency(it.line_total)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ABA: CUPONS DE DESCONTO */}
            {activeTab === 'coupons' && (
              <AdminCouponsTab
                token={token}
                coupons={coupons}
                onReload={loadAllAdminData}
                onError={(msg) => setError(msg)}
                onSuccess={showToast}
              />
            )}

            {/* ABA 5: PAGAMENTOS */}
            {activeTab === 'payments' && (
              <AdminPaymentsTab
                token={token}
                orders={orders}
                initialSettings={paymentSettings}
                onSavedSettings={(saved) => {
                  setPaymentSettings(saved);
                  onDataChanged();
                }}
                onUpdatedPaymentStatus={loadAllAdminData}
                onError={(msg) => setError(msg)}
                onSuccess={showToast}
              />
            )}

            {/* ABA 6: HISTÓRICO DE ALTERAÇÕES */}
            {activeTab === 'history' && (
              <div className="space-y-5">
                <div>
                  <h1 className="font-display text-2xl font-bold text-white">Histórico de Alterações</h1>
                  <p className="text-xs text-[#A1A1AA]">
                    Registro administrativo completo de cadastros, edições, exclusões e movimentações.
                  </p>
                </div>

                <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#121216]">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#0D0D11] uppercase tracking-wider text-[#A1A1AA]">
                      <tr>
                        <th className="px-4 py-3">Data / Hora</th>
                        <th className="px-4 py-3">Responsável</th>
                        <th className="px-4 py-3">Ação</th>
                        <th className="px-4 py-3">Descrição</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-mono tabular-nums text-[#A1A1AA] whitespace-nowrap">
                            {formatDateTime(log.created_at)}
                          </td>
                          <td className="px-4 py-3 font-medium text-white">{log.admin_username}</td>
                          <td className="px-4 py-3 font-mono text-[#DC2626]">{log.action}</td>
                          <td className="px-4 py-3 text-[#FAFAFA]">{log.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <AdminProductFormModal
        isOpen={productModalOpen}
        token={token}
        product={editingProduct}
        categories={categories}
        regions={regionsMeta}
        onClose={() => setProductModalOpen(false)}
        onSaved={() => {
          showToast(editingProduct ? 'Produto atualizado com sucesso.' : 'Produto cadastrado com sucesso.');
          void loadAllAdminData();
          onDataChanged();
        }}
      />
    </div>
  );
}
