# 安全与环境配置说明

本文档记录本项目在安全、环境配置和依赖方面的约束与上线前行动项。本地 Mock 验收版本不涉及真实密钥；正式上线前必须逐条确认。

## 1. AppID 配置（重要）

- 仓库内 `project.config.json`（根）与 `miniprogram/project.config.json` 的 `appid` 已统一为占位值 `touristappid`。
- **这是占位 AppID，不是真实可用的小程序 AppID。** 上传/提审前必须替换为你在微信公众平台注册的真实 AppID。
- **禁止使用 `touristappid`（游客模式 AppID）上传代码**：游客模式无法上传、无法提审、无法使用云开发与微信支付。本地演示可以保留该占位值，正式开发必须替换。
- 替换方式：在两个 `project.config.json` 中把 `appid` 改为真实 AppID，或在微信开发者工具“详情 → 基本信息 → AppID”中填入并同步。

## 2. 合法域名校验（urlCheck）

- 开发期 `setting.urlCheck = false`，允许小程序连接本地 Mock Server（`http://127.0.0.1:8787`）。
- **生产必须开启合法域名校验**：在微信公众平台“开发管理 → 开发设置 → 服务器域名”配置 `request` 合法域名（必须 HTTPS），并在 `project.config.json` 移除 `urlCheck:false`（或交给真机默认校验）。
- 生产接口必须走 HTTPS 或微信云开发（`wx.cloud`），不允许明文 HTTP。
- 见 `miniprogram/config/env.ts`：`prod` 模式强制要求 HTTPS 的 `CHERRY_API_BASE_URL`，并禁止连接 127.0.0.1/localhost。

## 3. 密钥与凭证（绝不进前端/仓库）

以下凭证只能通过**服务端或云函数的环境变量**读取，严禁硬编码、严禁写入小程序前端或 Git 仓库：

- 微信小程序 `AppSecret`
- 微信支付 APIv3 密钥、商户 API 私钥、商户号 `mchid`、平台证书
- 微信云开发/云数据库 secretid/secretkey、云环境管理密钥
- 短信/物流/对象存储等第三方密钥

当前实现：`cloudfunctions/_common`、`cloudfunctions/payCallback`、`cloudfunctions/refundCallback` 仅以契约/占位形式存在；接入时通过云函数 `process.env` 读取上述凭证，前端只持有 AppID 与云环境 ID。

## 4. 后台管理员鉴权（生产化）

- 本地 Mock 后台账号 `admin / cherry2026` 与固定 token **仅用于本地联调**，见 `shared/src/mock/users.ts`。
- **生产必须改造为**：管理员微信 openid 白名单登录、或后端强密码 + 服务端 session/JWT，且 token 随会话失效；不得在前端暴露固定 token，不得把管理员账号写死在前端。
- 后台所有 `admin*` 接口在云/生产实现中必须校验调用方身份（token/openid），不能信任前端传入的 token。

## 5. 支付与退款的安全语义

- **生产支付状态以服务端回调为准**，前端 `wx.requestPayment` 成功只代表调起成功（见 `miniprogram/services/wechatPayment.ts`）。
- `applyPaymentResult` 仅 Mock/local 使用；cloud/prod 前端不据此置 `paid`，支付结果页轮询订单状态（见 `miniprogram/pages/pay-result`）。
- `payCallback` 必须完成验签、解密、`out_trade_no/amount/mchid/appid/transaction_id` 校验，并幂等更新订单与库存锁；`refundCallback` 以 `out_refund_no` 幂等。详见 `docs/cloud-payment-integration-plan.md`。
- 订单、购物车、地址、优惠券、售后等用户归属型接口在 cloud/prod 模式必须使用云函数 `wxContext.OPENID` 或服务端 session 作为身份来源。前端 `openid` 只允许在 mock/local 流程中辅助测试，生产实现不得信任它。

## 6. 依赖安全（vite / esbuild）

- 历史上 `npm audit --audit-level=high` 报告 vite 7.x 依赖的 esbuild 存在 high 漏洞（GHSA-gv7w-rqvm-qjhr、GHSA-g7r4-m6w7-qqqr）。
- **已修复**：将根 `package.json` 与 `admin/package.json` 的 `vite` 升级到 `^8.0.4`（实际锁定 8.0.16），`npm audit` 报告 **0 漏洞**，且 `typecheck`、`vitest`（41/41）、`build:admin` 均通过。
- 这些仅是开发依赖（admin 构建、vitest），不进入小程序包体；升级无运行时破坏。
- 上线前行动项：定期 `npm audit`，关注 esbuild/vite 新公告，CI 中加入 `npm audit --audit-level=high` 守门。

## 7. 上传前自检清单

- [ ] 两个 `project.config.json` 的 AppID 已替换为真实 AppID（非 touristappid、非占位）
- [ ] 生产已开启合法域名校验，接口全部 HTTPS 或云开发
- [ ] 仓库中无任何 AppSecret / 支付密钥 / 云密钥（`grep -ri "appsecret\|api*v3\|mchid" --exclude-dir=node_modules` 应无命中）
- [ ] 管理员鉴权已改为 openid 白名单或后端 session
- [ ] `npm audit --audit-level=high` 为 0
- [ ] 小程序包体未包含 node_modules / admin / mock-server / .tools 等开发目录（见 `packOptions.ignore`）
