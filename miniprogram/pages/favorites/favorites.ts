import {
  clearFavoriteProducts,
  getFavoriteProducts,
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
    this.setData({ items: getFavoriteProducts() })
  },

  goDetail(event: { currentTarget: { dataset: { id: string } } }) {
    wx.navigateTo({ url: `/pages/product-detail/product-detail?id=${event.currentTarget.dataset.id}` })
  },

  async clearAll() {
    const ok = await confirm('确定清空全部收藏吗？')
    if (!ok) return
    clearFavoriteProducts()
    this.load()
    toast('已清空', 'success')
  }
})
