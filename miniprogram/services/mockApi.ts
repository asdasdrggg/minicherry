import {
  CherryShopService,
  type AddCartInput,
  type AdminLoginInput,
  type AdminOrderFilter,
  type ApiResponse,
  type ApplyAftersaleInput,
  type CreateOrderInput,
  type PaymentResult,
  type ProductListFilter,
  type QuoteOrderInput,
  type SaveAddressInput,
  type SaveCategoryInput,
  type SaveProductInput,
  type ShopSettings,
  type ShopState,
  type StorageAdapter,
  type UploadMockFileInput,
  type UploadMockFileResult,
  type UpdateAftersaleInput
} from '../shared/src/index'
import { MOCK_API_MODE, MOCK_SERVER_BASE_URL, MOCK_STORAGE_KEY, type MockApiMode } from '../config/env'

export class MockServerUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MockServerUnavailableError'
  }
}

class WxStorageAdapter implements StorageAdapter {
  async load(): Promise<ShopState | null> {
    const value = wx.getStorageSync<ShopState>(MOCK_STORAGE_KEY)
    return value || null
  }

  async save(state: ShopState): Promise<void> {
    wx.setStorageSync(MOCK_STORAGE_KEY, state)
  }
}

const service = new CherryShopService(new WxStorageAdapter())

