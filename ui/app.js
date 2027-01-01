const $=id=>document.getElementById(id)
function send(action,fields={}){window.webkit.messageHandlers.app.postMessage({action,...fields})}
function icon(id){return '<i style="display:inline-block;vertical-align:middle;margin-right:3px;width:16px;height:16px;background:var(--'+(id==='video'?'film':id==='box'?'zip':'arrow')+')"></i>'}
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
$('titlebar').onmousedown=e=>{if(e.target.tagName!='BUTTON')send('drag')}

// ---- Leiste und Seiten
const labels=['Disconnect','Kad','Servers','Transfers','Search','Shared Files','Messages','IRC','Statistics','Options','Tools','Help']
const tips=['Alle Downloads anhalten oder weiterlaufen lassen','Motor und Verbindung','Konten für Deepbrid, LinkSnappy und alle Hoster','Alle Downloads','Downloads und Linksammler durchsuchen','Fertige Dateien','Alles, was der Esel zu melden hat','Linksammler: neue Links prüfen und starten','Live-Statistik','Alle Einstellungen','Updates und Werkzeuge','Hilfe']
const settings={clipboard:false,autostart:false}
let page=3,historyData=[],motor={state:'start',text:'Der Motor startet …',version:''},ready=false,dlState='IDLE',speed=0,folder=''
const toolbar=document.querySelector('nav')
labels.forEach((label,i)=>{
 const b=el('button');b.title=label+' – '+tips[i];b.setAttribute('aria-label',b.title)
 b.style.left=([4,82,150,218,286,354,422,490,558,634,702,770][i]-4)+'px'
 b.onclick=()=>show(i);if(i===3)b.className='on';toolbar.append(b)
})
function show(i){
 if(i===0){toggleRun();return}
 page=i;Array.from(toolbar.children).forEach((b,n)=>b.className=i===n?'on':'')
 document.querySelector('main').hidden=i!==3;$('grab').hidden=i!==7
 const p=$('page');p.hidden=i===3||i===7;p.replaceChildren()
 if(i===3||i===7){downloads.paint();grabber.paint();return}
 p.append(el('h3',labels[i]+'  –  '+tips[i]))
 const button=(label,fn)=>{const b=el('button',label);b.onclick=fn;p.append(b);return b}
 const text=line=>p.append(el('p',line))
 if(i===1){
  text(motor.text);if(motor.version)text('JDownloader '+motor.version+' läuft unsichtbar im Hintergrund.')
  text('Downloads: '+({RUNNING:'laufen',PAUSE:'gebremst (Pause)',IDLE:'angehalten',STOPPED_STATE:'angehalten',STOPPING:'werden angehalten'}[dlState]||dlState)+'   ·   Click’n’Load: '+(ready?'bereit':'noch nicht bereit'))
  button('Konten',()=>show(2));button('Motor neu starten',()=>send('motor'))
 }
 if(i===2)accountsPage(p)
 if(i===4){
  const input=el('input');input.placeholder='Name, Hoster oder Status';p.append(input)
  const out=el('div',null,'box');p.append(out)
  input.oninput=()=>{
   out.replaceChildren();const q=input.value.toLowerCase();let n=0
   for(const [tree,where,pg] of [[downloads,'Transfers',3],[grabber,'Linksammler',7]])for(const l of tree.links){
    const s=cleanStatus(l.status)||(l.finished?'Fertiggestellt':'')
    if(q&&!(l.name+' '+l.host+' '+s).toLowerCase().includes(q)||++n>300)continue
    const e=el('div',l.name+'     '+l.host+'     '+where+(s?'     '+s:''),'entry')
    e.onclick=()=>{show(pg);tree.reveal('l'+l.uuid)};out.append(e)
   }
  }
  input.oninput();input.focus()
 }
 if(i===5){button('Ordner öffnen',()=>send('folder',{path:folder}));button('Aktualisieren',()=>send('files',{path:folder}));const l=el('div',null,'box');l.id='files';p.append(l);send('files',{path:folder})}
 if(i===6){button('Leeren',()=>{$('log').replaceChildren();show(6)});const l=$('log').cloneNode(true);l.id='messages';l.hidden=false;l.className='box';p.append(l);l.scrollTop=l.scrollHeight}
 if(i===8){p.innerHTML='<div class="split"><div class="box"><b>⊟ Transfer</b><p>　⊟ Session</p><p id="numbers"></p><p>　⊞ Downloads</p><p>　⊞ Verbindungen</p></div><div id="graphs"><canvas></canvas><canvas></canvas><canvas></canvas></div></div>';draw()}
 if(i===9)optionsPage(p)
 if(i===10){
  text(motor.text)
  button('Nach Updates suchen',async()=>{log('Suche nach Updates …');await jd('/update/runUpdateCheck').catch(()=>0);setTimeout(async()=>{if(await jd('/update/isUpdateAvailable')===true){log('Update gefunden. Der Motor startet damit neu.');jd('/update/restartAndUpdate').catch(()=>0)}else log('Alles aktuell. Der Esel ist auf dem neuesten Stand.')},8000)})
  button('DLC öffnen …',()=>send('container'));button('Motor neu starten',()=>send('motor'))
  text('Archive werden nach dem Download automatisch entpackt. Passwörter und alles Weitere dazu unter Options.')
 }
 if(i===11){for(let n=0;n<labels.length;n++)text(labels[n]+'    —    '+tips[n]);text('Links einfügen, auf Click’n’Load klicken oder DLC-Dateien ins Fenster ziehen. Alles landet im Linksammler (IRC) und startet von dort. Mehrere Einträge mit ⌘-Klick, ⇧-Klick oder ⌘A auswählen, Rechtsklick öffnet das Menü. Start, Pause und Stopp gelten für die Auswahl, ohne Auswahl für alle.')}
}
function fileList(names){const l=$('files');if(!l)return;l.replaceChildren();if(!names.length)l.textContent='Noch keine Dateien vorhanden.'
 for(const name of names){const e=el('div',name,'entry');e.ondblclick=()=>send('reveal',{path:folder+'/'+name});l.append(e)}}
