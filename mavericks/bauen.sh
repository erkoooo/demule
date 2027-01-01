#!/bin/bash
# deMule für OS X 10.9 (Mavericks) zusammensetzen. Läuft auf einem Intel-Mac.
set -euE
trap 'echo "FEHLER in Zeile $LINENO: $BASH_COMMAND"' ERR
cd "$(dirname "$0")/.."
SDK=$1; ALT=$PWD/alt; mkdir -p "$ALT"; G=https://github.com
holen(){ [ -e "$ALT/$2" ] || { curl -fsSL --retry 3 "$1" -o "$ALT/$2.teil"; mv "$ALT/$2.teil" "$ALT/$2"; }; }
python3 assemble.py
[ -d alt/node_modules ] || npm --prefix alt install --silent --no-audit esbuild@0.25 postcss@8 @ghostery/adblocker@2.20.7
export NODE_PATH=$ALT/node_modules
A="alt/deMule.app"; R="$A/Contents/Resources"; rm -rf "$A" alt/el; mkdir -p alt/el
# Fenster
holen $G/electron/electron/releases/download/v3.1.13/electron-v3.1.13-darwin-x64.zip electron.zip
ditto -xk alt/electron.zip alt/el; mv alt/el/Electron.app "$A"; mv "$A/Contents/MacOS/Electron" "$A/Contents/MacOS/deMule"
rm -rf "$R/default_app.asar" "$R/electron.icns"; find "$R" -maxdepth 1 -name '*.lproj' ! -name 'de.lproj' ! -name 'en.lproj' ! -name 'tr.lproj' -exec rm -rf {} +
P="$A/Contents/Info.plist"; b(){ /usr/libexec/PlistBuddy -c "$1" "$P" 2>/dev/null || true; }
V=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' Info.plist)
b "Set :CFBundleExecutable deMule"; b "Set :CFBundleName deMule"; b "Set :CFBundleDisplayName deMule"; b "Set :CFBundleIdentifier local.demule.mavericks"; b "Set :CFBundleIconFile demule.icns"; b "Set :CFBundleShortVersionString $V"; b "Set :CFBundleVersion $V"; b "Set :LSMinimumSystemVersion 10.9.0"; b "Delete :ElectronAsarIntegrity"
cp demule.icns logo.png kopf.png kopf@2x.png kopf@3x.png "$R/"; mkdir -p "$R/app"; cp mavericks/app/package.json mavericks/app/preload.js "$R/app/"
alt/node_modules/.bin/esbuild mavericks/app/main.js --target=node10.2 --platform=node --outfile="$R/app/main.js" --log-level=warning
node mavericks/oberflaeche.js index.html "$R/app/index.html"
cp -R mavericks/erweiterung "$R/"
# Browser mit Werbeblocker
holen $G/blueboxd/chromium-legacy/releases/download/stable/124.0.6367.207.1.tar.xz chromium.tar.xz
mkdir -p alt/cr; tar xJf alt/chromium.tar.xz -C alt/cr; cp -R alt/cr/*/Chromium.app "$R/"
find "$R/Chromium.app" -name '*.lproj' ! -name 'de.lproj' ! -name 'en.lproj' ! -name 'en_US.lproj' ! -name 'tr.lproj' -prune -exec rm -rf {} +
holen $G/gorhill/uBlock/releases/download/1.78.2/uBlock0_1.78.2.chromium.zip ublock.zip; ditto -xk alt/ublock.zip "$R/"; ls -d "$R/uBlock0.chromium"
# Fenster mit eingebautem Browser; Chromium gehört dabei zu deMule (nie LSUIElement setzen: dann hält es sich für einen Helfer und startet nicht)
MODULE=$ALT node mavericks/fenster-bauen.mjs index.html "$R/uBlock0.chromium" "$R/fenster" logo.png
Q="$R/Chromium.app/Contents/Info.plist"; /usr/libexec/PlistBuddy -c "Set :CFBundleName deMule" -c "Set :CFBundleDisplayName deMule" "$Q"; cp demule.icns "$R/Chromium.app/Contents/Resources/app.icns"
# Java: letzte offizielle Fassung, die 10.9 noch kennt, mit aktuellen Zertifikaten
holen https://cdn.azul.com/zulu/bin/zulu11.56.19-ca-jdk11.0.15-macosx_x64.tar.gz java.tgz
holen https://cdn.azul.com/zulu/bin/zulu11.92.201-ca-jdk11.0.33.1-macosx_x64.tar.gz javaneu.tgz
[ -d alt/jdk ] || { mkdir -p alt/jdk alt/jdkneu; tar xzf alt/java.tgz -C alt/jdk; tar xzf alt/javaneu.tgz -C alt/jdkneu; }
H=$(dirname "$(dirname "$(find "$PWD/alt/jdk" -path '*bin/jlink' -type f | head -1)")")
"$H/bin/jlink" --add-modules java.se,jdk.unsupported,jdk.unsupported.desktop,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.charsets,jdk.httpserver,jdk.naming.dns,jdk.management,jdk.localedata --include-locales=de,en --strip-debug --no-header-files --no-man-pages --compress 2 --output "$R/java"
cp "$(find alt/jdkneu -path '*security/cacerts' -type f | head -1)" "$R/java/lib/security/cacerts"
# Python von python.org, ohne Ballast und verschiebbar
holen https://www.python.org/ftp/python/3.11.9/python-3.11.9-macos11.pkg python.pkg
[ -d alt/py ] || pkgutil --expand-full alt/python.pkg alt/py
Y="$R/python"; cp -R alt/py/Python_Framework.pkg/Payload/Versions/3.11 "$Y"
rm -rf "$Y"/share "$Y"/include "$Y"/Headers "$Y"/_CodeSignature "$Y"/Resources/English.lproj "$Y"/lib/tcl* "$Y"/lib/tk* "$Y"/lib/Tk* "$Y"/lib/itcl* "$Y"/lib/thread* "$Y"/lib/tdbc* "$Y"/lib/sqlite* "$Y"/lib/libt* "$Y"/lib/pkgconfig "$Y"/lib/python3.11/{test,tkinter,idlelib,turtledemo,ensurepip,lib2to3,distutils,pydoc_data} "$Y"/lib/python3.11/config-* "$Y"/lib/python3.11/lib-dynload/_tkinter* "$Y"/lib/python3.11/site-packages/*
find "$Y/bin" -type f ! -name python3.11 -delete; find "$Y/bin" -type l ! -name python3.11 -delete; find "$Y" -name __pycache__ -prune -exec rm -rf {} +
python3 -m pip install -q --no-compile --only-binary=:all: --platform any --python-version 3.11 --implementation py --abi none --target "$Y/lib/python3.11/site-packages" certifi requests urllib3 idna mutagen charset-normalizer
cp "$Y/lib/python3.11/site-packages/certifi/cacert.pem" "$R/"
find "$Y" -type f \( -name '*.dylib' -o -name '*.so' -o -name Python -o -name python3.11 \) | while read -r f; do
  file "$f" | grep -q Mach-O || continue
  chmod u+w "$f"
  if lipo -archs "$f" | grep -q arm64; then lipo "$f" -thin x86_64 -output "$f.x" && cat "$f.x" > "$f"; rm "$f.x"; fi
  U=$(python3 -c 'import os,sys;print(os.path.relpath(sys.argv[2],os.path.dirname(sys.argv[1])))' "$f" "$Y")
  otool -L "$f" | awk '/\/Library\/Frameworks\/Python.framework\/Versions\/3.11\//{print $1}' | sort -u | while read -r d; do install_name_tool -change "$d" "@loader_path/$U/${d##*/Versions/3.11/}" "$f" 2>&1 | grep -v "invalidate the code signature" || true; done
  codesign --remove-signature "$f" || true
done
holen $G/yt-dlp/yt-dlp/releases/latest/download/yt-dlp yt-dlp; cp alt/yt-dlp "$R/"
# FFmpeg und QuickJS, selbst für 10.9 übersetzt
[ -x alt/werk/qjs ] || (cd alt; bash ../mavericks/werkzeuge.sh "$SDK" "$ALT/werk"); cp -R alt/werk "$R/werkzeuge"
cp README.txt "$R/"; xattr -cr "$A"
# Ohne Signatur: eine veränderte gälte auf 10.9 als „beschädigt“
codesign --remove-signature "$A" 2>/dev/null || true; rm -rf "$A/Contents/_CodeSignature"
du -sh "$A" "$R"/* | sort -h | tail -12
python3 mavericks/pruefen.py "$SDK" "$A"
