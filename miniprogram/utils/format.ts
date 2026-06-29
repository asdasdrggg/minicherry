import {
  AFTERSALE_REASON_LABEL,
  AFTERSALE_STATUS_LABEL,
  formatMoney,
  ORDER_STATUS_LABEL,
  PAY_STATUS_LABEL
} from '../shared/src/index'
import type { AftersaleReason, AftersaleStatus, Order, OrderItem, OrderStatus, PayStatus } from '../shared/src/index'

export function money(amount: number): string {
  return formatMoney(amount)
}

export interface OrderItemView {
  key: string
  name: string
  specText: string
  image: string
  quantity: number
  quantityText: string
  amountText: string
}

/**
 * 把订单明细统一成可渲染的视图列表。
 * 优先使用 order.items（多商品订单），缺失时回退到 legacy 的单商品快照字段，
 * 保证旧订单数据仍能显示，同时多规格/多商品订单能完整展示每一行。
 */
export function orderItemViews(order: Order): OrderItemView[] {
  const rawItems: OrderItem[] =
    order.items && order.items.length > 0
      ? order.items
      : [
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
  return rawItems.map((item, index) => {
    const spec = item.specSnapshot
    const specText = [spec?.name, spec?.weightText, spec?.gradeText].filter(Boolean).join(' · ')
    return {
      key: `${item.productId}_${item.specId}_${index}`,
      name: item.productSnapshot?.name || '商品',
      specText: specText || '规格',
      image: item.productSnapshot?.mainImage || '',
      quantity: item.quantity,
      quantityText: `x${item.quantity}`,
      amountText: money(item.productAmount ?? 0)
    }
  })
}

/** 订单总件数（多商品求和，兼容旧单商品）。 */
export function orderTotalQuantity(order: Order): number {
  if (order.items && order.items.length > 0) {
    return order.items.reduce((sum, item) => sum + item.quantity, 0)
  }
  return order.quantity
}

export function orderStatus(status: OrderStatus): string {
  return ORDER_STATUS_LABEL[status]
}

export function payStatus(status: PayStatus): string {
  return PAY_STATUS_LABEL[status]
}

export function aftersaleReason(reason: AftersaleReason): string {
  return AFTERSALE_REASON_LABEL[reason]
}

export function aftersaleStatus(status: AftersaleStatus): string {
  return AFTERSALE_STATUS_LABEL[status]
}

export function dateText(value?: string): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 16)
}
