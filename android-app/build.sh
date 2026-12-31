#!/usr/bin/env bash
# Build APK tanpa Gradle: aapt2 + javac + d8 + zipalign + apksigner
set -euo pipefail
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/jdk17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$ANDROID_HOME/build-tools/34.0.0"
JAR="$ANDROID_HOME/platforms/android-34/android.jar"
OUT="build"; rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"
cp ../index.html assets/index.html
[ -f res/mipmap-xxxhdpi/ic_launcher.png ] || python3 tools/make-icon.py
"$BT/aapt2" compile --dir res -o "$OUT/compiled.zip"
"$BT/aapt2" link -o "$OUT/unsigned.apk" -I "$JAR" --manifest AndroidManifest.xml \
  -A assets --java "$OUT/gen" "$OUT/compiled.zip"
find src "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
"$JAVA_HOME/bin/javac" -source 8 -target 8 -bootclasspath "$JAR" \
  -d "$OUT/classes" @"$OUT/sources.txt" 2>/dev/null || \
"$JAVA_HOME/bin/javac" --release 8 -cp "$JAR" -d "$OUT/classes" @"$OUT/sources.txt"
"$BT/d8" --lib "$JAR" --min-api 21 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KS="${KEYSTORE:-$HOME/displaytv-debug.keystore}"
if [ ! -f "$KS" ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KS" -storepass android -keypass android \
    -alias displaytv -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Display Informasi TV, O=Joel, C=ID"
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --out ../display-informasi-smart-tv.apk "$OUT/aligned.apk"
"$BT/apksigner" verify ../display-informasi-smart-tv.apk
echo "APK jadi: ../display-informasi-smart-tv.apk"
