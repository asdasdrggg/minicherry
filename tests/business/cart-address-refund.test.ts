import { describe, expect, it } from 'vitest'
import { CherryShopService, MemoryStorageAdapter } from '../../shared/src'

const address = {
  openid: 'mock_user_001',
  name: '陈同学',
  phone: '13800000001',
  province: '四川省',
  city: '雅安市',
  district: '汉源县',
  detail: '富林镇果园路 6 号'
}

describe('cart, address and refund records', () => {
  it('adds, updates, checks out and removes matching cart item after order creation', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())

    await service.addCart({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1
    })
    const updated = await service.addCart({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1
    })

    expect(updated.items.find((item) => item.specId === 'spec_cherry_2j_2jin')?.quantity).toBe(3)

    const item = updated.items.find((line) => line.specId === 'spec_cherry_2j_2jin')
    if (!item) throw new Error('cart item missing')
    await service.updateCart({
      openid: 'mock_user_001',
      cartItemId: item.id,
      quantity: 1,
      checked: true
    })
    await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })

    const afterOrder = await service.listCart('mock_user_001')
    expect(afterOrder.items.some((line) => line.specId === 'spec_cherry_2j_2jin')).toBe(false)
  })

  it('saves default addresses and validates phone number', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    await expect(
      service.saveAddress({
        ...address,
        phone: '12345'
      })
    ).rejects.toThrow('手机号格式不正确')

    const saved = await service.saveAddress({ ...address, isDefault: true })
    const next = await service.saveAddress({
      ...address,
      id: undefined,
      name: '李老师',
      phone: '13900000002',
      detail: '望京花园 8 号楼',
      isDefault: true
    })
    const addresses = await service.listAddresses('mock_user_001')
    expect(saved.isDefault).toBe(true)
    expect(addresses.find((item) => item.id === next.id)?.isDefault).toBe(true)
    expect(addresses.filter((item) => item.isDefault)).toHaveLength(1)
  })

  it('records refund records idempotently through aftersale handling', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_5jin',
      specId: 'spec_cherry_2j_5jin',
      quantity: 1,
      address
    })
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_refund_test',
      paidAmount: order.payAmount
    })
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'refund_before_ship',
      description: '未发货前申请退款',
      images: []
    })
    const handled = await service.adminUpdateAftersale('mock_admin_token', {
      id: aftersale.id,
      status: 'refunded',
      resolution: 'full_refund',
      refundAmount: order.payAmount,
      adminRemark: '同意退款',
      operator: 'admin'
    })
    const state = await service.getState()

    expect(handled.refundRecordNo).toBeTruthy()
    expect(state.refundRecords).toHaveLength(1)
    expect(state.refundRecords[0].amount).toBe(order.payAmount)
  })
})
