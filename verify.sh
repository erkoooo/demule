#!/bin/sh
set -eu
{ cat ClickLoad.swift; sed '/^final class Controller/,$d' main.swift; } >verify.swift
cat >>verify.swift <<'SWIFT'
let yt=URL(string:"https://www.youtube.com/watch?v=mOaiVbDQfFA")!
assert(videoArgs(yt).last==yt.absoluteString)
assert(videoArgs(yt).contains("--no-playlist"))
let testURL="https://host.test/a?b=c&d=1"
let a=deepbridRequest(testURL,"demo")
assert(a.httpMethod=="POST" && a.value(forHTTPHeaderField:"Authorization")=="Bearer demo")
assert(String(data:a.httpBody!,encoding:.utf8)?.removingPercentEncoding=="link="+testURL)
let b=snappyRequest(testURL,[])
assert(b.url?.absoluteString.removingPercentEncoding?.contains("genLinks=")==true)
assert(link(["generated":"https://server.test/file"],excluding:testURL)?.host=="server.test")
assert(link(["data":["download_url":"https://server.test/file"]],excluding:testURL)?.host=="server.test")
assert(valid("magnet:?xt=abc")==nil && valid("https://server.test/1.torrent")==nil)
let jk="function f(){ return '31323334353637383930393837363534';}"
let crypted="f7g981V43kjNiiix+TyoVasLGYRVAHC4GDHpxoqzaSSS/8dVzeb7+DjvvVZbVLkCqfx1YLiZbSsY+Ns/4v8LiQ=="
let want=["https://host.test/a.part1.rar","https://host.test/b.part2.rar"]
assert(clickDecrypt(crypted,jk)==want)
assert(clickDecrypt(crypted,"function f(){ var a='3132333435363738';return a+'3930393837363534';}")==want)
assert(clickDecrypt("AAAA",jk)==nil)
assert(formFields("a=b%2Bc&d=e+f")==["a":"b+c","d":"e f"])
assert(dlcLinks(Data("{\"success\":{\"links\":[\"https://host.test/a\"]}}".utf8))==["https://host.test/a"])
print("Provider requests, Click'n'Load and DLC checks OK")
SWIFT
swift -module-cache-path /tmp/demule-cache verify.swift
swift -module-cache-path /tmp/demule-cache syntax.swift
codesign --verify --strict --deep demule.app
plutil -lint Info.plist
