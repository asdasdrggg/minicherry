declare const wx: {
  getStorageSync<T = unknown>(key: string): T | ''
  setStorageSync(key: string, value: unknown): void
  removeStorageSync(key: string): void
  showToast(options: { title: string; icon?: 'success' | 'error' | 'none'; duration?: number }): void
  showModal(options: {
    title?: string
    content?: string
    confirmText?: string
    cancelText?: string
    showCancel?: boolean
    success?: (result: { confirm: boolean; cancel: boolean }) => void
  }): void
  showActionSheet(options: {
    itemList: string[]
    success?: (result: { tapIndex: number }) => void
    fail?: () => void
  }): void
  navigateTo(options: { url: string; complete?: () => void }): void
  redirectTo(options: { url: string }): void
  switchTab(options: { url: string }): void
  navigateBack(options?: { delta?: number }): void
  pageScrollTo(options: { selector?: string; scrollTop?: number; duration?: number }): void
  stopPullDownRefresh(): void
  setClipboardData(options: { data: string; success?: () => void; fail?: () => void }): void
  makePhoneCall(options: { phoneNumber: string }): void
  previewImage(options: { urls: string[]; current?: string }): void
  getFileSystemManager(): {
    readFile(options: {
      filePath: string
      encoding?: 'base64' | 'utf8'
      success?: (result: { data: string | ArrayBuffer }) => void
      fail?: (error: { errMsg?: string }) => void
    }): void
  }
  chooseMedia?(options: {
    count?: number
    mediaType?: string[]
    sourceType?: string[]
    success?: (result: { tempFiles: Array<{ tempFilePath: string }> }) => void
    fail?: () => void
  }): void
  chooseAddress?(options: {
    success?: (result: {
      userName: string
      telNumber: string
      provinceName: string
      cityName: string
      countyName: string
      detailInfo: string
    }) => void
    fail?: (error: { errMsg?: string }) => void
  }): void
  request<T = unknown>(options: {
    url: string
    method?: 'GET' | 'POST'
    data?: unknown
    header?: Record<string, string>
    timeout?: number
    success?: (result: { statusCode: number; data?: T }) => void
    fail?: (error: { errMsg?: string }) => void
  }): void
  requestPayment?(options: Record<string, unknown>): void
  requestSubscribeMessage?(options: {
    tmplIds: string[]
    success?: (result: Record<string, 'accept' | 'reject' | 'ban' | string>) => void
    fail?: (error: { errMsg?: string }) => void
  }): void
  cloud?: {
    init?(options?: { env?: string; traceUser?: boolean }): void
    callFunction<T = unknown>(options: { name: string; data?: Record<string, unknown> }): Promise<T>
  }
}

declare function App(options: any): void
declare function Page(options: any): void
declare function Component(options: any): void
declare function getApp<T = { globalData: { openid: string } }>(): T
