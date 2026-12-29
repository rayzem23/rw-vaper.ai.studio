import type {
  AdminCoupon,
  AdminDashboardData,
  AdminOrder,
  AdminPaymentSettings,
  AdminProduct,
  AppliedCoupon,
  AuditLogEntry,
  Category,
  CustomerFormValues,
  DiscountType,
  OrderReceipt,
  PaymentConfig,
  PaymentMethod,
  PaymentStatus,
  Product,
  Region,
  StoreSettings,
} from '../types/store';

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
    throw new Error(`Resposta inesperada da API (${res.status}). Verifique se o backend está ativo.`);
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  // Rotas públicas
  getBootstrap: () =>
    requestJson<{
      settings: StoreSettings;
      paymentConfig: PaymentConfig;
      regions: Region[];
      categories: Category[];
    }>('/api/bootstrap'),

  getProducts: (params: { region: string; category?: string; q?: string; featured?: boolean }) => {
    const query = new URLSearchParams({ region: params.region });
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.q) query.set('q', params.q);
    if (params.featured) query.set('featured', 'true');
    return requestJson<{ region: Region; products: Product[] }>(`/api/products?${query.toString()}`);
  },

  lookupCep: (cep: string) =>
    requestJson<{ cep: string; street: string; neighborhood: string; city: string; state: string }>(
      `/api/cep/${cep.replace(/\D/g, '')}`
    ),

  validateCoupon: (payload: {
    code: string;
    items: Array<{ productId: number; quantity: number }>;
  }) =>
    requestJson<{ coupon: AppliedCoupon; subtotal: number; total: number }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createOrder: (payload: {
    regionSlug: string;
    ageConfirmed: boolean;
    couponCode?: string;
    customer: CustomerFormValues;
    notes: string;
    payment: {
      method: PaymentMethod;
      cardType?: 'Crédito' | 'Débito';
      installments?: number;
      cardBrand?: string;
      cardChannel?: 'Maquininha na entrega' | 'Link de pagamento';
    };
    items: Array<{ productId: number; variantId: number; quantity: number }>;
  }) =>
    requestJson<{ order: OrderReceipt }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Autenticação Admin
  getAdminAuthStatus: () =>
    requestJson<{ needsSetup: boolean; usesEnvOverride: boolean }>('/api/admin/auth/status'),

  setupAdmin: (username: string, password: string) =>
    requestJson<{ token: string; username: string }>('/api/admin/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  loginAdmin: (username: string, password: string) =>
    requestJson<{ token: string; username: string }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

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

  updateOrderPaymentStatus: (token: string, id: number, paymentStatus: PaymentStatus) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/orders/${id}/payment-status`,
      { method: 'PATCH', body: JSON.stringify({ paymentStatus }) },
      token
    ),

  getPaymentSettings: (token: string) =>
    requestJson<{ paymentSettings: AdminPaymentSettings }>('/api/admin/payment-settings', {}, token),

  updatePaymentSettings: (token: string, payload: AdminPaymentSettings) =>
    requestJson<{ ok: boolean; paymentSettings: AdminPaymentSettings }>(
      '/api/admin/payment-settings',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  previewPixQr: (token: string, payload: { pixKeyType: string; pixKey: string; pixReceiverName: string; pixCity: string; amount: number }) =>
    requestJson<{ payload: string; normalizedKey: string }>(
      '/api/admin/payment-settings/pix-preview',
      { method: 'POST', body: JSON.stringify(payload) },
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

  getAdminCoupons: (token: string) =>
    requestJson<{ coupons: AdminCoupon[] }>('/api/admin/coupons', {}, token),

  createAdminCoupon: (
    token: string,
    payload: {
      code: string;
      description: string;
      discountType: DiscountType;
      discountValue: number;
      minOrderValue: number;
      maxUses: number | null;
      expiresAt: string;
      isActive: boolean;
    }
  ) =>
    requestJson<{ coupon: AdminCoupon }>(
      '/api/admin/coupons',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateAdminCoupon: (
    token: string,
    id: number,
    payload: {
      code: string;
      description: string;
      discountType: DiscountType;
      discountValue: number;
      minOrderValue: number;
      maxUses: number | null;
      expiresAt: string;
      isActive: boolean;
    }
  ) =>
    requestJson<{ coupon: AdminCoupon }>(
      `/api/admin/coupons/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  toggleAdminCoupon: (token: string, id: number) =>
    requestJson<{ isActive: boolean }>(`/api/admin/coupons/${id}/toggle`, { method: 'PATCH' }, token),

  deleteAdminCoupon: (token: string, id: number) =>
    requestJson<{ ok: boolean }>(`/api/admin/coupons/${id}`, { method: 'DELETE' }, token),
};
