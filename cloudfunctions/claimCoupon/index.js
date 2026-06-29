const { response } = require('../_common/notConfigured')

exports.main = async (event) => response('claimCoupon', event)
