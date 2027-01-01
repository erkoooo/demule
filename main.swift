import Cocoa
import WebKit
import UniformTypeIdentifiers
typealias Map = [String:Any]
func valid(_ s:String)->URL? {
 guard let u=URL(string:s), ["https","http"].contains(u.scheme?.lowercased() ?? ""), u.host != nil, u.user == nil, u.pathExtension.lowercased() != "torrent" else{return nil}
 return u
}
func link(_ obj:Any, excluding:String)->URL? {
 if let m=obj as? Map {
  for k in ["generated","download_url","downloadLink","download_link","direct_link","download","url","link","links","data","result","response","files","file"] {
   if let v=m[k], let u=link(v,excluding:excluding){return u}
  }
 } else if let a=obj as? [Any] {for v in a {if let u=link(v,excluding:excluding){return u}}}
 else if let s=obj as? String,s != excluding {return valid(s)}
 return nil
}
func form(_ s:String)->String {s.addingPercentEncoding(withAllowedCharacters:.alphanumerics) ?? ""}
func tool(_ name:String)->String? {["/opt/homebrew/bin/","/usr/local/bin/","/usr/bin/"].map{$0+name}.first{FileManager.default.isExecutableFile(atPath:$0)}}
let fm=FileManager.default
func videoArgs(_ u:URL)->[String]{
 var args=["--ignore-config","--no-playlist","--no-overwrites","--newline","--no-color","--progress","--progress-delta","0.5","--progress-template","download:DEMULE %(progress.downloaded_bytes)s %(progress._percent_str)s","--no-simulate","--print","after_move:DEMULEFILE %(filepath)s","-o","%(title).160B [%(id)s].%(ext)s"]
 if let deno=tool("deno"){args+=["--js-runtimes","deno:"+deno]}
 return args+["--",u.absoluteString]
}
func deepbridRequest(_ link:String,_ key:String)->URLRequest{
 var r=URLRequest(url:URL(string:"https://www.deepbrid.com/api/v1/generate/link")!)
 r.httpMethod="POST";r.setValue("Bearer "+key,forHTTPHeaderField:"Authorization")
 r.setValue("application/x-www-form-urlencoded",forHTTPHeaderField:"Content-Type")
 r.httpBody=Data(("link="+form(link)).utf8);return r
}
func snappyRequest(_ link:String,_ cookies:[HTTPCookie])->URLRequest{
 let json=try! JSONSerialization.data(withJSONObject:["link":link,"type":""])
 var r=URLRequest(url:URL(string:"https://linksnappy.com/api/linkgen?genLinks="+form(String(decoding:json,as:UTF8.self)))!)
 r.allHTTPHeaderFields=HTTPCookie.requestHeaderFields(with:cookies);return r
}
enum FrameStyle:String, CaseIterable {case xp, vista, platinum, aqua}
final class Controller:NSObject,WKScriptMessageHandler,URLSessionDownloadDelegate,NSApplicationDelegate,WKNavigationDelegate,@unchecked Sendable {
 var click:ClickServer?
 var direct=[String:(URL,String)]()
 var win:NSWindow!,view:WKWebView!,login:NSWindow?
 var jobs=[Int:String](), processes=[String:Process]()
 var folder=fm.urls(for:.downloadsDirectory,in:.userDomainMask)[0].appendingPathComponent("demule")
 lazy var session:URLSession = {
 let cfg=URLSessionConfiguration.ephemeral
 cfg.httpCookieStorage=nil
 cfg.httpShouldSetCookies=false
 cfg.httpMaximumConnectionsPerHost=4
 return URLSession(configuration:cfg,delegate:self,delegateQueue:.main)
 }()
 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
 func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{
 if jobs.isEmpty && processes.isEmpty {return .terminateNow}
 let alert=NSAlert();alert.messageText="Laufende Aufgaben abbrechen und demule beenden?"
 alert.addButton(withTitle:"Weiterlaufen lassen");alert.addButton(withTitle:"Beenden")
 return alert.runModal() == .alertFirstButtonReturn ? .terminateCancel:.terminateNow
 }
 func applicationWillTerminate(_ notification:Notification){for p in processes.values where p.isRunning {p.terminate()};session.invalidateAndCancel()}
 func applicationDidFinishLaunching(_ n:Notification){
 let menu=NSMenu()
 for (title,commands) in [("demule",[("Beenden","terminate:","q")]),("Bearbeiten",[("Rückgängig","undo:","z"),("Ausschneiden","cut:","x"),("Kopieren","copy:","c"),("Einfügen","paste:","v"),("Alles auswählen","selectAll:","a")])] {
 let sub=NSMenu(title:title);menu.addItem(withTitle:title,action:nil,keyEquivalent:"").submenu=sub
 for (label,action,key) in commands{sub.addItem(withTitle:label,action:Selector(action),keyEquivalent:key)}
 }
 NSApp.mainMenu=menu
 let cfg=WKWebViewConfiguration();cfg.userContentController.add(self,name:"app")
 view=WKWebView(frame:.zero,configuration:cfg);view.navigationDelegate=self
 win=MainWindow(contentRect:NSRect(x:0,y:0,width:1024,height:738),styleMask:[.borderless,.resizable,.miniaturizable,.closable],backing:.buffered,defer:false)
 win.minSize=NSSize(width:856,height:440);win.title="demule";win.contentView=view;win.center();win.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
 let style=FrameStyle(rawValue:UserDefaults.standard.string(forKey:"frameStyle") ?? "") ?? .xp
 let html=try! String(contentsOf:Bundle.main.url(forResource:"index",withExtension:"html")!,encoding:.utf8)
 view.loadHTMLString(html.replacingOccurrences(of:"<body class=\"frame\" data-style=\"xp\">",with:"<body class=\"frame\" data-style=\""+style.rawValue+"\">"),baseURL:nil)
 }
 func webView(_ webView:WKWebView,decidePolicyFor a:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){decisionHandler(a.request.url?.scheme=="about" ? .allow : .cancel)}
 func update(_ id:String,_ msg:String,_ pct:Double = -1,_ name:String="",_ size:Int64=0){
 let data=try! JSONSerialization.data(withJSONObject:[id,msg,pct,name,size] as [Any])
 view.evaluateJavaScript("receive.apply(null,"+String(decoding:data,as:UTF8.self)+")")
 }
 func userContentController(_ c:WKUserContentController,didReceive m:WKScriptMessage){
 guard let d=m.body as? [String:String],let action=d["action"] else{return}
 let id=d["id"] ?? "",s=d["url"] ?? ""
 switch action {
 case "frame":if let style=FrameStyle(rawValue:d["style"] ?? ""){UserDefaults.standard.set(style.rawValue,forKey:"frameStyle")}
 case "versions":
 versions()
 startClick()
 case "setup":setup()
 case "files":
 do{
 try fm.createDirectory(at:folder,withIntermediateDirectories:true)
 js("fileList",try fm.contentsOfDirectory(atPath:folder.path).filter{!$0.hasPrefix(".")}.sorted())
 }catch{js("fileList",[error.localizedDescription])}
 case "reveal":
 if let name=d["name"],!name.contains("/"),!name.hasPrefix("."){NSWorkspace.shared.activateFileViewerSelecting([folder.appendingPathComponent(name)])}
 case "drag":if let e=NSApp.currentEvent,e.type == .leftMouseDown {win.performDrag(with:e)}
 case "close":NSApp.terminate(nil)
 case "pause","resume","stop":
 session.getAllTasks { list in DispatchQueue.main.async {
 guard let t=list.first(where:{self.jobs[$0.taskIdentifier]==id}) else{return}
 if action=="stop" {self.jobs[t.taskIdentifier]=nil;self.direct[id]=nil;t.cancel();self.update(id,"Abgebrochen")}
 else if action=="pause" && t.state == .running {t.suspend();self.view.evaluateJavaScript("setPaused("+String(Int(id) ?? 0)+",true)")}
 else if action=="resume" && t.state == .suspended {t.resume();self.view.evaluateJavaScript("setPaused("+String(Int(id) ?? 0)+",false)")}
 }}
 if action=="stop",let p=processes[id],p.isRunning{p.terminate()}
 case "min":win.miniaturize(nil)
 case "zoom":win.zoom(nil)
 case "folder":do{try fm.createDirectory(at:folder,withIntermediateDirectories:true);NSWorkspace.shared.open(folder)}catch{update("",error.localizedDescription)}
 case "account":
 let browser=WKWebView();let w=NSWindow(contentRect:NSRect(x:0,y:0,width:920,height:660),styleMask:[.titled,.closable,.resizable],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.contentView=browser;w.title="LinkSnappy – linksnappy.com";login=w;w.center();w.makeKeyAndOrderFront(nil);browser.load(URLRequest(url:URL(string:"https://linksnappy.com/myaccount/status")!))
 case "archive":
 let panel=NSOpenPanel();panel.allowedContentTypes=["zip","rar","7z"].compactMap{UTType(filenameExtension:$0)}
 if panel.runModal() == .OK,let u=panel.url{extract(u,id)}
 case "dlc":
 let panel=NSOpenPanel();panel.allowedContentTypes=["dlc"].compactMap{UTType(filenameExtension:$0)}
 if panel.runModal() == .OK,let u=panel.url{
 guard let text=try? String(contentsOf:u,encoding:.utf8) else{return update("","DLC-Datei ist nicht lesbar.")}
 dlc(text)
 }
 case "dlctext":dlc(d["text"] ?? "")
 case "start":
 guard let u=valid(s) else{return update(id,"Ungültige URL")}
 let key=d["key"] ?? ""
 switch d["mode"] ?? "" {
 case "Video":video(u,id)
 case "Multihoster":hoster(u,key,id,page:false)
 default:direct[id]=(u,key);download(u,id)
 }
 default:break
 }
 }
 func startClick(){
 guard click==nil else{return}
 let server=ClickServer{ [self] r in DispatchQueue.main.async{self.received(r)} }
 if server.start(){click=server;update("","Click’n’Load bereit.")}
 else{update("","Click’n’Load ist blockiert. JDownloader beenden, dann Tools → Status prüfen.")}
 }
 func received(_ r:ClickResult){
 switch r{
 case .links(let list):showLinks(list)
 case .dlc(let text):dlc(text)
 case .failed(let msg):update("",msg)
 }
 }
 func showLinks(_ list:[String]){
 js("importLinks",list)
 if win.isMiniaturized{win.deminiaturize(nil)}
 win.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
 }
 func dlc(_ text:String){
 guard text.count>100,text.count<4_000_000 else{return update("","Das ist keine gültige DLC-Datei.")}
 update("","DLC wird entschlüsselt …")
 Task { @MainActor in
 do{
 let (data,res)=try await session.data(for:dlcRequest(text))
 let status=(res as? HTTPURLResponse)?.statusCode ?? 0
 guard (200...299).contains(status) else{return update("","DLC-Dienst dcrypt.it antwortet nicht richtig (HTTP "+String(status)+").")}
 let list=dlcLinks(data)
 guard !list.isEmpty else{return update("","DLC konnte nicht entschlüsselt werden. Datei defekt oder abgelaufen.")}
 showLinks(list)
 }catch{update("","DLC-Dienst dcrypt.it nicht erreichbar: "+error.localizedDescription)}
 }
 }
 func download(_ url:URL,_ id:String){
 let t=session.downloadTask(with:url);jobs[t.taskIdentifier]=id;t.resume();update(id,"Lädt …",0)
 }
 func service(_ id:String,_ name:String){js("setService",[id,name])}
 // Hoster-Link: erst Deepbrid, dann LinkSnappy, je nachdem welches Konto da ist.
 // page: Art des Links unbekannt, darum am Ende noch als Videoseite versuchen.
 func hoster(_ u:URL,_ key:String,_ id:String,page:Bool){
 update(id,"Link wird angefordert",0)
 Task { @MainActor in
 let jar=await WKWebsiteDataStore.default().httpCookieStore.allCookies()
 let cookies=jar.filter{[".linksnappy.com","linksnappy.com"].contains($0.domain)}
 let text=u.absoluteString
 var errors=[String]()
 if !key.isEmpty,!key.contains(where:{$0.isNewline}) {
 service(id,"Deepbrid");update(id,"Deepbrid – Link wird angefordert",0)
 guard let e=await generate(text,deepbridRequest(text,key),"Deepbrid",id) else{return}
 errors.append(e)
 }
 if !cookies.isEmpty {
 service(id,"LinkSnappy");update(id,"LinkSnappy – Link wird angefordert",0)
 guard let e=await generate(text,snappyRequest(text,cookies),"LinkSnappy",id) else{return}
 errors.append(e)
 }
 if page,tool("yt-dlp") != nil {service(id,"Video");video(u,id);return}
 update(id,errors.isEmpty ? "Kein Konto. Unter Servers Deepbrid-Key eintragen oder bei LinkSnappy anmelden.":errors.joined(separator:"  |  "))
 }
 }
 // nil = Download läuft, sonst Fehlertext
 func generate(_ s:String,_ r:URLRequest,_ mode:String,_ id:String) async->String?{
 do{
 let (data,res)=try await session.data(for:r)
 let status=(res as? HTTPURLResponse)?.statusCode ?? 0
 guard (200...299).contains(status) else{return mode+" – HTTP "+String(status)+" – Konto und Kontingent prüfen"}
 guard let obj=(try? JSONSerialization.jsonObject(with:data)) as? Map else{return mode+" – keine API-Antwort. Bitte neu anmelden."}
 let item=(obj["links"] as? [Map])?.first ?? obj
 guard let target=link(item,excluding:s) else{
 let reason=(item["error"] as? String) ?? (item["message"] as? String) ?? "Kein Downloadlink. Konto und Hoster prüfen."
 return mode+" – "+String(reason.prefix(180))}
 if mode=="LinkSnappy",item["cacheDL"] != nil,let hash=item["hash"] as? String {
 var cache=URLRequest(url:URL(string:"https://linksnappy.com/api/CACHEDLSTATUS?id="+form(hash))!)
 cache.allHTTPHeaderFields=r.allHTTPHeaderFields
 var ready=false
 for _ in 0..<120 {
 let (body,_)=try await session.data(for:cache)
 guard let root=try JSONSerialization.jsonObject(with:body) as? Map,let state=root["return"] as? Map,let progress=Int(String(describing:state["percent"] ?? "")) else{return "LinkSnappy – Serverstatus nicht verfügbar"}
 if progress>=100{ready=true;break}
 update(id,"LinkSnappy bereitet vor",Double(progress))
 try await Task.sleep(nanoseconds:5_000_000_000)
 }
 if !ready{return "LinkSnappy – Wartezeit überschritten"}
 }
 download(target,id)
 return nil
 }catch{return mode+" – "+error.localizedDescription}
 }
 func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){
 completionHandler(jobs[task.taskIdentifier] != nil && valid(request.url?.absoluteString ?? "") != nil ? request : nil)
 }
 func urlSession(_ session:URLSession,downloadTask t:URLSessionDownloadTask,didWriteData bytesWritten:Int64,totalBytesWritten n:Int64,totalBytesExpectedToWrite total:Int64){
 if t.state == .running,let id=jobs[t.taskIdentifier]{update(id,"Lädt …",total>0 ? min(99,100*Double(n)/Double(total)):0,"",n)}
 }
 func urlSession(_ session:URLSession,downloadTask t:URLSessionDownloadTask,didFinishDownloadingTo location:URL){
 guard let id=jobs.removeValue(forKey:t.taskIdentifier) else{return}
 guard let res=t.response as? HTTPURLResponse else{return update(id,"Keine HTTP-Antwort")}
 let first=direct.removeValue(forKey:id)
 if let (page,key)=first,res.mimeType=="text/html" || [401,403,429,503].contains(res.statusCode) {return hoster(page,key,id,page:true)}
 guard (200...299).contains(res.statusCode) else{return update(id,"HTTP "+String(res.statusCode)+" – Link prüfen")}
 guard res.mimeType != "text/html",res.mimeType != "application/x-bittorrent" else{return update(id,"Webseite statt Datei von "+(res.url?.host ?? "?")+" erhalten.")}
 let name=res.suggestedFilename ?? "Download"
 let clean=(name as NSString).lastPathComponent
 guard !clean.hasPrefix("."),!clean.lowercased().hasSuffix(".torrent"),!clean.isEmpty else{return update(id,"Dateiname nicht erlaubt")}
 do{
 try fm.createDirectory(at:folder,withIntermediateDirectories:true)
 var target=folder.appendingPathComponent(clean)
 if fm.fileExists(atPath:target.path){target=folder.appendingPathComponent(UUID().uuidString.prefix(6)+"-"+clean)}
 try fm.moveItem(at:location,to:target);update(id,"Fertig",100,target.lastPathComponent,t.countOfBytesReceived)
 }catch{update(id,error.localizedDescription)}
 }
 func urlSession(_ session:URLSession,task:URLSessionTask,didCompleteWithError error:Error?){if let id=jobs.removeValue(forKey:task.taskIdentifier){direct[id]=nil;update(id,error?.localizedDescription ?? "Download fehlgeschlagen")}}
 func js(_ fn:String,_ value:Any){
 guard let data=try? JSONSerialization.data(withJSONObject:[value]) else{return}
 view.evaluateJavaScript(fn+".apply(null,"+String(decoding:data,as:UTF8.self)+")")
 }
 func versions(){
 let result=["yt-dlp","deno"].map{ $0+": "+(tool($0) ?? "fehlt") }.joined(separator:"   •   ")
 js("toolsStatus",result)
 }
 func setup(){
 guard processes["setup"]==nil,let brew=tool("brew") else{return js("toolsStatus","Homebrew fehlt oder Einrichtung läuft schon.")}
 let a=NSAlert();a.messageText="Video-Werkzeuge über Homebrew einrichten?"
 a.informativeText="Installiert oder aktualisiert yt-dlp und Deno inklusive benötigter Abhängigkeiten auf diesem Mac. Das kann einige Minuten dauern. Es wird kein automatischer Hintergrunddienst eingerichtet."
 a.addButton(withTitle:"Abbrechen");a.addButton(withTitle:"Einrichten")
 guard a.runModal() == .alertSecondButtonReturn else{return}
 js("toolsStatus","Homebrew läuft … Bitte demule geöffnet lassen.")
 let cmd="""
 set -e
 "$1" update
 for f in yt-dlp deno; do
   if "$1" list --versions "$f" >/dev/null 2>&1; then
     "$1" upgrade "$f"
   else
     "$1" install "$f"
   fi
 done
 """
 run("/bin/sh",["-c",cmd,"demule",brew],fm.homeDirectoryForCurrentUser,"setup","Video-Werkzeuge")
 }
 func run(_ path:String,_ args:[String],_ dir:URL,_ id:String,_ name:String){
 do{
 try fm.createDirectory(at:dir,withIntermediateDirectories:true)
 let p=Process(),pipe=Pipe()
 p.executableURL=URL(fileURLWithPath:path);p.arguments=args;p.currentDirectoryURL=dir
 p.standardInput=FileHandle.nullDevice;p.standardOutput=pipe;p.standardError=pipe
 var env=ProcessInfo.processInfo.environment
 env["PATH"]="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
 env["HOMEBREW_NO_INSTALL_CLEANUP"]="1"
 p.environment=env
 try p.run();processes[id]=p
 if id != "setup"{update(id,"In Arbeit …",0,name)}
 DispatchQueue.global(qos:.utility).async{
 let h=pipe.fileHandleForReading
 var last="",filename=name
 var buffer=Data()
 while true{
 let chunk=h.availableData
 if chunk.isEmpty{break}
 buffer.append(chunk)
 while let i=buffer.firstIndex(of:10){
 let line=String(decoding:buffer[..<i],as:UTF8.self).trimmingCharacters(in:.whitespacesAndNewlines)
 buffer.removeSubrange(...i)
 if line.hasPrefix("DEMULEFILE "){filename=(String(line.dropFirst(11)) as NSString).lastPathComponent;continue}
 if line.hasPrefix("DEMULE "){
 let parts=line.split(separator:" ")
 if parts.count>2,let n=Int64(parts[1]),let v=Double(parts[2].replacingOccurrences(of:"%",with:"")){
 DispatchQueue.main.async{self.update(id,"In Arbeit …",min(99,v),"",n)}
 }
 }else if line.contains("ERROR") || line.contains("Error:") || last.isEmpty{last=line}
 }
 }
 p.waitUntilExit()
 let reason=String(last.replacingOccurrences(of:"https?://[^ ]+",with:"[Link]",options:.regularExpression).prefix(220))
 let finalName=filename
 let ok=p.terminationStatus==0
 let bytes=((try? fm.attributesOfItem(atPath:dir.appendingPathComponent(finalName).path)[.size]) as? NSNumber)?.int64Value ?? 0
 DispatchQueue.main.async{
 self.processes[id]=nil
 if id=="setup"{
 let note=ok ? "Einrichtung beendet. Status prüfen und Video erneut starten.":"Homebrew-Fehler: "+reason
 self.js("toolsStatus",note);self.update("",note);return
 }
 self.update(id,ok ? "Fertig":(p.terminationReason == .uncaughtSignal ? "Abgebrochen":"Fehler: "+(reason.isEmpty ? "Quelle oder Format prüfen":reason)),ok ? 100:-1,finalName,bytes)
 }
 }
 }catch{if id=="setup"{js("toolsStatus",error.localizedDescription)}else{update(id,error.localizedDescription)}}
 }
 func video(_ u:URL,_ id:String){
 if ["mp4","webm","mov","m4v","mkv"].contains(u.pathExtension.lowercased()){download(u,id);return}
 guard let path=tool("yt-dlp") else{showSetup(id);return}
 run(path,videoArgs(u),folder,id,u.host ?? "Video")
 }
 func showSetup(_ id:String){
 update(id,"yt-dlp fehlt. Unter Tools die Video-Werkzeuge einrichten und erneut starten.")
 let a=NSAlert();a.messageText="Für Videoseiten fehlt yt-dlp."
 a.informativeText="Unter Tools kannst du yt-dlp und Deno über Homebrew einrichten. Direkte Dateien funktionieren ohne diese Werkzeuge."
 a.addButton(withTitle:"Tools öffnen");a.addButton(withTitle:"Später")
 if a.runModal() == .alertFirstButtonReturn {view.evaluateJavaScript("show(10)")}
 }
 func extract(_ u:URL,_ id:String){
 let dir=folder.appendingPathComponent(u.deletingPathExtension().lastPathComponent+"-"+UUID().uuidString.prefix(6))
 run("/usr/bin/tar",["-x","-k","--no-same-owner","--no-same-permissions","-f",u.path],dir,id,u.lastPathComponent)
 }
}
class MainWindow:NSWindow {override var canBecomeKey:Bool{true};override var canBecomeMain:Bool{true}}
let app=NSApplication.shared, controller=Controller()
app.setActivationPolicy(.regular);app.delegate=controller;app.run()
