#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3 assemble.py
D=demule.app/Contents
mkdir -p "$D/MacOS" "$D/Resources"
cp Info.plist "$D/"
cp index.html demule.icns "$D/Resources/"
swiftc -O -target arm64-apple-macosx13.0 main.swift ClickLoad.swift -o "$D/MacOS/demule"
codesign -fs - demule.app
