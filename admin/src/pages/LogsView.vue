<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { AuditLog } from '@cherry/shared'
import { adminApi } from '../api'
import { dateText } from '../utils/format'

const props = defineProps<{ token: string }>()
const logs = ref<AuditLog[]>([])
const error = ref('')

async function load() {
  error.value = ''
  try {
    logs.value = await adminApi.auditLogs(props.token)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '操作日志加载失败'
  }
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">操作日志</h1>
        <p class="muted">记录商品、库存、订单、支付、售后和退款等关键操作。</p>
      </div>
      <button class="btn secondary" type="button" @click="load">刷新</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="panel">
      <table class="table">
        <thead>
          <tr>
            <th>时间</th>
            <th>操作人</th>
            <th>动作</th>
            <th>对象</th>
            <th>说明</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id">
            <td>{{ dateText(log.createdAt) }}</td>
            <td>{{ log.operator }}</td>
            <td>{{ log.action }}</td>
            <td>{{ log.targetType }} / {{ log.targetId }}</td>
            <td>{{ log.remark || '-' }}</td>
          </tr>
          <tr v-if="logs.length === 0">
            <td colspan="5" class="empty-cell">暂无操作日志</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
