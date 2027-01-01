#!/bin/bash
# Ganze App mit echtem JDownloader auf dem Bau-Mac prüfen
set -u
cd "$(dirname "$0")/.."
mkdir -p out; rm -rf selftest.app; cp -R deMule.app selftest.app
swiftc -D SELFTEST -target $(uname -m)-apple-macosx12.0 main.swift Browser.swift YouTube.swift -o selftest.app/Contents/MacOS/demule || exit 1
codesign -f -s - selftest.app
python3 test/server.py > out/server.log 2>&1 & SRV=$!
mkdir -p "$HOME/Downloads/demule"; cp test/test.dlc "$HOME/Downloads/demule/blick.dlc"; deMule.app/Contents/Resources/tools-$(uname -m)/ffmpeg -v error -y -f lavfi -i sine=440:d=3 "$HOME/Downloads/demule/probe.mp3"
cp "$HOME/Downloads/demule/probe.mp3" "$HOME/Downloads/demule/eins.mp3"; cp "$HOME/Downloads/demule/probe.mp3" "$HOME/Downloads/demule/zwei.mp3"
PROBE=$(curl -s "https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=dHbqvXZoWeM" | python3 -c 'import json,sys
try: print(json.dumps({k:v for k,v in json.load(sys.stdin).items() if k!="html"}))
except Exception: print("null")'); echo "oembed $PROBE"
echo "Regel: $(grep -c "^##\.adsbygoogle" listen/easylist.txt) $(grep "adsbygoogle" listen/easylist.txt | head -5 | cut -c1-200)"
for P in 1 2; do
  DEMULE_TEST="const PROBE=$PROBE,PHASE=$P,DLC='$(base64 < test/test.dlc | tr -d '\n')';$(cat test/selftest.js)" selftest.app/Contents/MacOS/demule > out/app$P.log 2>&1 & A=$!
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
deMule.app/Contents/Resources/tools-$(uname -m)/ffprobe -v error -show_entries format_tags:stream=codec_name,width -of compact "$HOME/Downloads/demule/"*.mp3
python3 - <<"P"
import glob,os
for f in glob.glob(os.path.expanduser("~/Downloads/demule/*.mp3")):
    d=open(f,"rb").read()
    if b"T\xc3\xbcrk" in d or "Türk".encode("utf-16-le") in d:print("OK Umlaute sauber gespeichert")
P
Y="$HOME/Library/Application Support/demule/youtube"; for f in "$Y/deno/deno" "$Y/yt-dlp/yt-dlp_macos"; do echo "$(basename "$f") $(lipo -archs "$f") ab macOS: $(vtool -show-build "$f" | awk '/^ *cmd /{m=$2} /^ *minos/{print $2} /^ *version/&&m~/VERSION_MIN/{print $2}' | tr "\n" " ")"; "$f" --version | head -1; done
kill $SRV
# Wie lange braucht das YouTube-Werkzeug auf diesem Mac?
ms(){ python3 -c 'import time;print(int(time.time()*1000))'; }
for n in 1 2; do A=$(ms); "$Y/yt-dlp/yt-dlp_macos" --version >/dev/null; B=$(ms); "$Y/deno/deno" eval 'console.log(1)' >/dev/null; C=$(ms); echo "Dauer yt-dlp $((B-A)) ms, deno $((C-B)) ms"; done
for n in 1 2; do A=$(ms); "$Y/yt-dlp/yt-dlp_macos" --ignore-config --cache-dir /tmp/ytc --js-runtimes "deno:$Y/deno/deno" -v -J https://www.youtube.com/watch?v=dHbqvXZoWeM 2>&1 >/dev/null | grep -vE '^\[debug\] (Encodings|exe|Optional|Proxy|Plugin|Loaded|Command|Python|yt-dlp)' | cut -c1-200 | head -14; echo "Prüfung gesamt $(($(ms)-A)) ms"; done
