import Cocoa
import WebKit
import UniformTypeIdentifiers

// demule ist die Oberfläche. Die Arbeit macht JDownloader, der unsichtbar im Hintergrund läuft
// und über seine lokale Schnittstelle gesteuert wird. Die ganze Bedienlogik steht in ui/app.js.
let fm=FileManager.default
enum FrameStyle:String, CaseIterable {case xp, vista, platinum, aqua}

@MainActor final class Motor {
 let base=fm.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("demule")
 var dir:URL{base.appendingPathComponent("motor")}
 var jar:URL{dir.appendingPathComponent("JDownloader.jar")}
 let port=31289
 let report:(String,String)->Void
 var process:Process?,quitting=false,quickExits=0,ready=false
 let session:URLSession={
 let c=URLSessionConfiguration.ephemeral
 c.connectionProxyDictionary=[:];c.timeoutIntervalForRequest=60;c.httpMaximumConnectionsPerHost=12;c.urlCache=nil
 return URLSession(configuration:c)
 }()
 init(_ report:@escaping(String,String)->Void){self.report=report}

 func start(){
 Task{
 do{
 try prepare()
 if !fm.fileExists(atPath:jar.path){
 report("laden","Der Motor wird einmalig geladen (JDownloader). Das dauert kurz.")
 let (file,res)=try await URLSession.shared.download(from:URL(string:"https://installer.jdownloader.org/JDownloader.jar")!)
 guard (res as? HTTPURLResponse)?.statusCode==200 else{throw CocoaError(.fileReadUnknown)}
 if fm.fileExists(atPath:jar.path){try fm.removeItem(at:jar)}
 try fm.moveItem(at:file,to:jar)
 }
 // Rest von einem Absturz? Erst sauber beenden.
 if await alive(){
 _=try? await get("/system/exitJD",[])
 for _ in 0..<20 where await alive(){try await Task.sleep(nanoseconds:500_000_000)}
 if await alive(),let t=try? String(contentsOf:dir.appendingPathComponent("demule.pid"),encoding:.utf8),let pid=Int32(t){kill(pid,SIGKILL);try await Task.sleep(nanoseconds:500_000_000)}
 }
 launch()
 }catch{report("fehler","Der Motor konnte nicht geladen werden: "+error.localizedDescription)}
 }
 }
 private func write(_ name:String,_ value:Any,always:Bool=false) throws{
 let url=dir.appendingPathComponent("cfg/"+name)
 if !always,fm.fileExists(atPath:url.path){return}
 try JSONSerialization.data(withJSONObject:value,options:[.fragmentsAllowed]).write(to:url)
 }
 private func prepare() throws{
 try fm.createDirectory(at:dir.appendingPathComponent("cfg"),withIntermediateDirectories:true)
 try write("org.jdownloader.api.RemoteAPIConfig.json",["deprecatedapienabled":true,"deprecatedapiport":port,"deprecatedapilocalhostonly":true,"headlessmyjdownloadermandatory":false],always:true)
 try write("language.json","de")
 let downloads=fm.urls(for:.downloadsDirectory,in:.userDomainMask)[0].appendingPathComponent("demule")
 try fm.createDirectory(at:downloads,withIntermediateDirectories:true)
 try write("org.jdownloader.settings.GeneralSettings.json",["defaultdownloadfolder":downloads.path])
 }
 private func launch(){
 guard !quitting else{return}
 let p=Process(),began=Date()
 p.executableURL=Bundle.main.resourceURL!.appendingPathComponent("java/bin/java")
 p.arguments=["-Xmx1g","-Djava.awt.headless=true","-jar",jar.path,"-norestart"]
 p.currentDirectoryURL=dir
 p.standardInput=FileHandle.nullDevice;p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
 p.terminationHandler={ [weak self] _ in Task{ @MainActor in self?.ended(began) } }
 do{try p.run()}catch{return report("fehler","Der Motor startet nicht: "+error.localizedDescription)}
 process=p
 try? String(p.processIdentifier).write(to:dir.appendingPathComponent("demule.pid"),atomically:true,encoding:.utf8)
 report("start","Der Motor startet …")
 Task{
 while process===p,p.isRunning{
 if await alive(){ready=true;quickExits=0;return report("bereit","Der Esel ist bereit.")}
 try? await Task.sleep(nanoseconds:400_000_000)
 }
 }
 }
 // JDownloader beendet sich nach Updates selbst und will neu gestartet werden.
 private func ended(_ began:Date){
 process=nil;ready=false
 guard !quitting else{return}
 if Date().timeIntervalSince(began)<60{quickExits+=1}
 if quickExits>8{return report("fehler","Der Motor beendet sich immer wieder. Unter Tools neu starten.")}
 report("update","Update wird eingespielt, der Motor startet neu …")
 Task{try? await Task.sleep(nanoseconds:700_000_000);launch()}
 }
 func restart(){
 quickExits=0
 guard let p=process else{return start()}
 p.terminate()
 DispatchQueue.main.asyncAfter(deadline:.now()+8){if p.isRunning{kill(p.processIdentifier,SIGKILL)}}
 }
 func stop(_ done:@escaping()->Void){
 quitting=true
 guard let p=process,p.isRunning else{return done()}
 Task{
 let ask=Task{_=try? await get("/system/exitJD",[])}
 for step in 0..<60{
 if !p.isRunning{break}
 if step==16{p.terminate()}
 if step==48{kill(p.processIdentifier,SIGKILL)}
 try? await Task.sleep(nanoseconds:250_000_000)
 }
 ask.cancel();done()
 }
 }
 private func alive() async->Bool{
 var r=URLRequest(url:URL(string:"http://127.0.0.1:"+String(port)+"/jd/version")!);r.timeoutInterval=2
 return ((try? await session.data(for:r))?.1 as? HTTPURLResponse)?.statusCode==200
 }
 func get(_ path:String,_ args:[Any]) async throws->(Bool,String){
 var allowed=CharacterSet.alphanumerics;allowed.insert(charactersIn:"-._~")
 let q=try args.map{String(decoding:try JSONSerialization.data(withJSONObject:$0,options:[.fragmentsAllowed]),as:UTF8.self).addingPercentEncoding(withAllowedCharacters:allowed)!}.joined(separator:"&")
 guard path.range(of:"^(/[A-Za-z0-9]+)+$",options:.regularExpression) != nil,let u=URL(string:"http://127.0.0.1:"+String(port)+path+(q.isEmpty ? "":"?"+q)) else{throw CocoaError(.formatting)}
 let (data,res)=try await session.data(from:u)
 return ((res as? HTTPURLResponse)?.statusCode==200,String(decoding:data,as:UTF8.self))
 }
}

