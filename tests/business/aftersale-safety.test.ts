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

async function payOrder(service: CherryShopService, order: { id: string }, payAmount: number) {
  return service.applyPaymentResult(order.id, 'mock_user_001', {
    status: 'success',
    transactionId: `mock_tx_as_${order.id}`,
    paidAmount: payAmount
  })
}

describe('aftersale safety (amount limit / reship flow / no duplicate refund)', () => {
  it('rejects refund amount greater than the order pay amount', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_5jin',
      specId: 'spec_cherry_2j_5jin',
      quantity: 1,
      address
    })
    await payOrder(service, order, order.payAmount)
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'refund_before_ship',
      description: '未发货退款',
      images: []
    })
    await expect(
      service.adminUpdateAftersale('mock_admin_token', {
        id: aftersale.id,
        status: 'refunded',
        resolution: 'full_refund',
        refundAmount: order.payAmount + 100,
        operator: 'admin'
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_INPUT })
  })

  it('does not create duplicate refund records for repeated handling of the same aftersale', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_5jin',
      specId: 'spec_cherry_2j_5jin',
      quantity: 1,
      address
    })
    await payOrder(service, order, order.payAmount)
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
    // 已退款的售后不可再次修改
    await expect(
      service.adminUpdateAftersale('mock_admin_token', {
        id: aftersale.id,
        status: 'refunded',
        resolution: 'full_refund',
        refundAmount: order.payAmount,
        operator: 'admin'
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_STATE })
    const state = await service.getState()
    expect(state.refundRecords.filter((r) => r.aftersaleId === aftersale.id)).toHaveLength(1)
  })

  it('reship flow: pending -> reshipping -> completed with tracking info', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_5jin',
      specId: 'spec_cherry_2j_5jin',
      quantity: 1,
      address
    })
    await payOrder(service, order, order.payAmount)
    await service.adminShipOrder('mock_admin_token', order.id, {
      company: '顺丰速运',
      trackingNo: 'SF999000111'
    })
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'bad_fruit',
      description: '签收后坏果，申请补发',
      images: []
    })
    const reshipping = await service.adminUpdateAftersale('mock_admin_token', {
      id: aftersale.id,
      status: 'reshipping',
      resolution: 'reship',
      reshipInfo: { company: '顺丰速运', trackingNo: 'SF888222333' },
      adminRemark: '安排补发',
      operator: 'admin'
    })
    expect(reshipping.status).toBe('reshipping')
    expect(reshipping.reshipInfo?.trackingNo).toBe('SF888222333')

    const completed = await service.adminUpdateAftersale('mock_admin_token', {
      id: aftersale.id,
      status: 'completed',
      resolution: 'reship',
      adminRemark: '补发完成',
      operator: 'admin'
    })
    expect(completed.status).toBe('completed')
    expect(completed.resolution).toBe('reship')
    const detail = await service.getOrderDetail(order.id, 'mock_user_001')
    expect(detail.status).toBe('completed')
  })
})
