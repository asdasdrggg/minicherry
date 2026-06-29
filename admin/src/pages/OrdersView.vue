<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { Order, OrderStatus } from '@cherry/shared'
import { adminApi } from '../api'
import { dateText, imageUrl, money, orderItemSummary, orderLineItems, orderStatus, orderTotalQuantity } from '../utils/format'

const props = defineProps<{ token: string }>()
type FilterStatus = OrderStatus | 'all'

const tabs: Array<{ label: string; value: FilterStatus }> = [
  { label: '全部', value: 'all' },
  { label: '待支付', value: 'pending_payment' },
  { label: '待发货', value: 'pending_delivery' },
  { label: '待收货', value: 'pending_receipt' },
  { label: '已完成', value: 'completed' },
  { label: '售后中', value: 'aftersale' },
  { label: '已取消', value: 'cancelled' }
]

const filter = reactive({ status: 'all' as FilterStatus, orderNo: '', phone: '', productKeyword: '', hasAftersale: false })
const orders = ref<Order[]>([])
const selectedOrder = ref<Order | null>(null)
const shippingOrder = ref<Order | null>(null)
const error = ref('')
const shipForm = reactive({ company: '顺丰速运', trackingNo: '', adminRemark: '' })

async function load() {
  error.value = ''
  try {
    orders.value = await adminApi.orders(props.token, { ...filter })
    if (selectedOrder.value) {
      selectedOrder.value = orders.value.find((item) => item.id === selectedOrder.value?.id) || null
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '订单加载失败'
  }
}

async function switchTab(status: FilterStatus) {
  filter.status = status
  await load()
}

async function viewDetail(order: Order) {
  error.value = ''
  try {
    selectedOrder.value = await adminApi.order(props.token, order.id)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '订单详情加载失败'
  }
}

function openShip(order: Order) {
  shippingOrder.value = order
  shipForm.company = order.deliveryInfo?.company || '顺丰速运'
  shipForm.trackingNo = order.deliveryInfo?.trackingNo || ''
  shipForm.adminRemark = order.adminRemark || ''
}

async function submitShip() {
  if (!shippingOrder.value) return
  error.value = ''
  try {
    await adminApi.shipOrder(props.token, shippingOrder.value.id, { ...shipForm })
    shippingOrder.value = null
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '发货失败'
  }
}

async function complete(order: Order) {
  if (!window.confirm(`确认将订单 ${order.orderNo} 标记为已完成吗？`)) return
  error.value = ''
  try {
    await adminApi.completeOrder(props.token, order.id, order.adminRemark)
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '标记完成失败'
  }
}

function addressText(order: Order): string {
  return `${order.address.province}${order.address.city}${order.address.district}${order.address.detail}`
}

function copyAddress(order: Order) {
  const text = `${order.address.name} ${order.address.phone} ${addressText(order)}`
  navigator.clipboard?.writeText(text)
}

function exportCsv() {
  const header = ['订单号', '商品明细', '总件数', '收货人', '手机号', '地址', '实付金额', '状态']
  const rows = orders.value.map((order) => [
    order.orderNo,
    orderItemSummary(order),
    String(orderTotalQuantity(order)),
    order.address.name,
    order.address.phone,
    addressText(order),
    money(order.payAmount),
    orderStatus(order.status)
  ])
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

onMounted(load)
</script>

<template>
  <section class="admin-page">
    <div class="page-head">
      <div>
        <h1 class="page-title">订单管理</h1>
        <p class="page-desc">订单、物流和备注集中在抽屉/弹窗内处理，表格只保留关键摘要。</p>
      </div>
      <div class="head-actions">
        <button class="btn secondary" type="button" @click="exportCsv">导出 CSV</button>
        <button class="btn secondary" type="button" @click="load">刷新</button>
      </div>
    </div>

    <div class="panel order-filter">
      <div class="tabs">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          class="tab-button"
          :class="{ active: filter.status === tab.value }"
          type="button"
          @click="switchTab(tab.value)"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="filter-row">
        <div class="field compact"><label>订单号</label><input v-model="filter.orderNo" placeholder="CH..." /></div>
        <div class="field compact"><label>手机号</label><input v-model="filter.phone" placeholder="收货人手机号" /></div>
        <div class="field compact"><label>商品</label><input v-model="filter.productKeyword" placeholder="商品名/规格" /></div>
        <label class="check-field"><input v-model="filter.hasAftersale" type="checkbox" /> 只看售后订单</label>
        <button class="btn" type="button" @click="load">筛选</button>
      </div>
    </div>

    <p v-if="error" class="error">{{ error }}</p>

    <div class="panel table-wrap">
      <table class="table order-table">
        <thead>
          <tr>
            <th>订单号</th>
            <th>商品摘要</th>
            <th>收货人</th>
            <th>金额</th>
            <th>状态</th>
            <th>下单时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>
              <strong>{{ order.orderNo }}</strong>
              <div class="muted">支付：{{ dateText(order.paidAt) }}</div>
            </td>
            <td>
              <div class="product-cell compact-cell">
                <img class="thumb small" :src="imageUrl(orderLineItems(order)[0]?.productSnapshot?.mainImage)" alt="" />
                <div class="cell-main">
                  <strong>{{ orderLineItems(order)[0]?.productSnapshot?.name }}</strong>
                  <span>{{ orderLineItems(order)[0]?.specSnapshot?.name }} · x{{ orderTotalQuantity(order) }} 件</span>
                  <span v-if="orderLineItems(order).length > 1" class="muted">共 {{ orderLineItems(order).length }} 种商品</span>
                </div>
              </div>
            </td>
            <td>
              <strong>{{ order.address.name }}</strong>
              <div class="muted">{{ order.address.phone }}</div>
              <div class="muted ellipsis">{{ addressText(order) }}</div>
            </td>
            <td>{{ money(order.payAmount) }}</td>
            <td><span class="status">{{ orderStatus(order.status) }}</span></td>
            <td>{{ dateText(order.createdAt) }}</td>
            <td>
              <div class="actions nowrap">
                <button class="btn plain" type="button" @click="viewDetail(order)">详情</button>
                <button v-if="order.status === 'pending_delivery'" class="btn secondary" type="button" @click="openShip(order)">发货</button>
                <button v-if="order.status === 'pending_receipt'" class="btn plain" type="button" @click="complete(order)">完成</button>
              </div>
            </td>
          </tr>
          <tr v-if="orders.length === 0">
            <td colspan="7" class="empty-row">暂无订单</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="selectedOrder" class="drawer-layer">
      <button class="drawer-mask" type="button" aria-label="关闭" @click="selectedOrder = null"></button>
      <aside class="drawer detail-drawer">
        <div class="drawer-head">
          <div>
            <h2>订单详情</h2>
            <p class="muted">{{ selectedOrder.orderNo }}</p>
          </div>
          <button class="btn plain" type="button" @click="selectedOrder = null">关闭</button>
        </div>

        <div class="detail-grid">
          <div><span class="muted">状态</span><strong>{{ orderStatus(selectedOrder.status) }}</strong></div>
          <div><span class="muted">实付</span><strong>{{ money(selectedOrder.payAmount) }}</strong></div>
          <div><span class="muted">收货人</span><strong>{{ selectedOrder.address.name }} {{ selectedOrder.address.phone }}</strong></div>
          <div><span class="muted">快递</span><strong>{{ selectedOrder.deliveryInfo?.company || '-' }}</strong></div>
          <div class="wide"><span class="muted">地址</span><strong>{{ addressText(selectedOrder) }}</strong><button class="btn plain mini" type="button" @click="copyAddress(selectedOrder)">复制地址</button></div>
          <div class="wide">
            <span class="muted">商品明细（共 {{ orderTotalQuantity(selectedOrder) }} 件）</span>
            <div class="item-list">
              <div v-for="(line, idx) in orderLineItems(selectedOrder)" :key="idx" class="item-row">
                <img class="thumb small" :src="imageUrl(line.productSnapshot?.mainImage)" alt="" />
                <div class="cell-main">
                  <strong>{{ line.productSnapshot?.name }}</strong>
                  <span>{{ line.specSnapshot?.name }} · x{{ line.quantity }}</span>
                  <span class="muted">{{ money(line.productAmount ?? 0) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div><span class="muted">单号</span><strong>{{ selectedOrder.deliveryInfo?.trackingNo || '-' }}</strong></div>
          <div><span class="muted">下单</span><strong>{{ dateText(selectedOrder.createdAt) }}</strong></div>
          <div><span class="muted">支付</span><strong>{{ dateText(selectedOrder.paidAt) }}</strong></div>
          <div><span class="muted">发货</span><strong>{{ dateText(selectedOrder.deliveredAt) }}</strong></div>
          <div><span class="muted">完成</span><strong>{{ dateText(selectedOrder.completedAt) }}</strong></div>
          <div class="wide"><span class="muted">买家留言</span><strong>{{ selectedOrder.buyerMessage || '-' }}</strong></div>
          <div class="wide"><span class="muted">管理员备注</span><strong>{{ selectedOrder.adminRemark || '-' }}</strong></div>
        </div>

        <div class="log-list" v-if="selectedOrder.logs?.length">
          <h3>操作记录</h3>
          <div v-for="log in selectedOrder.logs" :key="`${log.action}-${log.createdAt}`" class="log-item">
            <strong>{{ log.action }}</strong>
            <span>{{ log.operator }} · {{ dateText(log.createdAt) }}</span>
            <p>{{ log.remark || '-' }}</p>
          </div>
        </div>
      </aside>
    </div>

    <div v-if="shippingOrder" class="modal-layer form-modal">
      <form class="modal-card" @submit.prevent="submitShip">
        <div class="page-head compact-head">
          <h2>录入发货</h2>
          <button class="btn plain" type="button" @click="shippingOrder = null">关闭</button>
        </div>
        <p class="muted">{{ shippingOrder.orderNo }} · {{ shippingOrder.address.name }} {{ shippingOrder.address.phone }}</p>
        <div class="form-grid one">
          <div class="field"><label>快递公司</label><input v-model="shipForm.company" required /></div>
          <div class="field"><label>物流单号</label><input v-model="shipForm.trackingNo" required /></div>
          <div class="field"><label>管理员备注</label><textarea v-model="shipForm.adminRemark" /></div>
        </div>
        <div class="drawer-actions">
          <button class="btn plain" type="button" @click="shippingOrder = null">取消</button>
          <button class="btn" type="submit">标记发货</button>
        </div>
      </form>
    </div>
  </section>
</template>