function draw(){
 if(page!==8)return
 $('numbers').textContent=$('count').textContent+'   '+$('active').textContent
 document.querySelectorAll('canvas').forEach((c,k)=>{
 let w=c.width=c.clientWidth,h=c.height=c.clientHeight,g=c.getContext('2d'),data=historyData.map(r=>r[k]),max=Math.max(1,...data)
 g.font='11px Tahoma,Arial';g.fillStyle='#bec8ff';g.fillText(['Download (KB/s)','Aktive Transfers','Fertige Dateien'][k],12,15)
 g.strokeStyle='#687098';g.setLineDash([1,3]);for(let n=0;n<5;n++){let y=25+(h-42)*n/4;g.fillText((max*(4-n)/4).toFixed(1),6,y);g.beginPath();g.moveTo(59,y);g.lineTo(w-9,y);g.stroke()}
 g.setLineDash([]);g.strokeStyle=['cyan','#ff2854','#adaeff'][k];g.beginPath();data.forEach((v,n)=>g.lineTo(w-10-(data.length-1-n)*(w-70)/119,h-17-v/max*(h-42)));g.stroke()
 })
}
const frameStyles = {xp:'Windows XP · Luna',vista:'Windows Vista · Aero',platinum:'Mac OS 9 · Platinum',aqua:'Mac OS X · Aqua'}
function setFrame(style){
 if(!Object.hasOwn(frameStyles,style))return
 document.body.dataset.style=style
 send('frame',{style})
}
function stylePicker(parent){
 const box=document.createElement('fieldset')
 box.innerHTML='<legend>Fensterstil</legend><div class="styles"></div>'
 const list=box.querySelector('.styles')
 for(const [key,label] of Object.entries(frameStyles)){
  const option=document.createElement('label')
  option.innerHTML='<span aria-hidden="true" class="sample frame" data-style="'+key+'"><span class="chrome"><b>demule</b><i class="min"></i><i class="zoom"></i><i class="close"></i></span></span><input type="radio" name="style" value="'+key+'"><span>'+label+'</span>'
  const input=option.querySelector('input')
  input.checked=document.body.dataset.style===key
  input.onchange=()=>{if(input.checked)setFrame(key)}
  list.append(option)
 }
 parent.append(box)
}

// ---- Meldungen
function log(msg,item){
 if(!msg)return
 const row=$('events').insertRow(0);for(let i=0;i<5;i++)row.insertCell()
 const c=row.cells;c[0].textContent=new Date().toLocaleTimeString('de-CH')
 if(item){
  const pct=item.bytesTotal?100*(item.bytesLoaded||0)/item.bytesTotal:0
  c[1].textContent=item.name;c[2].textContent=item.host||'';c[3].innerHTML='<div><span class="'+(item.finished?'done':'')+'" style="width:'+pct+'%"></span></div>';c[4].textContent=msg
 }else{c[1].colSpan=4;for(let i=2;i<5;i++)c[i].hidden=true;c[1].textContent=msg}
 row.title=(item?item.name+' – ':'')+msg;row.onclick=()=>show(6)
 while($('events').rows.length>400)$('events').deleteRow(-1)
 const text=(item?item.name+' – ':'')+msg,line=el('div',new Date().toLocaleString('de-CH')+'  '+text)
 $('log').append(line);while($('log').childNodes.length>3000)$('log').firstChild.remove()
 $('status').textContent=text
 const open=$('messages');if(open){open.append(line.cloneNode(true));open.scrollTop=open.scrollHeight}
}

// ---- Verbindung zum Motor
let callId=0;const calls=new Map()
function jd(path,...args){return new Promise((ok,no)=>{const id=String(++callId);calls.set(id,[ok,no]);send('jd',{id,path,params:JSON.stringify(args)})})}
function jdReply([id,good,text]){
 const c=calls.get(id);if(!c)return;calls.delete(id)
 let v;try{v=JSON.parse(text)}catch{v={data:text}}
 if(good)c[0](v.data);else c[1](Error(v.type||v.data||'keine Antwort'))
}
async function act(what,promise){try{return await promise}catch(e){log(what+' hat nicht geklappt: '+e.message)}finally{setTimeout(poll,150)}}
function engine([state,text]){
 motor.state=state;motor.text=text;log(text)
 const was=ready;ready=state==='bereit'
 if(ready&&!was)connected()
 if(page===1||page===10)show(page)
}
async function connected(){
 try{
  motor.version=String(await jd('/jd/getCoreRevision'))
  folder=await jd('/config/get',GENERAL,null,'DefaultDownloadFolder')||'';$('folder').textContent=folder.split('/').slice(-2).join(' / ')
  const list=await accounts();for(const a of list)if(a.errorString)log('Konto '+a.hostname+': '+a.errorString);else log('Konto '+a.hostname+' ist bereit.')
  if(!list.length)log('Noch kein Konto. Unter Servers Deepbrid oder LinkSnappy eintragen.')
 }catch(e){log('Verbindung zum Motor: '+e.message)}
 if(page===1||page===2)show(page)
}
function restore(d){try{Object.assign(settings,JSON.parse(d.settings))}catch{}send('clipboard',{on:settings.clipboard?'1':'0'})}
function saveSettings(){send('save',{settings:JSON.stringify(settings)})}

// ---- Hilfen
const GENERAL='org.jdownloader.settings.GeneralSettings',UNPACK='org.jdownloader.extensions.extraction.ExtractionConfig',UNPACKCFG='cfg/org.jdownloader.extensions.extraction.ExtractionExtension',GRAB='org.jdownloader.gui.views.linkgrabber.addlinksdialog.LinkgrabberSettings'
function size(n){return !(n>0)?'–':n>=1073741824?(n/1073741824).toFixed(2)+' GB':n>=1048576?(n/1048576).toFixed(n<104857600?2:0)+' MB':(n/1024).toFixed(0)+' KB'}
function rate(n){return n>=1048576?(n/1048576).toFixed(1)+' MB/s':n>0?(n/1024).toFixed(0)+' KB/s':'–'}
function duration(s){if(!(s>0))return '–';s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return h?h+' h '+m+' min':m?m+' min '+s%60+' s':s+' s'}
function cleanStatus(s){return s?String(s).split(/[\r\n]|Caller:/)[0].replace(/:\s*$/,'').trim():''}
function many(n,one,more){return n+' '+(n===1?one:more)}
const PRIO={HIGHEST:'Höchste',HIGHER:'Höher',HIGH:'Hoch',DEFAULT:'Normal',LOW:'Niedrig',LOWER:'Niedriger',LOWEST:'Niedrigste'}
function kind(l){return l.finished?'done':!l.enabled?'pause':l.running?'run':cleanStatus(l.status)?'error':'wait'}

