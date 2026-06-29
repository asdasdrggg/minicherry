import { ERROR_CODE } from '../constants/errorCode'
import { BusinessError } from './errors'

export function assertCentAmount(value: number, field = 'amount'): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, `${field} 必须是非负整数分`)
  }
}

export function multiplyMoney(unitPriceCents: number, quantity: number): number {
  assertCentAmount(unitPriceCents, 'unitPriceCents')
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, 'quantity 必须是正整数')
  }
  return unitPriceCents * quantity
}

export function addMoney(...amounts: number[]): number {
  amounts.forEach((amount, index) => assertCentAmount(amount, `amount[${index}]`))
  return amounts.reduce((sum, amount) => sum + amount, 0)
}

export function subtractMoney(amount: number, discount: number): number {
  assertCentAmount(amount, 'amount')
  assertCentAmount(discount, 'discount')
  return Math.max(0, amount - discount)
}

export function formatMoney(amount: number): string {
  assertCentAmount(amount)
  const yuan = Math.floor(amount / 100)
  const cents = `${amount % 100}`.padStart(2, '0')
  return `¥${yuan}.${cents}`
}
