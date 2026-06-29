import type { OrderStatus, PayStatus } from '../types/order'

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: '待支付',
  pending_delivery: '待发货',
  pending_receipt: '待收货',
  completed: '已完成',
  cancelled: '已取消',
  aftersale: '售后中'
}

export const PAY_STATUS_LABEL: Record<PayStatus, string> = {
  unpaid: '未支付',
  paid: '已支付',
  refunded: '已退款',
  partial_refunded: '部分退款'
}

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['pending_delivery', 'cancelled'],
  pending_delivery: ['pending_receipt', 'aftersale'],
  pending_receipt: ['completed', 'aftersale'],
  completed: ['aftersale'],
  cancelled: [],
  aftersale: ['completed', 'cancelled']
}
