#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/sdk}"
if [[ -z "${JAVA_HOME:-}" && -x "$HOME/Android/jdk17/bin/java" ]]; then
  export JAVA_HOME="$HOME/Android/jdk17"
fi
export EXPO_PUBLIC_API_URL=http://127.0.0.1:3200
export NODE_ENV=production
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleRelease --max-workers=2 \
  -PreactNativeArchitectures="${VALAM_ABI:-arm64-v8a}" \
  -Dorg.gradle.parallel=false \
  -Dorg.gradle.jvmargs="-Xmx3g -XX:MaxMetaspaceSize=1g"
mkdir -p ../.local
cp app/build/outputs/apk/release/app-release.apk ../.local/Valam-USB.apk
echo "Test APK: apps/mobile/.local/Valam-USB.apk"
