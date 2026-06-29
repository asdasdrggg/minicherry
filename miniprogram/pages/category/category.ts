import type { Category, Product, ProductListFilter } from '../../shared/src/index'
import { api } from '../../services/api'
import { money } from '../../utils/format'
import { toast } from '../../utils/ui'

type ProductView = Product & {
  priceText: string
  stockText: string
  originTag: string
  tagText: string
  badgeText: string
  actionText: string
  soldOut: boolean
  lowStockText: string
}

type SortValue = NonNullable<ProductListFilter['sort']>
type StockStatus = NonNullable<ProductListFilter['stockStatus']>
type PriceFilter = { key: string; label: string; minPrice?: number; maxPrice?: number }
type SceneFilter = { key: string; label: string; tags: string[] }

const SEARCH_HISTORY_KEY = 'cherry-shop-search-history'
const PAGE_SIZE = 6

const sortTabs: Array<{ label: string; value: SortValue }> = [
  { label: '综合', value: 'recommend' },
  { label: '价格升序', value: 'price_asc' },
  { label: '价格降序', value: 'price_desc' },
  { label: '销量', value: 'sales' },
  { label: '库存优先', value: 'stock' },
  { label: '新品', value: 'new' }
]

const hotKeywords = ['车厘子', '三J', '礼盒装', '家庭装', '2斤', '坏果赔付']
const priceFilters: PriceFilter[] = [
  { key: 'all', label: '全部价格' },
  { key: 'under200', label: '200元内', maxPrice: 20000 },
  { key: '200to400', label: '200-400元', minPrice: 20000, maxPrice: 40000 },
  { key: 'above400', label: '400元以上', minPrice: 40000 }
]
const stockFilters: Array<{ label: string; value: StockStatus }> = [
  { label: '全部库存', value: 'all' },
  { label: '有货', value: 'in_stock' },
  { label: '库存少', value: 'low_stock' },
  { label: '售罄', value: 'sold_out' }
]
const sceneFilters: SceneFilter[] = [
  { key: 'all', label: '全部场景', tags: [] },
  { key: 'gift', label: '礼盒装', tags: ['礼盒装'] },
  { key: 'family', label: '家庭装', tags: ['家庭装'] },
  { key: 'enterprise', label: '企业团购', tags: ['企业团购'] },
  { key: 'service', label: '坏果可赔', tags: ['坏果可赔', '坏果赔付'] }
]

function totalStock(product: Product): number {
  return product.specs.reduce((sum, spec) => sum + spec.stock, 0)
}

function toProductView(product: Product): ProductView {
  const minSpec = product.specs.reduce((current, spec) => (spec.price < current.price ? spec : current), product.specs[0])
  const prices = product.specs.map((spec) => spec.price)
  const stock = totalStock(product)
  return {
    ...product,
    priceText: `${money(Math.min(...prices))}/${minSpec?.weightText?.replace('净重约', '') || '份'} 起`,
    stockText: stock <= 0 ? '已售罄' : stock <= 12 ? `仅剩 ${stock} 件` : `已售 ${product.sales || 0} · 库存充足`,
    originTag: product.sceneTag || product.categoryName || '汉源车厘子',
    tagText: (product.tags || product.badges || []).slice(0, 3).join(' / '),
    badgeText: (product.badges || product.tags || []).slice(0, 2).join(' · '),
    actionText: stock <= 0 || product.status !== 'on_sale' ? '已售罄' : '选规格',
    soldOut: stock <= 0 || product.status !== 'on_sale',
    lowStockText: stock > 0 && stock <= 12 ? `仅剩 ${stock} 件` : ''
  }
}

function readSearchHistory(): string[] {
  try {
    return wx.getStorageSync<string[]>(SEARCH_HISTORY_KEY) || []
  } catch {
    return []
  }
}

function writeSearchHistory(keyword: string): string[] {
  const normalized = keyword.trim()
  if (!normalized) return readSearchHistory()
  const next = [normalized, ...readSearchHistory().filter((item) => item !== normalized)].slice(0, 8)
  wx.setStorageSync(SEARCH_HISTORY_KEY, next)
  return next
}

