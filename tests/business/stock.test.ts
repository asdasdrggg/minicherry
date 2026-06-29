import { describe, expect, it } from 'vitest'
import { deductStock, mockProducts, releaseStock } from '../../shared/src'

describe('stock', () => {
  it('deducts stock when inventory is enough', () => {
    const product = deductStock(mockProducts[0], 'spec_cherry_2j_2jin', 3)
    expect(product.specs.find((item) => item.specId === 'spec_cherry_2j_2jin')?.stock).toBe(45)
  })

  it('rejects out of stock and never creates negative stock', () => {
    expect(() => deductStock(mockProducts[0], 'spec_cherry_2j_2jin', 999)).toThrow('库存不足')
  })

  it('releases stock after order cancellation', () => {
    const deducted = deductStock(mockProducts[0], 'spec_cherry_2j_2jin', 2)
    const released = releaseStock(deducted, 'spec_cherry_2j_2jin', 2)
    expect(released.specs.find((item) => item.specId === 'spec_cherry_2j_2jin')?.stock).toBe(48)
  })
})
