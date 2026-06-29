<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AdminSession } from '@cherry/shared'
import LoginView from './pages/LoginView.vue'
import DashboardView from './pages/DashboardView.vue'
import ProductsView from './pages/ProductsView.vue'
import OrdersView from './pages/OrdersView.vue'
import AftersalesView from './pages/AftersalesView.vue'
import SettingsView from './pages/SettingsView.vue'
import LogsView from './pages/LogsView.vue'

type PageKey = 'dashboard' | 'products' | 'orders' | 'aftersales' | 'settings' | 'logs'

const nav: Array<{ key: PageKey; label: string }> = [
  { key: 'dashboard', label: '仪表盘' },
  { key: 'products', label: '商品管理' },
  { key: 'orders', label: '订单管理' },
  { key: 'aftersales', label: '售后管理' },
  { key: 'settings', label: '店铺设置' },
  { key: 'logs', label: '操作日志' }
]

const savedSession = window.localStorage.getItem('cherry-shop-admin-session')
const session = ref<AdminSession | null>(savedSession ? JSON.parse(savedSession) : null)
const active = ref<PageKey>('dashboard')
const token = computed(() => session.value?.token || '')

function handleLogin(nextSession: AdminSession) {
  session.value = nextSession
  window.localStorage.setItem('cherry-shop-admin-session', JSON.stringify(nextSession))
}

function logout() {
  session.value = null
  window.localStorage.removeItem('cherry-shop-admin-session')
}
</script>

<template>
  <LoginView v-if="!session" @login="handleLogin" />
  <div v-else class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="mark">汉</span>
        <div>
          <strong>汉源水果特产专卖</strong>
          <small>管理后台</small>
        </div>
      </div>
      <button
        v-for="item in nav"
        :key="item.key"
        class="nav-item"
        :class="{ active: active === item.key }"
        type="button"
        @click="active = item.key"
      >
        {{ item.label }}
      </button>
      <button class="logout" type="button" @click="logout">退出登录</button>
    </aside>

    <main class="workspace">
      <DashboardView v-if="active === 'dashboard'" :token="token" />
      <ProductsView v-else-if="active === 'products'" :token="token" />
      <OrdersView v-else-if="active === 'orders'" :token="token" />
      <AftersalesView v-else-if="active === 'aftersales'" :token="token" />
      <SettingsView v-else-if="active === 'settings'" :token="token" />
      <LogsView v-else :token="token" />
    </main>
  </div>
</template>
