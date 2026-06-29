import { describe, expect, it } from 'vitest'
import { CherryShopService, ERROR_CODE, MemoryStorageAdapter } from '../../shared/src'

const address = {
  name: '陈同学',
  phone: '13800000001',
  province: '四川省',
  city: '雅安市',
  district: '汉源县',
  detail: '富林镇果园路 6 号'
}

async function seedOrder(service: CherryShopService) {
  return service.createOrder({
    openid: 'mock_user_001',
    productId: 'prod_cherry_2jin',
    specId: 'spec_cherry_2j_2jin',
    quantity: 1,
    address
  })
}

describe('payment semantics (mock result + callback idempotency + amount guard)', () => {
  it('mock success marks order paid and consumes stock locks', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await seedOrder(service)
    const paid = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_ok',
      paidAmount: order.payAmount
    })
    expect(paid.status).toBe('pending_delivery')
    expect(paid.payStatus).toBe('paid')
    expect(paid.paymentInfo?.transactionId).toBe('mock_tx_ok')
    const state = await service.getState()
    expect(state.stockLocks.filter((l) => l.orderId === order.id).every((l) => l.status === 'consumed')).toBe(true)
  })

  it('mock fail / cancel keeps order unpaid and payable again', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await seedOrder(service)
    const failed = await service.applyPaymentResult(order.id, 'mock_user_001', { status: 'fail' })
    expect(failed.status).toBe('pending_payment')
    expect(failed.payStatus).toBe('unpaid')
    const again = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_retry',
      paidAmount: order.payAmount
    })
    expect(again.payStatus).toBe('paid')
  })

  it('rejects payment callback whose amount mismatches the order', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await seedOrder(service)
    await expect(
      service.applyPaymentResult(order.id, 'mock_user_001', {
        status: 'success',
        transactionId: 'mock_tx_wrong',
        paidAmount: order.payAmount + 1
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.PAYMENT_FAILED })
    const detail = await service.getOrderDetail(order.id, 'mock_user_001')
    expect(detail.payStatus).toBe('unpaid')
  })

  it('is idempotent on duplicate success callbacks and rejects conflicting transaction id', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await seedOrder(service)
    const first = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_dup',
      paidAmount: order.payAmount
    })
    const second = await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_dup',
      paidAmount: order.payAmount
    })
    expect(second.payStatus).toBe('paid')
    expect(second.paymentInfo?.transactionId).toBe(first.paymentInfo?.transactionId)
    const state = await service.getState()
    expect(state.paymentEvents.filter((e) => e.orderId === order.id && e.status === 'success')).toHaveLength(2)

    // 另一笔订单复用同一 transactionId 应被拒绝（防止一单多用）
    const other = await seedOrder(service)
    await expect(
      service.applyPaymentResult(other.id, 'mock_user_001', {
        status: 'success',
        transactionId: 'mock_tx_dup',
        paidAmount: other.payAmount
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.PAYMENT_FAILED })
  })
})
