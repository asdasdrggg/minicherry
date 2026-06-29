import {
  clearFootprintProducts,
  getFootprintProducts,
  type StoredProduct
} from '../../utils/productHistory'
import { confirm, toast } from '../../utils/ui'

Page({
  data: {
    items: [] as StoredProduct[]
  },

  onShow() {
    this.load()
  },

  load() {
    this.setData({ items: getFootprintProducts() })
  },

  goDetail(event: { currentTarget: { dataset: { id: string } } }) {
    wx.navigateTo({ url: `/pages/product-detail/product-detail?id=${event.currentTarget.dataset.id}` })
  },

  async clearAll() {
    const ok = await confirm('确定清空浏览足迹吗？')
    if (!ok) return
    clearFootprintProducts()
    this.load()
    toast('已清空', 'success')
  }
})
