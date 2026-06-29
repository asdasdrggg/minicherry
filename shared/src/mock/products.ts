import type { Product } from '../types/product'

const imageCloseup = '/assets/images/cherry-closeup.jpg'
const imageOrchard = '/assets/images/cherry-orchard.jpg'
const imagePackage = '/assets/images/cherry-package.jpg'
const imageAftersale = '/assets/images/aftersale-policy.jpg'
const origin = '四川省雅安市汉源县'
const harvestInfo = '汉源果园成熟后分批采摘，根据订单顺序安排现摘发货。'
const packageInfo = '采用泡沫箱、缓冲材料和冰袋等方式进行包装，尽量减少运输损耗。'
const deliveryInfo =
  '默认从四川省雅安市汉源县发货，具体时效以快递实际运输为准。偏远地区请先联系客服确认。'
const aftersaleInfo =
  '生鲜水果运输存在自然损耗，如签收后发现明显坏果、漏发、严重挤压，请保留外包装和坏果照片，并及时联系客服。经核实后按坏果比例进行补偿或退款。'
const description =
  '来自四川省雅安市汉源县果园，成熟后分批采摘。车厘子属于生鲜水果，受成熟度、天气、物流时效影响，口感和外观可能存在自然差异。我们会尽量挑选成熟度较好的果子发出。'

