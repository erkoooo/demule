#!/bin/bash
# Ganze Mavericks-App auf dem Bau-Mac prüfen
set -u
cd "$(dirname "$0")/.."; mkdir -p out; A=$PWD/alt/test.app; rm -rf "$A"; cp -R alt/deMule.app "$A"; cp mavericks/pruefung.js "$A/Contents/Resources/app/"
codesign --force --deep -s - "$A/Contents/Resources/Chromium.app" 2>&1 | tail -2 # nur hier nötig: neue Macs starten nichts mit veränderter Signatur
R="$A/Contents/Resources"; D="$HOME/Downloads/demule"; mkdir -p "$D"
"$R/java/bin/java" -version 2>&1 | head -1; "$R/python/bin/python3.11" -I "$R/yt-dlp" --version; "$R/werkzeuge/qjs" -e 'console.log("QuickJS läuft",[1,2].at(-1))'
"$R/python/bin/python3.11" -I "$R/yt-dlp" --js-runtimes "quickjs:$R/werkzeuge/qjs" -v --simulate https://www.youtube.com/watch?v=dHbqvXZoWeM 2>&1 | grep -E 'JS runtimes|exe versions|Optional|Python|ERROR|challenge' | cut -c1-300
cp test/test.dlc "$D/blick.dlc"; "$R/werkzeuge/ffmpeg" -v error -y -f s16le -ar 44100 -ac 1 -i <(head -c 264600 /dev/urandom) "$D/probe.mp3"; cp "$D/probe.mp3" "$D/eins.mp3"; cp "$D/probe.mp3" "$D/zwei.mp3"
python3 test/server.py > out/server.log 2>&1 & SRV=$!
JS=$(NODE_PATH=alt/node_modules node -e 'process.stdout.write(require("esbuild").transformSync(require("fs").readFileSync("test/selftest.js","utf8"),{target:"chrome66",charset:"utf8"}).code)')
# Das Fenster von Electron 3 stürzt auf macOS 15 immer ab, auch unverändert (geprüft 1.1.2027)
# Für den Rest der Prüfung dieselbe App in einem jüngeren Electron, das hier läuft
export DEMULE_RES="$R"; E=""
mv "$R/fenster" alt/fenster-weg
for v in 4.2.12; do
  mkdir -p alt/e$v; curl -fsSL https://github.com/electron/electron/releases/download/v$v/electron-v$v-darwin-x64.zip -o alt/e.zip && ditto -xk alt/e.zip alt/e$v
  rm -rf "$HOME/Library/Application Support/demule"; "alt/e$v/Electron.app/Contents/MacOS/Electron" "$R/app" > out/probe-$v.log 2>&1 & B=$!; for i in $(seq 30); do sleep 0.5; grep -q geladen out/probe-$v.log && break; done
  echo "Electron $v: $(grep -v '^$' out/probe-$v.log | head -5 | cut -c1-200 | tr '\n' '~')"; kill -9 $B; sleep 1; pkill -9 -f JDownloader.jar
  grep -q geladen out/probe-$v.log && { E="alt/e$v/Electron.app/Contents/MacOS/Electron"; break; }
done
rm -rf "$HOME/Library/Application Support/demule"
[ "$E" ] || { echo "FEHLER: kein Electron läuft hier"; kill $SRV; exit 1; }
# Das Fenster mit eingebautem Browser auf einem echten Mac
pip3 install -q --break-system-packages websocket-client 2>&1 | tail -1
mv alt/fenster-weg "$R/fenster"; mv "$R/app/pruefung.js" alt/; DEMULE_STILL=1 DEMULE_CHROMIUM_ARGS="--remote-debugging-port=9333 --remote-allow-origins=* --enable-logging --v=0" "$E" "$R/app" > out/fenster.log 2>&1 & B=$!
python3 mavericks/test-fenster.py; cp "$HOME/Library/Application Support/demule/browser/deMule/chrome_debug.log" out/ 2>/dev/null; screencapture -x out/fenster-ende.png; ps ax -o command | grep -i 'chromium' | grep -vE 'type=|grep' | cut -c1-300; "$R/Chromium.app/Contents/MacOS/Chromium" --version; sleep 4; kill -0 $B 2>/dev/null && { echo "FEHLER Fenster beendet sich nicht"; kill -9 $B; }; pkill -9 -f Chromium.app; pkill -9 -f JDownloader.jar; sleep 1; mv alt/pruefung.js "$R/app/"; mv "$R/fenster" alt/fenster-weg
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
