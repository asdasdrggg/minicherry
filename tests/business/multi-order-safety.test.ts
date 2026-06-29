import { describe, expect, it } from 'vitest'
import { CherryShopService, ERROR_CODE, MemoryStorageAdapter } from '../../shared/src'

const address = {
  name: '陈同学',
  phone: '13800000001',
  province: '四川省',
  city: '雅安市',
  district: '汉源县',
  detail: '富林镇果园路 6 号'
}

describe('multi item order and production safety rules', () => {
  it('checks out multiple cart items and releases all stock locks on cancel', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const before2j = await service.getProductDetail('prod_cherry_2jin')
    const before5j = await service.getProductDetail('prod_cherry_5jin')
    const stock2j = before2j.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock ?? 0
    const stock5j = before5j.specs.find((spec) => spec.specId === 'spec_cherry_2j_5jin')?.stock ?? 0

    await service.addCart({
      openid: 'mock_user_001',
      productId: 'prod_cherry_5jin',
      specId: 'spec_cherry_2j_5jin',
      quantity: 1
    })
    const cart = await service.listCart('mock_user_001')
    const selected = cart.items
      .filter((item) => item.checked && item.available)
      .map((item) => ({
        productId: item.productId,
        specId: item.specId,
        quantity: item.quantity,
        cartItemId: item.id
      }))

    const order = await service.createOrder({
      openid: 'mock_user_001',
      items: selected,
      address
    })

    expect(order.items).toHaveLength(2)
    expect(order.productAmount).toBe(42600)
    expect(order.freightAmount).toBe(0)
    expect(order.payAmount).toBe(42600)
    expect((await service.listCart('mock_user_001')).items).toHaveLength(0)

    const lockedState = await service.getState()
    expect(lockedState.stockLocks.filter((lock) => lock.orderId === order.id && lock.status === 'locked')).toHaveLength(2)

    await service.cancelOrder(order.id, 'mock_user_001')
    const after2j = await service.getProductDetail('prod_cherry_2jin')
    const after5j = await service.getProductDetail('prod_cherry_5jin')
    expect(after2j.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock).toBe(stock2j)
    expect(after5j.specs.find((spec) => spec.specId === 'spec_cherry_2j_5jin')?.stock).toBe(stock5j)

    const releasedState = await service.getState()
    const releasedLocks = releasedState.stockLocks.filter((lock) => lock.orderId === order.id)
    expect(releasedLocks.every((lock) => lock.status === 'released' && lock.releasedAt)).toBe(true)
  })

  it('rejects undeliverable addresses before stock is deducted', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const before = await service.getProductDetail('prod_cherry_2jin')
    const beforeStock = before.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock

    await expect(
      service.createOrder({
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 1,
        address: {
          ...address,
          province: '新疆维吾尔自治区',
          city: '乌鲁木齐市',
          district: '天山区'
        }
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.ADDRESS_UNDELIVERABLE })

    const after = await service.getProductDetail('prod_cherry_2jin')
    expect(after.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock).toBe(beforeStock)
  })

  it('returns the same order for duplicate clientRequestId without double deducting stock', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const before = await service.getProductDetail('prod_cherry_2jin')
    const beforeStock = before.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock ?? 0
    const input = {
      openid: 'mock_user_001',
      productId: 'prod_cherry_2jin',
      specId: 'spec_cherry_2j_2jin',
      quantity: 2,
      address,
      clientRequestId: 'checkout-20260616-001'
    }

    const first = await service.createOrder(input)
    const second = await service.createOrder(input)

    expect(second.id).toBe(first.id)
    expect(second.orderNo).toBe(first.orderNo)
    expect(second.clientRequestId).toBe(input.clientRequestId)
    const after = await service.getProductDetail('prod_cherry_2jin')
    expect(after.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock).toBe(beforeStock - 2)
    const state = await service.getState()
    expect(state.orders.filter((order) => order.clientRequestId === input.clientRequestId)).toHaveLength(1)
    expect(state.stockLocks.filter((lock) => lock.orderId === first.id)).toHaveLength(1)
  })

  it('validates mock upload file type, extension and size in shared service', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const valid = await service.uploadMockFile({
      filename: '../aftersale-proof.png',
      contentType: 'image/png',
      base64: 'cG5nLWRhdGE='
    })

    expect(valid.name).toMatch(/aftersale-proof\.png$/)
    expect(valid.mimeType).toBe('image/png')
    await expect(
      service.uploadMockFile({
        filename: 'proof.txt',
        contentType: 'text/plain',
        base64: 'bm90LWltYWdl'
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_INPUT })
    await expect(
      service.uploadMockFile({
        filename: 'proof.exe',
        contentType: 'image/png',
        base64: 'ZmFrZQ=='
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_INPUT })
    await expect(
      service.uploadMockFile({
        filename: 'huge.jpg',
        contentType: 'image/jpeg',
        base64: 'a'.repeat(3 * 1024 * 1024)
      })
    ).rejects.toMatchObject({ code: ERROR_CODE.INVALID_INPUT })
  })

  it('restores sold out products when admin adds stock', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const state = await service.getState()
    const product = state.products.find((item) => item.id === 'prod_cherry_2jin')
    if (!product) throw new Error('seed product missing')
    product.status = 'sold_out'
    product.specs = product.specs.map((spec) => ({ ...spec, stock: 0 }))
    await service.reset(state)

    const updated = await service.adminUpdateInventory(
      'mock_admin_token',
      'prod_cherry_2jin',
      'spec_cherry_2j_2jin',
      12
    )

    expect(updated.status).toBe('on_sale')
    expect(updated.specs.find((spec) => spec.specId === 'spec_cherry_2j_2jin')?.stock).toBe(12)
  })
})
