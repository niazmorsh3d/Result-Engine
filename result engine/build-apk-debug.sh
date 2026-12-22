#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

echo "1) Building web bundle..."
env -C "$ROOT_DIR" npm run build
rm -rf "$SCRIPT_DIR/www"
cp -r "$ROOT_DIR/dist" "$SCRIPT_DIR/www"

echo "2) Installing Capacitor Android dependencies..."
env -C "$SCRIPT_DIR" npm install

if [ ! -d "$SCRIPT_DIR/android" ]; then
  echo "3) Adding Android platform..."
  env -C "$SCRIPT_DIR" npx cap add android
fi

echo "4) Syncing offline web bundle (www/) & native Android bridges..."
env -C "$SCRIPT_DIR" npx cap sync android

mkdir -p "$SCRIPT_DIR/android/app/src/main/java/com/nuurcodex/resultengine"
cp "$SCRIPT_DIR/android-native/MainActivity.java" "$SCRIPT_DIR/android/app/src/main/java/com/nuurcodex/resultengine/MainActivity.java"
cp "$SCRIPT_DIR/android-native/AndroidManifest.xml" "$SCRIPT_DIR/android/app/src/main/AndroidManifest.xml"

sed -i -E 's/versionCode [0-9]+/versionCode 20261221/' "$SCRIPT_DIR/android/app/build.gradle"
sed -i -E 's/versionName "[^"]*"/versionName "2026.12.21"/' "$SCRIPT_DIR/android/app/build.gradle"

for pair in "mipmap-mdpi:48" "mipmap-hdpi:72" "mipmap-xhdpi:96" "mipmap-xxhdpi:144" "mipmap-xxxhdpi:192"; do
  dir="${pair%%:*}"
  sz="${pair##*:}"
  RES_DIR="$SCRIPT_DIR/android/app/src/main/res/$dir"
  if [ -d "$RES_DIR" ] && [ -f "$ROOT_DIR/public/pwa-512x512.png" ]; then
    convert "$ROOT_DIR/public/pwa-512x512.png" -resize "${sz}x${sz}" "$RES_DIR/ic_launcher.png"
    convert "$ROOT_DIR/public/pwa-512x512.png" -resize "${sz}x${sz}" "$RES_DIR/ic_launcher_round.png"
    convert "$ROOT_DIR/public/pwa-512x512.png" -resize "${sz}x${sz}" "$RES_DIR/ic_launcher_foreground.png"
  fi
done

echo "5) Building Debug APK (Version 2026.12.21)..."
cd "$SCRIPT_DIR/android"
chmod +x ./gradlew
./gradlew assembleDebug --no-daemon

cp -f app/build/outputs/apk/debug/app-debug.apk "$SCRIPT_DIR/app-debug.apk"
echo "Done! Debug APK created at: $SCRIPT_DIR/app-debug.apk"
