import { APP_MODE } from '../config/env'
import { cloudApi } from './cloudApi'
import { mockApi } from './mockApi'

export const api: typeof mockApi =
  APP_MODE === 'cloud' || APP_MODE === 'prod' ? (cloudApi as typeof mockApi) : mockApi
