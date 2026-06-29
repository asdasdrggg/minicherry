import type { OperationLog } from './aftersale'

export type OrderStatus =
  | 'pending_payment'
  | 'pending_delivery'
  | 'pending_receipt'
  | 'completed'
  | 'cancelled'
  | 'aftersale'

export type PayStatus = 'unpaid' | 'paid' | 'refunded' | 'partial_refunded'

export interface OrderProductSnapshot {
  name: string
  mainImage: string
  origin: string
}

export interface OrderSpecSnapshot {
  name: string
  weightText: string
  gradeText?: string
  price: number
  freight: number
  batchName?: string
  expectedShipDate?: string
}

export interface OrderAddress {
  name: string
  phone: string
  province: string
  city: string
  district: string
  detail: string
}

export interface PaymentInfo {
  transactionId?: string
  prepayId?: string
  paidAmount?: number
  rawCallback?: unknown
}

export interface LogisticsTrace {
  time: string
  status: string
  location?: string
}

export interface DeliveryInfo {
  company: string
  trackingNo: string
  traces?: LogisticsTrace[]
}

export interface OrderItem {
  productId: string
  productSnapshot: OrderProductSnapshot
  specId: string
  specSnapshot: OrderSpecSnapshot
  quantity: number
  productAmount: number
  freightAmount: number
}

export interface Order {
  id: string
  orderNo: string
  openid: string
  clientRequestId?: string
  productId: string
  productSnapshot: OrderProductSnapshot
  specId: string
  specSnapshot: OrderSpecSnapshot
  quantity: number
  address: OrderAddress
  buyerMessage?: string
  items?: OrderItem[]
  productAmount: number
  freightAmount: number
  discountAmount?: number
  couponId?: string
  /** 下单时锁定的优惠券快照（价格以快照为准，避免券模板后续改动影响历史订单）。 */
  couponSnapshot?: {
    id: string
    name: string
    type: 'threshold_discount' | 'free_freight'
    threshold: number
    discount: number
  }
  totalAmount: number
  payAmount: number
  status: OrderStatus
  payStatus: PayStatus
  paymentInfo?: PaymentInfo
  deliveryInfo?: DeliveryInfo
  adminRemark?: string
  cancelReason?: string
  paidAt?: string
  deliveredAt?: string
  completedAt?: string
  cancelledAt?: string
  expiresAt?: string
  logs?: OperationLog[]
  createdAt: string
  updatedAt: string
}
