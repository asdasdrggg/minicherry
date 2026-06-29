# TEST_REPORT

测试日期：2026-06-17  
工作目录：`D:\cherry-shop`  
环境：Windows / PowerShell / Node.js v24.12.0

## 路径要求

本轮在 ASCII 干净目录 `D:\cherry-shop` 中执行。不要在包含 `#`、空格、URL 转义字符或中文转义片段的路径下运行 Vite/Vitest；如遇到路径解析异常，先移动到 `cherry-shop` 这类干净目录，删除依赖后重新 `npm install`。

## 验收结果

| 命令 | 结果 | 备注 |
| --- | --- | --- |
| `npm install` | 通过 | `added 71 packages, and audited 74 packages`，0 vulnerabilities。 |
| `npm run sync:miniprogram-shared` | 通过 | 根 shared 已同步到 `miniprogram/shared/src`。 |
| `npm run reset:mock-data` | 通过 | 重置 `mock-server/db.json` 并清理 `mock-server/uploads`。 |
| `npm run typecheck` | 通过 | 根类型检查与 admin 类型检查均通过。 |
| `npm run lint` | 通过 | `lint ok: checked 115 files`。 |
| `npm run check:content` | 通过 | `content ok: checked 192 files`。 |
| `npm test` | 通过 | 16 files / 66 tests。 |
| `npm run build:admin` | 通过 | Vite build 成功，产物 `assets/index-NZ3g4mNM.js`。 |
| Mock Server `getHomeData` curl | 通过 | `success: true`，返回首页 Banner、分类、优惠券、扩展商品数据。 |
| Mock Server `listProducts` curl | 通过 | `success: true`，返回 `items/total/page/pageSize/hasMore`，`pageSize=5` 时 `hasMore=false`。 |
| `npm run wxmp:devtools:doctor` | 通过 | CLI、项目、collector、watcher 均存在。 |
| `npm run wxmp:runner:doctor` | 通过 | adapter 可加载，`miniprogram-automator` 已安装。 |
| `npm run wxmp:smoke` | 未通过 | 微信开发者工具自动化端口未在等待时间内连接成功：`连接自动化端口失败`。未伪造通过。 |

## 本轮新增覆盖

- `listProducts` 支持 `categoryId/keyword/sort/page/pageSize`，返回分页元数据。
- 商品详情兼容 `id` 与历史 `productId` 链接。
- cloud/prod 登录边界测试：未登录不返回 mock openid，登录 promise 返回 mock openid 会拒绝。
- 小程序页面新增收藏与足迹独立页面，已注册到 `app.json`。
- 首页跳分类/搜索改为先写 storage 再 `switchTab`，避免分类页 `onShow` 竞态。

## 微信工具复现说明

若要复跑 smoke：

```powershell
$env:WECHAT_DEVTOOLS_CLI = "C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat"
# 或
$env:WXMP_CLI = "C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat"
npm run wxmp:smoke
```

如果出现自动化端口连接失败，请先在微信开发者工具中打开“设置 -> 安全设置 -> 服务端口”，或手动执行 `cli auto --project D:\cherry-shop --auto-port 9420 --trust-project` 后重试。

## 仍需外部环境

- 微信小程序官方审核。
- 正式微信支付商户号、APIv3 Key、证书、支付回调和退款回调。
- 正式微信云开发环境或外网 HTTPS API。
- 云存储/对象存储图片上传。
