import { cloudAdminApi } from './cloudApi'
import { mockAdminApi } from './mockApi'

const mode = import.meta.env.VITE_APP_MODE || 'mock-server'

export const adminApi = mode === 'cloud' || mode === 'prod' ? cloudAdminApi : mockAdminApi
