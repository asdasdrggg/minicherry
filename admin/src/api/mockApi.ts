import {
  CherryShopService,
  type AdminLoginInput,
  type AdminOrderFilter,
  type ApiResponse,
  type SaveCategoryInput,
  type SaveProductInput,
  type ShopSettings,
  type ShopState,
  type StorageAdapter,
  type UpdateAftersaleInput
} from '@cherry/shared'

const STORAGE_KEY = 'cherry-shop-admin-mock-state'
const MOCK_SERVER_BASE_URL = import.meta.env.VITE_MOCK_SERVER_BASE_URL || 'http://127.0.0.1:8787'
const APP_MODE = import.meta.env.VITE_APP_MODE || 'mock-server'
const LOCAL_DEMO_ENABLED =
  APP_MODE === 'local-only' || import.meta.env.VITE_ADMIN_LOCAL_DEMO === 'true'

class MockServerUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MockServerUnavailableError'
  }
}

class BrowserStorageAdapter implements StorageAdapter {
  async load(): Promise<ShopState | null> {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value ? (JSON.parse(value) as ShopState) : null
  }

  async save(state: ShopState): Promise<void> {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }
}

const service = new CherryShopService(new BrowserStorageAdapter())

function mockServerMessage(detail?: string): string {
  return [
    'Mock 服务未启动或不可访问。',
    '请先在项目根目录运行 npm run dev:mock-server，再刷新后台。',
    `当前 Mock Server 地址：${MOCK_SERVER_BASE_URL}`,
    '如需单机演示，请显式设置 VITE_APP_MODE=local-only 后再启动后台。',
    detail ? `原始错误：${detail}` : ''
  ]
    .filter(Boolean)
    .join('\n')
}

async function callMockServer<T>(method: string, data: Record<string, unknown> = {}): Promise<T> {
  if (!MOCK_SERVER_BASE_URL) {
    throw new MockServerUnavailableError(mockServerMessage('Mock server base URL is empty'))
  }
  let response: Response
  try {
    response = await fetch(`${MOCK_SERVER_BASE_URL}/api/${method}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(data)
    })
  } catch (error) {
    throw new MockServerUnavailableError(
      mockServerMessage(error instanceof Error ? error.message : 'Mock server unavailable')
    )
  }

  if (!response.ok) {
    throw new MockServerUnavailableError(mockServerMessage(`HTTP ${response.status}`))
  }
  const result = (await response.json()) as ApiResponse<T>
  if (!result.success) {
    throw new Error(result.errorMessage || '请求失败')
  }
  return result.data as T
}

async function withMockServer<T>(
  method: string,
  data: Record<string, unknown>,
  fallback: () => Promise<T>
): Promise<T> {
  try {
    return await callMockServer<T>(method, data)
  } catch (error) {
    if (error instanceof MockServerUnavailableError) {
      if (LOCAL_DEMO_ENABLED) {
        console.warn(`${error.message}\n已启用 local-only demo，当前数据只保存在浏览器 localStorage。`)
        return fallback()
      }
      throw error
    }
    throw error
  }
}

export const mockAdminApi = {
  login: (input: AdminLoginInput) =>
    withMockServer('adminLogin', { input }, () => service.adminLogin(input)),
  dashboard: (token: string) =>
    withMockServer('adminGetDashboard', { token }, () => service.adminGetDashboard(token)),
  categories: (token: string) =>
    withMockServer('adminListCategories', { token }, () => service.adminListCategories(token)),
  saveCategory: (token: string, input: SaveCategoryInput) =>
    withMockServer('adminSaveCategory', { token, input }, () => service.adminSaveCategory(token, input)),
  products: (token: string) =>
    withMockServer('adminListProducts', { token }, () => service.adminListProducts(token)),
  saveProduct: (token: string, input: SaveProductInput) =>
    withMockServer('adminSaveProduct', { token, input }, () => service.adminSaveProduct(token, input)),
  updateProductStatus: (
    token: string,
    productId: string,
    status: Parameters<typeof service.adminUpdateProductStatus>[2]
  ) =>
    withMockServer('adminUpdateProductStatus', { token, productId, status }, () =>
      service.adminUpdateProductStatus(token, productId, status)
    ),
  deleteProduct: (token: string, productId: string) =>
    withMockServer('adminDeleteProduct', { token, productId }, () =>
      service.adminDeleteProduct(token, productId)
    ),
  updateInventory: (token: string, productId: string, specId: string, stock: number) =>
    withMockServer('adminUpdateInventory', { token, productId, specId, stock }, () =>
      service.adminUpdateInventory(token, productId, specId, stock)
    ),
  orders: (token: string, filter?: AdminOrderFilter) =>
    withMockServer('adminListOrders', { token, filter }, () => service.adminListOrders(token, filter)),
  order: (token: string, orderId: string) =>
    withMockServer('adminGetOrder', { token, orderId }, () => service.adminGetOrder(token, orderId)),
  shipOrder: (
    token: string,
    orderId: string,
    delivery: { company: string; trackingNo: string; adminRemark?: string }
  ) =>
    withMockServer('adminShipOrder', { token, orderId, delivery }, () =>
      service.adminShipOrder(token, orderId, delivery)
    ),
  completeOrder: (token: string, orderId: string, adminRemark?: string) =>
    withMockServer('adminCompleteOrder', { token, orderId, adminRemark }, () =>
      service.adminCompleteOrder(token, orderId, adminRemark)
    ),
  aftersales: (token: string) =>
    withMockServer('adminListAftersales', { token }, () => service.adminListAftersales(token)),
  updateAftersale: (token: string, input: UpdateAftersaleInput) =>
    withMockServer('adminUpdateAftersale', { token, input }, () =>
      service.adminUpdateAftersale(token, input)
    ),
  getSettings: (token: string) =>
    withMockServer('adminGetSettings', { token }, () => service.adminGetSettings(token)),
  auditLogs: (token: string) =>
    withMockServer('adminListAuditLogs', { token }, () => service.adminListAuditLogs(token)),
  updateSettings: (token: string, settings: ShopSettings) =>
    withMockServer('adminUpdateSettings', { token, settings }, () =>
      service.adminUpdateSettings(token, settings)
    )
}
