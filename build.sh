#!/bin/bash
set -eu
cd "$(dirname "$0")"
python3 assemble.py
D=demule.app/Contents
mkdir -p "$D/MacOS" "$D/Resources"
cp Info.plist "$D/"
cp index.html demule.icns "$D/Resources/"
# Kleines Java nur für demule, damit nichts installiert werden muss
if [ ! -d "$D/Resources/java" ]; then
  "${JAVA_HOME_21_arm64:-$JAVA_HOME}/bin/jlink" --add-modules java.se,jdk.unsupported,jdk.unsupported.desktop,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.charsets,jdk.httpserver,jdk.naming.dns,jdk.management,jdk.localedata --include-locales=de,en --strip-debug --no-header-files --no-man-pages --compress zip-6 --output "$D/Resources/java"
fi
swiftc -O -target arm64-apple-macosx13.0 main.swift -o "$D/MacOS/demule"
find "$D/Resources/java" -type f \( -name '*.dylib' -o -path '*/bin/*' -o -name jspawnhelper \) -exec codesign -f -s - {} + 2>/dev/null
codesign -f -s - demule.app
codesign --verify --strict --deep demule.app
