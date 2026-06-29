import type { CreatePaymentResult, PaymentResult } from '../shared/src/index'
import type { MiniPaymentProvider } from './payment'

export class MockPaymentProvider implements MiniPaymentProvider {
  async requestPayment(payment: CreatePaymentResult): Promise<PaymentResult> {
    return new Promise((resolve) => {
      wx.showActionSheet({
        itemList: ['模拟支付成功', '模拟支付失败', '模拟取消支付'],
        success(result) {
          if (result.tapIndex === 0) {
            resolve({
              status: 'success',
              transactionId: `mock_tx_${Date.now()}`,
              paidAmount: payment.payAmount,
              message: `已模拟支付 ${payment.payAmount} 分`
            })
            return
          }
          if (result.tapIndex === 1) {
            resolve({ status: 'fail', message: 'Mock 支付失败' })
            return
          }
          resolve({ status: 'cancel', message: 'Mock 支付已取消' })
        },
        fail() {
          resolve({ status: 'cancel', message: 'Mock 支付已取消' })
        }
      })
    })
  }
}
