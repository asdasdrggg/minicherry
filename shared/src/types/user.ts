export type UserRole = 'user' | 'admin'

export interface UserProfile {
  openid: string
  nickname: string
  avatarUrl?: string
  role: UserRole
}

export interface AdminSession {
  token: string
  username: string
  role: 'admin'
  expiresAt: string
}
