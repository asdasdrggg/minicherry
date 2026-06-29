const { response } = require('../_common/notConfigured')

/**
 * 微信支付退款回调（退款状态通知）占位实现。
 *
 * 当前返回 CLOUD_NOT_CONFIGURED。接入正式微信支付退款后，必须按以下顺序实现：
 *   1. 验签 + 解密：与 payCallback 相同，使用微信支付平台证书校验并解密 resource。
 *   2. 字段校验：refund_status === 'SUCCESS'，且 out_trade_no / out_refund_no 归属本系统，
 *      amount.refund === 售后退款金额（分），mchid === 配置商户号。
 *   3. 幂等：以 out_refund_no 去重；重复回调直接返回成功，不重复写 refundRecords、不重复回补库存。
 *   4. 原子更新：在云数据库事务内写入/更新 refundRecords、同步订单 payStatus，
 *      并按退款是否回补库存的策略调整规格库存（默认全额退款回补，部分退款按比例回补）。
 *   5. 始终向微信返回 { code: 'SUCCESS', message: 'OK' }（HTTP 2xx）。
 *
 * 退款状态以前端“申请成功”以外的服务端回调为最终来源，前端不得据本地操作直接判定退款完成。
 */
exports.main = async (event) => response('refundCallback', event)
