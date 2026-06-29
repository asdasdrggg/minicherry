import { APP_MODE, CLOUD_ENV_ID, isMockAppMode, validateRuntimeConfig } from './config/env'

App({
  globalData: {
    openid: '',
    loginPromise: null as Promise<string> | null
  },

  onLaunch() {
    try {
      validateRuntimeConfig(APP_MODE)
    } catch (error) {
      wx.showModal({
        title: '运行配置错误',
        content: error instanceof Error ? error.message : '请检查运行模式配置',
        showCancel: false
      })
      throw error
    }

    if (isMockAppMode(APP_MODE)) {
      this.globalData.openid = 'mock_user_001'
      this.globalData.loginPromise = Promise.resolve('mock_user_001')
      return
    }

    if (wx.cloud?.init) {
      wx.cloud.init({
        env: CLOUD_ENV_ID || undefined,
        traceUser: true
      })
    }

    const loginPromise = wx.cloud?.callFunction?.({ name: 'login' })
      .then((result: unknown) => {
        const cloudResult = result as { result?: unknown }
        const response = cloudResult.result as { success?: boolean; data?: { openid?: string } } | undefined
        if (response?.success && response.data?.openid) {
          this.globalData.openid = response.data.openid
          return response.data.openid
        }
        throw new Error('login 未返回 openid')
      })

    this.globalData.loginPromise =
      loginPromise || Promise.reject(new Error('当前环境未提供 wx.cloud.callFunction，无法完成登录'))

    void this.globalData.loginPromise.catch((error: unknown) => {
      wx.showModal({
        title: '登录未配置',
        content:
          error instanceof Error
            ? error.message
            : 'cloud/prod 模式必须接入 wx.login/code2Session 或云函数 wxContext.OPENID',
        showCancel: false
      })
    })
  }
})
