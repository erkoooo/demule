const $=id=>document.getElementById(id), jobs=new Map()
function send(action,fields={}){window.webkit.messageHandlers.app.postMessage({action,...fields})}
function icon(id){return '<i style="display:inline-block;vertical-align:middle;margin-right:3px;width:16px;height:16px;background:var(--'+(id==='video'?'film':id==='box'?'zip':'arrow')+')"></i>'}
$('titlebar').onmousedown=e=>{if(e.target.tagName!='BUTTON')send('drag')}
let video=false,serial=0
function popup(type){video=type==='Video';$('caption').textContent=type;$('accounts').hidden=type!=='Konten';$('entry').hidden=type==='Konten';$('hint').textContent=video?'Direkte Videodateien oder unterstützte Videoseiten.':'';$('dlg').showModal();if(type!=='Konten')$('links').focus()}
const labels=['Disconnect','Kad','Servers','Transfers','Search','Shared Files','Messages','IRC','Statistics','Options','Tools','Help']
const tips=['Alle Dateiübertragungen pausieren oder fortsetzen','Verbindungen und Werkzeuge','Deepbrid und LinkSnappy','Alle Downloads und Videos','In Transfers suchen','Lokale Dateien anzeigen','Fehler und Systemnachrichten','Linkliste einfügen','Live-Statistik','Einstellungen','Entpacken und Updates','Hilfe']
let page=3,paused=false,files=[],detail='Werkzeuge werden geprüft …',historyData=[],lastSpeed=0
const toolbar=document.querySelector('nav')
labels.forEach((label,i)=>{
 const b=document.createElement('button')
 b.title=label+' – '+tips[i];b.setAttribute('aria-label',b.title)
 b.style.left=([4,82,150,218,286,354,422,490,558,634,702,770][i]-4)+'px'
 b.onclick=()=>show(i);if(i===3)b.className='on';toolbar.append(b)
})
function show(i){
 if(i===0){paused=!paused;for(let [id,j] of jobs)if(j.msg===(paused?'Lädt …':'Pause'))send(paused?'pause':'resume',{id})
 log(paused?'Dateitransfers pausiert. Videowerkzeuge laufen separat.':'Dateitransfers fortgesetzt.');return}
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
 if(i===2){p.innerHTML+='<fieldset><legend>Deepbrid</legend><p>Premium-Links per API-Key erzeugen. Der Schlüssel bleibt nur für diese Sitzung im Speicher.</p></fieldset><fieldset><legend>LinkSnappy</legend><p>Im eigenen Fenster anmelden. Anschließend das Anmeldefenster schließen.</p></fieldset>'
 button('Konten verwalten',()=>popup('Konten'));button('LinkSnappy öffnen',()=>send('account'));button('Links hinzufügen',addLinks)}
 if(i===4){let input=document.createElement('input');input.placeholder='Name, Anbieter oder Status';p.append(input)
 let out=document.createElement('div');out.className='box';p.append(out)
 input.oninput=()=>{out.replaceChildren();for(const j of jobs.values())if(j.row.textContent.toLowerCase().includes(input.value.toLowerCase())){
 let e=document.createElement('div');e.className='entry';e.textContent=[0,4,5].map(k=>j.row.cells[k].textContent).join('     ');e.onclick=()=>{show(3);$('filter').value='Alle';filterRows();j.row.click();j.row.scrollIntoView({block:'center'})};out.append(e)}}
 input.oninput();input.focus()}
 if(i===5){button('Ordner öffnen',()=>send('folder'));button('Aktualisieren',()=>send('files'));let list=document.createElement('div');list.id='files';list.className='box';p.append(list);send('files')}
 if(i===6){button('Leeren',()=>{$('log').replaceChildren();$('events').replaceChildren();show(6)});let l=$('log').cloneNode(true);l.id='messages';l.hidden=false;l.className='box';p.append(l)}
 if(i===8){p.innerHTML='<div class="split"><div class="box"><b>⊟ Transfer</b><p>　⊟ Session</p><p id="numbers"></p><p>　⊞ Downloads</p><p>　⊞ Verbindungen</p></div><div id="graphs"><canvas></canvas><canvas></canvas><canvas></canvas></div></div>';draw()}
 if(i===9){stylePicker(p);text('Videos, Hoster-Links und normale Dateien werden automatisch erkannt.');button('Konten verwalten',()=>popup('Konten'));button('Downloadordner öffnen',()=>send('folder'));button('Video-Werkzeuge',()=>show(10))}
 if(i===11){for(let n=0;n<labels.length;n++)text(labels[n]+'    —    '+tips[n]);text('Unter Transfers → Links hinzufügen kannst du mehrere Links einfügen. Videos, Hoster-Links und Dateien werden automatisch erkannt. Rechtsklick auf einen Transfer öffnet das Menü. Shared Files zeigt nur lokale Einträge. Es werden keine Dateien freigegeben.')}
}
function fileList(names){if(!$('files'))return;let l=$('files');l.replaceChildren();if(!names.length)l.textContent='Keine lokalen Dateien vorhanden.'
 for(let name of names){let e=document.createElement('div');e.className='entry';e.textContent=name;e.ondblclick=()=>send('reveal',{name});l.append(e)}}
