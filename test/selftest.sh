#!/bin/bash
# Ganze App mit echtem JDownloader auf dem Bau-Mac prüfen
set -u
cd "$(dirname "$0")/.."
mkdir -p out; rm -rf selftest.app; cp -R demule.app selftest.app
swiftc -D SELFTEST -target arm64-apple-macosx13.0 main.swift Browser.swift YouTube.swift -o selftest.app/Contents/MacOS/demule || exit 1
codesign -f -s - selftest.app
python3 test/server.py > out/server.log 2>&1 & SRV=$!
for P in 1 2; do
  DEMULE_TEST="const PHASE=$P,DLC='$(base64 < test/test.dlc | tr -d '\n')';$(cat test/selftest.js)" selftest.app/Contents/MacOS/demule > out/app$P.log 2>&1 & A=$!
  T=$(date +%s); sleep 1.6; screencapture -x out/start$P.png
  while kill -0 $A 2>/dev/null; do
    B=$(grep -a '^BILD' out/app$P.log | tail -1 | cut -d' ' -f2); [ -n "$B" ] && [ ! -f out/$B.png ] && screencapture -x out/$B.png
    [ $(($(date +%s)-T)) -gt 620 ] && { echo "FEHLER: Phase $P hängt"; screencapture -x out/haengt$P.png; kill -9 $A; break; }; sleep 0.5
  done
  echo "== Phase $P nach $(($(date +%s)-T)) s"; cat out/app$P.log
  sleep 1; pgrep -fl JDownloader.jar && { echo "FEHLER: Motor läuft noch"; pkill -9 -f JDownloader.jar; } || echo "OK Motor beendet"
done
W=$(python3 test/server.py x)
for f in Mein.Film/Mein.Film.part1.rar Mein.Film/Mein.Film.part2.rar Anderer.Film/Anderer.Film.rar; do
  [ "$(shasum -a 256 "$HOME/Downloads/demule/$f" | cut -d' ' -f1)" = "$W" ] && echo "OK $f vollständig" || echo "FEHLER $f"
done
cat "$HOME/Downloads/demule/skript.txt" && echo " OK Skript lief" || echo "FEHLER Skript lief nicht"
find "$HOME/Downloads/demule" | head -30
demule.app/Contents/Resources/tools/ffprobe -v error -show_entries format_tags:stream=codec_name,width -of compact "$HOME/Downloads/demule/"*.mp3
kill $SRV
