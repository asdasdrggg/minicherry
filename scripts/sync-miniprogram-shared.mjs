import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(repoRoot, 'shared/src')
const target = resolve(repoRoot, 'miniprogram/shared/src')

await rm(target, { recursive: true, force: true })
await mkdir(target, { recursive: true })
await cp(source, target, { recursive: true })

await writeFile(
  resolve(target, 'service/storage.ts'),
  `import type { ShopState } from '../types/api'
import { createSeedState } from '../mock/state'

export interface StorageAdapter {
  load(): Promise<ShopState | null>
  save(state: ShopState): Promise<void>
}

export class MemoryStorageAdapter implements StorageAdapter {
  private state: ShopState | null

  constructor(initialState: ShopState = createSeedState()) {
    this.state = cloneState(initialState)
  }

  async load(): Promise<ShopState | null> {
    return this.state ? cloneState(this.state) : null
  }

  async save(state: ShopState): Promise<void> {
    this.state = cloneState(state)
  }
}

export function cloneState<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
`,
  'utf8'
)

console.log(`Synced ${source} -> ${target}`)
