#!/bin/bash
set -eu
cd "$(dirname "$0")"
python3 assemble.py
D=deMule.app/Contents
mkdir -p "$D/MacOS" "$D/Resources"
cp Info.plist "$D/"
cp index.html demule.icns logo.png ui/blocker.js "$D/Resources/"
# Filterlisten für den Werbeblocker (EasyList, EasyPrivacy, EasyList Germany)
mkdir -p listen
for u in easylist/easylist easylist/easyprivacy easylistgermany/easylistgermany; do curl -fsSL --retry 3 -o "listen/$(basename $u).txt" "https://easylist.to/$u.txt"; done
node -e 'const f=require("fs"),b=require("./ui/blocker.js"),l=b.blockLists(["easylist","easyprivacy","easylistgermany"].map(n=>f.readFileSync("listen/"+n+".txt","utf8")));for(const k in l)console.log(k,JSON.parse(l[k]).length);f.writeFileSync(process.argv[1],JSON.stringify(l))' "$D/Resources/blocker.json"
# Kleines Java nur für demule, damit nichts installiert werden muss
if [ ! -d "$D/Resources/java" ]; then
  "${JAVA_HOME_21_arm64:-$JAVA_HOME}/bin/jlink" --add-modules java.se,jdk.unsupported,jdk.unsupported.desktop,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.charsets,jdk.httpserver,jdk.naming.dns,jdk.management,jdk.localedata --include-locales=de,en --strip-debug --no-header-files --no-man-pages --compress zip-6 --output "$D/Resources/java"
fi
# FFmpeg fügt Bild und Ton von YouTube zusammen
if [ ! -d "$D/Resources/tools" ]; then
  mkdir -p "$D/Resources/tools"
  for t in ffmpeg ffprobe; do curl -fsSL --retry 3 "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/$t-darwin-arm64.gz" | gunzip > "$D/Resources/tools/$t"; chmod +x "$D/Resources/tools/$t"; done
fi
swiftc -O -target arm64-apple-macosx13.0 main.swift Browser.swift YouTube.swift -o "$D/MacOS/demule"
find "$D/Resources/java" -type f \( -name '*.dylib' -o -path '*/bin/*' -o -name jspawnhelper \) -exec codesign -f -s - {} + 2>/dev/null
codesign -f -s - "$D/Resources/tools/ffmpeg" "$D/Resources/tools/ffprobe"
codesign -f -s - deMule.app
codesign --verify --strict --deep deMule.app
