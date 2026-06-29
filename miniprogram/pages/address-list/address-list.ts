import type { Address } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { confirm, toast } from '../../utils/ui'

const SELECTED_ADDRESS_KEY = 'cherry-shop-selected-address-id'

Page({
  data: {
    addresses: [] as Address[],
    selectable: false
  },

  noop() {},

  async onLoad(query: { select?: string }) {
    this.setData({ selectable: query.select === '1' })
  },

  async onShow() {
    await this.load()
  },

  async load() {
    try {
      this.setData({ addresses: await api.listAddresses(await ensureOpenid()) })
    } catch (error) {
      toast(error instanceof Error ? error.message : '地址加载失败')
    }
  },

  addAddress() {
    wx.navigateTo({ url: '/pages/address-edit/address-edit' })
  },

  editAddress(event: { currentTarget: { dataset: { id: string } } }) {
    wx.navigateTo({ url: `/pages/address-edit/address-edit?id=${event.currentTarget.dataset.id}` })
  },

  async setDefault(event: { currentTarget: { dataset: { id: string } } }) {
    await api.setDefaultAddress(await ensureOpenid(), event.currentTarget.dataset.id)
    toast('已设为默认', 'success')
    await this.load()
  },

  async deleteAddress(event: { currentTarget: { dataset: { id: string } } }) {
    const ok = await confirm('确定删除这个收货地址吗？')
    if (!ok) return
    await api.deleteAddress(await ensureOpenid(), event.currentTarget.dataset.id)
    await this.load()
  },

  chooseAddress(event: { currentTarget: { dataset: { id: string } } }) {
    if (!this.data.selectable) return
    wx.setStorageSync(SELECTED_ADDRESS_KEY, event.currentTarget.dataset.id)
    wx.navigateBack()
  }
})
