import type { Address, CartLine, CreateOrderItemInput, OrderAddress, OrderQuote, QuoteCouponView } from '../../shared/src/index'
import { api } from '../../services/api'
import { createPaymentProvider } from '../../services/payment'
import { ensureOpenid } from '../../utils/auth'
import { money } from '../../utils/format'
import { toast } from '../../utils/ui'

const SELECTED_ADDRESS_KEY = 'cherry-shop-selected-address-id'

/**
 * 生成下单幂等键：同一次进入确认订单页对应同一个 clientRequestId。
 * 重复点击、弱网重试、支付调起失败后继续支付，都复用同一个键，
 * 保证服务端 (mock-server / cloud createOrder) 只创建一笔订单、只预扣一次库存。
 * 格式需满足 shared 校验 /^[\w:.-]{8,96}$/。
 */
function generateClientRequestId(): string {
  const time = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 10)
  return `checkout_${time}_${rand}`
}

type ConfirmItemView = CreateOrderItemInput & {
  productName: string
  specText: string
  image: string
  batchText: string
  priceText: string
  amountText: string
}

function addressText(address?: OrderAddress | null): string {
  if (!address) return '请选择收货地址'
  return `${address.province}${address.city}${address.district}${address.detail}`
}

function lineToInput(line: CartLine): CreateOrderItemInput {
  return {
    productId: line.productId,
    specId: line.specId,
    quantity: line.quantity,
    cartItemId: line.id
  }
}

