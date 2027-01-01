import Cocoa
import WebKit
import UniformTypeIdentifiers

// Anmeldung bei YouTube in einem eigenen kleinen Fenster. Die Sitzung bleibt auf diesem Mac,
// getrennt vom Browser, und wird nur für die eigenen YouTube-Downloads benutzt.
@MainActor final class YouTube:NSObject,WKNavigationDelegate,WKUIDelegate,NSWindowDelegate {
 let tell:(String,Any)->Void
 let base:URL
 var runs=[String:Process](),fetching:Task<Bool,Never>?
 var window:NSWindow?,view:WKWebView?,quiet:WKWebView?,done=false
 init(base:URL,tell:@escaping(String,Any)->Void){self.base=base;self.tell=tell}
 lazy var store:WKWebsiteDataStore={
 if #available(macOS 14.0,*){return WKWebsiteDataStore(forIdentifier:UUID(uuidString:"6E1F2D0A-9C55-4B0E-8D7B-DE3A1E0B2027")!)}
 return .default()
 }()
 private func make(_ frame:NSRect)->WKWebView{
 let c=WKWebViewConfiguration();c.websiteDataStore=store;c.applicationNameForUserAgent="Version/26.0 Safari/605.1.15"
 let v=WKWebView(frame:frame,configuration:c);v.navigationDelegate=self;v.uiDelegate=self;return v
 }
 func signIn(){
 if let window{window.makeKeyAndOrderFront(nil);return}
 done=false
 let r=NSRect(x:0,y:0,width:500,height:680),v=make(r)
 let w=NSWindow(contentRect:r,styleMask:[.titled,.closable,.resizable],backing:.buffered,defer:false)
 w.title="Bei YouTube anmelden";w.isReleasedWhenClosed=false;w.contentView=v;w.delegate=self;w.center();w.makeKeyAndOrderFront(nil)
 window=w;view=v
 v.load(URLRequest(url:URL(string:"https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F")!))
 }
 func windowWillClose(_ n:Notification){
 view?.stopLoading();view=nil;window=nil
 if !done{tell("youtubeState","abgebrochen")}
 }
 // Einmal am Tag still auffrischen, damit die Anmeldung gültig bleibt
 func refresh(){
 guard quiet==nil,view==nil else{return}
 let v=make(NSRect(x:0,y:0,width:800,height:600));quiet=v;v.load(URLRequest(url:URL(string:"https://www.youtube.com/")!))
 }
 func signOut(){
 store.removeData(ofTypes:WKWebsiteDataStore.allWebsiteDataTypes(),modifiedSince:.distantPast){}
 }
 func webView(_ w:WKWebView,didFinish n:WKNavigation!){
 guard w.url?.host?.hasSuffix("youtube.com")==true,w.url?.host != "accounts.youtube.com" else{return}
 Task{
 if w===quiet{try? await Task.sleep(nanoseconds:5_000_000_000)}
 await hand(over:w)
 }
 }
 func webView(_ w:WKWebView,didFail n:WKNavigation!,withError e:Error){if w===quiet{quiet=nil}}
 func webView(_ w:WKWebView,didFailProvisionalNavigation n:WKNavigation!,withError e:Error){if w===quiet{quiet=nil}}
 func webView(_ w:WKWebView,createWebViewWith c:WKWebViewConfiguration,for a:WKNavigationAction,windowFeatures:WKWindowFeatures)->WKWebView?{
 if let u=a.request.url{w.load(URLRequest(url:u))};return nil
 }
 private func hand(over w:WKWebView) async{
 let all=await store.httpCookieStore.allCookies().filter{$0.domain.hasSuffix("youtube.com") || $0.domain.hasSuffix("google.com")}
 let silent=w===quiet;if silent{quiet=nil}
 guard all.contains(where:{$0.name=="LOGIN_INFO"}),all.contains(where:{$0.name=="SAPISID"}) else{if silent{tell("youtubeState","abgelaufen")};return}
 tell("youtubeState",silent ? "frisch":"angemeldet")
 if !silent{done=true;window?.close()}
 }

