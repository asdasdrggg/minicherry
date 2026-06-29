import type { Banner, Category, Coupon, Product } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { money } from '../../utils/format'
import { toast } from '../../utils/ui'

type ProductView = Product & {
  priceText: string
  stockText: string
  originTag: string
  badgeText: string
  actionText: string
  soldOut: boolean
  lowStockText: string
}
type GuaranteeView = { label: string; icon: string }
type CouponView = Coupon & {
  amountText: string
  thresholdText: string
  stateText: string
  state: 'claimable' | 'claimed' | 'sold_out' | 'not_started' | 'expired'
}
type QuickEntry = { id: string; name: string; icon: string }

let navigating = false

function toProductView(product: Product): ProductView {
  const minSpec = product.specs.reduce((current, spec) => (spec.price < current.price ? spec : current), product.specs[0])
  const prices = product.specs.map((spec) => spec.price)
  const stock = product.specs.reduce((sum, spec) => sum + spec.stock, 0)
  return {
    ...product,
    priceText: `${money(Math.min(...prices))}/${minSpec?.weightText?.replace('净重约', '') || '份'} 起`,
    stockText: stock <= 0 ? '已售罄' : stock <= 12 ? `仅剩 ${stock} 件` : `已售 ${product.sales || 0} · 库存充足`,
    originTag: product.sceneTag || product.categoryName || '四川雅安汉源 · 产地直发',
    badgeText: (product.badges || product.tags || []).slice(0, 2).join(' · '),
    actionText: stock <= 0 || product.status !== 'on_sale' ? '已售罄' : '选规格',
    soldOut: stock <= 0 || product.status !== 'on_sale',
    lowStockText: stock > 0 && stock <= 12 ? `仅剩 ${stock} 件` : ''
    }
}

function toGuaranteeView(label: string): GuaranteeView {
  const icons: Record<string, string> = {
    产地直供: '源',
    现摘发货: '鲜',
    坏果赔付: '赔',
    售后无忧: '售'
  }
  return { label, icon: icons[label] || '✓' }
}

function couponAmount(coupon: Coupon): string {
  if (coupon.type === 'free_freight') return '免运费'
  return `${money(coupon.discount)}`
}

function couponThreshold(coupon: Coupon): string {
  if (coupon.type === 'free_freight') return '冷链运费可抵扣'
  return `满 ${money(coupon.threshold)} 可用`
}

function toCouponView(coupon: Coupon, ownedCouponIds: Set<string>): CouponView {
  const now = Date.now()
  const claimedCount = coupon.claimedCount || 0
  const soldOut = coupon.totalStock !== undefined && claimedCount >= coupon.totalStock
  let state: CouponView['state'] = 'claimable'
  let stateText = '领取'
  if (new Date(coupon.validFrom).getTime() > now) {
    state = 'not_started'
    stateText = '未开始'
  } else if (new Date(coupon.validTo).getTime() < now) {
    state = 'expired'
    stateText = '已结束'
  } else if (ownedCouponIds.has(coupon.id)) {
    state = 'claimed'
    stateText = '已领取'
  } else if (soldOut) {
    state = 'sold_out'
    stateText = '已抢完'
  }
  return {
    ...coupon,
    amountText: couponAmount(coupon),
    thresholdText: couponThreshold(coupon),
    state,
    stateText
  }
}

Page({
  data: {
    announcement: '',
    guarantees: [] as GuaranteeView[],
    categories: [] as Category[],
    banners: [] as Banner[],
    couponCards: [] as CouponView[],
    products: [] as ProductView[],
    featuredProducts: [] as ProductView[],
    quickEntries: [
      { id: 'all', name: '全部', icon: '全' },
      { id: 'cherry', name: '车厘子', icon: '车' },
      { id: 'gift', name: '礼盒装', icon: '礼' },
      { id: 'family', name: '家庭装', icon: '家' },
      { id: 'enterprise', name: '企业团购', icon: '团' }
    ] as QuickEntry[],
    heroImage: '',
    brandTitle: '汉源水果特产专卖',
    brandSubtitle: '汉源果园 · 现摘直发',
    heroTitle: '当季车厘子，按批次新鲜发出',
    heroSubtitle: '成熟后分批采摘，坏果可赔，售后无忧。',
    sectionTitle: '当季推荐',
    loading: true,
    skeletons: [1, 2],
    errorText: ''
  },

  async onShow() {
    await this.loadHome()
  },

  async loadHome() {
    try {
      this.setData({ loading: true, errorText: '' })
      const data = await api.getHomeData()
      const openid = await ensureOpenid()
      const mine = await api.listMyCoupons(openid)
      const ownedCouponIds = new Set(mine.map((item) => item.coupon.id))
      this.setData({
        brandTitle: data.brandName,
        brandSubtitle: data.brandSubtitle,
        heroTitle: data.heroTitle,
        heroSubtitle: data.heroSubtitle,
        announcement: data.announcement,
        guarantees: data.guarantees.map(toGuaranteeView),
        categories: data.categories,
        banners: data.banners,
        couponCards: data.coupons.map((coupon) => toCouponView(coupon, ownedCouponIds)),
        products: data.products.map(toProductView),
        featuredProducts: data.products.slice(0, 4).map(toProductView),
        heroImage: data.banners[0]?.image || data.products[0]?.mainImage || '',
        loading: false
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : '首页加载失败'
      this.setData({ loading: false, errorText: message })
      toast(message)
    }
  },

  scrollToProducts() {
    if ((this.data.products as ProductView[]).length === 0) {
      toast('暂无可选商品')
      return
    }
    wx.pageScrollTo({ selector: '#product-section', duration: 280 })
  },

  goCategory(event: { currentTarget: { dataset: { id?: string } } }) {
    const category = event.currentTarget.dataset.id || 'all'
    wx.setStorageSync('cherry-shop-category-entry', category)
    wx.switchTab({ url: '/pages/category/category' })
  },

  onQuickEntryTap(event: { currentTarget: { dataset: { id?: string } } }) {
    this.goCategory(event)
  },

  submitSearch(event: { detail: { value?: string } }) {
    const keyword = (event.detail.value || '').trim()
    wx.setStorageSync('cherry-shop-category-keyword', keyword)
    wx.switchTab({ url: '/pages/category/category' })
  },

  onBannerTap(event: { currentTarget: { dataset: { type: string; target: string } } }) {
    const { type, target } = event.currentTarget.dataset
    if (type === 'product' && target) {
      wx.navigateTo({ url: `/pages/product-detail/product-detail?id=${target}` })
      return
    }
    if (type === 'category') {
      wx.setStorageSync('cherry-shop-category-entry', target || 'all')
      wx.switchTab({ url: '/pages/category/category' })
    }
  },

  goCoupons() {
    wx.navigateTo({ url: '/pages/coupons/coupons' })
  },

  async onCouponTap(event: { currentTarget: { dataset: { id?: string; state?: CouponView['state'] } } }) {
    const { id, state } = event.currentTarget.dataset
    if (!id || state !== 'claimable') {
      this.goCoupons()
      return
    }
    try {
      await api.claimCoupon(await ensureOpenid(), id)
      toast('优惠券领取成功', 'success')
      await this.loadHome()
    } catch (error) {
      toast(error instanceof Error ? error.message : '领取失败')
    }
  },

  onProductSelect(event: { detail: { productId?: string } }) {
    const productId = String(event.detail.productId || '')
    if (productId) {
      if (navigating) return
      navigating = true
      wx.navigateTo({
        url: `/pages/product-detail/product-detail?id=${productId}`,
        complete() {
          navigating = false
        }
      })
    }
  }
})
