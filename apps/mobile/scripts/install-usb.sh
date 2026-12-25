#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
adb="${ANDROID_HOME:-$HOME/Android/sdk}/platform-tools/adb"
if [[ ! -x "$adb" ]]; then adb=adb; fi
if [[ ! -f .local/Valam-USB.apk ]]; then
  echo "Build the test APK with npm run apk:usb first." >&2
  exit 1
fi
curl -sS --max-time 3 -o /dev/null http://127.0.0.1:3200/account || {
  echo "Start the Valam API with npm run dev." >&2
  exit 1
}
"$adb" get-state
"$adb" install --no-streaming -r .local/Valam-USB.apk
"$adb" reverse tcp:3200 tcp:3200
"$adb" shell am start -W -n in.tonypanda.valamledger/.MainActivity
