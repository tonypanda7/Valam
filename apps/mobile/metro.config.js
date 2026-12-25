const { getDefaultConfig } = require('expo/metro-config')
const path = require('node:path')
const config = getDefaultConfig(__dirname)
config.watchFolders.push(path.resolve(__dirname, '../api/src/sms'))
module.exports = config
