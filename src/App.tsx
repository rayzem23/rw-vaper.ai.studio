import { CheckCircle2, Info } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminAuthGate } from './components/admin/AdminAuthGate';
import { AdminDashboardView } from './components/admin/AdminDashboardView';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { CartDrawer } from './components/storefront/CartDrawer';
import { CheckoutModal } from './components/storefront/CheckoutModal';
import { Header } from './components/storefront/Header';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { RegionSelectorModal } from './components/storefront/RegionSelectorModal';
import { StorefrontView } from './components/storefront/StorefrontView';
import { SupportDrawer } from './components/storefront/SupportDrawer';
import { api } from './services/api';
import type {
  AppliedCoupon,
  CartItem,
  Category,
  OrderReceipt,
  PaymentConfig,
  Product,
  ProductVariant,
  Region,
  StoreSettings,
} from './types/store';

const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  pixConfigured: false,
  pixReceiverName: 'RW VAPER',
  pixCity: 'RECIFE',
  cardEnabled: true,
  cardMode: 'delivery',
  cardPaymentLink: '',
  cardMaxInstallments: 6,
};

const DEFAULT_SETTINGS: StoreSettings = {
  brand_name: 'RW VAPER',
  logo_url: '/assets/aistudio/Logo_RW_Vaper_em_Vermelho_Met_lico_b43d7a54.png',
  instagram_handle: '@RW.VAPERS',
  support_whatsapp: '5581996865231',
  legal_notice:
    'Comercialização exclusiva para maiores de 18 anos, respeitando a disponibilidade regional e as exigências legais aplicáveis.',
};

