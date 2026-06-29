# 本地测试报告

> **已更新**：本文件记录 2026-06-15 的基线验收。2026-06-16 的本轮 P0/P1/P2 改造与最新命令结果见 [fix-report-2026-06-16.md](./fix-report-2026-06-16.md)（62 测试通过、`npm audit` 0 漏洞、vite 8）。以下为历史记录，部分数据已被本轮更新取代。

测试日期：2026-06-15  
测试环境：Windows / PowerShell / Node.js v24.12.0 / 微信开发者工具服务端口已开启  
工作目录：`D:\车厘子小程序`

## 结论

当前项目已达到本地 Mock 验收状态：用户端小程序、Vue 管理后台、Mock Server、Mock 支付、库存预扣/释放、订单、发货、售后、退款记录、地址、购物车和本地持久化均可联调。仍未包含微信官方审核、正式微信支付商户号、外网服务器和正式云环境。

## 命令结果

| 命令 | 结果 | 备注 |
| --- | --- | --- |
| `npm install` | 通过 | `up to date, audited 71 packages in 3s`。 |
| `npm audit --audit-level=high` | 未通过 | 2 个 high，均来自 Vite 依赖链中的 esbuild；官方修复路径会强制升级到 Vite 8，属于 breaking change，未在本轮业务交付中强行升级。 |
| `npm run sync:miniprogram-shared` | 通过 | shared 已同步到 `miniprogram/shared/src`。 |
| `npm run reset:mock-data` | 通过 | 重新生成 `mock-server/db.json` 并清理上传目录。 |
| `npm run typecheck` | 通过 | 小程序、shared、admin 类型检查通过。 |
| `npm run lint` | 通过 | `lint ok: checked 99 files`。 |
| `npm run check:content` | 通过 | `content ok: checked 163 files`。 |
| `npm test` | 通过 | 9 个测试文件、34 个测试通过。 |
| `npm run test:business` | 通过 | 6 个测试文件、16 个测试通过。 |
| `npm run test:flow` | 通过 | 3 个测试文件、18 个测试通过。 |
| `npm run build:admin` | 通过 | Vite build 成功，产物包含 `index-B3wRracl.css` 和 `index-vOMDtaAS.js`。 |

## 本地服务

| 服务 | 地址 | 验证结果 |
| --- | --- | --- |
| Mock Server | `http://127.0.0.1:8787` | `/health` 返回 `{ ok: true }`。 |
| 管理后台 | `http://127.0.0.1:5175/` | HTTP 200，页面标题为“汉源水果特产专卖管理后台”。 |

已抽查 Mock API：

- `adminLogin`：账号 `admin` / `cherry2026` 登录成功，返回 `mock_admin_token`。
- `adminListCategories`：带 token 返回全部、车厘子、尝鲜装、家庭装、礼盒装、预售批次。
- `adminGetDashboard`：返回今日订单、待发货、售后待处理、近 7 天销售图表和转化漏斗。
- `adminListOrders`：支持 `hasAftersale` 筛选并返回售后订单。
- `adminGetSettings`：返回不可配送区域、运费模板、批次公告和 debug 开关。
- `listProducts`：按 `gift` 分类能返回礼盒装商品。
- `listCart`：接口可用，按 openid 返回购物车摘要。

## 微信开发者工具

| 命令 | 结果 | 备注 |
| --- | --- | --- |
| `npm run wxmp:devtools:doctor` | 通过 | CLI、项目、collector、watcher 均存在。 |
| `npm run wxmp:runner:doctor` | 通过 | adapter 可加载，`miniprogram-automator` 已安装。 |
| `npm run wxmp:open` | 首次失败 | 本机 DevTools 已在 `http://127.0.0.1:50706` 监听，默认 9420 需要重启 IDE。 |
| `npm run wxmp:open -- --port 50706` | 通过 | 成功打开项目。 |
| `npm run wxmp:dev -- --port 50706` | 通过 | 成功打开并进入开发模式。 |
| `npm run wxmp:home-smoke` | 通过 | 自动观察首页、分类、购物车、订单、我的，无 console/exception 事件。 |

小程序自动化输出目录：

`C:\Users\47038\.wechat-agent-runs\2026-06-15T06-03-49-428Z-run-flow-cherry-home-smoke-22948`

截图：

- `home.png`
- `category.png`
- `cart.png`
- `orders.png`
- `user.png`

## 后台浏览器验收

使用独立 Playwright CLI 会话打开 `http://127.0.0.1:5175/`，完成登录和页面快照检查。内置 Browser `iab` 本轮不可用，Playwright MCP profile 曾被占用，因此改用独立 CLI 会话，避免复用锁定的浏览器 profile。

已确认：

- 登录页显示预填管理员账号，登录成功。
- 仪表盘显示今日订单、待发货、售后待处理、低库存、销售额、近 7 天销售和转化漏斗。
- 商品管理显示分类管理、分类筛选、商品图片、价格区间、总库存、状态操作。
- 订单管理显示 CSV 导出、订单号/手机号/商品筛选、只看售后订单、详情和发货入口。

后台截图：

- `output/playwright/admin-dashboard.png`
- `output/playwright/admin-products.png`
- `output/playwright/admin-orders.png`

## 残余风险

- `npm audit` 仍有 Vite/esbuild 开发依赖 high severity；修复需要 breaking 升级，建议单独安排依赖升级验证。
- 正式上线仍需要真实小程序 AppID、微信支付商户号、云开发或外网服务、域名 HTTPS、官方审核和真实退款回调。
- 当前支付、退款、上传和云函数均为 Mock/预留接口；接口边界已留好，但未接入真实微信生产能力。
