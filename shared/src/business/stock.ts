import { ERROR_CODE } from '../constants/errorCode'
import type { Product } from '../types/product'
import { BusinessError } from '../utils/errors'
import { assertPositiveInteger } from '../utils/validator'

export function deductStock(product: Product, specId: string, quantity: number): Product {
  assertPositiveInteger(quantity, 'quantity')
  const spec = product.specs.find((item) => item.specId === specId)
  if (!spec) {
    throw new BusinessError(ERROR_CODE.NOT_FOUND, '规格不存在')
  }
  if (spec.stock < quantity) {
    throw new BusinessError(ERROR_CODE.OUT_OF_STOCK, '库存不足')
  }
  const nextSpecs = product.specs.map((item) =>
    item.specId === specId ? { ...item, stock: item.stock - quantity } : item
  )
  const nextStatus = nextSpecs.every((item) => item.stock <= 0) ? 'sold_out' : product.status
  return { ...product, specs: nextSpecs, status: nextStatus, updatedAt: new Date().toISOString() }
}

export function releaseStock(product: Product, specId: string, quantity: number): Product {
  assertPositiveInteger(quantity, 'quantity')
  const spec = product.specs.find((item) => item.specId === specId)
  if (!spec) {
    throw new BusinessError(ERROR_CODE.NOT_FOUND, '规格不存在')
  }
  const nextSpecs = product.specs.map((item) =>
    item.specId === specId ? { ...item, stock: item.stock + quantity } : item
  )
  const nextStatus = product.status === 'sold_out' ? 'on_sale' : product.status
  return { ...product, specs: nextSpecs, status: nextStatus, updatedAt: new Date().toISOString() }
}
