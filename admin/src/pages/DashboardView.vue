<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { adminApi } from '../api'
import { money } from '../utils/format'

const props = defineProps<{ token: string }>()

const metrics = ref({
  todayOrders: 0,
  pendingPayment: 0,
  pendingDelivery: 0,
  pendingReceipt: 0,
  pendingAftersale: 0,
  completedOrders: 0,
  onSaleProducts: 0,
  lowStockThreshold: 10,
  lowStockProducts: [] as Array<{ id: string; name: string; stock: number }>,
  totalSalesAmount: 0,
  avgOrderValue: 0,
  refundedAmount: 0,
  chart: [] as Array<{ date: string; orders: number; salesAmount: number }>,
  conversion: { carts: 0, paidOrders: 0 }
})
const error = ref('')

async function load() {
  try {
    metrics.value = await adminApi.dashboard(props.token)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败'
  }
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-head">
      <h1 class="page-title">仪表盘</h1>
      <button class="btn secondary" type="button" @click="load">刷新</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="grid cols-4">
      <div class="card metric"><span>今日订单</span><strong>{{ metrics.todayOrders }}</strong></div>
      <div class="card metric"><span>待支付</span><strong>{{ metrics.pendingPayment }}</strong></div>
      <div class="card metric"><span>待发货</span><strong>{{ metrics.pendingDelivery }}</strong></div>
      <div class="card metric"><span>待收货</span><strong>{{ metrics.pendingReceipt }}</strong></div>
    </div>
    <div class="dashboard-grid">
      <div class="panel">
        <span class="muted">累计销售额（已支付）</span>
        <h2>{{ money(metrics.totalSalesAmount) }}</h2>
        <div class="metric-row">
          <span>已支付订单 <strong>{{ metrics.conversion.paidOrders }}</strong></span>
          <span>客单价 <strong>{{ money(metrics.avgOrderValue) }}</strong></span>
          <span>累计退款 <strong>{{ money(metrics.refundedAmount) }}</strong></span>
        </div>
        <p class="muted">当前上架商品 {{ metrics.onSaleProducts }} 个 · 已完成订单 {{ metrics.completedOrders }} 单</p>
      </div>
      <div class="panel">
        <div class="page-head compact-head">
          <h2>低库存提醒（≤{{ metrics.lowStockThreshold }} 件）</h2>
        </div>
        <div v-if="metrics.lowStockProducts.length === 0" class="muted">暂无低库存商品</div>
        <div v-for="product in metrics.lowStockProducts" :key="product.id" class="stock-line">
          <strong>{{ product.name }}</strong>
          <span :class="{ dangerText: product.stock === 0, warnText: product.stock > 0 }">{{ product.stock }} 件</span>
        </div>
      </div>
    </div>
    <div class="dashboard-grid">
      <div class="panel">
        <div class="page-head compact-head">
          <h2>近 7 天销售</h2>
        </div>
        <div class="chart-bars">
          <div v-for="day in metrics.chart" :key="day.date" class="bar-line">
            <span>{{ day.date.slice(5) }}</span>
            <div><i :style="{ width: `${Math.min(100, day.salesAmount / 50)}%` }"></i></div>
            <strong>{{ money(day.salesAmount) }}</strong>
          </div>
        </div>
      </div>
      <div class="panel">
        <div class="page-head compact-head">
          <h2>订单概览</h2>
        </div>
        <div class="funnel">
          <div><span>待支付</span><strong>{{ metrics.pendingPayment }}</strong></div>
          <div><span>待发货</span><strong>{{ metrics.pendingDelivery }}</strong></div>
          <div><span>待收货</span><strong>{{ metrics.pendingReceipt }}</strong></div>
          <div><span>已完成</span><strong>{{ metrics.completedOrders }}</strong></div>
          <div><span>售后待处理</span><strong>{{ metrics.pendingAftersale }}</strong></div>
        </div>
        <p class="muted note">说明：本看板仅展示基于订单、销售额、库存等真实可计算指标；访问量/转化率等需接入埋点后另行统计，本版本不伪造。</p>
      </div>
    </div>
  </section>
</template>
