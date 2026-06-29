const { response } = require('../_common/notConfigured')

/**
 * 微信支付服务端回调（支付通知）占位实现。
 *
 * 本文件当前返回 CLOUD_NOT_CONFIGURED，因为它必须运行在配置了微信支付商户号、
 * APIv3 密钥与平台证书的正式云环境/服务端中，本地与 Mock 不应实现真实验签。
 *
 * 接入正式微信支付时，必须在此按以下顺序实现（任何一步失败都应返回 4xx 让微信重试）：
 *   1. 验签：用微信支付平台证书校验 headers['wechatpay-signature']、
 *      headers['wechatpay-serial']、headers['wechatpay-timestamp']、headers['wechatpay-nonce']，
 *      并解密 resource.ciphertext（AEAD_AES_256_GCM）。
 *   2. 字段校验：trade_state === 'SUCCESS'，且
 *      out_trade_no === 本系统订单号、amount.total === 订单 payAmount（分）、
 *      mchid === 配置商户号、appid === 本小程序 AppID。
 *   3. 幂等：以 transaction_id / out_trade_no 去重；若订单已是 paid，直接返回成功，不重复更新。
 *   4. 原子更新：在云数据库事务内把订单置为 paid / pending_delivery，
 *      消费预扣库存锁（consumeStockLocks），写入 paymentInfo（transactionId、paidAmount、rawCallback）。
 *   5. 失败回调（trade_state 非 SUCCESS）也要记录 paymentEvents，但不得置 paid。
 *   6. 始终向微信返回 { code: 'SUCCESS', message: 'OK' }（HTTP 2xx），否则微信会持续重试。
 *
 * 安全要点：AppSecret、APIv3 密钥、商户私钥只能通过云函数环境变量读取，
 * 严禁硬编码或写入前端 / 仓库（见 docs/cloud-payment-integration-plan.md）。
 *
 * 退款回调请见 cloudfunctions/refundCallback。
 */
exports.main = async (event) => response('payCallback', event)
