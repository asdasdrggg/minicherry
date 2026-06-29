export type AppMode = 'local-only' | 'mock-server' | 'cloud' | 'prod'
export type MockApiMode = 'server' | 'local' | 'fallback'

const DEFAULT_APP_MODE: AppMode = 'mock-server'
const DEFAULT_MOCK_SERVER_BASE_URL = 'http://127.0.0.1:8787'
const MOCK_MODE_BY_APP_MODE: Record<AppMode, MockApiMode> = {
  'local-only': 'local',
  'mock-server': 'server',
  cloud: 'server',
  prod: 'server'
}

function readStorage<T extends string>(key: string): T | '' {
  try {
    return wx.getStorageSync<T>(key) || ''
  } catch {
    return ''
  }
}

function resolveAppMode(): AppMode {
  const runtimeMode = readStorage<AppMode>('CHERRY_APP_MODE')
  if (
    runtimeMode === 'local-only' ||
    runtimeMode === 'mock-server' ||
    runtimeMode === 'cloud' ||
    runtimeMode === 'prod'
  ) {
    return runtimeMode
  }
  return DEFAULT_APP_MODE
}

export const APP_MODE: AppMode = resolveAppMode()
export const MOCK_API_MODE: MockApiMode = MOCK_MODE_BY_APP_MODE[APP_MODE]
export const MOCK_STORAGE_KEY = 'cherry-shop-mock-state-v4'
const RUNTIME_MOCK_SERVER_BASE_URL = readStorage<string>('CHERRY_MOCK_SERVER_BASE_URL')
export const MOCK_SERVER_BASE_URL =
  RUNTIME_MOCK_SERVER_BASE_URL || DEFAULT_MOCK_SERVER_BASE_URL
export const API_BASE_URL = readStorage<string>('CHERRY_API_BASE_URL')
export const CLOUD_ENV_ID = readStorage<string>('CHERRY_CLOUD_ENV_ID')
export const WECHAT_PAY_ENABLED = readStorage<string>('CHERRY_WECHAT_PAY_ENABLED') === 'true'
export const UPLOAD_CONFIGURED = readStorage<string>('CHERRY_UPLOAD_CONFIGURED') === 'true'

export function isMockAppMode(mode: AppMode = APP_MODE): boolean {
  return mode === 'local-only' || mode === 'mock-server'
}

function isLocalHttp(url: string): boolean {
  return /^http:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])/i.test(url)
}

function isHttps(url: string): boolean {
  return /^https:\/\//i.test(url)
}

export function validateRuntimeConfig(mode: AppMode = APP_MODE): void {
  if (mode === 'local-only') return
  if (mode === 'mock-server') {
    if (!MOCK_SERVER_BASE_URL) {
      throw new Error('mock-server 模式缺少 CHERRY_MOCK_SERVER_BASE_URL')
    }
    return
  }
  if (RUNTIME_MOCK_SERVER_BASE_URL && isLocalHttp(RUNTIME_MOCK_SERVER_BASE_URL)) {
    throw new Error('cloud/prod 模式禁止连接 127.0.0.1、localhost 或 HTTP Mock Server')
  }
  if (mode === 'cloud' && !CLOUD_ENV_ID) {
    throw new Error('cloud 模式缺少 CHERRY_CLOUD_ENV_ID')
  }
  if (mode === 'prod') {
    if (!API_BASE_URL || !isHttps(API_BASE_URL)) {
      throw new Error('prod 模式必须配置 HTTPS CHERRY_API_BASE_URL')
    }
    if (!WECHAT_PAY_ENABLED) {
      throw new Error('prod 模式必须确认 CHERRY_WECHAT_PAY_ENABLED=true')
    }
    if (!UPLOAD_CONFIGURED) {
      throw new Error('prod 模式必须确认 CHERRY_UPLOAD_CONFIGURED=true')
    }
  }
}
