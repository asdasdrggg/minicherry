# 云开发与微信支付接入计划

当前版本默认使用 `mock-server`，真实云开发和微信支付尚未接入。后续迁移时尽量保持前后端 API 名称不变，只替换实现。

## 需要替换的接口

| 本地接口 | 当前实现 | 生产替换 |
| --- | --- | --- |
| `getHomeData` / `listProducts` / `getCategories` / `getProductDetail` | `CherryShopService` + `mock-server/db.json` | 云数据库 `products/categories/banners/settings` 查询，按上架状态、分类和排序读取 |
| `quoteOrder` | 本地金额试算 | 云函数读取实时商品规格和库存后试算，用户身份来自 `wxContext.OPENID` |
| `createOrder` | Mock Server 串行队列 + 预扣库存 | 云数据库事务或原子更新：校验上架、限购、库存，创建订单快照，扣减库存；核销优惠券并写 `couponSnapshot`；用户身份来自 `wxContext.OPENID` |
| `createPayment` | `MockPaymentProvider` | 微信支付 JSAPI 下单，返回 `wx.requestPayment` 参数；用户身份来自 `wxContext.OPENID` |
| `payCallback` | Mock `applyPaymentResult` | 微信支付回调验签、解密资源、按 `out_trade_no/transaction_id` 幂等入账 |
| `cancelOrder` / 超时取消 | 本地释放库存 | 云函数定时任务或延迟队列释放库存，幂等处理已取消订单 |
| `listCart` / `addCart` / `updateCart` / `removeCartItem` | Mock Server 共享购物车 | 云数据库 `cart_items`，openid 来自云函数上下文 |
| `listAddresses` / `saveAddress` / `deleteAddress` / `setDefaultAddress` | Mock Server 地址簿 | 云数据库 `addresses`，openid 来自云函数上下文；可结合 `wx.chooseAddress` 降级 |
| `uploadAftersaleImage` | `mock-server/uploads` 或 data URL | 云存储上传，返回 `fileID`/临时 URL/缩略图 |
| `applyAftersale` | 本地售后单 | 云数据库写售后单，图片使用云存储 fileID |
| `adminUpdateAftersale` | 本地状态流转 | 调用微信支付退款接口，写退款记录，补发写物流信息和操作日志 |
| `adminListCategories` / `adminSaveCategory` / `adminSaveProduct` / `adminUpdateInventory` | 本地 JSON 持久化 | 云数据库分类、商品表、规格表或嵌套规格原子更新 |

## 云数据库建议集合

- `products`：商品基础信息、图片、说明、状态、排序，可嵌套 `specs`。
- `categories`：分类、排序和启停状态。
- `banners`：首页运营位、跳转目标和启停状态。
- `coupons`：优惠券模板（满减/免运费、门槛、面额、有效期、状态、库存）。
- `userCoupons`：用户领取记录（openid、couponId、unused/used/expired、usedOrderId），用于领取、结算选择、下单核销与全额退款归还。
- `carts`：购物车 openid、productId、specId、quantity、checked。
- `addresses`：收货地址、默认地址。
- `orders`：订单主表，保存商品/规格快照、金额、地址、状态、支付状态、物流、操作日志。
- `stockLocks`：预扣、释放、消费记录。
- `aftersales`：售后单、原因、图片、退款/补发结果、处理人、操作日志。
- `refundRecords`：退款单号、退款金额、退款状态、幂等键。
- `paymentEvents`：支付回调事件、交易号、幂等键、原始回调摘要。
- `auditLogs`：后台关键操作日志。
- `settings`：公告、配送范围、售后政策、客服方式、隐私和用户协议。
- `admins`：管理员身份、角色、openid 白名单或服务端账号。
- `files`：商品图、轮播图、售后凭证的云存储 fileID、URL、MIME、大小、归属。

## 支付幂等策略

1. `createPayment` 使用订单号作为 `out_trade_no`，并保存 `prepay_id`。
2. 支付回调以 `transaction_id` 和 `out_trade_no` 建唯一索引。
3. 重复成功回调：若金额和交易号一致，直接返回成功。
4. 金额不一致、订单已取消、交易号冲突：记录异常并返回业务错误。
5. 前端 `wx.requestPayment` 成功只作为用户体验反馈，最终状态以 `payCallback` 为准。
6. cloud 模式前端支付成功后应进入“等待支付确认”状态，轮询 `getOrderDetail`，直到 `payCallback` 写入支付状态。

## 订阅消息预留

mock-server 模式只记录按钮和操作日志，不真实发送订阅消息。正式云环境建议增加 `sendSubscribeMessage` 云函数，并在以下节点调用：

- 支付成功：`payCallback` 幂等入账后发送支付成功提醒。
- 发货提醒：`adminShipOrder` 写入物流后发送发货通知。
- 售后结果：`adminUpdateAftersale` 驳回、退款、补发时发送审核结果。
- 退款结果：`refundCallback` 确认退款成功或失败后发送退款进度。

前端应在支付前、订单详情页或售后提交前调用 `wx.requestSubscribeMessage` 请求模板授权；模板 ID 放在云函数环境变量或 `settings` 集合，不能硬编码到前端。

## 库存策略

当前 Mock 策略是“创建订单即预扣库存”。生产可继续使用该策略，但必须：

- 创建订单时在事务内扣库存，库存不足时回滚。
- 待支付超时取消、用户主动取消、支付失败后的业务取消都释放库存。
- 已支付订单退款是否回补库存需按售后类型配置。坏果退款通常不回补，发货前全额取消可回补。
- 商品软删除不影响历史订单快照。

## 云函数返回格式

所有云函数统一返回：

```json
{
  "success": true,
  "data": {}
}
```

失败返回：

```json
{
  "success": false,
  "errorCode": "INVALID_STATE",
  "errorMessage": "当前订单不能支付"
}
```

错误码沿用 `shared/src/constants/errorCode.ts`。`cloudfunctions/_common/notConfigured.js` 已为所有当前前端会调用的接口返回结构化 contract，可作为正式实现清单。
