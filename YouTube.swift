import Cocoa
import WebKit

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
 if have,parts.count==2,Date().timeIntervalSince1970-(Double(parts[1]) ?? 0)<86400 || !runs.isEmpty{return true}
 if !have{tell("youtubeNote","Der Esel holt einmalig das YouTube-Werkzeug …")}
 do{
 if !fm.isExecutableFile(atPath:deno.path){try await unzip("https://github.com/denoland/deno/releases/latest/download/deno-aarch64-apple-darwin.zip",into:"deno")}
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
 // Die Anmeldung frisch aus dem Anmeldefenster übernehmen, nur für diesen einen Lauf
 private func session() async->URL?{
 let all=await store.httpCookieStore.allCookies().filter{$0.domain.hasSuffix("youtube.com") || $0.domain.hasSuffix("google.com")}
 guard all.contains(where:{$0.name=="LOGIN_INFO"}) else{return nil}
 var text="# Netscape HTTP Cookie File\n"
 for c in all{
 let dot=c.domain.hasPrefix(".")
 text+=(c.isHTTPOnly ? "#HttpOnly_":"")+c.domain+"\t"+(dot ? "TRUE":"FALSE")+"\t"+c.path+"\t"+(c.isSecure ? "TRUE":"FALSE")+"\t"+String(Int(c.expiresDate?.timeIntervalSince1970 ?? 0))+"\t"+c.name+"\t"+c.value+"\n"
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
 p.arguments=["--ignore-config","--no-cache-dir","--js-runtimes","deno:"+deno.path,"--ffmpeg-location",Bundle.main.resourceURL!.appendingPathComponent("tools").path]+(login.map{["--cookies",$0.path]} ?? [])+args
 p.standardInput=FileHandle.nullDevice;p.standardOutput=out;p.standardError=err
 p.environment=["PATH":"/usr/bin:/bin","HOME":NSHomeDirectory(),"LANG":"en_US.UTF-8","TMPDIR":NSTemporaryDirectory()]
 do{try p.run()}catch{return end(-1,error.localizedDescription)}
 runs[id]=p
 async let errors:String={var t="";do{for try await l in err.fileHandleForReading.bytes.lines{t+=l+"\n";if t.count>20000{t=String(t.suffix(10000))}}}catch{};return t}()
 do{for try await l in out.fileHandleForReading.bytes.lines{if runs[id]===p{line(l)}}}catch{}
 let text=await errors
 await withCheckedContinuation{(c:CheckedContinuation<Void,Never>) in DispatchQueue.global().async{p.waitUntilExit();c.resume()}}
 if let login{try? fm.removeItem(at:login)}
 guard runs[id]===p else{return}
 runs[id]=nil;end(p.terminationStatus,text)
 }
 }
 func stop(_ id:String){if let p=runs.removeValue(forKey:id),p.isRunning{p.terminate()}}
 func stopAll(){for id in Array(runs.keys){stop(id)}}
 private func reason(_ t:String)->String{
 let l=t.split(separator:"\n").last{$0.hasPrefix("ERROR")}.map(String.init) ?? t.split(separator:"\n").last.map(String.init) ?? "Unbekannter Fehler"
 return l.replacingOccurrences(of:"^ERROR:\\s*(\\[[^\\]]+\\]\\s*)?([\\w-]{11}:\\s*)?",with:"",options:.regularExpression)
 }
 func command(_ d:[String:String]){
 let id=d["id"] ?? "",url=d["url"] ?? ""
 switch d["cmd"] ?? ""{
 case "in":signIn()
 case "out":signOut()
 case "fresh":refresh()
 case "stop":stop(id)
 case "warm":Task{_=await ready()}
 case "probe":
 guard URL(string:url)?.scheme?.hasPrefix("http")==true else{return}
 var json=""
 run(id,["-J","--flat-playlist","--no-warnings","--",url],line:{json+=$0},end:{ [self] code,err in
 tell("ytInfo",[id,code==0 ? json:"",code==0 ? "":reason(err)])
 })
 case "load":
 guard URL(string:url)?.scheme?.hasPrefix("http")==true,let dir=d["dir"],dir.hasPrefix("/") else{return}
 try? fm.createDirectory(atPath:dir,withIntermediateDirectories:true)
 var file="",last=Date.distantPast
 let args=(d["args"] ?? "").components(separatedBy:"\n").filter{!$0.isEmpty}
 run(id,args+["--newline","--progress","--no-playlist","--no-warnings","-N","4","--no-mtime","--progress-template","download:DM|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s","--progress-template","postprocess:DP|%(info.postprocessor)s","--print","after_move:DF|%(filepath)s","-o",dir.replacingOccurrences(of:"%",with:"%%")+"/"+(d["nr"] ?? "")+"%(title).180B.%(ext)s","--",url],line:{ [self] l in
 if l.hasPrefix("DF|"){file=String(l.dropFirst(3))}
 else if l.hasPrefix("DM|"){if Date().timeIntervalSince(last)>0.4{last=Date();tell("ytProgress",[id,l])}}
 else if l.hasPrefix("DP|"){tell("ytProgress",[id,l])}
 },end:{ [self] code,err in
 let size=((try? fm.attributesOfItem(atPath:file)[.size]) as? NSNumber)?.int64Value ?? 0
 tell("ytDone",[id,code==0 ? file:"",size,code==0 ? "":reason(err)] as [Any])
 })
 default:break
 }
 }
}
