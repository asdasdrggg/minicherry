import type { CreatePaymentResult, PaymentResult } from '../shared/src/index'
import { APP_MODE, isMockAppMode, type AppMode, validateRuntimeConfig } from '../config/env'
import { MockPaymentProvider } from './mockPayment'
import { WechatPaymentProvider } from './wechatPayment'

export interface MiniPaymentProvider {
  requestPayment(payment: CreatePaymentResult): Promise<PaymentResult>
}

export function createPaymentProvider(): MiniPaymentProvider {
  validateRuntimeConfig(APP_MODE)
  return createPaymentProviderForMode(APP_MODE)
}

export function createPaymentProviderForMode(mode: AppMode): MiniPaymentProvider {
  return isMockAppMode(mode) ? new MockPaymentProvider() : new WechatPaymentProvider()
}
