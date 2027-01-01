const $=id=>document.getElementById(id), jobs=new Map()
function send(action,fields={}){window.webkit.messageHandlers.app.postMessage({action,...fields})}
function icon(id){return '<i style="display:inline-block;vertical-align:middle;margin-right:3px;width:16px;height:16px;background:var(--'+(id==='video'?'film':id==='box'?'zip':'arrow')+')"></i>'}
$('titlebar').onmousedown=e=>{if(e.target.tagName!='BUTTON')send('drag')}
let video=false,serial=0,loaded=false,hold=false,anchor=null,saveTimer=0,pendingRemove=[]
const settings={parallel:3,retries:3,resume:true}
function popup(type){video=type==='Video';$('caption').textContent=type;$('accounts').hidden=type!=='Konten';$('entry').hidden=type==='Konten';$('hint').textContent=video?'Direkte Videodateien oder unterstützte Videoseiten.':'';$('dlg').showModal();if(type!=='Konten')$('links').focus()}
const labels=['Disconnect','Kad','Servers','Transfers','Search','Shared Files','Messages','IRC','Statistics','Options','Tools','Help']
const tips=['Alle Dateiübertragungen pausieren oder fortsetzen','Verbindungen und Werkzeuge','Deepbrid und LinkSnappy','Alle Downloads und Videos','In Transfers suchen','Lokale Dateien anzeigen','Fehler und Systemnachrichten','Linkliste einfügen','Live-Statistik','Einstellungen','Entpacken und Updates','Hilfe']
let page=3,files=[],detail='Werkzeuge werden geprüft …',historyData=[],lastSpeed=0
const toolbar=document.querySelector('nav')
labels.forEach((label,i)=>{
 const b=document.createElement('button')
 b.title=label+' – '+tips[i];b.setAttribute('aria-label',b.title)
 b.style.left=([4,82,150,218,286,354,422,490,558,634,702,770][i]-4)+'px'
 b.onclick=()=>show(i);if(i===3)b.className='on';toolbar.append(b)
})
function show(i){
 if(i===0){setHold(!hold);return}
 if(i===7){addLinks();return}
 page=i;Array.from(toolbar.children).forEach((b,n)=>b.className=i===n?'on':'')
 document.querySelector('main').hidden=i!==3
 let p=$('page');p.hidden=i===3;p.replaceChildren()
 if(i===3){filterRows();return}
 const title=document.createElement('h3');title.textContent=labels[i]+'  –  '+tips[i];p.append(title)
 function button(label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;p.append(b)}
 function text(line){let l=document.createElement('p');l.textContent=line;p.append(l)}
 if(i===1||i===10){
 text(detail);button('Status prüfen',()=>send('versions'))
 if(i===10){button('Archiv entpacken …',archive);button('Video-Werkzeuge einrichten / aktualisieren …',()=>send('setup'));text('Die Einrichtung verwendet Homebrew für yt-dlp und Deno. Vor Änderungen erscheint eine Bestätigung.')}
 else{button('Konten',()=>show(2));button('Tools',()=>show(10))}
 }
 if(i===2){p.innerHTML+='<fieldset><legend>Deepbrid</legend><p>Premium-Links per API-Key erzeugen. Der Schlüssel wird in der macOS-Schlüsselbundverwaltung gespeichert.</p></fieldset><fieldset><legend>LinkSnappy</legend><p>Im eigenen Fenster anmelden. Anschließend das Anmeldefenster schließen.</p></fieldset>'
 button('Konten verwalten',()=>popup('Konten'));button('LinkSnappy öffnen',()=>send('account'));button('Links hinzufügen',addLinks)}
 if(i===4){let input=document.createElement('input');input.placeholder='Name, Anbieter oder Status';p.append(input)
 let out=document.createElement('div');out.className='box';p.append(out)
 input.oninput=()=>{out.replaceChildren();for(const j of jobs.values())if(j.row.textContent.toLowerCase().includes(input.value.toLowerCase())){
 let e=document.createElement('div');e.className='entry';e.textContent=[0,4,5].map(k=>j.row.cells[k].textContent).join('     ');e.onclick=()=>{show(3);$('filter').value='Alle';filterRows();selectOnly(j);j.row.scrollIntoView({block:'center'})};out.append(e)}}
 input.oninput();input.focus()}
 if(i===5){button('Ordner öffnen',()=>send('folder'));button('Aktualisieren',()=>send('files'));let list=document.createElement('div');list.id='files';list.className='box';p.append(list);send('files')}
 if(i===6){button('Leeren',()=>{$('log').replaceChildren();$('events').replaceChildren();show(6)});let l=$('log').cloneNode(true);l.id='messages';l.hidden=false;l.className='box';p.append(l)}
 if(i===8){p.innerHTML='<div class="split"><div class="box"><b>⊟ Transfer</b><p>　⊟ Session</p><p id="numbers"></p><p>　⊞ Downloads</p><p>　⊞ Verbindungen</p></div><div id="graphs"><canvas></canvas><canvas></canvas><canvas></canvas></div></div>';draw()}
 if(i===9){queueOptions(p);stylePicker(p);text('Videos, Hoster-Links und normale Dateien werden automatisch erkannt.');button('Konten verwalten',()=>popup('Konten'));button('Downloadordner öffnen',()=>send('folder'));button('Video-Werkzeuge',()=>show(10))}
 if(i===11){for(let n=0;n<labels.length;n++)text(labels[n]+'    —    '+tips[n]);text('Unter Transfers → Links hinzufügen kannst du mehrere Links einfügen. Videos, Hoster-Links und Dateien werden automatisch erkannt. Mehrere Transfers mit ⌘-Klick, ⇧-Klick oder ⌘A auswählen. Start, Pause und Stopp gelten für die Auswahl, ohne Auswahl für alle. Rechtsklick öffnet das Menü, die Löschtaste entfernt. Shared Files zeigt nur lokale Einträge. Es werden keine Dateien freigegeben.')}
}
function fileList(names){if(!$('files'))return;let l=$('files');l.replaceChildren();if(!names.length)l.textContent='Keine lokalen Dateien vorhanden.'
 for(let name of names){let e=document.createElement('div');e.className='entry';e.textContent=name;e.ondblclick=()=>send('reveal',{name});l.append(e)}}
