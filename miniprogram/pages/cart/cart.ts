import type { CartLine, CartSummary } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { money } from '../../utils/format'
import { confirm, toast } from '../../utils/ui'

type CartLineView = CartLine & {
  amountText: string
  priceText: string
  specText: string
}

function toLineView(line: CartLine): CartLineView {
  return {
    ...line,
    amountText: money(line.amount),
    priceText: money(line.price),
    specText: line.spec ? `${line.spec.name} · ${line.spec.weightText}` : '规格失效'
  }
}

Page({
  data: {
    items: [] as CartLineView[],
    checkedAmountText: '¥0.00',
    discountAmountText: '¥0.00',
    payAmountText: '¥0.00',
    checkedCount: 0,
    loading: true
  },

  async onShow() {
    await this.loadCart()
  },

  async loadCart() {
    try {
      const summary = await api.listCart(await ensureOpenid())
      this.applySummary(summary)
    } catch (error) {
      toast(error instanceof Error ? error.message : '购物车加载失败')
      this.setData({ loading: false })
    }
  },

  applySummary(summary: CartSummary) {
    this.setData({
      items: summary.items.map(toLineView),
      checkedAmountText: money(summary.checkedAmount),
      discountAmountText: money(summary.discountAmount),
      payAmountText: money(summary.payAmount),
      checkedCount: summary.checkedCount,
      loading: false
    })
  },

  async toggleItem(event: { currentTarget: { dataset: { id: string; checked: boolean } } }) {
    const { id, checked } = event.currentTarget.dataset
    const summary = await api.updateCart({ openid: await ensureOpenid(), cartItemId: id, checked: !checked })
    this.applySummary(summary)
  },

  async changeQuantity(event: { currentTarget: { dataset: { id: string; delta: string } } }) {
    const item = (this.data.items as CartLineView[]).find((line) => line.id === event.currentTarget.dataset.id)
    if (!item) return
    const nextQuantity = item.quantity + Number(event.currentTarget.dataset.delta)
    if (nextQuantity < 1) return
    try {
      const summary = await api.updateCart({
        openid: await ensureOpenid(),
        cartItemId: item.id,
        quantity: nextQuantity
      })
      this.applySummary(summary)
    } catch (error) {
      toast(error instanceof Error ? error.message : '数量更新失败')
    }
  },

  async removeItem(event: { currentTarget: { dataset: { id: string } } }) {
    const ok = await confirm('确定从购物车删除这件商品吗？')
    if (!ok) return
    const summary = await api.removeCartItem(await ensureOpenid(), event.currentTarget.dataset.id)
    this.applySummary(summary)
  },

  checkout() {
    const checked = (this.data.items as CartLineView[]).filter((line) => line.checked && line.available)
    if (checked.length === 0) {
      toast('请选择可结算商品')
      return
    }
    wx.navigateTo({
      url: `/pages/order-confirm/order-confirm?cartItemIds=${checked.map((item) => item.id).join(',')}`
    })
  },

  goCategory() {
    wx.switchTab({ url: '/pages/category/category' })
  }
})
