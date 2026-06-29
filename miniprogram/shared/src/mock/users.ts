import type { AdminSession, UserProfile } from '../types/user'

export const mockUsers: UserProfile[] = [
  {
    openid: 'mock_user_001',
    nickname: '本地测试用户',
    role: 'user'
  },
  {
    openid: 'mock_user_002',
    nickname: '测试用户二号',
    role: 'user'
  }
]

export const mockAdmin = {
  username: 'admin',
  password: 'cherry2026',
  displayName: '果园管理员'
}

export const mockAdminSession: AdminSession = {
  token: 'mock_admin_token',
  username: mockAdmin.username,
  role: 'admin',
  expiresAt: '2099-12-31T23:59:59.000Z'
}