export default function App() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(DEFAULT_PAYMENT_CONFIG);
  const [regions, setRegions] = useState<Region[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [bootstrapLoading, setBootstrapLoading] = useState<boolean>(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const [selectedRegionSlug, setSelectedRegionSlug] = useState<string | null>(null);
  const [regionModalOpen, setRegionModalOpen] = useState<boolean>(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);

  const [activeView, setActiveView] = useState<'store' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'store'
  );

  // Sessão administrativa mantida exclusivamente em memória
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('admin');

  // Carrinho & Modais
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [detailState, setDetailState] = useState<{ product: Product; variantId?: number } | null>(null);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setBootstrapLoading(true);
    setBootstrapError(null);
    try {
      const data = await api.getBootstrap();
      setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      if (data.paymentConfig) {
        setPaymentConfig({ ...DEFAULT_PAYMENT_CONFIG, ...data.paymentConfig });
      }
      setRegions(data.regions);
      setCategories(data.categories);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível conectar ao servidor da loja.';
      console.error('Erro ao carregar bootstrap:', err);
      setBootstrapError(message);
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  const activeRegionSlug = selectedRegionSlug ?? regions[0]?.slug ?? 'pernambuco';

  const loadProducts = useCallback(
    async (regionSlug: string) => {
      setLoadingProducts(true);
      try {
        const res = await api.getProducts({ region: regionSlug });
        setProducts(res.products);

        // Reconcilia itens do carrinho caso o estoque na região selecionada seja diferente
        setCart((prevCart) => {
          if (prevCart.length === 0) return prevCart;
          let adjusted = false;
          const next: CartItem[] = [];
          for (const item of prevCart) {
            const prod = res.products.find((p) => p.id === item.productId);
            const variant = prod?.variants.find((v) => v.id === item.variantId);
            if (!prod || !variant || !variant.isAvailable || variant.quantity <= 0) {
              adjusted = true;
              continue;
            }
            const clampedQty = Math.min(item.quantity, variant.quantity);
            if (clampedQty !== item.quantity) adjusted = true;
            next.push({
              ...item,
              price: prod.price,
              quantity: clampedQty,
              maxStock: variant.quantity,
            });
          }
          if (adjusted) {
            showToast('Carrinho ajustado de acordo com o estoque da região selecionada.', 'info');
          }
          return next;
        });
      } catch (err) {
        console.error('Erro ao carregar produtos:', err);
      } finally {
        setLoadingProducts(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    void loadProducts(activeRegionSlug);
  }, [activeRegionSlug, loadProducts]);

  const selectedRegion = useMemo(
    () => regions.find((r) => r.slug === activeRegionSlug) ?? null,
    [regions, activeRegionSlug]
  );

  const handleSelectRegion = (slug: string) => {
    setSelectedRegionSlug(slug);
    setRegionModalOpen(false);
    const chosen = regions.find((r) => r.slug === slug);
    if (chosen) {
      showToast(`Região definida para ${chosen.name}.`, 'info');
    }
  };

  const handleAddToCart = (product: Product, variant: ProductVariant, quantity: number) => {
    if (!variant.isAvailable || variant.quantity <= 0) return;

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id && i.variantId === variant.id);
      if (existing) {
        const nextQty = Math.min(variant.quantity, existing.quantity + quantity);
        return prev.map((i) =>
          i.productId === product.id && i.variantId === variant.id
            ? { ...i, quantity: nextQty, maxStock: variant.quantity, price: product.price }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantName: variant.name,
          price: product.price,
          imageUrl: product.imageUrl,
          quantity: Math.min(quantity, variant.quantity),
          maxStock: variant.quantity,
        },
      ];
    });

    setDetailState(null);
    setCartOpen(true);
    showToast(`${product.name} (${variant.name}) adicionado ao carrinho.`);
  };

  const handleUpdateCartQuantity = (productId: number, variantId: number, quantity: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? { ...item, quantity: Math.max(1, Math.min(item.maxStock, quantity)) }
          : item
      )
    );
  };

  const handleRemoveCartItem = (productId: number, variantId: number) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.variantId === variantId)));
  };

  useEffect(() => {
    if (!appliedCoupon) return;
    if (cart.length === 0) {
      setAppliedCoupon(null);
      return;
    }
    const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
    if (subtotal < appliedCoupon.minOrderValue) {
      setAppliedCoupon(null);
      showToast(`Cupom ${appliedCoupon.code} removido: valor abaixo do mínimo.`, 'info');
      return;
    }
    const nextDiscount =
      appliedCoupon.discountType === 'percent'
        ? Math.min(subtotal, Math.round(subtotal * (appliedCoupon.discountValue / 100) * 100) / 100)
        : Math.min(subtotal, Math.round(appliedCoupon.discountValue * 100) / 100);
    if (Math.abs(nextDiscount - appliedCoupon.discountAmount) > 0.001) {
      setAppliedCoupon((prev) => (prev ? { ...prev, discountAmount: nextDiscount } : null));
    }
  }, [cart, appliedCoupon, showToast]);

  const handleOrderSuccess = (_receipt: OrderReceipt) => {
    setCart([]);
    setAppliedCoupon(null);
    void loadProducts(activeRegionSlug);
  };

  const navigateView = (view: 'store' | 'admin') => {
    setActiveView(view);
    if (view === 'admin') {
      setRegionModalOpen(false);
    }
  };

  const totalCartItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="relative min-h-screen bg-[#070B14] text-[#F8FAFC]">
      <SnowfallOverlay />
      <Header
        logoUrl={settings.logo_url}
        brandName={settings.brand_name}
        selectedRegion={selectedRegion}
        cartCount={totalCartItems}
        activeView={activeView}
        onNavigateView={navigateView}
        onOpenRegionModal={() => setRegionModalOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenSupport={() => setSupportOpen(true)}
      />

      {activeView === 'store' ? (
        <StorefrontView
          settings={settings}
          selectedRegion={selectedRegion}
          categories={categories}
          products={products}
          loadingProducts={loadingProducts}
          onAddToCart={handleAddToCart}
          onOpenDetail={(product, variantId) => setDetailState({ product, variantId })}
          onOpenRegionModal={() => setRegionModalOpen(true)}
          onOpenSupport={() => setSupportOpen(true)}
          onOpenAdmin={() => navigateView('admin')}
        />
      ) : adminToken ? (
        <AdminDashboardView
          token={adminToken}
          adminUsername={adminUsername}
          onLogout={() => {
            setAdminToken(null);
            navigateView('store');
          }}
          onDataChanged={() => {
            void loadBootstrap();
            void loadProducts(activeRegionSlug);
          }}
        />
      ) : (
        <AdminAuthGate
          logoUrl={settings.logo_url}
          brandName={settings.brand_name}
          onAuthenticated={(token, username) => {
            setAdminToken(token);
            setAdminUsername(username);
          }}
          onBackToStore={() => navigateView('store')}
        />
      )}

      {/* Modais e Gavetas */}
      <RegionSelectorModal
        isOpen={activeView === 'store' && regionModalOpen}
        canClose={selectedRegionSlug !== null}
        loading={bootstrapLoading}
        error={bootstrapError}
        logoUrl={settings.logo_url}
        brandName={settings.brand_name}
        legalNotice={settings.legal_notice}
        regions={regions}
        selectedRegionSlug={selectedRegionSlug}
        onSelectRegion={handleSelectRegion}
        onRetry={() => void loadBootstrap()}
        onClose={() => setRegionModalOpen(false)}
      />

      <ProductDetailModal
        product={detailState?.product ?? null}
        initialVariantId={detailState?.variantId}
        regionName={selectedRegion?.name ?? 'Pernambuco - PE'}
        onClose={() => setDetailState(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        selectedRegion={selectedRegion}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={(coupon) => {
          setAppliedCoupon(coupon);
          showToast(`Cupom ${coupon.code} aplicado com sucesso!`);
        }}
        onRemoveCoupon={() => setAppliedCoupon(null)}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={checkoutOpen}
        items={cart}
        selectedRegion={selectedRegion}
        paymentConfig={paymentConfig}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={(coupon) => {
          setAppliedCoupon(coupon);
          showToast(`Cupom ${coupon.code} aplicado com sucesso!`);
        }}
        onRemoveCoupon={() => setAppliedCoupon(null)}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
      />

      <SupportDrawer
        isOpen={supportOpen}
        settings={settings}
        regions={regions}
        selectedRegion={selectedRegion}
        onClose={() => setSupportOpen(false)}
      />

      {/* Feedback visual discreto */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#18181D] px-4 py-3 text-xs font-medium text-white shadow-2xl"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#DC2626]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
