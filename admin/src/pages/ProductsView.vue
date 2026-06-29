<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { createId, type Category, type Product, type ProductSpec, type SaveCategoryInput, type SaveProductInput } from '@cherry/shared'
import { adminApi } from '../api'
import { dateText, imageUrl, money } from '../utils/format'

const props = defineProps<{ token: string }>()

type ProductFilterStatus = Product['status'] | 'all'

const products = ref<Product[]>([])
const categories = ref<Category[]>([])
const error = ref('')
const drawerOpen = ref(false)
const editingId = ref<string | null>(null)
const previewUrl = ref('')
const filter = reactive({ keyword: '', status: 'all' as ProductFilterStatus, category: 'all' })
const categoryForm = reactive<SaveCategoryInput>({
  name: '',
  icon: '',
  sort: 1,
  status: 'enabled'
})

const productStatusText: Record<Product['status'], string> = {
  on_sale: '上架',
  off_sale: '下架',
  sold_out: '售罄'
}

const emptySpec = (): ProductSpec => ({
  specId: createId('spec'),
  name: '双J 2斤装',
  weightText: '净重约2斤',
  gradeText: '双J',
  price: 12800,
  originalPrice: 15800,
  stock: 20,
  freight: 1200,
  limitPerOrder: 5
})

const form = reactive<SaveProductInput>({
  name: '',
  subtitle: '',
  category: 'cherry',
  categoryName: '汉源车厘子',
  mainImage: '/assets/images/cherry-closeup.jpg',
  images: ['/assets/images/cherry-closeup.jpg', '/assets/images/cherry-orchard.jpg'],
  qualityImages: ['/assets/images/cherry-package.jpg'],
  origin: '四川省雅安市汉源县',
  description: '',
  harvestInfo: '',
  packageInfo: '',
  deliveryInfo: '',
  aftersaleInfo: '',
  specs: [emptySpec()],
  status: 'on_sale',
  sort: 1
})

const filteredProducts = computed(() => {
  const keyword = filter.keyword.trim().toLowerCase()
  return products.value.filter((product) => {
    const matchesKeyword =
      !keyword ||
      product.name.toLowerCase().includes(keyword) ||
      product.subtitle.toLowerCase().includes(keyword) ||
      product.origin.toLowerCase().includes(keyword)
    const matchesStatus = filter.status === 'all' || product.status === filter.status
    const matchesCategory = filter.category === 'all' || product.category === filter.category
    return matchesKeyword && matchesStatus && matchesCategory
  })
})

const drawerTitle = computed(() => (editingId.value ? '编辑商品' : '新增商品'))

function resetForm(product?: Product) {
  editingId.value = product?.id || null
  Object.assign(form, {
    id: product?.id,
    name: product?.name || '',
    subtitle: product?.subtitle || '',
    category: product?.category || 'cherry',
    categoryName: product?.categoryName || '汉源车厘子',
    mainImage: product?.mainImage || '/assets/images/cherry-closeup.jpg',
    images: product?.images ? [...product.images] : ['/assets/images/cherry-closeup.jpg'],
    qualityImages: product?.qualityImages ? [...product.qualityImages] : ['/assets/images/cherry-package.jpg'],
    origin: product?.origin || '四川省雅安市汉源县',
    description: product?.description || '',
    harvestInfo: product?.harvestInfo || '',
    packageInfo: product?.packageInfo || '',
    deliveryInfo: product?.deliveryInfo || '',
    aftersaleInfo: product?.aftersaleInfo || '',
    specs: product?.specs ? product.specs.map((spec) => ({ ...spec })) : [emptySpec()],
    status: product?.status || 'on_sale',
    sort: product?.sort ?? 1
  })
}

function openCreate() {
  resetForm()
  drawerOpen.value = true
}

function openEdit(product: Product) {
  resetForm(product)
  drawerOpen.value = true
}

function closeDrawer() {
  drawerOpen.value = false
}