// ---- Liste mit Paketen, für Transfers und Linksammler
class Tree{
 constructor(body,cols,paintRow,menu){
  Object.assign(this,{body,cols,paintRow,menu,rows:new Map(),order:[],shut:new Map(),packages:[],links:[],anchor:null,filter:()=>true})
  body.closest('.box').addEventListener('mousedown',e=>{if(!e.target.closest('tr'))this.select([])})
 }
 set(packages,links){this.packages=packages;this.links=links;this.paint()}
 open(p){return this.shut.has(p.uuid)?!this.shut.get(p.uuid):p.childCount<=30}
 paint(){
  const kids=new Map();for(const l of this.links){if(!kids.has(l.packageUUID))kids.set(l.packageUUID,[]);kids.get(l.packageUUID).push(l)}
  const want=[]
  for(const p of this.packages){
   const list=(kids.get(p.uuid)||[]).filter(this.filter)
   if(!list.length&&this.filtering)continue
   p.kids=kids.get(p.uuid)||[];want.push(['p'+p.uuid,p])
   if(this.open(p))for(const l of list)want.push(['l'+l.uuid,l])
  }
  const keys=new Set(want.map(w=>w[0]))
  for(const [k,r] of this.rows)if(!keys.has(k)){r.remove();this.rows.delete(k)}
  want.forEach(([k,d],n)=>{
   let r=this.rows.get(k)
   if(!r){
    r=el('tr');for(let i=0;i<this.cols;i++)r.insertCell();r.key=k;this.rows.set(k,r)
    r.onmousedown=e=>this.pick(r,e)
    r.oncontextmenu=e=>{e.preventDefault();this.menu(e)}
    r.ondblclick=()=>this.twice(r)
   }
   r.data=d;r.pkg=k[0]==='p'
   if(this.body.children[n]!==r)this.body.insertBefore(r,this.body.children[n]||null)
   r.classList.toggle('off',!d.enabled);r.classList.toggle('pkg',r.pkg)
   this.paintRow(r,d)
  })
  this.order=want.map(w=>this.rows.get(w[0]))
 }
 name(r,d,file){
  const c=r.cells[0],sig=d.name+(r.pkg?this.open(d)+'/'+d.childCount:'')
  if(c.sig===sig)return;c.sig=sig;c.replaceChildren()
  if(r.pkg){
   const t=el('span',this.open(d)?'⊟':'⊞','twist');t.onmousedown=e=>{e.stopPropagation();this.toggle(d)};c.append(t)
   c.insertAdjacentHTML('beforeend',icon('box'));c.append(d.name+'  ('+d.childCount+')')
  }else{const s=el('span',null,'indent');c.append(s);s.insertAdjacentHTML('afterend',icon(/\.(rar|zip|7z|r\d\d)$/i.test(d.name)?'box':/\.(mkv|mp4|avi|mov|webm|m4v|wmv)$/i.test(d.name)?'video':'add'));c.append(d.name)}
  c.title=d.name
 }
 toggle(p){this.shut.set(p.uuid,this.open(p));this.paint()}
 twice(r){if(r.pkg)this.toggle(r.data);else if(r.data.finished){const p=this.packages.find(p=>p.uuid===r.data.packageUUID);if(p)send('reveal',{path:p.saveTo+'/'+r.data.name})}}
 selected(){return this.order.filter(r=>r.classList.contains('sel'))}
 select(rows){for(const r of this.rows.values())r.classList.toggle('sel',rows.includes(r));this.anchor=rows[0]||null}
 all(){for(const r of this.order)r.classList.add('sel')}
 pick(r,e){
  const on=r.classList.contains('sel')
  if(e.button===2||e.ctrlKey){if(!on)this.select([r]);return}
  if(e.shiftKey&&this.order.includes(this.anchor)){
   const a=this.order.indexOf(this.anchor),b=this.order.indexOf(r),keep=this.anchor
   this.select(this.order.slice(Math.min(a,b),Math.max(a,b)+1));this.anchor=keep
  }else if(e.metaKey){r.classList.toggle('sel');this.anchor=r}
  else this.select([r])
 }
 // Auswahl als [Link-Nummern, Paket-Nummern]; ein gewähltes Paket schließt seine Links ein
 ids(){
  const rows=this.selected(),packs=rows.filter(r=>r.pkg).map(r=>r.data.uuid)
  return [rows.filter(r=>!r.pkg&&!packs.includes(r.data.packageUUID)).map(r=>r.data.uuid),packs]
 }
 items(){const [l,p]=this.ids();return this.links.filter(x=>l.includes(x.uuid)||p.includes(x.packageUUID))}
 reveal(key){const l=this.links.find(l=>'l'+l.uuid===key);if(l){this.shut.set(l.packageUUID,false);this.paint()};const r=this.rows.get(key);if(r){this.select([r]);r.scrollIntoView({block:'center'})}}
 move(d){const at=this.order.indexOf(this.anchor),r=this.order[Math.max(0,Math.min(this.order.length-1,at<0?0:at+d))];if(r){this.select([r]);r.scrollIntoView({block:'nearest'})}}
}
const set=(c,t)=>{if(c.textContent!==t){c.textContent=t;c.title=t}}
const downloads=new Tree($('downloads'),7,function(r,d){
 const c=r.cells,run=r.pkg?d.kids.some(l=>l.running):d.running;this.name(r,d)
 set(c[1],d.bytesLoaded>0&&d.bytesTotal>d.bytesLoaded?size(d.bytesLoaded)+' / '+size(d.bytesTotal):size(d.bytesTotal))
 set(c[2],rate(run?d.speed:0))
 if(!c[3].firstChild)c[3].innerHTML='<div><span></span></div>'
 const pct=d.finished?100:d.bytesTotal>0?Math.min(99.9,100*(d.bytesLoaded||0)/d.bytesTotal):0,b=c[3].firstChild.firstChild
 b.className=d.finished?'done':'';b.style.width=pct+'%';c[3].title=pct.toFixed(0)+' %'
 set(c[4],r.pkg?(d.hosts||[]).join(', '):d.host||'')
 const k=r.pkg?'':kind(d)
 set(c[5],cleanStatus(d.status)||(r.pkg?(run?'Lädt …':''):{done:'Fertiggestellt',pause:'Pausiert',run:'Lädt …',wait:dlState==='RUNNING'?'Wartet':'Angehalten'}[k]||''))
 set(c[6],run&&d.eta>0?duration(d.eta):'–')
},downloadMenu)
const ONLINE={ONLINE:'Online',OFFLINE:'Offline',TEMP_UNKNOWN:'Gerade nicht prüfbar',UNKNOWN:'Wird geprüft …'}
const grabber=new Tree($('grabbed'),5,function(r,d){
 const c=r.cells;this.name(r,d);set(c[1],size(d.bytesTotal));set(c[2],r.pkg?(d.hosts||[]).join(', '):d.host||'')
 const s=r.pkg?(d.onlineCount===d.childCount?'Online':d.offlineCount===d.childCount?'Offline':(d.onlineCount||0)+' von '+d.childCount+' online'):d.comment&&d.availability==='OFFLINE'?d.comment:ONLINE[d.availability]||'Wird geprüft …'
 set(c[3],s);r.classList.toggle('bad',r.pkg?d.offlineCount>0:d.availability==='OFFLINE');set(c[4],PRIO[d.priority||'DEFAULT']||'')
},grabMenu)
const filters={Alle:null,Aktiv:l=>kind(l)==='run',Wartend:l=>['wait','pause'].includes(kind(l)),Fertig:l=>kind(l)==='done',Fehler:l=>kind(l)==='error'}
function filterRows(){const f=filters[$('filter').value];downloads.filtering=!!f;downloads.filter=f||(()=>true);downloads.paint()}

