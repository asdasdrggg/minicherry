# 修复与验证报告 2026-06-15

## 本次主要修改

- `shared/src/service/cherryShopService.ts`：新增后台软删除商品、后台标记订单完成接口；继续通过服务层校验管理员 token 和订单状态机。
- `shared/src/constants/aftersale.ts`：新增售后原因和售后状态中文映射，供小程序和后台共用。
- `miniprogram/pages/*` 与 `miniprogram/components/*`：统一用户端品牌为“汉源水果特产专卖”，优化首页、商品卡片、详情页、确认订单、订单列表/详情、售后和我的页面交互。
- `admin/src/pages/*` 与 `admin/src/styles.css`：补商品软删除、订单详情、后台标记完成、售后中文状态和表单校验，增强窄屏表格滚动。
- `mock-server/server.ts`、`admin/src/api/*`、`miniprogram/services/*`、`cloudfunctions/*`：补齐新增接口在 mock/server/cloud 骨架中的路由。
- `tests/business`、`tests/mock-flow`：补支付失败、限购、地址校验、后台软删除、后台完成订单和售后中文映射测试。
- `README.md`、`docs/local-testing.md`、`docs/launch-checklist.md`：更新本地联调、Mock 支付、微信工具、正式上线前配置说明。

## 本地测试结果

- `npm install`：通过；重新安装 68 个包。npm audit 报告 2 个 high severity vulnerabilities，未执行 `npm audit fix --force`，避免破坏性升级。
- `npm run typecheck`：通过。
- `npm run lint`：通过，检查 94 个文件。
- `npm run check:content`：通过，检查 144 个文件。
- `npm run test`：通过，8 个测试文件、30 条测试全部通过。
- `npm run test:business`：通过，5 个测试文件、12 条测试全部通过。
- `npm run test:flow`：通过，3 个测试文件、18 条测试全部通过。
- `npm run build:admin`：通过，Vite 构建成功，输出在 `admin/dist/`。
- `npm run wxmp:devtools:doctor`：通过，DevTools CLI、项目路径、collector、watcher 检查均通过。
- `npm run wxmp:runner:doctor`：通过，runner adapter 和 automator 检查通过。
- `npm run wxmp:open`：失败，`miniprogram-agent-bridge` 调用 DevTools CLI 时出现 `spawn EINVAL`。
- `npm run wxmp:dev`：失败，collector/watcher 曾启动，但打开 DevTools 时同样出现 `spawn EINVAL`。
- `npm run wxmp:home-smoke`：失败，默认自动化端口 `9420` 被 `wechatdevtools.exe` 占用。
- 备用端口 `9421` smoke：超时，未产出可读报告；端口随后由 `wechatdevtools.exe` renderer 监听。未强制关闭用户的微信开发者工具进程。

## 已跑通的 Mock 闭环

Vitest 和临时 HTTP Mock Server 均验证通过：

- 用户浏览商品：通过，HTTP `getHomeData` 返回 3 个商品。
- 商品详情选择规格数量：通过，测试覆盖规格、库存和限购。
- 创建订单：通过，订单创建后扣减库存。
- Mock 支付成功：通过，订单进入 `pending_delivery`。
- Mock 支付取消/失败：通过，订单保持 `pending_payment`。
- 用户订单列表与详情：通过，服务层校验 openid，禁止查看他人订单。
- 后台登录：通过，`admin / cherry2026` 返回 `mock_admin_token`。
- 后台查看订单：通过，admin API 可读取订单详情。
- 后台发货：通过，订单进入 `pending_receipt` 并写入快递公司/单号。
- 用户查看发货状态：通过，用户订单详情可读到发货信息。
- 用户申请售后：通过，生成售后单并将订单置为售后中。
- 后台处理售后：通过，售后从 `pending` 到 `approved` 再到 `completed`，用户售后记录可读取更新。

临时 HTTP 验证使用独立端口 `8788` 和 `.tools/runtime/mock-flow-http-db.json`，验证后已关闭临时服务，未污染 `mock-server/db.json`。

## 本地服务

- Mock Server：`http://127.0.0.1:8787`，当前已启动。
- Admin：`http://127.0.0.1:5173`，当前已启动。
- HTTP 检查：后台首页返回 `200`，Mock Server `/health` 返回 `{ ok: true }`。

## 仍需人工或正式上线配置

- 小程序正式 AppID、备案、服务类目、隐私保护指引和官方审核。
- 微信支付商户号、API 证书/密钥、统一下单和支付回调验签。
- 正式微信云开发环境或外网服务器。
- 正式商品图片、真实价格库存、真实配送和售后规则。
- 管理员 openid 白名单。
- 正式微信客服配置。

## 微信工具未完成原因

微信开发者工具 CLI 本机可被发现，doctor 也通过；但桥接工具在打开 DevTools 时触发 `spawn EINVAL`。runner 默认端口 `9420` 已被微信开发者工具 renderer 占用，备用端口 `9421` 的 smoke 尝试超时且未产出报告。因此本次没有伪造微信开发者工具人工/Agent 预览通过。
