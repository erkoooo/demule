import Cocoa
import WebKit
import JavaScriptCore

// Daran erkennt der Motor, dass ein Click'n'Load aus dem eigenen Browser kommt, und fragt nicht nach
let cnlSecret=UUID().uuidString

// Ganz schlichter Browser: höchstens fünf Tabs, Werbeblocker, Popup-Sperre, Click'n'Load.
// Die Leiste zeichnet ui/app.js, hier leben nur die Webseiten selbst.
@MainActor final class Browser:NSObject,WKNavigationDelegate,WKUIDelegate,WKScriptMessageHandler,WKDownloadDelegate {
 struct Tab{let id:String;let view:WKWebView;var watch:[NSKeyValueObservation]}
 let host:NSView,tell:(String,Any)->Void
 var tabs=[Tab](),active="",serial=0,shown=false,frame=NSRect.zero,pending=false
 var rules=[String:WKContentRuleList](),files=[ObjectIdentifier:URL](),blocker=true
 let store:URL
 init(host:NSView,store:URL,tell:@escaping(String,Any)->Void){self.host=host;self.store=store;self.tell=tell;super.init()}

 // Click'n'Load: Webseiten dürfen aus WebKit nicht an 127.0.0.1 senden, darum hier abfangen.
 static let bridge="""
 (()=>{const hit=u=>/^https?:\\/\\/(127\\.0\\.0\\.1|localhost):9666\\/flash\\//i.test(u)
 window.jdownloader=true
 const pass=(url,f)=>{const o={};for(const [k,v] of f)if(typeof v==='string')o[k]=v;window.webkit.messageHandlers.cnl.postMessage({path:new URL(url).pathname,fields:o,page:location.href})}
 addEventListener('submit',e=>{const f=e.target;if(f&&f.action&&hit(f.action)){e.preventDefault();e.stopImmediatePropagation();pass(f.action,new FormData(f))}},true)
 const go=HTMLFormElement.prototype.submit;HTMLFormElement.prototype.submit=function(){const a=this.getAttribute('action')||'';return hit(a)?pass(a,new FormData(this)):go.call(this)}
 const old=window.fetch;window.fetch=function(u,o){const s=String(u&&u.url||u);if(hit(s)&&o&&o.body){pass(s,new URLSearchParams(o.body));return Promise.resolve(new Response('success'))}return old.apply(this,arguments)}
 const open=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send
 XMLHttpRequest.prototype.open=function(m,u){this.__cnl=hit(String(u))?String(u):'';return open.apply(this,arguments)}
 XMLHttpRequest.prototype.send=function(b){if(this.__cnl&&b){pass(this.__cnl,new URLSearchParams(b));return}return send.apply(this,arguments)}
 })()
 """
 // Entfernt die Duckier-Werbung auf Filecrypt
 static let cleaner:String=Bundle.main.url(forResource:"entfernen",withExtension:"js").flatMap{try? String(contentsOf:$0,encoding:.utf8)} ?? ""
 // ---- Werbeblocker
 func loadRules(){
 Task{
 let list=WKContentRuleListStore.default()!,stamp=UserDefaults.standard.string(forKey:"blockerStand") ?? "",now=Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? ""
 let names=await list.availableIdentifiers() ?? []
 if stamp.hasPrefix(now+"|"){for n in names where n.hasPrefix("demule-"){if let r=try? await list.contentRuleList(forIdentifier:n){rules[n]=r}}}
 if rules.isEmpty,let u=Bundle.main.url(forResource:"blocker",withExtension:"json"),let d=try? Data(contentsOf:u),let sets=(try? JSONSerialization.jsonObject(with:d)) as? [String:String]{
 await compile(sets,stamp:now)
 }
 apply();tell("blockerState",["lists":rules.count,"text":rules.isEmpty ? "Werbeblocker konnte nicht geladen werden.":"Werbeblocker ist scharf."] as [String:Any])
 let last=Double((UserDefaults.standard.string(forKey:"blockerStand") ?? "").split(separator:"|").last ?? "0") ?? 0
 if Date().timeIntervalSince1970-last>4*86400{await refresh(now)}
 }
 }
 private func compile(_ sets:[String:String],stamp:String) async{
 let list=WKContentRuleListStore.default()!
 var fresh=[String:WKContentRuleList]()
 for (k,json) in sets{
 for (n,part) in (await build(json,"demule-"+k)).enumerated(){fresh["demule-"+k+(n==0 ? "":"-"+String(n))]=part}
 }
 guard !fresh.isEmpty else{return}
 for n in await list.availableIdentifiers() ?? [] where n.hasPrefix("demule-") && fresh[n]==nil{try? await list.removeContentRuleList(forIdentifier:n)}
 rules=fresh
 UserDefaults.standard.set(stamp+"|"+String(Date().timeIntervalSince1970),forKey:"blockerStand")
 }
 // Eine einzige ungültige Regel verwirft sonst die ganze Liste. Dann teilen und den guten Rest behalten.
 private func build(_ json:String,_ name:String,_ depth:Int=0) async->[WKContentRuleList]{
 let list=WKContentRuleListStore.default()!
 if let r=try? await list.compileContentRuleList(forIdentifier:name,encodedContentRuleList:json){return [r]}
 guard depth<7,let all=(try? JSONSerialization.jsonObject(with:Data(json.utf8))) as? [Any],all.count>200 else{return []}
 var out=[WKContentRuleList]()
 for (n,half) in [all[..<(all.count/2)],all[(all.count/2)...]].enumerated(){
 if let d=try? JSONSerialization.data(withJSONObject:Array(half)){out+=await build(String(decoding:d,as:UTF8.self),name+"-t"+String(n),depth+1)}
 }
 return out
 }
 private func refresh(_ stamp:String) async{
 var texts=[String]()
 for u in ["https://easylist.to/easylist/easylist.txt","https://easylist.to/easylist/easyprivacy.txt","https://easylist.to/easylistgermany/easylistgermany.txt"]{
 guard let (d,r)=try? await URLSession.shared.data(from:URL(string:u)!),(r as? HTTPURLResponse)?.statusCode==200,d.count>50_000 else{return}
 texts.append(String(decoding:d,as:UTF8.self))
 }
 guard let src=Bundle.main.url(forResource:"blocker",withExtension:"js"),let code=try? String(contentsOf:src,encoding:.utf8) else{return}
 let input=texts
 let sets:[String:String]=await Task.detached{
 let c=JSContext()!;c.evaluateScript(code)
 return (c.objectForKeyedSubscript("blockLists")?.call(withArguments:[input])?.toDictionary() as? [String:String]) ?? [:]
 }.value
 guard sets.count>=5 else{return}
 await compile(sets,stamp:stamp);apply()
 tell("blockerState",["lists":rules.count,"text":"Werbeblocker aufgefrischt."] as [String:Any])
 }
 func apply(){
 for t in tabs{let c=t.view.configuration.userContentController;c.removeAllContentRuleLists();if blocker{for r in rules.values{c.add(r)}}}
 }

