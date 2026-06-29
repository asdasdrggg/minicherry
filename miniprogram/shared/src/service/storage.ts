import type { ShopState } from '../types/api'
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
