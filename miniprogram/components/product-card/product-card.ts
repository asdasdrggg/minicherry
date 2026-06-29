Component({
  properties: {
    product: {
      type: Object,
      value: null
    }
  },
  methods: {
    onTap(this: any) {
      const product = this.data.product as { id?: string }
      if (product?.id) {
        this.triggerEvent('select', { productId: product.id })
      }
    }
  }
})
