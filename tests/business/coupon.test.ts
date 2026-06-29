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

// 种子数据预领：orchard_100_10(满100减10)、full_500_20(满500减20)、expired_demo(已过期)
// 模板：freight_free(免运费) 未被预领，用于测试 claimCoupon。
describe('coupon lifecycle (claim / quote / use / snapshot / refund release)', () => {
  it('lists my coupons with usable / unusable / expired flags', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const mine = await service.listMyCoupons('mock_user_001')
    const byId = Object.fromEntries(mine.map((item) => [item.coupon.id, item]))
    expect(byId['coupon_orchard_100_10'].usable).toBe(true)
    expect(byId['coupon_full_500_20'].usable).toBe(true)
    expect(byId['coupon_expired_demo'].status).toBe('expired')
    expect(byId['coupon_expired_demo'].usable).toBe(false)
  })

  it('claims a coupon once and rejects duplicate claim', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const claimed = await service.claimCoupon('mock_user_001', 'coupon_freight_free')
    expect(claimed.usable).toBe(true)
    await expect(service.claimCoupon('mock_user_001', 'coupon_freight_free')).rejects.toMatchObject({
      code: ERROR_CODE.INVALID_INPUT
    })
    await expect(service.claimCoupon('mock_user_001', 'coupon_does_not_exist')).rejects.toMatchObject({
      code: ERROR_CODE.NOT_FOUND
    })
  })

  it('rejects claims after coupon stock is exhausted', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const state = await service.getState()
    const freightCoupon = state.coupons.find((coupon) => coupon.id === 'coupon_freight_free')
    if (!freightCoupon) throw new Error('missing freight coupon')
    freightCoupon.totalStock = 1
    await service.reset(state)

    await service.claimCoupon('mock_user_001', 'coupon_freight_free')
    await expect(service.claimCoupon('mock_user_002', 'coupon_freight_free')).rejects.toThrow('已抢完')
  })

  it('quote applies a usable threshold coupon and reports available coupons', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    // 2 斤装 12800 分 >= 满 100(10000)，可用 orchard_100_10；freight 1200(<298 不包邮)
    const quote = await service.quoteOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      couponId: 'coupon_orchard_100_10'
    })
    expect(quote.couponId).toBe('coupon_orchard_100_10')
    expect(quote.discountAmount).toBe(1000)
    expect(quote.payAmount).toBe(13000) // 12800 + 1200 - 1000
    expect(quote.appliedCouponName).toContain('满 100 减 10')
    // availableCoupons 含可用与不可用券及原因
    const orchard = quote.availableCoupons?.find((c) => c.couponId === 'coupon_orchard_100_10')
    const full500 = quote.availableCoupons?.find((c) => c.couponId === 'coupon_full_500_20')
    const expired = quote.availableCoupons?.find((c) => c.couponId === 'coupon_expired_demo')
    expect(orchard?.usable).toBe(true)
    expect(full500?.usable).toBe(false)
    expect(full500?.invalidReason).toContain('满 500')
    expect(expired?.usable).toBe(false)
    expect(expired?.invalidReason).toContain('过期')
  })

  it('rejects using a coupon that does not meet threshold at order creation', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    await expect(
      service.createOrder({
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 1,
        address,
        couponId: 'coupon_full_500_20'
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_INPUT })
  })

  it('snapshots coupon, marks it used, and prevents reuse; full refund releases it', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const order = await service.createOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      address,
      couponId: 'coupon_orchard_100_10'
    })
    expect(order.couponId).toBe('coupon_orchard_100_10')
    expect(order.couponSnapshot?.discount).toBe(1000)
    expect(order.discountAmount).toBe(1000)
    expect(order.payAmount).toBe(13000)

    // 用券后状态变为已使用，且不能再次用于新订单
    const mine = await service.listMyCoupons('mock_user_001')
    expect(mine.find((item) => item.coupon.id === 'coupon_orchard_100_10')?.status).toBe('used')
    await expect(
      service.createOrder({
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 1,
        address,
        couponId: 'coupon_orchard_100_10'
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_INPUT })

    // 支付 -> 售后全额退款 -> 优惠券归还
    await service.applyPaymentResult(order.id, 'mock_user_001', {
      status: 'success',
      transactionId: 'mock_tx_coupon_refund',
      paidAmount: order.payAmount
    })
    const aftersale = await service.applyAftersale({
      openid: 'mock_user_001',
      orderId: order.id,
      reason: 'refund_before_ship',
      description: '未发货全额退款',
      images: []
    })
    await service.adminUpdateAftersale('mock_admin_token', {
      id: aftersale.id,
      status: 'refunded',
      resolution: 'full_refund',
      refundAmount: order.payAmount,
      operator: 'admin'
    })
    const afterRefund = await service.listMyCoupons('mock_user_001')
    expect(afterRefund.find((item) => item.coupon.id === 'coupon_orchard_100_10')?.status).toBe('unused')
  })

  it('free freight coupon waives freight when freight exists', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    await service.claimCoupon('mock_user_001', 'coupon_freight_free')
    const quote = await service.quoteOrder({
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 1,
      couponId: 'coupon_freight_free'
    })
    expect(quote.freightAmount).toBe(0)
    expect(quote.payAmount).toBe(12800) // 免运费，不减商品金额
    expect(quote.promotions).toContain('免运费')
  })
})
