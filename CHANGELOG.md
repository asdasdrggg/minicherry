# CHANGELOG

## 2026-06-16（P0/P1/P2 优化改造，按 cherry_ai_optimization_prompt.txt）

### P0

- **下单幂等**：`order-confirm` 进入页面即生成稳定 `clientRequestId` 并随 `createOrder` 提交，覆盖购物车/多规格/立即购买；弱网重试与重复点击不会重复生成订单或重复扣库存。
- **多商品订单展示**：`orders`、`order-detail` 改为遍历 `order.items`，显示多商品/多规格明细、总件数、实付，保留 legacy 单商品回退；后台订单列表、详情抽屉、CSV 导出、售后入口同步支持多商品。
- **cloud 契约命名**：标准名 `adminListAftersales`，新建对应云函数，`adminGetAftersales` 改为显式兼容别名；miniprogram/admin 的 cloudApi 调用点统一改用标准名。
- **支付生产语义**：`wechatPayment` 注释明确前端 success 仅代表调起；`pay-result` 新增 cloud/prod “支付处理中”+ 轮询 `getOrderDetail`；`payCallback`/`refundCallback` 云函数以诚实占位 + 详细验签契约预留。
- **优惠券闭环**：新增 `UserCoupon`/`MyCouponView`/`QuoteCouponView`、`listMyCoupons`/`claimCoupon`、`quoteOrder`/`createOrder` 应用优惠券与 `couponSnapshot`、全额退款归还券；新增优惠券页（领取+我的券）、结算页选券；删除“满 500 减 20”等误导固定文案。
- **安全与环境**：两个 `project.config.json` AppID 统一为占位值（禁用 touristappid 上传）；新增 `docs/security-notes.md`。
- **依赖安全**：vite 升级到 `^8.0.4`（8.0.16），`npm audit --audit-level=high` 报告 0 漏洞。
- **交付清理**：移除 `.tools/**/node_modules`、`.tools/**/.git`、`.playwright-cli`、`.wechat-agent`、`admin/dist`；`.gitignore`/`packOptions`/README 三者一致。

### P1

- 后台多商品订单展示（表格/详情/CSV）、看板改用真实可算指标（移除伪造访问量/转化漏斗，新增客单价、累计退款、待支付/待收货/已完成等）、售后商品摘要支持多商品。
- 生鲜业务：保留规格/采摘/预计发货/冷链/偏远不可达/坏果包赔/限购/库存预扣与超时释放、退款不回补策略。

### P2

- 新增测试：`coupon`、`payment-semantics`、`aftersale-safety`、`stock-release`、`cloud-contract`；增强 `price`；扩展 `check-content` 扫描生产就绪类误导文案。测试总数 41 → **62**。

### 文档

- 新增/更新：`docs/security-notes.md`、`docs/ui-sources.md`、`docs/fix-report-2026-06-16.md`；更新 `api-contract.md`、`cloud-payment-integration-plan.md`、`launch-checklist.md`、`README.md`。

## 2026-06-16

### 本轮增量

- 修复小程序 `prod` 模式支付 Provider 错误落回 Mock 的 P0 问题；`cloud/prod` 统一选择 `WechatPaymentProvider`，入口调用生产配置校验。
- 调整运行配置校验：默认本地 Mock Server 地址只服务本地模式；cloud/prod 仅在显式配置本地 Mock 地址时拦截，并继续强制 prod HTTPS、支付和上传配置。
- 为订单增加 `clientRequestId` 持久化幂等键，同一用户同一幂等键重试直接返回原订单，不重复扣库存或生成库存锁。
- 统一 shared/local-only 与 Mock Server 上传校验，限制 jpg/png/webp、2MB 大小和安全文件名，补 webp 响应类型。
- 商品详情新增本地 Mock 收藏与浏览足迹；我的页面新增“我的收藏”“浏览足迹”入口。
- 修复商品详情售罄规格仍显示购买数量 1 的问题，全部售罄时不选中可购规格且数量为 0。
- 新增 `docs/api-contract.md`，补齐用户端、后台、支付回调、退款回调和上传对象存储契约。
- 新增测试覆盖下单幂等、上传安全校验、prod/cloud 不走 Mock 支付。

### 小程序端

- 新增独立售后记录页 `pages/aftersales/aftersales` 和售后详情页 `pages/aftersale-detail/aftersale-detail`，用户中心“售后记录”不再跳转到 policy 页。
- 购物车结算支持多选商品一次性进入订单确认，订单确认页支持多商品、多 SKU、多数量展示与提交。
- 订单确认页展示商品明细、配送方式、总件数、运费、满减、实付金额、买家留言、协议勾选和不可配送地址提示。
- 修复用户中心订单状态跳转竞态：先写入目标状态，再切换到订单 tab。
- 增加 `requiredPrivateInfos: ["chooseAddress"]`，补齐 sitemap、tabBar 图标和售后页面路由。
- 加强运行模式校验：`local-only`、`mock-server`、`cloud`、`prod` 分开；cloud/prod 不再允许 fallback 到 `mock_user_001`。

### Shared 业务层

- `CreateOrderInput`、`QuoteOrderInput` 扩展 `items`，保留单商品字段兼容旧调用。
- 订单试算支持多商品明细、总件数、满 298 包邮、满 500 减 20、运费聚合和不可配送区域校验。
- 创建订单时按多 SKU 预扣库存、生成多条库存锁、生成完整订单 items 快照。
- 取消订单和超时取消会按订单 items 全量释放库存，并在库存锁上记录 `releasedAt`。
- 后台补库存时，如果商品原状态为 `sold_out` 且恢复正库存，自动恢复为 `on_sale`。
- 后台订单商品关键词筛选支持搜索订单内所有 SKU。
- 新增 `adminListAuditLogs`，用于后台展示商品、库存、订单、支付、售后等关键操作日志。
- API 响应类型增加 `requestId`，错误码增加 `PAYMENT_DUPLICATED`、`ORDER_NOT_FOUND`、`STOCK_NOT_ENOUGH`、`AFTERSALE_INVALID_STATUS`、`ADDRESS_UNDELIVERABLE`、`CLOUD_NOT_CONFIGURED`。

### Mock Server / 云函数契约

- Mock Server JSON 响应统一补 `requestId`。
- 新增 `adminListAuditLogs` Mock API。
- 统一后台发货云函数命名为 `adminShipOrder`，旧 `adminUpdateOrder` 仅保留兼容占位。
- 云函数占位响应补 `requestId` 和扩展错误码清单。

### Vue 管理后台

- 新增“操作日志”页面，展示时间、操作人、动作、对象和说明。
- 后台 API 增加 `auditLogs`。
- `cloud/prod` 模式不再误用 mock 后台 API。
- 顶层导航文案恢复为正常中文。

### 测试

- 新增 `tests/business/multi-order-safety.test.ts`，覆盖多商品购物车结算、取消释放多库存锁、不可配送区域、售罄补库存恢复。
- 小程序 Agent smoke 增加售后记录页观察。

### 配置与交付

- `project.config.json` 和 `miniprogram/project.config.json` 增加上传排除项。
- `.gitignore` 补充输出、截图、微信工具缓存等临时产物。
- 新增根目录 `TEST_REPORT.md`、`DEPLOY_GUIDE.md`、`REVIEW_CHECKLIST.md`。
