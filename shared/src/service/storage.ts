import type { ShopState } from '../types/api'
import { createSeedState } from '../mock/state'

export interface StorageAdapter {
  load(): Promise<ShopState | null>
  save(state: ShopState): Promise<void>
}

export class MemoryStorageAdapter implements StorageAdapter {
  private state: ShopState | null

  constructor(initialState: ShopState = createSeedState()) {
    this.state = structuredClone(initialState)
  }

  async load(): Promise<ShopState | null> {
    return this.state ? structuredClone(this.state) : null
  }

  async save(state: ShopState): Promise<void> {
    this.state = structuredClone(state)
  }
}

export function cloneState<T>(value: T): T {
  return structuredClone(value)
}
