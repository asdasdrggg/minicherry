<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { Aftersale, AftersaleResolution, AftersaleStatus, Order } from '@cherry/shared'
import { adminApi } from '../api'
import { aftersaleReason, aftersaleStatus, dateText, imageUrl, money, orderItemSummary } from '../utils/format'

const props = defineProps<{ token: string }>()

type ReviewAction = 'reject' | 'partial_refund' | 'full_refund' | 'reship' | 'complete_reship'

const list = ref<Aftersale[]>([])
const orders = ref<Order[]>([])
const error = ref('')
const previewUrl = ref('')
const reviewing = ref<Aftersale | null>(null)
const action = ref<ReviewAction>('partial_refund')
const form = reactive({
  adminRemark: '',
  rejectReason: '',
  refundAmount: 0,
  company: '顺丰速运',
  trackingNo: ''
})

const resolutionLabel = {
  none: '未处理',
  reject: '驳回',
  partial_refund: '部分退款',
  full_refund: '全额退款',
  reship: '补发'
}

async function load() {
  error.value = ''
  try {
    const [nextList, nextOrders] = await Promise.all([
      adminApi.aftersales(props.token),
      adminApi.orders(props.token, { status: 'all' })
    ])
    list.value = nextList
    orders.value = nextOrders
  } catch (err) {
    error.value = err instanceof Error ? err.message : '售后加载失败'
  }
}

function orderOf(item: Aftersale): Order | undefined {
  return orders.value.find((order) => order.id === item.orderId)
}

function orderProductName(item: Aftersale): string {
  const order = orderOf(item)
  return order ? orderItemSummary(order) : '-'
}

function orderPayText(item: Aftersale): string {
  const order = orderOf(item)
  return order ? money(order.payAmount) : '-'
}

function openReview(item: Aftersale, nextAction: ReviewAction) {
  const order = orderOf(item)
  reviewing.value = item
  action.value = nextAction
  form.adminRemark = item.adminRemark || ''
  form.rejectReason = item.rejectReason || ''
  form.refundAmount =
    nextAction === 'full_refund' ? order?.payAmount || item.refundAmount || 0 : item.refundAmount || 0
  form.company = item.reshipInfo?.company || '顺丰速运'
  form.trackingNo = item.reshipInfo?.trackingNo || ''
}

function reviewTitle(): string {
  const labels: Record<ReviewAction, string> = {
    reject: '驳回售后',
    partial_refund: '部分退款',
    full_refund: '全额退款',
    reship: '安排补发',
    complete_reship: '完成补发'
  }
  return labels[action.value]
}

function statusForAction(nextAction: ReviewAction): AftersaleStatus {
  if (nextAction === 'reject') return 'rejected'
  if (nextAction === 'reship') return 'reshipping'
  if (nextAction === 'complete_reship') return 'completed'
  return 'refunded'
}

function resolutionForAction(nextAction: ReviewAction): AftersaleResolution {
  if (nextAction === 'reject') return 'reject'
  if (nextAction === 'partial_refund') return 'partial_refund'
  if (nextAction === 'full_refund') return 'full_refund'
  if (nextAction === 'reship' || nextAction === 'complete_reship') return 'reship'
  return 'none'
}

async function submitReview() {
  if (!reviewing.value) return
  error.value = ''
  if (action.value === 'reject' && !form.rejectReason.trim()) {
    error.value = '驳回售后必须填写原因'
    return
  }
  if ((action.value === 'partial_refund' || action.value === 'full_refund') && form.refundAmount <= 0) {
    error.value = '退款金额必须大于 0'
    return
  }
  if (action.value === 'reship' && (!form.company.trim() || !form.trackingNo.trim())) {
    error.value = '补发必须填写快递公司和单号'
    return
  }
  try {
    await adminApi.updateAftersale(props.token, {
      id: reviewing.value.id,
      status: statusForAction(action.value),
      resolution: resolutionForAction(action.value),
      adminRemark: form.adminRemark,
      rejectReason: form.rejectReason,
      refundAmount:
        action.value === 'partial_refund' || action.value === 'full_refund' ? form.refundAmount : undefined,
      reshipInfo:
        action.value === 'reship' ? { company: form.company, trackingNo: form.trackingNo } : undefined,
      operator: 'admin'
    })
    reviewing.value = null
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '处理失败'
  }
}

function canHandle(item: Aftersale): boolean {
  return item.status === 'pending' || item.status === 'reshipping'
}