Page({
  data: {
    categories: [] as Category[],
    products: [] as ProductView[],
    activeCategory: 'all',
    keyword: '',
    searchHistory: [] as string[],
    hotKeywords,
    sortTabs,
    priceFilters,
    stockFilters,
    sceneFilters,
    skeletons: [1, 2, 3],
    sort: 'recommend' as SortValue,
    activePriceKey: 'all',
    stockStatus: 'all' as StockStatus,
    activeSceneKey: 'all',
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    hasMore: false,
    loading: true,
    loadingMore: false,
    errorText: ''
  },

  async onLoad(query: { category?: string; keyword?: string }) {
    this.setData({
      activeCategory: query.category || 'all',
      keyword: query.keyword || '',
      searchHistory: readSearchHistory()
    })
    await this.loadData(true)
  },

  async onShow() {
    const category = wx.getStorageSync<string>('cherry-shop-category-entry')
    const keyword = wx.getStorageSync<string>('cherry-shop-category-keyword')
    if (category || keyword) {
      wx.removeStorageSync('cherry-shop-category-entry')
      wx.removeStorageSync('cherry-shop-category-keyword')
      this.setData({
        activeCategory: category || (this.data.activeCategory as string),
        keyword: keyword || (this.data.keyword as string),
        searchHistory: keyword ? writeSearchHistory(keyword) : readSearchHistory()
      })
      await this.loadData(true)
    }
  },

  async onPullDownRefresh() {
    await this.loadData(true)
    wx.stopPullDownRefresh()
  },

  async onReachBottom() {
    if (!this.data.hasMore || this.data.loading || this.data.loadingMore) return
    await this.loadData(false)
  },

  async loadData(reset: boolean) {
    const nextPage = reset ? 1 : (this.data.page as number) + 1
    try {
      this.setData({
        loading: reset,
        loadingMore: !reset,
        errorText: reset ? '' : (this.data.errorText as string)
      })
      const categoriesPromise =
        (this.data.categories as Category[]).length > 0
          ? Promise.resolve(this.data.categories as Category[])
          : api.getCategories()
      const priceFilter = priceFilters.find((item) => item.key === this.data.activePriceKey)
      const sceneFilter = sceneFilters.find((item) => item.key === this.data.activeSceneKey)
      const [categories, result] = await Promise.all([
        categoriesPromise,
        api.listProducts({
          categoryId: this.data.activeCategory as string,
          keyword: this.data.keyword as string,
          sort: this.data.sort as SortValue,
          minPrice: priceFilter?.minPrice,
          maxPrice: priceFilter?.maxPrice,
          stockStatus: this.data.stockStatus as StockStatus,
          sceneTags: sceneFilter?.tags,
          page: nextPage,
          pageSize: this.data.pageSize as number
        })
      ])
      const nextProducts = result.items.map(toProductView)
      this.setData({
        categories,
        products: reset ? nextProducts : [...(this.data.products as ProductView[]), ...nextProducts],
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        hasMore: result.hasMore,
        loading: false,
        loadingMore: false,
        errorText: ''
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : '商品加载失败'
      this.setData({ loading: false, loadingMore: false, errorText: message })
      toast(message)
    }
  },

  async switchCategory(event: { currentTarget: { dataset: { id: string } } }) {
    this.setData({ activeCategory: event.currentTarget.dataset.id || 'all' })
    await this.loadData(true)
  },

  onKeywordInput(event: { detail: { value: string } }) {
    this.setData({ keyword: event.detail.value })
  },

  async submitSearch(event?: { detail?: { value?: string } }) {
    const keyword = (event?.detail?.value ?? (this.data.keyword as string)).trim()
    this.setData({ keyword, searchHistory: writeSearchHistory(keyword) })
    await this.loadData(true)
  },

  async useKeyword(event: { currentTarget: { dataset: { keyword: string } } }) {
    this.setData({ keyword: event.currentTarget.dataset.keyword || '' })
    await this.submitSearch()
  },

  async clearKeyword() {
    this.setData({ keyword: '' })
    await this.loadData(true)
  },

  clearHistory() {
    wx.removeStorageSync(SEARCH_HISTORY_KEY)
    this.setData({ searchHistory: [] })
  },

  async switchSort(event: { currentTarget: { dataset: { value: SortValue } } }) {
    this.setData({ sort: event.currentTarget.dataset.value })
    await this.loadData(true)
  },

  async switchPrice(event: { currentTarget: { dataset: { key: string } } }) {
    this.setData({ activePriceKey: event.currentTarget.dataset.key || 'all' })
    await this.loadData(true)
  },

  async switchStock(event: { currentTarget: { dataset: { value: StockStatus } } }) {
    this.setData({ stockStatus: event.currentTarget.dataset.value || 'all' })
    await this.loadData(true)
  },

  async switchScene(event: { currentTarget: { dataset: { key: string } } }) {
    this.setData({ activeSceneKey: event.currentTarget.dataset.key || 'all' })
    await this.loadData(true)
  },

  async viewAll() {
    this.setData({
      activeCategory: 'all',
      keyword: '',
      sort: 'recommend',
      activePriceKey: 'all',
      stockStatus: 'all',
      activeSceneKey: 'all'
    })
    await this.loadData(true)
  },

  async retry() {
    await this.loadData(true)
  },

  onProductSelect(event: { detail: { productId?: string } }) {
    const productId = event.detail.productId
    if (!productId) return
    wx.navigateTo({ url: `/pages/product-detail/product-detail?id=${productId}` })
  }
})
