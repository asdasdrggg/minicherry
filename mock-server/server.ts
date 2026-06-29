import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BusinessError,
  CherryShopService,
  ERROR_CODE,
  type AdminOrderFilter,
  type ApiResponse,
  type ProductListFilter,
  type PaymentResult,
  type Product,
  type SaveCategoryInput,
  type ShopState,
  type StorageAdapter,
  type UploadMockFileInput,
  type UploadMockFileResult,
  validateUploadMockFileInput
} from '../shared/src/index'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DEFAULT_DB_PATH = resolve(__dirname, 'db.json')
const DEFAULT_UPLOAD_DIR = resolve(__dirname, 'uploads')
const STATIC_IMAGE_DIR = resolve(__dirname, '../miniprogram/assets/images')
const PORT = Number(process.env.MOCK_SERVER_PORT ?? 8787)
const HOST = process.env.MOCK_SERVER_HOST ?? '127.0.0.1'
const UPLOAD_DIR = process.env.MOCK_SERVER_UPLOAD_DIR
  ? resolve(process.env.MOCK_SERVER_UPLOAD_DIR)
  : DEFAULT_UPLOAD_DIR

class FileStorageAdapter implements StorageAdapter {
  constructor(private readonly dbPath: string) {}

  async load(): Promise<ShopState | null> {
    try {
      const content = await readFile(this.dbPath, 'utf8')
      if (!content.trim() || content.trim() === 'null') return null
      return JSON.parse(content) as ShopState
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async save(state: ShopState): Promise<void> {
    await mkdir(dirname(this.dbPath), { recursive: true })
    await writeFile(this.dbPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  }
}

const service = new CherryShopService(new FileStorageAdapter(process.env.MOCK_SERVER_DB ?? DEFAULT_DB_PATH))
let writeQueue = Promise.resolve()

type RequestBody = Record<string, unknown>
type Handler = (body: RequestBody) => Promise<unknown>

const writeMethods = new Set([
  'createOrder',
  'applyPaymentResult',
  'cancelOrder',
  'completeOrder',
  'applyAftersale',
  'addCart',
  'updateCart',
  'removeCartItem',
  'saveAddress',
  'deleteAddress',
  'setDefaultAddress',
  'uploadMockFile',
  'uploadAftersaleImage',
  'expirePendingOrders',
  'adminSaveCategory',
  'adminSaveProduct',
  'adminUpdateProductStatus',
  'adminDeleteProduct',
  'adminUpdateInventory',
  'adminShipOrder',
  'adminCompleteOrder',
  'adminUpdateAftersale',
  'adminUpdateSettings',
  'reset'
])

function runSerialized<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task)
  writeQueue = next.then(
    () => undefined,
    () => undefined
  )
  return next
}

function publicBaseUrl(): string {
  return process.env.MOCK_SERVER_PUBLIC_BASE_URL || `http://${HOST}:${PORT}`
}

function uploadFilename(input: UploadMockFileInput): string {
  const validated = validateUploadMockFileInput(input)
  return `${Date.now()}-${validated.safeBaseName}${validated.extension}`
}

async function saveUploadedFile(input: UploadMockFileInput): Promise<UploadMockFileResult> {
  const validated = validateUploadMockFileInput(input)
  await mkdir(UPLOAD_DIR, { recursive: true })
  const filename = uploadFilename(input)
  const filePath = resolve(UPLOAD_DIR, filename)
  const uploadRoot = resolve(UPLOAD_DIR)
  if (!filePath.startsWith(uploadRoot)) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, '非法文件名')
  }
  const bytes = Buffer.from(input.base64, 'base64')
  await writeFile(filePath, bytes)
  const url = `${publicBaseUrl()}/uploads/${encodeURIComponent(filename)}`
  return {
    id: `file_${Date.now()}`,
    name: filename,
    mimeType: input.contentType.toLowerCase(),
    size: validated.size,
    url,
    thumbnailUrl: url,
    storage: 'mock-server',
    createdAt: new Date().toISOString()
  }
}

