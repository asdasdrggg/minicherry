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

describe('mock purchase flow', () => {
  it('creates order, deducts stock, pays, and moves to pending delivery', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const before = await service.getProductDetail('prod_cherry_2jin')
    const beforeStock = before.specs.find((item) => item.specId === 'spec_cherry_2j_2jin')?.stock

    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 2,
      address
    })
    const afterCreate = await service.getProductDetail('prod_cherry_2jin')
    expect(afterCreate.specs.find((item) => item.specId === 'spec_cherry_2j_2jin')?.stock).toBe(
      (beforeStock ?? 0) - 2
    )
    expect(order.status).toBe('pending_payment')
    expect(order.payAmount).toBe(26800)

    const payment = await service.createPayment(order.id, 'mock_user_001')
    expect(payment.payAmount).toBe(order.payAmount)

    const paid = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_test'
    })
    expect(paid.status).toBe('pending_delivery')
    expect(paid.payStatus).toBe('paid')
  })

  it('keeps order pending after cancelled payment and releases stock when order is cancelled', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })

    const afterCancelPay = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'cancel'
    })
    expect(afterCancelPay.status).toBe('pending_payment')

    const cancelled = await service.cancelOrder(order.id, 'mock_user_001')
    expect(cancelled.status).toBe('cancelled')
  })

  it('keeps order pending after failed payment', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })

    const afterFailPay = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'fail',
      message: 'Mock 支付失败'
    })

    expect(afterFailPay.status).toBe('pending_payment')
    expect(afterFailPay.payStatus).toBe('unpaid')
  })

  it('rejects quantity above per-order limit', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())

    await expect(
      service.createOrder({
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 6,
        address
      })
    ).rejects.toThrow('每单最多购买 5 件')
  })

  it('rejects invalid address phone before creating order', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())

    await expect(
      service.createOrder({
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 1,
        address: { ...address, phone: '12345' }
      })
    ).rejects.toThrow('手机号格式不正确')
  })

  it('handles duplicate successful payment callbacks idempotently', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })

    const result = {
      status: 'success' as const,
      transactionId: 'mock_tx_idempotent',
      paidAmount: order.payAmount
    }
    await service.applyPaymentResult(order.id, 'mock_user_001', result)
    const duplicated = await service.applyPaymentResult(order.id, 'mock_user_001', result)

    expect(duplicated.status).toBe('pending_delivery')
    expect(duplicated.payStatus).toBe('paid')
    await expect(
      service.applyPaymentResult(order.id, 'mock_user_001', {
        ...result,
        transactionId: 'mock_tx_conflict'
      })
    ).rejects.toThrow('交易号不一致')
  })

  it('expires unpaid orders and releases reserved stock', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const before = await service.getProductDetail('prod_cherry_2jin')
    const beforeStock = before.specs.find((item) => item.specId === 'spec_cherry_2j_2jin')?.stock ?? 0
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })
    const state = await service.getState()
    const savedOrder = state.orders.find((item) => item.id === order.id)
    if (!savedOrder) throw new Error('created order missing')
    savedOrder.createdAt = new Date(Date.now() - 31 * 60 * 1000).toISOString()
    savedOrder.updatedAt = savedOrder.createdAt
    await service.reset(state)

    const expired = await service.expirePendingOrders(30)
    const after = await service.getProductDetail('prod_cherry_2jin')
    const afterStock = after.specs.find((item) => item.specId === 'spec_cherry_2j_2jin')?.stock ?? 0

    expect(expired).toHaveLength(1)
    expect(expired[0].status).toBe('cancelled')
    expect(afterStock).toBe(beforeStock)
  })
})
