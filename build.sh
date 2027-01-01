#!/bin/bash
set -eu
cd "$(dirname "$0")"
python3 assemble.py
D=deMule.app/Contents
mkdir -p "$D/MacOS" "$D/Resources"
cp Info.plist "$D/"
cp index.html demule.icns logo.png kopf.png kopf@2x.png kopf@3x.png ui/blocker.js ui/entfernen.js "$D/Resources/"
# Filterlisten für den Werbeblocker (EasyList, EasyPrivacy, EasyList Germany)
mkdir -p listen
for u in easylist/easylist easylist/easyprivacy easylistgermany/easylistgermany; do curl -fsSL --retry 3 -o "listen/$(basename $u).txt" "https://easylist.to/$u.txt"; done
node -e 'const f=require("fs"),b=require("./ui/blocker.js"),l=b.blockLists(["easylist","easyprivacy","easylistgermany"].map(n=>f.readFileSync("listen/"+n+".txt","utf8")));for(const k in l)console.log(k,JSON.parse(l[k]).length);f.writeFileSync(process.argv[1],JSON.stringify(l))' "$D/Resources/blocker.json"
# Kleines Java und FFmpeg für Apple- und Intel-Chips, damit nichts installiert werden muss
mkdir -p jdk
for a in arm64:aarch64:arm64 x86_64:x64:x64; do
  IFS=: read -r chip jv ff <<< "$a"
  [ -d "jdk/$chip" ] || { mkdir -p "jdk/$chip"; curl -fsSL --retry 3 "https://api.adoptium.net/v3/binary/latest/21/ga/mac/$jv/jdk/hotspot/normal/eclipse" | tar xz -C "jdk/$chip" --strip-components 1; }
  T="$D/Resources/tools-$chip"; mkdir -p "$T"
  for t in ffmpeg ffprobe; do [ -f "$T/$t" ] || { curl -fsSL --retry 3 "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/$t-darwin-$ff.gz" | gunzip > "$T/$t"; chmod +x "$T/$t"; }; done
  codesign -f -s - "$T/ffmpeg" "$T/ffprobe"
  [ -x "$T/deno/deno" ] || { curl -fsSL --retry 3 "https://github.com/denoland/deno/releases/latest/download/deno-$([ $chip = arm64 ] && echo aarch64 || echo x86_64)-apple-darwin.zip" -o deno.zip; mkdir -p "$T/deno"; ditto -xk deno.zip "$T/deno"; rm deno.zip; }
done
for chip in arm64 x86_64; do
  J="$D/Resources/java-$chip"
  [ -d "$J" ] || "jdk/$(uname -m)/Contents/Home/bin/jlink" --module-path "jdk/$chip/Contents/Home/jmods" --add-modules java.se,jdk.unsupported,jdk.unsupported.desktop,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.charsets,jdk.httpserver,jdk.naming.dns,jdk.management,jdk.localedata --include-locales=de,en --strip-java-debug-attributes --no-header-files --no-man-pages --compress zip-6 --output "$J"
  find "$J" -type f \( -name '*.dylib' -o -path '*/bin/*' -o -name jspawnhelper \) -exec codesign -f -s - {} + 2>/dev/null
done
# yt-dlp liegt fest bei
[ -d "$D/Resources/yt-dlp" ] || { curl -fsSL --retry 3 https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos.zip -o yt.zip; ditto -xk yt.zip "$D/Resources/yt-dlp"; rm yt.zip; }
"$D/Resources/yt-dlp/yt-dlp_macos" --version
# Eine App für beide Chips, ab macOS 12
for chip in arm64 x86_64; do swiftc -O -target $chip-apple-macosx12.0 main.swift Browser.swift YouTube.swift -o "demule-$chip"; done
lipo -create demule-arm64 demule-x86_64 -output "$D/MacOS/demule"; rm demule-arm64 demule-x86_64
codesign -f -s - deMule.app
codesign --verify --strict --deep deMule.app
# Nichts darf ein neueres macOS als 12 verlangen
bad=0
while read -r f; do
  for v in $(vtool -show-build "$f" 2>/dev/null | awk '/^ *cmd /{m=$2} /^ *minos/{print $2} /^ *version/&&m~/VERSION_MIN/{print $2}'); do
    [ "${v%%.*}" -gt 12 ] && { echo "FEHLER: $f braucht macOS $v"; bad=1; }
  done
done < <(find deMule.app -type f \( -name '*.dylib' -o -perm -u+x \))
[ $bad = 0 ] && echo "OK alles läuft ab macOS 12"
exit $bad