export function createMockServerConnectionMessage(detail?: string): string {
  return [
    'Mock Server 连接失败，请确认：',
    '1. 已运行 npm run dev:mock-server',
    '2. 微信开发者工具已勾选“不校验合法域名”',
    `3. 当前 Mock Server 地址是否正确：${MOCK_SERVER_BASE_URL}`,
    detail ? `原始错误：${detail}` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

function isMockServerUnavailable(error: unknown): error is MockServerUnavailableError {
  return error instanceof MockServerUnavailableError
}

function callMockServer<T>(method: string, data: Record<string, unknown> = {}): Promise<T> {
  if (!MOCK_SERVER_BASE_URL) {
    return Promise.reject(new MockServerUnavailableError('Mock server base URL is empty'))
  }
  return new Promise((resolve, reject) => {
    wx.request<ApiResponse<T>>({
      url: `${MOCK_SERVER_BASE_URL}/api/${method}`,
      method: 'POST',
      data,
      timeout: 10000,
      header: {
        'content-type': 'application/json'
      },
      success(response) {
        if (response.statusCode < 200 || response.statusCode >= 300 || !response.data) {
          reject(new MockServerUnavailableError(`Mock server HTTP ${response.statusCode}`))
          return
        }
        if (!response.data.success) {
          reject(new Error(response.data.errorMessage || '请求失败'))
          return
        }
        resolve(response.data.data as T)
      },
      fail(error) {
        reject(new MockServerUnavailableError(error.errMsg || 'Mock server unavailable'))
      }
    })
  })
}

function warnFallback(error: MockServerUnavailableError): void {
  if (typeof console !== 'undefined' && console.warn) {
    console.warn(createMockServerConnectionMessage(error.message))
  }
}

export async function requestWithMockApiMode<T>(
  method: string,
  data: Record<string, unknown>,
  localHandler: () => Promise<T>,
  mode: MockApiMode = MOCK_API_MODE
): Promise<T> {
  if (mode === 'local') {
    return localHandler()
  }

  try {
    return await callMockServer<T>(method, data)
  } catch (error) {
    if (!isMockServerUnavailable(error)) {
      throw error
    }
    if (mode === 'fallback') {
      warnFallback(error)
      return localHandler()
    }
    throw new MockServerUnavailableError(createMockServerConnectionMessage(error.message))
  }
}

export const mockApi = {
  getHomeData: () => requestWithMockApiMode('getHomeData', {}, () => service.getHomeData()),
  listProducts: (filter?: ProductListFilter) =>
    requestWithMockApiMode('listProducts', { filter }, () => service.listProducts(filter)),
  getCategories: () => requestWithMockApiMode('getCategories', {}, () => service.getCategories()),
  getProductDetail: (productId: string) =>
    requestWithMockApiMode('getProductDetail', { productId }, () => service.getProductDetail(productId)),
  quoteOrder: (input: QuoteOrderInput) =>
    requestWithMockApiMode('quoteOrder', { input }, () => service.quoteOrder(input)),
  createOrder: (input: CreateOrderInput) =>
    requestWithMockApiMode('createOrder', { input }, () => service.createOrder(input)),
  createPayment: (orderId: string, openid: string) =>
    requestWithMockApiMode('createPayment', { orderId, openid }, () => service.createPayment(orderId, openid)),
  applyPaymentResult: (orderId: string, openid: string, result: PaymentResult) =>
    requestWithMockApiMode('applyPaymentResult', { orderId, openid, result }, () =>
      service.applyPaymentResult(orderId, openid, result)
    ),
  cancelOrder: (orderId: string, openid: string, reason?: string) =>
    requestWithMockApiMode('cancelOrder', { orderId, openid, reason }, () =>
      service.cancelOrder(orderId, openid, reason)
    ),
  getMyOrders: (openid: string, status?: Parameters<typeof service.getMyOrders>[1]) =>
    requestWithMockApiMode('getMyOrders', { openid, status }, () => service.getMyOrders(openid, status)),
  getOrderDetail: (orderId: string, openid: string) =>
    requestWithMockApiMode('getOrderDetail', { orderId, openid }, () => service.getOrderDetail(orderId, openid)),
  completeOrder: (orderId: string, openid: string) =>
    requestWithMockApiMode('completeOrder', { orderId, openid }, () => service.completeOrder(orderId, openid)),
  applyAftersale: (input: ApplyAftersaleInput) =>
    requestWithMockApiMode('applyAftersale', { input }, () => service.applyAftersale(input)),
  listCart: (openid: string) => requestWithMockApiMode('listCart', { openid }, () => service.listCart(openid)),
  addCart: (input: AddCartInput) =>
    requestWithMockApiMode('addCart', { input }, () => service.addCart(input)),
  updateCart: (input: Parameters<typeof service.updateCart>[0]) =>
    requestWithMockApiMode('updateCart', { input }, () => service.updateCart(input)),
  removeCartItem: (openid: string, cartItemId: string) =>
    requestWithMockApiMode('removeCartItem', { openid, cartItemId }, () =>
      service.removeCartItem(openid, cartItemId)
    ),
  listAddresses: (openid: string) =>
    requestWithMockApiMode('listAddresses', { openid }, () => service.listAddresses(openid)),
  getDefaultAddress: (openid: string) =>
    requestWithMockApiMode('getDefaultAddress', { openid }, () => service.getDefaultAddress(openid)),
  saveAddress: (input: SaveAddressInput) =>
    requestWithMockApiMode('saveAddress', { input }, () => service.saveAddress(input)),
  deleteAddress: (openid: string, addressId: string) =>
    requestWithMockApiMode('deleteAddress', { openid, addressId }, () =>
      service.deleteAddress(openid, addressId)
    ),
  setDefaultAddress: (openid: string, addressId: string) =>
    requestWithMockApiMode('setDefaultAddress', { openid, addressId }, () =>
      service.setDefaultAddress(openid, addressId)
    ),
  uploadMockFile: (input: UploadMockFileInput) =>
    requestWithMockApiMode<UploadMockFileResult>('uploadMockFile', { input }, () =>
      service.uploadMockFile(input)
    ),
  uploadAftersaleImage: (input: UploadMockFileInput) =>
    requestWithMockApiMode<UploadMockFileResult>('uploadAftersaleImage', { input }, () =>
      service.uploadMockFile(input)
    ),
  getMyAftersales: (openid: string) =>
    requestWithMockApiMode('getMyAftersales', { openid }, () => service.getMyAftersales(openid)),
  listMyCoupons: (openid: string) =>
    requestWithMockApiMode('listMyCoupons', { openid }, () => service.listMyCoupons(openid)),
  claimCoupon: (openid: string, couponId: string) =>
    requestWithMockApiMode('claimCoupon', { openid, couponId }, () =>
      service.claimCoupon(openid, couponId)
    ),
  getSettings: () => requestWithMockApiMode('getSettings', {}, () => service.getSettings()),
  adminLogin: (input: AdminLoginInput) =>
    requestWithMockApiMode('adminLogin', { input }, () => service.adminLogin(input)),
  adminGetDashboard: (token: string) =>
    requestWithMockApiMode('adminGetDashboard', { token }, () => service.adminGetDashboard(token)),
  adminListCategories: (token: string) =>
    requestWithMockApiMode('adminListCategories', { token }, () => service.adminListCategories(token)),
  adminSaveCategory: (token: string, input: SaveCategoryInput) =>
    requestWithMockApiMode('adminSaveCategory', { token, input }, () =>
      service.adminSaveCategory(token, input)
    ),
  adminListProducts: (token: string) =>
    requestWithMockApiMode('adminListProducts', { token }, () => service.adminListProducts(token)),
  adminSaveProduct: (token: string, input: SaveProductInput) =>
    requestWithMockApiMode('adminSaveProduct', { token, input }, () => service.adminSaveProduct(token, input)),
  adminUpdateProductStatus: (
    token: string,
    productId: string,
    status: Parameters<typeof service.adminUpdateProductStatus>[2]
  ) =>
    requestWithMockApiMode('adminUpdateProductStatus', { token, productId, status }, () =>
      service.adminUpdateProductStatus(token, productId, status)
    ),
  adminDeleteProduct: (token: string, productId: string) =>
    requestWithMockApiMode('adminDeleteProduct', { token, productId }, () =>
      service.adminDeleteProduct(token, productId)
    ),
  adminUpdateInventory: (token: string, productId: string, specId: string, stock: number) =>
    requestWithMockApiMode('adminUpdateInventory', { token, productId, specId, stock }, () =>
      service.adminUpdateInventory(token, productId, specId, stock)
    ),
  adminListOrders: (token: string, filter?: AdminOrderFilter) =>
    requestWithMockApiMode('adminListOrders', { token, filter }, () => service.adminListOrders(token, filter)),
  adminGetOrder: (token: string, orderId: string) =>
    requestWithMockApiMode('adminGetOrder', { token, orderId }, () => service.adminGetOrder(token, orderId)),
  adminShipOrder: (
    token: string,
    orderId: string,
    delivery: { company: string; trackingNo: string; adminRemark?: string }
  ) =>
    requestWithMockApiMode('adminShipOrder', { token, orderId, delivery }, () =>
      service.adminShipOrder(token, orderId, delivery)
    ),
  adminCompleteOrder: (token: string, orderId: string, adminRemark?: string) =>
    requestWithMockApiMode('adminCompleteOrder', { token, orderId, adminRemark }, () =>
      service.adminCompleteOrder(token, orderId, adminRemark)
    ),
  adminListAftersales: (token: string) =>
    requestWithMockApiMode('adminListAftersales', { token }, () => service.adminListAftersales(token)),
  adminUpdateAftersale: (token: string, input: UpdateAftersaleInput) =>
    requestWithMockApiMode('adminUpdateAftersale', { token, input }, () =>
      service.adminUpdateAftersale(token, input)
    ),
  adminGetSettings: (token: string) =>
    requestWithMockApiMode('adminGetSettings', { token }, () => service.adminGetSettings(token)),
  adminUpdateSettings: (token: string, settings: ShopSettings) =>
    requestWithMockApiMode('adminUpdateSettings', { token, settings }, () =>
      service.adminUpdateSettings(token, settings)
    )
}