// ---- Regelmäßig nachsehen
const LINKQ={bytesLoaded:true,bytesTotal:true,speed:true,eta:true,status:true,running:true,finished:true,enabled:true,priority:true,host:true,url:true,maxResults:-1,startAt:0}
const PACKQ={bytesLoaded:true,bytesTotal:true,childCount:true,speed:true,eta:true,status:true,running:true,finished:true,enabled:true,priority:true,hosts:true,saveTo:true,maxResults:-1,startAt:0}
const GLINKQ={bytesTotal:true,availability:true,host:true,enabled:true,priority:true,url:true,comment:true,variants:true,variantName:true,maxResults:-1,startAt:0}
const GPACKQ={bytesTotal:true,childCount:true,hosts:true,enabled:true,priority:true,saveTo:true,availableOnlineCount:true,availableOfflineCount:true,maxResults:-1,startAt:0}
let polling=false,before=null,beforeGrab=null,ticks=0,busy=-1
async function poll(){
 if(!ready||polling)return;polling=true
 try{
  const [dl,dp,gl,gp,state,bps]=await Promise.all([jd('/downloadsV2/queryLinks',LINKQ),jd('/downloadsV2/queryPackages',PACKQ),jd('/linkgrabberv2/queryLinks',GLINKQ),jd('/linkgrabberv2/queryPackages',GPACKQ),jd('/downloadcontroller/getCurrentState'),jd('/downloadcontroller/getSpeedInBps')])
  if(state!==dlState){if(before)log({RUNNING:'Downloads laufen. Der Esel legt los.',PAUSE:'Pause: Der Esel trabt nur noch.',IDLE:'Warteschlange steht.',STOPPED_STATE:'Downloads angehalten.'}[state]||'');dlState=state}
  speed=bps||0;tell(dl||[]);tellGrab(gl||[])
  downloads.set(dp||[],dl||[]);grabber.set(gp||[],gl||[]);counts()
 }catch(e){}finally{polling=false}
}
function tell(list){
 const now=new Map(list.map(l=>[l.uuid,{k:kind(l),s:cleanStatus(l.status)}]))
 if(before){
  let done=0
  for(const l of list){
   const a=before.get(l.uuid),b=now.get(l.uuid);if(!a||a.k===b.k&&a.s===b.s)continue
   if(b.k==='done'&&a.k!=='done'){done++;log('Fertig geladen ('+size(l.bytesTotal)+')',l);if(b.s&&b.s!=='Fertiggestellt')log(b.s,l)}
   else if(b.k==='run'&&a.k!=='run')log(l.bytesLoaded>0?'Lädt weiter':'Startet',l)
   else if(b.s&&b.s!==a.s&&!/^Download$|\d+\s*(s|m|h|%)\b/.test(b.s))log(b.s,l)
   else if(b.k==='pause')log('Pausiert',l)
  }
  if(done&&![...now.values()].some(x=>x.k==='run'||x.k==='wait')){const bad=[...now.values()].filter(x=>x.k==='error').length;log('Alles geladen'+(bad?', '+many(bad,'Datei hat','Dateien haben')+' einen Fehler.':'. Der Esel macht Pause.'))}
 }
 before=now
}
let fresh=0,freshTimer=0
function tellGrab(list){
 const now=new Map(list.map(l=>[l.uuid,l.availability]))
 if(beforeGrab){
  const add=list.filter(l=>!beforeGrab.has(l.uuid)).length
  if(add){fresh+=add;clearTimeout(freshTimer);freshTimer=setTimeout(()=>{log(many(fresh,'neuer Link','neue Links')+' im Linksammler.');fresh=0},1500);if(page===3&&!$('dlg').open)show(7)}
  for(const l of list)if(l.availability==='OFFLINE'&&beforeGrab.get(l.uuid)!=='OFFLINE')log('Offline, die Datei gibt es nicht mehr.',l)
 }
 beforeGrab=now
}
function counts(){
 const run=downloads.links.filter(l=>l.running).length
 $('count').textContent='Downloads ('+downloads.links.length+')';$('active').textContent='Aktiv '+run
 const g=grabber.links,off=g.filter(l=>l.availability==='OFFLINE').length
 $('grabcount').textContent='Linksammler ('+g.length+')';$('grabinfo').textContent=g.length?many(grabber.packages.length,'Paket','Pakete')+'  ·  '+size(g.reduce((n,l)=>n+(l.bytesTotal>0?l.bytesTotal:0),0))+(off?'  ·  '+off+' offline':''):'Links einfügen, Click’n’Load benutzen oder eine DLC-Datei hierher ziehen.'
 if(run!==busy){busy=run;send('busy',{n:String(run)})}
 $('speed').textContent='↓ '+(speed>0?rate(speed):'0 KB/s')
}
function tick(){
 historyData.push([speed/1024,downloads.links.filter(l=>l.running).length,downloads.links.filter(l=>l.finished).length]);if(historyData.length>120)historyData.shift();draw()
 poll();if(++ticks%2===0)questions();if(ticks%15===0&&page===2&&!$('ask').open&&!/^(INPUT|SELECT)$/.test(document.activeElement?.tagName||''))show(2)
}
setInterval(tick,1000)

