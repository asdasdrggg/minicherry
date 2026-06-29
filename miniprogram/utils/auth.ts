import { APP_MODE, isMockAppMode, type AppMode } from '../config/env'

interface AppAuthState {
  globalData: {
    openid: string
    loginPromise?: Promise<string> | null
  }
}

function appAuthState(): AppAuthState {
  return getApp<AppAuthState>()
}

export function resolveOpenid(mode: AppMode = APP_MODE): string {
  const openid = appAuthState().globalData.openid
  if (openid) return openid
  if (isMockAppMode(mode)) return 'mock_user_001'
  throw new Error('cloud/prod 模式尚未完成登录，不能使用 mock openid')
}

export function getOpenid(): string {
  return resolveOpenid(APP_MODE)
}

export async function ensureOpenid(mode: AppMode = APP_MODE): Promise<string> {
  const app = appAuthState()
  if (app.globalData.openid) return app.globalData.openid
  if (isMockAppMode(mode)) {
    app.globalData.openid = 'mock_user_001'
    return app.globalData.openid
  }
  if (!app.globalData.loginPromise) {
    throw new Error('cloud/prod 模式登录尚未开始，请检查 app.ts 登录初始化')
  }
  const openid = await app.globalData.loginPromise
  if (!openid || openid === 'mock_user_001') {
    throw new Error('cloud/prod 模式必须使用真实 openid，不能使用 mock openid')
  }
  app.globalData.openid = openid
  return openid
}
