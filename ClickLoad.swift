import Foundation
#if canImport(CommonCrypto)
import CommonCrypto
import JavaScriptCore
#endif

// Click'n'Load: kleiner Empfänger auf 127.0.0.1:9666, nur von diesem Mac erreichbar.
// DLC: Inhalt geht an dcrypt.it, zurück kommt die Linkliste.

func webLinks(_ text:String)->[String]{
 var seen=Set<String>()
 return text.components(separatedBy:.whitespacesAndNewlines).filter{
  let l=$0.lowercased()
  return (l.hasPrefix("http://") || l.hasPrefix("https://")) && seen.insert($0).inserted
 }
}
func formFields(_ body:String)->[String:String]{
 var out=[String:String]()
 for part in body.split(separator:"&"){
  let kv=part.split(separator:"=",maxSplits:1,omittingEmptySubsequences:false).map{
   $0.replacingOccurrences(of:"+",with:" ").removingPercentEncoding ?? ""
  }
  if kv.count==2{out[kv[0]]=kv[1]}
 }
 return out
}
func hexBytes(_ s:String)->[UInt8]?{
 let c=Array(s.utf8)
 guard c.count==32 else{return nil}
 var out=[UInt8]()
 for i in stride(from:0,to:32,by:2){
  guard let b=UInt8(String(decoding:c[i...i+1],as:UTF8.self),radix:16) else{return nil}
  out.append(b)
 }
 return out
}
// jk ist meist  function f(){ return '…32 Hex-Zeichen…';}
func clickKey(_ jk:String)->[UInt8]?{
 if let r=jk.range(of:"return\\s*\\(?\\s*['\"][0-9a-fA-F]{32}['\"]",options:.regularExpression){
  return hexBytes(String(jk[r].dropLast().suffix(32)))
 }
 #if canImport(JavaScriptCore)
 // Manche Seiten rechnen den Schlüssel aus. Läuft ohne Zugriff auf Dateien oder Netz.
 if let ctx=JSContext(),let v=ctx.evaluateScript(jk+"\n;f()"),v.isString{return hexBytes(v.toString())}
 #endif
 return nil
}
func clickDecrypt(_ crypted:String,_ jk:String)->[String]?{
 guard let key=clickKey(jk),
       let data=Data(base64Encoded:crypted.replacingOccurrences(of:" ",with:"+"),options:.ignoreUnknownCharacters),
       !data.isEmpty,data.count%16==0 else{return nil}
 #if canImport(CommonCrypto)
 var out=[UInt8](repeating:0,count:data.count),n=0
 let input=[UInt8](data),room=out.count
 // AES-128-CBC, Schlüssel und IV sind gleich, kein Padding
 guard CCCrypt(CCOperation(kCCDecrypt),CCAlgorithm(kCCAlgorithmAES),0,key,key.count,key,input,input.count,&out,room,&n)==kCCSuccess else{return nil}
 let links=webLinks(String(decoding:out.prefix(n).filter{$0 >= 9},as:UTF8.self))
 return links.isEmpty ? nil:links
 #else
 _=key
 return nil
 #endif
}
enum ClickResult:Equatable,Sendable{case links([String]),dlc(String),failed(String)}
func clickResult(_ path:String,_ f:[String:String])->ClickResult?{
 switch path{
 case "/flash/add":
  let links=webLinks(f["urls"] ?? "")
  return links.isEmpty ? .failed("Click’n’Load: keine Links erhalten."):.links(links)
 case "/flash/addcrypted2":
  guard let links=clickDecrypt(f["crypted"] ?? "",f["jk"] ?? "") else{return .failed("Click’n’Load: Links konnten nicht entschlüsselt werden.")}
  return .links(links)
 case "/flash/addcrypted":
  return .dlc((f["crypted"] ?? "").replacingOccurrences(of:" ",with:"+"))
 default:return nil
 }
}

func dlcRequest(_ content:String)->URLRequest{
 var r=URLRequest(url:URL(string:"http://dcrypt.it/decrypt/paste")!)
 r.timeoutInterval=30
 r.httpMethod="POST"
 r.setValue("application/x-www-form-urlencoded",forHTTPHeaderField:"Content-Type")
 let clean=content.trimmingCharacters(in:.whitespacesAndNewlines)
 r.httpBody=Data(("content="+(clean.addingPercentEncoding(withAllowedCharacters:.alphanumerics) ?? "")).utf8)
 return r
}
func dlcLinks(_ data:Data)->[String]{
 let text=String(decoding:data,as:UTF8.self).replacingOccurrences(of:"</?textarea>",with:"",options:.regularExpression)
 guard let m=(try? JSONSerialization.jsonObject(with:Data(text.utf8))) as? [String:Any],
       let ok=m["success"] as? [String:Any],let links=ok["links"] as? [String] else{return []}
 return webLinks(links.joined(separator:"\n"))
}