// ---- Steuern
async function goAll(){await act('Start',jd('/downloadcontroller/start'))}
function toggleRun(){if(!ready)return log('Der Motor ist noch nicht bereit.');dlState==='RUNNING'||dlState==='PAUSE'?act('Anhalten',jd('/downloadcontroller/stop')):goAll()}
async function start(){
 const [l,p]=downloads.ids();if(!l.length&&!p.length){if(dlState==='PAUSE')return act('Weiter',jd('/downloadcontroller/pause',false));return goAll()}
 await act('Start',(async()=>{
  await jd('/downloadsV2/setEnabled',true,l,p);await jd('/downloadsV2/resumeLinks',l,p)
  if(dlState!=='RUNNING')await jd('/downloadsV2/forceDownload',l,p)
 })())
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// Gewählte anhalten, der Rest läuft weiter. JDownloader lässt laufende Dateien sonst zu Ende laden.
async function hold(){
 const [l,p]=downloads.ids(),hot=downloads.items().some(x=>x.running)
 await act('Pause',(async()=>{
  await jd('/downloadsV2/setEnabled',false,l,p)
  if(!hot)return
  const others=downloads.links.some(x=>x.enabled&&!x.finished&&!l.includes(x.uuid)&&!p.includes(x.packageUUID))
  await jd('/downloadcontroller/stop')
  for(let i=0;i<40&&others;i++){await wait(250);if(['IDLE','STOPPED_STATE'].includes(await jd('/downloadcontroller/getCurrentState'))){await jd('/downloadcontroller/start');break}}
 })())
}
function pause(){const [l,p]=downloads.ids();if(l.length||p.length)return hold();act('Pause',jd('/downloadcontroller/pause',dlState!=='PAUSE'))}
function stop(){const [l,p]=downloads.ids();if(l.length||p.length)return hold();act('Stopp',jd('/downloadcontroller/stop'))}
async function removeDownloads(){
 const [l,p]=downloads.ids(),items=downloads.items();if(!l.length&&!p.length)return
 const how=await ask({title:'Entfernen',text:many(items.length,'Datei','Dateien')+' aus der Liste entfernen?',choices:[['list','Nur aus der Liste'],['files','Auch die Dateien in den Papierkorb']],ok:'Entfernen'})
 if(!how)return
 if(how.choice==='files')await act('Entfernen',jd('/downloadsV2/cleanup',l,p,'DELETE_ALL','REMOVE_LINKS_AND_RECYCLE_FILES','SELECTED'))
 else await act('Entfernen',jd('/downloadsV2/removeLinks',l,p))
 log(many(items.length,'Datei','Dateien')+' entfernt.')
}
async function clearDone(){const n=downloads.links.filter(l=>l.finished).length;if(!n)return log('Nichts Fertiges in der Liste.');await act('Aufräumen',jd('/downloadsV2/cleanup',[],[],'DELETE_FINISHED','REMOVE_LINKS_ONLY','ALL'));log(many(n,'fertiger Download','fertige Downloads')+' aus der Liste geräumt.')}
async function confirmLinks(run=true){
 let [l,p]=grabber.ids();if(!l.length&&!p.length)p=grabber.packages.map(x=>x.uuid)
 if(!l.length&&!p.length)return log('Der Linksammler ist leer.')
 const n=grabber.links.filter(x=>l.includes(x.uuid)||p.includes(x.packageUUID)).length
 await act('Übernehmen',jd('/linkgrabberv2/moveToDownloadlist',l,p));log(many(n,'Link','Links')+' in die Downloads übernommen.')
 if(run)await goAll();if(grabber.links.length<=n)show(3)
}
async function removeGrabbed(){const [l,p]=grabber.ids(),n=grabber.items().length;if(!n)return;await act('Entfernen',jd('/linkgrabberv2/removeLinks',l,p));log(many(n,'Link','Links')+' aus dem Linksammler entfernt.')}
async function removeOffline(){const ids=grabber.links.filter(l=>l.availability==='OFFLINE').map(l=>l.uuid);if(!ids.length)return log('Keine Offline-Links dabei.');await act('Aufräumen',jd('/linkgrabberv2/removeLinks',ids,[]));log(many(ids.length,'Offline-Link','Offline-Links')+' entfernt.')}

// ---- Links hinzufügen
function addLinks(text){if(text)$('links').value=text;$('autostart').checked=settings.autostart;$('hint').textContent='';if(!$('dlg').open)$('dlg').showModal();$('links').focus()}
async function beginJobs(){
 const links=$('links').value.trim(),pw=$('unpack').value.trim();if(!/https?:\/\/|ftp:\/\//i.test(links)){$('hint').textContent='Bitte mindestens einen Link einfügen.';return}
 if(!ready){$('hint').textContent='Der Motor ist noch nicht bereit. Gleich nochmal versuchen.';return}
 settings.autostart=$('autostart').checked;saveSettings()
 $('links').value='';$('unpack').value='';$('dlg').close();await collect(links,pw,settings.autostart);show(7)
}
async function collect(links,pw='',run=false){
 log('Links werden geprüft …')
 const q={links,autostart:run,deepDecrypt:null};if(pw)q.extractPassword=pw
 await act('Links prüfen',jd('/linkgrabberv2/addLinks',q))
}
async function container([name,data]){
 const type=(name.match(/\.(dlc|ccf|rsdf)$/i)||[])[1];if(!type)return log(name+' ist kein DLC-, CCF- oder RSDF-Container.')
 if(!ready)return log('Der Motor ist noch nicht bereit. Gleich nochmal versuchen.')
 log(name+' wird geöffnet …');await act('Container',jd('/linkgrabberv2/addContainer',type.toUpperCase(),'data:application/octet-stream;base64,'+data));show(7)
}
function copied(text){if(ready&&settings.clipboard)collect(text)}
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{
 const files=[...(e.dataTransfer?.files||[])],text=e.dataTransfer?.getData('text/plain')||''
 if(!files.length&&(!/https?:\/\//i.test(text)||e.target.tagName==='TEXTAREA'))return
 e.preventDefault()
 if(!files.length)return ready?(collect(text),show(7)):log('Der Motor ist noch nicht bereit.')
 for(const f of files){const r=new FileReader();r.onload=()=>container([f.name,r.result.split(',')[1]||'']);r.readAsDataURL(f)}
})

// ---- Menüs
function openMenu(e,title,items){
 const m=$('ctx');m.replaceChildren(el('strong',title))
 for(const it of items){
  if(!it){m.append(el('hr'));continue}
  const b=el('button',it[0]);b.disabled=it[2]===false;b.onclick=()=>{m.hidden=true;it[1]()};m.append(b)
 }
 m.hidden=false;m.style.left=Math.max(4,Math.min(e.clientX,innerWidth-m.offsetWidth-5))+'px';m.style.top=Math.max(4,Math.min(e.clientY,innerHeight-m.offsetHeight-5))+'px'
}
function shared(tree,base){
 const [l,p]=tree.ids(),rows=tree.selected(),one=rows.length===1?rows[0]:null,packs=tree.packages.filter(x=>p.includes(x.uuid)||tree.links.some(y=>l.includes(y.uuid)&&y.packageUUID===x.uuid)),pids=packs.map(x=>x.uuid)
 return [
  ['Priorität …',async()=>{const a=await ask({title:'Priorität',choices:Object.entries(PRIO),pick:one?.data.priority||'DEFAULT',ok:'Setzen'});if(a)act('Priorität',jd(base+'/setPriority',a.choice,l,p))}],
  ['Ganz nach oben',()=>act('Verschieben',jd(base+'/movePackages',pids,0))],
  ['Ganz nach unten',()=>{const rest=tree.packages.filter(x=>!pids.includes(x.uuid));if(rest.length)act('Verschieben',jd(base+'/movePackages',pids,rest.at(-1).uuid))}],
  null,
  ['Umbenennen …',async()=>{const a=await ask({title:'Umbenennen',input:one.data.name,ok:'Umbenennen'});if(a?.input.trim())act('Umbenennen',jd(base+(one.pkg?'/renamePackage':'/renameLink'),one.data.uuid,a.input.trim()))},!!one],
  ['Zielordner ändern …',()=>send('choose',{tag:base+'|'+pids.join(',')})],
  ['In neues Paket …',async()=>{const a=await ask({title:'Neues Paket',input:packs[0]?.name||'',ok:'Verschieben'});if(a?.input.trim())act('Neues Paket',jd(base+'/movetoNewPackage',l,p,a.input.trim(),packs[0]?.saveTo||null))}],
  ['Entpack-Passwort …',async()=>{const a=await ask({title:'Entpack-Passwort',text:'Wird in die Passwortliste aufgenommen.',input:'',ok:'Speichern'});if(a?.input){await act('Passwort',jd('/extraction/addArchivePassword',a.input));log('Entpack-Passwort gespeichert.')}}],
  ['Online-Status prüfen',()=>act('Prüfen',jd(base+'/startOnlineStatusCheck',l,p))],
  ['Links kopieren',()=>{send('copy',{text:tree.items().map(x=>x.url).filter(Boolean).join('\n')});log('Links kopiert.')}]
 ]
}
function downloadMenu(e){
 const rows=downloads.selected(),items=downloads.items(),[l,p]=downloads.ids(),open=items.some(x=>!x.finished),pk=downloads.packages.find(x=>x.uuid===(rows[0]?.pkg?rows[0].data.uuid:rows[0]?.data.packageUUID))
 openMenu(e,many(items.length,'Datei','Dateien'),[
  ['▶　Start / Fortsetzen',start,open],['❙❙　Pause',hold,items.some(x=>!x.finished&&x.enabled)],
  ['⇈　Sofort laden',()=>act('Sofort laden',jd('/downloadsV2/forceDownload',l,p)),open],
  ['↻　Von vorn laden',async()=>{if(await ask({title:'Von vorn laden',text:'Bisher Geladenes wird verworfen.',ok:'Von vorn laden'}))act('Zurücksetzen',jd('/downloadsV2/resetLinks',l,p))}],
  ['Jetzt entpacken',()=>act('Entpacken',jd('/extraction/startExtractionNow',l,p)),items.some(x=>x.finished)],null,
  ...shared(downloads,'/downloadsV2'),null,
  ['Im Finder zeigen',()=>{const d=rows[0].data;send(rows[0].pkg?'folder':'reveal',{path:rows[0].pkg?pk.saveTo:pk.saveTo+'/'+d.name})},rows.length===1],
  ['×　Entfernen …',removeDownloads]])
}
function grabMenu(e){
 const items=grabber.items(),rows=grabber.selected(),one=rows.length===1&&!rows[0].pkg?rows[0].data:null
 openMenu(e,many(items.length,'Link','Links'),[
  ['▶　Download starten',()=>confirmLinks(true)],['Übernehmen, noch nicht starten',()=>confirmLinks(false)],null,
  ['Qualität wählen …',()=>variants(one),!!one?.variants],
  ...shared(grabber,'/linkgrabberv2'),null,['×　Entfernen',removeGrabbed]])
}
async function variants(link){
 const list=await act('Qualität',jd('/linkgrabberv2/getVariants',link.uuid));if(!list?.length)return log('Keine Auswahl vorhanden.',link)
 const a=await ask({title:'Qualität',choices:list.map(v=>[v.id,v.name]),pick:list[0].id,ok:'Wählen'});if(a)act('Qualität',jd('/linkgrabberv2/setVariant',link.uuid,a.choice))
}
async function chosen([tag,path]){
 if(tag==='standard'){await act('Ordner',jd('/config/set',GENERAL,null,'DefaultDownloadFolder',path));folder=path;$('folder').textContent=path.split('/').slice(-2).join(' / ');log('Neuer Download-Ordner: '+path);if(page===9)show(9);return}
 const [base,ids]=tag.split('|');await act('Zielordner',jd(base+'/setDownloadDirectory',path,ids.split(',').map(Number)));log('Neuer Zielordner: '+path)
}
function selectEverything(){
 const a=document.activeElement
 if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))a.select()
 else if(!$('dlg').open&&!$('ask').open)page===3?downloads.all():page===7&&grabber.all()
}
document.addEventListener('mousedown',e=>{if(!$('ctx').contains(e.target))$('ctx').hidden=true})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('ctx').hidden=true
 const t=page===3?downloads:page===7?grabber:null
 if(!t||$('dlg').open||$('ask').open||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return
 if(e.metaKey&&e.key==='a'){e.preventDefault();t.all()}
 else if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();t===downloads?removeDownloads():removeGrabbed()}
 else if(e.key==='Enter'){e.preventDefault();t===downloads?start():confirmLinks()}
 else if(e.key==='Escape')t.select([])
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();t.move(e.key==='ArrowDown'?1:-1)}
})
document.addEventListener('paste',e=>{
 if(/^(INPUT|TEXTAREA)$/.test(e.target?.tagName||'')||$('dlg').open||$('ask').open)return
 const t=e.clipboardData?.getData('text/plain')||'';if(/https?:\/\//i.test(t)){e.preventDefault();addLinks(t)}
})

// ---- Fragen: eigene Dialoge, Captchas und Rückfragen vom Motor
let asking=Promise.resolve()
function ask(o){const mine=asking.then(()=>askNow(o));asking=mine.catch(()=>0);return mine}
function askNow({title,text,input,secret,choices,pick,image,click,ok='OK',cancel='Abbrechen',alive}){
 return new Promise(done=>{
  const d=$('ask'),b=$('askbody');$('asktitle').textContent=title;b.replaceChildren();let field,sel,point,timer
  if(text)for(const t of String(text).split('\n'))b.append(el('p',t))
  const finish=v=>{clearInterval(timer);d.onclose=null;if(d.open)d.close();done(v)}
  const good=()=>finish({input:field?field.value:'',choice:sel?sel.value:'',point})
  if(image){const i=el('img');i.src=image;i.className='captcha';if(click){i.style.cursor='crosshair';i.onclick=e=>{const r=i.getBoundingClientRect();point={x:Math.round((e.clientX-r.left)*i.naturalWidth/r.width),y:Math.round((e.clientY-r.top)*i.naturalHeight/r.height)};good()}};b.append(i)}
  if(choices){sel=el('select');for(const [v,t] of choices){const o=el('option',t);o.value=v;sel.append(o)};if(pick!=null)sel.value=pick;b.append(sel)}
  if(input!=null){field=el('input');if(secret)field.type='password';field.value=input;field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();good()}};b.append(field)}
  const r=el('div',null,'right')
  if(!click){const y=el('button',ok);y.onclick=good;r.append(y,' ')}
  if(cancel){const n=el('button',cancel);n.onclick=()=>finish(null);r.append(n)};b.append(r)
  d.onclose=()=>finish(null);d.showModal();field?.focus();field?.select()
  if(alive)timer=setInterval(async()=>{if(!await alive())finish(undefined)},2000)
 })
}
const seen=new Set()
async function questions(){
 if(!ready)return
 try{
  for(const c of await jd('/captcha/list')||[])if(!seen.has('c'+c.id)){seen.add('c'+c.id);captcha(c)}
  for(const id of await jd('/dialogs/list')||[])if(!seen.has('d'+id)){seen.add('d'+id);question(id)}
 }catch(e){}
}
async function captcha(c){
 log('Captcha für '+(c.hoster||'einen Hoster')+': Bitte lösen.');send('front')
 const still=async()=>{try{return (await jd('/captcha/list')).some(x=>x.id===c.id)}catch{return false}}
 let image='';try{image=await jd('/captcha/get',c.id)}catch{}
 if(typeof image!=='string'||!image.startsWith('data:image')){
  log('Dieses Captcha ('+(c.type||c.captchaCategory||'unbekannt')+') geht nur im Browser. Dort lösen und Click’n’Load oder DLC benutzen.')
  const a=await ask({title:'Captcha – '+(c.hoster||''),text:'Dieses Captcha lässt sich nur im Browser lösen.\nIm Browser auf Click’n’Load klicken oder die DLC-Datei laden, dann geht es hier weiter.',ok:'Überspringen',cancel:'Schließen',alive:still})
  if(a)jd('/captcha/skip',c.id,'SINGLE').catch(()=>0);return
 }
 const click=/click/i.test(c.type||''),a=await ask({title:'Captcha – '+(c.hoster||''),text:c.explain||(click?'Auf die richtige Stelle im Bild klicken.':'Zeichen aus dem Bild eintippen.'),image,click,input:click?null:'',ok:'Abschicken',cancel:'Überspringen',alive:still})
 if(a===undefined)return
 if(a)act('Captcha',jd('/captcha/solve',c.id,JSON.stringify(click?a.point:a.input)));else jd('/captcha/skip',c.id,'SINGLE').catch(()=>0)
}
function plain(t){return new DOMParser().parseFromString(String(t).replace(/<br\s*\/?>/gi,'\n'),'text/html').body.textContent.trim()}
async function question(id){
 let d;try{d=await jd('/dialogs/get',id,false,true)}catch{return}
 const p=d.properties||{},still=async()=>{try{return (await jd('/dialogs/list')).includes(id)}catch{return false}}
 const typed=/Password|Input/i.test(d.type),secret=/Password/i.test(d.type)&&!/Extract/i.test(d.type)
 log((p.title||'Frage vom Motor')+(p.archivename?' ('+p.archivename+')':''));send('front')
 const a=await ask({title:p.title||'Frage',text:(p.archivename?p.archivename+'\n':'')+plain(p.message||p.text||''),input:typed?p.defaultmessage||'':null,secret,ok:p.okbuttontext||'OK',cancel:p.cancelbuttontext||'Abbrechen',alive:still})
 if(a===undefined)return
 const answer={closereason:a?'OK':'CANCEL'};if(a&&typed)answer.text=a.input
 act('Antwort',jd('/dialogs/answer',id,answer))
}

