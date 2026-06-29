import { describe, expect, it } from 'vitest'
import { AFTERSALE_REASON_LABEL, AFTERSALE_STATUS_LABEL } from '../../shared/src'

describe('aftersale labels', () => {
  it('maps aftersale reasons and statuses to user-facing Chinese labels', () => {
    expect(AFTERSALE_REASON_LABEL.bad_fruit).toBe('坏果')
    expect(AFTERSALE_REASON_LABEL.delivery_delay).toBe('物流延误')
    expect(AFTERSALE_STATUS_LABEL.pending).toBe('申请中')
    expect(AFTERSALE_STATUS_LABEL.refunded).toBe('已退款')
    expect(AFTERSALE_STATUS_LABEL.reshipping).toBe('补发中')
  })
})
