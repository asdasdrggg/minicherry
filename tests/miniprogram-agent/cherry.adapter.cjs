module.exports = {
  name: 'cherry-shop-miniapp',
  routes: {
    home: '/pages/home/home',
    category: '/pages/category/category',
    cart: '/pages/cart/cart',
    productDetail: '/pages/product-detail/product-detail',
    orders: '/pages/orders/orders',
    aftersales: '/pages/aftersales/aftersales',
    user: '/pages/user/user'
  },
  selectors: {
    productCard: 'product-card'
  },
  waits: {
    launch: 1200,
    compose: 800
  },
  extractAssistantReply() {
    return ''
  }
}
