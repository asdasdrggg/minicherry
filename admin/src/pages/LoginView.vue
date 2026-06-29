<script setup lang="ts">
import { ref } from 'vue'
import type { AdminSession } from '@cherry/shared'
import { adminApi } from '../api'

const emit = defineEmits<{ login: [session: AdminSession] }>()

const username = ref('admin')
const password = ref('cherry2026')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const session = await adminApi.login({ username: username.value, password: password.value })
    emit('login', session as AdminSession)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-panel">
      <div class="mark">汉</div>
      <h1>汉源水果特产专卖管理后台</h1>
      <p>本地演示管理员账号已预填，可管理商品、订单、发货和售后。</p>
      <label>
        管理员账号
        <input v-model="username" autocomplete="username" />
      </label>
      <label>
        密码
        <input v-model="password" autocomplete="current-password" type="password" />
      </label>
      <button class="btn" type="button" :disabled="loading" @click="submit">
        {{ loading ? '登录中' : '登录' }}
      </button>
      <p v-if="error" class="error">{{ error }}</p>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.login-panel {
  width: min(420px, 100%);
  padding: 32px;
  background: #ffffff;
  border: 1px solid #eeeeee;
  border-radius: 8px;
}

h1 {
  margin: 16px 0 8px;
  font-size: 26px;
}

p {
  color: #666666;
}

label {
  display: grid;
  gap: 8px;
  margin: 16px 0;
  color: #555555;
}

.btn {
  width: 100%;
  margin-top: 8px;
}
</style>
