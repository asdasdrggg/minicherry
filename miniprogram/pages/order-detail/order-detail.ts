import type { Aftersale, Order } from '../../shared/src/index'
import { api } from '../../services/api'
import { createPaymentProvider } from '../../services/payment'
import { ensureOpenid } from '../../utils/auth'
import {
  aftersaleReason,
  aftersaleStatus,
  dateText,
  money,
  orderItemViews,
  orderStatus,
  orderTotalQuantity,
  payStatus,
  type OrderItemView
} from '../../utils/format'
import { confirm, toast } from '../../utils/ui'

type OrderDetailView = Omit<Order, 'items'> & {
  statusText: string
  payStatusText: string
  productAmountText: string
  freightAmountText: string
  discountAmountText: string
  payAmountText: string
  createdAtText: string
  paidAtText: string
  deliveredAtText: string
  completedAtText: string
  deliveryCompanyText: string
  deliveryTrackingNoText: string
  items: OrderItemView[]
  totalQuantity: number
}

type AftersaleView = Aftersale & {
  reasonText: string
  statusText: string
  refundAmountText: string
  updatedAtText: string
}

function toView(order: Order): OrderDetailView {
  return {
    ...order,
    statusText: orderStatus(order.status),
    payStatusText: payStatus(order.payStatus),
    productAmountText: money(order.productAmount),
    freightAmountText: money(order.freightAmount),
    discountAmountText: money(order.discountAmount ?? 0),
    payAmountText: money(order.payAmount),
    createdAtText: dateText(order.createdAt),
    paidAtText: dateText(order.paidAt),
    deliveredAtText: dateText(order.deliveredAt),
    completedAtText: dateText(order.completedAt),
    deliveryCompanyText: order.deliveryInfo?.company || '-',
    deliveryTrackingNoText: order.deliveryInfo?.trackingNo || '-',
    items: orderItemViews(order),
    totalQuantity: orderTotalQuantity(order)
  }
}

Page({
  data: {
    orderId: '',
    order: null as OrderDetailView | null,
    aftersale: null as AftersaleView | null
  },

  async onLoad(query: { id?: string }) {
    this.setData({ orderId: query.id || '' })
    await this.loadOrder()
  },

  async onShow() {
    if (this.data.orderId) await this.loadOrder()
  },

  async loadOrder() {
    try {
      const openid = await ensureOpenid()
      const order = await api.getOrderDetail(this.data.orderId as string, openid)
      const aftersales = await api.getMyAftersales(openid)
      const aftersale = aftersales.find((item) => item.orderId === order.id) || null
      this.setData({
        order: toView(order),
        aftersale: aftersale
          ? {
              ...aftersale,
              reasonText: aftersaleReason(aftersale.reason),
              statusText: aftersaleStatus(aftersale.status),
              refundAmountText:
                aftersale.refundAmount !== undefined ? money(aftersale.refundAmount) : '-',
              updatedAtText: dateText(aftersale.updatedAt)
            }
          : null
      })
    } catch (error) {
      toast(error instanceof Error ? error.message : '订单加载失败')
    }
  },

  applyAftersale() {
    const orderId = this.data.orderId as string
    wx.navigateTo({ url: `/pages/aftersale/aftersale?orderId=${orderId}` })
  },

  async completeOrder() {
    const ok = await confirm('确认已经收到车厘子并完成订单吗？')
    if (!ok) return
    try {
      await api.completeOrder(this.data.orderId as string, await ensureOpenid())
      toast('已完成', 'success')
      await this.loadOrder()
    } catch (error) {
      toast(error instanceof Error ? error.message : '确认失败')
    }
  },

  async payAgain() {
    try {
      const openid = await ensureOpenid()
      const payment = await api.createPayment(this.data.orderId as string, openid)
      const paymentResult = await createPaymentProvider().requestPayment(payment)
      const order = await api.applyPaymentResult(this.data.orderId as string, openid, paymentResult)
      wx.redirectTo({
        url: `/pages/pay-result/pay-result?status=${paymentResult.status}&orderId=${order.id}`
      })
    } catch (error) {
      toast(error instanceof Error ? error.message : '支付失败')
    }
  },

  async cancelOrder() {
    const ok = await confirm('取消后会释放库存，确定取消订单吗？')
    if (!ok) return
    try {
      await api.cancelOrder(this.data.orderId as string, await ensureOpenid(), '用户主动取消')
      toast('已取消', 'success')
      await this.loadOrder()
    } catch (error) {
      toast(error instanceof Error ? error.message : '取消失败')
    }
  },

  async callService() {
    const settings = await api.getSettings()
    wx.showModal({
      title: '联系客服',
      content: `可复制联系方式：${settings.customerService}`,
      confirmText: '复制',
      success(result) {
        if (result.confirm) {
          wx.setClipboardData({ data: settings.customerService })
        }
      }
    })
  },

  previewAftersaleImage(event: { currentTarget: { dataset: { url: string } } }) {
    const aftersale = this.data.aftersale as AftersaleView | null
    if (!aftersale) return
    wx.previewImage({
      urls: aftersale.images.map((image) => image.url),
      current: event.currentTarget.dataset.url
    })
  }
})