 var freshening=false
 // ---- Laden mit yt-dlp, unabhängig vom Motor
 var tools:URL{base.appendingPathComponent("youtube")}
 var ytdlp:URL{tools.appendingPathComponent("yt-dlp/yt-dlp_macos")}
 var deno:URL{tools.appendingPathComponent("deno/deno")}
 private func unzip(_ url:String,into name:String) async throws{
 let (file,res)=try await URLSession.shared.download(from:URL(string:url)!)
 defer{try? fm.removeItem(at:file)}
 guard (res as? HTTPURLResponse)?.statusCode==200 else{throw CocoaError(.fileReadUnknown)}
 let new=tools.appendingPathComponent(name+"-neu"),old=tools.appendingPathComponent(name)
 try? fm.removeItem(at:new);try fm.createDirectory(at:new,withIntermediateDirectories:true)
 let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/bin/ditto");p.arguments=["-xk",file.path,new.path]
 let code:Int32=try await withCheckedThrowingContinuation{c in p.terminationHandler={c.resume(returning:$0.terminationStatus)};do{try p.run()}catch{p.terminationHandler=nil;c.resume(throwing:error)}}
 guard code==0 else{throw CocoaError(.fileReadCorruptFile)}
 try? fm.removeItem(at:old);try fm.moveItem(at:new,to:old)
 }
 private func latest() async->String?{
 struct R:Decodable{let tag_name:String}
 guard let (d,_)=try? await URLSession.shared.data(from:URL(string:"https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest")!) else{return nil}
 return (try? JSONDecoder().decode(R.self,from:d))?.tag_name
 }
 // Werkzeuge beim ersten Mal holen, yt-dlp danach täglich leise auffrischen
 func ready() async->Bool{
 if let fetching{return await fetching.value}
 let t=Task{ @MainActor ()->Bool in
 let have=fm.isExecutableFile(atPath:ytdlp.path) && fm.isExecutableFile(atPath:deno.path)
 let key="ytdlpStand",parts=(UserDefaults.standard.string(forKey:key) ?? "").split(separator:"|").map(String.init)
 // Ist alles da, geht es sofort los. Aufgefrischt wird getrennt davon, nie vor einem Download
 if have{if parts.count != 2 || Date().timeIntervalSince1970-(Double(parts[1]) ?? 0)>86400{freshen(parts.first ?? "")};return true}
 // Liegt fest in der App und wird nur einmal an seinen Platz kopiert, damit es sich auffrischen lässt
 if let own=Bundle.main.resourceURL{
 try? fm.createDirectory(at:tools,withIntermediateDirectories:true)
 for (from,to) in [(own.appendingPathComponent("yt-dlp"),ytdlp.deletingLastPathComponent()),(own.appendingPathComponent("tools-"+chip+"/deno"),deno.deletingLastPathComponent())]{
 if fm.fileExists(atPath:from.path),!fm.isExecutableFile(atPath:(to==ytdlp.deletingLastPathComponent() ? ytdlp:deno).path){try? fm.removeItem(at:to);_=await call("/usr/bin/ditto",[from.path,to.path])}
 }
 if fm.isExecutableFile(atPath:ytdlp.path) && fm.isExecutableFile(atPath:deno.path){return true}
 }
 if !have{tell("youtubeNote","Der Esel holt einmalig das YouTube-Werkzeug …")}
 do{
 if !fm.isExecutableFile(atPath:deno.path){try await unzip("https://github.com/denoland/deno/releases/latest/download/deno-"+(chip=="arm64" ? "aarch64":"x86_64")+"-apple-darwin.zip",into:"deno")}
 let tag=await latest()
 if !fm.isExecutableFile(atPath:ytdlp.path) || (tag != nil && tag != parts.first){
 try await unzip("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos.zip",into:"yt-dlp")
 tell("youtubeNote",have ? "YouTube-Werkzeug leise aktualisiert ("+(tag ?? "neu")+").":"YouTube-Werkzeug ist bereit.")
 }
 UserDefaults.standard.set((tag ?? parts.first ?? "")+"|"+String(Date().timeIntervalSince1970),forKey:key)
 }catch{if !have{tell("youtubeNote","YouTube-Werkzeug konnte nicht geladen werden: "+error.localizedDescription)}}
 return fm.isExecutableFile(atPath:ytdlp.path) && fm.isExecutableFile(atPath:deno.path)
 }
 fetching=t;let ok=await t.value;fetching=nil;return ok
 }
 private func freshen(_ old:String){
 if freshening{return};freshening=true
 Task{
 defer{freshening=false}
 try? await Task.sleep(nanoseconds:20_000_000_000)
 guard runs.isEmpty,let tag=await latest() else{return}
 if tag != old{
 guard let (file,res)=try? await URLSession.shared.download(from:URL(string:"https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos.zip")!) else{return}
 defer{try? fm.removeItem(at:file)}
 let new=tools.appendingPathComponent("yt-dlp-neu"),was=tools.appendingPathComponent("yt-dlp")
 guard (res as? HTTPURLResponse)?.statusCode==200 else{return}
 try? fm.removeItem(at:new);try? fm.createDirectory(at:new,withIntermediateDirectories:true)
 guard await call("/usr/bin/ditto",["-xk",file.path,new.path])==0,await call(new.appendingPathComponent("yt-dlp_macos").path,["--version"])==0,runs.isEmpty else{try? fm.removeItem(at:new);return}
 try? fm.removeItem(at:was);try? fm.moveItem(at:new,to:was)
 tell("youtubeNote","YouTube-Werkzeug leise aktualisiert ("+tag+").")
 }
 UserDefaults.standard.set(tag+"|"+String(Date().timeIntervalSince1970),forKey:"ytdlpStand")
 }
 }
 private func call(_ path:String,_ args:[String]) async->Int32{
 let p=Process();p.executableURL=URL(fileURLWithPath:path);p.arguments=args;p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice;p.standardInput=FileHandle.nullDevice
 return await withCheckedContinuation{c in p.terminationHandler={c.resume(returning:$0.terminationStatus)};do{try p.run()}catch{p.terminationHandler=nil;c.resume(returning:-1)}}
 }
 // Gleich nach dem Start holen und einmal anlaufen lassen, damit der erste Link nicht warten muss
 private func warm(){Task{if await ready(){_=await call(deno.path,["--version"]);_=await call(ytdlp.path,["--version"])}}}
 // Ausgabe zeilenweise und in großen Stücken lesen
 nonisolated private static func lines(_ h:FileHandle)->AsyncStream<String>{
 final class Rest:@unchecked Sendable{var d=Data()}
 return AsyncStream{c in
 let rest=Rest()
 h.readabilityHandler={f in
 let x=f.availableData
 if x.isEmpty{f.readabilityHandler=nil;if !rest.d.isEmpty{c.yield(String(decoding:rest.d,as:UTF8.self))};c.finish();return}
 rest.d.append(x)
 while let n=rest.d.firstIndex(of:10){c.yield(String(decoding:rest.d[rest.d.startIndex..<n],as:UTF8.self));rest.d=Data(rest.d[rest.d.index(after:n)...])}
 }
 }
 }
 // Die Anmeldung frisch aus dem Anmeldefenster übernehmen, nur für diesen einen Lauf
 private func session() async->URL?{
 let all=await store.httpCookieStore.allCookies().filter{$0.domain.hasSuffix("youtube.com") || $0.domain.hasSuffix("google.com")}
 guard all.contains(where:{$0.name=="LOGIN_INFO"}) else{return nil}
 var text="# Netscape HTTP Cookie File\n"
 for c in all{
 let dot=c.domain.hasPrefix(".")
 let expires=String(Int(c.expiresDate?.timeIntervalSince1970 ?? 0)),name:String=(c.isHTTPOnly ? "#HttpOnly_":"")+c.domain
 let parts:[String]=[name,dot ? "TRUE":"FALSE",c.path,c.isSecure ? "TRUE":"FALSE",expires,c.name,c.value]
 text+=parts.joined(separator:"\t")+"\n"
 }
 let u=fm.temporaryDirectory.appendingPathComponent("demule-"+UUID().uuidString)
 return fm.createFile(atPath:u.path,contents:Data(text.utf8),attributes:[.posixPermissions:0o600]) ? u:nil
 }
 private func run(_ id:String,_ args:[String],line:@escaping @MainActor(String)->Void,end:@escaping @MainActor(Int32,String)->Void){
 Task{
 guard await ready() else{return end(-1,"Das YouTube-Werkzeug fehlt noch. Internet prüfen und nochmal versuchen.")}
 let login=await session()
 let p=Process(),out=Pipe(),err=Pipe()
 p.executableURL=ytdlp
 p.arguments=["--ignore-config","--cache-dir",tools.appendingPathComponent("merker").path,"--socket-timeout","15","--js-runtimes","deno:"+deno.path,"--ffmpeg-location",Bundle.main.resourceURL!.appendingPathComponent("tools-"+chip).path]+(login.map{["--cookies",$0.path]} ?? [])+args
 p.standardInput=FileHandle.nullDevice;p.standardOutput=out;p.standardError=err
 p.environment=["PATH":"/usr/bin:/bin","HOME":NSHomeDirectory(),"LANG":"en_US.UTF-8","TMPDIR":NSTemporaryDirectory()]
 do{try p.run()}catch{return end(-1,error.localizedDescription)}
 runs[id]=p
 let errors=Task.detached{var t="";for await l in YouTube.lines(err.fileHandleForReading){t+=l+"\n";if t.count>20000{t=String(t.suffix(10000))}};return t}
 for await l in YouTube.lines(out.fileHandleForReading){if runs[id]===p{line(l)}}
 let text=await errors.value
 await withCheckedContinuation{(c:CheckedContinuation<Void,Never>) in DispatchQueue.global().async{p.waitUntilExit();c.resume()}}
 if let login{try? fm.removeItem(at:login)}
 guard runs[id]===p else{return}
 runs[id]=nil;end(p.terminationStatus,text)
 }
 }
 // Freie Musikdatenbanken abfragen, nur diese drei
 func lookup(_ id:String,_ url:String){
 guard let u=URL(string:url),u.scheme=="https",["api.deezer.com","itunes.apple.com","musicbrainz.org","api.themoviedb.org","www.youtube.com"].contains(u.host ?? "") else{return tell("fetched",[id,""])}
 var r=URLRequest(url:u);r.timeoutInterval=18;r.setValue("demule/0.6 ( https://github.com/erkoooo )",forHTTPHeaderField:"User-Agent")
 Task{let d=(try? await URLSession.shared.data(for:r))?.0;tell("fetched",[id,d.map{String(decoding:$0,as:UTF8.self)} ?? ""])}
 }
 // Vorhandene Tags und Cover einer Musikdatei lesen
 private func output(_ tool:String,_ args:[String]) async->Data{
 await withCheckedContinuation{c in DispatchQueue.global().async{
 let p=Process(),o=Pipe();p.executableURL=Bundle.main.resourceURL!.appendingPathComponent("tools-"+chip+"/"+tool);p.arguments=args;p.standardInput=FileHandle.nullDevice;p.standardOutput=o;p.standardError=FileHandle.nullDevice
 do{try p.run()}catch{c.resume(returning:Data());return}
 let d=o.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit();c.resume(returning:d)
 }}
 }
 func picture(_ data:Data)->String{
 guard let i=NSImage(data:data),i.size.width>0 else{return ""}
 let r=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:300,pixelsHigh:300,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
 NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:r)
 let k=max(300/i.size.width,300/i.size.height),w=i.size.width*k,h=i.size.height*k;i.draw(in:NSRect(x:(300-w)/2,y:(300-h)/2,width:w,height:h));NSGraphicsContext.restoreGraphicsState()
 return r.representation(using:.jpeg,properties:[.compressionFactor:0.85]).map{"data:image/jpeg;base64,"+$0.base64EncodedString()} ?? ""
 }
 func read(_ path:String,plain:Bool){
 guard path.hasPrefix("/"),fm.fileExists(atPath:path) else{tell("log","Nicht mehr an diesem Ort: "+(path as NSString).lastPathComponent);return tell("tagRead",[path,"{}",""])}
 Task{
 let info=await output("ffprobe",["-v","error","-show_format","-show_streams","-of","json",path])
 let cover=plain ? Data():await output("ffmpeg",["-v","error","-i",path,"-an","-frames:v","1","-c:v","mjpeg","-f","image2pipe","-"])
 tell("tagRead",[path,String(decoding:info,as:UTF8.self),cover.isEmpty ? "":picture(cover)])
 }
 }
 func chooseCover(){
 let p=NSOpenPanel();p.allowedContentTypes=[.image]
 if p.runModal() == .OK,let u=p.url,let d=try? Data(contentsOf:u){tell("coverPicked",[u.path,picture(d)])}
 }
 func tag(_ d:[String:String]){
 let id=d["id"] ?? "",old=URL(fileURLWithPath:d["path"] ?? "/"),ext=old.pathExtension.lowercased()
 Task{
 let dir=fm.temporaryDirectory.appendingPathComponent("demule-"+UUID().uuidString);try? fm.createDirectory(at:dir,withIntermediateDirectories:true)
 defer{try? fm.removeItem(at:dir)}
 var cover:URL?
 let want=d["cover"] ?? "";var raw:Data?
 if want.hasPrefix("file:/"){raw=try? Data(contentsOf:URL(fileURLWithPath:String(want.dropFirst(5))))}
 else if let u=URL(string:want),u.scheme=="https",let (data,res)=try? await URLSession.shared.data(from:u),(res as? HTTPURLResponse)?.statusCode==200{raw=data}
 if ext != "opus",ext != "ogg",let data=raw,let rep=NSBitmapImageRep(data:data),let jpg=rep.representation(using:.jpeg,properties:[.compressionFactor:0.9]){
 let f=dir.appendingPathComponent("cover.jpg");if (try? jpg.write(to:f)) != nil{cover=f}
 }
 let out=dir.appendingPathComponent("neu."+ext)
 var a=["-v","error","-y","-i",old.path]
 if let cover{a+=["-i",cover.path,"-map","0:a","-map","1:v","-c","copy","-disposition:v","attached_pic","-metadata:s:v","title=Album cover","-metadata:s:v","comment=Cover (front)"]}else{a+=["-map",d["keep"]=="1" ? "0":"0:a","-c","copy"]}
 if ext=="mp3"{a+=["-id3v2_version","3"]}
 // Über eine Datei statt als Argument: macOS zerlegt Umlaute in Programmargumenten
 var meta=";FFMETADATA1\n"
 for k in ["title","artist","album","album_artist","date","genre","track"]{if let v=d[k],!v.isEmpty{
 meta+=k+"="+v.precomposedStringWithCanonicalMapping.replacingOccurrences(of:"([=;#\\\\])",with:"\\\\$1",options:.regularExpression).replacingOccurrences(of:"\n",with:" ")+"\n"
 }}
 let sheet=dir.appendingPathComponent("tags.txt");try? Data(meta.utf8).write(to:sheet)
 let at=cover==nil ? 1:2;if let n=a.firstIndex(of:"-map"){a.insert(contentsOf:["-f","ffmetadata","-i",sheet.path],at:n)}
 a+=["-map_metadata",String(at)];if ext=="opus" || ext=="ogg"{a+=["-map_metadata:s:a:0",String(at)+":g"]}
 let p=Process(),err=Pipe();p.executableURL=Bundle.main.resourceURL!.appendingPathComponent("tools-"+chip+"/ffmpeg");p.arguments=a+[out.path];p.standardInput=FileHandle.nullDevice;p.standardError=err;p.standardOutput=FileHandle.nullDevice
 do{
 try p.run();var text="";for try await l in err.fileHandleForReading.bytes.lines{text+=l+" "}
 await withCheckedContinuation{(c:CheckedContinuation<Void,Never>) in DispatchQueue.global().async{p.waitUntilExit();c.resume()}}
 guard p.terminationStatus==0,fm.fileExists(atPath:out.path) else{return tell("tagDone",[id,old.path,0,String(text.prefix(200))] as [Any])}
 let name=(d["name"] ?? "").isEmpty ? old.deletingPathExtension().lastPathComponent:d["name"]!,home=old.deletingLastPathComponent()
 var new=home.appendingPathComponent(name+"."+ext),n=2
 while new.path != old.path && fm.fileExists(atPath:new.path) && new.path.lowercased() != old.path.lowercased(){new=home.appendingPathComponent(name+" ("+String(n)+")."+ext);n+=1}
 _=try fm.replaceItemAt(old,withItemAt:out)
 if new.path != old.path{try fm.moveItem(at:old,to:new)}
 let size=((try? fm.attributesOfItem(atPath:new.path)[.size]) as? NSNumber)?.int64Value ?? 0
 tell("tagDone",[id,new.path,size,""] as [Any])
 }catch{tell("tagDone",[id,old.path,0,error.localizedDescription] as [Any])}
 }
 }
 func stop(_ id:String){if let p=runs.removeValue(forKey:id),p.isRunning{p.terminate()}}
 func stopAll(){for id in Array(runs.keys){stop(id)}}
 private func reason(_ t:String)->String{
 let l=t.split(separator:"\n").map(String.init)
 func sauber(_ x:String)->String{x.replacingOccurrences(of:"^(ERROR|WARNING):\\s*(\\[[^\\]]+\\]\\s*)?([\\w-]{11}:\\s*)?",with:"",options:.regularExpression)}
 let fehler=sauber(l.last{$0.hasPrefix("ERROR")} ?? l.last ?? "Unbekannter Fehler")
 // Die Warnung davor nennt oft den wahren Grund
 guard let w=l.first(where:{$0.hasPrefix("WARNING") && $0.range(of:"HTTP Error|Unable to download|not a bot|try again",options:[.regularExpression,.caseInsensitive]) != nil}) else{return fehler}
 return fehler+" [Grund: "+String(sauber(w).filter{$0 != "[" && $0 != "]"}.prefix(200))+"]"
 }
 func command(_ d:[String:String]){
 let id=d["id"] ?? "",url=d["url"] ?? ""
 switch d["cmd"] ?? ""{
 case "in":signIn()
 case "out":signOut()
 case "fresh":refresh()
 case "stop":stop(id)
 case "warm":warm()
 case "probe":
 guard URL(string:url)?.scheme?.hasPrefix("http")==true else{return}
 var json=""
 run(id,["-J","--flat-playlist","--no-warnings","--",url],line:{json+=$0},end:{ [self] code,err in
 tell("ytInfo",[id,code==0 ? json:"",code==0 ? "":reason(err)])
 })
 case "load":
 guard URL(string:url)?.scheme?.hasPrefix("http")==true,let dir=d["dir"],dir.hasPrefix("/") else{return}
 try? fm.createDirectory(atPath:dir,withIntermediateDirectories:true)
 var file="",info="",last=Date.distantPast
 let args=(d["args"] ?? "").components(separatedBy:"\n").filter{!$0.isEmpty}
 run(id,args+["--newline","--progress","--no-playlist","-N",args.contains("--limit-rate") ? "1":"4","--no-mtime","--progress-template","download:DM|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s","--progress-template","postprocess:DP|%(info.postprocessor)s","--print","after_move:DF|%(filepath)s","--print","after_move:DI|%(.{title,track,artist,artists,album,release_year,channel,uploader,duration,thumbnail})j","-o",dir.replacingOccurrences(of:"%",with:"%%")+"/"+(d["nr"] ?? "")+"%(title).180B.%(ext)s","--",url],line:{ [self] l in
 if l.hasPrefix("DF|"){file=String(l.dropFirst(3))}
 else if l.hasPrefix("DI|"){info=String(l.dropFirst(3))}
 else if l.hasPrefix("DM|"){if Date().timeIntervalSince(last)>0.4{last=Date();tell("ytProgress",[id,l])}}
 else if l.hasPrefix("DP|"){tell("ytProgress",[id,l])}
 },end:{ [self] code,err in
 let size=((try? fm.attributesOfItem(atPath:file)[.size]) as? NSNumber)?.int64Value ?? 0
 tell("ytDone",[id,code==0 ? file:"",size,code==0 ? "":reason(err),info] as [Any])
 })
 default:break
 }
 }
}