function filterRows(){const f=$('filter').value;for(const j of jobs.values())j.row.hidden=!({'Alle':true,'Aktiv':!j.end,'Videos':j.service==='Video','Fertig':j.state==='done','Fehler':j.state==='error'})[f]}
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
function toolsStatus(s){detail=s;if(page===10||page===1)show(page)}
function archive(){show(3);send('archive',{id:String(++serial)})}
function addLinks(){show(3);popup('Links hinzufügen');linkHint()}
function mini(action){({resume:()=>go(targets()),pause:()=>halt(targets(),'pause')})[action]()}
function isWebPage(text){return /https?:\/\/([\w-]+\.)*filecrypt\.(cc|co|to)([\/?#:\s]|$)/i.test(text)}
function linkHint(){
 $('hint').textContent=isWebPage($('links').value)?'FileCrypt: im Browser auf Click’n’Load klicken oder die DLC-Datei laden. Die Links kommen dann automatisch hierher.':''
}
function isHoster(host){return /(^|\.)(ddownload\.com|ddl\.to|rapidgator\.(net|asia)|rg\.to|nitroflare\.com|nitro\.download|turbobit\.net|hitfile\.net|katfile\.(com|cloud)|1fichier\.com|uploadgig\.com|filefactory\.com|k2s\.cc|keep2share\.cc|fikper\.com|mega\.nz|mediafire\.com)$/i.test(host)}
// Alles automatisch: Video, Multihoster oder Datei. „Direkt“ probiert bei Webseiten selbst weiter.
function route(u){
 if(/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com|dailymotion\.com|twitch\.tv|tiktok\.com)$/i.test(u.hostname))return 'Video'
 return isHoster(u.hostname)?'Multihoster':'Direkt'
}
function setService([id,name]){const j=jobs.get(id);if(j){j.service=name;if(!j.pct||j.size<1048576)j.size=j.total=j.prev=0;paint(j)}}
function importLinks(list){
 const old=$('links').value.trim(),all=[...new Set([...(old?old.split(/\s+/):[]),...list])]
 if($('dlg').open)$('dlg').close()
 addLinks();$('links').value=all.join('\n')
 $('hint').textContent=list.length+(list.length===1?' Link':' Links')+' übernommen.'
 log(list.length+(list.length===1?' Link':' Links')+' übernommen.')
}
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{
 const files=[...(e.dataTransfer?.files||[])]
 if(!files.length)return
 e.preventDefault()
 for(const f of files){
  if(!/\.dlc$/i.test(f.name)){log(f.name+' ist keine DLC-Datei.');continue}
  f.text().then(text=>send('dlctext',{text}))
 }
})
function toolsReady(){send('versions')}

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
function log(msg,job){
let row=$('events').insertRow(0)
for(let i=0;i<5;i++)row.insertCell()
row.cells[0].textContent=new Date().toLocaleTimeString('de-CH')
if(job){
row.cells[1].textContent=job.row.cells[0].textContent;row.cells[2].textContent=job.row.cells[4].textContent
row.cells[3].innerHTML=job.row.cells[3].innerHTML;row.cells[4].textContent=job.row.cells[5].textContent
row.title=msg
}else{row.cells[1].colSpan=4;for(let i=2;i<5;i++)row.cells[i].hidden=true;row.cells[1].textContent=msg;row.cells[1].title=msg}
row.onclick=()=>show(6)
let line=document.createElement('div');line.textContent=new Date().toLocaleString('de-CH')+'  '+msg;$('log').append(line);$('log').scrollTop=$('log').scrollHeight;$('status').textContent=msg;if(page===6)show(6)}
function beginJobs(){
 const raw=$('links').value.trim()
 const urls=[...new Set((raw.match(/https?:\/\/[^\s<>"\]]+/gi)||[]).map(s=>s.replace(/\)$/,x=>s.includes('(')?x:'')))]
 if(isWebPage(raw)){linkHint();return}
 if(!urls.length){$('hint').textContent='Bitte einen Link einfügen.';return}
 try{for(let s of urls){let u=new URL(s);if(!/^https?:$/.test(u.protocol)||u.username||u.password||/\.torrent$/i.test(u.pathname))throw Error()}}catch{$('hint').textContent='Bitte nur HTTP- oder HTTPS-Links ohne Torrents eingeben.';return}
 const known=new Set([...jobs.values()].filter(j=>j.state!=='done').map(j=>j.url))
 let twice=0
 for(let url of urls){
  const u=new URL(url),mode=route(u);if(mode==='Video')url=u.href
  if(known.has(url)){twice++;continue}
  const named=linkName(u),id=String(++serial)
  newJob({id,url,mode,service:mode,name:named||'Name wird gesucht …  ('+u.hostname.replace(/^www\./,'')+')',named:!!named,state:'wait',msg:'Wartet'})
  if(!named&&mode!=='Video')send('name',{id,url})
 }
 if(twice)log(twice+(twice===1?' Link ist':' Links sind')+' schon in der Liste.')
 $('filter').value='Alle';$('links').value='';$('dlg').close();changed();pump()
 if(hold)log('Warteschlange ist angehalten. Disconnect oder Start klicken.')
}

// ---- Dateinamen. Nie das Ende vom Link anzeigen, nur echte Namen
const ENDINGS='part\\d+\\.rar|rar|r\\d\\d|zip|7z|\\d{3}|tar|gz|mkv|mp4|avi|mov|wmv|m4v|ts|iso|bin|img|dmg|pkg|exe|msi|apk|mp3|flac|wav|m4a|ogg|epub|pdf|cbr|cbz|mobi|azw3|srt|jpg|png|nfo|sfv|dlc'
const isName=t=>new RegExp('[^/\\\\]\\.('+ENDINGS+')$','i').test(t)
function linkName(u){
 let parts=u.pathname.split('/').filter(Boolean);try{parts=parts.map(decodeURIComponent)}catch{}
 for(const t of parts.reverse()){const n=t.replace(/\.html?$/i,'');if(isName(n))return n}
 return ''
}
// Name aus der Seite des Hosters lesen
function pageName(html){
 const doc=new DOMParser().parseFromString(html,'text/html'),list=[]
 for(const e of doc.querySelectorAll('meta[property="og:title"],meta[name="og:title"],meta[name="description"],meta[property="og:description"]'))list.push(e.getAttribute('content')||'')
 for(const e of doc.querySelectorAll('input[name="fname"],input[name="filename"]'))list.unshift(e.getAttribute('value')||'')
 for(const e of doc.querySelectorAll('title,h1,h2,h3,[class*="name" i],[id*="name" i],[class*="title" i]'))if(e.textContent.length<400)list.push(e.textContent)
 for(const raw of list){
  const t=raw.replace(/\s+/g,' ').trim()
  if(isName(t)&&!/^(download|datei|file)\b/i.test(t))return t
  const m=t.match(new RegExp('^(?:(?:download|datei|file|free|kostenlos|herunterladen)\\s*:?\\s+)*(.+?\\.(?:'+ENDINGS+'))(?=$|[\\s|,;)\\]-])','i'))
  if(m)return m[1].trim()
 }
 return ''
}
function nameJob(j,name){
 if(!name||j.name===name)return
 const first=!j.named;j.name=name;j.named=true;paint(j);changed()
 if(first)log('Name gefunden: '+name)
}
function pageInfo([id,html]){
 const j=jobs.get(id);if(!j||j.named)return
 const name=pageName(html)
 if(name)nameJob(j,name)
 else{j.name='Name folgt beim Start  ('+new URL(j.url).hostname.replace(/^www\./,'')+')';paint(j)}
}
function setName([id,name]){const j=jobs.get(id);if(j)nameJob(j,name)}

// ---- Warteschlange. Zustände: wait, run, pause, stop, error, done
function newJob(d){
 const j={url:'',mode:'Entpacken',service:'Entpacken',name:'',size:0,total:0,pct:0,tries:0,failSize:0,retryAt:0,prev:0,rate:0,...d}
 j.row=document.querySelector('tbody').insertRow()
 for(let i=0;i<7;i++)j.row.insertCell()
 j.row.cells[3].innerHTML='<div><span></span></div>'
 j.row.onmousedown=e=>pick(j,e)
 j.row.oncontextmenu=e=>{e.preventDefault();openMenu(e)}
 j.row.ondblclick=()=>{if(j.state==='done'&&j.mode!=='Entpacken')send('reveal',{name:j.name})}
 jobs.set(j.id,j);j.prev=j.size;paint(j);return j
}
function mb(n){return n>=1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(n<104857600?2:0)+' MB'}
function duration(s){s=Math.round(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return h?h+' h '+m+' min':m?m+' min '+s%60+' s':s+' s'}
function paint(j){
 const c=j.row.cells
 j.end=j.state==='done'||j.state==='error'
 if(j.shown!==j.name+j.service){j.shown=j.name+j.service
  c[0].innerHTML=icon(j.service==='Video'?'video':(/\.(rar|zip|7z|r\d\d)$/i.test(j.name)||j.mode==='Entpacken')?'box':'add');c[0].append(j.name);c[0].title=j.name}
 c[1].textContent=j.size?mb(j.size)+(j.total>j.size?' / '+mb(j.total):''):'–'
 const v=j.state==='run'?j.rate:0
 c[2].textContent=v>1?(v>=1048576?(v/1048576).toFixed(1)+' MB/s':(v/1024).toFixed(0)+' KB/s'):'–'
 const bar=c[3].firstChild.firstChild;bar.className=j.state==='done'?'done':'';bar.style.width=Math.max(0,j.pct)+'%'
 c[3].title=j.pct.toFixed(0)+' %'
 c[4].textContent=j.service;c[5].textContent=c[5].title=j.msg
 c[6].textContent=v>1&&j.total>j.size?duration((j.total-j.size)/v):'–'
}
function setState(j,state,msg){
 const same=j.msg===msg;j.state=state;j.msg=msg;if(state!=='run')j.rate=0
 paint(j);if(!same)log(j.name+' – '+msg,j)
 counts();filterRows();changed()
}
// Meldungen vom Mac-Teil: 100 = fertig, kleiner 0 = Fehler, sonst läuft
function receive(id,msg,pct,name,size,total){
 if(!id)return log(msg)
 const j=jobs.get(id)||newJob({id,state:'run',name:name||'Archiv',msg:''})
 if(j.state!=='run')return
 if(name&&(isName(name)||pct===100||j.mode==='Entpacken'))nameJob(j,name)
 if(size>0)j.size=size
 if(total>0)j.total=total
 if(pct===100){j.pct=100;j.total=j.size;setState(j,'done',msg);pump();finished()}
 else if(pct<0){fail(j,msg);pump();finished()}
 else{j.pct=pct;if(j.msg!==msg)setState(j,'run',msg);else paint(j)}
}
function finished(){
 const all=[...jobs.values()].filter(j=>j.mode!=='Entpacken')
 if(!all.length||all.some(j=>j.state==='run'||j.state==='wait'))return
 const ok=all.filter(j=>j.state==='done'),bad=all.filter(j=>j.state==='error').length
 log('Warteschlange leer. '+ok.length+' fertig ('+mb(ok.reduce((n,j)=>n+j.size,0))+')'+(bad?', '+bad+' mit Fehler. Auswählen und Start klicken für einen neuen Versuch.':'. Der Esel macht Pause.'))
}
function fail(j,msg){
 if(j.size>j.failSize)j.tries=0
 j.failSize=Math.max(j.failSize,j.size)
 const final=j.mode==='Entpacken'||/Kein Konto|Ungültig|yt-dlp fehlt|nicht erlaubt|HTTP 404|HTTP 410/.test(msg)
 if(final||j.tries>=settings.retries)return setState(j,'error',msg)
 j.tries++;j.retryAt=Date.now()+30000;j.reason=msg
 setState(j,'wait',msg+' – neuer Versuch in 30 s ('+j.tries+'/'+settings.retries+')')
}
function pump(){
 if(hold||!loaded)return
 let n=[...jobs.values()].filter(j=>j.state==='run'&&j.mode!=='Entpacken').length
 for(const j of jobs.values()){
  if(n>=settings.parallel)break
  if(j.state!=='wait'||j.retryAt>Date.now())continue
  n++;j.retryAt=0;setState(j,'run','Startet …');send('start',{id:j.id,mode:j.mode,url:j.url})
 }
}
function go(list){
 if(hold){hold=false;log('Warteschlange läuft.')}
 for(const j of list){
  if(j.mode==='Entpacken'||!['pause','stop','error','wait'].includes(j.state))continue
  j.tries=0;j.retryAt=0;if(j.state!=='wait'||j.reason){j.reason='';setState(j,'wait','Wartet')}
 }
 pump()
}
function halt(list,state){
 for(const j of list){
  if(!['run','wait','pause','stop'].includes(j.state)||j.state===state)continue
  if(j.state==='run')send('halt',{id:j.id,keep:'1'})
  j.retryAt=0;setState(j,state,state==='pause'?'Pause':'Gestoppt')
 }
 pump()
}
function reset(list){
 for(const j of list){
  if(j.mode==='Entpacken')continue
  send('halt',{id:j.id,keep:'0'})
  Object.assign(j,{size:0,total:0,pct:0,tries:0,failSize:0,retryAt:0,prev:0,service:j.mode});setState(j,'wait','Wartet')
 }
 pump()
}
function removeJobs(list){
 if(!list.length)return
 pendingRemove=list
 const open=list.filter(j=>j.state!=='done'&&j.size>0).length
 if(open)send('askremove',{count:String(open)});else removeNow()
}
function removeNow(){
 for(const j of pendingRemove){if(j.state!=='done')send('halt',{id:j.id,keep:'0'});j.row.remove();jobs.delete(j.id)}
 pendingRemove=[];counts();changed();pump()
}
function clearDone(){pendingRemove=[...jobs.values()].filter(j=>j.state==='done');removeNow()}
function setHold(on){
 hold=on
 if(on)for(const j of jobs.values())if(j.state==='run'&&j.mode!=='Entpacken'){send('halt',{id:j.id,keep:'1'});setState(j,'wait','Angehalten')}
 log(on?'Warteschlange angehalten. Nochmal Disconnect klicken zum Fortsetzen.':'Warteschlange läuft.');pump()
}

// ---- Auswahl
function visible(){return [...jobs.values()].filter(j=>!j.row.hidden)}
function selected(){return visible().filter(j=>j.sel)}
function targets(){const s=selected();return s.length?s:[...jobs.values()]}
function mark(j,on){j.sel=on;j.row.className=on?'sel':''}
function selectOnly(j){for(const k of jobs.values())mark(k,k===j);anchor=j}
function selectAll(){for(const j of visible())mark(j,true)}
function pick(j,e){
 if(e.button===2||e.ctrlKey){if(!j.sel)selectOnly(j);return}
 if(e.shiftKey&&anchor&&jobs.has(anchor.id)){
  const v=visible(),a=v.indexOf(anchor),b=v.indexOf(j)
  v.forEach((k,n)=>mark(k,a>=0&&n>=Math.min(a,b)&&n<=Math.max(a,b)||k===j))
 }else if(e.metaKey){mark(j,!j.sel);anchor=j}
 else selectOnly(j)
}
// Aus dem Menü „Bearbeiten“ und per ⌘A
function selectEverything(){
 const a=document.activeElement
 if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))a.select()
 else if(page===3&&!$('dlg').open)selectAll()
}
function openMenu(e){
 const s=selected(),menu=$('ctx'),is=(...x)=>s.some(j=>x.includes(j.state)),real=s.some(j=>j.mode!=='Entpacken')
 $('ctxtitle').textContent=s.length===1?'1 Transfer':s.length+' Transfers'
 const set=(id,on,fn)=>{$(id).disabled=!on;$(id).onclick=()=>{menu.hidden=true;fn()}}
 set('resume',real&&is('pause','stop','error','wait'),()=>go(s))
 set('pause',real&&is('run','wait','stop'),()=>halt(s.filter(j=>j.mode!=='Entpacken'),'pause'))
 set('stop',is('run','wait','pause'),()=>halt(s,'stop'))
 set('reset',real,()=>reset(s))
 set('reveal',s.length===1&&s[0].state==='done'&&real,()=>send('reveal',{name:s[0].name}))
 set('remove',s.length>0,()=>removeJobs(s))
 menu.hidden=false
 menu.style.left=Math.min(e.clientX,innerWidth-menu.offsetWidth-5)+'px';menu.style.top=Math.min(e.clientY,innerHeight-menu.offsetHeight-5)+'px'
}
document.addEventListener('mousedown',e=>{if(!$('ctx').contains(e.target))$('ctx').hidden=true})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('ctx').hidden=true
 if(page!==3||$('dlg').open||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return
 if(e.metaKey&&e.key==='a'){e.preventDefault();selectAll()}
 else if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();removeJobs(selected())}
 else if(e.key==='Escape')selectOnly(null)
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  const v=visible();if(!v.length)return
  e.preventDefault()
  const at=v.indexOf(anchor),j=v[Math.max(0,Math.min(v.length-1,at<0?0:at+(e.key==='ArrowDown'?1:-1)))]
  selectOnly(j);j.row.scrollIntoView({block:'nearest'})
 }
})

// ---- Speichern und Laden
function changed(){if(loaded&&!saveTimer)saveTimer=setTimeout(saveNow,400)}
function saveNow(){
 saveTimer=0
 const queue=[...jobs.values()].filter(j=>j.mode!=='Entpacken').map(({id,url,mode,service,name,named,size,total,pct,state,msg})=>({id,url,mode,service,name,named,size,total,pct,state,msg}))
 send('save',{state:JSON.stringify({settings,queue})})
}
function restore(d){
 if(loaded)return
 let old={};try{old=JSON.parse(d.state||'{}')}catch{log('Die gespeicherte Liste war nicht lesbar.')}
 for(const k in settings)if(typeof old.settings?.[k]===typeof settings[k])settings[k]=old.settings[k]
 for(const q of old.queue||[]){
  if(!/^\d+$/.test(q.id)||typeof q.url!=='string')continue
  if(q.state==='run'||q.state==='wait'){q.state=settings.resume?'wait':'pause';q.msg=settings.resume?'Wartet':'Pause'}
  serial=Math.max(serial,+q.id);newJob(q)
  if(!q.named&&q.mode!=='Video'&&q.state!=='done')send('name',{id:q.id,url:q.url})
 }
 loaded=true;keyStored(d.key);counts();filterRows()
 if(jobs.size)log(jobs.size+(jobs.size===1?' Transfer':' Transfers')+' aus der letzten Sitzung geladen.')
 pump()
}
function keyStored(yes){$('key').value='';$('key').placeholder=yes?'•••••••• gespeichert':'Noch kein Key';$('keydel').hidden=!yes}
function keySave(){const key=$('key').value.trim();if(key){send('key',{key});log('Deepbrid-Key gespeichert.')}}
function queueOptions(p){
 const box=document.createElement('fieldset')
 box.innerHTML='<legend>Downloads</legend><p>Gleichzeitige Downloads <select id="optParallel"></select></p><p>Neue Versuche bei Fehlern <select id="optRetries"></select></p><p><label><input type="checkbox" id="optResume"> Beim Start automatisch weiterladen</label></p>'
 p.append(box)
 const fill=(id,list,key)=>{const s=$(id);for(const n of list){const o=document.createElement('option');o.value=o.textContent=n;s.append(o)};s.value=settings[key];s.onchange=()=>{settings[key]=+s.value;changed();pump()}}
 fill('optParallel',[1,2,3,4,5,6,8,10,15,20],'parallel');fill('optRetries',[0,1,2,3,5,10],'retries')
 $('optResume').checked=settings.resume;$('optResume').onchange=()=>{settings.resume=$('optResume').checked;changed()}
}
function counts(){$('count').textContent='Downloads ('+jobs.size+')';$('active').textContent='Aktiv '+[...jobs.values()].filter(j=>j.state==='run').length}
let ticks=0
function tick(){
 let total=0
 for(const j of jobs.values()){
  const v=j.state==='run'?Math.max(0,j.size-j.prev):0
  j.prev=j.size;j.rate=j.state==='run'?(j.rate?j.rate*.7+v*.3:v):0;total+=j.rate
  if(j.state==='wait'&&j.retryAt){j.msg=j.reason+' – neuer Versuch in '+Math.max(0,Math.ceil((j.retryAt-Date.now())/1000))+' s ('+j.tries+'/'+settings.retries+')';paint(j)}
  else if(j.state==='run')paint(j)
 }
 const all=[...jobs.values()]
 historyData.push([total/1024,all.filter(j=>j.state==='run').length,all.filter(j=>j.state==='done').length]);if(historyData.length>120)historyData.shift();draw()
 $('speed').textContent='↓ '+(total>=1048576?(total/1048576).toFixed(1)+' MB/s':(total/1024).toFixed(1)+' KB/s')
 if(++ticks%10===0&&all.some(j=>j.state==='run'))changed()
 pump()
}
setInterval(tick,1000)
log('demule v0.4.0 bereit. Der Esel ist zurück!')
toolsReady();send('load')
