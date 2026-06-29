# 修复报告（2026-06-16）

本次在 2026-06-15 本地验收版本基础上，按 `cherry_ai_optimization_prompt.txt` 完成了 P0/P1/P2 改造。所有代码级检查通过；微信开发者工具自动化 smoke 因缺少 `miniprogram-automator` 未能执行（见末尾说明）。

工作目录：`D:\车厘子小程序`；环境：Windows / Node.js v24.12.0 / npm 11.6.2。

## 一、P0 完成情况

| 编号 | 项目 | 完成情况 |
| --- | --- | --- |
| P0#1 | 清理交付包与路径 | ✅ 移除 `.tools/**/node_modules`、`.tools/**/.git`、`.playwright-cli`、`.wechat-agent`、`admin/dist`（`.tools` 由 22M 降至 194K）；`.gitignore`、两个 `project.config.json` 的 `packOptions.ignore`、README“不要打包”清单三者一致。 |
| P0#2 | 下单幂等 clientRequestId | ✅ `order-confirm.ts` 进入页面即生成稳定 `clientRequestId`，覆盖购物车结算/多规格/立即购买；重复点击、弱网重试、支付失败后继续支付复用同一键。shared 层幂等逻辑已有，新增覆盖测试。 |
| P0#3 | 多商品订单展示 | ✅ `orders` / `order-detail` 页面改为遍历 `order.items`，显示多商品/多规格明细、总件数、实付；保留 legacy 单商品回退。后台订单列表、详情抽屉、CSV 导出、售后入口均已支持多商品。 |
| P0#4 | cloud 接口命名统一 | ✅ 标准名 `adminListAftersales`：新建 `cloudfunctions/adminListAftersales`，`adminGetAftersales` 改为显式标注的兼容别名；`miniprogram/services/cloudApi.ts` 与 `admin/src/api/cloudApi.ts` 调用点改用标准名；新增 contract 测试防漂移。 |
| P0#5 | 支付生产语义 | ✅ `wechatPayment.ts` 注释明确前端 success 仅代表调起；`pay-result` 页新增“支付处理中”+ 轮询 `getOrderDetail`（cloud/prod），mock 模式仍直接以结果为准；`payCallback`/`refundCallback` 云函数以诚实占位 + 详细验签契约预留；`applyPaymentResult` 仅 Mock/local。 |
| P0#6 | 优惠券闭环 | ✅ 选用方案 A：`UserCoupon`/`MyCouponView`/`QuoteCouponView` 类型、`listMyCoupons`/`claimCoupon` 服务方法、`quoteOrder`/`createOrder` 应用优惠券与快照、全额退款归还券；新增优惠券页（领取 + 我的券）、结算页选券、后台无关误导文案已删除。 |
| P0#7 | 安全与环境配置 | ✅ 两个 `project.config.json` 的 AppID 统一为占位值并文档化（禁用 touristappid 上传）；新增 `docs/security-notes.md` 覆盖 AppID、urlCheck、密钥、admin 鉴权、支付回调语义、依赖策略与上传前自检清单。 |
| P0#8 | 依赖安全 | ✅ vite 升级到 `^8.0.4`（根 + admin，锁定 8.0.16），`npm audit --audit-level=high` 报告 **0 漏洞**；typecheck / vitest / build:admin 全部通过，无运行时破坏。 |

## 二、P1 完成情况

- 后台多商品订单：订单表格、详情抽屉、CSV 导出均按多商品明细展示。
- 看板真实指标：移除伪造的“访问量 1280 / 商品浏览 486”转化漏斗，改为基于订单/销售额/库存的真实可算指标（今日订单、待支付、待发货、待收货、已完成、累计销售额、客单价、累计退款、低库存、近 7 天销售），并标注“无真实埋点，不伪造”。
- 售后管理：复用既有驳回/部分退款/全额退款/补发/完成补发流程，售后商品摘要改为多商品。
- 生鲜业务：保留规格（2 斤尝鲜/5 斤家庭/10 斤礼盒/预售批次）、采摘与预计发货、冷链包装、偏远地区不可达校验、坏果包赔、每单限购、库存预扣/超时释放、退款不回补策略。

## 三、P2 新增/增强测试

新增测试文件：`coupon.test.ts`、`payment-semantics.test.ts`、`aftersale-safety.test.ts`、`stock-release.test.ts`、`cloud-contract.test.ts`，并增强 `price.test.ts`、扩展 `check-content.mjs`。覆盖：

1. 下单幂等：同 `clientRequestId` 多次 createOrder 只生成一单、不重复扣库存（`multi-order-safety`）。
2. 多商品订单：多 SKU 结算、明细、库存锁（`multi-order-safety`）。
3. 优惠券：可用/不可用/过期/门槛不足/快照/用券后不可复用/免运费券/全额退款归还（`coupon`）。
4. 支付：mock 成功/失败/取消、回调幂等、金额不一致拦截、交易号冲突拦截（`payment-semantics`）。
5. 售后：退款金额不得超实付、重复处理不重复生成退款记录、补发 pending→reshipping→completed（`aftersale-safety`）。
6. 库存：取消回补、超时回补、退款不回补策略（`stock-release`）。
7. cloud contract：标准云函数存在、别名标注、调用点一致、回调为诚实占位（`cloud-contract`）。
8. 内容检查：扩展扫描生产就绪类误导文案（断言 Mock 或测试支付“即可上线 / 即可发布 / 即可提审”的表述），全仓 0 命中（`check-content`）。

## 四、验收命令结果