 // ---- Tabs
 private func make(_ cfg:WKWebViewConfiguration?)->WKWebView{
 let c=cfg ?? WKWebViewConfiguration()
 let u=WKUserContentController();c.userContentController=u
 u.addUserScript(WKUserScript(source:Browser.bridge,injectionTime:.atDocumentStart,forMainFrameOnly:false));if !Browser.cleaner.isEmpty{u.addUserScript(WKUserScript(source:Browser.cleaner,injectionTime:.atDocumentStart,forMainFrameOnly:false))};u.add(self,name:"cnl")
 if blocker{for r in rules.values{u.add(r)}}
 c.applicationNameForUserAgent="Version/26.0 Safari/605.1.15"
 c.preferences.javaScriptCanOpenWindowsAutomatically=false
 c.mediaTypesRequiringUserActionForPlayback = .all
 let v=WKWebView(frame:frame,configuration:c)
 v.navigationDelegate=self;v.uiDelegate=self;v.allowsBackForwardNavigationGestures=true;v.isHidden=true
 return v
 }
 @discardableResult func open(_ url:URL?,_ cfg:WKWebViewConfiguration?=nil)->WKWebView?{
 if tabs.count>=5{tell("webNote","Mehr als fünf Tabs gibt es nicht. Einen schließen.");return nil}
 serial+=1;let id=String(serial),v=make(cfg)
 var t=Tab(id:id,view:v,watch:[])
 let change:@Sendable()->Void={ [weak self] in DispatchQueue.main.async{self?.changed()} }
 t.watch=[v.observe(\.title){_,_ in change()},v.observe(\.url){_,_ in change()},v.observe(\.isLoading){_,_ in change()},v.observe(\.canGoBack){_,_ in change()},v.observe(\.canGoForward){_,_ in change()}]
 tabs.append(t);host.addSubview(v);active=id
 if let url{v.load(URLRequest(url:url))}
 layout();changed();return v
 }
 func close(_ id:String){
 guard let n=tabs.firstIndex(where:{$0.id==id}) else{return}
 let t=tabs.remove(at:n);t.watch.forEach{$0.invalidate()};t.view.stopLoading()
 t.view.configuration.userContentController.removeAllScriptMessageHandlers();t.view.removeFromSuperview()
 if active==id{active=tabs.isEmpty ? "":tabs[min(n,tabs.count-1)].id}
 layout();changed()
 }
 var current:WKWebView?{tabs.first{$0.id==active}?.view}
 func layout(){for t in tabs{t.view.frame=frame;t.view.isHidden = !(shown && t.id==active)}}
 // Viele kleine Änderungen zusammenfassen
 func changed(){
 if pending{return};pending=true
 DispatchQueue.main.asyncAfter(deadline:.now()+0.05){ [weak self] in
 guard let self else{return};self.pending=false
 self.tell("webState",["active":self.active,"tabs":self.tabs.map{["id":$0.id,"title":$0.view.title ?? "","url":$0.view.url?.absoluteString ?? "","loading":$0.view.isLoading,"back":$0.view.canGoBack,"forward":$0.view.canGoForward] as [String:Any]}] as [String:Any])
 }
 }
 func command(_ d:[String:String]){
 let url=URL(string:d["url"] ?? "").flatMap{["http","https"].contains($0.scheme?.lowercased() ?? "") ? $0:nil}
 switch d["cmd"] ?? ""{
 case "place":
 let n={(k:String) in Double(d[k] ?? "") ?? 0}
 shown=d["show"]=="1";frame=NSRect(x:n("x"),y:host.bounds.height-n("y")-n("h"),width:max(1,n("w")),height:max(1,n("h")));layout()
 case "new":open(url)
 case "go":if let url{if let v=current{v.load(URLRequest(url:url))}else{open(url)}}
 case "select":active=d["tab"] ?? "";layout();changed()
 case "close":close(d["tab"] ?? "")
 case "back":current?.goBack()
 case "forward":current?.goForward()
 case "reload":current?.reload()
 case "stop":current?.stopLoading()
 case "focus":if let v=current{v.window?.makeFirstResponder(v)}
 case "blocker":blocker=d["on"] != "0";apply();current?.reload()
 default:break
 }
 }
 func userContentController(_ c:WKUserContentController,didReceive m:WKScriptMessage){
 guard let d=m.body as? [String:Any],let path=d["path"] as? String,["/flash/add","/flash/addcrypted","/flash/addcrypted2"].contains(path),let f=d["fields"] as? [String:String] else{return}
 var ok=CharacterSet.alphanumerics;ok.insert(charactersIn:"-._~")
 var r=URLRequest(url:URL(string:"http://127.0.0.1:9666"+path)!);r.httpMethod="POST"
 r.setValue("application/x-www-form-urlencoded",forHTTPHeaderField:"Content-Type")
 if let p=d["page"] as? String{r.setValue(p,forHTTPHeaderField:"Referer")}
 r.setValue(cnlSecret,forHTTPHeaderField:"jd.randomnumber")
 r.httpBody=Data(f.map{($0.key.addingPercentEncoding(withAllowedCharacters:ok) ?? "")+"="+($0.value.addingPercentEncoding(withAllowedCharacters:ok) ?? "")}.joined(separator:"&").utf8)
 tell("webNote","Click’n’Load empfangen. Die Links kommen in den Linksammler.")
 Task{do{_=try await URLSession.shared.data(for:r)}catch{tell("webNote","Click’n’Load hat nicht geklappt: "+error.localizedDescription)}}
 }

