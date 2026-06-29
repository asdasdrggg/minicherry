import type { Address, OrderAddress } from '../../shared/src/index'
import { api } from '../../services/api'
import { ensureOpenid } from '../../utils/auth'
import { toast } from '../../utils/ui'

const emptyAddress: OrderAddress = {
  name: '',
  phone: '',
  province: '',
  city: '',
  district: '',
  detail: ''
}

function validate(address: OrderAddress): string {
  if (!address.name.trim()) return '请填写收货人'
  if (!/^1\d{10}$/.test(address.phone.trim())) return '手机号格式不正确'
  if (!address.province.trim() || !address.city.trim() || !address.district.trim()) return '请填写省市区'
  if (!address.detail.trim()) return '请填写详细地址'
  return ''
}

Page({
  data: {
    id: '',
    address: emptyAddress,
    isDefault: false,
    saving: false
  },

  async onLoad(query: { id?: string }) {
    if (!query.id) return
    const addresses = await api.listAddresses(await ensureOpenid())
    const address = addresses.find((item) => item.id === query.id)
    if (!address) {
      toast('地址不存在')
      return
    }
    this.setData({ id: address.id, address, isDefault: address.isDefault })
  },

  onInput(event: { currentTarget: { dataset: { field: string } }; detail: { value: string } }) {
    this.setData({ [`address.${event.currentTarget.dataset.field}`]: event.detail.value })
  },

  toggleDefault(event: { detail: { value: boolean } }) {
    this.setData({ isDefault: event.detail.value })
  },

  chooseWxAddress() {
    if (!wx.chooseAddress) {
      toast('当前环境不支持微信地址，请手动填写')
      return
    }
    wx.chooseAddress({
      success: (result) => {
        this.setData({
          address: {
            name: result.userName,
            phone: result.telNumber,
            province: result.provinceName,
            city: result.cityName,
            district: result.countyName,
            detail: result.detailInfo
          }
        })
      },
      fail: () => toast('未选择微信地址')
    })
  },

  async save() {
    if (this.data.saving) return
    const address = this.data.address as OrderAddress
    const error = validate(address)
    if (error) {
      toast(error)
      return
    }
    try {
      this.setData({ saving: true })
      await api.saveAddress({
        ...(address as Address),
        id: this.data.id as string | undefined,
        openid: await ensureOpenid(),
        isDefault: this.data.isDefault as boolean
      })
      toast('已保存', 'success')
      wx.navigateBack()
    } catch (err) {
      toast(err instanceof Error ? err.message : '保存失败')
    } finally {
      this.setData({ saving: false })
    }
  }
})
