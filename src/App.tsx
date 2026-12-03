import { CheckCircle2, Info } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminAuthGate } from './components/admin/AdminAuthGate';
import { AdminDashboardView } from './components/admin/AdminDashboardView';
import { CartDrawer } from './components/storefront/CartDrawer';
import { CheckoutModal } from './components/storefront/CheckoutModal';
import { CustomerAccountModal } from './components/storefront/CustomerAccountModal';
import { Header } from './components/storefront/Header';
import { LoginModal } from './components/storefront/LoginModal';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { RegionSelectorModal } from './components/storefront/RegionSelectorModal';
import { StorefrontView } from './components/storefront/StorefrontView';
import { SupportDrawer } from './components/storefront/SupportDrawer';
import { api } from './services/api';
import type {
  CartItem,
  Category,
  CustomerProfile,
  OrderReceipt,
  Product,
  ProductVariant,
  Region,
  StoreSettings,
} from './types/store';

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

  // Sessões mantidas exclusivamente em memória
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string>('admin');
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);

  // Carrinho & Modais
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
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

  const handleOrderSuccess = (receipt: OrderReceipt) => {
    setCart([]);
    if (customerProfile) {
      setCustomerProfile({
        ...customerProfile,
        fullName: receipt.customer.fullName,
        phone: receipt.customer.phone,
        cep: receipt.customer.cep,
        street: receipt.customer.street,
        number: receipt.customer.number,
        complement: receipt.customer.complement,
        neighborhood: receipt.customer.neighborhood,
        city: receipt.customer.city,
        reference: receipt.customer.reference,
      });
    }
    void loadProducts(activeRegionSlug);
  };

  const navigateView = (view: 'store' | 'admin') => {
    setActiveView(view);
    if (view === 'admin') {
      setRegionModalOpen(false);
    }
  };

  const handleGlobalLogout = () => {
    setAdminToken(null);
    setCustomerToken(null);
    setCustomerProfile(null);
    setAccountOpen(false);
    if (activeView === 'admin') {
      setActiveView('store');
    }
    showToast('Sessão encerrada.', 'info');
  };

  const totalCartItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <Header
        logoUrl={settings.logo_url}
        brandName={settings.brand_name}
        selectedRegion={selectedRegion}
        cartCount={totalCartItems}
        activeView={activeView}
        isAdminLoggedIn={Boolean(adminToken)}
        adminUsername={adminUsername}
        customerUser={customerProfile}
        onNavigateView={navigateView}
        onOpenRegionModal={() => setRegionModalOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenSupport={() => setSupportOpen(true)}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onLogout={handleGlobalLogout}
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
        customerToken={customerToken}
        customerProfile={customerProfile}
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

      <LoginModal
        isOpen={loginOpen}
        logoUrl={settings.logo_url}
        brandName={settings.brand_name}
        onClose={() => setLoginOpen(false)}
        onAdminLogin={(token, username) => {
          setCustomerToken(null);
          setCustomerProfile(null);
          setAdminToken(token);
          setAdminUsername(username);
          setLoginOpen(false);
          navigateView('admin');
          showToast(`Bem-vindo, ${username}! Painel administrativo liberado.`);
        }}
        onCustomerLogin={(token, customer) => {
          setAdminToken(null);
          setCustomerToken(token);
          setCustomerProfile(customer);
          setLoginOpen(false);
          showToast(`Bem-vindo(a), ${customer.fullName.split(' ')[0]}!`);
        }}
        onOpenAdminSetup={() => {
          setLoginOpen(false);
          navigateView('admin');
        }}
      />

      <CustomerAccountModal
        isOpen={accountOpen}
        token={customerToken}
        customer={customerProfile}
        onClose={() => setAccountOpen(false)}
        onProfileRefreshed={setCustomerProfile}
        onLogout={handleGlobalLogout}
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
