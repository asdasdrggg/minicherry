const contracts = {
  login: {
    purpose: '解析微信登录态，返回 openid/unionid 与用户基础身份',
    input: ['wxContext.OPENID'],
    output: ['openid', 'unionid?', 'sessionKey?'],
    idempotency: '按微信登录态天然幂等'
  },
  getHomeData: {
    purpose: '读取店铺公告、保障文案、Banner、分类、优惠和上架商品',
    input: [],
    output: ['announcement', 'guarantees', 'categories[]', 'banners[]', 'coupons[]', 'products[]'],
    idempotency: '只读接口'
  },
  listProducts: {
    purpose: '按分类、关键词、状态和排序读取商品列表',
    input: ['filter.keyword?', 'filter.category?', 'filter.status?', 'filter.sortBy?'],
    output: ['Product[]'],
    idempotency: '只读接口'
  },
  getCategories: {
    purpose: '读取启用分类',
    input: [],
    output: ['Category[]'],
    idempotency: '只读接口'
  },
  getProductDetail: {
    purpose: '读取商品详情、规格库存和说明图',
    input: ['productId'],
    output: ['Product'],
    idempotency: '只读接口'
  },
  quoteOrder: {
    purpose: '按商品、规格和数量试算金额',
    input: ['input.productId', 'input.specId', 'input.quantity', 'input.items?', '生产用户身份来自 wxContext.OPENID'],
    output: ['OrderQuote'],
    idempotency: '只读接口'
  },
  createOrder: {
    purpose: '创建待支付订单并原子预扣库存',
    input: ['input.productId/items', 'input.address', 'input.buyerMessage?', 'input.clientRequestId?', '生产用户身份来自 wxContext.OPENID'],
    output: ['Order'],
    idempotency: '建议传入 clientRequestId；云数据库内使用唯一索引防重'
  },
  createPayment: {
    purpose: '调用微信支付下单，返回 requestPayment 参数',
    input: ['orderId', 'idempotencyKey?', '生产用户身份来自 wxContext.OPENID'],
    output: ['provider', 'orderId', 'orderNo', 'payAmount', 'paymentParams'],
    idempotency: '以 orderId + idempotencyKey 或 outTradeNo 唯一约束复用预支付单'
  },
  payCallback: {
    purpose: '微信支付服务端回调，最终确认支付结果',
    input: ['encryptedResource', 'headers.wechatpay-signature', 'headers.wechatpay-serial'],
    output: ['success'],
    idempotency: '以 transaction_id/out_trade_no 去重；重复成功回调必须返回成功'
  },
  refundCallback: {
    purpose: '微信支付退款回调，最终确认退款结果',
    input: ['encryptedResource', 'headers.wechatpay-signature', 'headers.wechatpay-serial'],
    output: ['success'],
    idempotency: '以 out_refund_no 去重；重复回调必须返回成功，不重复退款/回补库存'
  },
  cancelOrder: {
    purpose: '取消待支付订单并释放预扣库存',
    input: ['orderId', 'reason?', '生产用户身份来自 wxContext.OPENID'],
    output: ['Order'],
    idempotency: '订单已取消时返回当前订单快照'
  },
  completeOrder: {
    purpose: '用户确认收货',
    input: ['orderId', '生产用户身份来自 wxContext.OPENID'],
    output: ['Order'],
    idempotency: '订单已完成时返回当前订单快照'
  },
  applyAftersale: {
    purpose: '提交售后申请，图片应先上传云存储并传 fileID',
    input: ['input.orderId', 'input.reason', 'input.description', 'input.images[]', '生产用户身份来自 wxContext.OPENID'],
    output: ['Aftersale'],
    idempotency: '同一订单只允许一个进行中售后'
  },
  uploadAftersaleImage: {
    purpose: '上传售后凭证到云存储',
    input: ['filename', 'contentType', 'base64 或临时文件'],
    output: ['id', 'url/fileID', 'thumbnailUrl', 'name'],
    idempotency: '按文件 hash 可选去重'
  },
  listMyCoupons: {
    purpose: '读取当前用户领取的优惠券及可用性',
    input: ['生产用户身份来自 wxContext.OPENID'],
    output: ['MyCouponView[]'],
    idempotency: '只读接口'
  },
  claimCoupon: {
    purpose: '领取优惠券，写入用户券记录',
    input: ['couponId', '生产用户身份来自 wxContext.OPENID'],
    output: ['MyCouponView'],
    idempotency: '同一用户同一券模板仅可领取一次'
  },
  listCart: {
    purpose: '读取当前用户购物车并合并商品规格快照',
    input: ['生产用户身份来自 wxContext.OPENID'],
    output: ['CartSummary'],
    idempotency: '只读接口'
  },
  addCart: {
    purpose: '加入购物车，校验上架、规格、库存和限购',
    input: ['input.productId', 'input.specId', 'input.quantity', '生产用户身份来自 wxContext.OPENID'],
    output: ['CartSummary'],
    idempotency: '同 openid/productId/specId 合并数量'
  },
  updateCart: {
    purpose: '修改购物车数量或勾选状态',
    input: ['input.cartItemId', 'input.quantity?', 'input.checked?', '生产用户身份来自 wxContext.OPENID'],
    output: ['CartSummary'],
    idempotency: '按 cartItemId 覆盖'
  },
  removeCartItem: {
    purpose: '删除购物车项',
    input: ['cartItemId', '生产用户身份来自 wxContext.OPENID'],
    output: ['CartSummary'],
    idempotency: '重复删除返回当前购物车'
  },
  listAddresses: {
    purpose: '读取用户地址簿',
    input: ['生产用户身份来自 wxContext.OPENID'],
    output: ['Address[]'],
    idempotency: '只读接口'
  },
  getDefaultAddress: {
    purpose: '读取用户默认地址',
    input: ['生产用户身份来自 wxContext.OPENID'],
    output: ['Address|null'],
    idempotency: '只读接口'
  },
  saveAddress: {
    purpose: '新增或编辑收货地址并维护默认地址',
    input: ['input.name', 'input.phone', 'input.province', 'input.city', 'input.district', 'input.detail', 'input.isDefault?', '生产用户身份来自 wxContext.OPENID'],
    output: ['Address'],
    idempotency: '编辑按 addressId 覆盖'
  },
  deleteAddress: {
    purpose: '删除用户收货地址',
    input: ['addressId', '生产用户身份来自 wxContext.OPENID'],
    output: ['Address[]'],
    idempotency: '重复删除返回当前地址簿'
  },
  setDefaultAddress: {
    purpose: '设置默认收货地址',
    input: ['addressId', '生产用户身份来自 wxContext.OPENID'],
    output: ['Address[]'],
    idempotency: '重复设置返回当前地址簿'
  },
  adminLogin: {
    purpose: '后台管理员登录或校验管理员 openid 白名单',
    input: ['username/password 或 wxContext.OPENID'],
    output: ['AdminSession'],
    idempotency: '登录态短期有效'
  },
  adminListCategories: {
    purpose: '后台读取分类列表',
    input: ['token'],
    output: ['Category[]'],
    idempotency: '只读接口'
  },
  adminSaveCategory: {
    purpose: '后台新增或编辑分类',
    input: ['token', 'input'],
    output: ['Category'],
    idempotency: '编辑按 categoryId 覆盖'
  },
  adminListProducts: {
    purpose: '后台读取商品列表',
    input: ['token'],
    output: ['Product[]'],
    idempotency: '只读接口'
  },
  adminGetProducts: {
    purpose: '兼容旧命名：后台读取商品列表，建议迁移到 adminListProducts',
    input: ['token'],
    output: ['Product[]'],
    idempotency: '只读接口'
  },
  adminSaveProduct: {
    purpose: '后台新增或编辑商品、图片、规格库存',
    input: ['token', 'input'],
    output: ['Product'],
    idempotency: '编辑按 productId 覆盖；新增可带 clientRequestId'
  },
  adminListOrders: {
    purpose: '后台按条件筛选订单列表',
    input: ['token', 'filter.status?', 'filter.orderNo?', 'filter.phone?', 'filter.productKeyword?', 'filter.hasAftersale?'],
    output: ['Order[]'],
    idempotency: '只读接口'
  },
  adminGetOrder: {
    purpose: '后台读取单个订单详情',
    input: ['token', 'orderId'],
    output: ['Order'],
    idempotency: '只读接口'
  },
  adminShipOrder: {
    purpose: '后台发货并记录物流、备注和操作人',
    input: ['token', 'orderId', 'delivery.company', 'delivery.trackingNo', 'delivery.adminRemark?'],
    output: ['Order'],
    idempotency: '同一订单重复发货应校验状态或返回当前物流'
  },
  adminUpdateOrder: {
    purpose: '后台发货并记录物流、备注和操作人',
    input: ['token', 'orderId', 'delivery.company', 'delivery.trackingNo', 'delivery.adminRemark?'],
    output: ['Order'],
    idempotency: '同一订单重复发货应校验状态或返回当前物流'
  },
  adminUpdateAftersale: {
    purpose: '后台驳回、退款、补发或完成售后',
    input: ['token', 'input.id', 'input.status', 'input.resolution?', 'input.refundAmount?', 'input.reshipInfo?'],
    output: ['Aftersale'],
    idempotency: '退款以 refundRecordNo/idempotencyKey 去重，避免重复退款'
  }
}

function response(functionName, event = {}) {
  return {
    success: false,
    errorCode: 'CLOUD_NOT_CONFIGURED',
    errorMessage: `${functionName} 云函数尚未接入真实微信云开发/微信支付，请切换 mock-server 模式或完成云函数部署后再调用。`,
    requestId: `cloud_stub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    data: {
      functionName,
      contract: contracts[functionName] || {
        purpose: '预留云函数',
        input: ['见 docs/cloud-payment-integration-plan.md'],
        output: ['ApiResponse<T>'],
        idempotency: '按业务主键或 idempotencyKey 设计'
      },
      receivedKeys: Object.keys(event || {}),
      commonErrorCodes: [
        'CLOUD_NOT_CONFIGURED',
        'UNAUTHORIZED',
        'INVALID_INPUT',
        'NOT_FOUND',
        'INVALID_STATE',
        'OUT_OF_STOCK',
        'PAYMENT_FAILED',
        'PAYMENT_DUPLICATED',
        'ORDER_NOT_FOUND',
        'STOCK_NOT_ENOUGH',
        'AFTERSALE_INVALID_STATUS',
        'ADDRESS_UNDELIVERABLE'
      ]
    }
  }
}

module.exports = { response }