// ---- Konten
const ACCQ={userName:true,validUntil:true,trafficLeft:true,trafficMax:true,enabled:true,valid:true,error:true,maxResults:-1,startAt:0}
async function accounts(){return (await jd('/accountsV2/listAccounts',ACCQ)||[]).map(a=>{if(/apikey parameter|Bearer header/i.test(a.errorString||''))a.errorString='Der API-Key wurde nicht angenommen.';return a})}
let hosts=[]
async function accountsPage(p){
 const form=el('fieldset');form.append(el('legend','Konto hinzufügen'))
 const line=el('p'),host=el('input'),user=el('input'),pass=el('input'),add=el('button','Hinzufügen'),list=el('datalist'),note=el('p')
 list.id='hosts';host.setAttribute('list','hosts');host.value='deepbrid.com';user.placeholder='Benutzername oder E-Mail';pass.placeholder='Passwort';pass.type='password'
 for(const f of [host,user,pass])f.style.width='170px'
 const hint=()=>{const k=/deepbrid/i.test(host.value);user.hidden=k;pass.placeholder=k?'API-Key':'Passwort';note.textContent=k?'Deepbrid braucht nur den API-Key, kein Passwort. Er steht auf deepbrid.com/devices.':'Die Daten gehen nur an den Motor auf diesem Mac und von dort an den Anbieter.'}
 host.oninput=hint;hint()
 add.onclick=async()=>{
  const h=host.value.trim().toLowerCase(),k=pass.value.trim(),u=/deepbrid/.test(h)?k.slice(0,4)+'…':user.value.trim();if(!h||!k||!u)return log('Bitte alle Felder ausfüllen.')
  pass.value='';await act('Konto',jd('/accountsV2/addAccount',h,/deepbrid/.test(h)?k:u,k));log('Konto '+h+' wird geprüft …')
  for(let i=0;i<10;i++){await wait(1500);const a=(await accounts().catch(()=>[])).filter(a=>a.hostname===h).at(-1);if(a&&(a.errorString||a.valid)){log('Konto '+h+(a.errorString?': '+a.errorString:' ist bereit. Der Esel freut sich.'));break}}
  if(page===2)show(2)
 }
 line.append(host,' ',user,' ',pass,' ',add,list);form.append(line,note);p.append(form)
 const box=el('div',null,'box accounts'),t=el('table'),head=t.createTHead().insertRow();for(const h of ['Anbieter','Konto','Status','Restvolumen','Gültig bis','']){head.append(el('th',h))};const body=t.createTBody();box.append(t);p.append(box)
 if(!ready){p.append(el('p',motor.text));return}
 let all=[];try{all=await accounts();if(!hosts.length)hosts=await jd('/accountsV2/listPremiumHoster')||[]}catch{}
 for(const h of hosts){const o=el('option');o.value=h;list.append(o)}
 for(const a of all){
  const r=body.insertRow(),hide=/deepbrid/.test(a.hostname),c=x=>{const k=r.insertCell();k.textContent=k.title=x;return k}
  c(a.hostname);c(hide?'API-Key':a.username||'');c(a.errorString||(a.enabled===false||!a.enabled?'Aus':'Bereit'));c(a.trafficLeft>=0&&a.trafficMax>0?size(a.trafficLeft):a.errorString?'–':'Unbegrenzt');c(a.validUntil>0?new Date(a.validUntil).toLocaleDateString('de-CH'):'–')
  const k=r.insertCell(),b=(t,f)=>{const x=el('button',t);x.onclick=async()=>{await act('Konto',f());setTimeout(()=>page===2&&show(2),600)};k.append(x)}
  b(a.enabled?'Aus':'An',()=>jd(a.enabled?'/accountsV2/disableAccounts':'/accountsV2/enableAccounts',[a.uuid]));b('Prüfen',()=>jd('/accountsV2/refreshAccounts',[a.uuid]));b('Löschen',()=>jd('/accountsV2/removeAccounts',[a.uuid]))
 }
 if(!all.length)body.insertRow().insertCell().textContent='Noch kein Konto'
}

