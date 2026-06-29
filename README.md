# 汉源水果特产专卖微信小程序商城 Mock 版

这是面向汉源车厘子与汉源水果特产销售的本地可验收版本，品牌统一为“汉源水果特产专卖”。项目包含微信原生小程序、Vue 3 商家后台、共享业务层、本地 Mock Server、Mock 支付、库存锁、购物车、地址簿、订单、发货、售后、退款记录、收藏/足迹和持久化数据。默认验收模式是 `mock-server`，小程序和后台共享同一份 JSON 数据。

仍未完成且必须依赖真实资质/环境的事项：小程序官方审核、正式微信支付商户号、外网服务器或正式微信云开发环境。

## 目录

```text
shared/         类型、Mock 数据、金额、库存、订单状态机、售后、支付抽象、业务服务
miniprogram/    微信小程序用户端
admin/          Vue 商家后台
mock-server/    本地 Mock API、db.json 持久化、上传文件存储
cloudfunctions/ 云函数接口名称与结构化 contract
tests/          业务单测、Mock 流程测试、小程序 Agent 流程
docs/           测试报告、图片来源、云支付接入计划
```

## 安装与重置

推荐把项目放在 ASCII 干净路径下运行，例如 `D:\cherry-shop` 或 `~/cherry-shop`。不要在包含 `#`、空格、URL 转义字符或中文转义片段的目录中运行 Vite/Vitest；如果遇到测试从 `/tests/...` 等异常根路径解析，先移动到干净目录，删除依赖后重新 `npm install`。

首次接手或跨平台运行时，先清理旧产物再安装：

```powershell
Remove-Item -LiteralPath node_modules,admin\node_modules,miniprogram\miniprogram_npm,admin\dist,.tools,.wechat-agent,.wechat-agent-runs,mock-server\db.json,mock-server\uploads -Recurse -Force -ErrorAction SilentlyContinue
npm install
npm run sync:miniprogram-shared
npm run reset:mock-data
```

不要提交或打包 `node_modules/`、`admin/node_modules/`、`.tools/**/node_modules`、`.tools/**/.git`、`admin/dist/`、`mock-server/db.json`、`mock-server/uploads/`、日志、coverage、`.wechat-agent/`、`.playwright-mcp/`。

## 三种运行模式

小程序配置在 [miniprogram/config/env.ts](./miniprogram/config/env.ts)：

- `APP_MODE = 'mock-server'`：默认模式。小程序和后台都请求 `http://127.0.0.1:8787`，共享同一份 Mock 数据。
- `APP_MODE = 'local-only'`：小程序只使用本地 `wx storage`，后台需显式设置 `VITE_APP_MODE=local-only` 才会使用浏览器 localStorage。
- `APP_MODE = 'cloud'`：调用预留云函数接口。当前会返回 `CLOUD_NOT_CONFIGURED`，不能作为生产环境。

开发调试时也可以在微信开发者工具 console 中临时写入：

```js
wx.setStorageSync('CHERRY_APP_MODE', 'mock-server')
wx.setStorageSync('CHERRY_MOCK_SERVER_BASE_URL', 'http://127.0.0.1:8787')
```

清除这两个 Storage key 后恢复源码默认值。正式交付建议仍以源码默认 `mock-server` 为准。

后台默认也是 `mock-server`。如果 Mock Server 未启动，后台会显示“Mock 服务未启动或不可访问”，不会静默切换到 localStorage。

## 本地联调

```bash
npm run dev:mock-server
npm run dev:admin
```

后台地址以 Vite 输出为准，通常是 `http://127.0.0.1:5173`。管理员账号：

- 用户名：`admin`
- 密码：`cherry2026`

Mock 支付支持成功、失败、取消三种结果。成功后订单进入待发货；失败/取消保留待支付，可继续支付或取消；待支付订单超时会自动取消并释放库存。

## 检查命令

```bash
npm run typecheck
npm run lint
npm run check:content
npm run test
npm run test:business
npm run test:flow
npm run build:admin
```

## 微信开发者工具

