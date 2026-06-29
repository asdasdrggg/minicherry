import type { Coupon, MyCouponView } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { toast } from '../../utils/ui'

type ClaimableCoupon = Coupon

type MyCouponCard = {
  id: string
  name: string
  typeText: string
  thresholdText: string
  discountText: string
  validText: string
  statusText: string
  usable: boolean
  invalidReason?: string
}

function yuan(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 1)
}

function typeText(coupon: { type: Coupon['type']; threshold: number; discount: number }): string {
  if (coupon.type === 'free_freight') return '免运费券'
  return `满 ${yuan(coupon.threshold)} 减 ${yuan(coupon.discount)}`
}

function toCard(view: MyCouponView): MyCouponCard {
  const coupon = view.coupon
  const validTo = coupon.validTo ? coupon.validTo.replace('T', ' ').slice(0, 10) : '-'
  return {
    id: view.id,
    name: coupon.name,
    typeText: typeText(coupon),
    thresholdText: coupon.type === 'free_freight' ? '免运费' : `满 ${yuan(coupon.threshold)} 元`,
    discountText: coupon.type === 'free_freight' ? '免运费' : `减 ${yuan(coupon.discount)} 元`,
    validText: `有效期至 ${validTo}`,
    statusText: view.status === 'used' ? '已使用' : view.status === 'expired' ? '已过期' : '可使用',
    usable: view.usable,
    invalidReason: view.invalidReason
  }
}

Page({
  data: {
    claimable: [] as Array<ClaimableCoupon & { typeText: string; validText: string }>,
    mine: [] as MyCouponCard[],
    loading: true,
    claiming: false
  },

  async onShow() {
    await this.load()
  },

  async load() {
    try {
      this.setData({ loading: true })
      const openid = await ensureOpenid()
      const [mine, home] = await Promise.all([api.listMyCoupons(openid), api.getHomeData()])
      const ownedIds = new Set(mine.map((item) => item.coupon.id))
      const claimable = home.coupons
        .filter((coupon) => !ownedIds.has(coupon.id))
        .map((coupon) => ({
          ...coupon,
          typeText: typeText(coupon),
          validText: `有效期至 ${coupon.validTo.replace('T', ' ').slice(0, 10)}`
        }))
      this.setData({ claimable, mine: mine.map(toCard) })
    } catch (error) {
      toast(error instanceof Error ? error.message : '加载优惠券失败')
    } finally {
      this.setData({ loading: false })
    }
  },

  async claim(event: { currentTarget: { dataset: { id: string } } }) {
    if (this.data.claiming) return
    const couponId = event.currentTarget.dataset.id
    try {
      this.setData({ claiming: true })
      await api.claimCoupon(await ensureOpenid(), couponId)
      toast('领取成功', 'success')
      await this.load()
    } catch (error) {
      toast(error instanceof Error ? error.message : '领取失败')
    } finally {
      this.setData({ claiming: false })
    }
  }
})
