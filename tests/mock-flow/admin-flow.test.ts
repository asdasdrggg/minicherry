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

describe('admin and aftersale flow', () => {
  it('requires admin permission for admin APIs', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    await expect(service.adminListOrders('bad_token')).rejects.toThrow('管理员权限')
  })

  it('ships paid order and handles aftersale', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const session = await service.adminLogin({ username: 'admin', password: 'cherry2026' })
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_admin_flow'
    })

    const shipped = await service.adminShipOrder(session.token, order.id, {
      company: '顺丰速运',
      trackingNo: 'SF1000000001'
    })
    expect(shipped.status).toBe('pending_receipt')

    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'bad_fruit',
      description: '收到后有坏果，已拍照。',
      images: ['mock://bad-fruit.jpg']
    })
    expect(aftersale.status).toBe('pending')

    const handled = await service.adminUpdateAftersale(session.token, {
      id: aftersale.id,
      status: 'refunded',
      resolution: 'partial_refund',
      adminRemark: '同意按比例赔付',
      refundAmount: 1000
    })
    expect(handled.status).toBe('refunded')
    expect(handled.resolution).toBe('partial_refund')
  })

  it('lets admin complete shipped orders', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const session = await service.adminLogin({ username: 'admin', password: 'cherry2026' })
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_complete_order'
    })
    await service.adminShipOrder(session.token, order.id, {
      company: '顺丰速运',
      trackingNo: 'SF1000000003'
    })

    const completed = await service.adminCompleteOrder(session.token, order.id, '后台确认完成')

    expect(completed.status).toBe('completed')
    expect(completed.adminRemark).toBe('后台确认完成')
  })

  it('soft deletes products from admin product list', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const session = await service.adminLogin({ username: 'admin', password: 'cherry2026' })

    const deleted = await service.adminDeleteProduct(session.token, 'prod_cherry_10jin')
    const products = await service.adminListProducts(session.token)

    expect(deleted.isDeleted).toBe(true)
    expect(deleted.status).toBe('off_sale')
    expect(products.some((product) => product.id === 'prod_cherry_10jin')).toBe(false)
  })

  it('restores order status when aftersale is rejected', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const session = await service.adminLogin({ username: 'admin', password: 'cherry2026' })
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_rejected_as',
      paidAmount: order.payAmount
    })
    await service.adminShipOrder(session.token, order.id, {
      company: 'SF',
      trackingNo: 'SF1000000002'
    })
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'bad_fruit',
      description: 'bad fruit',
      images: []
    })

    await service.adminUpdateAftersale(session.token, {
      id: aftersale.id,
      status: 'rejected',
      rejectReason: 'evidence not enough'
    })
    const detail = await service.getOrderDetail(order.id, 'mock_user_001')

    expect(detail.status).toBe('pending_receipt')
  })

  it('rejects duplicate active aftersale applications', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_duplicate_as',
      paidAmount: order.payAmount
    })
    await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'refund_before_ship',
      description: '未发货前申请退款。',
      images: []
    })

    await expect(
      service.applyAftersale({
        openid: 'mock_user_001',
        orderId: order.id,
        reason: 'refund_before_ship',
        description: '再次提交售后。',
        images: []
      })
    ).rejects.toThrow('该订单已有进行中的售后申请')
  })

  it('rejects illegal aftersale status transitions', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const session = await service.adminLogin({ username: 'admin', password: 'cherry2026' })
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address
    })
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_illegal_as',
      paidAmount: order.payAmount
    })
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'refund_before_ship',
      description: '未发货前申请退款。',
      images: []
    })

    await expect(
      service.adminUpdateAftersale(session.token, {
        id: aftersale.id,
        status: 'completed'
      })
    ).rejects.toThrow('售后状态不允许')
  })

  it('rejects inventory updates for missing specs', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const session = await service.adminLogin({ username: 'admin', password: 'cherry2026' })

    await expect(
      service.adminUpdateInventory(session.token, 'prod_cherry_2jin', 'missing_spec', 10)
    ).rejects.toThrow('规格不存在')
  })

  it('prevents users from reading other users orders', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    await expect(service.getOrderDetail('order_seed_paid', 'mock_user_002')).rejects.toThrow(
      '不能访问他人的订单'
    )
  })
})
