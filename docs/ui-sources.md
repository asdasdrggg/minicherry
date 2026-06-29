# UI 组件 / 图标来源与选型说明

记录本项目可参考或后续引入的公开 UI 组件库与图标资源。使用前务必再次确认各自 License，并将采用的资源与授权记录补充到本文件。

## 当前实现

本项目用户端为**微信原生小程序**，后台为 **Vue 3 + Vite**。当前未引入第三方小程序 UI 库，全部使用原生 `view/text/image/button/scroll-view` 等组件 + 项目自有 WXSS 实现生鲜车厘子风格（樱桃红 `#9E2A2F`、奶油白、深叶绿、浅灰背景、圆角卡片、柔和阴影）。这样可保持包体小、与微信原生体验一致、避免多 UI 库混用。

## 可选组件资源（学习结构/交互/视觉，不直接照搬业务代码）

1. **TDesign MiniProgram** — https://github.com/Tencent/tdesign-miniprogram （MIT）
   - 适合按钮、弹窗、规格选择、Tag、Tabs、Stepper、Skeleton、Toast、空状态等。
2. **TDesign 零售模板** — https://github.com/Tencent/tdesign-miniprogram-starter-retail （MIT）
   - 零售页面结构、卡片、规格弹层、订单状态、地址、活动视觉的参考。
3. **Vant Weapp** — https://github.com/youzan/vant-weapp （文档 https://vant-ui.github.io/vant-weapp/ ）
   - 商品卡片、Stepper、Popup、SubmitBar、Toast、Skeleton 等轻量商城交互。
4. **WeUI MiniProgram** — https://github.com/wechat-miniprogram/weui-miniprogram （文档 https://wechat-miniprogram.github.io/weui/docs/ ）
   - 与微信原生体验一致的基础组件。
5. **Iconfont** — https://www.iconfont.cn/
   - TabBar、分类、订单状态、售后、物流等图标；每个图标须确认授权范围并保留来源记录。

> 选型原则：若引入组件库，**优先 TDesign MiniProgram 或 Vant Weapp 二选一**，不要同时混用过多 UI 库。

## 临时装饰图（仅限氛围/占位）

- Unsplash：https://unsplash.com/s/photos/cherry-orchard
- Pexels：https://www.pexels.com/search/cherry%20orchard/

仅可作为临时装饰/氛围图，**正式商品主图必须替换为自家果园、采摘、包装、检测/合格证明照片**，不能冒充自有产品图。下载后压缩到适合小程序包体大小，并在 [image-sources.md](./image-sources.md) 记录作者、下载链接、许可说明、用途。

## 后台可视化

后台数据看板当前使用纯 CSS 柱状图（近 7 天销售）与指标卡片，未引入 ECharts 等图表库，避免增加体积；如后续需要更复杂可视化，可按需引入轻量图表库并在本文件登记。

## 2026-06-16 状态

本轮未引入任何第三方 UI 库或外部图标/图片素材，UI 改动均为自有 WXSS/Vue 样式调整（订单多商品展示、支付结果页、优惠券页、后台看板等）。TabBar 图标仍为项目既有自有 PNG 资源。
