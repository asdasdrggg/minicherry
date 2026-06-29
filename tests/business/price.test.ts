import { describe, expect, it } from 'vitest'
import { calculateOrderQuote, mockProducts } from '../../shared/src'

describe('price', () => {
  it('uses integer cents and includes freight', () => {
    const quote = calculateOrderQuote(mockProducts[0], {
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 2
    })

    expect(quote.productAmount).toBe(25600)
    expect(quote.freightAmount).toBe(1200)
    expect(quote.totalAmount).toBe(26800)
    expect(Number.isInteger(quote.payAmount)).toBe(true)
  })

  it('rejects invalid quantity', () => {
    expect(() =>
      calculateOrderQuote(mockProducts[0], {
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 0
      })
    ).toThrow('quantity')
  })

  it('applies freight rule and checks stock during quote (满减由优惠券驱动)', () => {
    const quote = calculateOrderQuote(mockProducts[2], {
      productId: 'prod_cherry_10jin',
      specId: 'spec_cherry_gift_10jin',
      quantity: 1
    })

    // 纯函数不再硬编码满 500 减 20；满减优惠由真实优惠券在服务层应用。
    expect(quote.discountAmount).toBe(0)
    expect(quote.payAmount).toBe(62800)
    expect(quote.promotions).not.toContain('满 500 减 20')

    expect(() =>
      calculateOrderQuote(mockProducts[2], {
        productId: 'prod_cherry_10jin',
        specId: 'spec_cherry_gift_10jin',
        quantity: 11
      })
    ).toThrow('每单最多购买 2 件')
  })
})
