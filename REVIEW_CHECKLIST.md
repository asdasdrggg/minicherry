# REVIEW_CHECKLIST

## 小程序账号与主体

- 完成小程序账号注册、主体认证、管理员/开发者权限配置。
- 核对经营类目，生鲜水果、初级食用农产品、食品相关要求以微信公众平台当前类目规则为准。
- 商品图片、商品名、产地、等级、价格、库存、售后承诺真实可履约。

## 域名与合规

- 服务器完成 ICP 备案。
- API、上传、下载域名均为 HTTPS 合法域名。
- 小程序后台配置合法域名，生产环境开启域名校验。
- 不在前端代码、仓库、构建产物中保存 AppSecret、商户私钥、APIv3 Key。

## 微信支付

- 微信支付商户号开通并与 AppID 绑定。
- 配置 APIv3 Key、商户私钥/证书、平台证书。
- JSAPI 下单、支付回调、查单、关单、退款、退款回调均在服务端/云函数实现。
- 支付和退款回调验签、解密、幂等更新订单。
- 重复支付回调、重复退款回调、金额不一致、交易号冲突均有防护。

## 订单与物流

- 订单创建使用数据库事务或原子更新锁库存。
- 待支付超时自动取消并释放库存。
- 后台发货记录物流公司、单号、操作人、时间。
- 若微信要求实物电商订单发货管理/交易组件/物流上传，按官方最新要求接入。
- 企业采购、礼盒、大额订单有人工确认流程。

## 隐私与用户协议

- 用户协议、隐私政策、售后/退款政策、配送规则在小程序可访问。
- `requiredPrivateInfos` 已声明 `chooseAddress`。
- 使用收货地址仅用于履约和售后。
- 使用相册/拍照仅用于售后凭证。
- 客服入口可用，客服电话/微信真实有效。

## 生鲜售后

- 售后原因包括坏果、少重、包装破损、漏发、未发货退款、其他。
- 售后政策说明签收后时效、照片要求、赔付比例和不可赔场景。
- 后台可处理全额退款、部分退款、补发、拒绝。
- 用户端订单详情、售后列表、售后详情状态口径一致。

## 发布前技术检查

- `npm install`
- `npm run sync:miniprogram-shared`
- `npm run reset:mock-data`
- `npm run typecheck`
- `npm run lint`
- `npm run check:content`
- `npm test`
- `npm run test:business`
- `npm run test:flow`
- `npm run build:admin`
- `npm run wxmp:devtools:doctor`
- `npm run wxmp:runner:doctor`
- `npm run wxmp:open`
- `npm run wxmp:home-smoke`

## 发布包排除

- `node_modules/`
- `.tools/`
- `.wechat-agent/`
- `.playwright-cli/`
- `mock-server/db.json`
- `mock-server/uploads/`
- `admin/dist/`
- `output/`
- `*.log`