const handlers: Record<string, Handler> = {
  getHomeData: () => service.getHomeData(),
  listProducts: (body) => service.listProducts((body.filter ?? body) as ProductListFilter | undefined),
  getCategories: () => service.getCategories(),
  getProductDetail: (body) => service.getProductDetail(String(body.productId ?? '')),
  quoteOrder: (body) => service.quoteOrder(body.input as Parameters<typeof service.quoteOrder>[0]),
  createOrder: (body) => service.createOrder(body.input as Parameters<typeof service.createOrder>[0]),
  createPayment: (body) => service.createPayment(String(body.orderId ?? ''), String(body.openid ?? '')),
  applyPaymentResult: (body) =>
    service.applyPaymentResult(String(body.orderId ?? ''), String(body.openid ?? ''), body.result as PaymentResult),
  cancelOrder: (body) =>
    service.cancelOrder(String(body.orderId ?? ''), String(body.openid ?? ''), body.reason as string | undefined),
  getMyOrders: (body) =>
    service.getMyOrders(
      String(body.openid ?? ''),
      body.status as Parameters<typeof service.getMyOrders>[1] | undefined
    ),
  getOrderDetail: (body) => service.getOrderDetail(String(body.orderId ?? ''), String(body.openid ?? '')),
  completeOrder: (body) => service.completeOrder(String(body.orderId ?? ''), String(body.openid ?? '')),
  applyAftersale: (body) => service.applyAftersale(body.input as Parameters<typeof service.applyAftersale>[0]),
  listCart: (body) => service.listCart(String(body.openid ?? '')),
  addCart: (body) => service.addCart(body.input as Parameters<typeof service.addCart>[0]),
  updateCart: (body) => service.updateCart(body.input as Parameters<typeof service.updateCart>[0]),
  removeCartItem: (body) =>
    service.removeCartItem(String(body.openid ?? ''), String(body.cartItemId ?? '')),
  listAddresses: (body) => service.listAddresses(String(body.openid ?? '')),
  getDefaultAddress: (body) => service.getDefaultAddress(String(body.openid ?? '')),
  saveAddress: (body) => service.saveAddress(body.input as Parameters<typeof service.saveAddress>[0]),
  deleteAddress: (body) =>
    service.deleteAddress(String(body.openid ?? ''), String(body.addressId ?? '')),
  setDefaultAddress: (body) =>
    service.setDefaultAddress(String(body.openid ?? ''), String(body.addressId ?? '')),
  uploadMockFile: (body) => saveUploadedFile(body.input as UploadMockFileInput),
  uploadAftersaleImage: (body) => saveUploadedFile(body.input as UploadMockFileInput),
  getMyAftersales: (body) => service.getMyAftersales(String(body.openid ?? '')),
  listMyCoupons: (body) => service.listMyCoupons(String(body.openid ?? '')),
  claimCoupon: (body) =>
    service.claimCoupon(String(body.openid ?? ''), String(body.couponId ?? '')),
  getSettings: () => service.getSettings(),
  expirePendingOrders: (body) => service.expirePendingOrders(Number(body.minutes ?? 30)),

  adminLogin: (body) => service.adminLogin(body.input as Parameters<typeof service.adminLogin>[0]),
  adminGetDashboard: (body) => service.adminGetDashboard(String(body.token ?? '')),
  adminListCategories: (body) => service.adminListCategories(String(body.token ?? '')),
  adminSaveCategory: (body) =>
    service.adminSaveCategory(String(body.token ?? ''), body.input as SaveCategoryInput),
  adminListProducts: (body) => service.adminListProducts(String(body.token ?? '')),
  adminSaveProduct: (body) =>
    service.adminSaveProduct(String(body.token ?? ''), body.input as Parameters<typeof service.adminSaveProduct>[1]),
  adminUpdateProductStatus: (body) =>
    service.adminUpdateProductStatus(
      String(body.token ?? ''),
      String(body.productId ?? ''),
      body.status as Product['status']
    ),
  adminDeleteProduct: (body) =>
    service.adminDeleteProduct(String(body.token ?? ''), String(body.productId ?? '')),
  adminUpdateInventory: (body) =>
    service.adminUpdateInventory(
      String(body.token ?? ''),
      String(body.productId ?? ''),
      String(body.specId ?? ''),
      Number(body.stock)
    ),
  adminListOrders: (body) =>
    service.adminListOrders(String(body.token ?? ''), body.filter as AdminOrderFilter | undefined),
  adminGetOrder: (body) => service.adminGetOrder(String(body.token ?? ''), String(body.orderId ?? '')),
  adminShipOrder: (body) =>
    service.adminShipOrder(
      String(body.token ?? ''),
      String(body.orderId ?? ''),
      body.delivery as Parameters<typeof service.adminShipOrder>[2]
    ),
  adminCompleteOrder: (body) =>
    service.adminCompleteOrder(
      String(body.token ?? ''),
      String(body.orderId ?? ''),
      body.adminRemark as string | undefined
    ),
  adminListAftersales: (body) => service.adminListAftersales(String(body.token ?? '')),
  adminUpdateAftersale: (body) =>
    service.adminUpdateAftersale(
      String(body.token ?? ''),
      body.input as Parameters<typeof service.adminUpdateAftersale>[1]
    ),
  adminGetSettings: (body) => service.adminGetSettings(String(body.token ?? '')),
  adminListAuditLogs: (body) => service.adminListAuditLogs(String(body.token ?? '')),
  adminUpdateSettings: (body) =>
    service.adminUpdateSettings(
      String(body.token ?? ''),
      body.settings as Parameters<typeof service.adminUpdateSettings>[1]
    ),

  getState: () => service.getState(),
  reset: async (body) => {
    if (body.state) await service.reset(body.state as ShopState)
    else await service.reset()
    return service.getState()
  }
}

