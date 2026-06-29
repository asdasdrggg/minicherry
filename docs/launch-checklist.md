# Launch Checklist

This project is currently a local Mock transaction-closure build. Before production launch, complete every external and compliance item below.

## Miniprogram

- Replace the placeholder AppID (`touristappid`) in BOTH `project.config.json` and `miniprogram/project.config.json` with the real miniprogram AppID. **Never upload with `touristappid`.**
- Confirm `setting.urlCheck` is re-enabled for production and all request domains are HTTPS (or use cloud development).
- Complete subject verification, filing, service category selection, privacy guide, and official review.
- Test on real devices before upload. For real-device Mock debugging, use a LAN IP instead of `127.0.0.1`.
- Keep Mock mode available for regression tests.

## Backend Or Cloud

- Configure WeChat cloud environment ID or a real internet backend.
- Implement cloud/database collections for products, orders, inventory, aftersales, settings, coupons, user_coupons, and admin sessions.
- Implement categories, banners, cart items, addresses, payment events, refund records, stock locks, and audit logs.
- Use transactions or atomic updates for stock deduction, coupon redemption, and release.
- Configure database and storage permissions.
- Configure administrator openid whitelist or backend session (never ship the fixed mock `admin/cherry2026` token).

## WeChat Pay

- Apply for and configure WeChat Pay merchant ID.
- Configure API certificate/key material securely (only via server/cloud-function env vars, never in frontend or repo).
- Implement unified order creation.
- Implement the `payCallback` cloud function: verify signature, decrypt, validate `out_trade_no/amount/mchid/appid/transaction_id`, idempotently update order and consume stock locks.
- Implement the `refundCallback` cloud function: idempotent on `out_refund_no`.
- Treat front-end `wx.requestPayment` success only as a user-facing hint, not final settlement; the pay-result page polls order status in cloud/prod.
- Verify `prod` uses `WechatPaymentProvider` and rejects missing HTTPS API, payment enablement, and upload configuration.

## Business Content

- Replace local demo product images with real orchard, picking, packaging, specification comparison, and certificate images.
- Confirm real prices, inventory, delivery regions, freight rules, and aftersale policy.
- Configure coupon templates (threshold/free-freight) and review the claim/use/refund-release rules.
- Configure customer service contact.
- Review user agreement and privacy policy.
- Confirm aftersale image upload storage, file type limits, size limits, and retention policy.
- Confirm order idempotency key (`clientRequestId`) strategy for every checkout client.

## Release Hygiene & Security

- See `docs/security-notes.md` for AppID, secrets, admin auth, urlCheck, and dependency policy.
- `npm audit --audit-level=high` must report 0 (vite upgraded to 8.x).
- Do not package `node_modules/`, `admin/node_modules/`, `.tools/**/node_modules`, `.tools/**/.git`, `admin/dist/`, `mock-server/db.json`, `mock-server/uploads/`, logs, coverage, `.wechat-agent/`, or `.playwright-mcp/`.
- Run:

```bash
npm run typecheck
npm run lint
npm run check:content
npm run test
npm run test:business
npm run test:flow
npm run build:admin
```

- Run WeChat Developer Tools preview and real-device tests.
