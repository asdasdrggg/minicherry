import { describe, expect, it } from 'vitest'
import { CherryShopService, MemoryStorageAdapter } from '../../shared/src'

const address = {
  name: '陈同学',
  phone: '13800000001',
  province: '四川省',
  city: '雅安市',
  district: '汉源县',
  detail: '富林镇果园路 6 号'
}

const SPEC = 'spec_cherry_2j_2jin'

async function stockOf(service: CherryShopService): Promise<number> {
  const product = await service.getProductDetail('prod_cherry_2jin')
  return product.specs.find((spec) => spec.specId === SPEC)?.stock ?? 0
}

describe('stock release policy (cancel / timeout / refund)', () => {
  it('cancel restores pre-deducted stock', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const base = await stockOf(service)
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: SPEC,
      quantity: 2,
      address
    })
    expect(await stockOf(service)).toBe(base - 2)
    await service.cancelOrder(order.id, 'mock_user_001')
    expect(await stockOf(service)).toBe(base)
  })

  it('payment timeout auto-cancels and restores stock', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const base = await stockOf(service)
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: SPEC,
      quantity: 1,
      address
    })
    // 把订单创建时间回拨到 31 分钟前，模拟超时
    const state = await service.getState()
    const agedOrders = state.orders.map((item) =>
      item.id === order.id
        ? { ...item, createdAt: new Date(Date.now() - 31 * 60 * 1000).toISOString() }
        : item
    )
    await service.reset({ ...state, orders: agedOrders })

    const expired = await service.expirePendingOrders(30)
    expect(expired.some((item) => item.id === order.id && item.status === 'cancelled')).toBe(true)
    expect(await stockOf(service)).toBe(base)
  })

  it('refund does NOT auto-restore stock (生鲜退款不回补，防超卖)', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const base = await stockOf(service)
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: SPEC,
      quantity: 1,
      address
    })
    const afterCreate = await stockOf(service)
    expect(afterCreate).toBe(base - 1)
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_stock_refund',
      paidAmount: order.payAmount
    })
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'refund_before_ship',
      description: '未发货退款',
      images: []
    })
    await service.adminUpdateAftersale('mock_admin_token', {
      id: aftersale.id,
      status: 'refunded',
      resolution: 'full_refund',
      refundAmount: order.payAmount,
      operator: 'admin'
    })
    // 设计策略：退款不自动回补库存（生鲜一旦采摘/占用，退款不视为可再次售卖）。
    expect(await stockOf(service)).toBe(afterCreate)
  })
})
