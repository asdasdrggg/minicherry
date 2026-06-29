import { ERROR_CODE } from '../constants/errorCode'
import {
  assertCanPay,
  assertCanShip,
  assertOrderTransition
} from '../business/orderStateMachine'
import { calculateOrderQuote } from '../business/price'
import { deductStock, releaseStock } from '../business/stock'
import { mockAdmin, mockAdminSession } from '../mock/users'
import type {
  AdminLoginInput,
  AdminOrderFilter,
  AddCartInput,
  Address,
  ApplyAftersaleInput,
  AuditLog,
  CartLine,
  CartSummary,
  Category,
  Coupon,
  CreateOrderItemInput,
  CreateOrderInput,
  CreatePaymentResult,
  HomeData,
  MyCouponView,
  OrderQuote,
  OrderQuoteItem,
  PaymentResult,
  ProductListFilter,
  ProductListResult,
  QuoteCouponView,
  QuoteOrderInput,
  SaveAddressInput,
  SaveCategoryInput,
  SaveProductInput,
  ShopSettings,
  ShopState,
  UpdateCartInput,
  UploadMockFileInput,
  UploadMockFileResult,
  UpdateAftersaleInput,
  UserCoupon
} from '../types/api'
import type {
  Aftersale,
  AftersaleImage,
  AftersaleResolution,
  AftersaleStatus,
  OperationLog
} from '../types/aftersale'
import type { Order, OrderItem, OrderStatus } from '../types/order'
import type { Product, ProductSpec } from '../types/product'
import { BusinessError } from '../utils/errors'
import { createAftersaleNo, createId, createOrderNo } from '../utils/id'
import { nowIso } from '../utils/date'
import { assertCentAmount } from '../utils/money'
import { validateUploadMockFileInput } from '../utils/upload'
import { assertOrderAddress, assertPositiveInteger } from '../utils/validator'
import { MockPaymentProvider, type PaymentProvider } from '../payment/paymentProvider'
import { createSeedState } from '../mock/state'
import { cloneState, type StorageAdapter } from './storage'

export interface CherryShopServiceOptions {
  paymentProvider?: PaymentProvider
}

export class CherryShopService {
  private state: ShopState | null = null
  private readonly paymentProvider: PaymentProvider

  constructor(
    private readonly storage: StorageAdapter,
    options: CherryShopServiceOptions = {}
  ) {
    this.paymentProvider = options.paymentProvider ?? new MockPaymentProvider()
  }

  async reset(seed: ShopState = createSeedState()): Promise<void> {
    this.state = cloneState(seed)
    await this.storage.save(this.state)
  }

  async getState(): Promise<ShopState> {
    const state = await this.ensureState()
    return cloneState(state)
  }

  async getHomeData(): Promise<HomeData> {
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    return {
      brandName: '汉源水果特产专卖',
      brandSubtitle: '汉源果园 · 现摘直发',
      heroTitle: '当季车厘子，按批次新鲜发出',
      heroSubtitle: '成熟后分批采摘，坏果可赔，售后无忧。',
      announcement: state.settings.announcement,
      guarantees: ['产地直供', '现摘发货', '坏果赔付', '售后无忧'],
      categories: state.categories
        .filter((category) => category.status === 'enabled')
        .sort((left, right) => right.sort - left.sort)
        .map((category) => cloneState(category)),
      banners: state.banners
        .filter((banner) => banner.status === 'enabled')
        .sort((left, right) => right.sort - left.sort)
        .map((banner) => cloneState(banner)),
      coupons: state.coupons
        .filter((coupon) => coupon.status === 'enabled')
        .map((coupon) => ({
          ...cloneState(coupon),
          claimedCount: state.userCoupons.filter((item) => item.couponId === coupon.id).length
        })),
      products: state.products
        .filter((product) => !product.isDeleted && product.status === 'on_sale')
        .sort((left, right) => right.sort - left.sort)
    }
  }

  async listProducts(filter: ProductListFilter = {}): Promise<ProductListResult> {
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    const keyword = filter.keyword?.trim().toLowerCase()
    const categoryValue = filter.categoryId || filter.category
    const category = categoryValue && categoryValue !== 'all' ? categoryValue : ''
    const status = filter.status || 'on_sale'
    const products = state.products
      .filter((product) => !product.isDeleted)
      .filter((product) => status === 'all' || product.status === status)
      .filter((product) => {
        if (!category || category === 'cherry') return true
        return product.category === category || product.tags?.some((tag) => tag.includes(this.categoryName(state, category)))
      })
      .filter((product) => {
        if (!keyword) return true
        const specText = product.specs
          .map((spec) => `${spec.name} ${spec.weightText} ${spec.gradeText || ''}`)
          .join(' ')
          .toLowerCase()
        return [product.name, product.subtitle, product.categoryName || '', product.origin, specText]
          .join(' ')
          .toLowerCase()
          .includes(keyword)
      })
      .filter((product) => {
        const minSpecPrice = this.minProductPrice(product)
        if (Number.isFinite(filter.minPrice) && filter.minPrice !== undefined && minSpecPrice < filter.minPrice) {
          return false
        }
        if (Number.isFinite(filter.maxPrice) && filter.maxPrice !== undefined && minSpecPrice > filter.maxPrice) {
          return false
        }
        const stockStatus = filter.stockStatus || 'all'
        const stock = this.productStock(product)
        if (stockStatus === 'in_stock' && stock <= 0) return false
        if (stockStatus === 'low_stock' && (stock <= 0 || stock > 12)) return false
        if (stockStatus === 'sold_out' && stock > 0) return false
        const sceneTags = filter.sceneTags?.filter(Boolean) || []
        if (sceneTags.length === 0) return true
        const haystack = [
          product.category,
          product.categoryName,
          product.sceneTag,
          ...(product.tags || []),
          ...(product.badges || [])
        ].join(' ')
        return sceneTags.some((tag) => haystack.includes(tag))
      })

    const sort = filter.sort || ''
    const sortBy = sort === 'price_asc' || sort === 'price_desc' ? 'price' : filter.sortBy || sort || 'recommend'
    const direction =
      sort === 'price_asc'
        ? 'asc'
        : sort === 'price_desc'
          ? 'desc'
          : filter.sortDirection || (sortBy === 'price' ? 'asc' : 'desc')
    const factor = direction === 'asc' ? 1 : -1
    products.sort((left, right) => {
      const leftValue = this.productSortValue(left, sortBy)
      const rightValue = this.productSortValue(right, sortBy)
      if (leftValue === rightValue) return right.sort - left.sort
      return (leftValue - rightValue) * factor
    })
    const page = this.normalizePage(filter.page)
    const pageSize = this.normalizePageSize(filter.pageSize)
    const start = (page - 1) * pageSize
    const items = products.slice(start, start + pageSize).map((product) => cloneState(product))
    return {
      items,
      total: products.length,
      page,
      pageSize,
      hasMore: start + items.length < products.length
    }
  }

  async getCategories(): Promise<Category[]> {
    const state = await this.ensureState()
    return state.categories
      .filter((category) => category.status === 'enabled')
      .sort((left, right) => right.sort - left.sort)
      .map((category) => cloneState(category))
  }

  async getProductDetail(productId: string): Promise<Product> {
    const state = await this.ensureState()
    return cloneState(this.findProduct(state, productId))
  }

  async quoteOrder(input: QuoteOrderInput): Promise<OrderQuote> {
    const state = await this.ensureState()
    return this.calculateOrderQuoteForItems(
      state,
      this.normalizeOrderItems(input),
      input.address,
      input.couponId,
      input.openid
    )
  }

