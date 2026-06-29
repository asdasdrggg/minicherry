import { ERROR_CODE } from '../constants/errorCode'
import type { OrderAddress } from '../types/order'
import { BusinessError } from './errors'

export function assertPositiveInteger(value: number, field: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, `${field} 必须是正整数`)
  }
}

export function assertOrderAddress(address: OrderAddress): void {
  const required: Array<keyof OrderAddress> = [
    'name',
    'phone',
    'province',
    'city',
    'district',
    'detail'
  ]
  for (const field of required) {
    if (!address[field]?.trim()) {
      throw new BusinessError(ERROR_CODE.INVALID_INPUT, `收货地址缺少 ${field}`)
    }
  }
  if (!/^1\d{10}$/.test(address.phone)) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, '手机号格式不正确')
  }
}
