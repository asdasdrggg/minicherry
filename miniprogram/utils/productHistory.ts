import type { Product } from '../shared/src/index'

export interface StoredProduct {
  id: string
  name: string
  subtitle: string
  mainImage: string
  updatedAt: string
}

const FAVORITE_KEY = 'cherry-shop-favorite-products'
const FOOTPRINT_KEY = 'cherry-shop-footprint-products'
const MAX_HISTORY = 30

function toStoredProduct(product: Product): StoredProduct {
  return {
    id: product.id,
    name: product.name,
    subtitle: product.subtitle,
    mainImage: product.mainImage,
    updatedAt: new Date().toISOString()
  }
}

function readList(key: string): StoredProduct[] {
  try {
    return wx.getStorageSync<StoredProduct[]>(key) || []
  } catch {
    return []
  }
}

function writeList(key: string, list: StoredProduct[]): void {
  wx.setStorageSync(key, list.slice(0, MAX_HISTORY))
}

export function recordProductFootprint(product: Product): void {
  const next = [toStoredProduct(product), ...readList(FOOTPRINT_KEY).filter((item) => item.id !== product.id)]
  writeList(FOOTPRINT_KEY, next)
}

export function isFavoriteProduct(productId: string): boolean {
  return readList(FAVORITE_KEY).some((item) => item.id === productId)
}

export function toggleFavoriteProduct(product: Product): boolean {
  const favorites = readList(FAVORITE_KEY)
  if (favorites.some((item) => item.id === product.id)) {
    writeList(
      FAVORITE_KEY,
      favorites.filter((item) => item.id !== product.id)
    )
    return false
  }
  writeList(FAVORITE_KEY, [toStoredProduct(product), ...favorites])
  return true
}

export function getFavoriteProducts(): StoredProduct[] {
  return readList(FAVORITE_KEY)
}

export function getFootprintProducts(): StoredProduct[] {
  return readList(FOOTPRINT_KEY)
}

export function clearFavoriteProducts(): void {
  wx.removeStorageSync(FAVORITE_KEY)
}

export function clearFootprintProducts(): void {
  wx.removeStorageSync(FOOTPRINT_KEY)
}

export function formatStoredProductList(list: StoredProduct[]): string {
  if (list.length === 0) return '暂无记录'
  return list
    .slice(0, 8)
    .map((item, index) => `${index + 1}. ${item.name}｜${item.subtitle}`)
    .join('\n')
}
