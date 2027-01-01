#!/bin/bash
# Ganze App auf dem Bau-Mac: laden, pausieren, fortsetzen, beenden, neu starten
set -u
cd "$(dirname "$0")/.."
mkdir -p out; rm -rf selftest.app; cp -R demule.app selftest.app
swiftc -D SELFTEST -target arm64-apple-macosx13.0 main.swift ClickLoad.swift -o selftest.app/Contents/MacOS/demule || exit 1
codesign -f -s - selftest.app
python3 test/server.py > out/server.log 2>&1 & SRV=$!
sleep 1
B=http://127.0.0.1:8123; APP=selftest.app/Contents/MacOS/demule; L="$HOME/Library/Application Support/demule/liste.json"
DEMULE_TEST="\$('links').value='$B/Mein.Film.part1.rar $B/Mein.Film.part2.rar $B/seite/xyz123';beginJobs();send('key',{key:'testkey'});setTimeout(()=>halt([jobs.get('1')],'pause'),3000);setTimeout(()=>go([jobs.get('1')]),5000);setTimeout(()=>send('close'),7500)" $APP > out/app1.log 2>&1 &
P=$!; sleep 6
curl -s http://127.0.0.1:9666/jdcheck.js > out/cnl.txt
screencapture -x out/bild1.png
for i in $(seq 20); do kill -0 $P 2>/dev/null || break; sleep 1; done
kill -0 $P 2>/dev/null && { echo "FEHLER: App beendet sich nicht"; kill $P; }
ls -la "$HOME/Library/Application Support/demule"; cp "$L" out/liste1.json
security find-generic-password -s local.demule.classic >/dev/null 2>&1 && echo "OK Schluesselbund" || echo "FEHLER Schluesselbund"
DEMULE_TEST="1" $APP > out/app2.log 2>&1 & P=$!
sleep 16; screencapture -x out/bild2.png; cp "$L" out/liste2.json; kill $P; kill $SRV
W=$(python3 test/server.py x); BAD=0
for n in 1 2; do
  S=$(shasum -a 256 "$HOME/Downloads/demule/Mein.Film.part$n.rar" | cut -d' ' -f1)
  [ "$S" = "$W" ] && echo "OK part$n vollstaendig" || { echo "FEHLER part$n"; BAD=1; }
done
cat out/server.log; cat out/cnl.txt; cat out/app1.log out/app2.log | head -20
python3 - <<'P'
import json
for f in ('out/liste1.json','out/liste2.json'):
    print(f);[print('  ',q['name'],q['state'],q['size'],q['msg']) for q in json.load(open(f))['queue'] and json.loads(json.dumps(json.load(open(f))['queue']))]
P
DLC=$(curl -s -m 25 --data-urlencode content@test/test.dlc http://dcrypt.it/decrypt/paste); echo "DLC-Dienst: ${DLC:0:400}"
exit $BAD
