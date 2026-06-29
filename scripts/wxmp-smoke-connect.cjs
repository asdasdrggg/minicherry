// 连接到已在自动化端口运行的开发者工具实例，逐页 reLaunch 并采集运行时异常，
// 用于在没有全新 launch（避免 .cmd spawn / 端口占用问题）时完成 wxmp 首页冒烟。
// 用法：先确保开发者工具以 `cli auto --project <本项目>` 在 ws://127.0.0.1:9420 运行，
// 然后 node scripts/wxmp-smoke-connect.cjs
const path = require('node:path')
const { existsSync } = require('node:fs')
const AUTOMATOR_PATH = path.join(
  __dirname,
  '..',
  '.tools',
  'miniprogram-agent-bridge',
  'node_modules',
  'miniprogram-automator'
)

const routes = [
  ['home', '/pages/home/home'],
  ['category', '/pages/category/category'],
  ['product-detail', '/pages/product-detail/product-detail?id=prod_cherry_2jin'],
  ['cart', '/pages/cart/cart'],
  ['orders', '/pages/orders/orders'],
  ['aftersales', '/pages/aftersales/aftersales'],
  ['coupons', '/pages/coupons/coupons'],
  ['favorites', '/pages/favorites/favorites'],
  ['footprints', '/pages/footprints/footprints'],
  ['user', '/pages/user/user']
]

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

;(async () => {
  const ws = process.env.WXMP_WS || 'ws://127.0.0.1:9420'
  if (!existsSync(AUTOMATOR_PATH)) {
    console.error('CONNECT_FAILED: 未找到 miniprogram-automator，请先安装/恢复 .tools/miniprogram-agent-bridge')
    process.exit(2)
  }
  const automator = require(AUTOMATOR_PATH)
  let mp
  try {
    mp = await automator.connect({ wsEndpoint: ws })
  } catch (e) {
    console.error('CONNECT_FAILED:', e.message)
    console.error('请先以自动化模式打开本项目，或设置 WXMP_WS 指向自动化端口。')
    process.exit(2)
  }

  const exceptions = []
  if (typeof mp.on === 'function') {
    mp.on('exception', (info) => exceptions.push(info))
  }

  const results = []
  for (const [name, route] of routes) {
    try {
      const page = await mp.reLaunch(route)
      await page.waitFor(1500)
      const data = await page.data().catch(() => ({}))
      const dataKeys = Object.keys(data || {}).length
      results.push({ name, route, path: page.path, ok: true, dataKeys })
      console.log(`OK   ${name.padEnd(15)} -> ${page.path}  (data keys: ${dataKeys})`)
    } catch (e) {
      results.push({ name, route, ok: false, error: e.message })
      console.log(`FAIL ${name.padEnd(15)} -> ${e.message}`)
    }
  }

  console.log('---')
  console.log(`runtime exceptions: ${exceptions.length}`)
  exceptions.slice(0, 10).forEach((ex, i) => {
    console.log(`  [${i}]`, JSON.stringify(ex).slice(0, 400))
  })

  await mp.close().catch(() => {})
  const failed = results.filter((r) => !r.ok)
  const code = failed.length > 0 || exceptions.length > 0 ? 1 : 0
  console.log(`smoke result: ${results.length - failed.length}/${results.length} pages ok, ${exceptions.length} exceptions -> exit ${code}`)
  process.exit(code)
})().catch((e) => {
  console.error('SMOKE_ERROR:', e && e.message ? e.message : e)
  process.exit(1)
})
