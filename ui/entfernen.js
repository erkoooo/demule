// Entfernt gezielt die Duckier-Werbung auf Filecrypt: Popup beim Öffnen, Kasten neben dem
// Passwort, Banner über den Dateien und das Zwischenfenster vor Click'n'Load.
// Erkannt wird sie am Inhalt, weil die Seite ihre Klassennamen ständig wechselt.
(()=>{
 if(!/(^|\.)filecrypt\.[a-z]+$/.test(location.hostname)||window.__entfernen)return;window.__entfernen=true
 const WERBUNG=/duckier|all hosters\.|alle hoster\.|one price\.|ein preis\.|filecrypt (recommends|empfiehlt)|get premium|premium holen|3[.,]33\s*€/i
 const WEITER=/jdownloader|click.?n.?load|^\s*(continue|weiter|fortfahren)/i,SPAETER=/^\s*(later|später|nein danke|no thanks|not now|nicht jetzt|×|✕|close|schließen)\s*$/i
 const WICHTIG='input:not([type=hidden]),textarea,select,form,table,[onclick*="openLink"],[onclick*="DownloadDLC"],.g-recaptcha,.cf-turnstile'
 const text=e=>(e.textContent||'').replace(/\s+/g,' ').trim(),weg=e=>{e.style.setProperty('display','none','important');e.dataset.demuleWeg='1'}
 const sicht=e=>e.isConnected&&!e.closest('[data-demule-weg]')&&e.getClientRects().length>0
 const hoch=e=>e.parentElement||(e.getRootNode().host||null)
 const knoepfe=e=>[...e.querySelectorAll('button,a,[role=button],input[type=button],input[type=submit]')]
 const geklickt=new WeakSet()
 const frei=()=>{for(const e of [document.documentElement,document.body])if(e&&/hidden|clip/.test(getComputedStyle(e).overflowY))e.style.setProperty('overflow','auto','important')}
 function treffer(wurzel){
  const aus=new Set(),w=document.createTreeWalker(wurzel,NodeFilter.SHOW_TEXT)
  for(let n;(n=w.nextNode());){const p=n.parentElement;if(p&&!/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(p.tagName)&&WERBUNG.test(n.data))aus.add(p)}
  for(const e of wurzel.querySelectorAll('a[href*="duckier" i],img[src*="duckier" i],img[alt*="duckier" i],iframe[src*="duckier" i],[class*="duckier" i],[id*="duckier" i]'))aus.add(e)
  return aus
 }
 function raeumen(e){
  if(!sicht(e))return
  // Fenster über der Seite?
  let schicht=null;for(let x=e;x&&x!==document.body&&x!==document.documentElement;x=hoch(x))if(x.tagName==='DIALOG'||getComputedStyle(x).position==='fixed')schicht=x
  if(schicht){
   if(geklickt.has(schicht)&&schicht.dataset.demuleWarten)return
   const k=knoepfe(schicht).concat(schicht.shadowRoot?knoepfe(schicht.shadowRoot):[]),name=b=>text(b)||b.value||b.getAttribute('aria-label')||''
   const in_=e.getRootNode()!==document?knoepfe(e.getRootNode()):[],alle=[...new Set([...k,...in_])].filter(b=>!/premium/i.test(name(b)))
   const weiter=alle.find(b=>WEITER.test(name(b))),spaeter=alle.find(b=>SPAETER.test(name(b))),knopf=weiter||spaeter
   if(knopf&&!geklickt.has(schicht)){
    geklickt.add(schicht);schicht.dataset.demuleWarten='1';schicht.style.setProperty('opacity','0','important');knopf.click()
    setTimeout(()=>{delete schicht.dataset.demuleWarten;schicht.style.removeProperty('opacity');if(!sicht(schicht)){geklickt.delete(schicht);frei();return}
     if(!weiter){weg(schicht);frei()} // Zwischenfenster vor Click'n'Load nie einfach verstecken, sonst ginge der Knopf nicht mehr
    },700);return
   }
   if(!weiter&&!schicht.querySelector(WICHTIG)){weg(schicht);frei()}
   return
  }
  // Kasten in der Seite: so weit nach oben, wie nur Werbung darin steckt
  let kasten=e;for(let p=hoch(e);p&&p!==document.body&&p!==document.documentElement;p=hoch(p)){
   if(p.matches(WICHTIG)||p.querySelector(WICHTIG)||p.querySelector('h1,h2')&&!WERBUNG.test(text(p.querySelector('h1,h2')))||text(p).length>420||/high-speed|click.?n.?load|\bdlc\b/i.test(text(p)))break
   kasten=p
  }
  if(!kasten.matches(WICHTIG))weg(kasten)
 }
 const wurzeln=new Set([document]);let uhr=0
 const lauf=()=>{uhr=0;for(const w of wurzeln)try{if(w===document||w.host.isConnected)for(const e of treffer(w===document?document.documentElement:w))raeumen(e)}catch{}}
 const bald=()=>{if(!uhr)uhr=setTimeout(lauf,60)},WACHE={childList:true,subtree:true,attributes:true,attributeFilter:['class','style','open','hidden']}
 const wache=new MutationObserver(bald)
 const alt=Element.prototype.attachShadow;Element.prototype.attachShadow=function(o){const r=alt.call(this,o);wurzeln.add(r);wache.observe(r,WACHE);bald();return r}
 wache.observe(document,WACHE);bald()
})()
