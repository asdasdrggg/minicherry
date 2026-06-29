const { response } = require('../_common/notConfigured')

// 旧命名别名。标准契约名称为 `adminListAftersales`（见 docs/api-contract.md）。
// 仅为兼容旧前端/旧部署保留，正式云环境部署请使用 adminListAftersales。
// 接入真实实现时，应把 adminListAftersales 作为唯一实现，本文件可删除。
exports.main = async (event) => response('adminListAftersales', event)
