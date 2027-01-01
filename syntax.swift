import JavaScriptCore
import Foundation
let text=try String(contentsOfFile:"index.html",encoding:.utf8).components(separatedBy:"<script>")[1].components(separatedBy:"</script>")[0]
let ctx=JSContext()!
ctx.exceptionHandler={_,v in print(v!);exit(1)}
ctx.evaluateScript("(function(){"+text+"})")
print("JS OK")
ctx.evaluateScript("""
class Element {
 setAttribute(){} replaceChildren(){} get children(){return this.childNodes} constructor(){this.style={};this.value="Alle";this.cells=[];this.childNodes=[];this.classList={remove(){}}}
 insertAdjacentHTML(){} append(v){this.childNodes.push(v)}
 insertRow(){return new Element()} insertCell(){this.cells.push(new Element())}
 remove(){} showModal(){this.open=true} close(){this.open=false} focus(){}
}
const elements={}
function elem(k){return elements[k]??(elements[k]=new Element())}
const document={body:{dataset:{style:"xp"}},getElementById:elem,createElement:()=>new Element(),querySelector:elem,addEventListener(){}}
function setInterval(){}
const sent=[];const window={webkit:{messageHandlers:{app:{postMessage(x){sent.push(x)}}}}};class URL{constructor(s){this.href=s;this.protocol="https:";this.hostname=s.split("/")[2];this.pathname="/watch"}}
"""+String("\n")+text+"""
;
function check(ok){if(!ok)throw Error("Fehler")}
check(elem("nav").childNodes.length===12)
for(let style of ['vista','platinum','aqua','xp']){
 setFrame(style);check(document.body.dataset.style===style&&sent.at(-1).action==='frame'&&sent.at(-1).style===style)
}
setFrame("invalid");check(document.body.dataset.style==="xp")
elem("links").value="https://filecrypt.cc/Container/1.html";beginJobs()
check(jobs.size===0&&sent.at(-1).action!=="start"&&elem("hint").textContent.startsWith("FileCrypt"))
elem("links").value="";importLinks(["https://host.test/a","https://host.test/b"]);check(elem("links").value==="https://host.test/a\\nhttps://host.test/b"&&elem("dlg").open)
elem("dlg").close();elem("links").value=""
elem("key").value="";popup('Video');check(elem('dlg').open)
popup('Konten');check(!elem('accounts').hidden)
receive("1","Lädt …",42,"test.mp4",2048,"Video")
setPaused(1,true);check(elem('active').textContent==='Aktiv 0')
setPaused(1,false);check(elem('active').textContent==='Aktiv 1')
receive("1","Fertig",100,"test.mp4",4096)
clearDone();check(jobs.size===0)
elem("links").value="[https://www.youtube.com/watch?v=mOaiVbDQfFA](https://www.youtube.com/watch?v=mOaiVbDQfFA)";beginJobs();check(sent[sent.length-1].mode==="Video"&&sent[sent.length-1].url==="https://www.youtube.com/watch?v=mOaiVbDQfFA"&&jobs.size===1)
""")
print("UI logic OK")
