import type { AftersaleReason, AftersaleStatus } from '../types/aftersale'

export const AFTERSALE_REASON_LABEL: Record<AftersaleReason, string> = {
  refund_before_ship: '未发货退款',
  bad_fruit: '坏果',
  missing: '少件',
  weight_shortage: '重量不足',
  package_broken: '包装破损',
  delivery_delay: '物流延误',
  other: '其他'
}

export const AFTERSALE_STATUS_LABEL: Record<AftersaleStatus, string> = {
  pending: '申请中',
  rejected: '已拒绝',
  refunding: '退款中',
  refunded: '已退款',
  reshipping: '补发中',
  completed: '已完成'
}
