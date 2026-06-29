import { ERROR_CODE } from '../constants/errorCode'
import type { CreatePaymentResult, PaymentResult, PaymentResultStatus } from '../types/api'
import type { Order } from '../types/order'
import { BusinessError } from '../utils/errors'
import { createId } from '../utils/id'
import { assertCanPay } from '../business/orderStateMachine'

export interface PaymentProvider {
  createPayment(order: Order): Promise<CreatePaymentResult>
  requestPayment(paymentParams: Record<string, unknown>): Promise<PaymentResult>
}

export class MockPaymentProvider implements PaymentProvider {
  constructor(private readonly nextStatus: PaymentResultStatus = 'success') {}

  async createPayment(order: Order): Promise<CreatePaymentResult> {
    assertCanPay(order)
    return {
      provider: 'mock',
      orderId: order.id,
      orderNo: order.orderNo,
      payAmount: order.payAmount,
      paymentParams: {
        mockPaymentId: createId('mock_pay'),
        orderNo: order.orderNo,
        amount: order.payAmount
      }
    }
  }

  async requestPayment(paymentParams: Record<string, unknown> = {}): Promise<PaymentResult> {
    if (this.nextStatus === 'success') {
      const paidAmount = Number(paymentParams.amount)
      return {
        status: 'success',
        transactionId: createId('mock_tx'),
        ...(Number.isFinite(paidAmount) ? { paidAmount } : {}),
        message: 'Mock 支付成功'
      }
    }
    if (this.nextStatus === 'cancel') {
      return {
        status: 'cancel',
        message: '用户取消 Mock 支付'
      }
    }
    return {
      status: 'fail',
      message: 'Mock 支付失败'
    }
  }
}

export class WechatPaymentProvider implements PaymentProvider {
  async createPayment(order: Order): Promise<CreatePaymentResult> {
    assertCanPay(order)
    return {
      provider: 'wechat',
      orderId: order.id,
      orderNo: order.orderNo,
      payAmount: order.payAmount,
      paymentParams: {
        todo: '需要接入微信支付统一下单/云支付后生成 requestPayment 参数'
      }
    }
  }

  async requestPayment(): Promise<PaymentResult> {
    throw new BusinessError(
      ERROR_CODE.PAYMENT_FAILED,
      '正式微信支付尚未配置商户号、证书和回调，只保留接口骨架'
    )
  }
}
