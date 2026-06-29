import type { CreatePaymentResult, PaymentResult } from '../shared/src/index'
import type { MiniPaymentProvider } from './payment'

/**
 * cloud / prod 模式的真实微信支付前端调起。
 *
 * 重要语义：`wx.requestPayment` 的 success 只表示“用户端调起成功 / 可能支付成功”，
 * 并不代表订单已经最终到账。最终支付状态必须以微信支付服务端回调（payCallback）
 * 验签后的结果为准，再由服务端幂等更新订单与库存锁。
 *
 * 因此这里即使 resolve success，前端也不直接把订单置为 paid；支付结果页会进入
 * “支付处理中”并轮询订单状态（见 pages/pay-result）。
 */
export class WechatPaymentProvider implements MiniPaymentProvider {
  async requestPayment(payment: CreatePaymentResult): Promise<PaymentResult> {
    if (!wx.requestPayment) {
      return { status: 'fail', message: '当前环境不支持 wx.requestPayment' }
    }
    return new Promise((resolve) => {
      wx.requestPayment?.({
        ...payment.paymentParams,
        success() {
          resolve({
            status: 'success',
            message: '微信支付已调起，最终到账状态以服务端回调为准'
          })
        },
        fail(error: { errMsg?: string }) {
          const message = error?.errMsg || ''
          resolve({
            status: message.includes('cancel') ? 'cancel' : 'fail',
            message: message || '微信支付失败'
          })
        }
      })
    })
  }
}
