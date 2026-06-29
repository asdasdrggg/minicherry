import type { Order, ShopSettings } from '../../shared/src/index'
import { api } from '../../services/api'
import { requestCommerceSubscribe } from '../../services/subscribeMessage'
import { ensureOpenid } from '../../utils/auth'
import { toast } from '../../utils/ui'

Page({
  data: {
    settings: null as ShopSettings | null,
    orderStats: [
      { label: '待付款', status: 'pending_payment', count: 0 },
      { label: '待发货', status: 'pending_delivery', count: 0 },
      { label: '待收货', status: 'pending_receipt', count: 0 },
      { label: '售后', status: 'aftersale', count: 0 },
      { label: '全部', status: 'all', count: 0 }
    ],
    menus: [
      { label: '我的订单', action: 'orders', icon: '单' },
      { label: '优惠券', action: 'coupons', icon: '券' },
      { label: '我的收藏', action: 'favorites', icon: '藏' },
      { label: '浏览足迹', action: 'footprints', icon: '迹' },
      { label: '售后记录', action: 'aftersales', icon: '售' },
      { label: '收货地址', action: 'address', icon: '址' },
      { label: '订阅提醒', action: 'subscribe', icon: '订' },
      { label: '联系客服', action: 'contact', icon: '客' },
      { label: '配送规则', action: 'policy', type: 'deliveryRule', icon: '送' },
      { label: '售后规则', action: 'policy', type: 'aftersaleRule', icon: '赔' },
      { label: '用户协议', action: 'policy', type: 'userAgreement', icon: '约' },
      { label: '隐私政策', action: 'policy', type: 'privacyPolicy', icon: '隐' },
      { label: '关于果园', action: 'policy', type: 'orchardIntro', icon: '园' }
    ]
  },

  async onShow() {
    try {
      const [settings, orders] = await Promise.all([
        api.getSettings(),
        api.getMyOrders(await ensureOpenid(), 'all')
      ])
      this.setData({ settings, orderStats: this.buildOrderStats(orders) })
    } catch (error) {
      toast(error instanceof Error ? error.message : '加载失败')
    }
  },

  buildOrderStats(orders: Order[]) {
    return [
      { label: '待付款', status: 'pending_payment', count: orders.filter((item) => item.status === 'pending_payment').length },
      { label: '待发货', status: 'pending_delivery', count: orders.filter((item) => item.status === 'pending_delivery').length },
      { label: '待收货', status: 'pending_receipt', count: orders.filter((item) => item.status === 'pending_receipt').length },
      { label: '售后', status: 'aftersale', count: orders.filter((item) => item.status === 'aftersale').length },
      { label: '全部', status: 'all', count: orders.length }
    ]
  },

  goOrderStatus(event: { currentTarget: { dataset: { status: string } } }) {
    wx.setStorageSync('cherry-shop-order-status', event.currentTarget.dataset.status)
    wx.switchTab({ url: '/pages/orders/orders' })
  },

  onMenuTap(event: { currentTarget: { dataset: { action: string; type?: string } } }) {
    const { action, type } = event.currentTarget.dataset
    if (action === 'orders') {
      wx.switchTab({ url: '/pages/orders/orders' })
      return
    }
    if (action === 'aftersales') {
      wx.navigateTo({ url: '/pages/aftersales/aftersales' })
      return
    }
    if (action === 'address') {
      wx.navigateTo({ url: '/pages/address-list/address-list' })
      return
    }
    if (action === 'coupons') {
      wx.navigateTo({ url: '/pages/coupons/coupons' })
      return
    }
    if (action === 'favorites') {
      wx.navigateTo({ url: '/pages/favorites/favorites' })
      return
    }
    if (action === 'footprints') {
      wx.navigateTo({ url: '/pages/footprints/footprints' })
      return
    }
    if (action === 'subscribe') {
      requestCommerceSubscribe()
        .then((accepted) => {
          toast(accepted ? '订阅提醒已开启' : '订阅提醒已预留', 'success')
        })
        .catch((error: unknown) => {
          toast(error instanceof Error ? error.message : '订阅失败')
        })
      return
    }
    if (action === 'contact') {
      const customerService = (this.data.settings as ShopSettings | null)?.customerService || '微信/电话：13800000000'
      wx.showModal({
        title: '联系客服',
        content: `可复制联系方式：${customerService}`,
        confirmText: '复制',
        success(result) {
          if (result.confirm) {
            wx.setClipboardData({ data: customerService })
          }
        }
      })
      return
    }
    wx.navigateTo({ url: `/pages/policy/policy?type=${type}` })
  }
})
