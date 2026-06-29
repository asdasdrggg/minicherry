import { afterEach, describe, expect, it } from 'vitest'
import { validateRuntimeConfig } from '../../miniprogram/config/env'
import { createMockServerConnectionMessage, requestWithMockApiMode } from '../../miniprogram/services/mockApi'
import { createPaymentProviderForMode } from '../../miniprogram/services/payment'
import { MockPaymentProvider } from '../../miniprogram/services/mockPayment'
import { WechatPaymentProvider } from '../../miniprogram/services/wechatPayment'
import { ensureOpenid, resolveOpenid } from '../../miniprogram/utils/auth'

const originalWx = (globalThis as { wx?: unknown }).wx
const originalGetApp = (globalThis as { getApp?: unknown }).getApp

afterEach(() => {
  ;(globalThis as { wx?: unknown }).wx = originalWx
  ;(globalThis as { getApp?: unknown }).getApp = originalGetApp
})

describe('miniprogram mock api mode', () => {
  it('returns an explicit mock server setup message', () => {
    expect(createMockServerConnectionMessage('request failed')).toContain('npm run dev:mock-server')
    expect(createMockServerConnectionMessage('request failed')).toContain('不校验合法域名')
  })

  it('does not silently fall back when server mode cannot reach mock server', async () => {
    ;(globalThis as { wx?: unknown }).wx = {
      request(options: { fail: (error: { errMsg: string }) => void }) {
        options.fail({ errMsg: 'request:fail url not in domain list' })
      }
    }

    await expect(
      requestWithMockApiMode('getHomeData', {}, async () => ({ ok: false }), 'server')
    ).rejects.toThrow('Mock Server 连接失败')
    await expect(
      requestWithMockApiMode('getHomeData', {}, async () => ({ ok: false }), 'server')
    ).rejects.toThrow('npm run dev:mock-server')
  })

  it('selects mock payment only for mock app modes', () => {
    expect(createPaymentProviderForMode('local-only')).toBeInstanceOf(MockPaymentProvider)
    expect(createPaymentProviderForMode('mock-server')).toBeInstanceOf(MockPaymentProvider)
    expect(createPaymentProviderForMode('cloud')).toBeInstanceOf(WechatPaymentProvider)
    expect(createPaymentProviderForMode('prod')).toBeInstanceOf(WechatPaymentProvider)
  })

  it('blocks prod without required production payment and upload configuration', () => {
    expect(() => validateRuntimeConfig('prod')).toThrow('prod 模式必须配置 HTTPS')
  })

  it('does not return mock openid for cloud/prod before login finishes', async () => {
    ;(globalThis as { getApp?: unknown }).getApp = () => ({
      globalData: {
        openid: '',
        loginPromise: Promise.resolve('real_openid_001')
      }
    })

    expect(() => resolveOpenid('cloud')).toThrow('不能使用 mock openid')
    await expect(ensureOpenid('cloud')).resolves.toBe('real_openid_001')
  })

  it('rejects mock openid in cloud/prod login promise', async () => {
    ;(globalThis as { getApp?: unknown }).getApp = () => ({
      globalData: {
        openid: '',
        loginPromise: Promise.resolve('mock_user_001')
      }
    })

    await expect(ensureOpenid('prod')).rejects.toThrow('不能使用 mock openid')
  })
})