function setCors(response: ServerResponse): void {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Headers', 'content-type')
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
}

function sendJson<T>(response: ServerResponse, statusCode: number, payload: ApiResponse<T>): void {
  setCors(response)
  response.statusCode = statusCode
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify({ requestId: createRequestId(), ...payload }))
}

function createRequestId(): string {
  return `mock_req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

async function readJson(request: IncomingMessage): Promise<RequestBody> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  return text ? (JSON.parse(text) as RequestBody) : {}
}

function toErrorResponse(error: unknown): ApiResponse<never> {
  if (error instanceof BusinessError) {
    return {
      success: false,
      errorCode: error.code,
      errorMessage: error.message
    }
  }
  return {
    success: false,
    errorCode: 'INTERNAL_ERROR',
    errorMessage: error instanceof Error ? error.message : 'Mock server error'
  }
}

const server = createServer(async (request, response) => {
  setCors(response)
  if (request.method === 'OPTIONS') {
    response.statusCode = 204
    response.end()
    return
  }

  const url = new URL(request.url ?? '/', `http://${HOST}:${PORT}`)
  if (request.method === 'GET' && url.pathname === '/health') {
    sendJson(response, 200, { success: true, data: { ok: true } })
    return
  }

  if (
    request.method === 'GET' &&
    (url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/assets/images/'))
  ) {
    try {
      const isUpload = url.pathname.startsWith('/uploads/')
      const rootDir = isUpload ? UPLOAD_DIR : STATIC_IMAGE_DIR
      const prefix = isUpload ? '/uploads/' : '/assets/images/'
      const filename = decodeURIComponent(url.pathname.slice(prefix.length))
      const filePath = resolve(rootDir, filename)
      const safeRoot = resolve(rootDir)
      if (!filePath.startsWith(safeRoot)) {
        sendJson(response, 400, {
          success: false,
          errorCode: ERROR_CODE.INVALID_INPUT,
          errorMessage: '非法文件名'
        })
        return
      }
      const bytes = await readFile(filePath)
      setCors(response)
      response.statusCode = 200
      response.setHeader(
        'Content-Type',
        filename.endsWith('.png') ? 'image/png' : filename.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
      )
      response.end(bytes)
    } catch {
      sendJson(response, 404, {
        success: false,
        errorCode: ERROR_CODE.NOT_FOUND,
        errorMessage: '文件不存在'
      })
    }
    return
  }

  if (request.method !== 'POST' || !url.pathname.startsWith('/api/')) {
    sendJson(response, 404, {
      success: false,
      errorCode: 'NOT_FOUND',
      errorMessage: 'Route not found'
    })
    return
  }

  const method = decodeURIComponent(url.pathname.slice('/api/'.length))
  const handler = handlers[method]
  if (!handler) {
    sendJson(response, 404, {
      success: false,
      errorCode: 'NOT_FOUND',
      errorMessage: `Unknown API method: ${method}`
    })
    return
  }

  try {
    const body = await readJson(request)
    const data = writeMethods.has(method)
      ? await runSerialized(() => handler(body))
      : await handler(body)
    sendJson(response, 200, { success: true, data })
  } catch (error) {
    sendJson(response, 200, toErrorResponse(error))
  }
})

server.listen(PORT, HOST, () => {
  console.log(`汉源水果特产专卖 mock server listening at http://${HOST}:${PORT}`)
  console.log(`Mock data file: ${process.env.MOCK_SERVER_DB ?? DEFAULT_DB_PATH}`)
})
