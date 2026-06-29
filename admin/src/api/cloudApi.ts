import type {
  AdminLoginInput,
  AdminOrderFilter,
  ApiResponse,
  SaveCategoryInput,
  SaveProductInput,
  ShopSettings,
  UpdateAftersaleInput
} from '@cherry/shared'

declare global {
  interface Window {
    wx?: {
      cloud?: {
        callFunction<T = unknown>(options: {
          name: string
          data?: Record<string, unknown>
        }): Promise<T>
      }
    }
  }
}

async function callCloud<T>(name: string, data?: Record<string, unknown>): Promise<T> {
  if (!window.wx?.cloud?.callFunction) {
    throw new Error(`cloud 模式尚未配置云函数 ${name}，请先使用 mock 模式或接入正式云环境`)
  }
  const result = await window.wx.cloud.callFunction<{ result: ApiResponse<T> }>({ name, data })
  const response = result.result
  if (!response?.success) {
    throw new Error(response?.errorMessage || '请求失败')
  }
  return response.data as T
}

export const cloudAdminApi = {
  login: (input: AdminLoginInput) => callCloud('adminLogin', { input }),
  dashboard: (token: string) => callCloud('adminGetDashboard', { token }),
  categories: (token: string) => callCloud('adminListCategories', { token }),
  saveCategory: (token: string, input: SaveCategoryInput) =>
    callCloud('adminSaveCategory', { token, input }),
  products: (token: string) => callCloud('adminListProducts', { token }),
  saveProduct: (token: string, input: SaveProductInput) => callCloud('adminSaveProduct', { token, input }),
  updateProductStatus: (token: string, productId: string, status: string) =>
    callCloud('adminUpdateProductStatus', { token, productId, status }),
  deleteProduct: (token: string, productId: string) =>
    callCloud('adminDeleteProduct', { token, productId }),
  updateInventory: (token: string, productId: string, specId: string, stock: number) =>
    callCloud('adminUpdateInventory', { token, productId, specId, stock }),
  orders: (token: string, filter?: AdminOrderFilter) => callCloud('adminListOrders', { token, filter }),
  order: (token: string, orderId: string) => callCloud('adminGetOrder', { token, orderId }),
  shipOrder: (
    token: string,
    orderId: string,
    delivery: { company: string; trackingNo: string; adminRemark?: string }
  ) => callCloud('adminShipOrder', { token, orderId, delivery }),
  completeOrder: (token: string, orderId: string, adminRemark?: string) =>
    callCloud('adminCompleteOrder', { token, orderId, adminRemark }),
  aftersales: (token: string) => callCloud('adminListAftersales', { token }),
  updateAftersale: (token: string, input: UpdateAftersaleInput) =>
    callCloud('adminUpdateAftersale', { token, input }),
  getSettings: (token: string) => callCloud('adminGetSettings', { token }),
  auditLogs: (token: string) => callCloud('adminListAuditLogs', { token }),
  updateSettings: (token: string, settings: ShopSettings) =>
    callCloud('adminUpdateSettings', { token, settings })
}
