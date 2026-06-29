import type { ShopState } from '../types/api'
import { mockProducts } from './products'

const origin = '四川省雅安市汉源县'
const now = '2026-06-15T00:00:00.000Z'

export function createSeedState(): ShopState {
  return JSON.parse(JSON.stringify({
    categories: [
      { id: 'all', name: '全部', icon: '全', sort: 100, status: 'enabled' },
      { id: 'cherry', name: '车厘子', icon: '车', sort: 90, status: 'enabled' },
      { id: 'sample', name: '尝鲜装', icon: '尝', sort: 80, status: 'enabled' },
      { id: 'family', name: '家庭装', icon: '家', sort: 70, status: 'enabled' },
      { id: 'gift', name: '礼盒装', icon: '礼', sort: 60, status: 'enabled' },
      { id: 'enterprise', name: '企业团购', icon: '团', sort: 55, status: 'enabled' },
      { id: 'presale', name: '预售批次', icon: '预', sort: 50, status: 'enabled' }
    ],
    banners: [
      {
        id: 'banner_harvest',
        image: '/assets/images/cherry-orchard.jpg',
        title: '汉源果园成熟批次预售中',
        linkType: 'category',
        linkTarget: 'presale',
        sort: 100,
        status: 'enabled'
      },
      {
        id: 'banner_gift',
        image: '/assets/images/cherry-package.jpg',
        title: '礼盒装支持企业采购',
        linkType: 'product',
        linkTarget: 'prod_cherry_10jin',
        sort: 90,
        status: 'enabled'
      }
    ],
    products: mockProducts,
    orders: [
      {
        id: 'order_seed_paid',
        orderNo: 'CH2026060109300001',
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        productSnapshot: {
          name: '汉源车厘子 2斤尝鲜装',
          mainImage: mockProducts[0].mainImage,
          origin
        },
        specId: 'spec_cherry_2j_2jin',
        specSnapshot: {
          name: '双J 2斤装',
          weightText: '净重约2斤',
          gradeText: '双J',
          price: 12800,
          freight: 1200,
          batchName: '6 月中旬成熟批次',
          expectedShipDate: '成熟后 24 小时内发出'
        },
        quantity: 1,
        address: {
          name: '陈同学',
          phone: '13800000001',
          province: '四川省',
          city: '雅安市',
          district: '汉源县',
          detail: '富林镇果园路 6 号'
        },
        buyerMessage: '请尽量下午发货',
        productAmount: 12800,
        freightAmount: 1200,
        totalAmount: 14000,
        payAmount: 14000,
        discountAmount: 0,
        status: 'pending_delivery',
        payStatus: 'paid',
        paymentInfo: {
          transactionId: 'mock_tx_seed_001',
          paidAmount: 14000
        },
        paidAt: '2026-06-01T09:35:00.000Z',
        expiresAt: '2026-06-01T10:00:00.000Z',
        logs: [
          {
            operator: 'buyer',
            action: 'create_order',
            remark: '创建待支付订单并预扣库存',
            createdAt: '2026-06-01T09:30:00.000Z'
          },
          {
            operator: 'mock-payment',
            action: 'payment_callback',
            remark: '支付成功，订单进入待发货',
            createdAt: '2026-06-01T09:35:00.000Z'
          }
        ],
        createdAt: '2026-06-01T09:30:00.000Z',
        updatedAt: '2026-06-01T09:35:00.000Z'
      },
      {
        id: 'order_seed_delivery',
        orderNo: 'CH2026060210150002',
        openid: 'mock_user_001',
        productId: 'prod_cherry_5jin',
        productSnapshot: {
          name: '汉源车厘子 5斤家庭装',
          mainImage: mockProducts[1].mainImage,
          origin
        },
        specId: 'spec_cherry_2j_5jin',
        specSnapshot: {
          name: '双J 5斤装',
          weightText: '净重约5斤',
          gradeText: '双J',
          price: 29800,
          freight: 0,
          batchName: '家庭分享批次',
          expectedShipDate: '预计 6 月 18 日起分批发货'
        },
        quantity: 1,
        address: {
          name: '李老师',
          phone: '13900000002',
          province: '北京市',
          city: '北京市',
          district: '朝阳区',
          detail: '望京花园 8 号楼'
        },
        productAmount: 29800,
        freightAmount: 0,
        totalAmount: 29800,
        payAmount: 29800,
        discountAmount: 0,
        status: 'aftersale',
        payStatus: 'paid',
        paymentInfo: {
          transactionId: 'mock_tx_seed_002',
          paidAmount: 29800
        },
        deliveryInfo: {
          company: '顺丰速运',
          trackingNo: 'SF1234567890',
          traces: [
            {
              time: '2026-06-02T16:20:00.000Z',
              status: '果园已打包出库，交由顺丰揽收',
              location: '四川雅安汉源'
            },
            {
              time: '2026-06-03T09:40:00.000Z',
              status: '运输中，冷链中转',
              location: '成都转运中心'
            }
          ]
        },
        paidAt: '2026-06-02T10:18:00.000Z',
        deliveredAt: '2026-06-02T16:20:00.000Z',
        expiresAt: '2026-06-02T10:45:00.000Z',
        logs: [
          {
            operator: 'buyer',
            action: 'create_order',
            remark: '创建待支付订单并预扣库存',
            createdAt: '2026-06-02T10:15:00.000Z'
          },
          {
            operator: 'mock-payment',
            action: 'payment_callback',
            remark: '支付成功，订单进入待发货',
            createdAt: '2026-06-02T10:18:00.000Z'
          },
          {
            operator: 'admin',
            action: 'ship_order',
            remark: '顺丰速运 SF1234567890',
            createdAt: '2026-06-02T16:20:00.000Z'
          }
        ],
        createdAt: '2026-06-02T10:15:00.000Z',
        updatedAt: '2026-06-03T08:00:00.000Z'
      }
    ],
    aftersales: [
      {
        id: 'as_seed_001',
        aftersaleNo: 'AS202606030001',
        orderId: 'order_seed_delivery',
        orderNo: 'CH2026060210150002',
        openid: 'mock_user_001',
        previousOrderStatus: 'pending_receipt',
        reason: 'bad_fruit',
        description: '签收后发现底部有几颗压坏，已拍照。',
        images: [
          {
            id: 'img_seed_bad_fruit_001',
            url: '/assets/images/aftersale-policy.jpg',
            thumbnailUrl: '/assets/images/aftersale-policy.jpg',
            name: '坏果凭证示例'
          }
        ],
        status: 'pending',
        resolution: 'none',
        logs: [
          {
            operator: 'buyer',
            action: 'apply_aftersale',
            remark: '签收后发现底部有几颗压坏，已拍照。',
            createdAt: '2026-06-03T08:00:00.000Z'
          }
        ],
        createdAt: '2026-06-03T08:00:00.000Z',
        updatedAt: '2026-06-03T08:00:00.000Z'
      }
    ],
    cartItems: [
      {
        id: 'cart_seed_001',
        openid: 'mock_user_001',
        productId: 'prod_cherry_2jin',
        specId: 'spec_cherry_2j_2jin',
        quantity: 1,
        checked: true,
        createdAt: now,
        updatedAt: now
      }
    ],
    addresses: [
      {
        id: 'addr_seed_001',
        openid: 'mock_user_001',
        name: '陈同学',
        phone: '13800000001',
        province: '四川省',
        city: '雅安市',
        district: '汉源县',
        detail: '富林镇果园路 6 号',
        isDefault: true,
        createdAt: now,
        updatedAt: now
      }
    ],
    coupons: [
      {
        id: 'coupon_orchard_100_10',
        name: '果园新人券 满 100 减 10',
        type: 'threshold_discount',
        threshold: 10000,
        discount: 1000,
        validFrom: '2025-06-01T00:00:00.000Z',
        validTo: '2030-12-31T23:59:59.000Z',
        status: 'enabled',
        totalStock: 200
      },
      {
        id: 'coupon_full_500_20',
        name: '满 500 减 20',
        type: 'threshold_discount',
        threshold: 50000,
        discount: 2000,
        validFrom: '2025-06-01T00:00:00.000Z',
        validTo: '2030-12-31T23:59:59.000Z',
        status: 'enabled',
        totalStock: 80
      },
      {
        id: 'coupon_freight_free',
        name: '免运费券',
        type: 'free_freight',
        threshold: 0,
        discount: 0,
        validFrom: '2025-06-01T00:00:00.000Z',
        validTo: '2030-12-31T23:59:59.000Z',
        status: 'enabled',
        totalStock: 120
      },
      {
        id: 'coupon_expired_demo',
        name: '过期示例券 满 200 减 15',
        type: 'threshold_discount',
        threshold: 20000,
        discount: 1500,
        validFrom: '2020-01-01T00:00:00.000Z',
        validTo: '2020-12-31T23:59:59.000Z',
        status: 'enabled',
        totalStock: 20
      }
    ],
    userCoupons: [
      {
        id: 'uc_seed_001',
        couponId: 'coupon_orchard_100_10',
        openid: 'mock_user_001',
        status: 'unused',
        claimedAt: now
      },
      {
        id: 'uc_seed_002',
        couponId: 'coupon_full_500_20',
        openid: 'mock_user_001',
        status: 'unused',
        claimedAt: now
      },
      {
        id: 'uc_seed_003',
        couponId: 'coupon_expired_demo',
        openid: 'mock_user_001',
        status: 'unused',
        claimedAt: now
      }
    ],
    paymentEvents: [
      {
        id: 'pay_evt_seed_001',
        orderId: 'order_seed_paid',
        outTradeNo: 'CH2026060109300001',
        transactionId: 'mock_tx_seed_001',
        amount: 14000,
        status: 'success',
        createdAt: '2026-06-01T09:35:00.000Z'
      }
    ],
    refundRecords: [],
    stockLocks: [],
    auditLogs: [],
    settings: {
      announcement: '汉源当季车厘子已开始预售，成熟后按下单顺序安排现摘发货。',
      customerService: '微信/电话：13800000000',
      deliveryRule:
        '默认从四川省雅安市汉源县发货，具体时效以快递实际运输为准。偏远地区请先联系客服确认。',
      aftersaleRule:
        '生鲜水果运输存在自然损耗，如签收后发现明显坏果、漏发或严重挤压，请保留外包装和坏果照片并及时申请售后。',
      userAgreement: '汉源水果特产专卖提供汉源水果特产线上订购服务。用户下单前应确认商品规格、收货地址、配送区域、发货批次和售后规则；订单信息仅用于履约、客服和售后处理。',
      privacyPolicy: '我们仅收集下单、配送、售后所需信息。使用 chooseAddress 仅用于读取并保存收货人、手机号和地址，使用相册/拍照仅用于上传售后凭证，不会出售或泄露给无关第三方。',
      orchardIntro:
        '汉源果园成熟后分批采摘，按订单顺序安排发货，主打真实、新鲜和售后负责。',
      homeBannerImage: '/assets/images/cherry-orchard.jpg',
      homeBannerTitle: '汉源果园成熟批次预售中',
      homeBannerLinkType: 'category',
      homeBannerLinkTarget: 'presale',
      unavailableRegions: '新疆、西藏、港澳台等偏远或暂不可达地区请先咨询客服。',
      freightTemplate: '满 298 包邮，未满 298 按规格收取冷链包装与运费。',
      batchNotice: '6 月中旬开始按成熟度分批采摘，预售订单按付款顺序发出。',
      debugMode: false
    }
  } satisfies ShopState)) as ShopState
}
