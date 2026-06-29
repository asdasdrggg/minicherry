import { isMockAppMode, APP_MODE } from '../config/env'

export type SubscribeTemplateKey =
  | 'paymentSuccess'
  | 'shipmentNotice'
  | 'aftersaleResult'
  | 'refundResult'

const TEMPLATE_STORAGE_KEY = 'CHERRY_SUBSCRIBE_TEMPLATE_IDS'

const templateNameMap: Record<SubscribeTemplateKey, string> = {
  paymentSuccess: '支付成功提醒',
  shipmentNotice: '发货提醒',
  aftersaleResult: '售后结果提醒',
  refundResult: '退款结果提醒'
}

const defaultTemplateIds: Record<SubscribeTemplateKey, string> = {
  paymentSuccess: '',
  shipmentNotice: '',
  aftersaleResult: '',
  refundResult: ''
}

function readTemplateIds(): Record<SubscribeTemplateKey, string> {
  const stored = wx.getStorageSync<Partial<Record<SubscribeTemplateKey, string>>>(TEMPLATE_STORAGE_KEY)
  return { ...defaultTemplateIds, ...(stored || {}) }
}

export async function requestCommerceSubscribe(
  keys: SubscribeTemplateKey[] = ['paymentSuccess', 'shipmentNotice', 'aftersaleResult', 'refundResult']
): Promise<boolean> {
  const ids = readTemplateIds()
  const tmplIds = keys.map((key) => ids[key]).filter(Boolean)

  if (tmplIds.length === 0 || isMockAppMode(APP_MODE)) {
    const names = keys.map((key) => templateNameMap[key]).join('、')
    console.info(`[mock subscribe] ${names} 已预留，正式环境配置模板 ID 后启用。`)
    return false
  }

  const requestSubscribeMessage = wx.requestSubscribeMessage
  if (!requestSubscribeMessage) {
    throw new Error('当前基础库不支持订阅消息')
  }

  return new Promise((resolve, reject) => {
    requestSubscribeMessage({
      tmplIds,
      success(result) {
        resolve(Object.values(result).some((value) => value === 'accept'))
      },
      fail(error) {
        reject(new Error(error.errMsg || '订阅消息授权失败'))
      }
    })
  })
}
