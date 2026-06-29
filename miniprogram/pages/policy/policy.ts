import type { Aftersale, ShopSettings } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { aftersaleReason, aftersaleStatus, dateText, money } from '../../utils/format'
import { toast } from '../../utils/ui'

const titleMap: Record<string, string> = {
  deliveryRule: '配送规则',
  aftersaleRule: '售后规则',
  userAgreement: '用户服务协议',
  privacyPolicy: '隐私保护指引',
  orchardIntro: '关于果园',
  aftersales: '售后记录'
}

Page({
  data: {
    title: '',
    content: '',
    aftersales: [] as Array<
      Aftersale & {
        createdAtText: string
        statusText: string
        reasonText: string
        refundAmountText: string
      }
    >,
    type: ''
  },

  async onLoad(query: { type?: string }) {
    const type = query.type || 'orchardIntro'
    this.setData({ type, title: titleMap[type] || '规则说明' })
    if (type === 'aftersales') {
      await this.loadAftersales()
      return
    }
    try {
      const settings = (await api.getSettings()) as ShopSettings
      this.setData({ content: String(settings[type as keyof ShopSettings] || '') })
    } catch (error) {
      toast(error instanceof Error ? error.message : '加载失败')
    }
  },

  async loadAftersales() {
    try {
      const list = await api.getMyAftersales(await ensureOpenid())
      this.setData({
        aftersales: list.map((item) => ({
          ...item,
          createdAtText: dateText(item.createdAt),
          statusText: aftersaleStatus(item.status),
          reasonText: aftersaleReason(item.reason),
          refundAmountText: item.refundAmount !== undefined ? money(item.refundAmount) : '-'
        }))
      })
    } catch (error) {
      toast(error instanceof Error ? error.message : '售后记录加载失败')
    }
  }
})
