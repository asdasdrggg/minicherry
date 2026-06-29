import {
  AFTERSALE_REASON_LABEL,
  AFTERSALE_STATUS_LABEL,
  formatMoney,
  ORDER_STATUS_LABEL
} from '@cherry/shared'
import type { AftersaleReason, AftersaleStatus, Order, OrderItem, OrderStatus } from '@cherry/shared'

export function money(amount: number): string {
  return formatMoney(amount)
}

/** 把订单明细统一成数组，优先 order.items，回退 legacy 单商品快照。 */
export function orderLineItems(order: Order): OrderItem[] {
  if (order.items && order.items.length > 0) return order.items
  return [
    {
      productId: order.productId,
      productSnapshot: order.productSnapshot,
      specId: order.specId,
      specSnapshot: order.specSnapshot,
      quantity: order.quantity,
      productAmount: order.productAmount,
      freightAmount: order.freightAmount
    }
  ]
}

/** 订单商品摘要文本（用于 CSV 导出 / 概览）。 */
export function orderItemSummary(order: Order): string {
  return orderLineItems(order)
    .map((item) => `${item.productSnapshot?.name || '商品'} ${item.specSnapshot?.name || ''} x${item.quantity}`)
    .join('；')
}

export function orderTotalQuantity(order: Order): number {
  return orderLineItems(order).reduce((sum, item) => sum + item.quantity, 0)
}

export function orderStatus(status: OrderStatus): string {
  return ORDER_STATUS_LABEL[status]
}

export function aftersaleReason(reason: AftersaleReason): string {
  return AFTERSALE_REASON_LABEL[reason]
}

export function aftersaleStatus(status: AftersaleStatus): string {
  return AFTERSALE_STATUS_LABEL[status]
}

export function dateText(value?: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '-'
}

export function imageUrl(value?: string): string {
  if (!value) return ''
  if (/^(https?:|data:|blob:)/.test(value)) return value
  const baseUrl = import.meta.env.VITE_MOCK_SERVER_BASE_URL || 'http://127.0.0.1:8787'
  if (value.startsWith('/assets/')) return `${baseUrl}${value}`
  return value
}
