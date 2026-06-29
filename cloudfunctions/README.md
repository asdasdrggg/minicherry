# Cloud Function Contracts

`cloudfunctions/` 保留了小程序和后台 `cloud` 模式会调用的函数名称。当前没有绑定真实微信云开发环境、云数据库、云存储或微信支付商户号，因此这些函数不会执行生产业务逻辑。

每个函数会返回：

- `success: false`
- `errorCode: CLOUD_NOT_CONFIGURED`
- 中文 `errorMessage`，提示切换 `mock-server` 或完成云函数部署
- `data.contract`：用途、入参、出参和幂等策略
- `data.commonErrorCodes`：后续正式实现需要沿用的错误码

本地验收请使用 `mock-server` 模式。正式迁移步骤见 `docs/cloud-payment-integration-plan.md`。

生产实现时必须补齐：

1. 云数据库集合与权限。
2. 管理员 openid 白名单或后台登录鉴权。
3. 订单创建事务或库存原子更新。
4. 微信支付 JSAPI 下单。
5. 支付回调验签、解密与幂等入账。
6. 云存储上传售后证据图。
7. 退款接口、退款记录和售后状态机。
8. 订单、购物车、地址、优惠券、售后等用户归属型接口必须使用 `wxContext.OPENID` 或服务端 session 获取身份，不得信任前端传入的 openid。
