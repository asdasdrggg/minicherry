module.exports = {
  name: 'cherry-home-smoke',
  steps: [
    { type: 'ensure-home', routeKey: 'home' },
    { type: 'wait', ms: 1200 },
    { type: 'observe', name: 'home' },
    { type: 'relaunch', routeKey: 'category', waitMs: 1200 },
    { type: 'observe', name: 'category' },
    { type: 'relaunch', routeKey: 'cart', waitMs: 1200 },
    { type: 'observe', name: 'cart' },
    { type: 'relaunch', routeKey: 'orders', waitMs: 800 },
    { type: 'observe', name: 'orders' },
    { type: 'relaunch', routeKey: 'aftersales', waitMs: 800 },
    { type: 'observe', name: 'aftersales' },
    { type: 'relaunch', routeKey: 'user', waitMs: 800 },
    { type: 'observe', name: 'user' }
  ]
}
