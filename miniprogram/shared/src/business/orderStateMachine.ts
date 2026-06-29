import { ALLOWED_ORDER_TRANSITIONS } from '../constants/orderStatus'
import { ERROR_CODE } from '../constants/errorCode'
import type { Order, OrderStatus, PayStatus } from '../types/order'
import { BusinessError } from '../utils/errors'

export function canTransitOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to)
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitOrderStatus(from, to)) {
    throw new BusinessError(ERROR_CODE.INVALID_STATE, `订单状态不允许从 ${from} 流转到 ${to}`)
  }
}

export function assertCanPay(order: Order): void {
  if (order.status !== 'pending_payment' || order.payStatus !== 'unpaid') {
    throw new BusinessError(ERROR_CODE.INVALID_STATE, '当前订单不能支付')
  }
}

export function assertCanShip(order: Order): void {
  if (order.status !== 'pending_delivery' || order.payStatus !== 'paid') {
    throw new BusinessError(ERROR_CODE.INVALID_STATE, '只有已支付待发货订单可以发货')
  }
}

export function assertPayStatus(order: Order, expected: PayStatus): void {
  if (order.payStatus !== expected) {
    throw new BusinessError(ERROR_CODE.INVALID_STATE, `支付状态必须是 ${expected}`)
  }
}