 // ---- Popups: nur angeklickte Links öffnen einen neuen Tab
 private func site(_ u:URL?)->String{(u?.host ?? "").split(separator:".").suffix(2).joined(separator:".").lowercased()}
 func webView(_ w:WKWebView,createWebViewWith cfg:WKWebViewConfiguration,for a:WKNavigationAction,windowFeatures:WKWindowFeatures)->WKWebView?{
 let u=a.request.url
 if blocker,site(u)=="duckier.com"{return nil}
 if a.navigationType == .linkActivated || (site(u)==site(w.url) && !site(u).isEmpty){
 if tabs.count>=5{if let u{w.load(URLRequest(url:u))};return nil}
 return open(nil,cfg)
 }
 if let u,["http","https"].contains(u.scheme ?? ""){tell("webPopup",u.absoluteString)}
 return nil
 }
 func webViewDidClose(_ w:WKWebView){if let t=tabs.first(where:{$0.view===w}){close(t.id)}}
 func webView(_ w:WKWebView,decidePolicyFor a:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
 let s=a.request.url?.scheme?.lowercased() ?? ""
 if blocker,site(a.request.url)=="duckier.com",a.sourceFrame.request.url != nil,site(a.sourceFrame.request.url) != "duckier.com",!site(a.sourceFrame.request.url).isEmpty{return decisionHandler(.cancel)}
 if a.shouldPerformDownload{return decisionHandler(.download)}
 decisionHandler(["http","https","about","blob","data"].contains(s) ? .allow:.cancel)
 }
 func webView(_ w:WKWebView,decidePolicyFor r:WKNavigationResponse,decisionHandler:@escaping(WKNavigationResponsePolicy)->Void){
 let name=r.response.suggestedFilename ?? "",http=r.response as? HTTPURLResponse
 let attached=(http?.value(forHTTPHeaderField:"Content-Disposition") ?? "").lowercased().hasPrefix("attachment")
 if r.canShowMIMEType && !attached{return decisionHandler(.allow)}
 if name.range(of:"\\.(dlc|ccf|rsdf)$",options:[.regularExpression,.caseInsensitive]) != nil{return decisionHandler(.download)}
 decisionHandler(.cancel)
 if r.isForMainFrame,let u=r.response.url{tell("webFile",u.absoluteString)}
 }
 func webView(_ w:WKWebView,didFailProvisionalNavigation n:WKNavigation!,withError e:Error){
 let c=(e as NSError).code;if c==NSURLErrorCancelled || c==102 || c==104{return}
 tell("webNote","Seite lädt nicht: "+e.localizedDescription)
 }
 func webViewWebContentProcessDidTerminate(_ w:WKWebView){w.reload()}
 func webView(_ w:WKWebView,navigationAction:WKNavigationAction,didBecome d:WKDownload){d.delegate=self}
 func webView(_ w:WKWebView,navigationResponse:WKNavigationResponse,didBecome d:WKDownload){d.delegate=self}
 func download(_ d:WKDownload,decideDestinationUsing r:URLResponse,suggestedFilename n:String,completionHandler:@escaping(URL?)->Void){
 guard n.range(of:"\\.(dlc|ccf|rsdf)$",options:[.regularExpression,.caseInsensitive]) != nil else{
 if let u=r.url,["http","https"].contains(u.scheme ?? ""){tell("webFile",u.absoluteString)}
 return completionHandler(nil)
 }
 let dir=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString);try? fm.createDirectory(at:dir,withIntermediateDirectories:true)
 let u=dir.appendingPathComponent((n as NSString).lastPathComponent);files[ObjectIdentifier(d)]=u;completionHandler(u)
 }
 func downloadDidFinish(_ d:WKDownload){
 guard let u=files.removeValue(forKey:ObjectIdentifier(d)) else{return}
 if let data=try? Data(contentsOf:u){tell("container",[u.lastPathComponent,data.base64EncodedString()])}
 try? fm.removeItem(at:u.deletingLastPathComponent())
 }
 func download(_ d:WKDownload,didFailWithError e:Error,resumeData:Data?){if files.removeValue(forKey:ObjectIdentifier(d)) != nil{tell("webNote","Container ließ sich nicht laden: "+e.localizedDescription)}}
 // Hinweise von Webseiten als kurze Meldung statt als störendes Fenster
 func webView(_ w:WKWebView,runJavaScriptAlertPanelWithMessage m:String,initiatedByFrame f:WKFrameInfo,completionHandler:@escaping()->Void){tell("webNote",String(m.prefix(200)));completionHandler()}
 func webView(_ w:WKWebView,runJavaScriptConfirmPanelWithMessage m:String,initiatedByFrame f:WKFrameInfo,completionHandler:@escaping(Bool)->Void){
 let a=NSAlert();a.messageText=f.request.url?.host ?? "Webseite";a.informativeText=String(m.prefix(500));a.addButton(withTitle:"OK");a.addButton(withTitle:"Abbrechen");completionHandler(a.runModal() == .alertFirstButtonReturn)
 }
}
