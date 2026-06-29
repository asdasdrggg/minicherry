# Local Testing

## Clean Install

不要使用 zip 中携带的旧依赖。首次接手或平台切换后执行：

```powershell
Remove-Item -LiteralPath node_modules -Recurse -Force
Remove-Item -LiteralPath admin\node_modules -Recurse -Force
Remove-Item -LiteralPath admin\dist -Recurse -Force
npm install
```

## Required Checks

```bash
npm run typecheck
npm run lint
npm run check:content
npm run test
npm run test:business
npm run test:flow
npm run build:admin
```

## Miniprogram Preview

1. Open WeChat Developer Tools.
2. Import the project root or `miniprogram` directory.
3. Keep `miniprogram/config/env.ts` default `APP_MODE = 'mock-server'` for shared-data testing.
4. Use `APP_MODE = 'local-only'` only for standalone miniprogram preview.
5. Do not use fallback mode for acceptance testing; it can hide server failures.
6. In server mode, start `npm run dev:mock-server` first.
7. Enable "do not verify legal domain, web-view, TLS version and HTTPS certificate" in WeChat Developer Tools local settings.

Manual smoke flow:

```text
home -> category -> search/filter -> product detail -> add cart
-> cart checkout -> choose/create address -> confirm order
-> payment success/fail/cancel -> orders -> order detail
-> admin ships order -> miniprogram sees pending receipt with logistics
-> user confirms receipt -> user applies aftersale with images
-> admin refunds/reships/rejects -> user sees status update
```

For local runtime overrides in WeChat Developer Tools console:

```js
wx.setStorageSync('CHERRY_APP_MODE', 'mock-server')
wx.setStorageSync('CHERRY_MOCK_SERVER_BASE_URL', 'http://127.0.0.1:8787')
```

Remove those keys to return to source defaults.

## Admin And Mock Server

```bash
npm run dev:mock-server
npm run dev:admin
```

- Mock Server: `http://127.0.0.1:8787`
- Admin account: `admin`
- Admin password: `cherry2026`

The admin app does not fall back to browser localStorage by default. If Mock Server is unavailable it shows a clear "Mock 服务未启动" error. Use `VITE_APP_MODE=local-only` only for single-browser demo data.

## Real Device Mock Server

```powershell
$env:MOCK_SERVER_HOST="0.0.0.0"
$env:MOCK_SERVER_PORT="8787"
npm run dev:mock-server
```

Then replace `MOCK_SERVER_BASE_URL` with the computer LAN address, for example `http://192.168.x.x:8787`. The phone and computer must be on the same Wi-Fi, and the firewall must allow Node.js network access.

## WeChat Agent

```bash
npm run wxmp:devtools:doctor
npm run wxmp:runner:doctor
npm run wxmp:open
npm run wxmp:dev
npm run wxmp:home-smoke
```

If automation cannot connect, confirm WeChat Developer Tools is installed, logged in, trusted for this project, and has service port enabled.

## External Items Not Completed Locally

- Official miniprogram review.
- Real WeChat Pay merchant account.
- Real cloud environment or internet server.
- Official customer service and privacy-guide configuration.
