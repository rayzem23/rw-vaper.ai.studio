export interface StoreSettings {
  brand_name: string;
  logo_url: string;
  instagram_handle: string;
  support_whatsapp: string;
  legal_notice: string;
}

export type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp';
export type PaymentMethod = 'pix' | 'card';
export type PaymentStatus = 'Aguardando pagamento' | 'Pago' | 'Estornado';
export type CardMode = 'delivery' | 'link' | 'both';

export interface PaymentConfig {
  pixConfigured: boolean;
  pixReceiverName: string;
  pixCity: string;
  cardEnabled: boolean;
  cardMode: CardMode;
  cardPaymentLink: string;
  cardMaxInstallments: number;
}

export interface AdminPaymentSettings {
  pixKeyType: PixKeyType;
  pixKey: string;
  pixReceiverName: string;
  pixCity: string;
  cardEnabled: boolean;
  cardMode: CardMode;
  cardPaymentLink: string;
  cardMaxInstallments: number;
}

export interface OrderPaymentReceipt {
  method: PaymentMethod;
  status: PaymentStatus;
  pixPayload: string;
  pixKey: string;
  pixReceiverName: string;
  pixCity: string;
  pixTxid: string;
  cardType: string;
  cardInstallments: number;
  cardBrand: string;
  cardChannel: string;
  cardPaymentLink: string;
}

export interface Region {
  id: number;
  slug: string;
  name: string;
  state: string;
  isActive: boolean;
  deliveryFee: number;
  deliveryTime: string;
  whatsapp: string;
  pickupInfo: string;
  notice: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  display_order: number;
  is_active?: number;
  productCount?: number;
}

export interface ProductVariant {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  isAvailable: boolean;
}

export interface Product {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string;
  isFeatured: boolean;
  lowStockThreshold: number;
  totalStock: number;
  isAvailable: boolean;
  variants: ProductVariant[];
}

export interface CartItem {
  productId: number;
  variantId: number;
  productName: string;
  variantName: string;
  price: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}

export interface CustomerFormValues {
  fullName: string;
  phone: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  reference: string;
}

export type DiscountType = 'percent' | 'fixed';

export interface AppliedCoupon {
  id: number;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  discountAmount: number;
}

export interface AdminCoupon {
  id: number;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
}

export interface OrderReceipt {
  id: number;
  orderCode: string;
  regionName: string;
  regionWhatsapp: string;
  deliveryTime: string;
  customer: CustomerFormValues;
  items: Array<{
    productId: number;
    variantId: number;
    productName: string;
    variantName: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  deliveryFee: number;
  total: number;
  status: string;
  payment: OrderPaymentReceipt;
  createdAt: string;
}

export interface AdminVariantStock {
  id?: number;
  name: string;
  sku: string;
  isActive: boolean;
  stockByRegion: Record<number, { quantity: number; isAvailable: boolean }>;
}

export interface AdminProduct {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
  variants: AdminVariantStock[];
}

export interface AdminDashboardData {
  stats: {
    totalProducts: number;
    activeProducts: number;
    totalCategories: number;
    totalOrders: number;
    totalRevenue: number;
  };
  stockByRegion: Array<{
    regionId: number;
    regionSlug: string;
    regionName: string;
    totalUnits: number;
    availableProducts: number;
  }>;
  lowStockAlerts: Array<{
    productId: number;
    productName: string;
    imageUrl: string;
    threshold: number;
    variantId: number;
    variantName: string;
    regionId: number;
    regionName: string;
    regionSlug: string;
    quantity: number;
    isAvailable: number;
  }>;
  recentOrders: Array<{
    id: number;
    orderCode: string;
    regionName: string;
    customerName: string;
    total: number;
    status: string;
    createdAt: string;
  }>;
}

export interface AdminOrder {
  id: number;
  order_code: string;
  region_name: string;
  customer_name: string;
  customer_phone: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  reference: string;
  subtotal: number;
  discount_amount?: number;
  coupon_code?: string;
  delivery_fee: number;
  total: number;
  status: string;
  notes: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  card_type: string;
  card_installments: number;
  card_brand: string;
  card_channel: string;
  pix_txid: string;
  created_at: string;
  items: Array<{
    id: number;
    product_name: string;
    variant_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>;
}

export interface AuditLogEntry {
  id: number;
  admin_username: string;
  action: string;
  entity_type: string;
  entity_id: number | null;
  summary: string;
  details_json: string;
  created_at: string;
}
