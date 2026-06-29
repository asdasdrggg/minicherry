# API Contract

本项目当前以 Mock Server 作为本地后端契约来源，`shared/src/types` 是小程序、Mock Server、后台和测试共享的类型源头。正式接入云函数或 HTTPS API 网关时，字段语义需保持兼容。

## 通用响应

```ts
interface ApiResponse<T> {
  success: boolean
  data?: T
  errorCode?: string
  errorMessage?: string
  requestId?: string
}
```

Mock Server 路径统一为 `POST /api/{method}`，云函数名与 `{method}` 保持一致。写接口必须在服务端串行化、事务化或使用数据库原子更新。

## 用户端接口

- `getHomeData()`：返回品牌名、首页副标题、主视觉文案、Banner、分类、优惠券、保障标签和推荐商品。优惠券返回 `claimedCount/totalStock` 用于展示已领、已抢完、未开始等状态。
- `listProducts({ keyword, categoryId, category, status, sort, sortBy, sortDirection, minPrice, maxPrice, stockStatus, sceneTags, page, pageSize })`：商品列表、搜索、分类筛选、价格区间、库存状态、场景标签、排序和分页。Mock Server 同时兼容 `{ filter: {...} }` 与直接 `{ page, pageSize, keyword }` 入参。

  ```ts
  interface ProductListResult {
    items: Product[]
    total: number
    page: number
    pageSize: number
    hasMore: boolean
  }
  ```

  `sort` 推荐值：`recommend`、`price_asc`、`price_desc`、`stock`、`sales`、`new`。旧字段 `sortBy/sortDirection` 继续保留兼容。
- `getProductDetail(productId)`：商品详情、规格、库存、批次、售后说明。
- `quoteOrder(input)`：订单试算，支持 `items` 多 SKU、地址配送校验、满减和运费。`couponId` 指向券模板 id（需用户已领取且当前可用），返回 `availableCoupons`（当前金额下可选用券及不可用原因）、`couponId`（实际生效券）、`appliedCouponName`。
- `createOrder(input)`：创建订单并预扣库存。`clientRequestId` 为幂等键，同一用户 + `clientRequestId` 重试返回同一订单，不重复扣库存。`couponId` 生效时会写入 `couponSnapshot` 并把对应用户券标记为已使用。mock/local 使用 `input.openid`；cloud/prod 必须忽略前端 openid 并使用 `wxContext.OPENID` 或服务端 session。
- `listMyCoupons(openid)`：返回用户已领取的优惠券及可用性（已过期/已使用原因）。mock/local 使用 openid；cloud/prod 用户身份来自服务端。
- `claimCoupon(openid, couponId)`：领取优惠券，同一用户同一券模板仅可领取一次，且校验 `totalStock`。mock/local 使用 openid；cloud/prod 用户身份来自服务端。
- `createPayment(orderId, openid)`：创建支付单。Mock 返回 mock 参数；正式环境由服务端用当前会话用户创建微信 JSAPI 预支付单并签名，不能信任前端 openid。
- `applyPaymentResult(orderId, openid, result)`：仅 Mock/local 使用，用于模拟支付回调。cloud/prod 前端不得调用它确认最终支付成功。
- `cancelOrder(orderId, openid, reason)`：仅待支付订单可取消，并释放库存锁。cloud/prod 需用服务端身份校验订单归属。
- `completeOrder(orderId, openid)`：待收货订单确认收货。cloud/prod 需用服务端身份校验订单归属。
- `listCart/addCart/updateCart/removeCartItem`：购物车展示失效、售罄、库存不足，并只结算有效勾选商品。
- `listAddresses/getDefaultAddress/saveAddress/deleteAddress/setDefaultAddress`：地址簿。
- `uploadAftersaleImage(input)`：Mock 上传售后凭证。仅允许 `image/jpeg`、`image/png`、`image/webp`，最大 2MB，服务端必须重写文件名并禁止路径穿越。
- `applyAftersale(input)`、`getMyAftersales(openid)`：售后申请和查询。
- `getSettings()`：协议、隐私、发货、售后和客服信息。

## 后台接口

- `adminLogin({ username, password })`：Mock 管理员账号 `admin/cherry2026`。
- `adminGetDashboard(token)`：今日订单数、销售额、待发货、售后待处理、库存预警、热销商品等。
- `adminListCategories/adminSaveCategory`：分类维护。
- `adminListProducts/adminSaveProduct/adminUpdateProductStatus/adminDeleteProduct/adminUpdateInventory`：商品、规格、库存、上下架。历史订单只使用订单快照，不受后续商品编辑影响。
- `adminListOrders/adminGetOrder/adminShipOrder/adminCompleteOrder`：订单筛选、发货、物流轨迹和后台完成。
- `adminListAftersales/adminUpdateAftersale`：售后驳回、部分退款、全额退款、补发、完成补发。`adminListAftersales` 为标准契约名；`adminGetAftersales`（旧命名）仅作为兼容别名保留，正式云环境应以 `adminListAftersales` 为准。全额退款会归还用户优惠券。
- `adminGetSettings/adminUpdateSettings`：店铺设置、公告、协议和售后配置。
- `adminListAuditLogs`：关键后台操作日志。

## 支付与回调

### createPayment

入参：

```ts
// mock/local 可传 openid；cloud/prod 只接受 orderId，用户身份来自服务端。
{ orderId: string; openid?: string }
```

出参：

```ts
{
  provider: 'mock' | 'wechat'
  orderId: string
  orderNo: string
  payAmount: number
  paymentParams: Record<string, unknown>
}
```

安全边界：

- `local-only/mock-server` 可返回 Mock 参数。
- `cloud/prod` 必须返回真实 `wx.requestPayment` 参数，且由服务端或云函数签名。
- prod 模式必须配置 HTTPS API、微信支付启用标记和上传存储配置。

### payCallback

正式环境只接受微信支付服务器回调。服务端必须完成验签、解密、查单、金额校验（`out_trade_no`、`amount.total`、`mchid`、`appid`、`transaction_id`）、openid/订单归属校验和幂等更新。成功后订单从 `pending_payment` 进入 `pending_delivery`，库存锁从 `locked` 变为 `consumed`。重复回调不得重复迁移状态或重复写入冲突交易号。

前端语义：`wx.requestPayment` 的 `success` 仅代表调起成功，**cloud/prod 模式不得据此置订单为 paid**。支付结果页进入“支付处理中”并轮询 `getOrderDetail`，直到 `payCallback` 写入支付状态或超时提示（见 `miniprogram/pages/pay-result`）。`applyPaymentResult` 仅 Mock/local 使用。

### refundCallback

退款由服务端申请并接收回调或主动查单确认。以 `out_refund_no` 幂等：重复回调必须返回成功，不重复写 `refundRecords`、不重复回补库存。确认后写入 `refundRecords`，更新售后状态和订单 `payStatus`。退款幂等键建议使用 `aftersaleId + amount + resolution`。全额退款归还用户优惠券，部分退款不归还（防套利）。

## 上传与对象存储

Mock Server 当前将文件保存到 `mock-server/uploads` 并返回 `/uploads/{filename}` URL。正式环境应替换为微信云存储或对象存储：

- 前端只上传临时文件或 base64，不携带存储密钥。
- 服务端校验 MIME、扩展名、大小和业务归属。
- 文件名由服务端生成，不信任用户输入路径。
- 存储读权限只开放必要对象或使用临时签名 URL。