function filterRows(){for(let j of jobs.values())j.row.hidden=!({'Alle':true,'Aktiv':!j.end,'Videos':j.row.cells[4].textContent==='Video','Fertig':j.msg==='Fertig','Fehler':j.end&&j.msg!=='Fertig'})[$('filter').value]}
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
function mini(action){let j=[...jobs].find(([id,j])=>j.row.className==='sel');if(j)send(action,{id:j[0]});else log('Zuerst einen Transfer auswählen.')}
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
function setService([id,name]){const j=jobs.get(id);if(j)j.row.cells[4].textContent=name}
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
let raw=$('links').value.trim()
let urls=[...new Set((raw.match(/https?:\/\/[^\s<>"\]]+/gi)||[]).map(s=>s.replace(/\)$/,x=>s.includes('(')?x:'')))]
if(isWebPage(raw)){linkHint();return}
if(!urls.length){$('hint').textContent='Bitte einen Link einfügen.';return}
try{for(let s of urls){let u=new URL(s);if(!/^https?:$/.test(u.protocol)||u.username||u.password||/\.torrent$/i.test(u.pathname))throw Error()}}catch{$('hint').textContent='Bitte nur HTTP- oder HTTPS-Links ohne Torrents eingeben.';return}
for(let url of urls){let u=new URL(url),id=String(++serial),mode=route(u)
if(mode==='Video')url=u.href;receive(id,'Wartet …',0,u.pathname.split('/').pop()||u.hostname,0,mode)
send('start',{id,mode,url,key:$('key').value.trim()})}
$('filter').value='Alle';filterRows();$('links').value='';$('dlg').close()}
function receive(id,msg,pct,name,size,mode='Entpacken'){
if(!id)return log(msg)
if(!jobs.has(id)){let row=document.querySelector('tbody').insertRow();for(let i=0;i<6;i++)row.insertCell();row.onclick=()=>{document.querySelector('.sel')?.classList.remove('sel');row.className='sel'};row.cells[4].textContent=mode;jobs.set(id,{row,size:0,prev:0})}
let j=jobs.get(id),c=j.row.cells
j.row.oncontextmenu=e=>{
 e.preventDefault();j.row.click()
 let menu=$('ctx');menu.hidden=false;menu.style.left=Math.min(e.clientX,innerWidth-165)+'px';menu.style.top=Math.min(e.clientY,innerHeight-120)+'px'
 for(let action of ['pause','resume','stop','remove']){
 let b=$(action)
 b.disabled=action==='remove'?!j.end:action==='stop'?j.end||!['Lädt …','Pause','In Arbeit …'].includes(j.msg):action==='pause'?j.msg!=='Lädt …':j.msg!=='Pause'
 b.onclick=()=>{if(action==='remove'){j.row.remove();jobs.delete(id);counts()}else send(action,{id});menu.hidden=true}
 }
}
if(name){c[0].innerHTML=icon(c[4].textContent==='Video'?'video':(/\.(rar|zip|7z)$/i.test(name)||c[4].textContent==='Entpacken')?'box':'add',14);c[0].append(name);c[0].title=name}
j.size=size||j.size;j.end=pct===100||pct<0;c[1].textContent=j.size?(j.size/1048576).toFixed(2)+' MB':'–'
c[3].innerHTML='<div><span class="'+(pct===100?'done':'')+'" style="width:'+Math.max(0,pct)+'%"></span></div>'
c[5].textContent=c[5].title=msg
if(j.msg!==msg)log(c[0].textContent+' – '+msg,j);j.msg=msg;counts();filterRows()}
function setPaused(n,paused){const j=jobs.get(String(n));if(j&&!j.end){j.msg=paused?'Pause':'Lädt …';j.row.cells[5].textContent=j.msg;counts()}}
document.addEventListener('mousedown',e=>{if(!$('ctx').contains(e.target))$('ctx').hidden=true})
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('ctx').hidden=true})
function counts(){$('count').textContent='Downloads ('+jobs.size+')';$('active').textContent='Aktiv '+[...jobs.values()].filter(j=>!j.end&&j.msg!=='Pause').length}
function clearDone(){for(let [id,j] of jobs)if(j.msg==='Fertig'){j.row.remove();jobs.delete(id)}counts()}
setInterval(()=>{let total=0;for(let j of jobs.values()){let v=j.end?0:Math.max(0,j.size-j.prev)/1024;j.prev=j.size;total+=v;j.row.cells[2].textContent=v?v.toFixed(1)+' KB/s':'–'}historyData.push([total,[...jobs.values()].filter(j=>!j.end).length,[...jobs.values()].filter(j=>j.msg==='Fertig').length]);if(historyData.length>120)historyData.shift();draw();$('speed').textContent='↓ '+total.toFixed(1)+' KB/s'},1000)
log('demule v0.3.7 bereit. Der Esel ist zurück!')
log('Transfers → Links hinzufügen für Dateien und YouTube. Konten unter Servers, Updates unter Tools.')
toolsReady()
