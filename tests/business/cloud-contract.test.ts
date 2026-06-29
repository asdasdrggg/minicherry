import { describe, expect, it } from 'vitest'

declare const process: { cwd(): string }

describe('cloud function contract naming consistency', () => {
  async function loadFs() {
    // 避免引入 @types/node，动态加载 node 内置模块（与 content.test.ts 同一做法）。
    // @ts-expect-error 项目刻意不引入 @types/node
    const fs = await import('node:fs/promises')
    // @ts-expect-error 同上
    const path = await import('node:path')
    return { fs: fs as { readdir(p: string): Promise<string[]>; readFile(p: string, e: string): Promise<string> }, path: path as { join(...a: string[]): string } }
  }

  // 契约约定：云函数文件夹名 / callFunction name 必须与 Mock Server 的 POST /api/{method} 一一对应。
  // 见 docs/api-contract.md：标准名称为 adminListAftersales（adminGetAftersales 仅为兼容别名）。
  it('exposes standard cloud functions for new endpoints', async () => {
    const { fs, path } = await loadFs()
    const repoRoot = process.cwd()
    const cloudRoot = path.join(repoRoot, 'cloudfunctions')
    const dirs = new Set(await fs.readdir(cloudRoot))
    for (const name of [
      'adminListAftersales',
      'listMyCoupons',
      'claimCoupon',
      'payCallback',
      'refundCallback'
    ]) {
      expect(dirs.has(name), `cloudfunctions/${name} should exist`).toBe(true)
    }
  })

  it('keeps adminGetAftersales only as a documented legacy alias', async () => {
    const { fs, path } = await loadFs()
    const repoRoot = process.cwd()
    const cloudRoot = path.join(repoRoot, 'cloudfunctions')
    const dirs = new Set(await fs.readdir(cloudRoot))
    expect(dirs.has('adminGetAftersales')).toBe(true)
    const alias = await fs.readFile(path.join(cloudRoot, 'adminGetAftersales', 'index.js'), 'utf8')
    expect(alias).toContain('adminListAftersales')
    expect(alias).toMatch(/旧命名别名|兼容旧|alias/i)
  })

  it('miniprogram cloudApi calls the standard aftersale name (not adminGetAftersales)', async () => {
    const { fs, path } = await loadFs()
    const repoRoot = process.cwd()
    const src = await fs.readFile(path.join(repoRoot, 'miniprogram', 'services', 'cloudApi.ts'), 'utf8')
    expect(src).toContain("callCloud('adminListAftersales'")
    expect(src).not.toContain("callCloud('adminGetAftersales'")
    expect(src).toContain("callCloud('listMyCoupons'")
    expect(src).toContain("callCloud('claimCoupon'")
  })

  it('miniprogram cloudApi does not send frontend openid to user-owned cloud APIs', async () => {
    const { fs, path } = await loadFs()
    const repoRoot = process.cwd()
    const src = await fs.readFile(path.join(repoRoot, 'miniprogram', 'services', 'cloudApi.ts'), 'utf8')
    const payloadsWithOpenid = src.match(/callCloud\('[^']+',\s*\{[^}]*\bopenid\b[^}]*\}/g) || []

    expect(src).toContain('omitOpenid')
    expect(payloadsWithOpenid).toEqual([])
  })

  it('admin cloudApi calls the standard aftersale name', async () => {
    const { fs, path } = await loadFs()
    const repoRoot = process.cwd()
    const src = await fs.readFile(path.join(repoRoot, 'admin', 'src', 'api', 'cloudApi.ts'), 'utf8')
    expect(src).toContain("callCloud('adminListAftersales'")
    expect(src).not.toContain("callCloud('adminGetAftersales'")
  })

  it('payCallback and refundCallback are documented stubs (no fake verification)', async () => {
    const { fs, path } = await loadFs()
    const repoRoot = process.cwd()
    const cloudRoot = path.join(repoRoot, 'cloudfunctions')
    const pay = await fs.readFile(path.join(cloudRoot, 'payCallback', 'index.js'), 'utf8')
    const refund = await fs.readFile(path.join(cloudRoot, 'refundCallback', 'index.js'), 'utf8')
    expect(pay).toContain('CLOUD_NOT_CONFIGURED')
    expect(refund).toContain('CLOUD_NOT_CONFIGURED')
  })
})