onMounted(load)
</script>

<template>
  <section class="admin-page">
    <div class="page-head">
      <div>
        <h1 class="page-title">售后管理</h1>
        <p class="page-desc">查看售后证据图，按驳回、退款或补发流程处理并保留操作记录。</p>
      </div>
      <button class="btn secondary" type="button" @click="load">刷新</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <div class="panel table-wrap">
      <table class="table aftersale-table">
        <thead>
          <tr>
            <th>售后单</th>
            <th>订单/商品</th>
            <th>原因与描述</th>
            <th>证据图</th>
            <th>状态</th>
            <th>处理结果</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in list" :key="item.id">
            <td>
              <strong>{{ item.aftersaleNo }}</strong>
              <div class="muted">{{ dateText(item.createdAt) }}</div>
            </td>
            <td>
              <strong>{{ item.orderNo }}</strong>
              <div class="muted">{{ orderProductName(item) }}</div>
              <div class="muted">{{ orderPayText(item) }}</div>
            </td>
            <td>
              <div>{{ aftersaleReason(item.reason) }}</div>
              <div class="muted clamp">{{ item.description }}</div>
            </td>
            <td>
              <div class="evidence-grid">
                <button
                  v-for="image in item.images"
                  :key="image.id"
                  class="evidence"
                  type="button"
                  @click="previewUrl = imageUrl(image.url)"
                >
                  <img :src="imageUrl(image.thumbnailUrl)" :alt="image.name" />
                </button>
                <span v-if="item.images.length === 0" class="muted">-</span>
              </div>
            </td>
            <td><span class="status">{{ aftersaleStatus(item.status) }}</span></td>
            <td>
              <div>{{ resolutionLabel[item.resolution || 'none'] }}</div>
              <div class="muted">退款：{{ item.refundAmount !== undefined ? money(item.refundAmount) : '-' }}</div>
              <div class="muted">备注：{{ item.adminRemark || item.rejectReason || '-' }}</div>
            </td>
            <td>
              <div class="actions">
                <button v-if="item.status === 'pending'" class="btn plain" type="button" @click="openReview(item, 'reject')">驳回</button>
                <button v-if="item.status === 'pending'" class="btn secondary" type="button" @click="openReview(item, 'partial_refund')">部分退款</button>
                <button v-if="item.status === 'pending'" class="btn secondary" type="button" @click="openReview(item, 'full_refund')">全额退款</button>
                <button v-if="item.status === 'pending'" class="btn plain" type="button" @click="openReview(item, 'reship')">补发</button>
                <button v-if="item.status === 'reshipping'" class="btn" type="button" @click="openReview(item, 'complete_reship')">补发完成</button>
                <span v-if="!canHandle(item)" class="muted">已处理</span>
              </div>
            </td>
          </tr>
          <tr v-if="list.length === 0">
            <td colspan="7" class="empty-row">暂无售后申请</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="reviewing" class="modal-layer form-modal">
      <form class="modal-card" @submit.prevent="submitReview">
        <div class="page-head compact-head">
          <h2>{{ reviewTitle() }}</h2>
          <button class="btn plain" type="button" @click="reviewing = null">关闭</button>
        </div>
        <p class="muted">{{ reviewing.aftersaleNo }} · {{ aftersaleReason(reviewing.reason) }}</p>
        <div class="form-grid one">
          <div v-if="action === 'reject'" class="field"><label>驳回原因</label><textarea v-model="form.rejectReason" required /></div>
          <div v-if="action === 'partial_refund' || action === 'full_refund'" class="field"><label>退款金额（分）</label><input v-model.number="form.refundAmount" type="number" min="1" required /></div>
          <div v-if="action === 'reship'" class="field"><label>补发快递公司</label><input v-model="form.company" required /></div>
          <div v-if="action === 'reship'" class="field"><label>补发物流单号</label><input v-model="form.trackingNo" required /></div>
          <div class="field"><label>处理备注</label><textarea v-model="form.adminRemark" placeholder="填写处理说明，用户端会展示" /></div>
        </div>
        <div class="drawer-actions">
          <button class="btn plain" type="button" @click="reviewing = null">取消</button>
          <button class="btn" type="submit">提交处理</button>
        </div>
      </form>
    </div>

    <div v-if="previewUrl" class="modal-layer" @click="previewUrl = ''">
      <img :src="previewUrl" alt="售后证据大图" />
    </div>
  </section>
</template>
