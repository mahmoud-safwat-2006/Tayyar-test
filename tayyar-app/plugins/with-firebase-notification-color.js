const { withAndroidManifest } = require('@expo/config-plugins')

module.exports = function withFirebaseNotificationColor(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest
    manifest.$ = manifest.$ || {}
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools'
    }

    const application = manifest.application?.[0]
    const metadata = application?.['meta-data'] ?? []
    const notificationColor = metadata.find(
      (entry) =>
        entry.$?.['android:name'] ===
        'com.google.firebase.messaging.default_notification_color'
    )

    if (notificationColor?.$) {
      notificationColor.$['tools:replace'] = 'android:resource'
    }

    return mod
  })
}
