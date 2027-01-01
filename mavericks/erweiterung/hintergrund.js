const B='http://127.0.0.1:'+DEMULE.port+'/',H={'X-Demule':DEMULE.token,'X-Wer':DEMULE.wer}
const sage=m=>fetch(B,{method:'POST',headers:H,body:JSON.stringify(m)}).catch(()=>{})
const warte=ms=>new Promise(r=>setTimeout(r,ms))
if(DEMULE.wer==='yt'){
 // Anmeldefenster: sobald YouTube die Sitzung gesetzt hat, an deMule übergeben
 const lesen=async()=>(await Promise.all(['youtube.com','google.com'].map(domain=>new Promise(r=>chrome.cookies.getAll({domain},r))))).flat()
 let uhr=0;const fertig=l=>l.some(c=>c.name==='LOGIN_INFO')&&l.some(c=>c.name==='SAPISID')
 chrome.cookies.onChanged.addListener(c=>{if(/youtube|google/.test(c.cookie.domain)){clearTimeout(uhr);uhr=setTimeout(async()=>{const l=await lesen();if(fertig(l))sage({kekse:l})},1500)}})
 chrome.windows.onRemoved.addListener(()=>chrome.windows.getAll({},w=>{if(!w.length)sage({kekse:'zu'})}))
 setTimeout(()=>chrome.windows.getAll({},async w=>{if(w.length)return;try{await fetch('https://www.youtube.com/',{credentials:'include'})}catch(e){return}await warte(2000);sage({kekse:await lesen()})}),3000)
}else{
 let uhr=0
 const stand=()=>{clearTimeout(uhr);uhr=setTimeout(()=>chrome.tabs.query({},t=>chrome.windows.getLastFocused({},f=>{void chrome.runtime.lastError
  const on=t.find(x=>x.active&&f&&x.windowId===f.id)||t.find(x=>x.active)
  sage({state:{active:on?String(on.id):'',tabs:t.map(x=>({id:String(x.id),title:x.title||'',url:/^https?:/.test(x.url||x.pendingUrl||'')?x.url||x.pendingUrl:'',loading:x.status==='loading',back:true,forward:true}))}})
 })),80)}
 for(const e of ['onCreated','onUpdated','onRemoved','onActivated','onMoved'])chrome.tabs[e].addListener(stand)
 chrome.windows.onFocusChanged.addListener(stand);stand()
 chrome.tabs.onCreated.addListener(t=>chrome.tabs.query({},l=>{if(l.length>5){chrome.tabs.remove(t.id);sage({note:'Mehr als fünf Tabs gibt es nicht. Einen schließen.'})}}))
 // Downloads gehören in deMule
 chrome.downloads.onDeterminingFilename.addListener((d,weiter)=>{
  const u=d.finalUrl||d.url,box=/\.(dlc|ccf|rsdf)$/i.test(d.filename)
  if(!/^https?:/.test(u)&&!box){weiter();return}
  weiter();chrome.downloads.cancel(d.id,()=>{void chrome.runtime.lastError;chrome.downloads.erase({id:d.id})})
  if(!box)return sage({file:u})
  fetch(u,{credentials:'include'}).then(r=>r.blob()).then(b=>{const f=new FileReader();f.onload=()=>sage({container:[d.filename.split('/').pop(),String(f.result).split(',').pop()]});f.readAsDataURL(b)}).catch(()=>sage({note:'Container ließ sich nicht laden.'}))
 })
 const tab=f=>chrome.tabs.query({active:true,lastFocusedWindow:true},t=>t[0]?f(t[0]):chrome.tabs.query({active:true},l=>l[0]&&f(l[0])))
 const vorne=id=>chrome.windows.update(id,{focused:true})
 window.befehl=c=>{
  const id=Number(c.tab)
  if(c.cmd==='new')chrome.windows.getAll({windowTypes:['normal']},w=>w.length?chrome.tabs.create({url:c.url},t=>{if(t)vorne(t.windowId)}):chrome.windows.create({url:c.url,focused:true}))
  else if(c.cmd==='go')tab(t=>{chrome.tabs.update(t.id,{url:c.url},()=>{const e=chrome.runtime.lastError;if(e){sage({fehler:'go: '+e.message});chrome.tabs.create({url:c.url})}});vorne(t.windowId)})
  else if(c.cmd==='select')chrome.tabs.update(id,{active:true},t=>{if(t)vorne(t.windowId)})
  else if(c.cmd==='close')chrome.tabs.remove(id,()=>void chrome.runtime.lastError)
  else if(c.cmd==='focus')tab(t=>vorne(t.windowId))
  else if(c.cmd==='reload')tab(t=>chrome.tabs.reload(t.id))
  else if(c.cmd==='back'||c.cmd==='forward')tab(t=>chrome.tabs[c.cmd==='back'?'goBack':'goForward'](t.id,()=>void chrome.runtime.lastError))
  else if(c.cmd==='stop')tab(t=>chrome.tabs.executeScript(t.id,{code:'window.stop()'},()=>void chrome.runtime.lastError))
 }
}
// Aufträge von deMule abholen. Jeder wird bestätigt, damit keiner verloren geht.
;(async()=>{let fertig=0;for(let n=0;;){
 const halt=new AbortController(),uhr=setTimeout(()=>halt.abort(),30000)
 try{const r=await fetch(B,{headers:{...H,'X-Fertig':String(fertig)},signal:halt.signal,cache:'no-store'});if(r.status!==200)throw 0;const l=await r.json();n=0
  for(const c of l)if(c.id>fertig){fertig=c.id;if(window.befehl)try{befehl(c)}catch(e){sage({fehler:c.cmd+': '+e.message})}}
 }catch(e){if(++n>40)break;await warte(500)}finally{clearTimeout(uhr)}
}})()