  async createOrder(input: CreateOrderInput): Promise<Order> {
    const state = await this.ensureState()
    const clientRequestId = this.normalizeClientRequestId(input.clientRequestId)
    const existingOrder = clientRequestId
      ? state.orders.find((order) => order.openid === input.openid && order.clientRequestId === clientRequestId)
      : undefined
    if (existingOrder) return cloneState(existingOrder)

    assertOrderAddress(input.address)
    this.assertDeliverableAddress(state, input.address)
    const normalizedItems = this.normalizeOrderItems(input)
    // 试算（含优惠券校验）：下单时的优惠必须严格可用，否则报错，防止前端选了不可用券。
    const quote = this.calculateOrderQuoteForItems(
      state,
      normalizedItems,
      input.address,
      input.couponId,
      input.openid
    )
    if (input.couponId && quote.couponId !== input.couponId) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, quote.appliedCouponName || '所选优惠券不可用')
    }
    const orderItems = this.buildOrderItems(state, normalizedItems, quote)
    const primaryItem = orderItems[0]
    const timestamp = nowIso()
    const expiresAt = new Date(new Date(timestamp).getTime() + 30 * 60 * 1000).toISOString()
    const order: Order = {
      id: createId('order'),
      orderNo: createOrderNo(),
      openid: input.openid,
      clientRequestId,
      productId: primaryItem.productId,
      productSnapshot: primaryItem.productSnapshot,
      specId: primaryItem.specId,
      specSnapshot: primaryItem.specSnapshot,
      quantity: orderItems.reduce((sum, item) => sum + item.quantity, 0),
      address: input.address,
      buyerMessage: input.buyerMessage,
      items: orderItems,
      productAmount: quote.productAmount,
      freightAmount: quote.freightAmount,
      discountAmount: quote.discountAmount,
      couponId: quote.couponId,
      couponSnapshot: quote.couponId
        ? this.couponSnapshot(state, quote.couponId)
        : undefined,
      totalAmount: quote.totalAmount,
      payAmount: quote.payAmount,
      status: 'pending_payment',
      payStatus: 'unpaid',
      logs: [this.createLog('buyer', 'create_order', '创建待支付订单并预扣库存', timestamp)],
      expiresAt,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    orderItems.forEach((item) => {
      const productIndex = state.products.findIndex((product) => product.id === item.productId)
      if (productIndex >= 0) {
        state.products[productIndex] = deductStock(state.products[productIndex], item.specId, item.quantity)
      }
    })
    state.orders.unshift(order)
    if (order.couponId) {
      this.markUserCouponUsed(state, input.openid, order.couponId, order.id, timestamp)
    }
    orderItems.forEach((item) => {
      state.stockLocks.push({
        id: createId('stock_lock'),
        orderId: order.id,
        productId: item.productId,
        specId: item.specId,
        quantity: item.quantity,
        status: 'locked',
        reason: 'create_order',
        createdAt: timestamp,
        updatedAt: timestamp
      })
    })
    this.appendAuditLog(state, 'buyer', 'create_order', 'order', order.id, '创建待支付订单')
    await this.removeMatchingCartItems(state, input.openid, orderItems)
    await this.persist(state)
    return cloneState(order)
  }

  private async createSingleOrderLegacy(
    input: CreateOrderInput & { productId: string; specId: string; quantity: number }
  ): Promise<Order> {
    assertPositiveInteger(input.quantity, 'quantity')
    assertOrderAddress(input.address)
    const state = await this.ensureState()
    const clientRequestId = this.normalizeClientRequestId(input.clientRequestId)
    const existingOrder = clientRequestId
      ? state.orders.find((order) => order.openid === input.openid && order.clientRequestId === clientRequestId)
      : undefined
    if (existingOrder) return cloneState(existingOrder)

    const productIndex = state.products.findIndex((product) => product.id === input.productId)
    if (productIndex < 0) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '商品不存在')
    }
    const product = state.products[productIndex]
    this.assertProductAvailable(product)
    const spec = product.specs.find((item) => item.specId === input.specId)
    if (!spec) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '规格不存在')
    }
    const quote = calculateOrderQuote(product, input)
    const nextProduct = deductStock(product, input.specId, input.quantity)
    const timestamp = nowIso()
    const expiresAt = new Date(new Date(timestamp).getTime() + 30 * 60 * 1000).toISOString()
    const order: Order = {
      id: createId('order'),
      orderNo: createOrderNo(),
      openid: input.openid,
      clientRequestId,
      productId: product.id,
      productSnapshot: {
        name: product.name,
        mainImage: product.mainImage,
        origin: product.origin
      },
      specId: spec.specId,
      specSnapshot: {
        name: spec.name,
        weightText: spec.weightText,
        gradeText: spec.gradeText,
        price: spec.price,
        freight: spec.freight,
        batchName: spec.batchName,
        expectedShipDate: spec.expectedShipDate
      },
      quantity: input.quantity,
      address: input.address,
      buyerMessage: input.buyerMessage,
      items: [
        {
          productId: product.id,
          productSnapshot: {
            name: product.name,
            mainImage: product.mainImage,
            origin: product.origin
          },
          specId: spec.specId,
          specSnapshot: {
            name: spec.name,
            weightText: spec.weightText,
            gradeText: spec.gradeText,
            price: spec.price,
            freight: spec.freight,
            batchName: spec.batchName,
            expectedShipDate: spec.expectedShipDate
          },
          quantity: input.quantity,
          productAmount: quote.productAmount,
          freightAmount: quote.freightAmount
        }
      ],
      productAmount: quote.productAmount,
      freightAmount: quote.freightAmount,
      discountAmount: quote.discountAmount,
      totalAmount: quote.totalAmount,
      payAmount: quote.payAmount,
      status: 'pending_payment',
      payStatus: 'unpaid',
      logs: [this.createLog('buyer', 'create_order', '创建待支付订单并预扣库存', timestamp)],
      expiresAt,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    state.products[productIndex] = nextProduct
    state.orders.unshift(order)
    state.stockLocks.push({
      id: createId('stock_lock'),
      orderId: order.id,
      productId: product.id,
      specId: spec.specId,
      quantity: input.quantity,
      status: 'locked',
      reason: 'create_order',
      createdAt: timestamp,
      updatedAt: timestamp
    })
    this.appendAuditLog(state, 'buyer', 'create_order', 'order', order.id, '创建待支付订单')
    await this.removeMatchingCartItem(state, input.openid, input.productId, input.specId)
    await this.persist(state)
    return cloneState(order)
  }

  async createPayment(orderId: string, openid: string): Promise<CreatePaymentResult> {
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    const order = this.findOrderForUser(state, orderId, openid)
    assertCanPay(order)
    return this.paymentProvider.createPayment(order)
  }

  async applyPaymentResult(
    orderId: string,
    openid: string,
    result: PaymentResult
  ): Promise<Order> {
    const state = await this.ensureState()
    const order = this.findOrderForUser(state, orderId, openid)
    if (result.status !== 'success') {
      this.appendPaymentEvent(state, order, result)
      await this.persist(state)
      return cloneState(order)
    }
    if (order.payStatus === 'paid') {
      this.assertIdempotentPaymentCallback(order, result)
      this.appendPaymentEvent(state, order, result)
      await this.persist(state)
      return cloneState(order)
    }
    if (order.status === 'cancelled') {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '已取消订单不能确认支付')
    }
    if (result.paidAmount !== undefined && result.paidAmount !== order.payAmount) {
      throw new BusinessError(ERROR_CODE.PAYMENT_FAILED, '支付回调金额与订单金额不一致')
    }
    if (result.transactionId) {
      const conflict = state.paymentEvents.find(
        (event) =>
          event.status === 'success' &&
          event.transactionId === result.transactionId &&
          event.orderId !== order.id
      )
      if (conflict) {
        throw new BusinessError(ERROR_CODE.PAYMENT_FAILED, '支付交易号已被其他订单使用')
      }
    }
    assertCanPay(order)
    assertOrderTransition(order.status, 'pending_delivery')
    const paidAt = nowIso()
    order.status = 'pending_delivery'
    order.payStatus = 'paid'
    order.paidAt = paidAt
    order.updatedAt = paidAt
    order.paymentInfo = {
      transactionId: result.transactionId ?? createId('mock_tx'),
      paidAmount: result.paidAmount ?? order.payAmount,
      rawCallback: result.rawCallback
    }
    this.consumeStockLocks(state, order.id, paidAt)
    this.appendPaymentEvent(state, order, result)
    this.appendOrderLog(order, 'payment_callback', '支付成功，订单进入待发货', 'mock-payment', paidAt)
    this.appendAuditLog(state, 'mock-payment', 'payment_callback', 'order', order.id, '支付成功')
    await this.persist(state)
    return cloneState(order)
  }

  async cancelOrder(orderId: string, openid: string, reason = '用户取消订单'): Promise<Order> {
    const state = await this.ensureState()
    const order = this.findOrderForUser(state, orderId, openid)
    if (order.status !== 'pending_payment') {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '只有待支付订单可以取消')
    }
    assertOrderTransition(order.status, 'cancelled')
    this.orderItems(order).forEach((item) => {
      const productIndex = state.products.findIndex((product) => product.id === item.productId)
      if (productIndex >= 0) {
        state.products[productIndex] = releaseStock(
          state.products[productIndex],
          item.specId,
          item.quantity
        )
      }
    })
    const timestamp = nowIso()
    order.status = 'cancelled'
    order.cancelReason = reason
    order.cancelledAt = timestamp
    order.updatedAt = timestamp
    this.appendOrderLog(order, 'cancel_order', reason, 'buyer', timestamp)
    this.releaseStockLocks(state, order.id, 'cancel_order', timestamp)
    this.appendAuditLog(state, 'buyer', 'cancel_order', 'order', order.id, reason)
    await this.persist(state)
    return cloneState(order)
  }

  async getMyOrders(openid: string, status: OrderStatus | 'all' = 'all'): Promise<Order[]> {
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    return state.orders
      .filter((order) => order.openid === openid)
      .filter((order) => status === 'all' || order.status === status)
      .map((order) => cloneState(order))
  }

  async getOrderDetail(orderId: string, openid: string): Promise<Order> {
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    return cloneState(this.findOrderForUser(state, orderId, openid))
  }

  async completeOrder(orderId: string, openid: string): Promise<Order> {
    const state = await this.ensureState()
    const order = this.findOrderForUser(state, orderId, openid)
    assertOrderTransition(order.status, 'completed')
    const timestamp = nowIso()
    order.status = 'completed'
    order.completedAt = timestamp
    order.updatedAt = timestamp
    this.appendOrderLog(order, 'complete_order', '用户确认收货', 'buyer', timestamp)
    await this.persist(state)
    return cloneState(order)
  }

  async applyAftersale(input: ApplyAftersaleInput): Promise<Aftersale> {
    if (!input.description.trim()) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '请填写售后问题描述')
    }
    const state = await this.ensureState()
    const order = this.findOrderForUser(state, input.orderId, input.openid)
    const activeAftersale = state.aftersales.find(
      (item) =>
        item.orderId === order.id &&
        item.openid === input.openid &&
        ['pending', 'refunding', 'reshipping'].includes(item.status)
    )
    if (activeAftersale) {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '该订单已有进行中的售后申请')
    }
    if (!['pending_delivery', 'pending_receipt', 'completed'].includes(order.status)) {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '当前订单不能申请售后')
    }
    if (order.status === 'pending_delivery' && input.reason !== 'refund_before_ship') {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '未发货订单只能申请未发货退款')
    }
    if (order.status !== 'pending_delivery' && input.reason === 'refund_before_ship') {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '未发货退款只适用于待发货订单')
    }
    assertOrderTransition(order.status, 'aftersale')
    const timestamp = nowIso()
    const previousOrderStatus = order.status
    order.status = 'aftersale'
    order.updatedAt = timestamp
    this.appendOrderLog(order, 'apply_aftersale', `用户申请售后：${input.reason}`, 'buyer', timestamp)
    const aftersale: Aftersale = {
      id: createId('as'),
      aftersaleNo: createAftersaleNo(),
      orderId: order.id,
      orderNo: order.orderNo,
      openid: input.openid,
      previousOrderStatus,
      reason: input.reason,
      description: input.description,
      images: input.images.map((image, index) => this.normalizeAftersaleImage(image, index)),
      status: 'pending',
      resolution: 'none',
      logs: [this.createLog('buyer', 'apply_aftersale', input.description, timestamp)],
      createdAt: timestamp,
      updatedAt: timestamp
    }
    state.aftersales.unshift(aftersale)
    this.appendAuditLog(state, 'buyer', 'apply_aftersale', 'aftersale', aftersale.id, input.description)
    await this.persist(state)
    return cloneState(aftersale)
  }

  async listCart(openid: string): Promise<CartSummary> {
    const state = await this.ensureState()
    const lines = state.cartItems
      .filter((item) => item.openid === openid)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .map((item) => this.toCartLine(state, item))
    const checkedLines = lines.filter((line) => line.checked && line.available)
    const checkedAmount = checkedLines.reduce((sum, line) => sum + line.amount, 0)
    const discountAmount = checkedAmount >= 50000 ? 2000 : 0
    return {
      items: lines.map((line) => cloneState(line)),
      checkedAmount,
      checkedCount: checkedLines.reduce((sum, line) => sum + line.quantity, 0),
      discountAmount,
      payAmount: Math.max(0, checkedAmount - discountAmount)
    }
  }

  async addCart(input: AddCartInput): Promise<CartSummary> {
    assertPositiveInteger(input.quantity, 'quantity')
    const state = await this.ensureState()
    const product = this.findProduct(state, input.productId)
    this.assertProductAvailable(product)
    const spec = this.findSpec(product, input.specId)
    const existing = state.cartItems.find(
      (item) =>
        item.openid === input.openid &&
        item.productId === input.productId &&
        item.specId === input.specId
    )
    const nextQuantity = (existing?.quantity || 0) + input.quantity
    if (spec.limitPerOrder && nextQuantity > spec.limitPerOrder) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, `每单最多购买 ${spec.limitPerOrder} 件`)
    }
    if (nextQuantity > spec.stock) {
      throw new BusinessError(ERROR_CODE.OUT_OF_STOCK, '库存不足')
    }
    const timestamp = nowIso()
    if (existing) {
      existing.quantity = nextQuantity
      existing.checked = true
      existing.updatedAt = timestamp
    } else {
      state.cartItems.unshift({
        id: createId('cart'),
        openid: input.openid,
        productId: input.productId,
        specId: input.specId,
        quantity: input.quantity,
        checked: true,
        createdAt: timestamp,
        updatedAt: timestamp
      })
    }
    this.appendAuditLog(state, input.openid, 'add_cart', 'product', input.productId, spec.name)
    await this.persist(state)
    return this.listCart(input.openid)
  }

  async updateCart(input: UpdateCartInput): Promise<CartSummary> {
    const state = await this.ensureState()
    const item = state.cartItems.find(
      (cartItem) => cartItem.id === input.cartItemId && cartItem.openid === input.openid
    )
    if (!item) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '购物车商品不存在')
    }
    const timestamp = nowIso()
    if (input.quantity !== undefined) {
      assertPositiveInteger(input.quantity, 'quantity')
      const product = this.findProduct(state, item.productId)
      const spec = this.findSpec(product, item.specId)
      if (spec.limitPerOrder && input.quantity > spec.limitPerOrder) {
        throw new BusinessError(ERROR_CODE.INVALID_INPUT, `每单最多购买 ${spec.limitPerOrder} 件`)
      }
      if (input.quantity > spec.stock) {
        throw new BusinessError(ERROR_CODE.OUT_OF_STOCK, '库存不足')
      }
      item.quantity = input.quantity
    }
    if (input.checked !== undefined) {
      item.checked = input.checked
    }
    item.updatedAt = timestamp
    await this.persist(state)
    return this.listCart(input.openid)
  }

  async removeCartItem(openid: string, cartItemId: string): Promise<CartSummary> {
    const state = await this.ensureState()
    state.cartItems = state.cartItems.filter(
      (item) => !(item.openid === openid && item.id === cartItemId)
    )
    await this.persist(state)
    return this.listCart(openid)
  }

  async listAddresses(openid: string): Promise<Address[]> {
    const state = await this.ensureState()
    return state.addresses
      .filter((address) => address.openid === openid)
      .sort((left, right) => Number(right.isDefault) - Number(left.isDefault) || right.updatedAt.localeCompare(left.updatedAt))
      .map((address) => cloneState(address))
  }

  async getDefaultAddress(openid: string): Promise<Address | null> {
    const addresses = await this.listAddresses(openid)
    return addresses[0] ? cloneState(addresses[0]) : null
  }

  async saveAddress(input: SaveAddressInput): Promise<Address> {
    assertOrderAddress(input)
    const state = await this.ensureState()
    const timestamp = nowIso()
    const shouldDefault =
      input.isDefault || state.addresses.every((address) => address.openid !== input.openid)
    if (shouldDefault) {
      state.addresses.forEach((address) => {
        if (address.openid === input.openid) address.isDefault = false
      })
    }
    if (input.id) {
      const address = state.addresses.find(
        (item) => item.id === input.id && item.openid === input.openid
      )
      if (!address) {
        throw new BusinessError(ERROR_CODE.NOT_FOUND, '收货地址不存在')
      }
      Object.assign(address, {
        ...input,
        isDefault: shouldDefault,
        updatedAt: timestamp
      })
      await this.persist(state)
      return cloneState(address)
    }
    const address: Address = {
      ...input,
      id: createId('addr'),
      isDefault: shouldDefault,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    state.addresses.unshift(address)
    await this.persist(state)
    return cloneState(address)
  }

  async deleteAddress(openid: string, addressId: string): Promise<Address[]> {
    const state = await this.ensureState()
    const removing = state.addresses.find((address) => address.id === addressId && address.openid === openid)
    if (!removing) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '收货地址不存在')
    }
    state.addresses = state.addresses.filter((address) => address !== removing)
    if (removing.isDefault) {
      const next = state.addresses.find((address) => address.openid === openid)
      if (next) next.isDefault = true
    }
    await this.persist(state)
    return this.listAddresses(openid)
  }

  async setDefaultAddress(openid: string, addressId: string): Promise<Address[]> {
    const state = await this.ensureState()
    let found = false
    const timestamp = nowIso()
    state.addresses.forEach((address) => {
      if (address.openid !== openid) return
      address.isDefault = address.id === addressId
      if (address.isDefault) {
        address.updatedAt = timestamp
        found = true
      }
    })
    if (!found) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '收货地址不存在')
    }
    await this.persist(state)
    return this.listAddresses(openid)
  }

  async getMyAftersales(openid: string): Promise<Aftersale[]> {
    const state = await this.ensureState()
    return state.aftersales
      .filter((item) => item.openid === openid)
      .map((item) => cloneState(item))
  }

  /** 读取“我的优惠券”：模板 + 当前可用性（未领取、已过期、已使用均标明原因）。 */
  async listMyCoupons(openid: string): Promise<MyCouponView[]> {
    const state = await this.ensureState()
    const now = new Date()
    return state.userCoupons
      .filter((uc) => uc.openid === openid)
      .map((uc) => this.toMyCouponView(state, uc, now))
      .sort((a, b) => {
        // 可用在前，其次按领取时间倒序。
        if (a.usable !== b.usable) return a.usable ? -1 : 1
        return b.claimedAt.localeCompare(a.claimedAt)
      })
  }

  /** 领取优惠券：同一用户对同一券模板只能领取一次（幂等）。 */
  async claimCoupon(openid: string, couponId: string): Promise<MyCouponView> {
    const state = await this.ensureState()
    const coupon = state.coupons.find((item) => item.id === couponId)
    if (!coupon || coupon.status !== 'enabled') {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '优惠券不存在或已下架')
    }
    const already = state.userCoupons.find(
      (uc) => uc.openid === openid && uc.couponId === couponId
    )
    if (already) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '该优惠券已领取')
    }
    const claimedCount = state.userCoupons.filter((uc) => uc.couponId === couponId).length
    if (coupon.totalStock !== undefined && claimedCount >= coupon.totalStock) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '该优惠券已抢完')
    }
    const timestamp = nowIso()
    const userCoupon: UserCoupon = {
      id: createId('uc'),
      couponId,
      openid,
      status: 'unused',
      claimedAt: timestamp
    }
    state.userCoupons.push(userCoupon)
    this.appendAuditLog(state, openid, 'claim_coupon', 'coupon', couponId, coupon.name)
    await this.persist(state)
    return this.toMyCouponView(state, userCoupon, new Date())
  }

  async adminLogin(input: AdminLoginInput) {
    if (input.username === mockAdmin.username && input.password === mockAdmin.password) {
      return cloneState(mockAdminSession)
    }
    throw new BusinessError(ERROR_CODE.UNAUTHORIZED, '管理员账号或密码不正确')
  }

  async adminGetDashboard(token: string) {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    const today = new Date().toISOString().slice(0, 10)
    const last7Days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const key = date.toISOString().slice(0, 10)
      const dayOrders = state.orders.filter((order) => order.createdAt.startsWith(key))
      return {
        date: key,
        orders: dayOrders.length,
        salesAmount: dayOrders
          .filter((order) => order.payStatus === 'paid')
          .reduce((sum, order) => sum + order.payAmount, 0)
      }
    })
    const paidOrders = state.orders.filter((order) => order.payStatus === 'paid')
    const totalSalesAmount = paidOrders.reduce((sum, order) => sum + order.payAmount, 0)
    const refundedAmount = state.refundRecords
      .filter((record) => record.status === 'success')
      .reduce((sum, record) => sum + record.amount, 0)
    // 低库存阈值：当前固定 10 件（见 docs）；如需可配置可扩展 ShopSettings.lowStockThreshold。
    const lowStockThreshold = 10
    return {
      todayOrders: state.orders.filter((order) => order.createdAt.startsWith(today)).length,
      pendingPayment: state.orders.filter((order) => order.status === 'pending_payment').length,
      pendingDelivery: state.orders.filter((order) => order.status === 'pending_delivery').length,
      pendingReceipt: state.orders.filter((order) => order.status === 'pending_receipt').length,
      pendingAftersale: state.aftersales.filter((item) => item.status === 'pending').length,
      completedOrders: state.orders.filter((order) => order.status === 'completed').length,
      onSaleProducts: state.products.filter((product) => product.status === 'on_sale').length,
      lowStockThreshold,
      lowStockProducts: state.products
        .filter((product) => !product.isDeleted)
        .map((product) => ({
          id: product.id,
          name: product.name,
          stock: product.specs.reduce((sum, spec) => sum + spec.stock, 0)
        }))
        .filter((product) => product.stock <= lowStockThreshold),
      totalSalesAmount,
      avgOrderValue: paidOrders.length > 0 ? Math.round(totalSalesAmount / paidOrders.length) : 0,
      refundedAmount,
      chart: last7Days,
      // 仅保留真实可计算的漏斗字段；访问量/商品浏览量无真实埋点，不再伪造。
      conversion: {
        carts: state.cartItems.length,
        paidOrders: paidOrders.length
      }
    }
  }

  async adminListCategories(token: string): Promise<Category[]> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    return state.categories
      .sort((left, right) => right.sort - left.sort)
      .map((category) => cloneState(category))
  }

  async adminSaveCategory(token: string, input: SaveCategoryInput): Promise<Category> {
    this.assertAdminToken(token)
    if (!input.name.trim()) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '分类名称不能为空')
    }
    const state = await this.ensureState()
    if (input.id) {
      const category = state.categories.find((item) => item.id === input.id)
      if (!category) {
        throw new BusinessError(ERROR_CODE.NOT_FOUND, '分类不存在')
      }
      Object.assign(category, input)
      await this.persist(state)
      return cloneState(category)
    }
    const category: Category = {
      id: createId('cat'),
      name: input.name,
      icon: input.icon || input.name.slice(0, 1),
      sort: input.sort,
      status: input.status
    }
    state.categories.unshift(category)
    await this.persist(state)
    return cloneState(category)
  }

  async adminListProducts(token: string): Promise<Product[]> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    return state.products.filter((product) => !product.isDeleted).map((product) => cloneState(product))
  }

  async adminSaveProduct(token: string, input: SaveProductInput): Promise<Product> {
    this.assertAdminToken(token)
    input.specs.forEach((spec) => {
      assertCentAmount(spec.price, 'spec.price')
      assertCentAmount(spec.freight, 'spec.freight')
      if (!Number.isInteger(spec.stock) || spec.stock < 0) {
        throw new BusinessError(ERROR_CODE.INVALID_INPUT, '库存必须是非负整数')
      }
    })
    const state = await this.ensureState()
    const timestamp = nowIso()
    if (input.id) {
      const product = this.findProduct(state, input.id)
      Object.assign(product, {
        ...input,
        id: input.id,
        isDeleted: false,
        createdAt: product.createdAt,
        updatedAt: timestamp
      })
      await this.persist(state)
      return cloneState(product)
    }
    const product: Product = {
      ...input,
      id: createId('prod'),
      isDeleted: false,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    state.products.unshift(product)
    await this.persist(state)
    return cloneState(product)
  }

  async adminUpdateProductStatus(
    token: string,
    productId: string,
    status: Product['status']
  ): Promise<Product> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    const product = this.findProduct(state, productId)
    product.status = status
    product.updatedAt = nowIso()
    await this.persist(state)
    return cloneState(product)
  }

  async adminDeleteProduct(token: string, productId: string): Promise<Product> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    const product = this.findProduct(state, productId)
    product.isDeleted = true
    product.status = 'off_sale'
    product.updatedAt = nowIso()
    await this.persist(state)
    return cloneState(product)
  }

  async adminUpdateInventory(
    token: string,
    productId: string,
    specId: string,
    stock: number
  ): Promise<Product> {
    this.assertAdminToken(token)
    if (!Number.isInteger(stock) || stock < 0) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '库存必须是非负整数')
    }
    const state = await this.ensureState()
    const product = this.findProduct(state, productId)
    if (!product.specs.some((spec) => spec.specId === specId)) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '规格不存在')
    }
    product.specs = product.specs.map((spec) => (spec.specId === specId ? { ...spec, stock } : spec))
    if (product.status === 'sold_out' && product.specs.some((spec) => spec.stock > 0)) {
      product.status = 'on_sale'
    }
    product.updatedAt = nowIso()
    await this.persist(state)
    return cloneState(product)
  }

  async adminListOrders(token: string, filter: AdminOrderFilter = {}): Promise<Order[]> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    return state.orders
      .filter((order) => !filter.status || filter.status === 'all' || order.status === filter.status)
      .filter((order) => !filter.orderNo || order.orderNo.includes(filter.orderNo))
      .filter((order) => !filter.phone || order.address.phone.includes(filter.phone))
      .filter((order) => {
        if (!filter.productKeyword?.trim()) return true
        const keyword = filter.productKeyword.trim().toLowerCase()
        return this.orderItems(order)
          .map((item) => `${item.productSnapshot.name} ${item.specSnapshot.name}`)
          .join(' ')
          .toLowerCase()
          .includes(keyword)
      })
      .filter((order) => !filter.hasAftersale || state.aftersales.some((item) => item.orderId === order.id))
      .map((order) => cloneState(order))
  }

  async adminGetOrder(token: string, orderId: string): Promise<Order> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    await this.expirePendingOrdersInState(state)
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '订单不存在')
    }
    return cloneState(order)
  }

  async adminShipOrder(
    token: string,
    orderId: string,
    delivery: { company: string; trackingNo: string; adminRemark?: string }
  ): Promise<Order> {
    this.assertAdminToken(token)
    if (!delivery.company.trim() || !delivery.trackingNo.trim()) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '请填写快递公司和单号')
    }
    const state = await this.ensureState()
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '订单不存在')
    }
    assertCanShip(order)
    assertOrderTransition(order.status, 'pending_receipt')
    const timestamp = nowIso()
    order.status = 'pending_receipt'
    order.deliveryInfo = {
      company: delivery.company,
      trackingNo: delivery.trackingNo
    }
    order.adminRemark = delivery.adminRemark
    order.deliveredAt = timestamp
    order.updatedAt = timestamp
    this.appendOrderLog(
      order,
      'ship_order',
      delivery.adminRemark || `${delivery.company} ${delivery.trackingNo}`,
      'admin',
      timestamp
    )
    await this.persist(state)
    return cloneState(order)
  }

  async adminCompleteOrder(token: string, orderId: string, adminRemark?: string): Promise<Order> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '订单不存在')
    }
    const timestamp = nowIso()
    if (order.status !== 'completed') {
      assertOrderTransition(order.status, 'completed')
      order.status = 'completed'
      order.completedAt = timestamp
    }
    if (adminRemark !== undefined) {
      order.adminRemark = adminRemark
    }
    order.updatedAt = timestamp
    this.appendOrderLog(order, 'admin_complete_order', adminRemark || '后台标记完成', 'admin', timestamp)
    await this.persist(state)
    return cloneState(order)
  }

  async adminListAftersales(token: string): Promise<Aftersale[]> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    return state.aftersales.map((item) => cloneState(item))
  }

  async adminUpdateAftersale(token: string, input: UpdateAftersaleInput): Promise<Aftersale> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    const aftersale = state.aftersales.find((item) => item.id === input.id)
    if (!aftersale) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '售后单不存在')
    }
    const order = state.orders.find((item) => item.id === aftersale.orderId)
    if (!order) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '订单不存在')
    }
    if (input.refundAmount !== undefined) {
      assertCentAmount(input.refundAmount, 'refundAmount')
      if (input.refundAmount > order.payAmount) {
        throw new BusinessError(ERROR_CODE.INVALID_INPUT, '退款金额不能超过实付金额')
      }
    }
    if (input.status === 'rejected' && !input.rejectReason?.trim()) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '驳回售后必须填写原因')
    }
    if (input.status === 'reshipping') {
      const company = input.reshipInfo?.company?.trim()
      const trackingNo = input.reshipInfo?.trackingNo?.trim()
      if (!company || !trackingNo) {
        throw new BusinessError(ERROR_CODE.INVALID_INPUT, '补发必须填写快递公司和单号')
      }
    }
    this.assertAftersaleTransition(aftersale.status, input.status)
    const timestamp = nowIso()
    const operator = input.operator || 'admin'
    const resolution = this.resolveAftersaleResolution(input, order.payAmount)
    aftersale.status = input.status
    aftersale.resolution = resolution
    aftersale.adminRemark = input.adminRemark
    aftersale.rejectReason = input.rejectReason
    aftersale.refundAmount = input.refundAmount
    aftersale.handledBy = operator
    aftersale.handledAt = timestamp
    if (input.reshipInfo) {
      aftersale.reshipInfo = {
        company: input.reshipInfo.company,
        trackingNo: input.reshipInfo.trackingNo
      }
    }
    if (
      (input.status === 'refunding' || input.status === 'refunded') &&
      input.refundAmount &&
      input.refundAmount > 0
    ) {
      const refund = this.ensureRefundRecord(state, aftersale, order, input.refundAmount, operator)
      aftersale.refundRecordNo = refund.refundRecordNo
      order.payStatus = input.refundAmount === order.payAmount ? 'refunded' : 'partial_refunded'
      // 全额退款归还优惠券，部分退款不归还以防套利。
      if (input.status === 'refunded' && input.refundAmount === order.payAmount) {
        this.releaseUserCouponIfNeeded(state, order.id, true)
      }
    }
    aftersale.updatedAt = timestamp
    this.appendAftersaleLog(aftersale, input.status, input.adminRemark || input.rejectReason, operator, timestamp)
    if (input.status === 'rejected') {
      order.status = this.resolveAftersaleRejectedStatus(order, aftersale.previousOrderStatus)
      order.updatedAt = timestamp
      this.appendOrderLog(order, 'aftersale_rejected', input.rejectReason || input.adminRemark, operator, timestamp)
    }
    if (input.status === 'completed' && aftersale.resolution === 'reship') {
      assertOrderTransition(order.status, 'completed')
      order.status = 'completed'
      order.completedAt = timestamp
      order.updatedAt = timestamp
      this.appendOrderLog(order, 'aftersale_reship_completed', input.adminRemark, operator, timestamp)
    }
    if (input.status === 'refunded') {
      order.updatedAt = timestamp
      this.appendOrderLog(order, 'aftersale_refunded', input.adminRemark, operator, timestamp)
    }
    if (input.status === 'reshipping') {
      order.updatedAt = timestamp
      this.appendOrderLog(order, 'aftersale_reshipping', input.adminRemark, operator, timestamp)
    }
    this.appendAuditLog(state, operator, 'admin_update_aftersale', 'aftersale', aftersale.id, input.adminRemark || input.rejectReason)
    await this.persist(state)
    return cloneState(aftersale)
  }

  async adminGetSettings(token: string): Promise<ShopSettings> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    return this.settingsWithHomeBanner(state)
  }

  async adminListAuditLogs(token: string): Promise<AuditLog[]> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    return state.auditLogs
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map((item) => cloneState(item))
  }

  async adminUpdateSettings(token: string, settings: ShopSettings): Promise<ShopSettings> {
    this.assertAdminToken(token)
    const state = await this.ensureState()
    state.settings = cloneState(settings)
    this.applyHomeBannerSettings(state, state.settings)
    this.appendAuditLog(state, 'admin', 'update_settings', 'settings', 'shop', '更新店铺设置')
    await this.persist(state)
    return this.settingsWithHomeBanner(state)
  }

  async expirePendingOrders(minutes = 30): Promise<Order[]> {
    const state = await this.ensureState()
    return this.expirePendingOrdersInState(state, minutes)
  }

  async getSettings(): Promise<ShopSettings> {
    const state = await this.ensureState()
    return this.settingsWithHomeBanner(state)
  }

  private normalizeOrderItems(input: QuoteOrderInput | CreateOrderInput): CreateOrderItemInput[] {
    const rawItems =
      input.items && input.items.length > 0
        ? input.items
        : input.productId && input.specId
          ? [
              {
                productId: input.productId,
                specId: input.specId,
                quantity: input.quantity ?? 1
              }
            ]
          : []
    if (rawItems.length === 0) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '订单商品不能为空')
    }
    const merged = new Map<string, CreateOrderItemInput>()
    rawItems.forEach((item) => {
      assertPositiveInteger(item.quantity, 'quantity')
      const key = `${item.productId}::${item.specId}`
      const existing = merged.get(key)
      if (existing) {
        existing.quantity += item.quantity
        return
      }
      merged.set(key, { ...item })
    })
    return Array.from(merged.values())
  }

  private calculateOrderQuoteForItems(
    state: ShopState,
    items: CreateOrderItemInput[],
    address?: QuoteOrderInput['address'],
    couponId?: string,
    openid?: string,
    now: Date = new Date()
  ): OrderQuote {
    if (address) this.assertDeliverableAddress(state, address)
    const quoteItems: OrderQuoteItem[] = items.map((item) => {
      const product = this.findProduct(state, item.productId)
      this.assertProductAvailable(product)
      const spec = this.findSpec(product, item.specId)
      if (spec.limitPerOrder && item.quantity > spec.limitPerOrder) {
        throw new BusinessError(ERROR_CODE.INVALID_INPUT, `每单最多购买 ${spec.limitPerOrder} 件`)
      }
      if (item.quantity > spec.stock) {
        throw new BusinessError(ERROR_CODE.OUT_OF_STOCK, '库存不足')
      }
      return {
        productId: product.id,
        specId: spec.specId,
        productName: product.name,
        specName: spec.name,
        quantity: item.quantity,
        price: spec.price,
        productAmount: spec.price * item.quantity,
        freightAmount: spec.freight,
        weightText: spec.weightText,
        batchName: spec.batchName,
        expectedShipDate: spec.expectedShipDate
      }
    })
    const productAmount = quoteItems.reduce((sum, item) => sum + item.productAmount, 0)
    const rawFreight = Math.max(0, ...quoteItems.map((item) => item.freightAmount))
    const baselineFreight = productAmount >= 29800 ? 0 : rawFreight

    // 解析并应用优惠券（couponId 指向券模板 id，需校验该用户已领取且未使用、未过期、满足门槛）。
    const couponResult = couponId
      ? this.resolveCoupon(state, openid, couponId, productAmount, baselineFreight, now)
      : null
    let freightAmount = baselineFreight
    let discountAmount = 0
    let appliedCouponName: string | undefined
    const promotions: string[] = []
    if (productAmount >= 29800 && rawFreight > 0) promotions.push('满 298 包邮')
    if (couponResult?.applicable && couponResult.coupon) {
      const coupon = couponResult.coupon
      appliedCouponName = coupon.name
      if (coupon.type === 'free_freight') {
        freightAmount = 0
        promotions.push('免运费')
      } else {
        discountAmount = coupon.discount
        promotions.push(coupon.name)
      }
    }
    const totalAmount = productAmount + freightAmount
    const payAmount = Math.max(0, totalAmount - discountAmount)

    // 该用户在当前金额下的可用券列表（含不可用原因），供结算页选择。
    const availableCoupons = openid ? this.buildAvailableCoupons(state, openid, productAmount, baselineFreight, now) : undefined
    const primary = quoteItems[0]
    return {
      productId: primary.productId,
      specId: primary.specId,
      quantity: primary.quantity,
      items: quoteItems.map((item) => ({
        ...item,
        freightAmount: freightAmount > 0 && item.freightAmount === rawFreight ? freightAmount : 0
      })),
      totalQuantity: quoteItems.reduce((sum, item) => sum + item.quantity, 0),
      totalWeightText: quoteItems.map((item) => `${item.weightText || item.specName} x${item.quantity}`).join(' / '),
      productAmount,
      freightAmount,
      discountAmount,
      couponId: couponResult?.applicable ? couponId : undefined,
      appliedCouponName,
      availableCoupons,
      totalAmount,
      payAmount,
      promotions
    }
  }

  private buildOrderItems(
    state: ShopState,
    items: CreateOrderItemInput[],
    quote: OrderQuote
  ): OrderItem[] {
    return items.map((item) => {
      const product = this.findProduct(state, item.productId)
      const spec = this.findSpec(product, item.specId)
      const quoteItem = quote.items?.find(
        (entry) => entry.productId === item.productId && entry.specId === item.specId
      )
      return {
        productId: product.id,
        productSnapshot: {
          name: product.name,
          mainImage: product.mainImage,
          origin: product.origin
        },
        specId: spec.specId,
        specSnapshot: {
          name: spec.name,
          weightText: spec.weightText,
          gradeText: spec.gradeText,
          price: spec.price,
          freight: spec.freight,
          batchName: spec.batchName,
          expectedShipDate: spec.expectedShipDate
        },
        quantity: item.quantity,
        productAmount: quoteItem?.productAmount ?? spec.price * item.quantity,
        freightAmount: quoteItem?.freightAmount ?? 0
      }
    })
  }

  /** 校验并解析某用户的一张优惠券是否可用于当前订单金额。 */
  private resolveCoupon(
    state: ShopState,
    openid: string | undefined,
    couponId: string,
    productAmount: number,
    baselineFreight: number,
    now: Date
  ): { applicable: boolean; coupon?: Coupon; reason?: string } {
    const coupon = state.coupons.find((item) => item.id === couponId)
    if (!coupon || coupon.status !== 'enabled') {
      return { applicable: false, reason: '优惠券不存在' }
    }
    if (!openid) {
      return { applicable: false, coupon, reason: '未登录，无法核销优惠券' }
    }
    const userCoupon = state.userCoupons.find(
      (uc) => uc.openid === openid && uc.couponId === couponId
    )
    if (!userCoupon) {
      return { applicable: false, coupon, reason: '尚未领取该优惠券' }
    }
    if (userCoupon.status === 'used') {
      return { applicable: false, coupon, reason: '优惠券已使用' }
    }
    if (userCoupon.status === 'expired' || new Date(coupon.validTo).getTime() < now.getTime()) {
      return { applicable: false, coupon, reason: '优惠券已过期' }
    }
    if (new Date(coupon.validFrom).getTime() > now.getTime()) {
      return { applicable: false, coupon, reason: '优惠券尚未生效' }
    }
    if (coupon.type === 'threshold_discount') {
      if (productAmount < coupon.threshold) {
        return { applicable: false, coupon, reason: `满 ${(coupon.threshold / 100).toFixed(0)} 元可用` }
      }
    } else if (coupon.type === 'free_freight') {
      if (baselineFreight <= 0) {
        return { applicable: false, coupon, reason: '当前订单已包邮' }
      }
    }
    return { applicable: true, coupon }
  }

  /** 构造结算页可用券列表（含不可用原因）。 */
  private buildAvailableCoupons(
    state: ShopState,
    openid: string,
    productAmount: number,
    baselineFreight: number,
    now: Date
  ): QuoteCouponView[] {
    return state.userCoupons
      .filter((uc) => uc.openid === openid)
      .map((uc) => {
        const coupon = state.coupons.find((item) => item.id === uc.couponId)
        if (!coupon) return null
        const result = this.resolveCoupon(state, openid, uc.couponId, productAmount, baselineFreight, now)
        return {
          userCouponId: uc.id,
          couponId: coupon.id,
          name: coupon.name,
          type: coupon.type,
          threshold: coupon.threshold,
          discount: coupon.discount,
          validTo: coupon.validTo,
          usable: result.applicable,
          invalidReason: result.applicable ? undefined : result.reason
        } as QuoteCouponView
      })
      .filter((item): item is QuoteCouponView => item !== null)
      .sort((a, b) => (a.usable === b.usable ? 0 : a.usable ? -1 : 1))
  }

  private toMyCouponView(state: ShopState, uc: UserCoupon, now: Date): MyCouponView {
    const coupon = state.coupons.find((item) => item.id === uc.couponId)
    const expired = uc.status === 'expired' || (coupon ? new Date(coupon.validTo).getTime() < now.getTime() : false)
    const status: MyCouponView['status'] = uc.status === 'used' ? 'used' : expired ? 'expired' : 'unused'
    return {
      id: uc.id,
      coupon: coupon ?? {
        id: uc.couponId,
        name: '已下架优惠券',
        type: 'threshold_discount',
        threshold: 0,
        discount: 0,
        validFrom: '',
        validTo: '',
        status: 'disabled'
      },
      status,
      usable: status === 'unused' && coupon?.status === 'enabled',
      invalidReason: status === 'used' ? '已使用' : status === 'expired' ? '已过期' : undefined,
      claimedAt: uc.claimedAt
    }
  }

  private couponSnapshot(state: ShopState, couponId: string): Order['couponSnapshot'] {
    const coupon = state.coupons.find((item) => item.id === couponId)
    if (!coupon) return undefined
    return {
      id: coupon.id,
      name: coupon.name,
      type: coupon.type,
      threshold: coupon.threshold,
      discount: coupon.discount
    }
  }

  private markUserCouponUsed(
    state: ShopState,
    openid: string,
    couponId: string,
    orderId: string,
    timestamp: string
  ): void {
    const uc = state.userCoupons.find(
      (item) => item.openid === openid && item.couponId === couponId && item.status === 'unused'
    )
    if (!uc) return
    uc.status = 'used'
    uc.usedAt = timestamp
    uc.usedOrderId = orderId
  }

  /** 订单全额退款时把优惠券归还给用户（可再次使用），部分退款不归还以防套利。 */
  private releaseUserCouponIfNeeded(state: ShopState, orderId: string, fullRefund: boolean): void {
    if (!fullRefund) return
    state.userCoupons.forEach((uc) => {
      if (uc.usedOrderId === orderId && uc.status === 'used') {
        uc.status = 'unused'
        uc.usedAt = undefined
        uc.usedOrderId = undefined
      }
    })
  }

  private orderItems(order: Order): OrderItem[] {
    if (order.items && order.items.length > 0) return order.items
    return [
      {
        productId: order.productId,
        productSnapshot: order.productSnapshot,
        specId: order.specId,
        specSnapshot: order.specSnapshot,
        quantity: order.quantity,
        productAmount: order.productAmount,
        freightAmount: order.freightAmount
      }
    ]
  }

  private assertDeliverableAddress(state: ShopState, address: QuoteOrderInput['address']): void {
    if (!address) return
    const unavailable = (state.settings.unavailableRegions || '')
      .split(/[、,，\s]+/)
      .map((item) => item.trim())
      .filter(Boolean)
    const regionText = `${address.province}${address.city}${address.district}${address.detail}`
    const blocked = unavailable.find((region) => regionText.includes(region))
    if (blocked) {
      throw new BusinessError(ERROR_CODE.ADDRESS_UNDELIVERABLE, `${blocked} 暂不支持直接配送，请先联系客服`)
    }
  }

  async uploadMockFile(input: UploadMockFileInput): Promise<UploadMockFileResult> {
    const validated = validateUploadMockFileInput(input)
    const timestamp = nowIso()
    const safeName = `${validated.safeBaseName}${validated.extension}`
    const id = createId('file')
    const contentType = input.contentType.toLowerCase()
    const url = `data:${contentType};base64,${input.base64}`
    return {
      id,
      name: safeName,
      mimeType: contentType,
      size: validated.size,
      url,
      thumbnailUrl: url,
      storage: 'local',
      createdAt: timestamp
    }
  }

  private async expirePendingOrdersInState(
    state: ShopState,
    minutes = 30,
    currentTime = new Date()
  ): Promise<Order[]> {
    if (!Number.isFinite(minutes) || minutes < 0) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, '超时时间必须是非负数字')
    }
    const thresholdMs = minutes * 60 * 1000
    const nowMs = currentTime.getTime()
    const timestamp = currentTime.toISOString()
    const expired: Order[] = []

    state.orders.forEach((order) => {
      if (order.status !== 'pending_payment' || order.payStatus !== 'unpaid') return
      const createdMs = new Date(order.createdAt).getTime()
      if (!Number.isFinite(createdMs) || nowMs - createdMs < thresholdMs) return

      this.orderItems(order).forEach((item) => {
        const productIndex = state.products.findIndex((product) => product.id === item.productId)
        if (productIndex >= 0) {
          const product = state.products[productIndex]
          if (product.specs.some((spec) => spec.specId === item.specId)) {
            state.products[productIndex] = releaseStock(product, item.specId, item.quantity)
          }
        }
      })

      order.status = 'cancelled'
      order.cancelReason = '支付超时自动取消'
      order.cancelledAt = timestamp
      order.updatedAt = timestamp
      this.appendOrderLog(order, 'expire_pending_payment', '支付超时自动取消并释放库存', 'system', timestamp)
      this.releaseStockLocks(state, order.id, 'expire_pending_payment', timestamp)
      expired.push(order)
    })

    if (expired.length > 0) {
      await this.persist(state)
    }

    return expired.map((order) => cloneState(order))
  }

  private normalizeAftersaleImage(
    image: string | AftersaleImage,
    index: number
  ): AftersaleImage {
    if (typeof image !== 'string') {
      return {
        id: image.id || createId('img'),
        url: image.url,
        thumbnailUrl: image.thumbnailUrl || image.url,
        name: image.name || `售后凭证${index + 1}`,
        mimeType: image.mimeType,
        size: image.size,
        createdAt: image.createdAt
      }
    }
    return {
      id: createId('img'),
      url: image,
      thumbnailUrl: image,
      name: `售后凭证${index + 1}`
    }
  }

  private resolveAftersaleResolution(
    input: UpdateAftersaleInput,
    payAmount: number
  ): AftersaleResolution {
    if (input.resolution) return input.resolution
    if (input.status === 'rejected') return 'reject'
    if (input.status === 'reshipping' || input.reshipInfo) return 'reship'
    if (input.status === 'refunding' || input.status === 'refunded') {
      return input.refundAmount === payAmount ? 'full_refund' : 'partial_refund'
    }
    return 'none'
  }

  private createLog(
    operator: string,
    action: string,
    remark?: string,
    createdAt = nowIso()
  ): OperationLog {
    return { operator, action, remark, createdAt }
  }

  private appendOrderLog(
    order: Order,
    action: string,
    remark?: string,
    operator = 'system',
    createdAt = nowIso()
  ): void {
    order.logs ||= []
    order.logs.push(this.createLog(operator, action, remark, createdAt))
  }

  private appendAftersaleLog(
    aftersale: Aftersale,
    action: string,
    remark?: string,
    operator = 'system',
    createdAt = nowIso()
  ): void {
    aftersale.logs ||= []
    aftersale.logs.push(this.createLog(operator, action, remark, createdAt))
  }

  private assertIdempotentPaymentCallback(order: Order, result: PaymentResult): void {
    if (order.status === 'cancelled') {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '已取消订单不能确认支付')
    }
    const existingTransactionId = order.paymentInfo?.transactionId
    if (
      existingTransactionId &&
      result.transactionId &&
      existingTransactionId !== result.transactionId
    ) {
      throw new BusinessError(ERROR_CODE.PAYMENT_FAILED, '重复支付回调交易号不一致')
    }
    const paidAmount = order.paymentInfo?.paidAmount ?? order.payAmount
    if (result.paidAmount !== undefined && result.paidAmount !== paidAmount) {
      throw new BusinessError(ERROR_CODE.PAYMENT_FAILED, '重复支付回调金额不一致')
    }
  }

  private resolveAftersaleRejectedStatus(
    order: Order,
    previousOrderStatus?: OrderStatus
  ): OrderStatus {
    if (order.status !== 'aftersale') {
      return order.status
    }
    if (
      previousOrderStatus &&
      previousOrderStatus !== 'aftersale' &&
      previousOrderStatus !== 'pending_payment' &&
      previousOrderStatus !== 'cancelled'
    ) {
      return previousOrderStatus
    }
    if (order.completedAt) {
      return 'completed'
    }
    if (order.deliveryInfo) {
      return 'pending_receipt'
    }
    return order.payStatus === 'paid' ? 'pending_delivery' : order.status
  }

  private async ensureState(): Promise<ShopState> {
    if (!this.state) {
      this.state = this.normalizeState((await this.storage.load()) ?? createSeedState())
      await this.storage.save(this.state)
    }
    return this.state
  }

  private normalizeState(state: ShopState): ShopState {
    state.aftersales = state.aftersales.map((item) => ({
      ...item,
      images: item.images.map((image, index) =>
        this.normalizeAftersaleImage(image as string | AftersaleImage, index)
      ),
      resolution: item.resolution || 'none',
      logs: item.logs || []
    }))
    state.orders = state.orders.map((order) => ({
      ...order,
      logs: order.logs || []
    }))
    state.products = state.products.map((product) => ({
      ...product,
      gallery: product.gallery || product.images || [product.mainImage].filter(Boolean),
      badges: product.badges || product.tags || [],
      details: product.details || [],
      params: product.params || [],
      harvestBatch: product.harvestBatch || product.batchName || product.specs[0]?.batchName || '',
      deliveryNote: product.deliveryNote || product.deliveryInfo,
      storageAdvice: product.storageAdvice || '收到后请尽快冷藏，建议 0-4°C 保存并在 48 小时内食用。',
      afterSaleRule: product.afterSaleRule || product.aftersaleInfo,
      sceneTag: product.sceneTag || product.categoryName || '汉源车厘子',
      qualityImages: product.qualityImages || [],
      tags: product.tags || []
    }))
    state.categories ||= []
    state.banners ||= []
    state.cartItems ||= []
    state.addresses ||= []
    state.coupons ||= []
    state.userCoupons ||= []
    state.paymentEvents ||= []
    state.refundRecords ||= []
    state.stockLocks ||= []
    state.auditLogs ||= []
    state.settings = {
      ...state.settings,
      homeBannerImage: state.settings.homeBannerImage || state.banners[0]?.image || '/assets/images/cherry-orchard.jpg',
      homeBannerTitle: state.settings.homeBannerTitle || state.banners[0]?.title || '汉源果园成熟批次预售中',
      homeBannerLinkType: state.settings.homeBannerLinkType || state.banners[0]?.linkType || 'category',
      homeBannerLinkTarget: state.settings.homeBannerLinkTarget || state.banners[0]?.linkTarget || 'presale',
      unavailableRegions: state.settings.unavailableRegions || '',
      freightTemplate: state.settings.freightTemplate || '',
      batchNotice: state.settings.batchNotice || '',
      debugMode: Boolean(state.settings.debugMode)
    }
    return state
  }

  private async persist(state: ShopState): Promise<void> {
    this.state = state
    await this.storage.save(state)
  }

  private findProduct(state: ShopState, productId: string): Product {
    const product = state.products.find((item) => item.id === productId && !item.isDeleted)
    if (!product) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '商品不存在')
    }
    return product
  }

  private findOrderForUser(state: ShopState, orderId: string, openid: string): Order {
    const order = state.orders.find((item) => item.id === orderId)
    if (!order) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '订单不存在')
    }
    if (order.openid !== openid) {
      throw new BusinessError(ERROR_CODE.FORBIDDEN, '不能访问他人的订单')
    }
    return order
  }

  private assertProductAvailable(product: Product): void {
    if (product.status !== 'on_sale') {
      throw new BusinessError(ERROR_CODE.PRODUCT_OFF_SALE, '商品暂不可购买')
    }
  }

  private normalizeClientRequestId(clientRequestId?: string): string | undefined {
    const normalized = clientRequestId?.trim()
    if (!normalized) return undefined
    if (!/^[\w:.-]{8,96}$/.test(normalized)) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, 'clientRequestId 格式不合法')
    }
    return normalized
  }

  private findSpec(product: Product, specId: string): ProductSpec {
    const spec = product.specs.find((item) => item.specId === specId)
    if (!spec) {
      throw new BusinessError(ERROR_CODE.NOT_FOUND, '规格不存在')
    }
    return spec
  }

  private normalizePage(page?: number): number {
    if (!Number.isFinite(page) || !page || page < 1) return 1
    return Math.floor(page)
  }

  private normalizePageSize(pageSize?: number): number {
    if (!Number.isFinite(pageSize) || !pageSize || pageSize < 1) return 10
    return Math.min(50, Math.floor(pageSize))
  }

  private productSortValue(product: Product, sortBy: ProductListFilter['sortBy'] | ProductListFilter['sort']): number {
    if (sortBy === 'price') return this.minProductPrice(product)
    if (sortBy === 'stock') return this.productStock(product)
    if (sortBy === 'sales') return product.sales || 0
    if (sortBy === 'new') return new Date(product.createdAt).getTime()
    return product.sort
  }

  private minProductPrice(product: Product): number {
    return Math.min(...product.specs.map((spec) => spec.price))
  }

  private productStock(product: Product): number {
    return product.specs.reduce((sum, spec) => sum + spec.stock, 0)
  }

  private categoryName(state: ShopState, categoryId: string): string {
    return state.categories.find((category) => category.id === categoryId)?.name || categoryId
  }

  private settingsWithHomeBanner(state: ShopState): ShopSettings {
    const settings = cloneState(state.settings)
    const banner = state.banners.find((item) => item.id === 'banner_harvest') || state.banners[0]
    if (banner) {
      settings.homeBannerImage = banner.image
      settings.homeBannerTitle = banner.title
      settings.homeBannerLinkType = banner.linkType
      settings.homeBannerLinkTarget = banner.linkTarget || ''
    }
    return settings
  }

  private applyHomeBannerSettings(state: ShopState, settings: ShopSettings): void {
    const current = state.banners.find((item) => item.id === 'banner_harvest') || state.banners[0]
    const image = settings.homeBannerImage?.trim() || current?.image || '/assets/images/cherry-orchard.jpg'
    const title = settings.homeBannerTitle?.trim() || current?.title || '汉源果园成熟批次预售中'
    const linkType = settings.homeBannerLinkType || current?.linkType || 'category'
    const nextBanner = {
      id: current?.id || 'banner_harvest',
      image,
      title,
      linkType,
      linkTarget: settings.homeBannerLinkTarget?.trim() || current?.linkTarget || 'presale',
      sort: current?.sort ?? 100,
      status: current?.status ?? 'enabled'
    }
    const index = state.banners.findIndex((item) => item.id === nextBanner.id)
    if (index >= 0) state.banners[index] = nextBanner
    else state.banners.unshift(nextBanner)
  }

  private toCartLine(state: ShopState, item: CartLine | ShopState['cartItems'][number]): CartLine {
    const product = state.products.find((entry) => entry.id === item.productId && !entry.isDeleted)
    const spec = product?.specs.find((entry) => entry.specId === item.specId)
    const unavailableReason = !product
      ? '商品不存在'
      : product.status !== 'on_sale'
        ? '商品已下架'
        : !spec
          ? '规格不存在'
          : spec.stock < item.quantity
            ? '库存不足'
            : ''
    const price = spec?.price || 0
    return {
      ...item,
      product: product ? cloneState(product) : undefined,
      spec: spec ? cloneState(spec) : undefined,
      available: !unavailableReason,
      reason: unavailableReason || undefined,
      price,
      amount: price * item.quantity
    }
  }

  private appendPaymentEvent(state: ShopState, order: Order, result: PaymentResult): void {
    state.paymentEvents.push({
      id: createId('pay_evt'),
      orderId: order.id,
      outTradeNo: order.orderNo,
      transactionId: result.transactionId,
      amount: result.paidAmount ?? order.payAmount,
      status: result.status,
      rawCallbackDigest: result.rawCallback ? JSON.stringify(result.rawCallback).slice(0, 240) : undefined,
      createdAt: nowIso()
    })
  }

  private ensureRefundRecord(
    state: ShopState,
    aftersale: Aftersale,
    order: Order,
    amount: number,
    operator: string
  ) {
    const idempotencyKey = `${aftersale.id}:${amount}:${aftersale.resolution}`
    const existing = state.refundRecords.find((record) => record.idempotencyKey === idempotencyKey)
    if (existing) return existing
    const timestamp = nowIso()
    const record = {
      refundRecordNo: createId('refund'),
      orderId: order.id,
      aftersaleId: aftersale.id,
      amount,
      status: 'success' as const,
      idempotencyKey,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    state.refundRecords.push(record)
    this.appendAuditLog(state, operator, 'refund_success', 'aftersale', aftersale.id, `退款 ${amount} 分`)
    return record
  }

  private consumeStockLocks(state: ShopState, orderId: string, timestamp: string): void {
    state.stockLocks.forEach((lock) => {
      if (lock.orderId === orderId && lock.status === 'locked') {
        lock.status = 'consumed'
        lock.updatedAt = timestamp
      }
    })
  }

  private releaseStockLocks(state: ShopState, orderId: string, reason: string, timestamp: string): void {
    state.stockLocks.forEach((lock) => {
      if (lock.orderId === orderId && lock.status === 'locked') {
        lock.status = 'released'
        lock.reason = reason
        lock.releasedAt = timestamp
        lock.updatedAt = timestamp
      }
    })
  }

  private appendAuditLog(
    state: ShopState,
    operator: string,
    action: string,
    targetType: string,
    targetId: string,
    remark?: string
  ): void {
    state.auditLogs.push({
      id: createId('audit'),
      operator,
      action,
      targetType,
      targetId,
      remark,
      createdAt: nowIso()
    })
  }

  private async removeMatchingCartItem(
    state: ShopState,
    openid: string,
    productId: string,
    specId: string
  ): Promise<void> {
    state.cartItems = state.cartItems.filter(
      (item) => !(item.openid === openid && item.productId === productId && item.specId === specId)
    )
  }

  private async removeMatchingCartItems(
    state: ShopState,
    openid: string,
    items: Array<{ productId: string; specId: string }>
  ): Promise<void> {
    const keys = new Set(items.map((item) => `${item.productId}::${item.specId}`))
    state.cartItems = state.cartItems.filter((item) => {
      if (item.openid !== openid) return true
      return !keys.has(`${item.productId}::${item.specId}`)
    })
  }

  private assertAdminToken(token: string): void {
    if (token !== mockAdminSession.token) {
      throw new BusinessError(ERROR_CODE.UNAUTHORIZED, '管理员权限校验失败')
    }
  }

  private assertAftersaleTransition(from: AftersaleStatus, to: AftersaleStatus): void {
    if (from === 'completed' || from === 'refunded' || from === 'rejected') {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, '当前售后状态不能再修改')
    }
    if (from === to) return
    const allowed: Record<AftersaleStatus, AftersaleStatus[]> = {
      pending: ['refunding', 'refunded', 'reshipping', 'rejected'],
      refunding: ['refunded'],
      refunded: [],
      reshipping: ['completed'],
      rejected: [],
      completed: []
    }
    if (!allowed[from].includes(to)) {
      throw new BusinessError(ERROR_CODE.INVALID_STATE, `售后状态不允许从 ${from} 流转到 ${to}`)
    }
  }
}
