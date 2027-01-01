// Der Browser im deMule-Fenster: höchstens fünf Tabs, Werbeblocker, Popup-Sperre
const seiten=(()=>{
 const tabs=[];let aktiv='',nummer=0,platz={show:'0'},uhr=0
 const web=u=>/^https?:\/\//i.test(u||''),jetzt=()=>tabs.find(t=>t.id===aktiv),BOX=/\.(dlc|ccf|rsdf)$/i
 const stelle=u=>{try{return new URL(u).hostname.split('.').slice(-2).join('.')}catch{return ''}}
 const melden=()=>{clearTimeout(uhr);uhr=setTimeout(()=>webState({active:aktiv,tabs:tabs.map(t=>({id:t.id,title:t.title,url:web(t.url)?t.url:'',loading:t.loading,back:t.v.canGoBack&&t.v.canGoBack(),forward:t.v.canGoForward&&t.v.canGoForward()}))}),50)}
 function legen(){for(const t of tabs){
  const on=platz.show==='1'&&t.id===aktiv,s=t.v.style // nicht ausblenden, sonst lädt die Seite darin neu
  s.left=on?platz.x+'px':'-9999px';s.top=on?platz.y+'px':'0';if(Number(platz.w)>1){s.width=platz.w+'px';s.height=platz.h+'px'}
 }}
 function neu(url,anhang){
  if(tabs.length>=5){webNote('Mehr als fünf Tabs gibt es nicht. Einen schließen.');return null}
  const v=document.createElement('webview'),t={id:String(++nummer),v,title:'',url:url||'',loading:true};v.partition='persist:web';v.className='seite'
  v.setAttribute('allowtransparency','off');tabs.push(t);aktiv=t.id;horchen(t);document.body.append(v);if(anhang)anhang.attach(v);else v.src=url;legen();melden();return t
 }
 function zu(id){const n=tabs.findIndex(t=>t.id===id);if(n<0)return;const [t]=tabs.splice(n,1);t.v.remove();if(aktiv===id)aktiv=tabs.length?tabs[Math.min(n,tabs.length-1)].id:'';legen();melden()}
 const lauf=(v,code,f,alle)=>{try{v.executeScript({code,allFrames:!!alle,runAt:'document_start'},r=>{void chrome.runtime.lastError;f&&f(r||[])})}catch{f&&f([])}}
 function horchen(t){
  const v=t.v,an=(e,f)=>v.addEventListener(e,f)
  // Merken, welcher Link wirklich angeklickt wurde
  v.addContentScripts([{name:'klick',matches:['<all_urls>'],all_frames:true,run_at:'document_start',js:{code:"addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');window.__demule=a&&e.isTrusted?[a.href,Date.now()]:null},true)"}},{name:'duckier',matches:['*://*.filecrypt.cc/*','*://*.filecrypt.co/*','*://*.filecrypt.to/*'],all_frames:true,run_at:'document_start',js:{files:['entfernen.js']}}])
  an('loadstart',e=>{if(e.isTopLevel){t.loading=true;t.url=e.url;melden()}})
  an('loadcommit',e=>{if(!e.isTopLevel)return;t.url=t.fest=e.url;t.title='';t.klassen=null;blocker.stil(v,e.url);melden()})
  an('contentload',()=>{lauf(v,'document.title',r=>{t.title=r[0]||'';melden()});blocker.nach(v,t)})
  an('loadstop',()=>{t.loading=false;lauf(v,'document.title',r=>{t.title=r[0]||'';melden()});for(const n of [200,1200,3500,8000])setTimeout(()=>blocker.nach(v,t),n);melden()})
  an('loadabort',e=>{if(e.isTopLevel){t.loading=false;t.url=t.fest||t.url;melden()}if(e.isTopLevel&&!/ABORTED|BLOCKED_BY_CLIENT/.test(e.reason))webNote('Seite lädt nicht: '+e.reason)})
  an('exit',e=>{if(e.reason!=='normal')v.reload()});an('close',()=>zu(t.id))
  an('newwindow',e=>{
   const u=e.targetUrl;e.preventDefault()
   lauf(v,'window.__demule',r=>{
    const klick=r.some(k=>k&&Date.now()-k[1]<2500&&k[0]===u)
    if(!blocker.darf(u,t.url,'popup')){e.window.discard();if(typeof stats==='object')stats.popups++;return webNote('Popup von '+stelle(u)+' verscheucht.')}
    if(klick||stelle(u)&&stelle(u)===stelle(t.url)||u==='about:blank'&&false){if(tabs.length>=5){e.window.discard();if(web(u))v.src=u;return}neu(u,e.window);return}
    e.window.discard();if(web(u))webPopup(u)
   },true)
  })
  an('permissionrequest',e=>{
   if(e.permission!=='download'){if(e.permission==='fullscreen')e.request.allow();else e.request.deny();return}
   const u=e.request.url;e.request.deny()
   if(!BOX.test(u.split(/[?#]/)[0])){if(web(u))webFile(u);return}
   lauf(v,'window.__box=0;fetch('+JSON.stringify(u)+",{credentials:'include'}).then(r=>r.blob()).then(b=>{const f=new FileReader();f.onload=()=>{window.__box=String(f.result).split(',').pop()};f.readAsDataURL(b)}).catch(()=>{window.__box=-1});0")
   let n=0;const warten=setInterval(()=>lauf(v,'window.__box',r=>{if(typeof r[0]==='string'){clearInterval(warten);post.push({action:'behaelter',name:decodeURIComponent(u.split(/[?#]/)[0].split('/').pop()),data:r[0]});raus()}else if(r[0]===-1||++n>60){clearInterval(warten);webNote('Container ließ sich nicht laden.')}}),250)
  })
  an('dialog',e=>{
   if(e.messageType!=='confirm'){webNote(String(e.messageText).slice(0,200));return}
   e.preventDefault();const d=e.dialog;ask({title:stelle(t.url)||'Webseite',text:String(e.messageText).slice(0,500),ok:'OK'}).then(a=>a?d.ok():d.cancel())
  })
  // Click'n'Load aus dem eigenen Browser: geht ohne Nachfrage an den Motor
  const MOTOR={urls:['http://127.0.0.1:9666/*','http://localhost:9666/*']}
  v.request.onBeforeSendHeaders.addListener(d=>({requestHeaders:[...d.requestHeaders.filter(h=>h.name.toLowerCase()!=='jd.randomnumber'),{name:'jd.randomnumber',value:DEMULE.cnl}]}),MOTOR,['blocking','requestHeaders'])
  v.request.onCompleted.addListener(d=>{if(d.method==='POST'&&d.statusCode<300&&/\/flash\/add/.test(d.url))webNote('Click’n’Load empfangen. Die Links kommen in den Linksammler.')},MOTOR)
  v.request.onBeforeRequest.addListener(d=>blocker.netz(d,t),{urls:['<all_urls>']},['blocking'])
 }
 return {tabs,befehl(d){
  const url=web(d.url)?d.url:'',t=jetzt()
  if(d.cmd==='place'){platz=d;legen()}
  else if(d.cmd==='new'){if(url)neu(url)}
  else if(d.cmd==='go'){if(url){if(t)t.v.src=url;else neu(url)}}
  else if(d.cmd==='select'){aktiv=d.tab||'';legen();melden()}
  else if(d.cmd==='close')zu(d.tab||'')
  else if(d.cmd==='blocker'){blocker.an=d.on!=='0';if(t)t.v.reload()}
  else if(t){if(d.cmd==='back')t.v.back();if(d.cmd==='forward')t.v.forward();if(d.cmd==='reload')t.v.reload();if(d.cmd==='stop')t.v.stop();if(d.cmd==='focus')t.v.focus()}
 }}
})()