async function load() {
  error.value = ''
  try {
    const [nextProducts, nextCategories] = await Promise.all([
      adminApi.products(props.token),
      adminApi.categories(props.token)
    ])
    products.value = nextProducts
    categories.value = nextCategories
  } catch (err) {
    error.value = err instanceof Error ? err.message : '商品加载失败'
  }
}

async function saveCategory() {
  error.value = ''
  if (!categoryForm.name.trim()) {
    error.value = '请填写分类名称'
    return
  }
  try {
    await adminApi.saveCategory(props.token, {
      ...categoryForm,
      icon: categoryForm.icon || categoryForm.name.slice(0, 1)
    })
    Object.assign(categoryForm, { name: '', icon: '', sort: 1, status: 'enabled' })
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '分类保存失败'
  }
}

function onCategoryChange() {
  const category = categories.value.find((item) => item.id === form.category)
  if (category) form.categoryName = category.name
}

function parseImageLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function addSpec() {
  form.specs.push(emptySpec())
}

function removeSpec(index: number) {
  if (form.specs.length > 1) form.specs.splice(index, 1)
}

function totalStock(product: Product): number {
  return product.specs.reduce((sum, spec) => sum + spec.stock, 0)
}

function lowStock(product: Product): boolean {
  return totalStock(product) <= 10
}

function priceRange(product: Product): string {
  const prices = product.specs.map((spec) => spec.price)
  if (prices.length === 0) return '-'
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  return min === max ? money(min) : `${money(min)} - ${money(max)}`
}

function statusClass(product: Product): string {
  if (product.status === 'on_sale') return 'green'
  if (product.status === 'sold_out') return 'orange'
  return ''
}

function validateForm(): string {
  if (!form.name.trim()) return '请填写商品名称'
  if (!form.subtitle.trim()) return '请填写副标题'
  if (!form.mainImage.trim()) return '请填写主图路径'
  if (form.images.length === 0) return '请至少填写一张轮播图'
  if (!form.origin.trim()) return '请填写商品产地'
  if (form.specs.length === 0) return '至少保留一个规格'
  for (const spec of form.specs) {
    if (!spec.name.trim()) return '请填写规格名'
    if (!Number.isInteger(spec.price) || spec.price <= 0) return '规格价格必须是正整数分'
    if (!Number.isInteger(spec.stock) || spec.stock < 0) return '库存必须是非负整数'
    if (!Number.isInteger(spec.freight) || spec.freight < 0) return '运费必须是非负整数分'
    if (spec.limitPerOrder !== undefined && (!Number.isInteger(spec.limitPerOrder) || spec.limitPerOrder <= 0)) {
      return '限购数量必须是正整数'
    }
  }
  return ''
}

async function save() {
  error.value = ''
  const validation = validateForm()
  if (validation) {
    error.value = validation
    return
  }
  try {
    await adminApi.saveProduct(props.token, {
      ...form,
      specs: form.specs.map((spec) => ({ ...spec })),
      images: [...form.images],
      qualityImages: [...(form.qualityImages || [])]
    })
    drawerOpen.value = false
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '保存失败'
  }
}

async function updateStatus(product: Product, status: Product['status']) {
  error.value = ''
  try {
    await adminApi.updateProductStatus(props.token, product.id, status)
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '状态更新失败'
  }
}

async function deleteProduct(product: Product) {
  if (!window.confirm(`确认软删除商品「${product.name}」吗？历史订单快照不会受影响。`)) return
  error.value = ''
  try {
    await adminApi.deleteProduct(props.token, product.id)
    await load()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败'
  }
}

onMounted(load)
</script>