final class ClickServer:@unchecked Sendable{
 private let onResult:@Sendable(ClickResult)->Void
 init(_ onResult:@escaping @Sendable(ClickResult)->Void){self.onResult=onResult}
 func start(port:UInt16=9666)->Bool{
 #if canImport(Darwin)
  let fd=socket(AF_INET,SOCK_STREAM,0)
 #else
  let fd=socket(AF_INET,Int32(SOCK_STREAM.rawValue),0)
 #endif
  guard fd>=0 else{return false}
  var on:Int32=1
  setsockopt(fd,SOL_SOCKET,SO_REUSEADDR,&on,socklen_t(MemoryLayout<Int32>.size))
  _=fcntl(fd,F_SETFD,FD_CLOEXEC)
  var a=sockaddr_in()
  a.sin_family=sa_family_t(AF_INET);a.sin_port=port.bigEndian;a.sin_addr.s_addr=inet_addr("127.0.0.1")
  let ok=withUnsafePointer(to:&a){$0.withMemoryRebound(to:sockaddr.self,capacity:1){bind(fd,$0,socklen_t(MemoryLayout<sockaddr_in>.size))}}
  guard ok==0,listen(fd,16)==0 else{close(fd);return false}
  Thread.detachNewThread{[self] in
   while true{
    let c=accept(fd,nil,nil)
    if c<0{if errno != EINTR && errno != ECONNABORTED{usleep(200_000)};continue}
    DispatchQueue.global(qos:.userInitiated).async{self.serve(c)}
   }
  }
  return true
 }
 private func serve(_ c:Int32){
  defer{close(c)}
  _=fcntl(c,F_SETFD,FD_CLOEXEC)
  var t=timeval(tv_sec:5,tv_usec:0)
  setsockopt(c,SOL_SOCKET,SO_RCVTIMEO,&t,socklen_t(MemoryLayout<timeval>.size))
  #if canImport(Darwin)
  var on:Int32=1
  setsockopt(c,SOL_SOCKET,SO_NOSIGPIPE,&on,socklen_t(MemoryLayout<Int32>.size))
  #endif
  let limit=8_000_000
  var data=Data()
  func more()->Bool{
   var buf=[UInt8](repeating:0,count:65536)
   let n=recv(c,&buf,65536,0)
   if n<=0{return false}
   data.append(contentsOf:buf[0..<n]);return data.count<=limit
  }
  var found:Range<Data.Index>?
  while true{
   found=data.range(of:Data("\r\n\r\n".utf8))
   if found != nil || !more(){break}
  }
  guard let end=found else{return}
  let lines=String(decoding:data[..<end.lowerBound],as:UTF8.self).components(separatedBy:"\r\n")
  let first=lines[0].split(separator:" ")
  guard first.count>=2 else{return}
  var head=[String:String]()
  for l in lines.dropFirst(){if let i=l.firstIndex(of:":"){head[l[..<i].lowercased()]=l[l.index(after:i)...].trimmingCharacters(in:.whitespaces)}}
  let host=(head["host"] ?? "").lowercased().components(separatedBy:":")[0]
  guard host=="127.0.0.1" || host=="localhost" else{return reply(c,"403 Forbidden","")}
  let method=String(first[0]),path=first[1].components(separatedBy:"?")[0]
  if method=="OPTIONS"{return reply(c,"200 OK","")}
  if method=="GET"{
   switch path{
   case "/jdcheck.js":return reply(c,"200 OK","jdownloader=true;\nvar version='43307';\n","application/javascript")
   case "/flash","/flash/","/":return reply(c,"200 OK","JDownloader\r\n")
   default:return reply(c,"404 Not Found","")
   }
  }
  guard method=="POST",let size=Int(head["content-length"] ?? ""),size>=0,size<limit else{return reply(c,"400 Bad Request","")}
  if head["expect"]?.lowercased()=="100-continue"{write(c,Data("HTTP/1.1 100 Continue\r\n\r\n".utf8))}
  while data.count-end.upperBound<size{if !more(){return}}
  let body=String(decoding:data[end.upperBound..<(end.upperBound+size)],as:UTF8.self)
  guard let result=clickResult(path,formFields(body)) else{return reply(c,"404 Not Found","")}
  if case .failed=result{reply(c,"500 Internal Server Error","failed\r\n")}else{reply(c,"200 OK","success\r\n")}
  onResult(result)
 }
 private func write(_ c:Int32,_ d:Data){
  let b=[UInt8](d);var i=0
  while i<b.count{
   let n=b[i...].withUnsafeBytes{send(c,$0.baseAddress,$0.count,0)}
   if n<=0{return}
   i+=n
  }
 }
 private func reply(_ c:Int32,_ status:String,_ body:String,_ type:String="text/plain"){
  let head=["HTTP/1.1 "+status,"Content-Type: "+type+"; charset=utf-8","Content-Length: "+String(body.utf8.count),
   "Access-Control-Allow-Origin: *","Access-Control-Allow-Methods: GET, POST, OPTIONS","Access-Control-Allow-Headers: *",
   "Access-Control-Allow-Private-Network: true","Connection: close","",""].joined(separator:"\r\n")
  write(c,Data((head+body).utf8))
 }
}
