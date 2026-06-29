import { ERROR_CODE } from '../constants/errorCode'
import type { UploadMockFileInput } from '../types/api'
import { BusinessError } from './errors'

export const ALLOWED_UPLOAD_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const ALLOWED_UPLOAD_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

export interface ValidatedUpload {
  safeBaseName: string
  extension: string
  size: number
}

function extensionFromContentType(contentType: string): string {
  if (contentType === 'image/png') return '.png'
  if (contentType === 'image/webp') return '.webp'
  return '.jpg'
}

function normalizeExtension(filename: string, contentType: string): string {
  const match = filename.toLowerCase().match(/(\.[a-z0-9]+)$/)
  const extension = match?.[1] || extensionFromContentType(contentType)
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(extension)) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, '仅支持 jpg、png、webp 图片')
  }
  return extension
}

export function validateUploadMockFileInput(input: UploadMockFileInput): ValidatedUpload {
  const contentType = (input.contentType || '').toLowerCase()
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(contentType)) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, '仅支持 jpg、png、webp 图片')
  }
  if (!input.base64?.trim()) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, '图片内容不能为空')
  }
  const size = Math.ceil((input.base64.length * 3) / 4)
  if (size > MAX_UPLOAD_BYTES) {
    throw new BusinessError(ERROR_CODE.INVALID_INPUT, '图片不能超过 2MB')
  }
  const extension = normalizeExtension(input.filename || '', contentType)
  const withoutExtension = (input.filename || 'aftersale-image').replace(/\.[^.]+$/, '')
  const safeBaseName =
    withoutExtension.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) ||
    'aftersale-image'
  return { safeBaseName, extension, size }
}
