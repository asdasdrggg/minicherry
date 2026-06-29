import type { Aftersale } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { aftersaleReason, aftersaleStatus, dateText, money } from '../../utils/format'
import { toast } from '../../utils/ui'

type AftersaleDetailView = Aftersale & {
  statusText: string
  reasonText: string
  refundAmountText: string
  createdAtText: string
  updatedAtText: string
}

function toView(item: Aftersale): AftersaleDetailView {
  return {
    ...item,
    statusText: aftersaleStatus(item.status),
    reasonText: aftersaleReason(item.reason),
    refundAmountText: item.refundAmount !== undefined ? money(item.refundAmount) : '-',
    createdAtText: dateText(item.createdAt),
    updatedAtText: dateText(item.updatedAt)
  }
}

Page({
  data: {
    id: '',
    aftersale: null as AftersaleDetailView | null
  },

  async onLoad(query: { id?: string }) {
    this.setData({ id: query.id || '' })
    await this.loadDetail()
  },

  async loadDetail() {
    try {
      const list = await api.getMyAftersales(await ensureOpenid())
      const aftersale = list.find((item) => item.id === this.data.id)
      if (!aftersale) throw new Error('售后单不存在')
      this.setData({ aftersale: toView(aftersale) })
    } catch (error) {
      toast(error instanceof Error ? error.message : '售后详情加载失败')
    }
  },

  previewImage(event: { currentTarget: { dataset: { url: string } } }) {
    const aftersale = this.data.aftersale as AftersaleDetailView | null
    if (!aftersale) return
    wx.previewImage({
      current: event.currentTarget.dataset.url,
      urls: aftersale.images.map((image) => image.url)
    })
  }
})