// ---- Einstellungen
const quick=[
 ['Downloads',[['Gleichzeitige Downloads',GENERAL,'MaxSimultaneDownloads'],['Verbindungen pro Datei',GENERAL,'MaxChunksPerFile'],['Begrenzung pro Hoster einschalten',GENERAL,'MaxDownloadsPerHostEnabled'],['Gleichzeitig pro Hoster',GENERAL,'MaxSimultaneDownloadsPerHost'],['Tempolimit einschalten',GENERAL,'DownloadSpeedLimitEnabled'],['Tempolimit in KB/s',GENERAL,'DownloadSpeedLimit',1024],['Tempo bei Pause in KB/s',GENERAL,'PauseSpeed',1024],['Beim Start weiterladen',GENERAL,'AutoStartDownloadOption'],['Wenn die Datei schon da ist',GENERAL,'IfFileExistsAction'],['Fertige aus der Liste räumen',GENERAL,'CleanupAfterDownloadAction'],['Neue Versuche bei Fehlern',GENERAL,'MaxPluginRetries'],['Dateien nach dem Laden prüfen',GENERAL,'HashCheckEnabled']]],
 ['Entpacken',[['Automatisch entpacken',GRAB,'AutoExtractionEnabled'],['Archive danach',UNPACK,'DeleteArchiveFilesAfterExtractionAction'],['Archiv-Links danach aus der Liste',UNPACK,'DeleteArchiveDownloadlinksAfterExtraction'],['Archive in Archiven auch entpacken',UNPACK,'DeepExtractionEnabled'],['Nach unbekannten Passwörtern fragen',UNPACK,'AskForUnknownPasswordsEnabled'],['Wenn die Datei schon da ist',UNPACK,'IfFileExistsAction'],['Eigener Entpack-Ordner',UNPACK,'CustomExtractionPathEnabled'],['Entpack-Ordner',UNPACK,'CustomExtractionPath'],['Passwortliste (eins pro Zeile)',UNPACK,'PasswordList']]],
 ['Linksammler',[['Links automatisch übernehmen',GRAB,'LinkgrabberAutoConfirmEnabled'],['Danach automatisch starten',GRAB,'LinkgrabberAutoStartEnabled'],['Neue Links oben einfügen',GRAB,'LinkgrabberAddAtTop'],['Einzelne Dateien in ein Sammelpaket',GRAB,'VariousPackageEnabled'],['Offline-Links in ein eigenes Paket',GRAB,'OfflinePackageEnabled']]]]