export const mockProducts: Product[] = [
  {
    id: 'prod_cherry_2jin',
    name: '汉源车厘子 2斤尝鲜装',
    subtitle: '适合先尝鲜，成熟采摘，产地直发',
    category: 'sample',
    categoryName: '尝鲜装',
    mainImage: imageCloseup,
    images: [imageCloseup, imageOrchard, imagePackage],
    gallery: [imageCloseup, imageOrchard, imagePackage],
    origin,
    description,
    harvestInfo,
    packageInfo,
    deliveryInfo,
    aftersaleInfo,
    badges: ['当季现摘', '坏果可赔', '尝鲜首选'],
    details: ['果径约 26-28mm，酸甜平衡', '成熟后按付款顺序分批采摘', '泡沫箱加缓冲材料发出'],
    params: [
      { label: '果径等级', value: '双J/三J可选' },
      { label: '净含量', value: '约2斤' },
      { label: '发货地', value: '四川雅安汉源' },
      { label: '包装', value: '冷链缓冲包装' }
    ],
    harvestBatch: '6 月中旬成熟批次',
    deliveryNote: '成熟后 24 小时内从汉源果园发出，偏远地区请先联系客服。',
    storageAdvice: '签收后请立即开箱检查并冷藏，建议 0-4°C 保存，48 小时内口感最佳。',
    afterSaleRule: '签收 24 小时内发现明显坏果，请保留外箱、面单和坏果照片申请售后。',
    sceneTag: '尝鲜装',
    qualityImages: [imageOrchard, imagePackage],
    specs: [
      {
        specId: 'spec_cherry_2j_2jin',
        name: '双J 2斤装',
        weightText: '净重约2斤',
        gradeText: '双J',
        sceneTag: '尝鲜入门',
        price: 12800,
        originalPrice: 15800,
        stock: 48,
        freight: 1200,
        limitPerOrder: 5,
        batchName: '6 月中旬成熟批次',
        expectedShipDate: '成熟后 24 小时内发出'
      },
      {
        specId: 'spec_cherry_3j_2jin',
        name: '三J 2斤装',
        weightText: '净重约2斤',
        gradeText: '三J',
        sceneTag: '大果尝鲜',
        price: 15800,
        originalPrice: 18800,
        stock: 32,
        freight: 1200,
        limitPerOrder: 5,
        batchName: '6 月下旬精选批次',
        expectedShipDate: '成熟后 24 小时内发出'
      }
    ],
    tags: ['尝鲜装', '坏果赔付', '现货'],
    sales: 126,
    reviewCount: 38,
    rating: 4.8,
    batchName: '6 月中旬成熟批次',
    status: 'on_sale',
    sort: 10,
    isDeleted: false,
    createdAt: '2026-05-20T08:00:00.000Z',
    updatedAt: '2026-05-20T08:00:00.000Z'
  },
  {
    id: 'prod_cherry_5jin',
    name: '汉源车厘子 5斤家庭装',
    subtitle: '家庭分享装，按成熟批次分拣发出',
    category: 'family',
    categoryName: '家庭装',
    mainImage: imageOrchard,
    images: [imageOrchard, imageCloseup, imagePackage],
    gallery: [imageOrchard, imageCloseup, imagePackage],
    origin,
    description,
    harvestInfo,
    packageInfo,
    deliveryInfo,
    aftersaleInfo,
    badges: ['家庭分享', '满298包邮', '成熟批次'],
    details: ['适合 3-5 人家庭分享', '果园分拣后按规格装箱', '满 298 元自动包邮'],
    params: [
      { label: '果径等级', value: '双J/三J可选' },
      { label: '净含量', value: '约5斤' },
      { label: '适用场景', value: '家庭分享/朋友聚会' },
      { label: '发货地', value: '四川雅安汉源' }
    ],
    harvestBatch: '家庭分享批次',
    deliveryNote: '预计 6 月 18 日起按成熟度分批发货，付款越早越靠前。',
    storageAdvice: '整箱冷藏保存，食用前清洗，避免长时间常温放置。',
    afterSaleRule: '坏果按核实比例补偿或退款，明显运输挤压请在签收后 24 小时内反馈。',
    sceneTag: '家庭装',
    qualityImages: [imagePackage, imageAftersale],
    specs: [
      {
        specId: 'spec_cherry_2j_5jin',
        name: '双J 5斤装',
        weightText: '净重约5斤',
        gradeText: '双J',
        sceneTag: '家庭日常',
        price: 29800,
        originalPrice: 33800,
        stock: 26,
        freight: 0,
        limitPerOrder: 3,
        batchName: '家庭分享批次',
        expectedShipDate: '预计 6 月 18 日起分批发货'
      },
      {
        specId: 'spec_cherry_3j_5jin',
        name: '三J 5斤装',
        weightText: '净重约5斤',
        gradeText: '三J',
        sceneTag: '家庭精选',
        price: 36800,
        originalPrice: 42800,
        stock: 18,
        freight: 0,
        limitPerOrder: 3,
        batchName: '三J精选批次',
        expectedShipDate: '预计 6 月 20 日起分批发货'
      }
    ],
    tags: ['家庭装', '满减', '包邮'],
    sales: 92,
    reviewCount: 27,
    rating: 4.9,
    batchName: '家庭分享批次',
    status: 'on_sale',
    sort: 9,
    isDeleted: false,
    createdAt: '2026-05-20T08:00:00.000Z',
    updatedAt: '2026-05-20T08:00:00.000Z'
  },
  {
    id: 'prod_cherry_10jin',
    name: '汉源车厘子 10斤礼盒装',
    subtitle: '礼盒包装，适合亲友分享和企业采购',
    category: 'gift',
    categoryName: '礼盒装',
    mainImage: imagePackage,
    images: [imagePackage, imageCloseup, imageOrchard],
    gallery: [imagePackage, imageCloseup, imageOrchard],
    origin,
    description,
    harvestInfo,
    packageInfo,
    deliveryInfo,
    aftersaleInfo,
    badges: ['礼盒包装', '企业团购', '预售优选'],
    details: ['礼盒外观适合亲友往来', '支持企业采购前先联系客服', '按高规格批次分拣装箱'],
    params: [
      { label: '果径等级', value: '精选礼盒/三J' },
      { label: '净含量', value: '约10斤' },
      { label: '适用场景', value: '送礼/企业采购' },
      { label: '售后', value: '坏果凭证赔付' }
    ],
    harvestBatch: '礼盒预售批次',
    deliveryNote: '预计 6 月 22 日起分批发货，企业采购请提前确认收货城市。',
    storageAdvice: '礼盒收到后拆箱检查，冷藏保存；送礼前建议确认签收时间。',
    afterSaleRule: '礼盒运输如出现挤压或坏果，请保留包装、面单和坏果照片。',
    sceneTag: '送礼优选',
    qualityImages: [imagePackage, imageAftersale],
    specs: [
      {
        specId: 'spec_cherry_gift_10jin',
        name: '精选礼盒 10斤装',
        weightText: '净重约10斤',
        gradeText: '精选礼盒',
        sceneTag: '送礼体面',
        price: 62800,
        originalPrice: 69800,
        stock: 6,
        freight: 0,
        limitPerOrder: 2,
        batchName: '礼盒预售批次',
        expectedShipDate: '预计 6 月 22 日起分批发货'
      },
      {
        specId: 'spec_cherry_3j_10jin',
        name: '三J 10斤装',
        weightText: '净重约10斤',
        gradeText: '三J',
        sceneTag: '企业采购',
        price: 68800,
        originalPrice: 75800,
        stock: 4,
        freight: 0,
        limitPerOrder: 2,
        batchName: '高规格礼盒批次',
        expectedShipDate: '预计 6 月 24 日起分批发货'
      }
    ],
    tags: ['礼盒装', '预售', '企业团购'],
    sales: 35,
    reviewCount: 12,
    rating: 4.9,
    batchName: '礼盒预售批次',
    status: 'on_sale',
    sort: 8,
    isDeleted: false,
    createdAt: '2026-05-20T08:00:00.000Z',
    updatedAt: '2026-05-20T08:00:00.000Z'
  }
]
