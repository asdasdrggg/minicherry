import { describe, expect, it } from 'vitest'
import { CherryShopService, MemoryStorageAdapter } from '../../shared/src'

describe('product list contract', () => {
  it('filters by keyword/category and returns paging metadata', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const result = await service.listProducts({
      categoryId: 'family',
      keyword: '家庭',
      page: 1,
      pageSize: 1,
      sort: 'price_desc'
    })

    expect(result.page).toBe(1)
    expect(result.pageSize).toBe(1)
    expect(result.total).toBeGreaterThanOrEqual(1)
    expect(result.items).toHaveLength(1)
    expect(result.items[0].category).toBe('family')
    expect(result.items[0].name).toContain('家庭')
  })

  it('reports hasMore correctly for small pages', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const first = await service.listProducts({ page: 1, pageSize: 2, sort: 'recommend' })
    const second = await service.listProducts({ page: 2, pageSize: 2, sort: 'recommend' })

    expect(first.items).toHaveLength(2)
    expect(first.hasMore).toBe(true)
    expect(second.hasMore).toBe(false)
  })

  it('filters by price range, stock status, and scene tags', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())

    const under200 = await service.listProducts({ maxPrice: 20000 })
    expect(under200.items.map((item) => item.id)).toEqual(['prod_cherry_2jin'])

    const lowStock = await service.listProducts({ stockStatus: 'low_stock' })
    expect(lowStock.items.map((item) => item.id)).toContain('prod_cherry_10jin')

    const enterprise = await service.listProducts({ sceneTags: ['企业团购'] })
    expect(enterprise.items).toHaveLength(1)
    expect(enterprise.items[0].id).toBe('prod_cherry_10jin')
  })

  it('returns home brand metadata for the miniprogram hero', async () => {
    const service = new CherryShopService(new MemoryStorageAdapter())
    const home = await service.getHomeData()

    expect(home.brandName).toBe('汉源水果特产专卖')
    expect(home.brandSubtitle).toBe('汉源果园 · 现摘直发')
    expect(home.heroTitle).toContain('当季车厘子')
  })
})
