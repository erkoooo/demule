#!/bin/bash
# Ganze Mavericks-App auf dem Bau-Mac prüfen
set -u
cd "$(dirname "$0")/.."; mkdir -p out; A=$PWD/alt/test.app; rm -rf "$A"; cp -R alt/deMule.app "$A"; cp mavericks/pruefung.js "$A/Contents/Resources/app/"
R="$A/Contents/Resources"; D="$HOME/Downloads/demule"; mkdir -p "$D"
"$R/java/bin/java" -version 2>&1 | head -1; "$R/python/bin/python3.11" -I "$R/yt-dlp" --version; "$R/werkzeuge/qjs" -e 'console.log("QuickJS läuft",[1,2].at(-1))'
"$R/python/bin/python3.11" -I "$R/yt-dlp" --js-runtimes "quickjs:$R/werkzeuge/qjs" -v --simulate https://www.youtube.com/watch?v=dHbqvXZoWeM 2>&1 | grep -E 'JS runtimes|exe versions|Optional|Python|ERROR|challenge' | cut -c1-300
"$R/werkzeuge/ffmpeg" -v error -y -f s16le -ar 44100 -ac 1 -i <(head -c 264600 /dev/urandom) "$D/probe.mp3"; cp "$D/probe.mp3" "$D/eins.mp3"; cp "$D/probe.mp3" "$D/zwei.mp3"
python3 test/server.py > out/server.log 2>&1 & SRV=$!
JS=$(NODE_PATH=alt/node_modules node -e 'process.stdout.write(require("esbuild").transformSync(require("fs").readFileSync("test/selftest.js","utf8"),{target:"chrome66",charset:"utf8"}).code)')
# Das Fenster von Electron 3 stürzt auf neuen Macs ab (gemacht ist es für 10.9). Ist es wirklich nur das neue macOS?
"$A/Contents/MacOS/deMule" > out/probe.log 2>&1 & B=$!; sleep 9; kill -9 $B; sleep 8
ls -t "$HOME/Library/Logs/DiagnosticReports" | head -8
mkdir -p alt/e3; ditto -xk alt/electron.zip alt/e3; DEMULE_RES="$R" alt/e3/Electron.app/Contents/MacOS/Electron "$R/app" > out/probe3.log 2>&1 & B=$!; sleep 8; kill -9 $B; echo "Unverändertes Electron 3: $(head -5 out/probe3.log | cut -c1-200 | tr '\n' '~')"
for c in $(ls -t "$HOME/Library/Logs/DiagnosticReports"/*.ips 2>/dev/null | grep -iE 'demule|electron' | head -1); do python3 - "$c" <<"P"
import json,sys
t=open(sys.argv[1]).read().split('\n',1);d=json.loads(t[1]);print('Absturz',d.get('procName'),d.get('exception'),d.get('termination'),d.get('asi'))
th=d['threads'][d.get('faultingThread',0)]
for f in th['frames'][:22]:print('  ',d['usedImages'][f['imageIndex']].get('name'),f.get('symbol'),f.get('imageOffset'))
P
done
# Für den Rest der Prüfung dieselbe App in einem jüngeren Electron, das hier läuft
export DEMULE_RES="$R"; E=""
for v in 4.2.12 5.0.13 7.3.3 8.5.5; do
  mkdir -p alt/e$v; curl -fsSL https://github.com/electron/electron/releases/download/v$v/electron-v$v-darwin-x64.zip -o alt/e.zip && ditto -xk alt/e.zip alt/e$v
  rm -rf "$HOME/Library/Application Support/demule"; "alt/e$v/Electron.app/Contents/MacOS/Electron" "$R/app" > out/probe-$v.log 2>&1 & B=$!; for i in $(seq 30); do sleep 0.5; grep -q geladen out/probe-$v.log && break; done
  echo "Electron $v: $(grep -v '^$' out/probe-$v.log | head -5 | cut -c1-200 | tr '\n' '~')"; kill -9 $B; sleep 1; pkill -9 -f JDownloader.jar
  grep -q geladen out/probe-$v.log && { E="alt/e$v/Electron.app/Contents/MacOS/Electron"; break; }
done
rm -rf "$HOME/Library/Application Support/demule"
[ "$E" ] || { echo "FEHLER: kein Electron läuft hier"; kill $SRV; exit 1; }
for P in 1 2; do
  DEMULE_TEST="const PROBE=null,PHASE=$P,DLC='$(base64 < test/test.dlc | tr -d '\n')';$JS" "$E" "$R/app" > out/app$P.log 2>&1 & B=$!
  T=$(date +%s); sleep 1.8; screencapture -x out/start$P.png
  while kill -0 $B 2>/dev/null; do
    N=$(grep -a '^BILD' out/app$P.log | tail -1 | cut -d' ' -f2); [ -n "$N" ] && [ ! -f out/$N.png ] && screencapture -x out/$N.png
    [ $(($(date +%s)-T)) -gt 620 ] && { echo "FEHLER: Phase $P hängt"; screencapture -x out/haengt$P.png; kill -9 $B; break; }; sleep 0.5
  done
  echo "== Phase $P nach $(($(date +%s)-T)) s"; cat out/app$P.log; sleep 1
  pgrep -fl JDownloader.jar && { echo "FEHLER: Motor läuft noch"; pkill -9 -f JDownloader.jar; } || echo "OK Motor beendet"
  pgrep -f Chromium.app/Contents/MacOS >/dev/null && { echo "FEHLER: Browser läuft noch"; pkill -9 -f Chromium.app; } || echo "OK Browser beendet"
done
W=$(python3 test/server.py x)
for f in Mein.Film/Mein.Film.part1.rar Anderer.Film/Anderer.Film.rar; do [ "$(shasum -a 256 "$D/$f" | cut -d' ' -f1)" = "$W" ] && echo "OK $f vollständig" || echo "FEHLER $f"; done
find "$D" | head -40
M="$HOME/Library/Application Support/demule/motor"; echo "Entpacker des Motors"; find "$M" -iname '*7z*' -o -iname '*sevenzip*' | head; mkdir -p alt/sz; for j in $(cd "$M" && find . -iname '*sevenzip*mac*.jar' -o -iname '*7z*mac*.jar'); do unzip -qo "$M/$j" -d alt/sz; done; python3 mavericks/pruefen.py "$1" alt/sz
kill $SRV
