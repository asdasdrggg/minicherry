import type { Order, OrderStatus } from '../../shared/src/index'
import { api } from '../../services/api'
import { createPaymentProvider } from '../../services/payment'
import { ensureOpenid } from '../../utils/auth'
import { money, orderItemViews, orderStatus, orderTotalQuantity, type OrderItemView } from '../../utils/format'
import { confirm, toast } from '../../utils/ui'

type Filter = OrderStatus | 'all'
type OrderView = Omit<Order, 'items'> & {
  statusText: string
  payAmountText: string
  items: OrderItemView[]
  totalQuantity: number
  isMulti: boolean
}

const tabs: Array<{ label: string; value: Filter }> = [
  { label: '全部', value: 'all' },
  { label: '待支付', value: 'pending_payment' },
  { label: '待发货', value: 'pending_delivery' },
  { label: '待收货', value: 'pending_receipt' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
  { label: '售后中', value: 'aftersale' }
]

function toOrderView(order: Order): OrderView {
  const items = orderItemViews(order)
  return {
    ...order,
    statusText: orderStatus(order.status),
    payAmountText: money(order.payAmount),
    items,
    totalQuantity: orderTotalQuantity(order),
    isMulti: items.length > 1
  }
}

Page({
  data: {
    tabs,
    active: 'all' as Filter,
    orders: [] as OrderView[]
  },

  noop() {},

  async onShow() {
    const status = wx.getStorageSync<Filter>('cherry-shop-order-status')
    if (status) {
      wx.removeStorageSync('cherry-shop-order-status')
      this.setData({ active: status })
    }
    await this.loadOrders()
  },

  async switchTab(event: { currentTarget: { dataset: { value: Filter } } }) {
    this.setData({ active: event.currentTarget.dataset.value })
    await this.loadOrders()
  },

  async loadOrders() {
    try {
      const orders = await api.getMyOrders(await ensureOpenid(), this.data.active as Filter)
      this.setData({ orders: orders.map(toOrderView) })
    } catch (error) {
      toast(error instanceof Error ? error.message : '订单加载失败')
    }
  },

  viewDetail(event: { currentTarget: { dataset: { id: string } } }) {
    wx.navigateTo({ url: `/pages/order-detail/order-detail?id=${event.currentTarget.dataset.id}` })
  },

  async payAgain(event: { currentTarget: { dataset: { id: string } } }) {
    const orderId = event.currentTarget.dataset.id
    try {
      const openid = await ensureOpenid()
      const payment = await api.createPayment(orderId, openid)
      const paymentResult = await createPaymentProvider().requestPayment(payment)
      const order = await api.applyPaymentResult(orderId, openid, paymentResult)
      wx.navigateTo({ url: `/pages/pay-result/pay-result?status=${paymentResult.status}&orderId=${order.id}` })
    } catch (error) {
      toast(error instanceof Error ? error.message : '支付失败')
    }
  },

  async cancelOrder(event: { currentTarget: { dataset: { id: string } } }) {
    const ok = await confirm('取消后会释放库存，确定取消订单吗？')
    if (!ok) return
    try {
      await api.cancelOrder(event.currentTarget.dataset.id, await ensureOpenid(), '用户主动取消')
      toast('已取消', 'success')
      await this.loadOrders()
    } catch (error) {
      toast(error instanceof Error ? error.message : '取消失败')
    }
  },

  applyAftersale(event: { currentTarget: { dataset: { id: string } } }) {
    wx.navigateTo({ url: `/pages/aftersale/aftersale?orderId=${event.currentTarget.dataset.id}` })
  },

  async completeOrder(event: { currentTarget: { dataset: { id: string } } }) {
    const ok = await confirm('确认已经收到车厘子并完成订单吗？')
    if (!ok) return
    try {
      await api.completeOrder(event.currentTarget.dataset.id, await ensureOpenid())
      toast('已确认收货', 'success')
      await this.loadOrders()
    } catch (error) {
      toast(error instanceof Error ? error.message : '确认失败')
    }
  }
})
