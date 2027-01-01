#!/bin/bash
# FFmpeg und QuickJS aus den Originalquellen direkt gegen das 10.9-SDK bauen
set -eu
SDK=$1; ZIEL=$2; HIER=$(cd "$(dirname "$0")" && pwd)
ZIEL=$(mkdir -p "$ZIEL"; cd "$ZIEL"; pwd); mkdir -p bau; cd bau
F="-Dstatic_assert=_Static_assert -arch x86_64 -mmacosx-version-min=10.9 -isysroot $SDK"
command -v nasm >/dev/null || brew install -q nasm
P=$PWD/fertig
[ -d lame-3.100 ] || curl -fsSL --retry 3 https://downloads.sourceforge.net/project/lame/lame/3.100/lame-3.100.tar.gz | tar xz
(cd lame-3.100; ./configure --quiet --host=x86_64-apple-darwin13 --prefix="$P" --disable-shared --disable-frontend --disable-decoder CC=clang CFLAGS="-O2 $F -Wno-implicit-function-declaration" LDFLAGS="$F"; make -s -j4; make -s install) >lame.log 2>&1 || { tail -30 lame.log; exit 1; }
[ -d ffmpeg-7.1.1 ] || curl -fsSL --retry 3 https://ffmpeg.org/releases/ffmpeg-7.1.1.tar.xz | tar xJ
(cd ffmpeg-7.1.1; ./configure --cc=clang --arch=x86_64 --enable-cross-compile --target-os=darwin --extra-cflags="$F -I$P/include" --extra-ldflags="$F -L$P/lib" --disable-autodetect --enable-zlib --enable-libmp3lame --disable-doc --disable-debug --disable-ffplay --disable-network --disable-avdevice --enable-avfilter --disable-shared --enable-static; make -s -j4) >ffmpeg.log 2>&1 || { tail -40 ffmpeg.log; tail -30 ffmpeg-7.1.1/ffbuild/config.log; exit 1; }
cp ffmpeg-7.1.1/ffmpeg ffmpeg-7.1.1/ffprobe "$ZIEL/"
[ -d quickjs-0.19.0 ] || curl -fsSL --retry 3 https://github.com/quickjs-ng/quickjs/archive/refs/tags/v0.19.0.tar.gz | tar xz
(cd quickjs-0.19.0; clang $F -O2 -D_GNU_SOURCE -DQUICKJS_NG_BUILD -include "$HIER/alt.h" -I. -o "$ZIEL/qjs" quickjs.c libregexp.c libunicode.c dtoa.c quickjs-libc.c qjs.c gen/repl.c gen/standalone.c -lm -lpthread) >qjs.log 2>&1 || { grep -E 'error|Undefined|"_' qjs.log | head -20; ls quickjs-0.19.0; exit 1; }
strip "$ZIEL/ffmpeg" "$ZIEL/ffprobe" "$ZIEL/qjs"; codesign --remove-signature "$ZIEL"/* 2>/dev/null || true
ls -la "$ZIEL"
