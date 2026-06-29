import type { AftersaleImage, AftersaleReason, Order } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { toast } from '../../utils/ui'

const shippedReasons: Array<{ label: string; value: AftersaleReason }> = [
  { label: '坏果', value: 'bad_fruit' },
  { label: '少件', value: 'missing' },
  { label: '重量不足', value: 'weight_shortage' },
  { label: '包装破损', value: 'package_broken' },
  { label: '物流延误', value: 'delivery_delay' },
  { label: '其他', value: 'other' }
]

const beforeShipReasons: Array<{ label: string; value: AftersaleReason }> = [
  { label: '未发货退款', value: 'refund_before_ship' }
]

function fileNameFromPath(path: string, index: number): string {
  const clean = path.split('?')[0]
  const name = clean.split('/').pop()
  return name || `aftersale-${Date.now()}-${index + 1}.jpg`
}

function readFileAsBase64(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath: path,
      encoding: 'base64',
      success(result) {
        resolve(String(result.data))
      },
      fail(error) {
        reject(new Error(error.errMsg || '图片读取失败'))
      }
    })
  })
}

function mockEvidenceImage(): AftersaleImage {
  const timestamp = Date.now()
  return {
    id: `local_evidence_${timestamp}`,
    url: '/assets/images/aftersale-policy.jpg',
    thumbnailUrl: '/assets/images/aftersale-policy.jpg',
    name: '售后凭证示例',
    mimeType: 'image/jpeg',
    createdAt: new Date(timestamp).toISOString()
  }
}

Page({
  data: {
    orderId: '',
    order: null as Order | null,
    reasons: shippedReasons,
    reason: 'bad_fruit' as AftersaleReason,
    description: '',
    images: [] as AftersaleImage[],
    submitting: false
  },

  async onLoad(query: { orderId?: string }) {
    this.setData({ orderId: query.orderId || '' })
    try {
      const order = await api.getOrderDetail(query.orderId || '', await ensureOpenid())
      const reasons = order.status === 'pending_delivery' ? beforeShipReasons : shippedReasons
      this.setData({ order, reasons, reason: reasons[0].value })
    } catch (error) {
      toast(error instanceof Error ? error.message : '订单加载失败')
    }
  },

  selectReason(event: { currentTarget: { dataset: { value: AftersaleReason } } }) {
    this.setData({ reason: event.currentTarget.dataset.value })
  },

  onDescriptionInput(event: { detail: { value: string } }) {
    this.setData({ description: event.detail.value })
  },

  chooseImage() {
    const current = this.data.images as AftersaleImage[]
    if (current.length >= 3) {
      toast('最多上传 3 张图片')
      return
    }
    if (!wx.chooseMedia) {
      this.setData({ images: [...current, mockEvidenceImage()] })
      return
    }
    wx.chooseMedia({
      count: 3 - current.length,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (result) => {
        try {
          const uploaded: AftersaleImage[] = []
          for (const [index, item] of result.tempFiles.entries()) {
            const base64 = await readFileAsBase64(item.tempFilePath)
            uploaded.push(
              await api.uploadAftersaleImage({
                filename: fileNameFromPath(item.tempFilePath, index),
                contentType: 'image/jpeg',
                base64
              })
            )
          }
          this.setData({ images: [...(this.data.images as AftersaleImage[]), ...uploaded].slice(0, 3) })
        } catch (error) {
          toast(error instanceof Error ? error.message : '图片上传失败')
        }
      },
      fail: () => {
        toast('未选择图片')
      }
    })
  },

  previewImage(event: { currentTarget: { dataset: { url: string } } }) {
    const urls = (this.data.images as AftersaleImage[]).map((image) => image.url)
    wx.previewImage({ urls, current: event.currentTarget.dataset.url })
  },

  removeImage(event: { currentTarget: { dataset: { id: string } } }) {
    const images = (this.data.images as AftersaleImage[]).filter(
      (image) => image.id !== event.currentTarget.dataset.id
    )
    this.setData({ images })
  },

  async submit() {
    if (this.data.submitting) return
    const description = String(this.data.description || '').trim()
    if (!description) {
      toast('请填写问题描述')
      return
    }
    try {
      this.setData({ submitting: true })
      await api.applyAftersale({
        openid: await ensureOpenid(),
        orderId: this.data.orderId as string,
        reason: this.data.reason as AftersaleReason,
        description,
        images: this.data.images as AftersaleImage[]
      })
      toast('已提交售后', 'success')
      wx.navigateBack()
    } catch (error) {
      toast(error instanceof Error ? error.message : '提交失败')
    } finally {
      this.setData({ submitting: false })
    }
  }
})
