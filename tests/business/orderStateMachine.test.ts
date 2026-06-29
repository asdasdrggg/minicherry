import { describe, expect, it } from 'vitest'
import {
  assertCanShip,
  assertOrderTransition,
  canTransitOrderStatus,
  type Order
} from '../../shared/src'

const baseOrder: Order = {
  id: 'order_test',
  orderNo: 'CH_TEST',
  openid: 'mock_user_001',
  productId: 'prod_cherry_2jin',
  productSnapshot: {
    name: 'test',
    mainImage: '',
    origin: ''
  },
  specId: 'spec',
  specSnapshot: {
    name: 'spec',
    weightText: '2斤',
    price: 100,
    freight: 0
  },
  quantity: 1,
  address: {
    name: '陈同学',
    phone: '13800000001',
    province: '四川省',
    city: '雅安市',
    district: '汉源县',
    detail: '富林镇果园路 6 号'
  },
  productAmount: 100,
  freightAmount: 0,
  totalAmount: 100,
  payAmount: 100,
  status: 'pending_payment',
  payStatus: 'unpaid',
  createdAt: '2026-06-01T00:00:00.000Z',
  updatedAt: '2026-06-01T00:00:00.000Z'
}

describe('order state machine', () => {
  it('allows legal transitions', () => {
    expect(canTransitOrderStatus('pending_payment', 'pending_delivery')).toBe(true)
    expect(canTransitOrderStatus('pending_payment', 'cancelled')).toBe(true)
  })

  it('rejects illegal transitions', () => {
    expect(() => assertOrderTransition('cancelled', 'pending_delivery')).toThrow('不允许')
  })

  it('rejects shipping unpaid orders', () => {
    expect(() => assertCanShip(baseOrder)).toThrow('已支付')
  })

  it('allows shipping paid pending delivery orders', () => {
    expect(() =>
      assertCanShip({ ...baseOrder, status: 'pending_delivery', payStatus: 'paid' })
    ).not.toThrow()
  })
})
