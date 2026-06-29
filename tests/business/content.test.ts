import { describe, expect, it } from 'vitest'
import { mockProducts } from '../../shared/src/mock/products'

declare const process: {
  cwd(): string
  execPath: string
}

describe('content and origin guard', () => {
  it('keeps every mock product origin in Hanyuan', () => {
    expect(mockProducts).toHaveLength(3)
    expect(mockProducts.map((product) => product.name)).toEqual([
      '汉源车厘子 2斤尝鲜装',
      '汉源车厘子 5斤家庭装',
      '汉源车厘子 10斤礼盒装'
    ])
    mockProducts.forEach((product) => {
      expect(product.origin).toBe('四川省雅安市汉源县')
      expect(['sample', 'family', 'gift']).toContain(product.category)
      expect(['尝鲜装', '家庭装', '礼盒装']).toContain(product.categoryName)
      expect(product.mainImage).toMatch(/^\/assets\/images\/cherry-/)
      product.images.forEach((image) => {
        expect(image).toMatch(/^\/assets\/images\/cherry-/)
      })
    })
  })

  it('passes the forbidden origin content scanner', async () => {
    // @ts-expect-error The project intentionally avoids adding Node type packages.
    const { execFileSync } = (await import('node:child_process')) as {
      execFileSync: (
        file: string,
        args: string[],
        options: { cwd: string; encoding: string; stdio: string }
      ) => string
    }

    expect(() => {
      execFileSync(process.execPath, ['scripts/check-content.mjs'], {
        cwd: process.cwd(),
        encoding: 'utf8',
        stdio: 'pipe'
      })
    }).not.toThrow()
  })
})
