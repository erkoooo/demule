// Verbindet die Oberfläche mit dem Kern von deMule (lokal, mit geheimem Schlüssel)
document.body.dataset.style=DEMULE.style
const KERN='http://127.0.0.1:'+DEMULE.port+'/',KOPF={'X-Demule':DEMULE.token,'X-Wer':'ui'}
let post=[],unterwegs=false
async function raus(){
 if(unterwegs)return;unterwegs=true
 while(post.length){const l=post.splice(0);for(let n=0;n<5;n++)try{const r=await fetch(KERN,{method:'POST',headers:KOPF,body:JSON.stringify(l)});if(r.ok)break}catch(e){await new Promise(r=>setTimeout(r,200))}}
 unterwegs=false
}
const fenster=()=>chrome.app.window.current(),vorOrt={
 web:d=>seiten.befehl(d),min:()=>fenster().minimize(),
 zoom:()=>fenster().isMaximized()?fenster().restore():fenster().maximize(),
 drag:()=>{ // selbst schieben, damit der Doppelklick auf die Leiste ankommt
  const e=window.event;if(!e||e.button||fenster().isMaximized())return
  const b=fenster().outerBounds,x=b.left-e.screenX,y=b.top-e.screenY,zug=m=>{if(!(m.buttons&1))return los();b.setPosition(Math.round(m.screenX+x),Math.max(0,Math.round(m.screenY+y)))},los=()=>{removeEventListener('mousemove',zug,true);removeEventListener('mouseup',los,true)}
  addEventListener('mousemove',zug,true);addEventListener('mouseup',los,true)
 },
 // Ganz versteckte Fenster beendet Chromium. Darum wandert es nur weit aus dem Bild und läuft dort weiter
 weg:()=>{const b=fenster().outerBounds;if(vorOrt.platz)return;vorOrt.platz=[b.left,b.top];vorOrt.seit=Date.now();b.setPosition(-16000,-16000)},
 klein:d=>{const w=fenster(),b=w.innerBounds;if(d.on==='1'){vorOrt.gross={left:b.left,top:b.top,width:b.width,height:b.height};b.setMinimumSize(200,60);b.setSize(270,68);w.outerBounds.setPosition(screen.availLeft+screen.availWidth-286,screen.availTop+screen.availHeight-84);w.setAlwaysOnTop(true)}else{w.setAlwaysOnTop(false);const g=vorOrt.gross;if(g){b.setSize(g.width,g.height);b.setPosition(g.left,g.top)}b.setMinimumSize(856,440)}},
 front:()=>{if(vorOrt.platz){fenster().outerBounds.setPosition(...vorOrt.platz);vorOrt.platz=null}fenster().show(true);fenster().focus()}
}
// Klick aufs Dock-Symbol holt es auch zurück
addEventListener('focus',()=>{if(vorOrt.platz&&Date.now()-vorOrt.seit>1500)vorOrt.front()})
window.webkit={messageHandlers:{app:{postMessage:d=>{if(d.action in vorOrt){vorOrt[d.action](d);if(d.action!=='web'||d.cmd!=='blocker')return}post.push(d);raus()}}}}
// Antworten des Kerns abholen
;(async()=>{let fertig=0;for(let n=0;;){
 const halt=new AbortController(),uhr=setTimeout(()=>halt.abort(),30000)
 try{const r=await fetch(KERN,{headers:{...KOPF,'X-Fertig':String(fertig)},signal:halt.signal,cache:'no-store'});if(r.status!==200)throw 0;const l=await r.json();n=0
  for(const c of l)if(c.id>fertig){fertig=c.id;try{if(c.fn==='vorn')vorOrt.front();else if(c.fn==='verstecken')vorOrt.weg();else if(c.fn==='zumachen')window.close();else if(c.fn==='pruefen'&&window.pruefen)pruefen(c.value);else if(typeof window[c.fn]==='function')window[c.fn](c.value)}catch(e){console.error(c.fn,e)}}
 }catch(e){if(++n>40)return window.close();await new Promise(r=>setTimeout(r,300))}finally{clearTimeout(uhr)}
}})()
