export function toast(title: string, icon: 'success' | 'error' | 'none' = 'none'): void {
  wx.showToast({ title, icon, duration: 1800 })
}

export function confirm(content: string, title = '请确认'): Promise<boolean> {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success(result) {
        resolve(result.confirm)
      }
    })
  })
}