<template>
  <section class="admin-page">
    <div class="page-head">
      <div>
        <h1 class="page-title">商品管理</h1>
        <p class="page-desc">维护商品、图片、规格和库存；mock-server 模式下小程序会实时读取同一份数据。</p>
      </div>
      <div class="head-actions">
        <button class="btn secondary" type="button" @click="load">刷新</button>
        <button class="btn" type="button" @click="openCreate">新增商品</button>
      </div>
    </div>

    <div class="panel toolbar">
      <div class="field compact">
        <label>搜索</label>
        <input v-model="filter.keyword" placeholder="商品名、产地、描述" />
      </div>
      <div class="field compact">
        <label>状态</label>
        <select v-model="filter.status">
          <option value="all">全部</option>
          <option value="on_sale">上架</option>
          <option value="off_sale">下架</option>
          <option value="sold_out">售罄</option>
        </select>
      </div>
      <div class="field compact">
        <label>分类</label>
        <select v-model="filter.category">
          <option value="all">全部</option>
          <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
        </select>
      </div>
    </div>

    <p v-if="error" class="error">{{ error }}</p>

    <div class="panel category-manager">
      <div>
        <h2>分类管理</h2>
        <p class="muted">用于小程序分类页和首页分类胶囊；停用后前端不展示。</p>
      </div>
      <div class="category-list">
        <span v-for="category in categories" :key="category.id" class="status green">{{ category.icon }} {{ category.name }}</span>
      </div>
      <form class="category-form" @submit.prevent="saveCategory">
        <input v-model="categoryForm.name" placeholder="分类名" />
        <input v-model="categoryForm.icon" placeholder="图标字" />
        <input v-model.number="categoryForm.sort" type="number" placeholder="排序" />
        <button class="btn secondary" type="submit">新增分类</button>
      </form>
    </div>

    <div class="panel table-wrap">
      <table class="table product-table">
        <thead>
          <tr>
            <th>商品</th>
            <th>状态</th>
            <th>标签</th>
            <th>价格区间</th>
            <th>总库存</th>
            <th>销量/排序</th>
            <th>更新时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="product in filteredProducts" :key="product.id">
            <td>
              <div class="product-cell">
                <img class="thumb" :src="imageUrl(product.mainImage)" :alt="product.name" @click="previewUrl = imageUrl(product.mainImage)" />
                <div class="cell-main">
                  <strong>{{ product.name }}</strong>
                  <span>{{ product.subtitle }}</span>
                </div>
              </div>
            </td>
            <td><span class="status" :class="statusClass(product)">{{ productStatusText[product.status] }}</span></td>
            <td>
              <span class="status green">{{ product.categoryName || '汉源车厘子' }}</span>
              <div class="muted ellipsis">{{ product.origin }}</div>
            </td>
            <td>{{ priceRange(product) }}</td>
            <td>
              <strong :class="{ dangerText: totalStock(product) === 0, warnText: lowStock(product) && totalStock(product) > 0 }">
                {{ totalStock(product) }}
              </strong>
              <div v-if="lowStock(product)" class="muted">{{ totalStock(product) === 0 ? '售罄' : '低库存' }}</div>
            </td>
            <td>
              <span class="muted">-</span>
              <div class="muted">排序 {{ product.sort }}</div>
            </td>
            <td>{{ dateText(product.updatedAt) }}</td>
            <td>
              <div class="actions nowrap">
                <button class="btn plain" type="button" @click="openEdit(product)">编辑</button>
                <button v-if="product.status !== 'on_sale'" class="btn secondary" type="button" @click="updateStatus(product, 'on_sale')">上架</button>
                <button v-if="product.status === 'on_sale'" class="btn plain" type="button" @click="updateStatus(product, 'off_sale')">下架</button>
                <button class="btn danger" type="button" @click="deleteProduct(product)">删除</button>
              </div>
            </td>
          </tr>
          <tr v-if="filteredProducts.length === 0">
            <td colspan="8" class="empty-row">暂无商品</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="drawerOpen" class="drawer-layer">
      <button class="drawer-mask" type="button" aria-label="关闭" @click="closeDrawer"></button>
      <form class="drawer" @submit.prevent="save">
        <div class="drawer-head">
          <div>
            <h2>{{ drawerTitle }}</h2>
            <p class="muted">表单分区保存，规格库存使用分作为金额单位。</p>
          </div>
          <button class="btn plain" type="button" @click="closeDrawer">关闭</button>
        </div>

        <div class="form-section">
          <h3>基础信息</h3>
          <div class="form-grid">
            <div class="field"><label>商品名称</label><input v-model="form.name" required /></div>
            <div class="field"><label>副标题</label><input v-model="form.subtitle" required /></div>
            <div class="field">
              <label>商品分类</label>
              <select v-model="form.category" @change="onCategoryChange">
                <option v-for="category in categories.filter((item) => item.id !== 'all' && item.id !== 'cherry')" :key="category.id" :value="category.id">{{ category.name }}</option>
              </select>
            </div>
            <div class="field"><label>分类名称</label><input v-model="form.categoryName" required /></div>
            <div class="field"><label>商品产地</label><input v-model="form.origin" required /></div>
            <div class="field"><label>排序</label><input v-model.number="form.sort" type="number" /></div>
            <div class="field"><label>状态</label><select v-model="form.status"><option value="on_sale">上架</option><option value="off_sale">下架</option><option value="sold_out">售罄</option></select></div>
          </div>
        </div>

        <div class="form-section">
          <h3>图片素材</h3>
          <div class="form-grid">
            <div class="field full"><label>主图路径</label><input v-model="form.mainImage" required /></div>
            <div class="field full">
              <label>轮播图路径（一行一个）</label>
              <textarea :value="form.images.join('\n')" @input="form.images = parseImageLines(($event.target as HTMLTextAreaElement).value)" />
            </div>
            <div class="field full">
              <label>果园/包装/售后说明图（一行一个）</label>
              <textarea :value="(form.qualityImages || []).join('\n')" @input="form.qualityImages = parseImageLines(($event.target as HTMLTextAreaElement).value)" />
            </div>
          </div>
          <div class="preview-grid">
            <img v-for="image in [form.mainImage, ...form.images, ...(form.qualityImages || [])]" :key="image" :src="imageUrl(image)" alt="" @click="previewUrl = imageUrl(image)" />
          </div>
        </div>

        <div class="form-section">
          <h3>商品说明</h3>
          <div class="form-grid">
            <div class="field full"><label>商品简介</label><textarea v-model="form.description" /></div>
            <div class="field"><label>采摘说明</label><textarea v-model="form.harvestInfo" /></div>
            <div class="field"><label>包装说明</label><textarea v-model="form.packageInfo" /></div>
            <div class="field"><label>配送说明</label><textarea v-model="form.deliveryInfo" /></div>
            <div class="field"><label>售后规则</label><textarea v-model="form.aftersaleInfo" /></div>
          </div>
        </div>

        <div class="form-section">
          <div class="section-headline">
            <h3>规格库存</h3>
            <button class="btn secondary" type="button" @click="addSpec">新增规格</button>
          </div>
          <div class="spec-editor">
            <div class="spec-row spec-head">
              <span>规格名</span><span>等级</span><span>重量</span><span>价格(分)</span><span>划线价(分)</span><span>运费(分)</span><span>库存</span><span>限购</span><span></span>
            </div>
            <div v-for="(spec, index) in form.specs" :key="spec.specId" class="spec-row">
              <input v-model="spec.name" />
              <input v-model="spec.gradeText" />
              <input v-model="spec.weightText" />
              <input v-model.number="spec.price" type="number" min="0" />
              <input v-model.number="spec.originalPrice" type="number" min="0" />
              <input v-model.number="spec.freight" type="number" min="0" />
              <input v-model.number="spec.stock" type="number" min="0" />
              <input v-model.number="spec.limitPerOrder" type="number" min="1" />
              <button class="btn plain" type="button" @click="removeSpec(index)">删除</button>
            </div>
          </div>
        </div>

        <div class="drawer-actions">
          <button class="btn plain" type="button" @click="closeDrawer">取消</button>
          <button class="btn" type="submit">{{ editingId ? '保存商品' : '新增商品' }}</button>
        </div>
      </form>
    </div>

    <div v-if="previewUrl" class="modal-layer" @click="previewUrl = ''">
      <img :src="previewUrl" alt="图片预览" />
    </div>
  </section>
</template>
