import type { OrderStatus } from './order'

export type AftersaleReason =
  | 'refund_before_ship'
  | 'bad_fruit'
  | 'missing'
  | 'weight_shortage'
  | 'package_broken'
  | 'delivery_delay'
  | 'other'

export type AftersaleStatus =
  | 'pending'
  | 'rejected'
  | 'refunding'
  | 'refunded'
  | 'reshipping'
  | 'completed'

export type AftersaleResolution = 'none' | 'reject' | 'partial_refund' | 'full_refund' | 'reship'

export interface OperationLog {
  operator: string
  action: string
  remark?: string
  createdAt: string
}

export interface AftersaleImage {
  id: string
  url: string
  thumbnailUrl: string
  name: string
  mimeType?: string
  size?: number
  createdAt?: string
}

export interface Aftersale {
  id: string
  aftersaleNo: string
  orderId: string
  orderNo: string
  openid: string
  previousOrderStatus?: OrderStatus
  reason: AftersaleReason
  description: string
  images: AftersaleImage[]
  status: AftersaleStatus
  resolution: AftersaleResolution
  adminRemark?: string
  rejectReason?: string
  refundAmount?: number
  refundRecordNo?: string
  reshipInfo?: {
    company: string
    trackingNo: string
  }
  handledBy?: string
  handledAt?: string
  logs?: OperationLog[]
  createdAt: string
  updatedAt: string
}
