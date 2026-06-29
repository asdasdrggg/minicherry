import type { Aftersale } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { aftersaleReason, aftersaleStatus, dateText, money } from '../../utils/format'
import { toast } from '../../utils/ui'

type AftersaleView = Aftersale & {
  statusText: string
  reasonText: string
  refundAmountText: string
  updatedAtText: string
}

function toView(item: Aftersale): AftersaleView {
  return {
    ...item,
    statusText: aftersaleStatus(item.status),
    reasonText: aftersaleReason(item.reason),
    refundAmountText: item.refundAmount !== undefined ? money(item.refundAmount) : '-',
    updatedAtText: dateText(item.updatedAt)
  }
}

Page({
  data: {
    loading: true,
    aftersales: [] as AftersaleView[]
  },

  async onShow() {
    await this.loadAftersales()
  },

  async loadAftersales() {
    try {
      const list = await api.getMyAftersales(await ensureOpenid())
      this.setData({ aftersales: list.map(toView), loading: false })
    } catch (error) {
      toast(error instanceof Error ? error.message : '售后记录加载失败')
      this.setData({ loading: false })
    }
  },

  goDetail(event: { currentTarget: { dataset: { id: string } } }) {
    wx.navigateTo({ url: `/pages/aftersale-detail/aftersale-detail?id=${event.currentTarget.dataset.id}` })
  }
})
