import { FALLBACK_CATEGORIES, FALLBACK_PRODUCTS, FALLBACK_REGIONS } from '../data/fallbackCatalog';
import type {
  AdminDashboardData,
  AdminOrder,
  AdminProduct,
  AuditLogEntry,
  Category,
  CustomerFormValues,
  CustomerOrderSummary,
  CustomerProfile,
  OrderReceipt,
  Product,
  Region,
  StoreSettings,
  UnifiedLoginResponse,
} from '../types/store';

class StaticHostingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaticHostingError';
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new StaticHostingError('Servidor API não disponível nesta hospedagem estática.');
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brand_name: 'RW VAPER',
  logo_url: '/assets/aistudio/Logo_RW_Vaper_em_Vermelho_Met_lico_b43d7a54.png',
  instagram_handle: '@RW.VAPERS',
  support_whatsapp: '5581996865231',
  legal_notice:
    'Comercialização exclusiva para maiores de 18 anos, respeitando a disponibilidade regional e as exigências legais aplicáveis.',
};

export const api = {
  // Rotas públicas (com fallback automático caso rode em hospedagem estática como Vercel)
  getBootstrap: async () => {
    try {
      const res = await requestJson<{ settings: StoreSettings; regions: Region[]; categories: Category[] }>(
        '/api/bootstrap'
      );
      return {
        settings: { ...DEFAULT_STORE_SETTINGS, ...res.settings },
        regions: Array.isArray(res.regions) && res.regions.length > 0 ? res.regions : FALLBACK_REGIONS,
        categories: Array.isArray(res.categories) && res.categories.length > 0 ? res.categories : FALLBACK_CATEGORIES,
      };
    } catch {
      return {
        settings: DEFAULT_STORE_SETTINGS,
        regions: FALLBACK_REGIONS,
        categories: FALLBACK_CATEGORIES,
      };
    }
  },

  getProducts: async (params: { region: string; category?: string; q?: string; featured?: boolean }) => {
    const query = new URLSearchParams({ region: params.region });
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.q) query.set('q', params.q);
    if (params.featured) query.set('featured', 'true');

    try {
      const res = await requestJson<{ region: Region; products: Product[] }>(`/api/products?${query.toString()}`);
      if (Array.isArray(res.products)) return res;
      throw new StaticHostingError('Resposta inválida do catálogo.');
    } catch {
      const region = FALLBACK_REGIONS.find((r) => r.slug === params.region) ?? FALLBACK_REGIONS[0];
      const q = params.q?.trim().toLowerCase() ?? '';
      const filtered = FALLBACK_PRODUCTS.filter((p) => {
        if (params.category && params.category !== 'all' && p.categorySlug !== params.category) return false;
        if (params.featured && !p.isFeatured) return false;
        if (q) {
          const matchText =
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q) ||
            p.variants.some((v) => v.name.toLowerCase().includes(q));
          if (!matchText) return false;
        }
        return true;
      });
      return { region, products: filtered };
    }
  },

  lookupCep: async (cep: string) => {
    const clean = cep.replace(/\D/g, '');
    try {
      return await requestJson<{ cep: string; street: string; neighborhood: string; city: string; state: string }>(
        `/api/cep/${clean}`
      );
    } catch {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      if (!res.ok) throw new Error('CEP não encontrado.');
      const data = (await res.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) throw new Error('CEP não encontrado.');
      return {
        cep: clean,
        street: data.logradouro || '',
        neighborhood: data.bairro || '',
        city: data.localidade || '',
        state: data.uf || '',
      };
    }
  },

  createOrder: async (
    payload: {
      regionSlug: string;
      ageConfirmed: boolean;
      customer: CustomerFormValues;
      notes: string;
      items: Array<{ productId: number; variantId: number; quantity: number }>;
    },
    customerToken?: string | null
  ) => {
    try {
      return await requestJson<{ order: OrderReceipt }>(
        '/api/orders',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        customerToken
      );
    } catch (err) {
      if (!(err instanceof StaticHostingError)) {
        throw err;
      }

      // Fallback para hospedagem estática (gera resumo local para envio imediato ao WhatsApp)
      const region = FALLBACK_REGIONS.find((r) => r.slug === payload.regionSlug) ?? FALLBACK_REGIONS[0];
      const verifiedItems = payload.items.map((item) => {
        const product = FALLBACK_PRODUCTS.find((p) => p.id === item.productId);
        const variant = product?.variants.find((v) => v.id === item.variantId);
        const unitPrice = product?.price ?? 0;
        const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
        return {
          productId: item.productId,
          variantId: item.variantId,
          productName: product?.name ?? 'Produto',
          variantName: variant?.name ?? 'Padrão',
          unitPrice,
          quantity: item.quantity,
          lineTotal,
        };
      });
      const subtotal = Number(verifiedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
      const orderCode = `RW-${Math.floor(100000 + Math.random() * 900000)}`;
      const receipt: OrderReceipt = {
        id: Date.now(),
        orderCode,
        regionName: region.name,
        regionWhatsapp: region.whatsapp,
        deliveryTime: region.deliveryTime,
        customer: payload.customer,
        items: verifiedItems,
        subtotal,
        deliveryFee: 0,
        total: subtotal,
        status: 'Recebido',
        createdAt: new Date().toISOString(),
      };
      return { order: receipt };
    }
  },

  // Autenticação opcional unificada (Admin ou Cliente)
  loginUnified: async (identifier: string, password: string) => {
    try {
      return await requestJson<UnifiedLoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
    } catch (err) {
      if (err instanceof StaticHostingError) {
        throw new Error('O login requer o servidor backend ativo (Node.js + SQLite).');
      }
      throw err;
    }
  },

  registerCustomer: async (payload: { fullName: string; email: string; phone: string; password: string }) => {
    try {
      return await requestJson<{ role: 'customer'; token: string; customer: CustomerProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof StaticHostingError) {
        throw new Error('O cadastro de conta requer o servidor backend ativo.');
      }
      throw err;
    }
  },

  getCustomerMe: (token: string) =>
    requestJson<{ customer: CustomerProfile; orders: CustomerOrderSummary[] }>('/api/customer/me', {}, token),

  // Autenticação Admin
  getAdminAuthStatus: async () => {
    try {
      return await requestJson<{ needsSetup: boolean; usesEnvOverride: boolean }>('/api/admin/auth/status');
    } catch {
      return { needsSetup: false, usesEnvOverride: false };
    }
  },

  setupAdmin: async (username: string, password: string) => {
    try {
      return await requestJson<{ token: string; username: string }>('/api/admin/auth/setup', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    } catch (err) {
      if (err instanceof StaticHostingError) {
        throw new Error('A configuração administrativa requer o servidor backend ativo (Node.js + SQLite).');
      }
      throw err;
    }
  },

  loginAdmin: async (username: string, password: string) => {
    try {
      return await requestJson<{ token: string; username: string }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    } catch (err) {
      if (err instanceof StaticHostingError) {
        throw new Error('O login administrativo requer o servidor backend ativo (Node.js + SQLite).');
      }
      throw err;
    }
  },

  // Rotas protegidas do Painel Admin
  getAdminDashboard: (token: string) => requestJson<AdminDashboardData>('/api/admin/dashboard', {}, token),

  getAdminProducts: (token: string) =>
    requestJson<{ regions: Array<{ id: number; slug: string; name: string }>; products: AdminProduct[] }>(
      '/api/admin/products',
      {},
      token
    ),

  uploadProductImage: (token: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return requestJson<{ url: string }>(
      '/api/admin/upload',
      {
        method: 'POST',
        body: formData,
      },
      token
    );
  },

  createProduct: (token: string, payload: unknown) =>
    requestJson<{ id: number }>(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateProduct: (token: string, id: number, payload: unknown) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/products/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  toggleProduct: (token: string, id: number) =>
    requestJson<{ isActive: boolean }>(`/api/admin/products/${id}/toggle`, { method: 'PATCH' }, token),

  deleteProduct: (token: string, id: number) =>
    requestJson<{ ok: boolean }>(`/api/admin/products/${id}`, { method: 'DELETE' }, token),

  getAdminCategories: (token: string) =>
    requestJson<{ categories: Category[] }>('/api/admin/categories', {}, token),

  createCategory: (token: string, payload: { name: string; description: string; displayOrder: number }) =>
    requestJson<{ id: number; slug: string }>(
      '/api/admin/categories',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateCategory: (token: string, id: number, payload: { name: string; description: string; isActive: boolean }) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/categories/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteCategory: (token: string, id: number) =>
    requestJson<{ ok: boolean }>(`/api/admin/categories/${id}`, { method: 'DELETE' }, token),

  getAdminRegions: (token: string) =>
    requestJson<{
      regions: Array<{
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
      }>;
    }>('/api/admin/regions', {}, token),

  updateRegion: (
    token: string,
    id: number,
    payload: {
      isActive: boolean;
      deliveryFee: number;
      deliveryTime: string;
      whatsapp: string;
      pickupInfo: string;
      notice: string;
    }
  ) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/regions/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  getAdminOrders: (token: string) => requestJson<{ orders: AdminOrder[] }>('/api/admin/orders', {}, token),

  updateOrderStatus: (token: string, id: number, status: string) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/orders/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  getAuditLogs: (token: string) => requestJson<{ logs: AuditLogEntry[] }>('/api/admin/audit-logs', {}, token),

  getSettings: (token: string) => requestJson<{ settings: StoreSettings }>('/api/admin/settings', {}, token),

  updateSettings: (token: string, payload: Partial<StoreSettings>) =>
    requestJson<{ ok: boolean }>(
      '/api/admin/settings',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
};
