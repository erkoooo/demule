import Cocoa
import WebKit
import UniformTypeIdentifiers
import UserNotifications

// demule ist die Oberfläche. Die Arbeit macht JDownloader, der unsichtbar im Hintergrund läuft
// und über seine lokale Schnittstelle gesteuert wird. Die ganze Bedienlogik steht in ui/app.js.
let fm=FileManager.default
// Java und FFmpeg liegen für beide Chips bei
#if arch(arm64)
let chip="arm64"
#else
let chip="x86_64"
#endif
enum FrameStyle:String, CaseIterable {case xp, vista, platinum, aqua}

@MainActor final class Motor {
 let base=fm.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("demule")
 var dir:URL{base.appendingPathComponent("motor")}
 var jar:URL{dir.appendingPathComponent("JDownloader.jar")}
 let port=31289
 let report:(String,String)->Void
 var quiet=false,process:Process?,quitting=false,quickExits=0,ready=false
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
 try write("org.jdownloader.api.RemoteAPIConfig.externinterfaceauth.json",["filecrypt.cc","filecrypt.co","filecrypt.to"])
 try write("language.json","de")
 let downloads=fm.urls(for:.downloadsDirectory,in:.userDomainMask)[0].appendingPathComponent("demule")
 try fm.createDirectory(at:downloads,withIntermediateDirectories:true)
 try write("org.jdownloader.settings.GeneralSettings.json",["defaultdownloadfolder":downloads.path])
 }
 private func launch(){
 guard !quitting else{return}
 let p=Process(),began=Date()
 p.executableURL=Bundle.main.resourceURL!.appendingPathComponent("java-"+chip+"/bin/java")
 p.arguments=["-Xmx1g","-Djd.randomNumber="+cnlSecret,"-Djava.awt.headless=true","-jar",jar.path,"-norestart"]
 p.currentDirectoryURL=dir
 p.standardInput=FileHandle.nullDevice;p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
 p.terminationHandler={ [weak self] _ in Task{ @MainActor in self?.ended(began) } }
 do{try p.run()}catch{return report("fehler","Der Motor startet nicht: "+error.localizedDescription)}
 process=p
 try? String(p.processIdentifier).write(to:dir.appendingPathComponent("demule.pid"),atomically:true,encoding:.utf8)
 if !quiet{report("start","Der Motor startet …")}
 Task{
 while process===p,p.isRunning{
 if await alive(){ready=true;quickExits=0;let calm=quiet;quiet=false;return report(calm ? "leise":"bereit","Der Esel ist bereit.")}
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
 report(quiet ? "pause":"update","Update wird eingespielt, der Motor startet neu …")
 Task{try? await Task.sleep(nanoseconds:700_000_000);launch()}
 }
 func restart(){
 quiet=false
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

struct UnsafeSendable:@unchecked Sendable{let wert:[Any];init(_ w:[Any]){wert=w}}
// Verschiebt, ohne je etwas zu überschreiben; gibt den endgültigen Ort zurück
func umziehen(_ a:String,_ b:String)->String?{
 let f=FileManager();guard a.hasPrefix("/"),b.hasPrefix("/"),f.fileExists(atPath:a) else{return nil}
 let z=URL(fileURLWithPath:b),e=z.pathExtension,s=z.deletingPathExtension().path;var ziel=b,n=2
 while f.fileExists(atPath:ziel){ziel=s+" (\(n))"+(e.isEmpty ? "":"."+e);n+=1}
 do{try f.createDirectory(at:z.deletingLastPathComponent(),withIntermediateDirectories:true);try f.moveItem(atPath:a,toPath:ziel);return ziel}catch{return nil}
}
final class Controller:NSObject,WKScriptMessageHandler,NSApplicationDelegate,WKNavigationDelegate,UNUserNotificationCenterDelegate {
 var win:NSWindow!,view:WKWebView!
 var busy=0,closing=false,activity:NSObjectProtocol?,clipboard:Timer?,clipCount=0
 lazy var browser=Browser(host:win.contentView!,store:motor.base){ [weak self] fn,value in self?.js(fn,value) }
 lazy var youtube=YouTube(base:motor.base){ [weak self] fn,value in self?.js(fn,value) }
 var splash:NSWindow?
 lazy var motor=Motor{ [weak self] state,text in self?.js("engine",[state,text]) }

 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
 func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply{
 if closing {return .terminateLater}
 #if !SELFTEST
 if busy>0{
 let alert=NSAlert();alert.messageText="deMule beenden?"
 alert.informativeText="Laufende Downloads werden angehalten und gehen beim nächsten Start weiter."
 alert.addButton(withTitle:"Weiterlaufen lassen");alert.addButton(withTitle:"Beenden")
 if alert.runModal() == .alertFirstButtonReturn {return .terminateCancel}
 }
 #endif
 closing=true;youtube.stopAll();win.orderOut(nil)
 motor.stop{NSApp.reply(toApplicationShouldTerminate:true)}
 return .terminateLater
 }
 func applicationDidFinishLaunching(_ n:Notification){
 activity=ProcessInfo.processInfo.beginActivity(options:.userInitiatedAllowingIdleSystemSleep,reason:"Downloads")
 let menu=NSMenu()
 for (title,commands) in [("deMule",[("Beenden","terminate:","q")]),("Bearbeiten",[("Rückgängig","undoAnything:","z"),("Ausschneiden","cut:","x"),("Kopieren","copy:","c"),("Einfügen","paste:","v"),("Alles auswählen","selectAllRows:","a")])] {
 let sub=NSMenu(title:title);menu.addItem(withTitle:title,action:nil,keyEquivalent:"").submenu=sub
 for (label,action,key) in commands{sub.addItem(withTitle:label,action:Selector(action),keyEquivalent:key)}
 }
 NSApp.mainMenu=menu
 let cfg=WKWebViewConfiguration();cfg.userContentController.add(self,name:"app")
 view=WKWebView(frame:.zero,configuration:cfg);view.navigationDelegate=self
 win=MainWindow(contentRect:NSRect(x:0,y:0,width:1024,height:738),styleMask:[.borderless,.resizable,.miniaturizable,.closable],backing:.buffered,defer:false)
 win.minSize=NSSize(width:856,height:440);win.title="deMule";
 let root=NSView(frame:NSRect(x:0,y:0,width:1024,height:738));view.frame=root.bounds;view.autoresizingMask=[.width,.height];root.addSubview(view);win.contentView=root;win.center()
 showSplash()
 let style=FrameStyle(rawValue:UserDefaults.standard.string(forKey:"frameStyle") ?? "") ?? .xp
 let html=try! String(contentsOf:Bundle.main.url(forResource:"index",withExtension:"html")!,encoding:.utf8)
 view.loadHTMLString(html.replacingOccurrences(of:"<body class=\"frame\" data-style=\"xp\">",with:"<body class=\"frame\" data-style=\""+style.rawValue+"\">"),baseURL:nil)
 }

 // Der Esel zum Start, dann das Fenster
 func showSplash(){
 NSApp.activate(ignoringOtherApps:true)
 guard let u=Bundle.main.url(forResource:"logo",withExtension:"png"),let image=NSImage(contentsOf:u) else{win.makeKeyAndOrderFront(nil);return}
 let size=NSSize(width:330,height:330*image.size.height/image.size.width)
 let w=NSWindow(contentRect:NSRect(origin:.zero,size:size),styleMask:.borderless,backing:.buffered,defer:false)
 w.isOpaque=false;w.backgroundColor = .clear;w.hasShadow=false;w.level = .floating;w.isReleasedWhenClosed=false
 let v=NSImageView(frame:NSRect(origin:.zero,size:size));v.image=image;v.imageScaling = .scaleProportionallyUpOrDown;w.contentView=v
 w.center();w.alphaValue=0;w.orderFrontRegardless();splash=w
 NSAnimationContext.runAnimationGroup{$0.duration=0.35;w.animator().alphaValue=1}
 DispatchQueue.main.asyncAfter(deadline:.now()+2.2){ [self] in
 if !closing{win.makeKeyAndOrderFront(nil)}
 NSAnimationContext.runAnimationGroup({$0.duration=0.45;w.animator().alphaValue=0},completionHandler:{DispatchQueue.main.async{w.orderOut(nil);self.splash=nil}})
 }
 }
 @objc func selectAllRows(_ sender:Any?){
 if let r=win.firstResponder as? NSView,browser.tabs.contains(where:{r.isDescendant(of:$0.view)}){NSApp.sendAction(#selector(NSText.selectAll(_:)),to:r,from:sender)}
 else{view.evaluateJavaScript("selectEverything()")}
 }
 @objc func undoAnything(_ sender:Any?){
 if let r=win.firstResponder as? NSView,browser.tabs.contains(where:{r.isDescendant(of:$0.view)}){NSApp.sendAction(Selector(("undo:")),to:nil,from:sender)}
 else{view.evaluateJavaScript("rueckgaengig()")}
 }
 var gross:NSRect?
 func dateien(_ path:String)->[[Any]]{
 var l=[[Any]]();func geh(_ u:URL,_ r:String,_ t:Int){
 for x in (try? fm.contentsOfDirectory(at:u,includingPropertiesForKeys:[.isDirectoryKey,.isRegularFileKey,.fileSizeKey],options:.skipsHiddenFiles)) ?? [] where l.count<3000{
 let v=try? x.resourceValues(forKeys:[.isDirectoryKey,.isRegularFileKey,.fileSizeKey]),n=x.lastPathComponent.precomposedStringWithCanonicalMapping
 if v?.isDirectory==true{if t<4{geh(x,r+n+"/",t+1)}}else if v?.isRegularFile==true{l.append([r+n,v?.fileSize ?? 0])}
 }}
 if path.hasPrefix("/"){geh(URL(fileURLWithPath:path),"",0)};return l
 }
 // Freier Platz auf der Platte, auf der ein Ordner liegt (oder liegen wird)
 func platz(_ path:String)->Any{
 var u=URL(fileURLWithPath:path);while u.path != "/" && !fm.fileExists(atPath:u.path){u.deleteLastPathComponent()}
 guard let v=try? u.resourceValues(forKeys:[.volumeAvailableCapacityForImportantUsageKey,.volumeAvailableCapacityKey,.volumeURLKey]) else{return NSNull()}
 let wichtig=v.volumeAvailableCapacityForImportantUsage ?? 0
 return ["frei":wichtig>0 ? wichtig:Int64(v.volumeAvailableCapacity ?? 0),"platte":v.volume?.path ?? "/"] as [String:Any]
 }
 func melde(_ title:String,_ text:String){
 let c=UNUserNotificationCenter.current();c.delegate=self
 c.requestAuthorization(options:[.alert,.sound]){ok,_ in
 guard ok else{return}
 let n=UNMutableNotificationContent();n.title=title;n.body=text;n.sound = .default
 UNUserNotificationCenter.current().add(UNNotificationRequest(identifier:UUID().uuidString,content:n,trigger:nil))
 }
 }
 nonisolated func userNotificationCenter(_ c:UNUserNotificationCenter,didReceive r:UNNotificationResponse,withCompletionHandler done:@escaping()->Void){
 DispatchQueue.main.async{self.win.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)};done()
 }
 func energie(_ was:String){
 func skript(_ t:String){DispatchQueue.global().async{
 let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/bin/osascript");p.arguments=["-e",t];p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
 try? p.run();p.waitUntilExit();let gut=p.terminationStatus==0
 if !gut{DispatchQueue.main.async{self.say("Der Mac lässt sich so nicht ausschalten. In den Systemeinstellungen unter Datenschutz → Automation bei deMule „System Events“ erlauben.")}}
 }}
 #if SELFTEST
 say("Test: "+was)
 #else
 switch was{
 case "fragen":skript("tell application \"System Events\" to get name of startup disk")
 case "aus":skript("tell application \"System Events\" to shut down")
 default:let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/bin/pmset");p.arguments=["sleepnow"];try? p.run()
 }
 #endif
 }
 // Nächster vorhandener Ordner, falls etwas verschoben wurde
 func nearest(_ path:String)->URL?{
 guard path.hasPrefix("/") else{return nil}
 var u=URL(fileURLWithPath:path),dir:ObjCBool=false
 while u.path != "/" && u.path != NSHomeDirectory(){if fm.fileExists(atPath:u.path,isDirectory:&dir){return dir.boolValue ? u:u.deletingLastPathComponent()};u.deleteLastPathComponent()}
 return nil
 }
 func storeFile(_ name:String)->URL?{["verlauf","statistik","protokoll","videos"].contains(name) ? motor.base.appendingPathComponent(name+".json"):nil}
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
 var saved=["settings":UserDefaults.standard.string(forKey:"settings") ?? "{}"]
 for n in ["verlauf","statistik","protokoll","videos"]{if let t=try? String(contentsOf:storeFile(n)!,encoding:.utf8){saved[n]=t}}
 js("restore",saved)
 motor.start();browser.loadRules()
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
 case "quiet":motor.quiet=d["on"]=="1"
 case "store":if let u=storeFile(d["name"] ?? ""){try? fm.createDirectory(at:motor.base,withIntermediateDirectories:true);try? Data((d["text"] ?? "").utf8).write(to:u,options:.atomic)}
 case "web":browser.command(d)
 case "youtube":youtube.command(d)
 case "fetch":youtube.lookup(d["id"] ?? "",d["url"] ?? "")
 case "tag":youtube.tag(d)
 case "tagread":youtube.read(d["path"] ?? "",plain:d["plain"]=="1")
 case "cover":youtube.chooseCover()
 // Welche Ordner sind beim Entpacken neu entstanden?
 case "unpacked":
 let base=URL(fileURLWithPath:d["path"] ?? "/"),since=Date(timeIntervalSince1970:(Double(d["since"] ?? "") ?? 0)/1000-5)
 let list=(try? fm.contentsOfDirectory(at:base,includingPropertiesForKeys:[.creationDateKey,.addedToDirectoryDateKey,.isDirectoryKey],options:.skipsHiddenFiles)) ?? []
 let archives=Set((d["files"] ?? "").components(separatedBy:"\n"))
 let fresh=list.filter{u in
 let v=try? u.resourceValues(forKeys:[.creationDateKey,.addedToDirectoryDateKey])
 return !archives.contains(u.lastPathComponent) && max(v?.creationDate ?? .distantPast,v?.addedToDirectoryDate ?? .distantPast)>since
 }
 let dirs=fresh.filter{(try? $0.resourceValues(forKeys:[.isDirectoryKey]))?.isDirectory==true}
 js("unpackedTo",[d["id"] ?? "",dirs.count==1 && fresh.count==1 ? dirs[0].path:base.path,fresh.map{$0.lastPathComponent}.sorted()] as [Any])
 case "check":
 let paths=(d["paths"] ?? "").components(separatedBy:"\n");js("checked",paths.filter{fm.fileExists(atPath:$0)})
 case "platz":js("platzIst",(d["paths"] ?? "").components(separatedBy:"\n").map(platz))
 case "melde":melde(d["title"] ?? "deMule",d["text"] ?? "")
 case "energie":energie(d["was"] ?? "")
 case "ton":if let n=d["name"],let t=NSSound(named:NSSound.Name(n)){t.volume=0.6;t.play()}
 case "dateien":js("dateienDa",dateien(d["path"] ?? ""))
 case "umziehen":
 let paare=(try? JSONSerialization.jsonObject(with:Data((d["paare"] ?? "[]").utf8))) as? [[String]] ?? []
 DispatchQueue.global().async{let l=paare.map{$0.count==2 ? umziehen($0[0],$0[1]) as Any? ?? NSNull():NSNull()};let t=UnsafeSendable(l);DispatchQueue.main.async{self.js("umgezogen",t.wert)}}
 case "schau":
 let seit=Date(timeIntervalSince1970:(Double(d["seit"] ?? "") ?? 0)/1000);var gefunden=[[Any]]()
 for o in Set([NSHomeDirectory()+"/Downloads",d["dir"] ?? ""]) where !o.isEmpty{
 for u in (try? fm.contentsOfDirectory(at:URL(fileURLWithPath:o),includingPropertiesForKeys:[.contentModificationDateKey,.addedToDirectoryDateKey,.fileSizeKey],options:.skipsHiddenFiles)) ?? [] where ["dlc","ccf","rsdf"].contains(u.pathExtension.lowercased()){
 let v=try? u.resourceValues(forKeys:[.contentModificationDateKey,.addedToDirectoryDateKey,.fileSizeKey]),t=max(v?.contentModificationDate ?? .distantPast,v?.addedToDirectoryDate ?? .distantPast),n=v?.fileSize ?? 0
 if t>seit && n>0 && n<5_000_000{gefunden.append([u.path,t.timeIntervalSince1970*1000])}
 }}
 if !gefunden.isEmpty{js("schauGefunden",gefunden)}
 case "containerlesen":
 if let u=exists(d["path"] ?? ""),["dlc","ccf","rsdf"].contains(u.pathExtension.lowercased()),let data=try? Data(contentsOf:u){js("container",[u.lastPathComponent,data.base64EncodedString()])}
 case "klein":
 if d["on"]=="1"{
 gross=win.frame;let a=(win.screen ?? NSScreen.main)?.visibleFrame ?? win.frame
 win.minSize=NSSize(width:200,height:60);win.setFrame(NSRect(x:a.maxX-286,y:a.minY+16,width:270,height:68),display:true);win.level = .floating
 }else{win.level = .normal;if let g=gross{win.setFrame(g,display:true)};win.minSize=NSSize(width:856,height:440)}
 case "import":
 let p=NSOpenPanel();p.allowsMultipleSelection=true;p.allowedContentTypes=[.json,.javaScript,.plainText]
 if p.runModal() == .OK{for u in p.urls{if let t=try? String(contentsOf:u,encoding:.utf8){js("scriptFile",[u.lastPathComponent,t])}}}
 case "export":
 let p=NSSavePanel();p.nameFieldStringValue=d["name"] ?? "deMule.txt"
 if p.runModal() == .OK,let u=p.url{do{try (d["text"] ?? "").write(to:u,atomically:true,encoding:.utf8);say("Gespeichert: "+u.lastPathComponent)}catch{say("Speichern hat nicht geklappt: "+error.localizedDescription)}}
 case "launch":
 let path=d["path"] ?? "";if let u=exists(path){NSWorkspace.shared.open(u)}
 else if let part=exists(path+".part"){
 let type=UTType(filenameExtension:(path as NSString).pathExtension) ?? .movie
 if let app=NSWorkspace.shared.urlForApplication(toOpen:type){NSWorkspace.shared.open([part],withApplicationAt:app,configuration:NSWorkspace.OpenConfiguration())}
 }else{say("Die Datei gibt es noch nicht oder sie wurde verschoben.")}
 case "busy":busy=Int(d["n"] ?? "") ?? 0
 case "frame":if let style=FrameStyle(rawValue:d["style"] ?? ""){UserDefaults.standard.set(style.rawValue,forKey:"frameStyle")}
 case "files":
 guard let u=exists(d["path"] ?? "") else{return js("fileList",[String]())}
 let list=(try? fm.contentsOfDirectory(atPath:u.path)) ?? []
 js("fileList",list.filter{!$0.hasPrefix(".")}.sorted{$0.localizedStandardCompare($1) == .orderedAscending})
 case "reveal":if let u=exists(d["path"] ?? ""){NSWorkspace.shared.activateFileViewerSelecting([u])}else{say("Die Datei gibt es noch nicht oder sie wurde verschoben.")}
 case "folder":if let u=nearest(d["path"] ?? ""){NSWorkspace.shared.open(u)}else{say("Diesen Ordner gibt es nicht mehr.")}
 case "trash":if let u=exists(d["path"] ?? ""){try? fm.trashItem(at:u,resultingItemURL:nil)}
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