const ENUM={ASK_FOR_EACH_FILE:'Jedes Mal fragen',OVERWRITE_FILE:'Überschreiben',SKIP_FILE:'Überspringen',AUTO_RENAME:'Automatisch umbenennen',CLEANUP_IMMEDIATELY:'Sofort',CLEANUP_ONCE_AT_STARTUP:'Beim nächsten Start',CLEANUP_AFTER_PACKAGE_HAS_FINISHED:'Wenn das Paket fertig ist',NEVER:'Nie',ALWAYS:'Immer',ONLY_IF_EXIT_WITH_RUNNING_DOWNLOADS:'Nur wenn beim Beenden etwas lief'}
function query(pattern,docs){return jd('/config/query',{configInterface:'',pattern,includeExtensions:true,docs,values:true,defaultValues:docs,enumInfo:true})}
function control(x,unit=1){
 const put=async v=>{const r=await act('Einstellung',jd('/config/set',x.interfaceName,x.storage||null,x.key,v));if(r===true){x.value=v;log('Einstellung gespeichert: '+(x.label||x.key))}else if(r===false)log('Dieser Wert wurde nicht angenommen: '+(x.label||x.key))}
 const t=x.abstractType;let e
 if(t==='BOOLEAN'){e=el('input');e.type='checkbox';e.checked=!!x.value;e.onchange=()=>put(e.checked)}
 else if(t==='ENUM'&&x.enumOptions){e=el('select');for(const [v,l] of x.enumOptions){const o=el('option',l||ENUM[v]||v);o.value=v;e.append(o)};e.value=x.value;e.onchange=()=>put(e.value)}
 else if(['INT','LONG','DOUBLE','BYTE','FLOAT'].includes(t)){e=el('input');e.type='number';e.value=unit>1?Math.round(x.value/unit):x.value;e.style.width='110px';e.onchange=()=>{if(e.value!=='')put(unit>1?Math.round(+e.value*unit):+e.value)}}
 else if(t==='STRING_LIST'){e=el('textarea');e.value=(x.value||[]).join('\n');e.onchange=()=>put(e.value.split('\n').map(s=>s.trim()).filter(Boolean))}
 else if(t==='STRING'){e=el('input');e.value=x.value??'';e.onchange=()=>put(e.value)}
 else{e=el('input');e.value=JSON.stringify(x.value??null);e.onchange=()=>{try{put(JSON.parse(e.value))}catch{log('Ungültiger Wert für '+x.key)}}}
 return e
}
function optionRow(label,e,doc){const r=el('div',null,'opt'),l=el('span',label);if(doc){l.title=doc;l.append(el('small',doc))};r.append(l,e);return r}
async function optionsPage(p){
 const top=el('fieldset');top.append(el('legend','Allgemein'));p.append(top)
 const f=el('button',folder||'Auswählen …');f.onclick=()=>send('choose',{tag:'standard'});top.append(optionRow('Download-Ordner',f))
 const clip=el('input');clip.type='checkbox';clip.checked=settings.clipboard;clip.onchange=()=>{settings.clipboard=clip.checked;saveSettings();send('clipboard',{on:clip.checked?'1':'0'});log(clip.checked?'Kopierte Links werden ab jetzt erkannt.':'Kopierte Links werden nicht mehr beachtet.')};top.append(optionRow('Kopierte Links automatisch erkennen',clip))
 const boxes=quick.map(([name])=>{const b=el('fieldset');b.append(el('legend',name));p.append(b);return b})
 stylePicker(p)
 const all=el('fieldset');all.append(el('legend','Alle Einstellungen von JDownloader'));const s=el('input');s.placeholder='Suchen, zum Beispiel: proxy, chunk, youtube';const out=el('div');all.append(s,out);p.append(all)
 if(!ready){for(const b of boxes)b.append(el('p',motor.text));return}
 let timer;s.oninput=()=>{clearTimeout(timer);timer=setTimeout(async()=>{
  const q=s.value.trim();out.replaceChildren();if(q.length<2)return
  const list=await act('Suche',query('(?i).*'+q.replace(/[^\p{L}\p{N} _-]/gu,'.').replace(/\s+/g,'.*')+'.*',true))||[]
  out.append(el('p',list.length>100?list.length+' Treffer, die ersten 100:':many(list.length,'Treffer','Treffer')))
  for(const x of list.slice(0,100))out.append(optionRow(x.interfaceName.split('.').pop()+' → '+x.key.replace(/([a-z])([A-Z])/g,'$1 $2'),control(x),x.docs))
 },350)}
 try{
  const keys=[...new Set(quick.flatMap(q=>q[1].map(o=>o[2])))],list=await query('.*('+keys.join('|')+')$',false)
  quick.forEach(([,opts],n)=>{for(const [label,iface,key,unit] of opts){const x=list.find(x=>x.interfaceName===iface&&x.key===key);if(x){x.label=label;boxes[n].append(optionRow(label,control(x,unit)))}}})
 }catch(e){log('Einstellungen nicht lesbar: '+e.message)}
}
log('demule v0.5.0. Der Esel ist zurück!')
send('load')