导入项目根目录，根目录 [project.config.json](./project.config.json) 已配置：

- `miniprogramRoot = miniprogram/`
- `cloudfunctionRoot = cloudfunctions/`
- `appid = touristappid`，仅用于本地游客模式。上传、提审、云开发和微信支付前必须替换成你自己的小程序 AppID。

server 模式下需在微信开发者工具中开启“不校验合法域名、web-view、TLS 版本以及 HTTPS 证书”。

工具脚本：

```bash
npm run wxmp:devtools:doctor
npm run wxmp:runner:doctor
npm run wxmp:open
npm run wxmp:dev
npm run wxmp:home-smoke
```

如果真机调试，不能使用 `127.0.0.1`，需要将 `MOCK_SERVER_BASE_URL` 改成电脑局域网 IP，并用 `MOCK_SERVER_HOST=0.0.0.0` 启动 Mock Server。

## 业务闭环

1. 小程序首页展示 Banner、搜索、分类、商品、价格、库存、配送和售后入口。
2. 分类页支持 sticky 搜索、搜索历史、热门词、分类、价格区间、库存状态、场景标签、综合/价格/库存/销量/新品排序和分页加载。
3. 商品详情支持轮播图、优惠标签、规格、库存、限购、采摘批次、商品参数、储存建议、坏果赔付、客服、收藏、分享、加入购物车和立即购买。
   - 库存为 0、下架或售罄规格不会默认进入可购买状态。
   - 详情页本地 Mock 支持收藏和浏览足迹。
4. 购物车支持勾选、改数量、删除和逐单结算。
5. 地址簿支持新增、编辑、删除、设默认，并预留 `wx.chooseAddress` 降级。
6. 订单确认自动读取地址簿，展示运费、优惠券、买家留言、协议勾选和支付倒计时提示。协议默认不勾选，必须手动阅读并同意《用户服务协议》《隐私保护指引》《售后规则》后才能提交。
   - 下单支持 `clientRequestId` 幂等保护，弱网重试不会重复生成订单或重复扣库存。
   - 支持真实优惠券：在“我的-优惠券”领取，结算页选择可用券（满减券需满足门槛、免运费券抵扣运费），下单写入券快照并核销；全额退款归还优惠券。
7. Mock 支付成功后后台订单列表可立即看到同一笔订单；失败/取消保留待支付，可继续支付或取消。
   - cloud/prod 模式下 `wx.requestPayment` 成功只代表调起成功，最终支付状态以服务端 `payCallback` 为准，支付结果页进入“支付处理中”并轮询订单状态。cloud/prod 用户身份必须由云函数 `wxContext.OPENID` 或服务端 session 获取，不能信任前端传入的 openid。
8. 后台录入快递公司和单号后，用户端订单进入待收货并展示物流轨迹。
9. 用户确认收货后可申请坏果/少重/包装破损等售后；待发货订单只允许未发货退款。
10. 后台可驳回、部分退款、全额退款、补发和完成补发；退款会写入 `refundRecords`，状态同步到用户端。
11. 用户中心预留订阅提醒入口，覆盖支付成功、发货提醒、售后结果和退款结果；mock 模式只记录预留，正式环境需配置模板 ID 和发送云函数。
12. 收藏和浏览足迹在“我的”中有独立页面，支持继续查看商品详情。
13. Mock 售后图片上传限制 jpg/png/webp、2MB 大小和安全文件名；正式环境需替换为云存储或对象存储。

## 后续云开发/微信支付

详见 [docs/cloud-payment-integration-plan.md](./docs/cloud-payment-integration-plan.md)。生产接入时必须以服务端支付回调验签结果作为最终支付状态来源，并使用云数据库事务或原子更新处理库存扣减、释放和退款幂等。

## 安全与上线

- AppID、密钥、admin 鉴权、合法域名、依赖策略见 [docs/security-notes.md](./docs/security-notes.md)。
- 上线清单见 [docs/launch-checklist.md](./docs/launch-checklist.md)。
- 本次修复报告见 [docs/fix-report-2026-06-16.md](./docs/fix-report-2026-06-16.md)。
