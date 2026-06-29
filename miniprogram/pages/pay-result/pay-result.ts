import { APP_MODE, isMockAppMode } from '../../config/env'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'

type Phase = 'success' | 'processing' | 'timeout' | 'fail' | 'cancel'

const PHASE_COPY: Record<Phase, { title: string; desc: string; symbol: string }> = {
  success: {
    title: '支付成功',
    desc: '订单已进入待发货，果园会尽快安排采摘和发货。',
    symbol: '✓'
  },
  processing: {
    title: '支付处理中',
    desc: '已发起支付，正在等待微信服务端回调确认到账，请稍候……',
    symbol: '…'
  },
  timeout: {
    title: '支付确认超时',
    desc: '暂未收到最终到账结果。如已扣款请勿重复支付，可在我的订单查看最新状态。',
    symbol: '!'
  },
  fail: {
    title: '支付失败',
    desc: '订单仍为待支付，可在我的订单中继续支付。',
    symbol: '!'
  },
  cancel: {
    title: '已取消支付',
    desc: '订单仍为待支付，可继续支付或取消订单。',
    symbol: '!'
  }
}

const POLL_INTERVAL_MS = 2500
const MAX_POLLS = 8

Page({
  data: {
    phase: 'success' as Phase,
    title: '',
    desc: '',
    symbol: '✓',
    orderId: '',
    polling: false
  },

  // 轮询定时器句柄，保存在页面实例上，无需进入 setData
  pollTimer: null as ReturnType<typeof setTimeout> | null,

  onLoad(query: { status?: string; orderId?: string }) {
    const rawStatus = query.status || 'success'
    const orderId = query.orderId || ''
    const mock = isMockAppMode(APP_MODE)
    // cloud / prod：前端 wx.requestPayment 成功仅代表调起成功，必须以服务端回调为最终支付状态来源，
    // 因此进入“支付处理中”并轮询订单；mock / local：可直接以支付结果为准。
    const phase: Phase = !mock && rawStatus === 'success' ? 'processing' : (rawStatus as Phase)
    this.applyPhase(phase, orderId)
    if (phase === 'processing') {
      this.startPolling(orderId)
    }
  },

  onUnload() {
    this.stopPolling()
  },

  applyPhase(phase: Phase, orderId?: string) {
    const copy = PHASE_COPY[phase] || PHASE_COPY.success
    this.setData({
      phase,
      title: copy.title,
      desc: copy.desc,
      symbol: copy.symbol,
      orderId: orderId ?? this.data.orderId
    })
  },

  startPolling(orderId: string) {
    this.stopPolling()
    this.setData({ polling: true })
    let attempts = 0
    const tick = async () => {
      attempts += 1
      try {
        const order = await api.getOrderDetail(orderId, await ensureOpenid())
        // 订单已脱离待支付（已支付 / 已取消 / 进入后续流程），即视为收到回调结果。
        if (order.payStatus === 'paid' || order.status !== 'pending_payment') {
          this.stopPolling()
          this.applyPhase(order.payStatus === 'paid' ? 'success' : 'timeout')
          return
        }
      } catch {
        // 网络异常忽略，继续轮询直到达到上限。
      }
      if (attempts >= MAX_POLLS) {
        this.stopPolling()
        this.applyPhase('timeout')
        return
      }
      this.pollTimer = setTimeout(tick, POLL_INTERVAL_MS)
    }
    this.pollTimer = setTimeout(tick, POLL_INTERVAL_MS)
  },

  stopPolling() {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
    if (this.data.polling) {
      this.setData({ polling: false })
    }
  },

  viewOrder() {
    const orderId = this.data.orderId as string
    if (!orderId) {
      wx.switchTab({ url: '/pages/orders/orders' })
      return
    }
    wx.redirectTo({ url: `/pages/order-detail/order-detail?id=${orderId}` })
  },

  backHome() {
    wx.switchTab({ url: '/pages/home/home' })
  }
})
