#!/bin/bash
# DMG für alte Macs ohne Mac bauen: dmg.sh <App> <Ziel.dmg>; braucht hfsprogs und mozilla/libdmg-hfsplus in $W
set -eu
W=${W:-/tmp/ldh/b}; T=$(mktemp -d); mkdir "$T/v"; cp -a "$1" "$T/v/"; ln -s /Applications "$T/v/Applications"
M=$(( $(du -sm --apparent-size "$T/v" | cut -f1)*107/100+40 )); truncate -s ${M}M "$T/i"; mkfs.hfsplus -v deMule "$T/i" >/dev/null
"$W/hfs/hfsplus" -s clone_link -m yes "$T/i" addall "$T/v" / >"$T/log" 2>&1 || { tail -5 "$T/log"; exit 1; }
fsck.hfsplus -fn "$T/i" | tail -2; "$W/dmg/dmg" -c bzip2 -l 9 dmg "$T/i" "$2" | tail -1; rm -rf "$T"
