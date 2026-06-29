<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { ShopSettings } from '@cherry/shared'
import { adminApi } from '../api'

const props = defineProps<{ token: string }>()
const error = ref('')
const saved = ref('')
const form = reactive<ShopSettings>({
  announcement: '',
  customerService: '',
  deliveryRule: '',
  aftersaleRule: '',
  userAgreement: '',
  privacyPolicy: '',
  orchardIntro: '',
  homeBannerImage: '',
  homeBannerTitle: '',
  homeBannerLinkType: 'category',
  homeBannerLinkTarget: '',
  unavailableRegions: '',
  freightTemplate: '',
  batchNotice: '',
  debugMode: false
})

async function load() {
  error.value = ''
  try {
    Object.assign(form, await adminApi.getSettings(props.token))
  } catch (err) {
    error.value = err instanceof Error ? err.message : '设置加载失败'
  }
}

async function save() {
  error.value = ''
  saved.value = ''
  try {
    await adminApi.updateSettings(props.token, { ...form })
    saved.value = '已保存'
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败'
  }
}

onMounted(load)
</script>

<template>
  <section>
    <div class="page-head">
      <h1 class="page-title">设置</h1>
      <button class="btn secondary" type="button" @click="load">刷新</button>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="saved" class="muted">{{ saved }}</p>
    <form class="panel form-grid" @submit.prevent="save">
      <div class="field full"><label>首页公告</label><textarea v-model="form.announcement" /></div>
      <div class="field full"><label>客服信息</label><input v-model="form.customerService" /></div>
      <div class="field"><label>配送说明</label><textarea v-model="form.deliveryRule" /></div>
      <div class="field"><label>售后规则</label><textarea v-model="form.aftersaleRule" /></div>
      <div class="field"><label>用户协议</label><textarea v-model="form.userAgreement" /></div>
      <div class="field"><label>隐私政策</label><textarea v-model="form.privacyPolicy" /></div>
      <div class="field full"><label>关于果园</label><textarea v-model="form.orchardIntro" /></div>
      <div class="field full"><label>首页主 Banner 图片路径</label><input v-model="form.homeBannerImage" /></div>
      <div class="field"><label>首页主 Banner 标题</label><input v-model="form.homeBannerTitle" /></div>
      <div class="field">
        <label>首页主 Banner 跳转类型</label>
        <select v-model="form.homeBannerLinkType">
          <option value="category">分类</option>
          <option value="product">商品</option>
          <option value="policy">规则页</option>
          <option value="none">不跳转</option>
        </select>
      </div>
      <div class="field full"><label>首页主 Banner 跳转目标</label><input v-model="form.homeBannerLinkTarget" /></div>
      <div class="field"><label>配送不可达地区</label><textarea v-model="form.unavailableRegions" /></div>
      <div class="field"><label>运费模板</label><textarea v-model="form.freightTemplate" /></div>
      <div class="field full"><label>发货批次公告</label><textarea v-model="form.batchNotice" /></div>
      <label class="check-field"><input v-model="form.debugMode" type="checkbox" /> 开启调试模式提示</label>
      <button class="btn" type="submit">保存设置</button>
    </form>
  </section>
</template>
