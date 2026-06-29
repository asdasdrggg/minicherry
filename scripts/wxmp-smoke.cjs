// 一键 wxmp 冒烟：自动以自动化模式启动微信开发者工具（cli auto），连接后逐页 reLaunch
// 并采集运行时异常。规避 runner launch 路径在 Node24/Windows/中文路径下的握手挂起问题。
// 用法：node scripts/wxmp-smoke.cjs   （或 npm run wxmp:smoke）
const path = require('node:path')
const { existsSync } = require('node:fs')
const { spawn } = require('node:child_process')

const PROJECT = path.resolve(__dirname, '..')
const PORT = Number(process.env.WXMP_PORT) || 9420
const WS = `ws://127.0.0.1:${PORT}`
const AUTOMATOR_PATH = path.join(
  __dirname,
  '..',
  '.tools',
  'miniprogram-agent-bridge',
  'node_modules',
  'miniprogram-automator'
)

function resolveCli() {
  if (process.env.WXMP_CLI && existsSync(process.env.WXMP_CLI)) return process.env.WXMP_CLI
  const candidates = [
    'C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
    'C:/Program Files/Tencent/微信web开发者工具/cli.bat',
    `${process.env.LOCALAPPDATA || ''}/Programs/wechatwebdevtools/cli.bat`
  ].filter(Boolean)
  return candidates.find((c) => existsSync(c)) || ''
}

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function tryConnect() {
  try {
    if (!existsSync(AUTOMATOR_PATH)) return null
    const automator = require(AUTOMATOR_PATH)
    return await automator.connect({ wsEndpoint: WS })
  } catch {
    return null
  }
}

;(async () => {
  let mp = await tryConnect()
  let spawnedChild = null
  if (!mp) {
    const cli = resolveCli()
    if (!cli) {
      console.error('未找到微信开发者工具 cli.bat，请设置 WECHAT_DEVTOOLS_CLI 或 WXMP_CLI')
      process.exit(2)
    }
    if (!existsSync(AUTOMATOR_PATH)) {
      console.error('未找到 miniprogram-automator，请先安装/恢复 .tools/miniprogram-agent-bridge 后再运行 wxmp smoke')
      process.exit(2)
    }
    console.log(`启动自动化实例：cli auto --project ${PROJECT} --auto-port ${PORT}`)
    // Node24 需要 shell:true 才能启动 .cmd/.bat；detached 让开发者工具独立存活。
    spawnedChild = spawn(cli, ['auto', '--project', PROJECT, '--auto-port', String(PORT), '--trust-project'], {
      shell: true,
      detached: true,
      stdio: 'ignore'
    })
    spawnedChild.unref()
    for (let i = 0; i < 90; i += 1) {
      await sleep(2000)
      mp = await tryConnect()
      if (mp) break
    }
  }
  if (!mp) {
    console.error('连接自动化端口失败（开发者工具冷启动+编译可能较慢，请重试或手动先执行 cli auto）')
    process.exit(3)
  }

  const exceptions = []
  if (typeof mp.on === 'function') mp.on('exception', (info) => exceptions.push(info))

  const results = []
  for (const [name, route] of routes) {
    try {
      const page = await mp.reLaunch(route)
      await page.waitFor(1500)
      const data = await page.data().catch(() => ({}))
      results.push({ name, path: page.path, ok: true, dataKeys: Object.keys(data || {}).length })
      console.log(`OK   ${name.padEnd(15)} -> ${page.path}  (data keys: ${Object.keys(data || {}).length})`)
    } catch (e) {
      results.push({ name, ok: false, error: e.message })
      console.log(`FAIL ${name.padEnd(15)} -> ${e.message}`)
    }
  }

  console.log('---')
  console.log(`runtime exceptions: ${exceptions.length}`)
  exceptions.slice(0, 10).forEach((ex, i) => console.log(`  [${i}]`, JSON.stringify(ex).slice(0, 400)))
  await mp.close().catch(() => {})

  const failed = results.filter((r) => !r.ok)
  const code = failed.length > 0 || exceptions.length > 0 ? 1 : 0
  console.log(`smoke result: ${results.length - failed.length}/${results.length} pages ok, ${exceptions.length} exceptions -> exit ${code}`)
  process.exit(code)
})().catch((e) => {
  console.error('SMOKE_ERROR:', e && e.message ? e.message : e)
  process.exit(1)
})
