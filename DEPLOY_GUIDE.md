# DEPLOY_GUIDE

## 本地 local-only 模式

适合离线演示，数据保存在小程序本地 storage。

1. 在微信开发者工具 storage 中设置：
   - `CHERRY_APP_MODE=local-only`
2. 打开小程序项目。
3. 清理数据可删除 storage key：`cherry-shop-mock-state-v4`。

限制：local-only 不经过 Mock Server，后台和小程序不会共享同一份数据。

## 本地 mock-server 模式

默认开发模式，适合完整本地联调。

1. 安装依赖：`npm install`
2. 同步 shared：`npm run sync:miniprogram-shared`
3. 初始化 Mock 数据：`npm run reset:mock-data`
4. 启动 Mock Server：`npm run dev:mock-server`
5. 启动后台：`npm run dev:admin`
6. 微信开发者工具打开项目：`npm run wxmp:open`

默认地址：

- Mock Server: `http://127.0.0.1:8787`
- 管理后台: Vite 输出的本地地址，通常为 `http://127.0.0.1:5173/` 或自动顺延端口。

手机真机联调时：

1. 电脑和手机连接同一 Wi-Fi。
2. 将小程序 storage 中 `CHERRY_MOCK_SERVER_BASE_URL` 改成电脑局域网地址，例如 `http://192.168.x.x:8787`。
3. Windows 防火墙允许 Node.js 入站。
4. 微信开发者工具本地调试可关闭“校验合法域名”；生产模式必须开启域名校验。

## cloud/prod 模式配置

`cloud` 用于微信云开发，`prod` 用于正式后端/API 网关。两者的小程序支付 Provider 均走 `WechatPaymentProvider` 或服务端返回的真实支付参数，不允许落回 Mock 支付。两者都禁止：

- 使用 `mock_user_001`
- 请求 `127.0.0.1`、`localhost`、HTTP Mock Server
- 前端伪造支付成功
- 前端保存 AppSecret、商户私钥、APIv3 Key、管理员生产 token

建议配置：

- `CHERRY_APP_MODE=cloud`
- `CHERRY_CLOUD_ENV_ID=你的云开发环境 ID`
- `CHERRY_APP_MODE=prod`
- `CHERRY_API_BASE_URL=https://api.example.com`
- `CHERRY_WECHAT_PAY_ENABLED=true`
- `CHERRY_UPLOAD_CONFIGURED=true`

`CHERRY_MOCK_SERVER_BASE_URL` 只用于本地 Mock 调试。cloud/prod 如果显式配置为 `127.0.0.1`、`localhost`、`0.0.0.0` 或 HTTP Mock 地址，会在启动时被拦截。

需要落地的云数据库集合：

- `products`
- `categories`
- `banners`
- `cart_items`
- `addresses`
- `orders`
- `stock_locks`
- `payment_events`
- `aftersales`
- `refund_records`
- `audit_logs`
- `settings`
- `admin_sessions`

## 从 Mock 支付切换到真实微信支付

真实链路必须放在服务端/云函数：

1. 小程序调用 `createPayment(orderId)`。
2. 服务端用当前登录 openid 创建 JSAPI 预支付单，返回 `wx.requestPayment` 参数。
3. 小程序调用 `wx.requestPayment`。
4. 前端支付成功只显示“支付待确认”，不能直接改订单最终状态。
5. 微信支付回调 `notify_url` 在服务端验签、解密、查单、幂等更新订单。
6. 小程序轮询 `getOrderDetail` 或返回订单详情页查看最终状态。
7. 退款由服务端申请，退款回调或查单确认后更新 `refund_records` 和售后状态。

密钥只能存在服务端/云函数环境变量：

- 小程序 AppSecret
- 微信支付商户号
- APIv3 Key
- 商户私钥/证书
- 支付/退款回调验签配置

## 域名、HTTPS、备案和上传

- 正式环境必须配置 HTTPS 合法域名。
- 小程序后台配置 request/upload/download/socket 合法域名。
- 服务器域名需按主体和监管要求完成 ICP 备案。
- 售后凭证上传正式环境必须接对象存储或云存储，服务端继续保留 jpg/png/webp、2MB、文件名重写和路径穿越防护。
- `project.config.json` 已排除 `node_modules`、`.tools`、Mock DB、后台 dist、日志、截图缓存等临时产物。
- 上线前再次确认 `mock-server/db.json`、`mock-server/uploads`、`admin/dist`、`output/` 不进入上传包。

## 官方文档复核入口

- wx.requestPayment: https://developers.weixin.qq.com/miniprogram/dev/api/open-api/payment/wx.requestPayment.html
- 小程序网络域名: https://developers.weixin.qq.com/miniprogram/dev/framework/ability/network.html
- 小程序隐私保护: https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/
- 微信支付商户文档: https://pay.weixin.qq.com/docs/merchant/products/jsapi-payment/introduction.html
