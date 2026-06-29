import type { ErrorCode } from '../constants/errorCode'

export class BusinessError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'BusinessError'
  }
}
