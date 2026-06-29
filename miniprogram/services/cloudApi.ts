import type {
  AdminLoginInput,
  AdminOrderFilter,
  ApiResponse,
  ApplyAftersaleInput,
  CreateOrderInput,
  PaymentResult,
  ProductListFilter,
  QuoteOrderInput,
  SaveAddressInput,
  SaveCategoryInput,
  SaveProductInput,
  ShopSettings,
  UploadMockFileInput,
  UpdateAftersaleInput
} from '../shared/src/index'

async function callCloud<T>(name: string, data?: Record<string, unknown>): Promise<T> {
  if (!wx.cloud?.callFunction) {
    throw new Error('当前未配置微信云开发环境，请先使用 mock 模式')
  }
  const result = await wx.cloud.callFunction<{ result: ApiResponse<T> }>({ name, data })
  const response = result.result
  if (!response?.success) {
    throw new Error(response?.errorMessage || '请求失败')
  }
  return response.data as T
}

function omitOpenid<T extends { openid?: string }>(input: T): Omit<T, 'openid'> {
  const { openid: _ignoredOpenid, ...rest } = input
  return rest
}

export const cloudApi = {
  getHomeData: () => callCloud('getHomeData'),
  listProducts: (filter?: ProductListFilter) => callCloud('listProducts', { filter }),
  getCategories: () => callCloud('getCategories'),
  getProductDetail: (productId: string) => callCloud('getProductDetail', { productId }),
  quoteOrder: (input: QuoteOrderInput) => callCloud('quoteOrder', { input: omitOpenid(input) }),
  createOrder: (input: CreateOrderInput) => callCloud('createOrder', { input: omitOpenid(input) }),
  createPayment: (orderId: string, _openid: string) => callCloud('createPayment', { orderId }),
  applyPaymentResult: (orderId: string, _openid: string, _result: PaymentResult) =>
    callCloud('getOrderDetail', { orderId }),
  cancelOrder: (orderId: string, _openid: string, reason?: string) =>
    callCloud('cancelOrder', { orderId, reason }),
  getMyOrders: (_openid: string, status?: string) => callCloud('getMyOrders', { status }),
  getOrderDetail: (orderId: string, _openid: string) =>
    callCloud('getOrderDetail', { orderId }),
  completeOrder: (orderId: string, _openid: string) => callCloud('completeOrder', { orderId }),
  applyAftersale: (input: ApplyAftersaleInput) => callCloud('applyAftersale', { input: omitOpenid(input) }),
  listCart: (_openid: string) => callCloud('listCart'),
  addCart: (input: { openid: string; productId: string; specId: string; quantity: number }) =>
    callCloud('addCart', { input: omitOpenid(input) }),
  updateCart: (input: { openid: string; cartItemId: string; quantity?: number; checked?: boolean }) =>
    callCloud('updateCart', { input: omitOpenid(input) }),
  removeCartItem: (_openid: string, cartItemId: string) => callCloud('removeCartItem', { cartItemId }),
  listAddresses: (_openid: string) => callCloud('listAddresses'),
  getDefaultAddress: (_openid: string) => callCloud('getDefaultAddress'),
  saveAddress: (input: SaveAddressInput) => callCloud('saveAddress', { input: omitOpenid(input) }),
  deleteAddress: (_openid: string, addressId: string) => callCloud('deleteAddress', { addressId }),
  setDefaultAddress: (_openid: string, addressId: string) => callCloud('setDefaultAddress', { addressId }),
  uploadMockFile: (_input: UploadMockFileInput) => {
    throw new Error('cloud 模式需接入云存储 uploadAftersaleImage 后再上传售后凭证')
  },
  uploadAftersaleImage: (_input: UploadMockFileInput) => {
    throw new Error('cloud 模式需接入云存储 uploadAftersaleImage 后再上传售后凭证')
  },
  getMyAftersales: (_openid: string) => callCloud('getMyAftersales'),
  listMyCoupons: (_openid: string) => callCloud('listMyCoupons'),
  claimCoupon: (_openid: string, couponId: string) => callCloud('claimCoupon', { couponId }),
  getSettings: () => callCloud('getSettings'),
  adminLogin: (input: AdminLoginInput) => callCloud('adminLogin', { input }),
  adminGetDashboard: (token: string) => callCloud('adminGetDashboard', { token }),
  adminListCategories: (token: string) => callCloud('adminListCategories', { token }),
  adminSaveCategory: (token: string, input: SaveCategoryInput) =>
    callCloud('adminSaveCategory', { token, input }),
  adminListProducts: (token: string) => callCloud('adminListProducts', { token }),
  adminSaveProduct: (token: string, input: SaveProductInput) =>
    callCloud('adminSaveProduct', { token, input }),
  adminUpdateProductStatus: (token: string, productId: string, status: string) =>
    callCloud('adminUpdateProductStatus', { token, productId, status }),
  adminDeleteProduct: (token: string, productId: string) =>
    callCloud('adminDeleteProduct', { token, productId }),
  adminUpdateInventory: (token: string, productId: string, specId: string, stock: number) =>
    callCloud('adminUpdateInventory', { token, productId, specId, stock }),
  adminListOrders: (token: string, filter?: AdminOrderFilter) =>
    callCloud('adminListOrders', { token, filter }),
  adminGetOrder: (token: string, orderId: string) => callCloud('adminGetOrder', { token, orderId }),
  adminShipOrder: (
    token: string,
    orderId: string,
    delivery: { company: string; trackingNo: string; adminRemark?: string }
  ) => callCloud('adminShipOrder', { token, orderId, delivery }),
  adminCompleteOrder: (token: string, orderId: string, adminRemark?: string) =>
    callCloud('adminCompleteOrder', { token, orderId, adminRemark }),
  adminListAftersales: (token: string) => callCloud('adminListAftersales', { token }),
  adminUpdateAftersale: (token: string, input: UpdateAftersaleInput) =>
    callCloud('adminUpdateAftersale', { token, input }),
  adminGetSettings: (token: string) => callCloud('adminGetSettings', { token }),
  adminUpdateSettings: (token: string, settings: ShopSettings) =>
    callCloud('adminUpdateSettings', { token, settings })
}
