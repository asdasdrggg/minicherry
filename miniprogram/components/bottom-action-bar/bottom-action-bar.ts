Component({
  properties: {
    primaryText: {
      type: String,
      value: '确定'
    },
    secondaryText: {
      type: String,
      value: ''
    },
    primaryDisabled: {
      type: Boolean,
      value: false
    },
    secondaryDisabled: {
      type: Boolean,
      value: false
    },
    primaryLoading: {
      type: Boolean,
      value: false
    }
  },
  methods: {
    onPrimary(this: any) {
      if (this.data.primaryDisabled || this.data.primaryLoading) return
      this.triggerEvent('primary')
    },
    onSecondary(this: any) {
      if (this.data.secondaryDisabled) return
      this.triggerEvent('secondary')
    }
  }
})
