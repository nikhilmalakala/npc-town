#!/usr/bin/env bash
# Build NPC Town APK (npc-town.apk / npc-chatbot.apk) (debug-signed) without Gradle.
# Needs: JDK 17 (JAVA_HOME) + Android SDK platform 34 & build-tools 34 (ANDROID_HOME).
# Defaults point at the user-space install used to build the shipped APK.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export JAVA_HOME="${JAVA_HOME:-$HOME/workspace/tools/jdk}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/workspace/tools/android-sdk}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$ANDROID_HOME/build-tools/34.0.0"
ANDROID_JAR="$ANDROID_HOME/platforms/android-34/android.jar"
BUILD="$ROOT/android/build"
OUT="${1:-$ROOT/npc-chatbot.apk}"
rm -rf "$BUILD"; mkdir -p "$BUILD/classes" "$BUILD/assets" "$BUILD/dex"
cp "$ROOT"/mobile-app/index.html "$ROOT"/mobile-app/manifest.webmanifest \
   "$ROOT"/mobile-app/icon.svg "$ROOT"/mobile-app/icon-192.png \
   "$ROOT"/mobile-app/icon-512.png "$ROOT"/mobile-app/sw.js "$BUILD/assets/"
"$BT/aapt2" compile --dir "$ROOT/android/app/src/main/res" -o "$BUILD/res.zip"
"$BT/aapt2" link -o "$BUILD/unsigned.apk" -I "$ANDROID_JAR" \
  --manifest "$ROOT/android/app/src/main/AndroidManifest.xml" \
  -A "$BUILD/assets" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code 23 --version-name 2.1.2 "$BUILD/res.zip"
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 8 -target 8 -classpath "$ANDROID_JAR" \
  -d "$BUILD/classes" $(find "$ROOT/android/app/src/main/java" -name '*.java')
"$BT/d8" --lib "$ANDROID_JAR" --min-api 24 --output "$BUILD/dex" $(find "$BUILD/classes" -name '*.class')
cd "$BUILD/dex" && zip -q "$BUILD/unsigned.apk" classes.dex && cd "$ROOT"
"$BT/zipalign" -f 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"
KEYSTORE="$ROOT/android/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Nikhil Malakala,C=IN" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --out "$OUT" "$BUILD/aligned.apk"
"$BT/apksigner" verify --verbose "$OUT" | head -3
echo "APK built: $OUT ($(du -h "$OUT" | cut -f1))"
