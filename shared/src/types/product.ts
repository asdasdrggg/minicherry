export type ProductStatus = 'on_sale' | 'off_sale' | 'sold_out'

export interface ProductSpec {
  specId: string
  name: string
  weightText: string
  gradeText?: string
  sceneTag?: string
  price: number
  originalPrice?: number
  stock: number
  freight: number
  limitPerOrder?: number
  batchName?: string
  expectedShipDate?: string
}

export interface Product {
  id: string
  name: string
  subtitle: string
  category?: string
  categoryName?: string
  mainImage: string
  images: string[]
  gallery?: string[]
  origin: string
  description: string
  harvestInfo: string
  packageInfo: string
  deliveryInfo: string
  aftersaleInfo: string
  badges?: string[]
  details?: string[]
  params?: Array<{ label: string; value: string }>
  harvestBatch?: string
  deliveryNote?: string
  storageAdvice?: string
  afterSaleRule?: string
  sceneTag?: string
  qualityImages?: string[]
  tags?: string[]
  sales?: number
  reviewCount?: number
  rating?: number
  batchName?: string
  specs: ProductSpec[]
  status: ProductStatus
  sort: number
  isDeleted: boolean
  createdAt: string
  updatedAt: string
}
