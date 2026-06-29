import type {
  Aftersale,
  AftersaleImage,
  AftersaleReason,
  AftersaleResolution,
  AftersaleStatus
} from './aftersale'
import type { Order, OrderAddress, OrderStatus } from './order'
import type { Product, ProductSpec } from './product'

export type EntityStatus = 'enabled' | 'disabled'

export interface Category {
  id: string
  name: string
  icon: string
  sort: number
  status: EntityStatus
}

export interface Banner {
  id: string
  image: string
  title: string
  linkType: 'product' | 'category' | 'policy' | 'none'
  linkTarget?: string
  sort: number
  status: EntityStatus
}

export interface CartItem {
  id: string
  openid: string
  productId: string
  specId: string
  quantity: number
  checked: boolean
  createdAt: string
  updatedAt: string
}

export interface Address extends OrderAddress {
  id: string
  openid: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface Coupon {
  id: string
  name: string
  type: 'threshold_discount' | 'free_freight'
  threshold: number
  discount: number
  validFrom: string
  validTo: string
  status: EntityStatus
  totalStock?: number
  claimedCount?: number
}

/** 用户领取后的优惠券记录（所有权 + 使用状态）。 */
export interface UserCoupon {
  id: string
  couponId: string
  openid: string
  status: 'unused' | 'used' | 'expired'
  claimedAt: string
  usedAt?: string
  usedOrderId?: string
}

/** “我的优惠券”视图：模板 + 当前可用性。 */
export interface MyCouponView {
  id: string
  coupon: Coupon
  status: 'unused' | 'used' | 'expired'
  usable: boolean
  invalidReason?: string
  claimedAt: string
}

/** 结算页可用券视图：基于当前购物车金额判定是否可用。 */
export interface QuoteCouponView {
  userCouponId: string
  couponId: string
  name: string
  type: Coupon['type']
  threshold: number
  discount: number
  validTo: string
  usable: boolean
  invalidReason?: string
}

export interface PaymentEvent {
  id: string
  orderId: string
  outTradeNo: string
  transactionId?: string
  amount: number
  status: PaymentResultStatus
  rawCallbackDigest?: string
  createdAt: string
}

export interface RefundRecord {
  refundRecordNo: string
  orderId: string
  aftersaleId: string
  amount: number
  status: 'processing' | 'success' | 'failed'
  idempotencyKey: string
  createdAt: string
  updatedAt: string
}

export interface StockLock {
  id: string
  orderId: string
  productId: string
  specId: string
  quantity: number
  status: 'locked' | 'released' | 'consumed'
  reason: string
  releasedAt?: string
  createdAt: string
  updatedAt: string
}

export interface AuditLog {
  id: string
  operator: string
  action: string
  targetType: string
  targetId: string
  remark?: string
  createdAt: string
}

export interface ApiResponse<T> {
  success: boolean
  data?: T
  errorCode?: string
  errorMessage?: string
  requestId?: string
}

export interface HomeData {
  brandName: string
  brandSubtitle: string
  heroTitle: string
  heroSubtitle: string
  announcement: string
  products: Product[]
  guarantees: string[]
  categories: Category[]
  banners: Banner[]
  coupons: Coupon[]
}

export interface CreateOrderInput {
  openid: string
  productId?: string
  specId?: string
  quantity?: number
  items?: CreateOrderItemInput[]
  address: OrderAddress
  buyerMessage?: string
  deliveryMethod?: 'cold_chain' | 'sf' | 'self_pickup' | 'enterprise'
  couponId?: string
  clientRequestId?: string
}

export interface QuoteOrderInput {
  productId?: string
  specId?: string
  quantity?: number
  items?: CreateOrderItemInput[]
  address?: OrderAddress
  couponId?: string
  /** 用于解析该用户已领取的优惠券与可用券列表（mock 模式可省略）。 */
  openid?: string
}

export interface CreateOrderItemInput {
  productId: string
  specId: string
  quantity: number
  cartItemId?: string
}

export interface OrderQuoteItem {
  productId: string
  specId: string
  productName: string
  specName: string
  quantity: number
  price: number
  productAmount: number
  freightAmount: number
  weightText?: string
  batchName?: string
  expectedShipDate?: string
}

export interface OrderQuote {
  productId: string
  specId: string
  quantity: number
  items?: OrderQuoteItem[]
  totalQuantity?: number
  totalWeightText?: string
  productAmount: number
  freightAmount: number
  discountAmount: number
  totalAmount: number
  payAmount: number
  promotions: string[]
  /** 当前已选中的优惠券（来自用户领取记录）。 */
  couponId?: string
  /** 当前已选中优惠券展示名。 */
  appliedCouponName?: string
  /** 当前购物车金额下可选用券列表（含不可用原因）。 */
  availableCoupons?: QuoteCouponView[]
}

export interface CreatePaymentResult {
  provider: 'mock' | 'wechat'
  orderId: string
  orderNo: string
  payAmount: number
  paymentParams: Record<string, unknown>
}

export type PaymentResultStatus = 'success' | 'fail' | 'cancel'

export interface PaymentResult {
  status: PaymentResultStatus
  transactionId?: string
  paidAmount?: number
  message?: string
  rawCallback?: unknown
}

export interface ApplyAftersaleInput {
  openid: string
  orderId: string
  reason: AftersaleReason
  description: string
  images: Array<string | AftersaleImage>
}

export interface ProductListFilter {
  keyword?: string
  category?: string
  categoryId?: string
  status?: Product['status'] | 'all'
  sort?: 'recommend' | 'price_asc' | 'price_desc' | 'stock' | 'sales' | 'new'
  sortBy?: 'recommend' | 'price' | 'stock' | 'sales' | 'new'
  sortDirection?: 'asc' | 'desc'
  minPrice?: number
  maxPrice?: number
  stockStatus?: 'all' | 'in_stock' | 'low_stock' | 'sold_out'
  sceneTags?: string[]
  page?: number
  pageSize?: number
}

export interface ProductListResult {
  items: Product[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export interface AddCartInput {
  openid: string
  productId: string
  specId: string
  quantity: number
}

export interface UpdateCartInput {
  openid: string
  cartItemId: string
  quantity?: number
  checked?: boolean
}

export interface CartLine extends CartItem {
  product?: Product
  spec?: ProductSpec
  available: boolean
  reason?: string
  price: number
  amount: number
}

export interface CartSummary {
  items: CartLine[]
  checkedAmount: number
  checkedCount: number
  discountAmount: number
  payAmount: number
}

export interface SaveAddressInput extends OrderAddress {
  id?: string
  openid: string
  isDefault?: boolean
}

export interface SaveCategoryInput {
  id?: string
  name: string
  icon: string
  sort: number
  status: EntityStatus
}

export interface AdminLoginInput {
  username: string
  password: string
}

export interface AdminOrderFilter {
  status?: OrderStatus | 'all'
  orderNo?: string
  phone?: string
  productKeyword?: string
  hasAftersale?: boolean
}

export interface SaveProductInput {
  id?: string
  name: string
  subtitle: string
  category?: string
  categoryName?: string
  mainImage: string
  images: string[]
  qualityImages?: string[]
  origin: string
  description: string
  harvestInfo: string
  packageInfo: string
  deliveryInfo: string
  aftersaleInfo: string
  badges?: string[]
  details?: string[]
  params?: Array<{ label: string; value: string }>
  harvestBatch?: string
  deliveryNote?: string
  storageAdvice?: string
  afterSaleRule?: string
  sceneTag?: string
  specs: ProductSpec[]
  status: Product['status']
  sort: number
}

export interface UpdateAftersaleInput {
  id: string
  status: AftersaleStatus
  resolution?: AftersaleResolution
  adminRemark?: string
  rejectReason?: string
  refundAmount?: number
  reshipInfo?: {
    company: string
    trackingNo: string
  }
  operator?: string
}

export interface UploadMockFileInput {
  filename: string
  contentType: string
  base64: string
}

export interface UploadMockFileResult extends AftersaleImage {
  storage: 'mock-server' | 'local'
}

export interface ShopSettings {
  announcement: string
  customerService: string
  deliveryRule: string
  aftersaleRule: string
  userAgreement: string
  privacyPolicy: string
  orchardIntro: string
  homeBannerImage?: string
  homeBannerTitle?: string
  homeBannerLinkType?: 'product' | 'category' | 'policy' | 'none'
  homeBannerLinkTarget?: string
  unavailableRegions?: string
  freightTemplate?: string
  batchNotice?: string
  debugMode?: boolean
}

export interface ShopState {
  categories: Category[]
  banners: Banner[]
  products: Product[]
  orders: Order[]
  aftersales: Aftersale[]
  cartItems: CartItem[]
  addresses: Address[]
  coupons: Coupon[]
  userCoupons: UserCoupon[]
  paymentEvents: PaymentEvent[]
  refundRecords: RefundRecord[]
  stockLocks: StockLock[]
  auditLogs: AuditLog[]
  settings: ShopSettings
}
