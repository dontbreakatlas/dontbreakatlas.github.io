#!/bin/sh
# Makes the Android app: sh android/build.sh  ->  android/out/Atlas.apk
# Ubuntu: apt install aapt apksigner zipalign libandroid-23-java dalvik-exchange. KEY is the signing key: keep it, updates need the same one.
set -e; cd "$(dirname "$0")"; JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; KEY=${KEY:-$HOME/atlas-app.keystore}
node ../tools/build.js; rm -rf out; mkdir -p out/classes out/assets/www; cp -r ../dist/. out/assets/www/
cd out/assets/www; rm -f sw.js app.js 404.html share.jpg manifest.webmanifest
python3 - <<'P'
import re
s = open('index.html').read()
for a in ('<script src="app.js"></script>\n', '<link rel="manifest" href="manifest.webmanifest">\n'): assert a in s; s = s.replace(a, '')
open('index.html', 'w').write(s)
P
cd ../../..
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -d out/classes src/app/atlas/game/Main.java
dalvik-exchange --dex --min-sdk-version=24 --output=out/classes.dex out/classes
aapt package -f -M AndroidManifest.xml -S res -A out/assets -I $JAR -0 arsc -F out/raw.apk
(cd out && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 out/raw.apk out/Atlas.apk
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "${KEY_PASS:?set KEY_PASS}" -alias atlas -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Atlas" 
apksigner sign --ks "$KEY" --ks-pass "pass:${KEY_PASS:?set KEY_PASS}" out/Atlas.apk
apksigner verify --verbose out/Atlas.apk | head -5; zipalign -c -p 4 out/Atlas.apk && echo aligned; ls -l out/Atlas.apk
