import type { OrderQuote, QuoteOrderInput } from '../types/api'
import type { Product, ProductSpec } from '../types/product'
import { ERROR_CODE } from '../constants/errorCode'
import { BusinessError } from '../utils/errors'
import { addMoney, multiplyMoney, subtractMoney } from '../utils/money'
import { assertPositiveInteger } from '../utils/validator'

function findSpec(product: Product, specId?: string): ProductSpec {
  const spec = product.specs.find((item) => item.specId === specId)
  if (!spec) {
    throw new BusinessError(ERROR_CODE.NOT_FOUND, '规格不存在')
  }
  return spec
}

export function calculateOrderQuote(product: Product, input: QuoteOrderInput): OrderQuote {
  const specId = input.specId ?? input.items?.[0]?.specId
  const quantity = input.quantity ?? input.items?.[0]?.quantity ?? 0
  assertPositiveInteger(quantity, 'quantity')
  const spec = findSpec(product, specId)
  if (spec.limitPerOrder && quantity > spec.limitPerOrder) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, `每单最多购买 ${spec.limitPerOrder} 件`)
  }
  if (spec.stock < quantity) {
    throw new BusinessError(ERROR_CODE.OUT_OF_STOCK, '库存不足')
  }
  const productAmount = multiplyMoney(spec.price, quantity)
  const freightAmount = productAmount >= 29800 ? 0 : spec.freight
  const promotions: string[] = []
  if (productAmount >= 29800 && spec.freight > 0) {
    promotions.push('满 298 包邮')
  }
  // 满减优惠由真实优惠券驱动（见 CherryShopService.calculateOrderQuoteForItems），
  // 纯函数层面默认无优惠，避免与服务端券逻辑重复计算。
  const discountAmount = 0
  const totalAmount = addMoney(productAmount, freightAmount)
  const payAmount = subtractMoney(totalAmount, discountAmount)
  return {
    productId: product.id,
    specId: spec.specId,
    quantity,
    items: [
      {
        productId: product.id,
        specId: spec.specId,
        productName: product.name,
        specName: spec.name,
        quantity,
        price: spec.price,
        productAmount,
        freightAmount,
        weightText: spec.weightText,
        batchName: spec.batchName,
        expectedShipDate: spec.expectedShipDate
      }
    ],
    totalQuantity: quantity,
    totalWeightText: spec.weightText,
    productAmount,
    freightAmount,
    discountAmount,
    totalAmount,
    payAmount,
    promotions
  }
}
