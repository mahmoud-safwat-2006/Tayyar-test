/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => {
  const mainBundleId = config?.ios?.bundleIdentifier || 'com.tayyar.eg.customer'
  const appGroups = config?.ios?.entitlements?.[
    'com.apple.security.application-groups'
  ] || ['group.com.tayyar.eg.customer.shared']

  return {
    type: 'widget',
    icon: '../../assets/icon.png',
    name: 'orderActivity',
    bundleIdentifier: `${mainBundleId}.orderActivity`,
    deploymentTarget: '16.2',

    entitlements: {
      'com.apple.security.application-groups': appGroups
    },

    frameworks: ['SwiftUI', 'ActivityKit']
  }
}