final class Controller:NSObject,WKScriptMessageHandler,NSApplicationDelegate,WKNavigationDelegate {
 var win:NSWindow!,view:WKWebView!
 var busy=0,closing=false,activity:NSObjectProtocol?,clipboard:Timer?,clipCount=0
 lazy var motor=Motor{ [weak self] state,text in self?.js("engine",[state,text]) }

 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
 func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{
 if closing {return .terminateLater}
 #if !SELFTEST
 if busy>0{
 let alert=NSAlert();alert.messageText="demule beenden?"
 alert.informativeText="Laufende Downloads werden angehalten und gehen beim nächsten Start weiter."
 alert.addButton(withTitle:"Weiterlaufen lassen");alert.addButton(withTitle:"Beenden")
 if alert.runModal() == .alertFirstButtonReturn {return .terminateCancel}
 }
 #endif
 closing=true;win.orderOut(nil)
 motor.stop{NSApp.reply(toApplicationShouldTerminate:true)}
 return .terminateLater
 }
 func applicationDidFinishLaunching(_ n:Notification){
 activity=ProcessInfo.processInfo.beginActivity(options:.userInitiatedAllowingIdleSystemSleep,reason:"Downloads")
 let menu=NSMenu()
 for (title,commands) in [("demule",[("Beenden","terminate:","q")]),("Bearbeiten",[("Rückgängig","undo:","z"),("Ausschneiden","cut:","x"),("Kopieren","copy:","c"),("Einfügen","paste:","v"),("Alles auswählen","selectAllRows:","a")])] {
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
 @objc func selectAllRows(_ sender:Any?){view.evaluateJavaScript("selectEverything()")}
 func webView(_ webView:WKWebView,decidePolicyFor a:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){decisionHandler(a.request.url?.scheme=="about" ? .allow : .cancel)}
 func js(_ fn:String,_ value:Any){
 guard !closing,let data=try? JSONSerialization.data(withJSONObject:[value]) else{return}
 view.evaluateJavaScript(fn+".apply(null,"+String(decoding:data,as:UTF8.self)+")")
 }
 func say(_ text:String){js("log",text)}
 func exists(_ path:String)->URL?{path.hasPrefix("/") && fm.fileExists(atPath:path) ? URL(fileURLWithPath:path):nil}

 func userContentController(_ c:WKUserContentController,didReceive m:WKScriptMessage){
 guard let d=m.body as? [String:String],let action=d["action"] else{return}
 switch action {
 case "load":
 js("restore",["settings":UserDefaults.standard.string(forKey:"settings") ?? "{}"])
 motor.start()
 #if SELFTEST
 if let code=ProcessInfo.processInfo.environment["DEMULE_TEST"]{view.evaluateJavaScript(code)}
 #endif
 #if SELFTEST
 case "testlog":print(d["text"] ?? "");fflush(stdout)
 #endif
 case "save":UserDefaults.standard.set(d["settings"] ?? "{}",forKey:"settings")
 case "jd":
 let id=d["id"] ?? "",path=d["path"] ?? ""
 guard let args=(try? JSONSerialization.jsonObject(with:Data((d["params"] ?? "[]").utf8))) as? [Any] else{return js("jdReply",[id,false,"Ungültige Anfrage"])}
 Task{
 do{let (ok,text)=try await motor.get(path,args);js("jdReply",[id,ok,text])}
 catch{js("jdReply",[id,false,error.localizedDescription])}
 }
 case "motor":motor.restart()
 case "busy":busy=Int(d["n"] ?? "") ?? 0
 case "frame":if let style=FrameStyle(rawValue:d["style"] ?? ""){UserDefaults.standard.set(style.rawValue,forKey:"frameStyle")}
 case "files":
 guard let u=exists(d["path"] ?? "") else{return js("fileList",[String]())}
 let list=(try? fm.contentsOfDirectory(atPath:u.path)) ?? []
 js("fileList",list.filter{!$0.hasPrefix(".")}.sorted{$0.localizedStandardCompare($1) == .orderedAscending})
 case "reveal":if let u=exists(d["path"] ?? ""){NSWorkspace.shared.activateFileViewerSelecting([u])}else{say("Die Datei gibt es noch nicht oder sie wurde verschoben.")}
 case "folder":if let u=exists(d["path"] ?? ""){NSWorkspace.shared.open(u)}else{say("Der Ordner wird erst beim ersten Download angelegt.")}
 case "copy":NSPasteboard.general.clearContents();NSPasteboard.general.setString(d["text"] ?? "",forType:.string);clipCount=NSPasteboard.general.changeCount
 case "open":if let u=URL(string:d["url"] ?? ""),["http","https"].contains(u.scheme?.lowercased() ?? ""){NSWorkspace.shared.open(u)}
 case "choose":
 let p=NSOpenPanel();p.canChooseDirectories=true;p.canChooseFiles=false;p.canCreateDirectories=true;p.prompt="Auswählen"
 if p.runModal() == .OK,let u=p.url{js("chosen",[d["tag"] ?? "",u.path])}
 case "container":
 let p=NSOpenPanel();p.allowsMultipleSelection=true;p.allowedContentTypes=["dlc","ccf","rsdf"].compactMap{UTType(filenameExtension:$0)}
 if p.runModal() == .OK{for u in p.urls{if let data=try? Data(contentsOf:u){js("container",[u.lastPathComponent,data.base64EncodedString()])}}}
 case "clipboard":
 clipboard?.invalidate();clipboard=nil
 guard d["on"]=="1" else{return}
 clipCount=NSPasteboard.general.changeCount
 clipboard=Timer.scheduledTimer(withTimeInterval:1,repeats:true){ [weak self] _ in MainActor.assumeIsolated{
 guard let self,NSPasteboard.general.changeCount != self.clipCount else{return}
 self.clipCount=NSPasteboard.general.changeCount
 if let t=NSPasteboard.general.string(forType:.string),t.utf8.count<500_000,t.range(of:"https?://",options:.regularExpression) != nil{self.js("copied",t)}
 }}
 case "front":
 if win.isMiniaturized{win.deminiaturize(nil)}
 win.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
 case "drag":if let e=NSApp.currentEvent,e.type == .leftMouseDown {win.performDrag(with:e)}
 case "close":NSApp.terminate(nil)
 case "min":win.miniaturize(nil)
 case "zoom":win.zoom(nil)
 default:break
 }
 }
}
class MainWindow:NSWindow {override var canBecomeKey:Bool{true};override var canBecomeMain:Bool{true}}
let app=NSApplication.shared, controller=Controller()
app.setActivationPolicy(.regular);app.delegate=controller;app.run()