Page({
  data: {
    items: [] as ConfirmItemView[],
    orderItems: [] as CreateOrderItemInput[],
    address: null as Address | null,
    addressText: '请选择收货地址',
    addressError: '',
    buyerMessage: '',
    quote: null as OrderQuote | null,
    productAmountText: '',
    freightAmountText: '',
    discountAmountText: '',
    payAmountText: '',
    promotionsText: '',
    totalQuantity: 0,
    countdownText: '请在 30 分钟内完成支付，超时将自动释放库存。',
    agreed: false,
    submitting: false,
    clientRequestId: '',
    selectedCouponId: '',
    couponText: '不使用优惠券',
    availableCoupons: [] as QuoteCouponView[],
    usableCouponCount: 0
  },

  async onLoad(query: { productId?: string; specId?: string; quantity?: string; cartItemId?: string; cartItemIds?: string }) {
    // 本次 checkout 的幂等键，进入页面时一次性生成，整页生命周期内保持稳定。
    this.setData({ clientRequestId: generateClientRequestId() })
    try {
      if (query.cartItemIds || query.cartItemId) {
        await this.loadFromCart(query.cartItemIds || query.cartItemId || '')
      } else if (query.productId && query.specId) {
        await this.loadDirect(query.productId, query.specId, Number(query.quantity || 1))
      } else {
        toast('缺少下单参数')
        return
      }
      await this.loadAddress()
      await this.refreshQuote()
    } catch (error) {
      toast(error instanceof Error ? error.message : '订单确认失败')
    }
  },

  async onShow() {
    if ((this.data.orderItems as CreateOrderItemInput[]).length > 0) {
      await this.loadAddress()
      await this.refreshQuote()
    }
  },

  async loadDirect(productId: string, specId: string, quantity: number) {
    const product = await api.getProductDetail(productId)
    const spec = product.specs.find((item) => item.specId === specId)
    if (!spec) throw new Error('规格不存在')
    const orderItems = [{ productId, specId, quantity }]
    this.setData({
      orderItems,
      items: [
        {
          ...orderItems[0],
          productName: product.name,
          specText: `${spec.name} · ${spec.weightText}`,
          image: product.mainImage,
          batchText: `${spec.batchName || product.batchName || ''} ${spec.expectedShipDate || ''}`,
          priceText: money(spec.price),
          amountText: money(spec.price * quantity)
        }
      ],
      totalQuantity: quantity
    })
  },

  async loadFromCart(rawIds: string) {
    const ids = rawIds.split(',').map((id) => id.trim()).filter(Boolean)
    const summary = await api.listCart(await ensureOpenid())
    const selected = summary.items.filter((item) => {
      if (ids.length > 0) return ids.includes(item.id)
      return item.checked
    })
    const unavailable = selected.find((line) => !line.available || !line.product || !line.spec)
    if (unavailable) {
      throw new Error(unavailable.reason || '购物车商品不可结算')
    }
    if (selected.length === 0) throw new Error('请选择可结算商品')
    this.setData({
      orderItems: selected.map(lineToInput),
      items: selected.map((line) => ({
        ...lineToInput(line),
        productName: line.product?.name || '商品',
        specText: `${line.spec?.name || '规格'} · ${line.spec?.weightText || ''}`,
        image: line.product?.mainImage || '',
        batchText: `${line.spec?.batchName || line.product?.batchName || ''} ${line.spec?.expectedShipDate || ''}`,
        priceText: money(line.price),
        amountText: money(line.amount)
      })),
      totalQuantity: selected.reduce((sum, line) => sum + line.quantity, 0)
    })
  },

  async refreshQuote() {
    const orderItems = this.data.orderItems as CreateOrderItemInput[]
    if (orderItems.length === 0) return
    try {
      const quote = await api.quoteOrder({
        items: orderItems,
        address: (this.data.address as Address | null) || undefined,
        openid: await ensureOpenid(),
        couponId: (this.data.selectedCouponId as string) || undefined
      })
      const available = quote.availableCoupons || []
      const usable = available.filter((item) => item.usable)
      // 若已选券在当前金额下不再可用（如改地址导致运费变化），服务端会返回 quote.couponId 为 undefined。
      const appliedId = quote.couponId || ''
      this.setData({
        quote,
        addressError: '',
        productAmountText: money(quote.productAmount),
        freightAmountText: money(quote.freightAmount),
        discountAmountText: money(quote.discountAmount),
        payAmountText: money(quote.payAmount),
        promotionsText: quote.promotions.length > 0 ? quote.promotions.join('，') : '满 298 包邮',
        availableCoupons: available,
        usableCouponCount: usable.length,
        selectedCouponId: appliedId,
        couponText: quote.appliedCouponName || '不使用优惠券'
      })
    } catch (error) {
      this.setData({ addressError: error instanceof Error ? error.message : '试算失败' })
      throw error
    }
  },

  openCouponPicker() {
    const available = this.data.availableCoupons as QuoteCouponView[]
    if (available.length === 0) {
      toast('暂无可用优惠券，可在“我的-优惠券”领取')
      return
    }
    const itemList = ['不使用优惠券', ...available.map((item) => `${item.usable ? '' : '【不可用】'}${item.name}`)]
    const ids = ['', ...available.map((item) => item.couponId)]
    wx.showActionSheet({
      itemList,
      success: (res) => {
        const couponId = ids[res.tapIndex] ?? ''
        if (couponId) {
          const picked = available.find((item) => item.couponId === couponId)
          if (picked && !picked.usable) {
            toast(picked.invalidReason || '该优惠券当前不可用')
            return
          }
        }
        this.setData({ selectedCouponId: couponId })
        void this.refreshQuote()
      }
    })
  },

  async loadAddress() {
    const openid = await ensureOpenid()
    const selectedId = wx.getStorageSync<string>(SELECTED_ADDRESS_KEY)
    const addresses = await api.listAddresses(openid)
    const address =
      (selectedId && addresses.find((item) => item.id === selectedId)) ||
      addresses.find((item) => item.isDefault) ||
      addresses[0] ||
      null
    if (selectedId) wx.removeStorageSync(SELECTED_ADDRESS_KEY)
    this.setData({ address, addressText: addressText(address) })
  },

  chooseAddress() {
    wx.navigateTo({ url: '/pages/address-list/address-list?select=1' })
  },

  onMessageInput(event: { detail: { value: string } }) {
    this.setData({ buyerMessage: event.detail.value })
  },

  toggleAgree(event: { detail: { value: string[] } }) {
    this.setData({ agreed: event.detail.value.includes('agree') })
  },

  openPolicy(event: { currentTarget: { dataset: { type?: string } } }) {
    const type = event.currentTarget.dataset.type || 'userAgreement'
    wx.navigateTo({ url: `/pages/policy/policy?type=${type}` })
  },

  async submitOrder() {
    if (this.data.submitting) return
    const address = this.data.address as Address | null
    const orderItems = this.data.orderItems as CreateOrderItemInput[]
    if (!address) {
      toast('请选择收货地址')
      return
    }
    if (this.data.addressError) {
      toast(this.data.addressError as string)
      return
    }
    if (!this.data.agreed) {
      toast('请先勾选并同意用户服务协议、隐私保护指引和售后规则')
      return
    }
    try {
      this.setData({ submitting: true })
      const openid = await ensureOpenid()
      const clientRequestId = this.data.clientRequestId as string
      const couponId = (this.data.selectedCouponId as string) || undefined
      const order = await api.createOrder({
        openid,
        items: orderItems,
        address,
        buyerMessage: this.data.buyerMessage as string,
        couponId,
        // 幂等键：弱网重试 / 重复点击 / 支付调起失败后继续支付都复用同一键，
        // 服务端只会返回同一笔订单，不会重复扣库存。
        clientRequestId
      })
      const payment = await api.createPayment(order.id, openid)
      const paymentResult = await createPaymentProvider().requestPayment(payment)
      const nextOrder = await api.applyPaymentResult(order.id, openid, paymentResult)
      wx.redirectTo({
        url: `/pages/pay-result/pay-result?status=${paymentResult.status}&orderId=${nextOrder.id}`
      })
    } catch (error) {
      toast(error instanceof Error ? error.message : '提交订单失败')
    } finally {
      this.setData({ submitting: false })
    }
  }
})
