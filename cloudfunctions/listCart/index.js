const { response } = require('../_common/notConfigured')

exports.main = async (event) => response('listCart', event)
