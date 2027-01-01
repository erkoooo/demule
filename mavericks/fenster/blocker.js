// Werbeblocker: dieselben Listen wie uBlock Origin, gerechnet von Ghostery Adblocker (MPL 2.0)
import {FiltersEngine,Request} from '@ghostery/adblocker'
const ART={main_frame:'main_frame',sub_frame:'sub_frame',stylesheet:'stylesheet',script:'script',image:'image',font:'font',object:'object',xmlhttprequest:'xhr',ping:'ping',media:'media',websocket:'websocket',csp_report:'csp_report',other:'other'}
let engine=null,eigen='';fetch('entfernen.js').then(r=>r.text()).then(t=>{eigen=t})
const anfrage=(url,von,type)=>Request.fromRawDetails({url,sourceUrl:von||url,type})
const ort=u=>{const r=Request.fromRawDetails({url:u,sourceUrl:u,type:'main_frame'});return {url:u,hostname:r.hostname,domain:r.domain}}
const B=window.blocker={an:true,zahl:0,
 darf(u,von,art){if(!engine||!B.an||!/^https?:/.test(u))return true;return !engine.match(anfrage(u,von,'document')).match||art!=='popup'},
 netz(d,t){
  if(!engine||!B.an)return
  if(d.type==='main_frame'){if(/^https?:\/\/([^/]+\.)?duckier\.com\//i.test(d.url)&&!B.selbst)return {cancel:true};B.skripte(t.v,d.url);return}
  const {match,redirect}=engine.match(anfrage(d.url,d.initiator&&d.initiator!=='null'?d.initiator:t.url,ART[d.type]||'other'))
  if(redirect)return {redirectUrl:redirect.dataUrl}
  if(match){B.zahl++;return {cancel:true}}
 },
 // Gegenmittel müssen vor den Skripten der Seite laufen
 skripte(v,url){
  let code='';try{const c=engine.getCosmeticsFilters({...ort(url),getBaseRules:false,getInjectionRules:true,getExtendedRules:false,getRulesFromDOM:false,getRulesFromHostname:false});code=c.scripts.map(s=>'try{'+s+'\n}catch(e){}').join('\n')}catch(e){console.error(e)}
  if(/(^|\.)filecrypt\.[a-z]+$/.test(ort(url).hostname))code=eigen+'\n'+code
  const js='('+((c,h)=>{if(location.hostname!==h||!c)return;const s=document.createElement('script');s.textContent=c;(document.head||document.documentElement).append(s);s.remove()})+')('+JSON.stringify(code)+','+JSON.stringify(ort(url).hostname)+')'
  v.addContentScripts([{name:'gegenmittel',matches:['<all_urls>'],all_frames:false,run_at:'document_start',js:{code:js}}])
 },
 stil(v,url){
  if(!engine||!B.an||!/^https?:/.test(url))return
  const c=engine.getCosmeticsFilters({...ort(url),getBaseRules:true,getInjectionRules:false,getExtendedRules:false,getRulesFromDOM:false});if(c.styles)v.insertCSS({code:c.styles,runAt:'document_start'},()=>void chrome.runtime.lastError)
 },
 nach(v,t){
  if(!engine||!B.an||!/^https?:/.test(t.url)||!v.isConnected)return
  const code="(()=>{const c=new Set,i=new Set,h=new Set;for(const e of document.querySelectorAll('[class],[id],a[href]')){for(const x of e.classList)c.add(x);if(e.id)i.add(e.id);if(e.href&&typeof e.href==='string')h.add(e.getAttribute('href'))}return [[...c].slice(0,6000),[...i].slice(0,4000),[...h].slice(0,3000),location.href]})()"
  try{v.executeScript({code},r=>{
   void chrome.runtime.lastError;if(!r||!r[0])return;const [classes,ids,hrefs,url]=r[0],s=engine.getCosmeticsFilters({...ort(url),classes,ids,hrefs,getBaseRules:false,getInjectionRules:false,getExtendedRules:false,getRulesFromHostname:false}).styles
   if(s&&s!==t.klassen){t.klassen=s;v.insertCSS({code:s},()=>void chrome.runtime.lastError)}
  })}catch{}
 }
}
const lager=n=>new Promise(r=>chrome.storage.local.get(n,r))
async function laden(){
 const jetzt=Date.now(),alt=await lager(['listen','stand','bau']);let ok=false
 const nimm=b=>{engine=FiltersEngine.deserialize(b);ok=true}
 if(alt.listen&&alt.bau===DEMULE.bau)try{nimm(Uint8Array.from(atob(alt.listen),c=>c.charCodeAt(0)))}catch{}
 if(!ok)try{nimm(new Uint8Array(await (await fetch('listen.bin')).arrayBuffer()))}catch(e){console.error(e)}
 blockerState({lists:ok?1:0,text:ok?'Werbeblocker ist scharf.':'Werbeblocker konnte nicht geladen werden.'})
 if(alt.bau===DEMULE.bau&&jetzt-(alt.stand||0)<4*864e5)return
 // Leise auffrischen, nebenher gerechnet
 setTimeout(()=>{const w=new Worker('arbeiter.js');w.onmessage=e=>{w.terminate();if(!e.data.byteLength)return;try{engine=FiltersEngine.deserialize(new Uint8Array(e.data))}catch{return}
  const u=new Uint8Array(e.data);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));chrome.storage.local.set({listen:btoa(s),stand:jetzt,bau:DEMULE.bau});blockerState({lists:1,text:'Werbeblocker aufgefrischt.'})}},20000)
}
laden()
