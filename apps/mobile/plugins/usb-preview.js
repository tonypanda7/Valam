const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')
const fs = require('node:fs/promises')
const path = require('node:path')

// `adb reverse` forwards this loopback endpoint to the developer's computer.
module.exports = function usbPreview(config) {
  const enabled = process.env.EXPO_PUBLIC_API_URL === 'http://127.0.0.1:3200'
  const resource = '@xml/valam_usb_network'
  withAndroidManifest(config, (mod) => {
    const attrs = mod.modResults.manifest.application[0].$
    if (enabled) attrs['android:networkSecurityConfig'] = resource
    else if (attrs['android:networkSecurityConfig'] === resource) delete attrs['android:networkSecurityConfig']
    return mod
  })
  return withDangerousMod(config, ['android', async (mod) => {
    const dir = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml')
    const file = path.join(dir, 'valam_usb_network.xml')
    if (enabled) {
      await fs.mkdir(dir, { recursive: true })
      await fs.writeFile(file, `<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>\n`)
    } else await fs.rm(file, { force: true })
    return mod
  }])
}