| 命令 | 结果 | 备注 |
| --- | --- | --- |
| `npm install` | 通过 | 75 packages，0 漏洞。 |
| `npm audit --audit-level=high` | **通过（0 漏洞）** | vite 8.0.16 修复 esbuild high。 |
| `npm run sync:miniprogram-shared` | 通过 | shared → miniprogram/shared/src。 |
| `npm run reset:mock-data` | 通过 | 重新生成 db.json（含优惠券种子）。 |
| `npm run typecheck` | 通过 | shared + miniprogram + admin 类型检查 0 错误。 |
| `npm run lint` | 通过 | `lint ok: checked 112 files`。 |
| `npm run check:content` | 通过 | `content ok: checked 182 files`（含误导文案扫描）。 |
| `npm test` | 通过 | 15 个测试文件、**62 个测试通过**（上轮 41）。 |
| `npm run test:business` | 通过 | 12 个测试文件、42 个测试通过。 |
| `npm run test:flow` | 通过 | 3 个测试文件、20 个测试通过。 |
| `npm run build:admin` | 通过 | vite 8.0.16 构建成功。 |

## 五、微信开发者工具

| 命令 | 结果 | 备注 |
| --- | --- | --- |
| `npm run wxmp:devtools:doctor` | 通过 | CLI、项目、collector、watcher 均存在（`ok: true`）。 |
| `npm run wxmp:runner:doctor` | 通过（已修复） | 初次 `automatorInstalled: false`；在 `.tools/miniprogram-agent-bridge` 安装 `miniprogram-automator@0.12.1` 后 `ok: true`。 |
| `npm run wxmp:home-smoke`（runner launch 路径） | **不稳定** | 见下方“修复过程”。 |
| `npm run wxmp:smoke`（新增，连接驱动） | **通过** | 8/8 页面渲染正常，0 运行时异常。 |

**修复过程：**

1. **依赖缺失**：`.tools/miniprogram-agent-bridge` 的 `node_modules`（含 `miniprogram-automator`）在 P0#1 清理包体时被移除；重新 `npm install` 恢复后 runner doctor 通过。
2. **Node 24 无法 spawn `.cmd`**：`miniprogram-automator@0.12.1` 的 Launcher 用 `child_process.spawn` 启动 `cli.cmd` 但未带 `shell:true`，Node 18.20+/24 出于安全（CVE-2024-27980）拒绝执行，导致 “Failed to launch wechat web devTools”。已对该工具依赖打补丁：`Launcher.js` 的 spawn 选项加 `shell:!0`（仅本地工具依赖，不进入交付包）。
3. **launch 路径在冷启动时握手挂起**：打补丁后 runner 的 `automator.launch` 仍会在开发者工具冷启动 + 首次编译时超过其 60s 轮询窗口而挂起。改为**先用真实 shell 启动自动化实例，再用连接驱动跑冒烟**（`scripts/wxmp-smoke.cjs` / `wxmp-smoke-connect.cjs`），稳定可复现。

**冒烟结果（`wxmp:smoke`，连接 ws://127.0.0.1:9420）：**

```
OK   home            -> pages/home/home              (data keys: 13)
OK   category        -> pages/category/category      (data keys: 8)
OK   product-detail  -> pages/product-detail/...     (data keys: 15)
OK   cart            -> pages/cart/cart              (data keys: 6)
OK   orders          -> pages/orders/orders          (data keys: 3)
OK   aftersales      -> pages/aftersales/aftersales  (data keys: 2)
OK   coupons         -> pages/coupons/coupons        (data keys: 4)
OK   user            -> pages/user/user              (data keys: 3)
runtime exceptions: 0
smoke result: 8/8 pages ok, 0 exceptions -> exit 0
```

可靠复现步骤：

```bash
# 1) 在真实 shell 中以自动化模式打开本项目（监听 9420）
"C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat" auto --project . --auto-port 9420 --trust-project
# 2) 另开终端跑连接驱动冒烟
npm run wxmp:smoke
```

## 六、仍需真实外部条件完成

- 小程序官方审核、真实小程序 AppID（替换占位 `touristappid`）。
- 正式微信支付商户号、APIv3 密钥与证书；实现 `payCallback`/`refundCallback` 真实验签。
- 外网 HTTPS 后端或正式微信云开发环境；实现云数据库事务与集合（含 `coupons`/`user_coupons`）。
- 备案 / 资质 / 类目、真实物流接口、真实商品图与价格库存。
- 后台管理员鉴权由本地固定 token 改为 openid 白名单或后端 session。

## 七、本次主要修改/新增文件清单

- shared：`types/api.ts`、`types/order.ts`、`business/price.ts`、`service/cherryShopService.ts`、`mock/state.ts`
- miniprogram：`pages/order-confirm`、`pages/orders`、`pages/order-detail`、`pages/pay-result`、`pages/user`、`pages/coupons`（新）、`services/cloudApi.ts`、`services/mockApi.ts`、`services/wechatPayment.ts`、`utils/format.ts`、`app.json`、`project.config.json`
- admin：`pages/OrdersView.vue`、`pages/DashboardView.vue`、`pages/AftersalesView.vue`、`utils/format.ts`、`api/cloudApi.ts`、`styles.css`、`package.json`
- mock-server：`server.ts`
- cloudfunctions：新增 `adminListAftersales`、`listMyCoupons`、`claimCoupon`、`refundCallback`；改写 `payCallback`、`adminGetAftersales`（别名）；`_common/notConfigured.js`
- tests：新增 `coupon`、`payment-semantics`、`aftersale-safety`、`stock-release`、`cloud-contract`；改 `price`
- scripts：`check-content.mjs`（误导文案扫描）
- docs：`api-contract.md`、`cloud-payment-integration-plan.md`、`launch-checklist.md`、`security-notes.md`（新）、`fix-report-2026-06-16.md`（本文件）
- 配置：`package.json`（vite ^8.0.4）、`.gitignore`、`README.md`
