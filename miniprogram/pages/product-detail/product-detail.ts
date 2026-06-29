import type { Product, ProductSpec } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { money } from '../../utils/format'
import {
  isFavoriteProduct,
  recordProductFootprint,
  toggleFavoriteProduct
} from '../../utils/productHistory'
import { toast } from '../../utils/ui'

function specMaxQuantity(spec: ProductSpec): number {
  return Math.max(0, Math.min(spec.stock, spec.limitPerOrder || spec.stock))
}

function productStatusText(product: Product): string {
  if (product.status === 'off_sale') return '商品已下架'
  if (product.status === 'sold_out') return '商品已售罄'
  return ''
}

Page({
  data: {
    product: null as Product | null,
    selectedSpecId: '',
    selectedSpec: null as ProductSpec | null,
    quantity: 1,
    priceText: '',
    originalPriceText: '',
    stockText: '',
    limitText: '',
    galleryImages: [] as string[],
    buyText: '立即购买',
    addCartText: '加入购物车',
    favoriteText: '收藏',
    isFavorite: false,
    canBuy: false,
    loading: true,
    statusText: ''
  },

  onShareAppMessage() {
    const product = this.data.product as Product | null
    return {
      title: product ? `${product.name}｜汉源水果特产专卖` : '汉源水果特产专卖',
      path: product ? `/pages/product-detail/product-detail?id=${product.id}` : '/pages/home/home',
      imageUrl: product?.mainImage
    }
  },

  async onLoad(query: { id?: string; productId?: string }) {
    const productId = query.id || query.productId
    if (!productId) {
      toast('缺少商品 ID')
      return
    }
    try {
      const product = await api.getProductDetail(productId)
      const selectedSpec =
        product.specs.find((item) => product.status === 'on_sale' && specMaxQuantity(item) > 0) || product.specs[0]
      const maxQuantity = specMaxQuantity(selectedSpec)
      const canBuy = product.status === 'on_sale' && maxQuantity > 0
      recordProductFootprint(product)
      this.setData({
        product,
        selectedSpecId: canBuy ? selectedSpec.specId : '',
        selectedSpec,
        quantity: canBuy ? 1 : 0,
        galleryImages: product.gallery?.length ? product.gallery : product.images?.length ? product.images : [product.mainImage],
        priceText: selectedSpec ? money(selectedSpec.price) : '',
        originalPriceText: selectedSpec.originalPrice ? money(selectedSpec.originalPrice) : '',
        stockText: `库存 ${selectedSpec.stock} 件`,
        limitText: selectedSpec.limitPerOrder ? `每单限购 ${selectedSpec.limitPerOrder} 件` : '不限购',
        favoriteText: isFavoriteProduct(product.id) ? '已收藏' : '收藏',
        isFavorite: isFavoriteProduct(product.id),
        buyText: canBuy ? '立即购买' : productStatusText(product) || '当前规格已售罄',
        canBuy,
        statusText: productStatusText(product),
        loading: false
      })
    } catch (error) {
      this.setData({ loading: false })
      toast(error instanceof Error ? error.message : '商品加载失败')
    }
  },

  selectSpec(event: { currentTarget: { dataset: { id: string } } }) {
    const product = this.data.product as Product | null
    if (!product) return
    const selectedSpec = product?.specs.find((item) => item.specId === event.currentTarget.dataset.id)
    if (!selectedSpec) return
    this.setData({
      selectedSpecId: selectedSpec.specId,
      selectedSpec,
      quantity: specMaxQuantity(selectedSpec) > 0 ? 1 : 0,
      priceText: money(selectedSpec.price),
      originalPriceText: selectedSpec.originalPrice ? money(selectedSpec.originalPrice) : '',
      stockText: `库存 ${selectedSpec.stock} 件`,
      limitText: selectedSpec.limitPerOrder ? `每单限购 ${selectedSpec.limitPerOrder} 件` : '不限购',
      buyText:
        product.status === 'on_sale' && specMaxQuantity(selectedSpec) > 0
          ? '立即购买'
          : productStatusText(product) || '当前规格已售罄',
      canBuy: product.status === 'on_sale' && specMaxQuantity(selectedSpec) > 0,
      statusText: productStatusText(product)
    })
  },

  addQuantity() {
    const spec = this.data.selectedSpec as ProductSpec | null
    const quantity = this.data.quantity as number
    if (!spec) return
    const maxQuantity = specMaxQuantity(spec)
    if (quantity >= maxQuantity) {
      toast(spec.limitPerOrder && maxQuantity === spec.limitPerOrder ? `每单最多 ${spec.limitPerOrder} 件` : '库存不足')
      return
    }
    this.setData({ quantity: quantity + 1 })
  },

  minusQuantity() {
    const quantity = this.data.quantity as number
    if (quantity > 1) this.setData({ quantity: quantity - 1 })
  },

  buyNow() {
    const product = this.data.product as Product | null
    const selectedSpecId = this.data.selectedSpecId as string
    const quantity = this.data.quantity as number
    if (!product || !selectedSpecId) {
      toast('请选择规格')
      return
    }
    const spec = this.data.selectedSpec as ProductSpec | null
    if (product.status !== 'on_sale') {
      toast(productStatusText(product))
      return
    }
    if (!spec || specMaxQuantity(spec) <= 0) {
      toast('当前规格库存不足')
      return
    }
    wx.navigateTo({
      url: `/pages/order-confirm/order-confirm?productId=${product.id}&specId=${selectedSpecId}&quantity=${quantity}`
    })
  },

  async addToCart() {
    const product = this.data.product as Product | null
    const selectedSpecId = this.data.selectedSpecId as string
    const quantity = this.data.quantity as number
    if (!product || !selectedSpecId) {
      toast('请选择规格')
      return
    }
    const spec = this.data.selectedSpec as ProductSpec | null
    if (product.status !== 'on_sale' || !spec || specMaxQuantity(spec) <= 0) {
      toast(productStatusText(product) || '当前规格库存不足')
      return
    }
    try {
      await api.addCart({
        openid: await ensureOpenid(),
        productId: product.id,
        specId: selectedSpecId,
        quantity
      })
      toast('已加入购物车', 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : '加购失败')
    }
  },

  goCart() {
    wx.switchTab({ url: '/pages/cart/cart' })
  },

  toggleFavorite() {
    const product = this.data.product as Product | null
    if (!product) return
    const isFavorite = toggleFavoriteProduct(product)
    this.setData({
      isFavorite,
      favoriteText: isFavorite ? '已收藏' : '收藏'
    })
    toast(isFavorite ? '已加入收藏' : '已取消收藏', 'success')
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
  }
})
