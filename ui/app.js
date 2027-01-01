const $=id=>document.getElementById(id)
function send(action,fields={}){window.webkit.messageHandlers.app.postMessage({action,...fields})}
function icon(id){return '<i style="display:inline-block;vertical-align:middle;margin-right:3px;width:16px;height:16px;background:var(--'+({video:'film',box:'zip',folder:'ordner',music:'note'}[id]||'arrow')+')"></i>'}
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
$('titlebar').onmousedown=e=>{if(e.target.tagName==='BUTTON')return;if(e.detail===2)send('min');else send('drag')}

// ---- Leiste und Seiten
const labels=['Disconnect','Kad','Servers','Transfers','Search','Shared Files','Messages','IRC','Statistics','Options','Tools','Help']
const tips=['Alle Downloads anhalten oder weiterlaufen lassen','Motor und Verbindung','Konten für Deepbrid, LinkSnappy und alle Hoster','Alle Downloads','Kleiner Browser mit Werbeblocker','Geladene Dateien und entpackte Ordner','Alles, was der Esel zu melden hat','Linksammler: neue Links prüfen und starten','Live-Statistik','Alle Einstellungen','Updates und Werkzeuge','Hilfe']
const settings={clipboard:false,autostart:false,home:'https://duckduckgo.com/',cols:{},dirs:[],blocker:true,split:0,sort:{},youtube:false,ytStamp:0,ytQuality:'best',ytParallel:3,ytFolder:'',dirMusic:'',dirVideo:'',dirArchive:'',ytMode:'video',ytList:'ask',ytAudio:'mp3',ytTags:true,ytNumber:true,ytSubs:false,ytLang:'de,en',ytCover:true,lastUpdate:0,bremse:null,bremsTempo:500,weg:[],toene:true,entpackOrte:[],entpackImmer:{},tmdb:'',ytGebremst:0,nacht:false,nachtVon:1,nachtBis:7,schauDlc:true,archivTage:3}
const stats={since:0,starts:0,total:0,files:0,packs:0,bad:0,unpacked:0,popups:0,peak:0,seconds:0,hours:{},days:{},hosts:{}}
const videos=[],QUALITY=[['best','Beste Qualität'],['2160','4K (2160p)'],['1440','1440p'],['1080','1080p'],['720','720p'],['480','480p'],['audio','Musik (nur Ton)']]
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
 $('ctx').hidden=true;document.querySelector('main').hidden=i!==3;$('grab').hidden=i!==7
 const p=$('page');p.className='';p.hidden=i===3||i===7;p.replaceChildren()
 syncWeb();if(i===3||i===7){downloads.paint();grabber.paint();return}
 p.append(el('h3',labels[i]+'  –  '+tips[i]))
 const button=(label,fn)=>{const b=el('button',label);b.onclick=fn;p.append(b);return b}
 const text=line=>{p.append(el('p',line))}
 if(i===1){
  text(motor.text);if(motor.version)text('JDownloader '+motor.version+' läuft unsichtbar im Hintergrund.')
  text('Downloads: '+({RUNNING:'laufen',PAUSE:'gebremst (Pause)',IDLE:'angehalten',STOPPED_STATE:'angehalten',STOPPING:'werden angehalten'}[dlState]||dlState)+'   ·   Click’n’Load: '+(ready?'bereit':'noch nicht bereit'))
  button('Konten',()=>show(2));button('Motor neu starten',()=>send('motor'))
 }
 if(i===2)accountsPage(p)
 if(i===4){browserPage(p);return}
 if(i===5){sharedPage(p);return}
 if(i===6){messagesPage(p);return}
 if(i===8){statsPage(p);return}
 if(i===9)optionsPage(p)
 if(i===10){
  text(motor.text)
  const state=text(updateText());p.lastChild.id='updtext'
  button('Nach Updates suchen',()=>checkUpdate(true))
  button('DLC öffnen …',()=>send('container'));button('Motor neu starten',()=>send('motor'))
  const f=el('fieldset'),x=el('select');f.append(el('legend','Nach dem letzten Download'));for(const [v,t] of [['','Nichts tun'],['schlaf','Mac schlafen legen'],['aus','Mac ausschalten']]){const o=el('option',t);o.value=v;x.append(o)};x.value=danach;x.onchange=()=>danachSetzen(x.value)
  f.append(optionRow('Wenn alles geladen und entpackt ist',x,'Gilt für dieses eine Mal. Vorher zählt der Esel eine Minute herunter, da kannst du noch abbrechen.'));p.append(f);button('Ausblenden',()=>send('weg')).title='deMule verschwindet und läuft weiter. Der Eselkopf oben in der Menüleiste holt es zurück.'
  button('Mini-Esel',()=>mini(true)).title='Kleines Fenster mit Tempo und Balken. Doppelklick darauf bringt deMule zurück.'
  text('Archive werden nach dem Download automatisch entpackt. Passwörter und alles Weitere dazu unter Options.')
 }
 if(i===11){for(let n=0;n<labels.length;n++)text(labels[n]+'    —    '+tips[n]);text('Links einfügen, auf Click’n’Load klicken oder DLC-Dateien ins Fenster ziehen. YouTube-Links gehen genauso. Klick auf eine Spalte sortiert, der Balken über Messages lässt sich verschieben. Alles landet im Linksammler (IRC) und startet von dort. Mehrere Einträge mit ⌘-Klick, ⇧-Klick oder ⌘A auswählen, Rechtsklick öffnet das Menü. Start, Pause und Stopp gelten für die Auswahl, ohne Auswahl für alle.')}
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
  option.innerHTML='<span aria-hidden="true" class="sample frame" data-style="'+key+'"><span class="chrome"><b>deMule</b><i class="min"></i><i class="zoom"></i><i class="close"></i></span></span><input type="radio" name="style" value="'+key+'"><span>'+label+'</span>'
  const input=option.querySelector('input')
  input.checked=document.body.dataset.style===key
  input.onchange=()=>{if(input.checked)setFrame(key)}
  list.append(option)
 }
 parent.append(box)
}

// ---- Meldungen
let book=[],bookTimer=0
// Art: ok, bad, fun oder leer. Ohne Angabe wird sie aus dem Text erkannt.
function log(msg,item,kind){
 if(!msg)return
 if(kind==null)kind=/Fehler|nicht geklappt|nicht möglich|Offline|nicht angenommen|konnte nicht|ungültig|nicht gefunden|nicht verfügbar|falsch|failed|error|invalid/i.test(msg)?'bad':/bereit|Fertig|geladen|gespeichert|erfolgreich|aktuell|entpackt nach|Entpacken OK|hinzugefügt/i.test(msg)?'ok':''
 const row=$('events').insertRow(0);for(let i=0;i<5;i++)row.insertCell()
 const c=row.cells,now=Date.now();c[0].textContent=new Date(now).toLocaleTimeString('de-CH')
 if(item){
  const pct=item.bytesTotal?100*(item.bytesLoaded||0)/item.bytesTotal:0
  c[1].textContent=item.name;c[2].textContent=item.host||'';c[3].innerHTML='<div><span class="'+(item.finished?'done':'')+'" style="width:'+pct+'%"></span></div>';c[4].textContent=msg
 }else{c[1].colSpan=4;for(let i=2;i<5;i++)c[i].hidden=true;c[1].textContent=msg}
 const text=(item?item.name+' – ':'')+msg
 row.title=text;row.className='k-'+kind;row.onclick=()=>show(6)
 while($('events').rows.length>400)$('events').deleteRow(-1)
 $('status').textContent=text
 const e={t:now,k:kind,x:text};book.push(e);if(book.length>4000)book.splice(0,500)
 if(!bookTimer)bookTimer=setTimeout(()=>{bookTimer=0;send('store',{name:'protokoll',text:JSON.stringify(book.slice(-3000))})},4000)
 if(kind==='bad'){const w=why(msg);if(w)eselSagt((item?'„'+item.name+'“: ':'')+msg.replace(/:\s*(getaddrinfo|connect |read |Error|ERR_|HTTP|java\.).*$/i,'.').slice(0,110),w)}
 if(kind==='bad'){letzterFehler=now;if(now-fehlerTon>20000){fehlerTon=now;ton('Basso')}}
 const open=$('messages');if(open&&bookFits(e)){const low=open.scrollHeight-open.scrollTop-open.clientHeight<40;open.append(bookLine(e));if(low)open.scrollTop=open.scrollHeight}
}
const QUIPS={
 start:['Der Esel spitzt die Ohren und trabt los.','Hufe gewetzt, Leitung glüht.','I-aah! Da geht was.','Der Esel hat das Paket im Maul und rennt.'],
 done:['Der Esel legt das Paket vor die Tür und will eine Karotte.','Sauber abgeliefert. Kein Byte verloren.','Erledigt. Der Esel klopft sich den Staub vom Fell.','Auftrag ausgeführt, Chef.'],
 unpack:['Der Esel hat das Paket mit den Zähnen aufgemacht.','Schleife auf, Inhalt raus. Passt.','Ausgepackt. Das Papier frisst der Esel selbst.'],
 bad:['Der Esel ist gestolpert, steht aber schon wieder.','Da war ein Zaun. Der Esel sucht einen Umweg.','Störrisch ist hier ausnahmsweise nicht der Esel.'],
 idle:['Der Esel kaut Heu und wartet auf Arbeit.','Alles ruhig im Stall.','Der Esel zählt Schafe. Und verzählt sich.','Der Esel hat die Leitung geputzt. Glänzt wieder.'],
 add:['Der Esel schnuppert an den neuen Links.','Neue Ladung im Stall.','Der Esel sortiert die Pakete nach Größe. Oder nach Geruch.']}
let quip=0
let letzterFehler=0,fehlerTon=0
const ton=name=>{if(settings.toene)send('ton',{name})}
function joke(kind,always){const now=Date.now();if(!always&&now-quip<45000)return;quip=now;const l=QUIPS[kind];log(l[Math.floor(Math.random()*l.length)],null,'fun')}
// Kurze Erklärung zu Meldungen vom Hoster: was ist los, was passiert jetzt
const WHY=[
 [/nicht angeschlossen|no such file|not mounted/i,'Der Ordner ist weg, in den der Esel abladen soll. Ist die Festplatte angesteckt?'],
 [/speicher|disk|no space|zu wenig platz|not enough/i,'Der Stall ist voll: Auf der Festplatte ist zu wenig Platz. Etwas löschen, dann Rechtsklick → Fortsetzen.'],
 [/schreib|write|permission|berechtigung|read.?only/i,'Der Esel darf in diesen Ordner nichts legen. Unter Options → Downloads einen anderen Ordner wählen.'],
 [/passwor/i,'Das Paket hat ein Schloss und der Esel keinen Schlüssel. Passwort unter Options → Entpacken eintragen, dann Rechtsklick → Mehr → Jetzt entpacken.'],
 [/crc|hash|beschädigt|corrupt|defekt/i,'Das Paket ist unterwegs kaputtgegangen. Rechtsklick → Mehr → Von vorn laden hilft meistens.'],
 [/entpack.*fehl|extract.*fail|fehler.*entpack|volume|part fehlt/i,'Das Paket geht nicht auf. Oft fehlt ein Teil oder das Passwort. Erst prüfen, ob alle Parts fertig sind.'],
 [/getaddrinfo|ENOTFOUND|offline.*internet|internet.*offline|network|netzwerk|verbindung|connect|timeout|timed out/i,'Die Leitung ist tot, der Esel kommt nicht durch. Internet prüfen, danach geht es von selbst weiter.'],
 [/kurzzeitig nicht|temporar|unavailable|50[234]/i,'Beim Hoster macht gerade keiner auf. Der Esel klopft später von selbst nochmal an.'],
 [/offline|nicht gefunden|file not found|gelöscht|404/i,'Beim Hoster liegt diese Datei nicht mehr. Da hilft nur ein anderer Link.'],
 [/captcha/i,'Der Hoster will wissen, ob du ein Mensch bist. Der Esel ist keiner, das Captcha musst du lösen.'],
 [/premium|konto|account|traffic|limit|quota|guthaben/i,'Das Konto reicht dafür gerade nicht. Unter Servers nachsehen, ob es noch Volumen hat und den Hoster kann.'],
 [/existiert bereits|exists/i,'Die Datei liegt schon im Zielordner. Zweimal schleppt der Esel nicht.'],
 [/youtube|anmeldung|login|sign in/i,'YouTube lässt den Esel nicht rein. Unter Servers neu anmelden und nochmal versuchen.'],
 [/motor|jdownloader/i,'Der Motor stottert. Unter Tools den Motor neu starten, die Downloads bleiben erhalten.'],
 [/tag|lied|cover/i,'Die Datei lässt sich nicht beschriften. Vielleicht ist sie gerade offen oder schreibgeschützt.'],
 [/skript/i,'Im Skript steckt ein Fehler. Der Esel führt es lieber nicht aus.'],
 [/werbeblocker/i,'Der Esel findet seine Werbelisten nicht. deMule einmal neu starten.']]
function why(s){const w=WHY.find(w=>w[0].test(s));return w?w[1]:''}
// Kleine Sprechblase vom Esel, wenn etwas schiefgeht: was ist los und was hilft
let eselUhr=0;const eselSchon=new Map()
function eselSagt(titel,text,taste,fn){
 const now=Date.now(),k=titel+text;if(!taste&&now-(eselSchon.get(k)||0)<60000)return;eselSchon.set(k,now)
 let b=$('esel');if(!b){b=el('div');b.id='esel';document.body.append(b)}
 const zu=()=>{b.hidden=true},x=el('button','×');x.title='Schließen';x.onclick=zu
 const t=el('div');t.append(el('b',titel),el('p',text));if(taste){const q=el('button',taste);q.onclick=()=>{zu();fn()};t.append(q)}
 const blase=el('div',null,'blase');t.className='';blase.append(t,x);const neu=b.hidden||!b.firstChild;b.replaceChildren(blase,el('i'));b.hidden=false;if(neu){b.classList.remove('kommt');void b.offsetWidth;b.classList.add('kommt')}clearTimeout(eselUhr);eselUhr=setTimeout(zu,taste?14000:9000)
}
// Öffnen, und wenn es nicht geht, sagen warum
const fragen=[]
function gibtEs(paths){return new Promise(r=>{fragen.push(r);send('check',{paths:paths.join('\n')})})}
async function oeffne(art,path){
 if(!path)return
 const disk=/^\/Volumes\/([^/]+)/.exec(path),oben=path.slice(0,path.lastIndexOf('/')),name=path.split('/').pop(),da=new Set(await gibtEs([path,path+'.part',oben,...(disk?[disk[0]]:[])]))
 if(da.has(path)||art==='launch'&&da.has(path+'.part'))return send(art,{path})
 const sag=(t,x,...m)=>{log(t+' '+x,null,'');eselSagt(t,x,...m)}
 if(disk&&!da.has(disk[0]))return sag('Die Festplatte „'+disk[1]+'“ ist nicht da.','Dort hat der Esel alles abgelegt. Platte anschließen und einschalten, dann nochmal öffnen.')
 if(art==='folder')return sag('Der Ordner „'+name+'“ ist weg.','Er wurde verschoben, umbenannt oder gelöscht. Der Esel hat ihn nicht gefressen, ehrlich. Vielleicht liegt er im Papierkorb.','Ordner darüber öffnen',()=>send('folder',{path:oben}))
 if(da.has(oben))return sag('„'+name+'“ liegt nicht mehr hier.','Der Ordner ist noch da, die Datei nicht. Nach dem Entpacken räumt der Esel Archive weg, sonst wurde sie verschoben oder gelöscht.','Ordner öffnen',()=>send('folder',{path:oben}))
 sag('„'+name+'“ ist mitsamt Ordner weg.','Der ganze Ordner wurde verschoben, umbenannt oder gelöscht. Vielleicht liegt er im Papierkorb.')
}
let bookKind='alle',bookText=''
function bookFits(e){return (bookKind==='alle'||e.k===bookKind)&&(!bookText||e.x.toLowerCase().includes(bookText))}
function bookLine(e){const d=el('div',null,'k-'+e.k);d.append(el('i',new Date(e.t).toLocaleString('de-CH',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})),el('span',e.x));return d}
function messagesPage(p){
 const bar=el('div',null,'row'),sel=el('select'),find=el('input'),l=el('div',null,'box');l.id='messages'
 for(const [v,t] of [['alle','Alles'],['ok','Was geklappt hat'],['bad','Was schiefging'],['fun','Nur der Esel']]){const o=el('option',t);o.value=v;sel.append(o)};sel.value=bookKind
 find.placeholder='Im Protokoll suchen';find.value=bookText
 const fill=()=>{const list=book.filter(bookFits);l.replaceChildren(...list.slice(-1500).map(bookLine));if(!list.length)l.textContent='Nichts dabei.';l.scrollTop=l.scrollHeight}
 sel.onchange=()=>{bookKind=sel.value;fill()};find.oninput=()=>{bookText=find.value.trim().toLowerCase();fill()}
 const b=(t,f)=>{const x=el('button',t);x.onclick=f;return x}
 bar.append(sel,find,b('Kopieren',()=>{send('copy',{text:bookDump()});log('Protokoll kopiert.')}),b('Speichern …',()=>send('export',{name:'deMule-Protokoll.txt',text:bookDump()})),b('Leeren',()=>{book=[];$('events').replaceChildren();send('store',{name:'protokoll',text:'[]'});fill()}))
 p.append(bar,l);fill()
}
function bookDump(){return book.filter(bookFits).map(e=>new Date(e.t).toLocaleString('de-CH')+'  '+e.x).join('\n')}

// ---- Verbindung zum Motor
let calm=false,callId=0;const calls=new Map()
async function jd(path,...args){
 // Während eines leisen Neustarts warten statt zu scheitern
 for(let i=0;calm&&!ready&&i<240;i++)await wait(250)
 return new Promise((ok,no)=>{const id=String(++callId);calls.set(id,[ok,no]);send('jd',{id,path,params:JSON.stringify(args)})})
}
function jdReply([id,good,text]){
 const c=calls.get(id);if(!c)return;calls.delete(id)
 let v;try{v=JSON.parse(text)}catch{v={data:text}}
 if(good)c[0](v.data);else c[1](Error(v.type||v.data||'keine Antwort'))
}
async function act(what,promise){try{return await promise}catch(e){log(what+' hat nicht geklappt: '+e.message)}finally{setTimeout(poll,150)}}
function engine([state,text]){
 if(state==='pause'){ready=false;return}
 if(state==='leise'){ready=true;calm=false;afterQuiet();return}
 calm=false;motor.state=state;motor.text=text;log(text)
 const was=ready;ready=state==='bereit'
 if(ready&&!was)connected()
 if(page===1||page===10)show(page)
}
let begruesst=false
async function connected(){
 try{
  setTimeout(()=>checkUpdate(false),20000);setTimeout(youtubeFresh,45000);if(settings.scripts)setTimeout(scriptsOn,4000)
  motor.version=String(await jd('/jd/getCoreRevision'))
  folder=await jd('/config/get',GENERAL,null,'DefaultDownloadFolder')||'';$('folder').textContent=folder.split('/').slice(-2).join(' / ')
  const list=await accounts();for(const a of list)if(a.errorString)log('Konto '+a.hostname+': '+a.errorString);else log('Konto '+a.hostname+' ist bereit.')
  restZeigen();if(!begruesst){begruesst=true;setTimeout(tagesSatz,6000)}
  if(!list.length)log('Noch kein Konto. Unter Servers Deepbrid oder LinkSnappy eintragen.')
 }catch(e){log('Verbindung zum Motor: '+e.message)}
 if(page===1||page===2)show(page)
}
function restore(d){
 const read=(t,f)=>{try{const v=JSON.parse(t);if(v)f(v)}catch{}}
 read(d.settings,v=>Object.assign(settings,v));read(d.protokoll,v=>{if(Array.isArray(v))book=[...v,...book]});read(d.verlauf,v=>{if(Array.isArray(v))past=v});read(d.statistik,v=>Object.assign(stats,v));read(d.videos,v=>{for(const x of v){if(x.state==='run')x.state='wait';x.speed=0;videos.push(x)};setTimeout(()=>videos.filter(x=>x.looking||x.early).forEach(videoProbe),3000)})
 stats.starts++;if(!stats.since)stats.since=Date.now();paintHeads();applySplit();document.querySelectorAll('table[data-tree],table[data-cols]').forEach(colApply)
 if(!settings.blocker)send('web',{cmd:'blocker',on:'0'})
 send('clipboard',{on:settings.clipboard?'1':'0'});setTimeout(()=>send('youtube',{cmd:'warm'}),4000)}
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
// Jede Datei zeigt, was sie ist: Archiv, Film, Musik oder etwas anderes
const ARCHIVE=/\.(rar|zip|7z|r\d\d|tar|gz|bz2|xz|\d{3})$/i,FILM=/\.(mkv|mp4|avi|mov|webm|m4v|wmv|mpe?g|ts|flv|vob)$/i,TON=/\.(mp3|m4a|flac|ogg|opus|wav|aac|wma|aiff)$/i,DABEI=/\.(srt|sub|idx|ass|nfo|sfv|jpe?g|png|txt)$/i
function art(l){return ARCHIVE.test(l.name)?'box':TON.test(l.name)||l.ton?'music':FILM.test(l.name)||l.host==='youtube.com'?'video':'add'}
// Wie ein Paket aussieht: 'einzeln' (jede Datei eine eigene Zeile), 'box' (Archive) oder 'folder'
function packArt(p){
 const k=p.kids;if(!k.length)return 'box'
 const arten=k.map(art),media=x=>x==='video'||x==='music'
 if(k.length===1)return arten[0]==='box'?'box':'einzeln'
 if(p.playlist)return 'folder'
 if(arten.some(media)&&k.every((l,i)=>media(arten[i])||DABEI.test(l.name)))return 'einzeln'
 return arten.some(a=>a==='box')&&k.every((l,i)=>arten[i]==='box'||DABEI.test(l.name))?'box':'folder'
}
class Tree{
 constructor(body,cols,paintRow,menu){
  Object.assign(this,{body,cols,paintRow,menu,rows:new Map(),order:[],shut:new Map(),packages:[],links:[],anchor:null,filter:()=>true})
  body.closest('.box').addEventListener('mousedown',e=>{if(!e.target.closest('tr'))this.select([])})
 }
 set(packages,links){this.packages=packages;this.links=links;this.paint()}
 // Pakete kommen immer zugeklappt an, im Linksammler wie in den Downloads
 open(p){return this.shut.has(p.uuid)?!this.shut.get(p.uuid):!!this.filtering}
 paint(){
  const kids=new Map();for(const l of this.links){if(!kids.has(l.packageUUID))kids.set(l.packageUUID,[]);kids.get(l.packageUUID).push(l)}
  const want=[]
  for(const p of this.sorted(this.packages.map(p=>{p.kids=kids.get(p.uuid)||[];return p}))){
   const list=this.sorted(p.kids.filter(this.filter))
   if(!list.length&&this.filtering)continue
   p.art=packArt(p);if(p.art==='einzeln'){for(const l of list)want.push(['l'+l.uuid,l,true]);continue}
   want.push(['p'+p.uuid,p])
   if(p.kids.length>1&&this.open(p))for(const l of list)want.push(['l'+l.uuid,l])
  }
  const keys=new Set(want.map(w=>w[0]))
  for(const [k,r] of this.rows)if(!keys.has(k)){r.remove();this.rows.delete(k)}
  want.forEach(([k,d,solo],n)=>{
   let r=this.rows.get(k)
   if(!r){
    r=el('tr');for(let i=0;i<this.cols;i++)r.insertCell();r.key=k;this.rows.set(k,r)
    r.onmousedown=e=>this.pick(r,e)
    r.oncontextmenu=e=>{e.preventDefault();this.menu(e)}
    r.ondblclick=()=>this.twice(r)
   }
   r.data=d;r.solo=!!solo;r.pkg=k[0]==='p'
   if(this.body.children[n]!==r)this.body.insertBefore(r,this.body.children[n]||null)
   r.classList.toggle('off',!d.enabled);r.classList.toggle('pkg',r.pkg)
   this.paintRow(r,d)
  })
  this.order=want.map(w=>this.rows.get(w[0]))
 }
 sorted(list){const o=settings.sort[this.id];if(!o)return list;const f=SORT[o.key][1];return [...list].sort((a,b)=>{const x=f(a),y=f(b);return (typeof x==='string'?x.localeCompare(y,'de',{numeric:true}):x-y)*o.dir})}
 name(r,d,file){
  const c=r.cells[0],sig=d.name+(r.pkg?this.open(d)+'/'+d.childCount+d.art:r.solo+art(d))
  if(c.sig===sig)return;c.sig=sig;c.replaceChildren()
  if(r.pkg){
   const t=el('span',this.open(d)?'⊟':'⊞','twist');t.onmousedown=e=>{e.stopPropagation();this.toggle(d)};c.append(t)
   if(d.kids.length===1){t.textContent='';t.style.visibility='hidden'}
   c.insertAdjacentHTML('beforeend',icon(d.art));c.append(d.name+(d.kids.length===1?'':'  ('+d.childCount+')'))
  }else{const s=el('span',null,r.solo?'indent solo':'indent');c.append(s);s.insertAdjacentHTML('afterend',icon(art(d)));c.append(d.name)}
  c.title=d.name
 }
 toggle(p){this.shut.set(p.uuid,this.open(p));this.paint()}
 twice(r){if(r.pkg)this.toggle(r.data);else if(r.data.finished){const p=this.packages.find(p=>p.uuid===r.data.packageUUID);if(p)oeffne('reveal',p.saveTo+'/'+r.data.name)}}
 selected(){return this.order.filter(r=>r.classList.contains('sel'))}
 select(rows){for(const r of this.rows.values())r.classList.toggle('sel',rows.includes(r));this.anchor=rows[0]||null;this.neu?.()}
 all(){for(const r of this.order)r.classList.add('sel');this.neu?.()}
 pick(r,e){
  const on=r.classList.contains('sel')
  if(e.button===2||e.ctrlKey){if(!on)this.select([r]);return}
  if(e.shiftKey&&this.order.includes(this.anchor)){
   const a=this.order.indexOf(this.anchor),b=this.order.indexOf(r),keep=this.anchor
   this.select(this.order.slice(Math.min(a,b),Math.max(a,b)+1));this.anchor=keep
  }else if(e.metaKey){r.classList.toggle('sel');this.anchor=r;this.neu?.()}
  else this.select([r])
 }
 // Auswahl als [Link-Nummern, Paket-Nummern]; ein gewähltes Paket schließt seine Links ein
 every(){
  const rows=this.selected(),packs=rows.filter(r=>r.pkg).map(r=>r.data.uuid)
  return [rows.filter(r=>!r.pkg&&!packs.includes(r.data.packageUUID)).map(r=>r.data.uuid),packs]
 }
 ids(){return this.every().map(a=>a.filter(x=>typeof x==='number'))}
 videos(){return this.items().filter(x=>typeof x.uuid==='string').map(x=>videos.find(v=>v.uuid===x.uuid)).filter(Boolean)}
 items(){const [l,p]=this.every();return this.links.filter(x=>l.includes(x.uuid)||p.includes(x.packageUUID))}
 reveal(key){const l=this.links.find(l=>'l'+l.uuid===key);if(l){this.shut.set(l.packageUUID,false);this.paint()};const r=this.rows.get(key);if(r){this.select([r]);r.scrollIntoView({block:'center'})}}
 move(d){const at=this.order.indexOf(this.anchor),r=this.order[Math.max(0,Math.min(this.order.length-1,at<0?0:at+d))];if(r){this.select([r]);r.scrollIntoView({block:'nearest'})}}
}
const set=(c,t)=>{if(c.textContent!==t){c.textContent=t;c.title=t}}
const least=(d,k)=>d.kids?Math.min(...d.kids.map(l=>l[k]||Infinity)):d[k]||0,most=(d,k)=>d.kids?Math.max(0,...d.kids.map(l=>l[k]||0)):d[k]||0
const done=d=>d.finished?100:d.bytesTotal>0?100*(d.bytesLoaded||0)/d.bytesTotal:0
const PRIOS=['HIGHEST','HIGHER','HIGH','DEFAULT','LOW','LOWER','LOWEST']
const SORT={name:['Dateiname',d=>d.name],size:['Größe',d=>d.bytesTotal||0],speed:['Tempo',d=>d.speed||0],progress:['Fortschritt',done],host:['Hoster',d=>(d.hosts||[d.host||'']).join()],status:['Status',d=>cleanStatus(d.status)||d.availability||(d.offlineCount?'OFFLINE':'')],eta:['Restzeit',d=>d.eta>0?d.eta:1e12],prio:['Priorität',d=>PRIOS.indexOf(d.priority||'DEFAULT')],added:['Hinzugefügt am',d=>least(d,'addedDate')],finished:['Fertig am',d=>most(d,'finishedDate')]}
function setSort(tree,key,dir){
 const o=settings.sort[tree.id]
 if(!key)delete settings.sort[tree.id]
 else if(dir)settings.sort[tree.id]={key,dir}
 else if(!o||o.key!==key)settings.sort[tree.id]={key,dir:1}
 else if(o.dir===1)o.dir=-1;else delete settings.sort[tree.id]
 saveSettings();paintHeads();tree.paint()
}
function paintHeads(){document.querySelectorAll('th[data-key]').forEach(h=>{const o=settings.sort[h.closest('table').dataset.tree],on=o&&o.key===h.dataset.key;h.textContent=SORT[h.dataset.key][0]+(on?(o.dir>0?'  ▲':'  ▼'):'');h.title='Klick: aufsteigend, absteigend, normal. Rechtsklick: mehr Sortierungen.'})}
document.querySelectorAll('th[data-key]').forEach(h=>{
 const tree=()=>h.closest('table').dataset.tree==='d'?downloads:grabber
 h.onclick=()=>{if(!colDrag)setSort(tree(),h.dataset.key)}
 h.oncontextmenu=e=>{e.preventDefault();const t=tree(),o=settings.sort[t.id],keys=t===downloads?['name','added','finished','size','progress','speed','eta','host','status','prio']:['name','added','size','host','status','prio']
  openMenu(e,'Sortieren nach',[{label:'Normal (wie hinzugefügt)',on:!o,fn:()=>setSort(t)},{label:'Spaltenbreiten zurücksetzen',off:!settings.cols[t.id],fn:()=>{delete settings.cols[t.id];saveSettings();colApply(h.closest('table'))}},null,...keys.map(k=>({label:SORT[k][0],on:o?.key===k,sub:[{label:'▲  Aufsteigend',on:o?.key===k&&o.dir>0,fn:()=>setSort(t,k,1)},{label:'▼  Absteigend',on:o?.key===k&&o.dir<0,fn:()=>setSort(t,k,-1)}]}))])}
})
// ---- Spalten mit der Maus breiter oder schmaler ziehen. Die letzte füllt den Rest.
let colDrag=null
const colHeads=t=>[...t.tHead.rows[0].cells],colKey=t=>t.dataset.tree||t.dataset.cols
function colApply(t){
 const w=settings.cols[colKey(t)],h=colHeads(t),ok=w&&w.length===h.length
 h.forEach((c,i)=>{if(c.start===undefined)c.start=c.style.width;c.style.width=ok?(i<h.length-1?w[i]+'px':''):c.start})
 t.style.minWidth='100%';t.style.width=ok?w.reduce((a,b)=>a+b,0)+'px':'';downloads.paint()
}
function colAt(e){ // rechter Rand einer Spalte, oder linker Rand der nächsten
 const c=e.target.closest?.('table[data-tree] th,table[data-cols] th');if(!c)return null
 const q=c.getBoundingClientRect(),h=colHeads(c.closest('table')),i=h.indexOf(c),n=q.right-e.clientX<6?i:e.clientX-q.left<5?i-1:-1
 return n>=0?{t:c.closest('table'),n}:null
}
addEventListener('mousemove',e=>{
 if(!colDrag){document.body.classList.toggle('colsize',!!colAt(e));return}
 const d=colDrag,w=[...d.w];w[d.n]=Math.max(28,Math.round(d.w[d.n]+e.clientX-d.x));settings.cols[colKey(d.t)]=w;colApply(d.t)
})
addEventListener('mousedown',e=>{
 const a=e.button===0&&colAt(e);if(!a)return
 e.preventDefault();e.stopPropagation();const w=colHeads(a.t).map(c=>Math.round(c.getBoundingClientRect().width));if(a.n<w.length-1)w[w.length-1]=Math.min(w[w.length-1],80)
 colDrag={...a,x:e.clientX,w}
},true)
addEventListener('mouseup',()=>{if(colDrag){saveSettings();setTimeout(()=>{colDrag=null})}},true)
const downloads=new Tree($('downloads'),7,function(r,d){
 const c=r.cells,run=r.pkg?d.kids.some(l=>l.running):d.running;this.name(r,d)
 set(c[1],d.bytesLoaded>0&&d.bytesTotal>d.bytesLoaded?size(d.bytesLoaded)+' / '+size(d.bytesTotal):size(d.bytesTotal))
 set(c[2],rate(run?d.speed:0))
 if(!c[3].firstChild)c[3].append(el('canvas',null,'chunks'))
 chunks(c[3].firstChild,r.pkg?d.kids:[d]);c[3].title=(r.pkg?packDone(d):done(d)).toFixed(1)+' %'
 set(c[4],r.pkg?(d.hosts||[]).join(', '):d.host||'')
 const allein=r.pkg&&d.kids.length===1?d.kids[0]:null,k=allein?kind(allein):r.pkg?'':kind(d)
 set(c[5],cleanStatus(d.status)||allein&&cleanStatus(allein.status)||(r.pkg&&!allein?packText(d,run):{done:'Fertiggestellt',pause:'Pausiert',run:'Lädt …',wait:dlState==='RUNNING'||typeof (allein||d).uuid==='string'?'Wartet':'Angehalten'}[k]||''))
 set(c[6],run&&d.eta>0?duration(d.eta):'–')
},downloadMenu);downloads.id='d'
const ONLINE={ONLINE:'Online',OFFLINE:'Offline',TEMP_UNKNOWN:'Gerade nicht prüfbar',UNKNOWN:'Wird geprüft …'}
const grabber=new Tree($('grabbed'),5,function(r,d){
 const c=r.cells;this.name(r,d);set(c[1],size(d.bytesTotal));set(c[2],r.pkg?(d.hosts||[]).join(', '):d.host||'')
 const s=r.pkg?(d.onlineCount===d.childCount?'Online':d.offlineCount===d.childCount?'Offline':(d.onlineCount||0)+' von '+d.childCount+' online'):d.comment&&d.availability==='OFFLINE'?d.comment:ONLINE[d.availability]||'Wird geprüft …'
 set(c[3],s);r.classList.toggle('bad',r.pkg?d.offlineCount>0:d.availability==='OFFLINE');set(c[4],PRIO[d.priority||'DEFAULT']||'')
},grabMenu);grabber.id='g'

// ---- Chunk-Balken wie bei eMule: schwarz = da, gelb = kommt gerade, blau = Quellen vorhanden
// (je dunkler, desto mehr), rot = gerade keine Quelle. Gespielt, aber die Menge stimmt genau.
// Bei YouTube ist die Größe vor dem Laden oft unbekannt: dann zählt die Datei so viel wie der Durchschnitt der anderen
function packText(p,run){const n=p.kids.filter(k=>k.finished).length,m=p.kids.length;return n===m&&m?'Fertiggestellt':(run?'Lädt …  ':'')+n+' von '+m+' fertig'}
function gewichte(kids){const da=kids.filter(k=>k.bytesTotal>0),m=da.length?da.reduce((n,k)=>n+k.bytesTotal,0)/da.length:1;return kids.map(k=>k.bytesTotal>0?k.bytesTotal:m)}
function packDone(p){const g=gewichte(p.kids);let a=0,b=0;p.kids.forEach((k,i)=>{b+=g[i];a+=k.finished?g[i]:Math.min(g[i],k.bytesLoaded||0)});return b?100*a/b:p.finished?100:0}
function dice(n){let t=(n+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
const orders=new Map()
function seedOf(l){let h=7;for(const c of l.name)h=Math.imul(h,31)+c.charCodeAt(0)|0;return h}
function order(seed,n){
 const key=seed+'/'+n;let o=orders.get(key);if(o)return o
 // Anfang und Ende holt eMule gern zuerst (Vorschau), der Rest kommt kreuz und quer
 const list=[...Array(n).keys()].map(i=>[i,dice(seed+i*7919)*(i===0?.06:i===n-1?.12:1)]).sort((a,b)=>a[1]-b[1]).map(a=>a[0])
 o=[];list.forEach((c,rank)=>o[c]=rank);if(orders.size>600)orders.clear();orders.set(key,o);return o
}
function parts(l){
 const n=Math.max(10,Math.min(70,Math.round((l.bytesTotal||0)/9728000)||10)),want=done(l)/100*n
 // q so wählen, dass die Summe aller Teilstücke genau dem Fortschritt entspricht
 let a=0,b=n+3;const sum=q=>{let s=0;for(let i=Math.max(0,Math.floor(q)-3);i<Math.min(n,q);i++)s+=Math.min(1,(q-i)/3);return s+Math.max(0,Math.min(n,Math.floor(q)-3))}
 for(let i=0;i<22;i++){const m=(a+b)/2;sum(m)<want?a=m:b=m}
 return {n,q:(a+b)/2,ranks:order(seedOf(l),n)}
}
function chunks(c,kids){
 const box=c.parentNode,w=Math.max(20,box.clientWidth-10);if(box.clientWidth<5)return
 const live=kids.some(l=>l.running),beat=Math.floor(Date.now()/(live?1500:60000)),sig=w+'|'+(live||kids.some(l=>!l.finished)?beat:0)+'|'+kids.map(l=>(l.bytesLoaded||0)+'/'+(l.bytesTotal||0)+(l.finished?'f':'')+(l.enabled?'':'x')).join()
 if(c.sig===sig)return;c.sig=sig
 const dpr=devicePixelRatio||1,h=13;if(c.width!==Math.round(w*dpr)){c.width=Math.round(w*dpr);c.height=h*dpr}
 const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h)
 const schwer=gewichte(kids),total=schwer.reduce((s,n)=>s+n,0);let x=0,nr=0
 for(const l of kids){
  const lw=w*schwer[nr++]/total
  if(l.finished){g.fillStyle='#00c400';g.fillRect(x,0,lw+.5,h)}
  else{
   const {n,q,ranks}=parts(l),cw=lw/n,seed=seedOf(l),sleepy=!l.enabled
   for(let i=0;i<n;i++){
    const fill=Math.max(0,Math.min(1,(q-ranks[i])/3)),cx=x+i*cw
    const source=dice(seed+i*131)*9+2.2*Math.sin(Date.now()/23000*(1+dice(seed+i))+i*1.7)
    g.fillStyle=source<.4?'#ff0000':'rgb(0,'+Math.max(0,Math.round(215-22*source))+',255)';if(sleepy)g.fillStyle=source<.4?'#a05050':'#6f8fc0'
    g.fillRect(cx,0,cw+.6,h)
    if(fill>0){
     g.fillStyle=sleepy?'#555':'#000';g.fillRect(cx,0,cw*fill+(fill===1?.6:0),h)
     if(fill<1&&l.running){g.fillStyle='#ffd000';g.fillRect(cx+cw*fill,0,Math.max(1.2,cw*Math.min(.45,1-fill)),h)}
    }
   }
  }
  x+=lw
 }
 const shade=g.createLinearGradient(0,0,0,h);shade.addColorStop(0,'rgba(0,0,0,.42)');shade.addColorStop(.35,'rgba(255,255,255,.28)');shade.addColorStop(.55,'rgba(255,255,255,.12)');shade.addColorStop(1,'rgba(0,0,0,.5)');g.fillStyle=shade;g.fillRect(0,0,w,h)
 const pct=packDone({kids});if(pct>0&&pct<100){g.fillStyle='#003000';g.fillRect(0,0,w,3);g.fillStyle='#00e000';g.fillRect(0,0,w*pct/100,3);g.fillStyle='rgba(255,255,255,.45)';g.fillRect(0,1,w*pct/100,1)}
}
// Balken zwischen Downloads und Messages verschieben
function applySplit(){document.querySelector('main').style.gridTemplateRows=settings.split?'28px minmax(60px,'+settings.split+'fr) 25px minmax(45px,'+(1-settings.split)+'fr)':''}
$('bottom').onmousedown=e=>{
 if(e.target.closest('button'))return
 e.preventDefault();const m=document.querySelector('main').getBoundingClientRect(),room=m.height-55
 const move=e=>{settings.split=Math.max(.12,Math.min(.9,(e.clientY-m.top-28-12)/room));applySplit()}
 const up=()=>{removeEventListener('mousemove',move);removeEventListener('mouseup',up);saveSettings()}
 addEventListener('mousemove',move);addEventListener('mouseup',up)
}
$('bottom').ondblclick=e=>{if(!e.target.closest('button')){settings.split=0;applySplit();saveSettings()}}
const filters={Alle:null,Aktiv:l=>kind(l)==='run',Wartend:l=>['wait','pause'].includes(kind(l)),Fertig:l=>kind(l)==='done',Fehler:l=>kind(l)==='error'}
function filterRows(){
 const f=filters[$('filter').value],w=plainWords($('suche').value)
 const passt=n=>{const t=plainWords(n).join(' ');return w.every(x=>t.includes(x))}
 downloads.filtering=!!f||w.length>0
 downloads.filter=!w.length?f||(()=>true):l=>(!f||f(l))&&(passt(l.name)||passt(downloads.packages.find(p=>p.uuid===l.packageUUID)?.name||''))
 downloads.paint()
}
// Die Suche bleibt versteckt, bis man auf „Downloads“ klickt
function sucheAuf(auf){const q=$('suche');q.hidden=!auf;if(auf){q.focus();q.select()}else{q.value='';filterRows()}}
$('count').onclick=()=>sucheAuf($('suche').hidden)
$('suche').oninput=filterRows
$('suche').onkeydown=e=>{if(e.key==='Escape')sucheAuf(false)}
$('suche').onblur=()=>{if(!$('suche').value.trim())sucheAuf(false)}

// ---- Regelmäßig nachsehen
const LINKQ={bytesLoaded:true,bytesTotal:true,speed:true,eta:true,status:true,running:true,finished:true,enabled:true,priority:true,host:true,url:true,addedDate:true,finishedDate:true,extractionStatus:true,comment:true,maxResults:-1,startAt:0}
const PACKQ={bytesLoaded:true,bytesTotal:true,childCount:true,speed:true,eta:true,status:true,running:true,finished:true,enabled:true,priority:true,hosts:true,saveTo:true,maxResults:-1,startAt:0}
const GLINKQ={bytesTotal:true,addedDate:true,availability:true,host:true,enabled:true,priority:true,url:true,comment:true,variants:true,variantName:true,maxResults:-1,startAt:0}
const GPACKQ={bytesTotal:true,childCount:true,hosts:true,enabled:true,priority:true,saveTo:true,availableOnlineCount:true,availableOfflineCount:true,maxResults:-1,startAt:0}
let polling=false,before=null,beforeGrab=null,ticks=0,busy=-1
let raw={dl:[],dp:[],gl:[],gp:[]}
function merge(){
 const y=videoLists(),dl=[...raw.dl,...y.dl],gl=[...raw.gl,...y.gl]
 tell(dl);tellGrab(gl);downloads.set([...raw.dp,...y.dp],dl);grabber.set([...raw.gp,...y.gp],gl);if(ready&&folder&&(settings.dirMusic||settings.dirVideo||settings.dirArchive))sortPackages(grabber.packages);counts();remember();retten();auspackKnopf()
}
async function poll(){
 if(!ready){merge();return}
 if(polling)return;polling=true
 try{
  const [dl,dp,gl,gp,state,bps]=await Promise.all([jd('/downloadsV2/queryLinks',LINKQ),jd('/downloadsV2/queryPackages',PACKQ),jd('/linkgrabberv2/queryLinks',GLINKQ),jd('/linkgrabberv2/queryPackages',GPACKQ),jd('/downloadcontroller/getCurrentState'),jd('/downloadcontroller/getSpeedInBps')])
  if(state!==dlState){if(before)log({RUNNING:'Downloads laufen. Der Esel legt los.',PAUSE:'Pause: Der Esel trabt nur noch.',IDLE:'Warteschlange steht.',STOPPED_STATE:'Downloads angehalten.'}[state]||'');dlState=state}
  speed=bps||0;raw=ohneWeg({dl:dl||[],dp:dp||[],gl:gl||[],gp:gp||[]});merge();altesWeg()
 }catch(e){}finally{polling=false}
}
const failed=new Map()
function tell(list){
 const now=new Map(list.map(l=>[l.uuid,{k:kind(l),s:cleanStatus(l.status),b:l.bytesLoaded||0}]))
 if(before){
  let ready=0
  for(const l of list){
   const a=before.get(l.uuid),b=now.get(l.uuid);if(!a)continue
   if(b.b>a.b)count(l.host,b.b-a.b)
   if(a.k===b.k&&a.s===b.s)continue
   if(b.k==='done'&&a.k!=='done'){ready++;stats.files++;log('Fertig geladen ('+size(l.bytesTotal)+')',l,'ok');if(b.s&&b.s!=='Fertiggestellt'&&!/%/.test(b.s))log(b.s,l)}
   else if(b.k==='run'&&a.k!=='run'){const n=failed.get(l.uuid)||0;log(n?'Neuer Versuch, Nummer '+(n+1):l.bytesLoaded>0?'Lädt weiter ab '+size(l.bytesLoaded):'Startet bei '+l.host,l);joke('start');platzBald()}
   else if(b.k==='error'&&(a.k!=='error'||a.s!==b.s)&&!/\d+\s*(s|m|h|%)\b/.test(b.s)){
    failed.set(l.uuid,(failed.get(l.uuid)||0)+1);stats.bad++;ausweichen(l,list);log(b.s,l,'bad');const w=why(b.s);if(w)log('→ '+w,null,'');joke('bad')
   }
   else if(b.s&&b.s!==a.s&&!/^Download$|%|\d+\s*(s|m|h)\b/.test(b.s)){log(b.s,l);if(/falsch|fehl|benötigt/i.test(b.s)&&why(b.s))log('→ '+why(b.s))}
   else if(b.k==='pause')log('Pausiert bei '+Math.floor(done(l))+' %',l)
  }
  if(ready&&![...now.values()].some(x=>x.k==='run'||x.k==='wait')){const bad=[...now.values()].filter(x=>x.k==='error').length;log('Alles geladen'+(bad?', '+many(bad,'Datei hat','Dateien haben')+' einen Fehler.':'. Der Esel macht Pause.'),null,bad?'bad':'ok');if(settings.bremse&&!settings.bremse.tag)bremseLos()}
 }
 before=now
}
let fresh=0,freshTimer=0,neue=[]
function tellGrab(list){
 const now=new Map(list.map(l=>[l.uuid,l.availability]))
 if(beforeGrab){
  const dazu=list.filter(l=>!beforeGrab.has(l.uuid)),add=dazu.length;neue.push(...dazu)
  if(add){fresh+=add;clearTimeout(freshTimer);freshTimer=setTimeout(()=>{log(many(fresh,'neuer Link','neue Links')+' im Linksammler.');joke('add');fresh=0;schonDa(neue);neue=[]},1500);if(page===3&&!$('dlg').open)show(7)}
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
 const all=speed+videos.reduce((n,v)=>n+(v.state==='run'?v.speed||0:0),0);$('speed').textContent=(settings.bremse?'Bremse  ':'')+'↓ '+(all>0?rate(all):'0 KB/s')
}
let tickZuletzt=0
function tick(){
 // Ausgeblendet bremst macOS die Uhr der Seite, dann zählt der Kern mit
 const jetzt=Date.now();if(jetzt-tickZuletzt<700)return;tickZuletzt=jetzt
 live();historyData.push([(speed+videos.reduce((n,v)=>n+(v.state==='run'?v.speed||0:0),0))/1024,downloads.links.filter(l=>l.running).length,downloads.links.filter(l=>l.finished).length]);if(historyData.length>120)historyData.shift();draw();syncWeb()
 poll();if(++ticks%2===0||page===4)questions();if(ticks%600===0)checkUpdate(false);if(ticks%3600===0)youtubeFresh();if(ticks%300===0)restZeigen();danachSehen();laune();ytZaehlen();if(ticks%2===0&&videos.some(v=>v.stage==='dl'&&v.state==='wait'&&(v.at||0)<=Date.now()))videoPump();if(ticks%3===0)auspackSehen();if(ticks%5===0){wegAlt();nachtSehen()}if(ticks%10===0)schauen();if(ticks===90||ticks%3600===0)archiveWeg();if(ticks%2400===0&&!busy)joke('idle',true);if(ticks%15===0&&page===2&&!$('ask').open&&!/^(INPUT|SELECT)$/.test(document.activeElement?.tagName||''))show(2)
}
setInterval(tick,1000)

// ---- Steuern
async function goAll(){for(const v of videos)if(v.stage==='dl'&&['pause','error'].includes(v.state))v.state='wait';videoPump();if(ready)await act('Start',jd('/downloadcontroller/start'))}
function videosBusy(){return videos.some(v=>v.stage==='dl'&&['run','wait'].includes(v.state))}
function toggleRun(){
 const laeuft=dlState==='RUNNING'||dlState==='PAUSE'||videosBusy()
 if(laeuft&&!settings.bremse)return bremsen()
 if(!laeuft&&settings.bremse&&!(settings.bremse.tag&&!settings.bremse.halt)){bremseLos();log('Bremse gelöst. Der Esel rennt wieder mit voller Kraft.',null,'ok')}
 if(laeuft){if(settings.bremse)settings.bremse.halt=true;log('Angehalten. Der nächste Klick auf „Disconnect“ lädt wieder normal.');videoHold(videos.filter(v=>v.stage==='dl'));if(ready)act('Anhalten',jd('/downloadcontroller/stop'))}
 else if(ready||videos.length)goAll();else log('Der Motor ist noch nicht bereit.')
}
async function start(){
 if(!downloads.selected().length){if(dlState==='PAUSE')act('Weiter',jd('/downloadcontroller/pause',false));return goAll()}
 for(const v of downloads.videos())if(['pause','error','wait'].includes(v.state)&&v.stage==='dl'){v.state='wait';v.tries=0;v.at=0;v.brems=0;v.status='';ytNaechst=0}
 videoPump();const [l,p]=downloads.ids();if(!l.length&&!p.length)return
 await act('Start',(async()=>{
  await jd('/downloadsV2/setEnabled',true,l,p);await jd('/downloadsV2/resumeLinks',l,p)
  if(dlState!=='RUNNING')await jd('/downloadsV2/forceDownload',l,p)
 })())
}
// Sofort laden: erzwingen, an der Warteschlange und an allen Grenzen vorbei
async function erzwingen(){
 const [l,p]=downloads.ids(),eigen=downloads.videos().filter(v=>v.state!=='done'&&v.state!=='run'),n=downloads.items().filter(x=>!x.finished).length;if(!n)return
 for(const v of eigen){Object.assign(v,{stage:'dl',state:'wait',tries:0,at:0,brems:0,status:'',sofort:true})}
 if(eigen.length)videoPump()
 if(l.length||p.length)await act('Sofort laden',(async()=>{await jd('/downloadsV2/setEnabled',true,l,p);await jd('/downloadsV2/forceDownload',l,p)})())
 log((n===1?'Eine Datei wird':many(n,'Datei','Dateien')+' werden')+' jetzt sofort geladen.',null,'ok')
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// Gewählte anhalten, der Rest läuft weiter. JDownloader lässt laufende Dateien sonst zu Ende laden.
async function hold(){
 videoHold(downloads.videos());const [l,p]=downloads.ids();if(!l.length&&!p.length)return
 const hot=downloads.items().some(x=>x.running&&typeof x.uuid==='number')
 await act('Pause',(async()=>{
  await jd('/downloadsV2/setEnabled',false,l,p)
  if(!hot)return
  const others=raw.dl.some(x=>x.enabled&&!x.finished&&!l.includes(x.uuid)&&!p.includes(x.packageUUID))
  await jd('/downloadcontroller/stop')
  for(let i=0;i<40&&others;i++){await wait(250);if(['IDLE','STOPPED_STATE'].includes(await jd('/downloadcontroller/getCurrentState'))){await jd('/downloadcontroller/start');break}}
 })())
}
function pause(){if(downloads.selected().length)return hold();if(ready)act('Pause',jd('/downloadcontroller/pause',dlState!=='PAUSE'))}
function stop(){if(downloads.selected().length)return hold();videoHold(videos.filter(v=>v.stage==='dl'));if(ready)act('Stopp',jd('/downloadcontroller/stop'))}
async function removeDownloads(){
 const [l,p]=downloads.ids(),own=downloads.videos(),items=downloads.items();if(!items.length)return
 const how=await ask({title:'Abbrechen',text:many(items.length,'Datei','Dateien')+' aus der Liste entfernen?',choices:[['list','Nur aus der Liste'],['files','Auch die Dateien in den Papierkorb']],ok:'Entfernen',cancel:'Zurück'})
 if(!how)return
 const weg=how.choice==='files'
 if(weg){
  videoDrop(own,true);if(l.length||p.length)await act('Entfernen',jd('/downloadsV2/cleanup',l,p,'DELETE_ALL','REMOVE_LINKS_AND_RECYCLE_FILES','SELECTED'))
  return log(many(items.length,'Datei','Dateien')+' entfernt und in den Papierkorb gelegt.')
 }
 await wegraeumen('dl',items,own);log(many(items.length,'Datei','Dateien')+' entfernt. ⌘Z holt sie zurück.')
}
async function clearDone(){const l=downloads.links.filter(l=>l.finished),n=l.length;if(!n)return log('Nichts Fertiges in der Liste.');await wegraeumen('dl',l,videos.filter(v=>v.state==='done'));log(many(n,'fertiger Download','fertige Downloads')+' aus der Liste geräumt. ⌘Z holt sie zurück.')}
async function confirmLinks(run=true){
 if(!grabber.links.length)return log('Der Linksammler ist leer.')
 await endgueltig('gl')
 const some=grabber.selected().length>0,own=some?grabber.videos():videos.filter(v=>v.stage==='grab')
 let [l,p]=some?grabber.ids():[[],raw.gp.map(x=>x.uuid)]
 if(run)platzPruefen((some?grabber.items():grabber.links).filter(x=>typeof x.uuid==='number'))
 const n=(some?grabber.items():grabber.links).length,left=grabber.links.length-n
 for(const v of own)if(!v.looking){v.stage='dl';v.state=run?'wait':'pause';v.addedDate=Date.now()}
 videoSave();if(run)videoPump()
 if(l.length||p.length){await act('Übernehmen',jd('/linkgrabberv2/moveToDownloadlist',l,p));if(run)await act('Start',jd('/downloadcontroller/start'))}
 log(many(n,'Link','Links')+' in die Downloads übernommen.');merge();if(left<=0)show(3)
}
async function removeGrabbed(){const items=grabber.items(),n=items.length;if(!n)return;await wegraeumen('gl',items,grabber.videos());log(many(n,'Link','Links')+' aus dem Linksammler entfernt. ⌘Z holt sie zurück.')}
async function removeOffline(){const ids=grabber.links.filter(l=>l.availability==='OFFLINE').map(l=>l.uuid).filter(x=>typeof x==='number');videoDrop(videos.filter(v=>v.stage==='grab'&&v.offline));if(!ids.length)return;await act('Aufräumen',jd('/linkgrabberv2/removeLinks',ids,[]));log(many(ids.length,'Offline-Link','Offline-Links')+' entfernt.')}

// ---- Links hinzufügen
function addLinks(text){if(text)$('links').value=text;$('autostart').checked=settings.autostart;$('hint').textContent='';if(!$('dlg').open)$('dlg').showModal();$('links').focus()}
async function beginJobs(){
 const links=$('links').value.trim(),pw=$('unpack').value.trim();if(!/https?:\/\/|ftp:\/\//i.test(links)){$('hint').textContent='Bitte mindestens einen Link einfügen.';return}
 if(!ready&&videoLinks(links)[1].trim()){$('hint').textContent='Der Motor ist noch nicht bereit. Gleich nochmal versuchen.';return}
 settings.autostart=$('autostart').checked;saveSettings()
 $('links').value='';$('unpack').value='';$('dlg').close();await collect(links,pw,settings.autostart);show(7)
}
async function collect(links,pw='',run=false,still=false){
 const [own,rest]=videoLinks(links);videoAdd(own,run,still);links=rest;if(!/(https?|ftp):\/\//i.test(links))return
 await endgueltig()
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
 if(!files.length){collect(text);show(7);return}
 for(const f of files){const r=new FileReader();r.onload=()=>container([f.name,r.result.split(',')[1]||'']);r.readAsDataURL(f)}
})

// ---- Menüs
// Eintrag: {icon,label,fn,off,on,bold,sub}; null ist eine Trennlinie
function menuRows(box,items,depth=0){
 for(const it of items){
  if(!it){box.append(el('hr'));continue}
  const b=el('button');b.disabled=!!it.off;if(it.bold)b.style.fontWeight='bold'
  const i=el('i',it.on?'●':'');if(it.icon)i.className='m-'+it.icon;b.append(i,el('span',it.label))
  const w=el('div',null,'item');w.append(b)
  if(it.sub){
   b.append(el('em','▶'));const s=el('div',null,'menu');s.hidden=true;menuRows(s,it.sub,depth+1);w.append(s)
   w.onmouseenter=()=>{if(it.off)return;s.hidden=false;s.style.left='';s.style.top='-3px';const a=w.getBoundingClientRect(),m=s.getBoundingClientRect();s.style.left=(a.right+m.width>innerWidth?-m.width+3:a.width-3)+'px';const low=a.top+m.height-innerHeight+8;if(low>0)s.style.top=-3-low+'px'}
   w.onmouseleave=()=>s.hidden=true
  }
  if(it.fn)b.onclick=()=>{$('ctx').hidden=true;syncWeb();it.fn()}
  box.append(w)
 }
}
function openMenu(e,title,items){
 const m=$('ctx');m.replaceChildren(el('strong',title));menuRows(m,items)
 m.hidden=false;syncWeb();m.style.left=Math.max(4,Math.min(e.clientX,innerWidth-m.offsetWidth-5))+'px';m.style.top=Math.max(4,Math.min(e.clientY,innerHeight-m.offsetHeight-5))+'px'
}
// Zielordner: die zuletzt benutzten mit einem Klick, sonst aussuchen
function dirMenu(base,packs){
 const tag=base+'|'+packs.map(x=>x.uuid).join(','),now=packs.length?packs[0].saveTo:'',kurz=d=>d.replace(/^\/Users\/[^/]+/,'~').replace(/^\/Volumes\//,'')
 return [{label:'Ordner auswählen …',bold:true,fn:()=>send('choose',{tag})},...(settings.dirs.length?[null,...settings.dirs.map(d=>({label:kurz(d),on:packs.length>0&&packs.every(x=>x.saveTo===d),fn:()=>chosen([tag,d])}))]:[]),null,{label:'Jetzt: '+(now?kurz(now):'–'),off:true}]
}
function dirButton(e){
 const some=grabber.selected().length,items=some?grabber.items():grabber.links,packs=grabber.packages.filter(x=>typeof x.uuid==='number'&&items.some(y=>y.packageUUID===x.uuid))
 if(!packs.length)return log('Im Linksammler ist noch nichts, das einen Zielordner braucht.')
 if(!settings.dirs.length)return send('choose',{tag:'/linkgrabberv2|'+packs.map(x=>x.uuid).join(',')})
 e.stopPropagation();openMenu(e,some?'Zielordner für die Auswahl':'Zielordner für alle',dirMenu('/linkgrabberv2',packs))
}
// Umbenennen mit der Eingabetaste, auf Wunsch mit Punkten statt Leerzeichen
const jahrHeute=new Date().getFullYear(),TAGS=/[\s._\-([]+(german|deutsch|english|turkish|dl|dual|multi|ac3d?|dts|eac3|aac|md|ld|uncut|extended|unrated|remastered|directors?[\s._]cut|complete|proper|repack|internal|2160p|1080[pi]|720p|480p|4k|uhd|hdr|blu-?ray|bdrip|brrip|web-?(dl|rip)?|hdtv|dvd(rip|r)?|x26[45]|h[\s._]?26[45]|hevc|xvid)(?=[\s._\-)\]]|$).*$/i
// „Film.X.1999.x264…“ → Titel und Jahr. Es zählt das letzte Jahr, das nicht ganz vorn steht („2001.Odyssee.im.Weltraum.1968“)
function filmTeile(t){
 let jahr='',vorn=t;for(const m of t.matchAll(/(^|[\s._\-([])((?:19|20)\d\d)(?=[\s._\-)\]]|$)/g))if(m.index+m[1].length>0&&+m[2]<=jahrHeute+2&&/[\p{L}\p{N}]/u.test(t.slice(0,m.index))){jahr=m[2];vorn=t.slice(0,m.index)}
 if(!jahr)vorn=t.replace(TAGS,'');return {titel:vorn.replace(/[._]+/g,' ').replace(/[\[\]{}()]/g,' ').replace(/\s+/g,' ').replace(/[\s\-–]+$/,'').trim(),jahr}
}
const UMBEN=[['punkt','Leerzeichen durch Punkte ersetzen'],['leer','Punkte durch Leerzeichen ersetzen'],['jahr','Filmtitel erkennen: Jahr in Klammern, alles danach weg'],['tmdb','Abgleichen mit TMDB']]
function umbenennFelder(b,field,file){
 settings.umben??={punkt:!!settings.dots};const an=settings.umben,box={},info=el('p',null,'tmdbinfo'),wahl=el('select'),ende=file?(field.value.match(/(\.part\d+)?\.\w{2,4}$/i)||[''])[0]:'';let basis=field.value.slice(0,field.value.length-ende.length),film=null,lauf=0
 const fertig=()=>{let t=basis;if(film&&an.tmdb)t=film;else if(an.jahr){const f=filmTeile(t);if(f.jahr&&f.titel)t=f.titel+' ('+f.jahr+')'};if(an.leer)t=t.replace(/[._]+/g,' ').replace(/\s+/g,' ').trim();if(an.punkt)t=dotted(t);field.value=t+ende}
 const suchen=async()=>{
  film=null;wahl.hidden=true;info.textContent='';const n=++lauf;if(!an.tmdb)return fertig()
  const f=filmTeile(basis);info.textContent='Der Esel fragt bei TMDB nach „'+f.titel+'“'+(f.jahr?' ('+f.jahr+')':'')+' …';const x=await tmdbSuche(f.titel,f.jahr);if(n!==lauf||!b.contains(info))return
  if(x.fehler){info.textContent=x.fehler;return fertig()}
  wahl.replaceChildren();if(!x.sicher){const o=el('option','Welcher Film ist es?');o.value='';wahl.append(o)}
  for(const m of x.liste){const o=el('option',m.name+(m.original?'  ·  '+m.original:''));o.value=m.name;wahl.append(o)};wahl.hidden=false
  film=x.sicher?x.liste[0].name:null;info.textContent=x.sicher?(f.jahr&&x.liste[0].jahr!==f.jahr?'Gefunden. Bei TMDB ist er von '+x.liste[0].jahr+', das Jahr wird übernommen.':'Bei TMDB gefunden.'):'Nicht eindeutig. Bitte den richtigen auswählen.';fertig()
 }
 wahl.hidden=true;wahl.onchange=()=>{film=wahl.value||null;fertig()}
 for(const [k,t] of UMBEN){
  const c=box[k]=el('input'),w=el('label',null,'dots');c.type='checkbox';c.checked=!!an[k];w.append(c,' '+t);b.append(w)
  c.onchange=async()=>{
   if(k==='tmdb'&&c.checked&&!settings.tmdb){const s=await tmdbSchluessel();if(!s){c.checked=false;return}}
   an[k]=c.checked;if(c.checked&&k==='punkt')an.leer=box.leer.checked=false;if(c.checked&&k==='leer')an.punkt=box.punkt.checked=false;saveSettings();k==='tmdb'?suchen():fertig();field.focus()
  }
 }
 b.append(info,wahl)
 field.addEventListener('input',()=>{if(an.punkt&&/\s/.test(field.value)){const at=field.selectionStart;field.value=field.value.replace(/\s/g,'.');field.setSelectionRange(at,at)};const v=field.value;basis=ende&&v.endsWith(ende)?v.slice(0,v.length-ende.length):v;film=null;lauf++;wahl.hidden=true;info.textContent=an.tmdb?'Eigener Name. Für einen neuen Abgleich den Haken bei TMDB aus- und einschalten.':''})
 if(an.tmdb&&!settings.tmdb)an.tmdb=box.tmdb.checked=false
 fertig();if(an.tmdb)suchen()
}
// TMDB: einzige Quelle für Filmtitel. Deutscher Titel, Jahr so, wie es dort steht
async function tmdbSuche(titel,jahr){
 if(!titel)return {fehler:'Kein Filmtitel erkannt.'}
 const frage=async(q,j)=>fetchJson('https://api.themoviedb.org/3/search/movie?include_adult=false&language=de-DE&api_key='+encodeURIComponent(settings.tmdb)+'&query='+encodeURIComponent(q)+(j?'&year='+j:''))
 const worte=titel.split(' '),alle=new Map();let d=null
 for(let n=worte.length;n>=Math.max(1,worte.length-2)&&!alle.size;n--){
  const q=worte.slice(0,n).join(' ');for(const j of jahr?[jahr,'']:['']){d=await frage(q,j);if(!d)return {fehler:'TMDB antwortet nicht. Internet und Schlüssel prüfen (Options → Allgemein).'};if(d.status_code===7)return {fehler:'TMDB kennt den Schlüssel nicht. Unter Options → Allgemein neu eintragen.'};if(d.success===false)return {fehler:'TMDB: '+(d.status_message||'Fehler')};for(const m of d.results||[])if(m.title&&!alle.has(m.id))alle.set(m.id,m)}
 }
 const soll=plainWords(titel),gleich=t=>{const w=plainWords(t);if(!w.length||!soll.length)return 0;const n=soll.filter(x=>w.includes(x)).length;return n/soll.length*.7+n/w.length*.3}
 const l=[...alle.values()].map(m=>{const y=(m.release_date||'').slice(0,4),g=Math.max(gleich(m.title),gleich(m.original_title),gleich(String(m.title).split(/[:–]| - /)[0])*.97),ab=jahr&&y?Math.abs(y-jahr):y?0:9;return {jahr:y,g,ab,pop:m.popularity||0,name:filmName(m.title)+(y?' ('+y+')':''),original:m.original_title!==m.title?m.original_title:''}})
  .sort((a,b)=>(b.g-Math.min(b.ab,6)*.12)-(a.g-Math.min(a.ab,6)*.12)||b.pop-a.pop).slice(0,8)
 if(!l.length)return {fehler:'TMDB kennt keinen Film mit dem Namen „'+titel+'“. Der Name bleibt.'}
 const nah=l.filter(m=>m.ab<=1),[e]=l;return {liste:l,sicher:jahr?e.ab<=2&&(e.g>=.65||nah.length===1&&e.ab<=1):e.g>=.99&&l.filter(m=>m.g>=.99).length===1}
}
const filmName=t=>String(t).replace(/\s*:\s*/g,' - ').replace(/\//g,'-').replace(/\s+/g,' ').trim()
async function tmdbSchluessel(){
 for(let hinweis='';;){
  const a=await frageEigen({title:'TMDB-Schlüssel',text:(hinweis?hinweis+'\n':'')+'TMDB braucht einmal einen kostenlosen Schlüssel:\n1. Auf themoviedb.org anmelden oder ein Konto machen.\n2. Kontoeinstellungen öffnen, links auf „API“, Schlüssel beantragen (Developer).\n3. Den kurzen „API-Schlüssel“ hier einfügen.',input:settings.tmdb||'',ok:'Speichern'})
  if(!a)return '';const k=a.trim();if(/^[0-9a-f]{32}$/i.test(k)){settings.tmdb=k;saveSettings();return k}
  hinweis=k.startsWith('eyJ')?'Das ist der lange Token. Gebraucht wird der kurze API-Schlüssel mit 32 Zeichen.':'Der Schlüssel hat genau 32 Zeichen. Bitte nochmal kopieren.'
 }
}
// Kleine Zusatzfrage, während schon ein Fenster offen ist
function frageEigen({title,text,input,ok}){
 return new Promise(r=>{const d=el('dialog',null,'zusatz'),h=el('header'),b=el('section'),f=el('input'),z=el('div',null,'right'),ja=el('button',ok),nein=el('button','Abbrechen');h.append(el('b',title));for(const t of text.split('\n'))b.append(el('p',t));f.value=input;f.autocomplete='off'
  const zu=v=>{d.onclose=null;d.close();d.remove();r(v)};ja.onclick=()=>zu(f.value);nein.onclick=()=>zu(null);d.onclose=()=>zu(null);f.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();zu(f.value)}};z.append(ja,' ',nein);b.append(f,z);d.append(h,b);document.body.append(d);d.showModal();f.focus()})
}
const dotted=t=>t.trim().replace(/\s+/g,'.').replace(/\.{2,}/g,'.')
async function rename(tree){
 const rows=tree.selected(),d=rows[0]?.data;if(rows.length!==1)return rows.length?log('Zum Umbenennen nur einen Eintrag auswählen.'):0
 if(typeof d.uuid!=='number')return log('YouTube-Videos lassen sich hier nicht umbenennen.')
 const a=await ask({title:rows[0].pkg?'Paket umbenennen':'Datei umbenennen',input:d.name,dots:true,file:!rows[0].pkg,ok:'Umbenennen'}),name=a?.input.trim()
 if(!name||name===d.name)return
 if(await act('Umbenennen',jd((tree===downloads?'/downloadsV2':'/linkgrabberv2')+(rows[0].pkg?'/renamePackage':'/renameLink'),d.uuid,name))!==undefined){
  const weg=(tree===downloads?'/downloadsV2':'/linkgrabberv2')+(rows[0].pkg?'/renamePackage':'/renameLink'),id=d.uuid,alt=d.name
  log('Umbenannt: '+name)
  // Im Linksammler heißt der Ordner wie das Paket, also zieht er mit um
  const ordner=tree===grabber&&rows[0].pkg?async(von,nach)=>{raw.gp=(await jd('/linkgrabberv2/queryPackages',GPACKQ))||raw.gp;const d=raw.gp.find(x=>x.uuid===id)?.saveTo||'';if(d.split('/').pop()===safe(von))await act('Ordner',jd('/linkgrabberv2/setDownloadDirectory',d.slice(0,d.lastIndexOf('/')+1)+safe(nach),[id]))}:async()=>0
  await ordner(alt,name);merke('Umbenennen',async()=>{await act('Umbenennen',jd(weg,id,alt));await ordner(name,alt)})
 }
}
function menuParts(tree,base){
 const [l,p]=tree.ids(),jdOnly=l.length||p.length,rows=tree.selected(),one=rows.length===1?rows[0]:null,items=tree.items()
 const packs=tree.packages.filter(x=>items.some(y=>y.packageUUID===x.uuid)&&typeof x.uuid==='number'),pids=packs.map(x=>x.uuid),cur=new Set(rows.map(r=>r.data.priority||'DEFAULT'))
 return {
  prio:{icon:'prio',label:'Priorität (Download)',off:!jdOnly,sub:[...Object.entries(PRIO).map(([k,t])=>({label:t,on:cur.size===1&&cur.has(k),fn:()=>act('Priorität',jd(base+'/setPriority',k,l,p))})),null,{label:'Ganz nach oben',fn:()=>act('Verschieben',jd(base+'/movePackages',pids,0))},{label:'Ganz nach unten',fn:()=>{const rest=tree.packages.filter(x=>typeof x.uuid==='number'&&!pids.includes(x.uuid));if(rest.length)act('Verschieben',jd(base+'/movePackages',pids,rest.at(-1).uuid))}}]},
  comment:{icon:'comment',label:'Kommentar …',off:!jdOnly,fn:async()=>{const a=await ask({title:'Kommentar',input:one?.data.comment||'',ok:'Speichern'});if(a)act('Kommentar',jd(base+'/setComment',l,p,false,a.input))}},
  links:{icon:'links',label:'Links …',fn:async()=>{const t=items.map(x=>x.url).filter(Boolean).join('\n');if(await ask({title:'Links',area:t,ok:'Kopieren',cancel:'Schließen'})){send('copy',{text:t});log('Links kopiert.')}}},
  paste:{icon:'paste',label:'Links einfügen',fn:()=>{addLinks();setTimeout(()=>document.execCommand('paste'),50)}},
  web:{icon:'web',label:'Web-Dienste',off:!one,sub:[{label:'Seite im Browser öffnen',off:!items[0]?.url,fn:()=>webOpen(items[0].url)},{label:'Im Internet nach dem Namen suchen',fn:()=>webOpen(searchUrl(one.data.name.replace(/\.(part\d+\.)?\w{2,4}$/i,'').replace(/[._]/g,' ')))}]},
  name:{icon:'comment',label:'Umbenennen …   ⏎',off:!one||!jdOnly,fn:()=>rename(tree)},
  dir:{icon:'open',label:'Ordner wählen …',bold:true,off:!pids.length,fn:()=>send('choose',{tag:base+'|'+pids.join(',')}),sub:settings.dirs.length?dirMenu(base,packs).slice(2):null},
  category:{icon:'cat',label:'Kategorie zuweisen',off:!jdOnly,sub:[{label:'In neues Paket …',fn:async()=>{const a=await ask({title:'Neues Paket',input:packs[0]?.name||'',ok:'Verschieben'});if(a?.input.trim())act('Neues Paket',jd(base+'/movetoNewPackage',l,p,a.input.trim(),packs[0]?.saveTo||null))}},...(l.length?[null,...tree.packages.filter(x=>typeof x.uuid==='number'&&!pids.includes(x.uuid)).slice(0,12).map(x=>({label:x.name,fn:()=>act('Verschieben',jd(base+'/moveLinks',l,0,x.uuid))}))]:[])]},
  more:[{label:'Entpack-Passwort …',off:!jdOnly,fn:async()=>{const a=await ask({title:'Entpack-Passwort',text:'Wird in die Passwortliste aufgenommen.',input:'',ok:'Speichern'});if(a?.input){await act('Passwort',jd('/extraction/addArchivePassword',a.input));log('Entpack-Passwort gespeichert.')}}},{label:'Online-Status prüfen',off:!jdOnly,fn:()=>act('Prüfen',jd(base+'/startOnlineStatusCheck',l,p))}]
 }
}
function details(tree){
 const r=tree.selected()[0];if(!r)return;const d=r.data,pk=r.pkg?d:tree.packages.find(x=>x.uuid===d.packageUUID)||{},date=t=>t>0&&t<1e14?new Date(t).toLocaleString('de-CH'):'–'
 const list=[['Name',d.name],['Größe',size(d.bytesTotal)],['Hoster',(d.hosts||[d.host]).join(', ')]]
 if(tree===downloads)list.push(['Geladen',size(r.pkg?d.kids.reduce((n,k)=>n+(k.bytesLoaded||0),0):d.bytesLoaded)+'  ('+(r.pkg?packDone(d):done(d)).toFixed(1)+' %)'],['Tempo',rate(d.speed)],['Status',cleanStatus(d.status)||'–'],['Fertig am',date(most(d,'finishedDate'))])
 else list.push(['Status',r.cells[3].textContent])
 if(tree===downloads&&auspackZiel.has(pk.uuid))list.push(['Entpackt nach',auspackText(auspackZiel.get(pk.uuid))])
 list.push(['Hinzugefügt am',date(least(d,'addedDate'))],['Zielordner',pk.saveTo||'–']);if(r.pkg)list.push(['Dateien',String(d.childCount)]);else list.push(['Link',d.url||'–']);if(d.comment)list.push(['Kommentar',d.comment])
 ask({title:'Details',rows:list,ok:'OK',cancel:''})
}
// Der Ordner mit den entpackten Dateien, sonst der Download-Ordner
const unpacked=p=>past.find(x=>x.to&&x.key===pastKey(p))
function openTarget(p,one){oeffne('folder',unpacked(p)?.to||p.saveTo||one.path.slice(0,one.path.lastIndexOf('/')))}
// Bei Archiven ist mit „Datei“ der entpackte Film oder das Lied gemeint
function openFile(p,file){
 const e=unpacked(p);if(!e)return oeffne('launch',file)
 const m=(e.inner||[]).filter(n=>/\.(mkv|mp4|avi|mov|webm|m4v|wmv|mp3|m4a|flac|iso|dmg|pdf|epub)$/i.test(n)&&!/sample/i.test(n));m.length===1?oeffne('launch',e.to+'/'+m[0]):oeffne('folder',e.to)
}
function downloadMenu(e){
 const rows=downloads.selected(),items=downloads.items(),[l,p]=downloads.ids(),m=menuParts(downloads,'/downloadsV2'),open=items.some(x=>!x.finished),d=rows[0]?.data,pk=downloads.packages.find(x=>x.uuid===(rows[0]?.pkg?d.uuid:d?.packageUUID))||{},file=items[0]?(items[0].path||pk.saveTo+'/'+items[0].name):''
 const film=/\.(mkv|mp4|avi|mov|webm|m4v|wmv|mp3|m4a|flac)$/i.test(items[0]?.name||'')
 const tonlos=downloads.videos().filter(v=>(v.quality||settings.ytQuality)!=='audio'&&!v.offline)
 openMenu(e,'Downloads',[m.prio,
  {icon:'pause',label:'Pause',off:!items.some(x=>!x.finished&&x.enabled),fn:hold},{icon:'stop',label:'Stop',off:!items.some(x=>x.running),fn:hold},
  {icon:'resume',label:'Fortsetzen',off:!open,fn:start},{icon:'prio',label:'Sofort laden',bold:true,off:!open,fn:erzwingen},{icon:'cancel',label:'Abbrechen',fn:removeDownloads},null,
  {icon:'open',label:'Datei öffnen',off:!items.length||!items.every(x=>x.finished)||items.length>1&&!unpacked(pk),fn:()=>openFile(pk,file)},
  {icon:'open',label:'Ordner öffnen',off:!pk.saveTo&&!items[0]?.path,fn:()=>openTarget(pk,items[0])},
  ...(tonlos.length?[{icon:'resume',label:'Auch als Musik laden',fn:()=>alsMusik(tonlos)}]:[]),
  ...(items.length===1&&/\.(mp3|m4a|opus|ogg|flac)$/i.test(items[0].name)?[{icon:'comment',label:'Tags bearbeiten …',bold:true,off:!items[0].finished,fn:()=>tagPick({path:items[0].path||file})}]:[]),
  {icon:'preview',label:'Vorschau',off:items.length!==1||!film||!(items[0].bytesLoaded>0),fn:()=>oeffne('launch',file)},
  {icon:'details',label:'Details …',bold:true,off:!rows.length,fn:()=>details(downloads)},m.comment,null,m.name,m.dir,...(auspackPakete().length?[{icon:'cat',label:'Entpacken nach',bold:true,sub:auspackMenu()}]:[]),
  {icon:'clear',label:'Fertige entfernen',off:!downloads.links.some(x=>x.finished),fn:clearDone},null,m.links,m.paste,null,m.web,m.category,null,
  {label:'Mehr',sub:[
   {label:'Von vorn laden',fn:async()=>{if(!await ask({title:'Von vorn laden',text:'Bisher Geladenes wird verworfen.',ok:'Von vorn laden'}))return;for(const v of downloads.videos()){send('youtube',{cmd:'stop',id:v.uuid});Object.assign(v,{state:'wait',loaded:0,base:0,part:0,tries:0,force:true})}videoPump();if(l.length||p.length)act('Zurücksetzen',jd('/downloadsV2/resetLinks',l,p))}},
   {label:'Jetzt entpacken',off:!(l.length||p.length)||!items.some(x=>x.finished),fn:()=>act('Entpacken',jd('/extraction/startExtractionNow',l,p))},{label:'Im Finder zeigen',off:rows.length!==1,fn:()=>rows[0].pkg?oeffne('folder',pk.saveTo):oeffne('reveal',file)},null,...m.more]}])
}
function grabMenu(e){
 const items=grabber.items(),rows=grabber.selected(),one=rows.length===1&&(!rows[0].pkg||items.length===1)?items[0]:null,m=menuParts(grabber,'/linkgrabberv2')
 openMenu(e,'Linksammler',[{icon:'resume',label:'Download starten',bold:true,fn:()=>confirmLinks(true)},{icon:'pause',label:'Übernehmen, noch nicht starten',fn:()=>confirmLinks(false)},m.name,m.dir,m.prio,{icon:'cancel',label:'Entfernen',fn:removeGrabbed},null,
  {icon:'preview',label:'Qualität wählen …',off:!one?.variants&&!grabber.videos().length,fn:()=>variants(one)},{icon:'details',label:'Details …',off:!rows.length,fn:()=>details(grabber)},m.comment,null,{icon:'clear',label:'Offline entfernen',fn:removeOffline},null,m.links,m.paste,null,m.web,m.category,null,{label:'Mehr',sub:m.more}])
}
async function variants(link){
 const own=grabber.videos()
 if(own.length){const top=Math.max(...own.map(v=>v.height||9999)),a=await ask({title:'Qualität',text:own.length>1?'Gilt für '+own.length+' Videos.':'',choices:QUALITY.filter(q=>q[0]==='best'||q[0]==='audio'||+q[0]<=top),pick:own[0].quality||settings.ytQuality,ok:'Wählen'});if(a){for(const v of own){v.quality=a.choice;videoMeasure(v)}videoSave();merge()};return}
 const list=await act('Qualität',jd('/linkgrabberv2/getVariants',link.uuid));if(!list?.length)return log('Keine Auswahl vorhanden.',link)
 const a=await ask({title:'Qualität',choices:list.map(v=>[v.id,v.name]),pick:list[0].id,ok:'Wählen'});if(a)act('Qualität',jd('/linkgrabberv2/setVariant',link.uuid,a.choice))
}
async function chosen([tag,path]){
 if(tag.startsWith('entpack|'))return auspackSetzen(tag.slice(8).split(',').map(Number),path)
 if(['ytFolder','dirMusic','dirVideo','dirArchive'].includes(tag)){settings[tag]=path;saveSettings();log('Ordner gespeichert: '+path);if(page===9)show(9);return}
 if(tag.startsWith('config|')){const [,i,st,k]=tag.split('|');await act('Ordner',jd('/config/set',i,st||null,k,path));log('Ordner gespeichert: '+path);if(page===9)show(9);return}
 if(tag==='standard'){await act('Ordner',jd('/config/set',GENERAL,null,'DefaultDownloadFolder',path));folder=path;$('folder').textContent=path.split('/').slice(-2).join(' / ');log('Neuer Download-Ordner: '+path);if(page===9)show(9);return}
 settings.dirs=[path,...settings.dirs.filter(d=>d!==path)].slice(0,8);saveSettings()
 const [base,ids]=tag.split('|'),vorher=(base==='/downloadsV2'?downloads:grabber).packages.filter(x=>ids.split(',').includes(String(x.uuid))&&x.saveTo).map(x=>[x.uuid,x.saveTo])
 if(vorher.length)merke('Ordner wählen',async()=>{for(const [id,d] of vorher)await act('Zielordner',jd(base+'/setDownloadDirectory',d,[id]))})
 await act('Zielordner',jd(base+'/setDownloadDirectory',path,ids.split(',').map(Number)));log('Neuer Zielordner: '+path)
}
function selectEverything(){
 const a=document.activeElement
 if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))a.select()
 else if(!$('dlg').open&&!$('ask').open)page===3?downloads.all():page===7?grabber.all():page===5&&sharedAll()
}
document.addEventListener('mousedown',e=>{if(!$('ctx').contains(e.target))$('ctx').hidden=true})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('ctx').hidden=true
 if(e.metaKey&&!e.shiftKey&&e.key==='z'&&!/^(INPUT|TEXTAREA)$/.test(e.target?.tagName||'')){e.preventDefault();rueckgaengig();return}
 if(page===5&&e.metaKey&&e.key==='a'&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||'')){e.preventDefault();sharedAll();return}
 if(page===5&&/^Arrow/.test(e.key)&&!$('ask').open&&!$('dlg').open&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||'')){
  e.preventDefault();const auf=e.key==='ArrowRight',zu=e.key==='ArrowLeft'
  if(auf||zu){const x=sharedPick?.eltern||sharedPick;if(x&&sharedKids(x).length&&sharedAuf.has(x.key)!==auf)sharedKlapp(x,auf)}else sharedSchritt(e.key==='ArrowDown'?1:-1);return
 }
 const t=page===3?downloads:page===7?grabber:null
 if(!t||$('dlg').open||$('ask').open||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return
 if(e.metaKey&&e.key==='a'){e.preventDefault();t.all()}
 else if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();t===downloads?removeDownloads():removeGrabbed()}
 else if(e.key==='Enter'){e.preventDefault();rename(t)}
 else if(e.key==='Escape')t.select([])
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();t.move(e.key==='ArrowDown'?1:-1)}
})
document.addEventListener('paste',e=>{
 if(/^(INPUT|TEXTAREA)$/.test(e.target?.tagName||'')||$('dlg').open||$('ask').open)return
 const t=e.clipboardData?.getData('text/plain')||'';if(/https?:\/\//i.test(t)){
  e.preventDefault();if(page!==7)return addLinks(t)
  // Im IRC wird beim Einfügen nichts gefragt: Links sofort in die Liste
  if(!ready&&videoLinks(t)[1].match(/(https?|ftp):\/\//i))return addLinks(t)
  log('Links eingefügt.');collect(t,'',false,true)
 }
})

// ---- Fragen: eigene Dialoge, Captchas und Rückfragen vom Motor
let asking=Promise.resolve()
function ask(o){const mine=asking.then(()=>askNow(o));asking=mine.catch(()=>0);return mine}
function askNow({title,text,input,secret,choices,pick,image,click,rows,area,ok='OK',cancel='Abbrechen',alive,dots,file}){
 return new Promise(done=>{
  const d=$('ask'),b=$('askbody');$('asktitle').textContent=title;b.replaceChildren();let field,sel,point,timer
  if(text)for(const t of String(text).split('\n'))b.append(el('p',t))
  const finish=v=>{clearInterval(timer);d.onclose=null;if(d.open)d.close();syncWeb();done(v)}
  const good=()=>finish({input:field?field.value:'',choice:sel?sel.value:'',point})
  if(rows){const t=el('table',null,'facts');for(const [k,v] of rows){const q=t.insertRow();q.append(el('th',k),el('td',v))};b.append(t)}
  if(area!=null){const t=el('textarea');t.readOnly=true;t.value=area;b.append(t)}
  if(image){const i=el('img');i.src=image;i.className='captcha';if(click){i.style.cursor='crosshair';i.onclick=e=>{const r=i.getBoundingClientRect();point={x:Math.round((e.clientX-r.left)*i.naturalWidth/r.width),y:Math.round((e.clientY-r.top)*i.naturalHeight/r.height)};good()}};b.append(i)}
  if(choices){sel=el('select');for(const [v,t] of choices){const o=el('option',t);o.value=v;sel.append(o)};if(pick!=null)sel.value=pick;b.append(sel)}
  if(input!=null){field=el('input');if(secret)field.type='password';field.value=input;field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();good()}};b.append(field)}
  if(dots)umbenennFelder(b,field,file)
  const r=el('div',null,'right')
  if(!click){const y=el('button',ok);y.onclick=good;r.append(y,' ')}
  if(cancel){const n=el('button',cancel);n.onclick=()=>finish(null);r.append(n)};b.append(r)
  d.onclose=()=>finish(null);d.showModal();syncWeb();field?.focus();field?.select();if(file&&/\.\w{2,4}$/.test(field.value))field.setSelectionRange(0,field.value.replace(/(\.part\d+)?\.\w{2,4}$/i,'').length)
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
  const a=await ask({title:'Captcha – '+(c.hoster||''),text:'Dieses Captcha lässt sich nur auf der Webseite lösen.\nIm kleinen Browser lösen und dort auf Click’n’Load klicken, die Links kommen von selbst hierher.',ok:'Im Browser öffnen',cancel:'Überspringen',alive:still})
  if(a&&c.link)webOpen(c.link);if(a!==undefined)jd('/captcha/skip',c.id,'SINGLE').catch(()=>0);return
 }
 const click=/click/i.test(c.type||''),a=await ask({title:'Captcha – '+(c.hoster||''),text:c.explain||(click?'Auf die richtige Stelle im Bild klicken.':'Zeichen aus dem Bild eintippen.'),image,click,input:click?null:'',ok:'Abschicken',cancel:'Überspringen',alive:still})
 if(a===undefined)return
 if(a)act('Captcha',jd('/captcha/solve',c.id,JSON.stringify(click?a.point:a.input)));else jd('/captcha/skip',c.id,'SINGLE').catch(()=>0)
}
function plain(t){return new DOMParser().parseFromString(String(t).replace(/<br\s*\/?>/gi,'\n'),'text/html').body.textContent.trim()}
// Click'n'Load: wer auf den Knopf klickt, will es. Nur für Filecrypt und Seiten, die im eigenen Browser offen sind
function clickLoad(p){
 const t=plain(p.title||'')+' '+plain(p.message||p.text||''),w=/^(?:https?:\/\/)?([\w.-]+)\S* (?:versucht mit JDownloader|(?:tries|wants|is trying) to)/i.exec(t)
 if(!w||!/Links? hinzu|add(ing)? (new )?links/i.test(t))return false
 const kurz=h=>h.toLowerCase().replace(/^www\./,''),h=kurz(w[1])
 return /^([\w-]+\.)*filecrypt\.(cc|co|to)$/.test(h)||web.tabs.some(x=>{try{return kurz(new URL(x.url).hostname)===h}catch{return false}})
}
async function question(id){
 let d;try{d=await jd('/dialogs/get',id,false,true)}catch{return}
 const p=d.properties||{},still=async()=>{try{return (await jd('/dialogs/list')).includes(id)}catch{return false}}
 if(clickLoad(p))return act('Click’n’Load',jd('/dialogs/answer',id,{closereason:'OK'}))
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
 const yt=el('fieldset');yt.append(el('legend','YouTube'));const yl=el('p'),yb=el('button',settings.youtube?'Abmelden':'Mit YouTube anmelden …');yb.style.marginLeft='0'
 yb.onclick=()=>{if(settings.youtube){send('youtube',{cmd:'out'});settings.youtube=false;saveSettings();log('Bei YouTube abgemeldet.');show(2)}else send('youtube',{cmd:'in'})}
 yl.append(yb,el('span',settings.youtube?'  ✓ Angemeldet. Alle YouTube-Downloads laufen mit deinem Konto.':'  Nur für Videos mit Altersgrenze und private Videos nötig. Einmal einloggen, danach bleibst du angemeldet.'));yt.append(yl);p.append(yt)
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
const ENUM={ASK_FOR_EACH_FILE:'Jedes Mal fragen',OVERWRITE_FILE:'Überschreiben',SKIP_FILE:'Überspringen',AUTO_RENAME:'Automatisch umbenennen',CLEANUP_IMMEDIATELY:'Sofort',CLEANUP_ONCE_AT_STARTUP:'Beim nächsten Start',CLEANUP_AFTER_PACKAGE_HAS_FINISHED:'Wenn das Paket fertig ist',NEVER:'Nie',ALWAYS:'Immer',ONLY_IF_EXIT_WITH_RUNNING_DOWNLOADS:'Nur wenn beim Beenden etwas lief'}
function query(pattern,docs){return jd('/config/query',{configInterface:'',pattern,includeExtensions:true,docs,values:true,defaultValues:docs,enumInfo:true})}
function control(x,unit=1){
 const put=async v=>{const r=await act('Einstellung',jd('/config/set',x.interfaceName,x.storage||null,x.key,v));if(r===true){x.value=v;log('Einstellung gespeichert: '+(x.label||x.key))}else if(r===false)log('Dieser Wert wurde nicht angenommen: '+(x.label||x.key))}
 const t=x.abstractType;let e
 if(t==='BOOLEAN'){e=el('input');e.type='checkbox';e.checked=!!x.value;e.onchange=()=>put(e.checked)}
 else if(t==='ENUM'&&x.enumOptions){e=el('select');for(const [v,l] of x.enumOptions){const o=el('option',l||ENUM[v]||v);o.value=v;e.append(o)};e.value=x.value;e.onchange=()=>put(e.value)}
 else if(['INT','LONG','DOUBLE','BYTE','FLOAT'].includes(t)){e=el('input');e.type='number';e.value=unit>1?Math.round(x.value/unit):x.value;e.style.width='110px';e.onchange=()=>{if(e.value!=='')put(unit>1?Math.round(+e.value*unit):+e.value)}}
 else if(t==='STRING_LIST'){e=el('textarea');e.value=(x.value||[]).join('\n');e.onchange=()=>put(e.value.split('\n').map(s=>s.trim()).filter(Boolean))}
 else if(t==='STRING'&&/(Path|Folder|Directory)$/i.test(x.key)&&x.key!=='SubPath'){e=el('button',x.value||'Auswählen …');e.onclick=()=>send('choose',{tag:'config|'+x.interfaceName+'|'+(x.storage||'')+'|'+x.key})}
 else if(t==='STRING'){e=el('input');e.value=x.value??'';e.onchange=()=>put(e.value)}
 else{e=el('input');e.value=JSON.stringify(x.value??null);e.onchange=()=>{try{put(JSON.parse(e.value))}catch{log('Ungültiger Wert für '+x.key)}}}
 return e
}
function optionRow(label,e,doc){const r=el('div',null,'opt'),l=el('span',label);if(doc){l.title=doc;l.append(el('small',doc))};r.append(l,e);return r}

// ---- YouTube: eigene Downloads mit yt-dlp, ohne JDownloader
let videoId=Date.now()%1e9,videoTimer=0
function videoLinks(text){const own=[];const rest=text.replace(/https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\/[^\s<>"')\]]+/gi,u=>{own.push(u);return ' '});return [own,rest]}
function videoClean(u){try{const x=new URL(u);if(x.searchParams.get('v')||x.hostname==='youtu.be')for(const k of ['list','index','start_radio','pp','si'])x.searchParams.delete(k);return x.href}catch{return u}}
// Link zu einem Video, das gerade aus einer Playlist läuft. YouTubes endlose Mixe (RD…) zählen nicht
function videoListe(u){try{const x=new URL(u),l=x.searchParams.get('list')||'';return (x.searchParams.get('v')||x.hostname==='youtu.be')&&/^(PL|OLAK5uy_|UU|FL|LL|WL)/.test(l)?l:''}catch{return ''}}
const listenFragen=new Set()
async function videoAusListe(url,list,run){
 if(listenFragen.has(list))return;listenFragen.add(list)
 const all='https://www.youtube.com/playlist?list='+list,album=/^OLAK5uy_/.test(list),d=await fetchJson('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(all))
 const a=await ask({title:album?'Album':'Playlist',text:'Dieser Link gehört zu '+(album?'einem Album':'einer Playlist')+(d?.title?': „'+d.title+'“.':'.')+' Was soll der Esel holen?',choices:album?[['all','Ganzes Album'],['one','Nur dieses Lied']]:[['all','Ganze Playlist'],['one','Nur dieses Video']],pick:'all',ok:'Weiter'})
 listenFragen.delete(list);if(a)videoAdd([a.choice==='all'?all:videoClean(url)],run)
}
function videoAdd(urls,run,still){
 if(still)urls=urls.map(u=>{const l=videoListe(u);return l?'https://www.youtube.com/playlist?list='+l:u})
 urls=urls.filter(u=>{const l=videoListe(u);if(l)videoAusListe(u,l,run);return !l})
 for(const url of [...new Set(urls.map(videoClean))]){
  if(videos.some(v=>v.url===url&&v.state!=='done'&&!v.offline)){log('Dieses Video ist schon in der Liste.');continue}
  const v={uuid:'y'+(++videoId),stage:'grab',state:'wait',url,title:'YouTube-Video wird geprüft …',looking:true,addedDate:Date.now(),loaded:0,total:0,run,still,tries:0,quality:settings.ytMode==='music'?'audio':''}
  videos.push(v);videoSave();log('YouTube-Link wird geprüft …');videoProbe(v)
 }
 merge()
}
// Topic-Kanäle sind die offiziellen Musikkanäle von YouTube: nur Ton mit Standbild. Die kommen immer als MP3, alles andere als Video
const TOPIC=/\s[-–]\s(topic|thema|konu|sujet|tema|argomento|temat|onderwerp|тема)$/i
const nurTon=d=>[d?.author_name,d?.channel,d?.uploader].some(n=>TOPIC.test(n||''))||/^(Provided to YouTube by |Bereitgestellt von .+ an YouTube)|Auto-generated by YouTube\.?\s*$/i.test((d?.description||'').trim())
const tonListe=d=>/^OLAK5uy_/.test(d?.id||'')||nurTon(d)||/\s[-–]\s(topic|thema|konu)(\s[-–]\s.*)?$/i.test(d?.title||'')
function alsTon(v){if(v.quality)return;v.quality='audio';v.topic=true;videoMeasure(v);log('„'+v.title+'“ kommt von einem offiziellen Musikkanal (Topic). Der Esel holt es als '+settings.ytAudio.toUpperCase()+'.')}
// Den Titel sofort zeigen, die genaue Prüfung läuft im Hintergrund weiter
function videoProbe(v){
 const n=v.probe=(v.probe||0)+1;send('youtube',{cmd:'probe',id:'p'+v.uuid,url:v.url});videoPeek(v)
 setTimeout(()=>{if(v.probe===n&&v.looking&&videos.includes(v)){send('youtube',{cmd:'stop',id:'p'+v.uuid});ytInfo(['p'+v.uuid,'','timed out'])}},150000)
}
async function videoPeek(v){
 setTimeout(()=>{if(v.looking)log('YouTube lässt sich Zeit'+(settings.youtube?'':' (du bist in deMule nicht bei YouTube angemeldet)')+'. Der Esel wartet weiter.')},25000)
 if(!/[?&]v=|youtu\.be\/|\/shorts\//.test(v.url))return
 const d=await fetchJson('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(v.url));if(!d?.title||!v.looking||!videos.includes(v))return
 v.title=d.title;if(nurTon(d))alsTon(v)
 // Das Video gibt es. Also gleich laden lassen; Größe und Qualität trägt die Prüfung nach
 if(settings.ytMode!=='both'||v.topic){v.looking=false;v.early=true;log('YouTube: „'+v.title+'“ gefunden.',null,'ok');if(v.run)v.stage='dl';videoSave();videoPump()}
 merge()
}
// YouTube liefert gerade nicht richtig aus (zu viel auf einmal geholt). Das liegt nie am Lied
const GEBREMST=/No player URL|player URL|HTTP Error 4(29|03)|too many requests|rate.?limit|try again later|not a bot/i
let ytRuhe=0,ytNaechst=0,ytReihe=0
// Immer zuerst schnell. Erst wenn YouTube gebremst hat, zwei Stunden lang eins nach dem anderen mit Pausen
const ytSachte=()=>ytRuhe>Date.now()||Date.now()-settings.ytGebremst<72e5&&videos.filter(v=>v.stage==='dl'&&['run','wait'].includes(v.state)).length>1
function ytPause(){
 if(!ytSachte()){ytReihe=0;return}
 ytReihe++;const lang=ytReihe%15===0,s=lang?40+Math.random()*25:5+Math.random()*13;ytNaechst=Date.now()+s*1000
 if(lang)log('Der Esel macht eine kurze Verschnaufpause, damit YouTube nicht bremst.')
}
function ytZaehlen(){
 const n=videos.find(v=>v.stage==='dl'&&v.state==='wait');for(const v of videos)if(v!==n&&v.state==='wait'&&/^Weiter in/.test(v.status||''))v.status=''
 if(!n){if(!videos.some(v=>v.state==='run'))ytReihe=0;return}
 const s=Math.ceil((Math.max(ytNaechst,n.at||0)-Date.now())/1000);if(s>0&&!videos.some(v=>v.state==='run'))n.status='Weiter in '+(s>90?many(Math.ceil(s/60),'Minute','Minuten'):s+' s');else if(/^Weiter in/.test(n.status||''))n.status=''
}
function videoFault(t){
 t=t.replace(/\s*\[Grund: [^\]]+\]/,'').replace(/;? please report this issue.*$/is,'')
 if(/No player URL|player URL/i.test(t))return 'YouTube liefert gerade nicht richtig aus. Später Rechtsklick → Fortsetzen.'
 if(/^timed out$/.test(t))return 'YouTube hat nicht geantwortet. Internet prüfen und den Link nochmal einfügen.'
 if(/confirm your age|age.restricted|inappropriate/i.test(t))return 'Video mit Altersgrenze. Unter Servers bei YouTube anmelden, dann geht es.'
 if(/not a bot|sign in|cookies/i.test(t))return settings.youtube?'YouTube will die Anmeldung erneuert haben. Unter Servers ab- und wieder anmelden.':'YouTube verlangt eine Anmeldung. Unter Servers bei YouTube anmelden.'
 if(/private video/i.test(t))return 'Privates Video. Dafür musst du mit dem richtigen Konto angemeldet sein.'
 if(/unavailable|removed|does not exist|terminated/i.test(t))return 'Dieses Video gibt es nicht mehr oder nicht in deinem Land.'
 if(/429|too many/i.test(t))return 'YouTube bremst gerade. Später nochmal versuchen.'
 return t.slice(0,220)
}
async function ytInfo([id,json,err]){
 const v=videos.find(v=>'p'+v.uuid===id);if(!v)return
 const early=v.early;v.early=false;if(early&&['run','done'].includes(v.state))return
 let d;try{d=JSON.parse(json)}catch{}
 v.looking=false
 if(!d&&GEBREMST.test(err||'')){if(/wird geprüft/.test(v.title))v.title='YouTube – '+v.url.replace(/^https?:\/\/(www\.)?/,'');log('YouTube bremst gerade. „'+v.title+'“ bleibt in der Liste und wird trotzdem geholt.');if(v.run)v.stage='dl';videoSave();merge();return videoPump()}
 if(!d){v.offline=true;v.title='YouTube – '+v.url.replace(/^https?:\/\/(www\.)?/,'');v.comment=videoFault(err||'Keine Antwort');log('YouTube: '+v.comment,null,'bad');videoSave();return merge()}
 if(d._type==='playlist'){
  let how=settings.ytList;if(tonListe(d)||(d.entries||[]).length&&d.entries.every(nurTon))how='music'
  if(how==='ask'&&v.still)how='same'
  if(how==='ask'){const a=await ask({title:'Playlist',text:'„'+(d.title||'Playlist')+'“ mit '+many((d.entries||[]).length,'Video','Videos')+'. Wie willst du sie laden?',choices:[['video','Als Videos'],['music','Als Musik'],['both','Beides']],pick:settings.ytMode,ok:'Weiter'});if(!a){videoDrop([v]);return}how=a.choice}
  if(how==='same')how=settings.ytMode
  const at=videos.indexOf(v);if(at<0)return
  const album=/^OLAK5uy_/.test(d.id||''),found=(d.entries||[]).filter(e=>e&&e.id&&!/^\[(Private|Deleted)/.test(e.title||''))
  // Kanäle liefern statt Videos manchmal weitere Listen, zum Beispiel ihre Alben
  const flat=l=>l.flatMap(e=>e.entries?flat(e.entries):[e]),list=flat(found).filter(e=>String(e.id).length===11),more=flat(found).filter(e=>String(e.id).length!==11&&/^https?:/.test(e.url||''))
  // Gesperrte Titel fehlen, die anderen behalten trotzdem ihre richtige Nummer
  const all=flat((d.entries||[]).filter(Boolean)).filter(e=>!e.id||String(e.id).length===11),platz=new Map(all.map((e,n)=>[e,n+1]))
  const who=[...new Set(list.map(e=>channelName(e.channel||e.uploader)).filter(Boolean))],name=album?(who.length===1?who[0]+' - ':'')+(d.title||'Album').replace(/^(album|single|ep)\s+[-–]\s+/i,''):d.title||'Playlist'
  const sets=how==='both'?['','audio']:[how==='music'?'audio':'']
  videos.splice(at,1,...sets.flatMap(quality=>list.map(e=>({uuid:'y'+(++videoId),quality:quality||(how!=='both'&&nurTon(e)?'audio':''),nr:platz.get(e),stage:v.run?'dl':'grab',state:'wait',url:'https://www.youtube.com/watch?v='+e.id,title:e.title||e.id,...(album&&{album:(d.title||'').replace(/^(album|single|ep)\s+[-–]\s+/i,''),von:all.length,von_wem:who.length===1?who[0]:''}),group:name+(sets.length>1&&quality?' (Musik)':''),duration:e.duration||0,addedDate:Date.now(),loaded:0,total:0,tries:0}))))
  if(list.length||!more.length)log((album?'Album „'+name+'“ mit '+many(list.length,'Lied','Liedern'):'Playlist „'+name+'“ mit '+many(list.length,'Video','Videos'))+' gefunden.',null,'ok')
  if(more.length)videoAdd(more.map(e=>e.url),v.run,v.still)
 }else{
  v.title=d.title||v.url;v.duration=d.duration||0;v.live=!!d.is_live;if(nurTon(d))alsTon(v)
  const f=d.formats||[],b=x=>x.filesize||x.filesize_approx||(x.tbr&&v.duration?x.tbr*125*v.duration:0),snd=Math.max(0,...f.filter(x=>x.vcodec==='none'&&x.acodec!=='none').map(b)),pic=f.filter(x=>x.vcodec&&x.vcodec!=='none'&&x.height)
  v.height=Math.max(0,...pic.map(x=>Math.min(x.height,x.width||x.height)));v.sizes={audio:snd}
  for(const [q] of QUALITY)if(q!=='audio'){const ok=pic.filter(x=>q==='best'||Math.min(x.height,x.width||x.height)<=+q),top=Math.max(0,...ok.map(x=>x.height));v.sizes[q]=Math.max(0,...ok.filter(x=>x.height===top).map(b))+snd}
  videoMeasure(v);if(!early)log('YouTube: „'+v.title+'“ gefunden'+(v.height?', bis '+v.height+'p':'')+'.',null,'ok');if(v.run)v.stage='dl'
  if(settings.ytMode==='both'&&!v.quality){const m={...v,uuid:'y'+(++videoId),quality:'audio'};videoMeasure(m);videos.splice(videos.indexOf(v)+1,0,m)}
 }
 videoSave();merge();videoPump()
}
// Zum Video zusätzlich die Musik holen
function alsMusik(list){
 for(const v of list){
  if(videos.some(x=>x.url===v.url&&x.quality==='audio'&&x.stage==='dl')){log('„'+v.title+'“ ist als Musik schon in der Liste.');continue}
  const m={uuid:'y'+(++videoId),stage:'dl',state:'wait',url:v.url,title:v.title,duration:v.duration,sizes:v.sizes,group:v.group,nr:v.nr,quality:'audio',addedDate:Date.now(),loaded:0,total:0,tries:0};videoMeasure(m);videos.splice(videos.indexOf(v)+1,0,m)
 }
 videoSave();videoPump();merge()
}
function videoMeasure(v){v.total=v.sizes?.[v.quality||settings.ytQuality]||0}
const safe=n=>n.replace(/[\/:\\]/g,'-').replace(/^\.+/,'').trim().slice(0,120)||'YouTube'
const videoHome=v=>(v.quality||settings.ytQuality)==='audio'?settings.dirMusic||settings.ytFolder||(folder?folder+'/YouTube':''):settings.ytFolder||settings.dirVideo||(folder?folder+'/YouTube':'')
// Alben wie auf der CD: 01, 02 … Playlists dreistellig
function nummer(v){return v.group&&v.nr&&settings.ytNumber?String(v.nr).padStart(v.album?Math.max(2,String(v.von||0).length):3,'0')+' - ':''}
function videoDir(v){return (v.dir||videoHome(v))+(v.group?'/'+safe(v.group):'')}
function videoPump(){
 if(!folder&&!settings.ytFolder)return
 let n=videos.filter(v=>v.state==='run').length;const sachte=ytSachte()
 for(const v of videos){
  if(v.stage!=='dl'||v.state!=='wait'||v.at>Date.now())continue
  if(!v.sofort&&(n>=(sachte?1:settings.ytParallel)||sachte&&ytNaechst>Date.now()))continue
  v.sofort=false;n++;if(v.early)send('youtube',{cmd:'stop',id:'p'+v.uuid});v.state='run';v.status='Verbindet …';v.base=0;v.part=0;v.at=0
  const q=v.quality||settings.ytQuality,args=q==='audio'?['-f','ba/b','-x','--audio-format',settings.ytAudio]:['-f',q==='best'?'bv*+ba/b':'bv*[height<='+q+']+ba/b[height<='+q+']/b','--merge-output-format','mp4/mkv'];if(v.force)args.push('--force-overwrites')
  if(settings.ytCover&&!(q==='audio'&&settings.ytTags))args.push('--embed-metadata',...(q==='audio'&&settings.ytAudio==='opus'?[]:['--embed-thumbnail','--convert-thumbnails','jpg']))
  if(settings.ytSubs&&q!=='audio')args.push('--write-subs','--embed-subs','--sub-langs',settings.ytLang.replace(/[^\w,.*-]/g,''))
  if(settings.bremse)args.push('--limit-rate',videoTempo()+'K')
  // Ist YouTube schon am Bremsen, gleich den anderen Weg nehmen
  if(ytRuhe>Date.now()&&!v.brems)v.umweg=true
  // Umweg: dieser Zugang braucht weder den Player noch eine Anmeldung
  if(v.umweg)args.push('--extractor-args','youtube:player_client=visionos,ios_producer','--no-cookies')
  v.force=false;v.dir=v.dir||videoHome(v);send('youtube',{cmd:'load',id:v.uuid,url:v.url,dir:videoDir(v),nr:nummer(v),args:args.join('\n')})
 }
 videoSave()
}
function videoHold(list){for(const v of list)if(['run','wait'].includes(v.state)&&v.stage==='dl'){if(v.state==='run')send('youtube',{cmd:'stop',id:v.uuid});v.state='pause';v.speed=0;v.status=''}videoPump();merge()}
function videoDrop(list,files){for(const v of list){send('youtube',{cmd:'stop',id:v.uuid});send('youtube',{cmd:'stop',id:'p'+v.uuid});if(files&&v.path)send('trash',{path:v.path});const i=videos.indexOf(v);if(i>=0)videos.splice(i,1)}videoSave();videoPump();merge()}
function ytProgress([id,t]){
 const v=videos.find(v=>v.uuid===id);if(!v||v.state!=='run')return
 const [k,a,b,c,sp,eta]=t.split('|'),n=x=>+x>0?+x:0
 if(k==='DP'){v.speed=0;v.status=/Merger/.test(a)?'Bild und Ton werden zusammengefügt':/Audio/.test(a)?'Ton wird umgewandelt':v.status;return}
 const got=n(a);if(got<v.part*.5){v.base+=v.part}v.part=got
 v.loaded=v.base+got;v.total=Math.max(v.total||0,v.base+(n(b)||n(c)||got));v.speed=n(sp);v.eta=n(eta);v.status='Lädt …'
}
function ytDone([id,path,bytes,err,info]){
 const v=videos.find(v=>v.uuid===id);if(!v||v.state!=='run')return
 v.speed=0
 if(path&&(v.quality||settings.ytQuality)==='audio'&&settings.ytTags&&!v.tagged){v.path=path;v.ext=path.split('.').pop();try{v.info=JSON.parse(info)}catch{v.info={title:v.title}};v.status='Tags werden gesucht …';merge();tagQueue(v,bytes);return}
 if(path){ytPause();v.brems=0;v.state='done';v.path=path;v.title=path.split('/').pop().replace(/\.\w+$/,'');v.ext=path.split('.').pop();v.loaded=v.total=bytes||v.total;v.finishedDate=Date.now();v.status='Fertiggestellt'}
 else if(GEBREMST.test(err)&&(v.brems=(v.brems||0)+1)<=9){
  // Zuerst der Umweg, danach kurz warten, jedes Mal etwas anders
  const s=([0,20,20,30,45,60,90,120,180][v.brems-1]||0)*(.8+Math.random()*.5);v.umweg=v.brems%2===1;v.state='wait';v.at=Date.now()+(s*1000||3000);v.status=s?'YouTube bremst, der Esel wartet kurz':'Der Esel nimmt einen anderen Weg'
  const grund=(String(err).match(/\[Grund: ([^\]]+)\]/)||[])[1];if(ytRuhe<Date.now())log((grund?'YouTube sagt: '+grund.slice(0,160)+'. ':'')+'YouTube bremst gerade. Der Esel nimmt einen anderen Weg und holt ein Stück nach dem anderen.')
  ytRuhe=Math.max(ytRuhe,Date.now()+600000);settings.ytGebremst=Date.now();saveSettings();if(s)for(const x of videos)if(x!==v&&x.stage==='dl'&&x.state==='wait')x.at=Math.max(x.at||0,v.at+2000)
 }
 else{const t=videoFault(err);v.tries++;if(v.tries<3&&/timed? ?out|connection|reset|network|temporar|5\d\d|resolve/i.test(err)){v.state='wait';v.at=Date.now()+20000;v.status='';log('„'+v.title+'“: '+t+' Neuer Versuch in 20 Sekunden.',null,'bad')}else{v.state='error';v.status=t}}
 videoSave();merge();videoPump()
}
function youtubeNote(t){log(t)}
function youtubeState(t){
 if(t==='angemeldet'){settings.youtube=true;settings.ytStamp=Date.now();saveSettings();log('Bei YouTube angemeldet. Alle Videos laufen ab jetzt mit deinem Konto.',null,'ok');for(const v of videos)if(v.offline||v.state==='error')v.retry=true;if(page===2)show(2)}
 if(t==='frisch'){settings.ytStamp=Date.now();saveSettings()}
 if(t==='abgelaufen'&&settings.youtube){settings.youtube=false;saveSettings();log('Die YouTube-Anmeldung ist abgelaufen. Unter Servers einmal neu anmelden.',null,'bad')}
}
function youtubeFresh(){if(settings.youtube&&Date.now()-settings.ytStamp>72e6)send('youtube',{cmd:'fresh'})}
function videoSave(){clearTimeout(videoTimer);videoTimer=setTimeout(()=>send('store',{name:'videos',text:JSON.stringify(videos)}),500)}
function videoLists(){
 const out={dl:[],dp:[],gl:[],gp:[]}
 for(const [stage,L,P] of [['dl','dl','dp'],['grab','gl','gp']]){
  const groups=new Map()
  for(const v of videos.filter(v=>v.stage===stage)){
   const key='p'+stage+(v.group||v.uuid),q=v.quality||settings.ytQuality
   if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v)
   out[L].push({uuid:v.uuid,packageUUID:key,name:v.title+(v.looking||v.offline?'':'.'+(v.ext||(q==='audio'?settings.ytAudio:'mp4'))),host:'youtube.com',ton:q==='audio',url:v.url,path:v.path,bytesTotal:v.total,bytesLoaded:v.loaded,speed:v.speed||0,eta:v.eta,running:v.state==='run',finished:v.state==='done',enabled:v.state!=='pause',status:v.status||'',addedDate:v.addedDate,finishedDate:v.finishedDate,availability:v.looking?'':v.offline?'OFFLINE':'ONLINE',comment:v.comment||'',variants:stage==='grab'&&!v.looking&&!v.offline})
  }
  for(const [key,l] of groups){const sum=k=>l.reduce((n,v)=>n+(v[k]||0),0),all=f=>l.every(f);out[P].push({uuid:key,playlist:!!l[0].group,name:l[0].group||l[0].title,childCount:l.length,hosts:['youtube.com'],bytesTotal:sum('total'),bytesLoaded:sum('loaded'),speed:sum('speed'),eta:sum('speed')?(sum('total')-sum('loaded'))/sum('speed'):0,finished:all(v=>v.state==='done'),enabled:!all(v=>v.state==='pause'),saveTo:videoDir(l[0]),status:l.length===1?l[0].status||'':'',onlineCount:l.filter(v=>!v.offline&&!v.looking).length,offlineCount:l.filter(v=>v.offline).length})}
 }
 return out
}

// ---- Musik: echte Tags suchen (Deezer, Apple Music, MusicBrainz)
let fetchId=0,tagChain=Promise.resolve();const fetches=new Map(),lastCall={}
async function fetchJson(url){
 const host=new URL(url).hostname,gap={'itunes.apple.com':3100,'musicbrainz.org':1150}[host]||150,due=(lastCall[host]||0)+gap-Date.now()
 if(due>0){lastCall[host]=Date.now()+due;await wait(due)}else lastCall[host]=Date.now()
 return new Promise(ok=>{const id=String(++fetchId);fetches.set(id,ok);send('fetch',{id,url});setTimeout(()=>fetched([id,'']),20000)})
}
function fetched([id,text]){const f=fetches.get(id);if(!f)return;fetches.delete(id);try{f(JSON.parse(text))}catch{f(null)}}
const plainWords=t=>String(t||'').toLowerCase().replace(/ı/g,'i').replace(/ß/g,'ss').replace(/ø/g,'o').normalize('NFD').replace(/[\u0300-\u036f'’`]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(Boolean)
const NOISE=/\b(official|offizielle[srn]?|resmi|orijinal|original|music|musik|müzik|lyrics?|lyric|video|videosu|videoclip|clip|klip|klibi|audio|ses|visuali[sz]er|hd|hq|uhd|4k|8k|1080p|720p|full|şarkı|sözleri|sözü|remaster(ed)?|mv|m\/v|prod\.?( by)?|explicit|out now|free download|yüksek kalite|kaliteli)\b/giu
const SPECIAL=['remix','live','canli','karaoke','cover','akustik','acoustic','instrumental','enstrumantal','sped','slowed','nightcore','tribute','edit','8d','konser','konzert']
function tagClean(t){
 return String(t||'').replace(/[\[(【{]([^\])】}]*)[\])】}]/g,(m,x)=>{const w=plainWords(x);return w.some(k=>SPECIAL.includes(k))||/\b(feat|ft)\b/i.test(x)?' '+x+' ':x.replace(NOISE,'').replace(/[\d\s.,|-]/g,'').length>2?' '+x.replace(NOISE,' ')+' ':' '})
  .replace(/#\S+/g,' ').replace(/\b(official|offizielles?|resmi|orijinal)\s+(music\s+|musik|müzik\s+|lyrics?\s+|4k\s+|hd\s+)*(video\s*(clip|klip)?|videoclip|audio|clip|klip|visuali[sz]er)\b/giu,' ').replace(/\b(4k|hd|hq|uhd|lyrics?( video)?|video ?klip|videoclip|şarkı sözleri|sözleri|official|visuali[sz]er|remastered( \d{4})?)\b/giu,' ').replace(/["“”„]/g,' ').replace(/\s{2,}/g,' ').replace(/[\s|–—-]+$/,'').trim()
}
const channelName=c=>String(c||'').replace(/\s+-\s+(topic|thema|konu|sujet|tema|argomento|temat|onderwerp|тема)$/i,'').replace(/vevo$/i,'').replace(/\b(official|resmi|offiziell|channel|kanalı?|music|müzik|tv)\b/giu,' ').replace(/([a-zäöüß])([A-Z])/g,'$1 $2').replace(/\s+/g,' ').trim()
function tagScore(c,x){
 const has=(w,set)=>w.length?w.filter(k=>set.has(k)).length/w.length:0
 const title=plainWords(c.title.replace(/\((feat|ft|with)[^)]*\)/i,'').replace(/\b(feat|ft)\..*$/i,'')),artist=plainWords(c.artist.split(/,|&| feat| ft| x /i)[0]),all=new Set([...x.words,...x.channel]),mine=new Set([...plainWords(c.title),...plainWords(c.artist)])
 const t=has(title,new Set(x.words)),a=Math.max(has(artist,all),artist.length&&x.channel.join('').includes(artist.join(''))||x.words.join('').includes(artist.join(''))?1:0),cover=has(x.words,mine),d=x.duration&&c.duration?Math.abs(x.duration-c.duration):15
 const dur=d<=2?1:d<=5?.85:d<=12?.6:d<=30?.3:0
 let s=.34*t+.3*a+.18*cover+.18*dur
 for(const k of SPECIAL){const inC=plainWords(c.title+' '+c.album).includes(k),inX=x.words.includes(k);if(inC!==inX)s-=inC?.2:.12}
 if(/karaoke|tribute|made famous|im stil von|in the style/i.test(c.title+c.artist+c.album))s-=.4
 return {s,sure:t>=.99&&a>=.99&&s>=.74||t>=.8&&a>=.99&&s>=.82}
}
const compilation=c=>/various|verschiedene|best of|greatest|hits|collection|essential|en iyi|top \d+|party|karışık|ballermann|playlist/i.test(c.album+' '+(c.albumArtist||''))
async function tagSearch(info,wide){
 const title=tagClean(info.track||info.title),channel=channelName(info.artist||info.artists?.[0]||info.channel||info.uploader),parts=title.split(/\s+[-–—|~:]\s+/).map(t=>t.trim()).filter(Boolean)
 const x={words:plainWords(title),channel:plainWords(channel),duration:info.duration||0},list=[]
 const asks=[parts.length>1?parts.slice(0,2).join(' '):channel+' '+title];if(parts.length>1&&wide)asks.push(channel+' '+parts.at(-1));if(wide||parts.length<2)asks.push(title)
 if(isTopic(info))asks.unshift(channel+' '+title)
 const store=/[ğşıİçĞŞ]/.test(title+channel)?'TR':'DE',stores=wide?[store,store==='TR'?'DE':'TR','US']:[store]
 const frage=plainWords(title+' '+channel),add=c=>{if(c.title&&c.artist&&!nachbau(c,frage))list.push({...c,...tagScore(c,x)})}
 const best=()=>list.sort((a,b)=>b.s-a.s)[0]
 for(const q of [...new Set(asks)]){
  const d=await fetchJson('https://api.deezer.com/search?limit=15&q='+encodeURIComponent(q))
  for(const t of d?.data||[])add({from:'Deezer',id:t.id,rank:t.rank||0,title:t.title,artist:t.artist?.name||'',album:t.album?.title||'',albumId:t.album?.id,duration:t.duration,cover:(t.album?.cover_xl||'').replace('1000x1000','1400x1400')})
  if(!wide&&best()?.sure)break
 }
 for(const c of stores)for(const q of wide?[...new Set(asks)].slice(0,2):asks.slice(0,1)){
  const d=await fetchJson('https://itunes.apple.com/search?media=music&entity=song&limit=15&country='+c+'&term='+encodeURIComponent(q))
  for(const t of d?.results||[])add({from:'Apple Music',title:t.trackName,artist:t.artistName||'',album:(t.collectionName||'').replace(/ - (Single|EP)$/,''),albumArtist:t.collectionArtistName||'',year:(t.releaseDate||'').slice(0,4),genre:t.primaryGenreName||'',track:t.trackNumber,tracks:t.trackCount,duration:Math.round((t.trackTimeMillis||0)/1000),cover:(t.artworkUrl100||'').replace('100x100bb','1500x1500bb')})
 }
 return list.sort((a,b)=>b.s-a.s)
}
// Nur Offizielles: keine Karaoke-, Cover- oder schneller/langsamer gedrehten Nachbauten, außer man sucht genau danach
const NACHBAU=/karaoke|tribute|nightcore|sped ?up|speed ?up|slowed|reverb|\b8d\b|ringtone|klingelton|lullaby|type beat|mashup|workout|made famous|originally performed|im stil von|in the style|as performed|piano version|music box|backing track|\bcover(ed)?\b(?= (by|version)|\)|\]|$)|\bcovers\b|\b(kids|party) (version|tyme)/i
const nachbau=(c,frage)=>[c.title,c.artist,c.album].some(t=>{const m=String(t||'').match(NACHBAU);return m&&!plainWords(m[0]).every(w=>frage.includes(w))})
const ersterName=a=>plainWords(String(a||'').split(/,|&|;| feat\.?| ft\.?| x /i)[0])
const liedKern=t=>plainWords(String(t||'').replace(/[\[(][^\])]*(feat|ft\.|with|remaster|version|mono|stereo|deluxe|explicit)[^\])]*[\])]/gi,' ').replace(/\s[-–]\s[^-–]*(remaster|version|mono|stereo)[^-–]*$/i,' ').replace(/\b(feat|ft)\b.*$/i,' '))
// Für die Auswahl: echter Interpret zuerst, jedes Lied nur einmal, das Bekannteste oben
function offizielle(list,text){
 const q=plainWords(text),drin=w=>w.length>0&&w.every(k=>q.includes(k)),sonder=c=>SPECIAL.some(k=>plainWords(c.title+' '+c.album).includes(k)&&!q.includes(k))
 const echt=list.filter(c=>drin(ersterName(c.artist)));let l=echt.length?echt:list
 const rest=c=>{const a=echt.length?ersterName(c.artist):[],w=q.filter(k=>!a.includes(k)),t=plainWords(c.title);return w.length?w.filter(k=>t.includes(k)).length/w.length:1}
 const top=Math.max(0,...l.map(rest));l=l.filter(c=>rest(c)>=Math.min(top,.99)-.01)
 const wert=c=>(sonder(c)?0:4)+(compilation(c)?0:2)+(c.from==='Apple Music'?1:0),groups=new Map()
 for(const c of l){const k=ersterName(c.artist).join('')+'|'+liedKern(c.title).join('')+(sonder(c)?'|'+plainWords(c.title).join(''):'');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c)}
 const alle=[...groups.values()].map(g=>({apple:g.some(c=>c.from==='Apple Music'),c:g.sort((a,b)=>wert(b)-wert(a)||(a.year||'9999').localeCompare(b.year||'9999'))[0],rank:Math.max(...g.map(c=>c.rank||0)),both:new Set(g.map(c=>c.from)).size})),spitze=Math.max(0,...alle.map(x=>x.rank))
 return alle.filter(x=>echt.length||x.apple||x.rank>=spitze*.1).sort((a,b)=>sonder(a.c)-sonder(b.c)||b.both-a.both||b.rank-a.rank||b.c.s-a.c.s).slice(0,8).map(x=>x.c)
}
// Unter gleich guten Treffern lieber das echte Album als ein Sampler, dann fehlende Angaben ergänzen
async function tagFinish(c,list,wanted){
 const same=list.filter(o=>o.sure&&plainWords(o.artist)[0]===plainWords(c.artist)[0]&&plainWords(o.title).join()===plainWords(c.title).join()),album=o=>plainWords(o.album).join()
 const pick=wanted&&[c,...same].find(o=>album(o)===plainWords(wanted).join()||plainWords(wanted).length>1&&plainWords(wanted).every(w=>plainWords(o.album).includes(w)))||[c,...same].find(o=>!compilation(o)&&o.s>c.s-.12)||c,t={...pick}
 if(t.albumId){
  const [a,k]=[await fetchJson('https://api.deezer.com/album/'+t.albumId),await fetchJson('https://api.deezer.com/track/'+t.id)]
  t.year=(k?.release_date||a?.release_date||'').slice(0,4);t.genre=a?.genres?.data?.[0]?.name||'';t.track=k?.track_position;t.tracks=a?.nb_tracks;t.albumArtist=a?.artist?.name||'';if(k?.contributors?.length>1)t.artist=k.contributors.map(x=>x.name).join(', ')
 }
 const twin=same.find(o=>o.genre&&album(o)===album(t))||same.find(o=>o.genre);if(!t.genre||t.genre==='Musik')t.genre=twin?.genre||t.genre
 // Bestes Cover: Apple Music in 1500 Pixel, wenn es dasselbe Album ist, sonst Deezer
 const art=same.find(o=>o.from==='Apple Music'&&o.cover&&album(o)===album(t));t.cover=art?.cover||t.cover||same.find(o=>o.cover)?.cover||''
 const q=w=>w.replace(/["\\]/g,' '),m=await fetchJson('https://musicbrainz.org/ws/2/recording?fmt=json&limit=10&query='+encodeURIComponent('recording:"'+q(t.title)+'" AND artist:"'+q(t.artist.split(',')[0])+'"'))
 const years=[...same.map(o=>o.year||''),...(m?.recordings||[]).filter(o=>o.score>=90&&plainWords(o.title).join()===plainWords(t.title).join()).map(o=>(o['first-release-date']||'').slice(0,4))].filter(y=>/^(19|20)\d\d$/.test(y)).sort()
 if(years[0]&&(!t.year||years[0]<t.year))t.year=years[0]
 return t
}
const isTopic=x=>/\s-\s(topic|thema|konu|sujet|tema|argomento|temat|onderwerp|тема)$/i.test(x?.channel||x?.uploader||'')||!!(x?.track&&x?.album)
// Offiziell ist auch: Kanal heißt wie der Interpret und der Titel ist sauber („Interpret - Lied“,
// höchstens mit „Official Audio“). Titel mit Video, Klip, new, Jahreszahl usw. bleiben, wie sie sind.
function isOfficial(x){
 if(isTopic(x))return true
 const t=String(x?.title||'').replace(/[\[(]\s*official audio\s*[\])]/i,'').trim(),p=t.split(/\s+[-–—]\s+/),who=plainWords(channelName(x?.channel||x?.uploader)).join('')
 if(p.length!==2||!who||/[\[\]|#!]|\b(19|20)\d\d\b/.test(t)||plainWords(tagClean(t)).join()!==plainWords(t).join()||/\b(new|neu|yeni|klip|clip|video|canlı|live|mix|album|full)\b/i.test(t))return false
 return p.some(a=>plainWords(a.replace(/\b(feat|ft)\b.*$/i,'')).join('')===who)
}
function tagQueue(v){
 const x=v.info;if(v.album&&!x.album)x.album=v.album
 if(!isOfficial(x)){tagWrite(v,{title:x.title||v.title,cover:x.thumbnail||''},true);return}
 tagChain=tagChain.then(async()=>{
  let c=null
  try{let list=await tagSearch(x,false);if(!list[0]?.sure)list=await tagSearch(x,true);c=list.find(o=>o.sure);if(c)c=await tagFinish(c,list,x.album)}catch(e){}
  if(!videos.includes(v))return
  if(c){log('Tags gefunden bei '+c.from+': '+tagText(c),null,'ok');tagWrite(v,c);return}
  // Offizielle Angaben von YouTube Music stimmen, es fehlen nur Titelnummer und Richtung
  log('„'+v.title+'“ steht in keiner Musikdatenbank. Die offiziellen Angaben von YouTube kommen in die Datei.')
  tagWrite(v,{title:x.track||x.title,artist:(x.artists||[]).join(', ')||x.artist||channelName(x.channel||x.uploader),album:x.album||'',year:x.release_year?String(x.release_year):'',genre:'',cover:x.thumbnail||''})
 })
}
function tagText(t){return t.artist+' – '+t.title+(t.album?' ('+t.album+(t.year?', '+t.year:'')+')':'')+(t.genre?', '+t.genre:'')}
function tagWrite(v,t,keep){
 // Im Album gilt die Reihenfolge von YouTube, nicht die einer anderen Ausgabe aus der Datenbank
 if(v.album&&v.nr)t={...t,album:v.album,track:v.nr,tracks:v.von,albumArtist:v.von_wem||t.albumArtist}
 v.tag=t;v.status='Tags werden geschrieben …';merge();send('tag',{id:v.uuid,path:v.path,cover:t.cover||'',name:keep?'':nummer(v)+safe([t.artist,t.title].filter(Boolean).join(' - ')),title:t.title||'',artist:t.artist||'',album:t.album||'',album_artist:t.albumArtist||t.artist||'',date:t.year||'',genre:t.genre||'',track:t.track?t.track+(t.tracks?'/'+t.tracks:''):''})}
function tagDone([id,path,bytes,err]){
 if(id==='editor')return editorSaved(path,err)
 if(id==='batch')return batchDone(path,err)
 const v=videos.find(v=>v.uuid===id);if(!v)return
 if(err)log('Tags konnten nicht geschrieben werden: '+err,null,'bad');else v.tag?.artist&&log('Tags geschrieben: '+path.split('/').pop(),null,'ok')
 v.tagged=true;if(v.state==='done'){const e=past.find(e=>e.path===v.path);if(e){pastMove(e,v.path,path)}v.path=path;v.title=path.split('/').pop().replace(/\.\w+$/,'');v.status='Fertiggestellt';videoSave();merge();return}
 v.state='run';ytDone([id,path,bytes,''])
}
function tagPick(v){const e=past.find(e=>e.path===v.path)||past.find(e=>e.saveTo===v.path.slice(0,v.path.lastIndexOf('/')));sharedPick=e||null;sharedMany=e?[e]:[];show(5);editTags(v.path)}

// ---- Ordner nach Art: Musik, Videos, Archive
const KINDS=[['dirMusic','Musik',/\.(mp3|m4a|flac|ogg|opus|wav|aac|wma|aiff)$/i],['dirVideo','Videos',/\.(mkv|mp4|avi|mov|webm|m4v|wmv|ts|mpg|mpeg|srt|sub|idx|nfo|sfv)$/i],['dirArchive','Archive (RAR, ZIP, 7z)',/\.(rar|r\d\d|zip|7z|tar|gz|001|\d{3}|sfv|nfo)$/i]]
const sorted=new Map()
// Ein Paket kommt als Ganzes in einen Ordner, gemischte Pakete bleiben im normalen Download-Ordner
function kindDir(p){const names=(p.kids||[]).map(k=>k.name);for(const [key,,test] of KINDS)if(settings[key]&&names.length&&names.every(n=>test.test(n)))return settings[key];return ''}
async function sortPackages(list,prefix=folder){
 for(const p of list){
  if(typeof p.uuid!=='number'||!p.saveTo||!p.kids?.length)continue
  const dir=kindDir(p),key=p.uuid+'|'+dir+'|'+p.name;if(sorted.get(p.uuid)===key)continue
  const own=[prefix,settings.dirMusic,settings.dirVideo,settings.dirArchive].some(d=>d&&p.saveTo===d+'/'+p.saveTo.split('/').pop());if(!own)continue
  const to=(dir||prefix)+'/'+safe(p.name);sorted.set(p.uuid,key);if(!dir&&p.saveTo.startsWith(prefix+'/')||to===p.saveTo)continue
  await act('Ordner zuweisen',jd('/linkgrabberv2/setDownloadDirectory',to,[p.uuid]));log('„'+p.name+'“ kommt nach '+to)
 }
}

// ---- Kleiner Browser
let web={active:'',tabs:[]},webSent='',webTip='',blockerText='Werbeblocker lädt …'
function searchUrl(q){return 'https://duckduckgo.com/?q='+encodeURIComponent(q)}
function webAddress(t){t=t.trim();if(!t)return '';if(/^https?:\/\//i.test(t))return t;return /^[\w-]+(\.[\w-]+)+([:\/?#]|$)/.test(t)?'https://'+t:searchUrl(t)}
function webOpen(url){show(4);send('web',{cmd:web.tabs.length>=5?'go':'new',url})}
function browserPage(p){
 const tabs=el('div',null,'tabs'),bar=el('div',null,'row'),hole=el('div',null,'box');tabs.id='tabs';hole.id='hole'
 const b=(t,tip,f,id)=>{const x=el('button',t);x.title=tip;x.onclick=f;if(id)x.id=id;return x},go=cmd=>()=>send('web',{cmd})
 const a=el('input');a.id='address';a.placeholder='Adresse oder Suche';a.spellcheck=false
 a.onkeydown=e=>{if(e.key==='Enter'){const u=webAddress(a.value);if(u){send('web',{cmd:'go',url:u});a.blur();send('web',{cmd:'focus'})}}};a.onfocus=()=>a.select()
 bar.append(b('◀','Zurück',go('back'),'wback'),b('▶','Vorwärts',go('forward'),'wnext'),b('↻','Neu laden',()=>send('web',{cmd:current()?.loading?'stop':'reload'}),'wload'),b('⌂','Startseite. Rechtsklick: diese Seite als Startseite',()=>send('web',{cmd:'go',url:settings.home}),'whome'),a,b('↓ Links holen','Alle Download-Links dieser Seite in den Linksammler',()=>{const u=current()?.url;if(u){collect(u);webNote('Die Seite wird nach Links durchsucht.')}}))
 const tip=el('div',null,'webtip');tip.id='webtip';p.append(tabs,bar,tip,hole);p.classList.add('web')
 bar.querySelector('#whome').oncontextmenu=e=>{e.preventDefault();const u=current()?.url;if(u){settings.home=u;saveSettings();webNote('Startseite gesetzt: '+u)}}
 if(!web.tabs.length)send('web',{cmd:'new',url:settings.home});webPaint()
}
function current(){return web.tabs.find(t=>t.id===web.active)}
function webState(w){web=w;webPaint()}
function webPaint(){
 if(page!==4||!$('tabs'))return
 $('tabs').replaceChildren(...web.tabs.map(t=>{const d=el('div',null,'wtab'+(t.id===web.active?' on':''));d.append(el('span',t.title||t.url.replace(/^https?:\/\//,'')||'Neuer Tab'));d.title=t.title||t.url;const x=el('button','×');x.title='Tab schließen';x.onmousedown=e=>e.stopPropagation();x.onclick=()=>send('web',{cmd:'close',tab:t.id});d.append(x);d.onmousedown=()=>send('web',{cmd:'select',tab:t.id});return d}))
 if(web.tabs.length<5){const n=el('button','+');n.title='Neuer Tab';n.onclick=()=>send('web',{cmd:'new',url:settings.home});$('tabs').append(n)}
 const t=current();$('wback').disabled=!t?.back;$('wnext').disabled=!t?.forward;$('wload').textContent=t?.loading?'✕':'↻'
 if(document.activeElement!==$('address'))$('address').value=t?.url||''
 if(!t)$('hole').textContent='Kein Tab offen.'
 else if(window.externBrowser){const b=el('button','Browser nach vorn holen');b.onclick=()=>send('web',{cmd:'focus'});$('hole').replaceChildren(el('p','Die Seiten laufen in einem eigenen Fenster mit Werbeblocker. Downloads und Click’n’Load landen hier im Linksammler.'),b)}
 syncWeb()
}
function syncWeb(){
 const h=$('hole'),on=page===4&&h&&web.tabs.length&&$('ctx').hidden&&!$('dlg').open&&!$('ask').open,q=on?h.getBoundingClientRect():{x:0,y:0,width:0,height:0}
 const m={cmd:'place',show:on?'1':'0',x:String(q.x+1),y:String(q.y+1),w:String(Math.max(0,q.width-2)),h:String(Math.max(0,q.height-2))},k=JSON.stringify(m)
 if(k!==webSent){webSent=k;send('web',m)}
}
addEventListener('resize',()=>{syncWeb();downloads.paint()});$('dlg').addEventListener('close',syncWeb)
function webNote(text,label,fn){
 log(text);if(page!==4||!$('webtip'))return
 const t=$('webtip');t.replaceChildren(el('span',text));if(label){const b=el('button',label);b.onclick=()=>{fn();clear()};t.append(b)}
 const clear=()=>{t.replaceChildren();syncWeb()};clearTimeout(webTip);webTip=setTimeout(clear,7000);syncWeb()
}
function webPopup(url){let h=url;try{h=new URL(url).hostname}catch{}stats.popups++;webNote('Popup von '+h+' verscheucht.','Trotzdem öffnen',()=>send('web',{cmd:'new',url}))}
function webFile(url){collect(url);webNote('Download erkannt. Der Link kommt in den Linksammler.')}
function blockerState(b){blockerText=b.text;log(b.text,null,b.lists?'ok':'bad')}

// ---- Shared Files: was geladen wurde und wohin es ging
let past=[],pastTimer=0,gone=new Set(),unpack=''
const pastKey=p=>p.saveTo+'|'+p.name
function pastSave(){clearTimeout(pastTimer);pastTimer=setTimeout(()=>send('store',{name:'verlauf',text:JSON.stringify(past.slice(-3000))}),800)}
function remember(){
 for(const p of downloads.packages){
  const kids=p.kids||[];if(!kids.length||!kids.every(k=>k.finished||!k.enabled)||!kids.some(k=>k.finished))continue
  const key=pastKey(p),files=kids.filter(k=>k.finished);let e=past.find(x=>x.key===key)
  // Nochmal geladen: zählt als neues Paket
  if(e&&before&&most({kids:files},'finishedDate')>e.at+1500&&Date.now()-most({kids:files},'finishedDate')<120000&&!versteckt.size){past.splice(past.indexOf(e),1);e=null}
  if(!e){
   const t0=least({kids:files},'addedDate'),t1=most({kids:files},'finishedDate')||Date.now()
   e={key,name:p.name,size:files.reduce((n,k)=>n+(k.bytesTotal||0),0),files:files.map(k=>k.name),urls:files.map(k=>k.url).filter(Boolean),host:(p.hosts||[]).join(', '),at:t1,saveTo:p.saveTo,path:files.length===1?files[0].path||p.saveTo+'/'+files[0].name:''}
   past.push(e);stats.packs++;pastSave()
   if(before&&Date.now()-t1<120000){log('Paket „'+p.name+'“ ist komplett: '+many(files.length,'Datei','Dateien')+', '+size(e.size)+(t0<1e14&&t1>t0?', nach '+duration((t1-t0)/1000):'')+'.',null,'ok');if(files.some(k=>ARCHIVE.test(k.name)))wartend.set(key,Date.now());else fertig(e)}
  }
  // Archiv geht nicht von selbst auf: dann ist es mit dem Laden fertig
  if(wartend.has(key)&&!e.asked){if(packtAus||files.some(k=>k.extractionStatus==='RUNNING'))wartend.set(key,Date.now());else if(Date.now()-wartend.get(key)>25000){wartend.delete(key);fertig(e)}}
  if(!e.to&&!e.asked&&!e.warten&&files.some(k=>k.extractionStatus==='SUCCESSFUL')&&!files.some(k=>k.extractionStatus&&k.extractionStatus!=='SUCCESSFUL'&&!/^(NA|ERROR.*)$/.test(k.extractionStatus))){
   e.asked=true;const since=e.nochmal||least({kids:files},'finishedDate');auspackOrt(p.uuid).then(async o=>o||await whereTo()).then(own=>send('unpacked',{id:key,path:own||p.saveTo,since:String(since),files:e.files.join('\n')}))
  }
 }
}
async function whereTo(){try{return await jd('/config/get',UNPACK,UNPACKCFG,'CustomExtractionPathEnabled')?await jd('/config/get',UNPACK,UNPACKCFG,'CustomExtractionPath'):''}catch{return ''}}
function unpackedTo([key,to,inner]){const e=past.find(x=>x.key===key);if(!e)return;e.to=to;e.inner=inner.slice(0,60);stats.unpacked++;pastSave();log('„'+e.name+'“ entpackt nach '+to,null,'ok');e.archiv=e.saveTo;if(settings.archivTage>0)e.weg=Date.now()+settings.archivTage*864e5;if(wartend.delete(key))fertig(e);if(page===5)sharedFill()}
let sharedKind='alle',sharedText='',sharedPick=null,sharedMany=[],sharedFrom=null,sharedList=[]
function sharedPage(p){
 editing=null;sharedMany=sharedMany.filter(e=>past.includes(e.eltern||e))
 const bar=el('div',null,'row'),sel=el('select'),find=el('input'),b=(t,f)=>{const x=el('button',t);x.onclick=f;return x}
 for(const [v,t] of [['alle','Alles'],['to','Entpackte Ordner'],['file','Nur Dateien'],['music','Musik']]){const o=el('option',t);o.value=v;sel.append(o)};sel.value=sharedKind;sel.onchange=()=>{sharedKind=sel.value;sharedFill()}
 find.placeholder='Suchen';find.value=sharedText;find.oninput=()=>{sharedText=find.value.toLowerCase();sharedFill()}
 bar.append(sel,find,b('Zielordner öffnen',()=>sharedPick&&sharedOpen(sharedPick)),b('Download-Ordner',()=>send('folder',{path:folder})),b('Aus dem Verlauf nehmen',sharedForget))
 const box=el('div',null,'box list'),t=el('table');t.innerHTML='<thead><tr><th style="width:38%">Name</th><th style="width:10%">Größe</th><th style="width:13%">Datum</th><th>Liegt in</th></tr></thead><tbody id="shared"></tbody>';box.append(t)
 const low=el('div',null,'box');low.id='inside';p.classList.add('shared');p.append(bar,box,low);sharedFill()
 fragen.push(null);send('check',{paths:past.map(e=>e.to||e.saveTo).join('\n')})
}
function checked(ok){const f=fragen.shift();if(f)return f(ok);const s=new Set(ok);gone=new Set(past.map(e=>e.to||e.saveTo).filter(x=>!s.has(x)));if(page===5)sharedFill()}
function sharedOpen(e){oeffne('folder',e.to||e.saveTo)}
// Alben und Ordner aufklappen: jedes Lied wird eine eigene Zeile
const sharedAuf=new Set(),sharedLieder=new Map()
function sharedKids(e){
 if(e.eltern)return [];const at=e.to||e.saveTo,l=(e.to?e.inner||[]:e.files).filter(n=>isMusic(n)||FILM.test(n));if(l.length<2)return []
 return [...l].sort((a,b)=>a.localeCompare(b,'de',{numeric:true})).map(n=>{const p=at+'/'+n;let k=sharedLieder.get(p);if(!k||k.eltern!==e){k={eltern:e,key:p,path:p,name:n,files:[n],saveTo:at,at:e.at,host:e.host};sharedLieder.set(p,k)}return k})
}
function sharedKlapp(e,auf=!sharedAuf.has(e.key)){auf?sharedAuf.add(e.key):sharedAuf.delete(e.key);if(!auf&&sharedPick?.eltern===e){sharedPick=sharedFrom=e;sharedMany=[e];editing=null}const b=document.querySelector('#page .list'),y=b?.scrollTop;sharedFill();if(b)b.scrollTop=y}
function sharedSchritt(d){const i=sharedList.indexOf(sharedPick),e=sharedList[Math.max(0,Math.min(sharedList.length-1,i<0?0:i+d))];if(!e||e===sharedPick)return;sharedMany=[e];sharedPick=sharedFrom=e;sharedMark();$('shared').rows[sharedList.indexOf(e)]?.scrollIntoView({block:'nearest'});sharedInside()}
function sharedFill(){
 const t=$('shared');if(!t)return;t.replaceChildren()
 const list=past.filter(e=>(sharedKind==='alle'||(sharedKind==='music'?e.files.some(isMusic):(sharedKind==='to')===!!e.to))&&(!sharedText||(e.name+' '+e.files.join(' ')).toLowerCase().includes(sharedText))).sort((a,b)=>b.at-a.at).slice(0,800)
 const trifft=e=>sharedText&&!e.name.toLowerCase().includes(sharedText)
 sharedList=list.flatMap(e=>{const k=sharedKids(e);return sharedAuf.has(e.key)?[e,...k]:trifft(e)?[e,...k.filter(x=>x.name.toLowerCase().includes(sharedText))]:[e]})
 for(const e of sharedList){
  const row=t.insertRow(),c=row.insertCell(),at=e.to||e.saveTo
  if(e.eltern){sharedZeile(e,row,c);continue}
  const tw=el('span',sharedKids(e).length?(sharedAuf.has(e.key)?'⊟':'⊞'):'','twist');if(tw.textContent){tw.title='Lieder einzeln zeigen';tw.onmousedown=v=>{v.stopPropagation();sharedKlapp(e)}}c.append(tw);c.insertAdjacentHTML('beforeend',icon(e.to?'box':e.files.length>1&&e.files.some(isMusic)?'folder':isMusic(e.files[0])?'music':FILM.test(e.files[0]||'')?'video':ARCHIVE.test(e.files[0]||'')?'box':'add'));c.append(e.name);c.title=e.name
  row.insertCell().textContent=size(e.size);row.insertCell().textContent=new Date(e.at).toLocaleString('de-CH',{dateStyle:'short',timeStyle:'short'});const d=row.insertCell();d.textContent=(gone.has(at)?'(verschoben) ':'')+at.replace(/^\/Users\/[^/]+/,'~');d.title=at
  if(gone.has(at))row.classList.add('off');if(e===sharedPick||sharedMany.includes(e))row.classList.add('sel')
  row.onmousedown=v=>sharedClick(e,v);row.ondblclick=()=>sharedOpen(e)
  row.oncontextmenu=v=>{v.preventDefault();if(sharedMany.length>1)return openMenu(v,sharedMany.length+' Einträge',[{icon:'comment',label:'Tags zusammen bearbeiten …',bold:true,off:!sharedMusic().length,fn:()=>batchOpen(sharedMusic())},null,{icon:'cancel',label:'Aus dem Verlauf nehmen',fn:sharedForget}]);openMenu(v,'Shared Files',[{icon:'open',label:'Zielordner öffnen',bold:true,fn:()=>sharedOpen(e)},{icon:'links',label:'Ordner der Archive öffnen',fn:()=>send('folder',{path:e.saveTo})},{icon:'comment',label:'Tags bearbeiten …',fn:()=>{if(!(e.files.length===1&&isMusic(e.files[0])&&!e.to))return eselSagt(e.to||e.files.length!==1?'Hier liegen mehrere Dateien.':'„'+e.files[0]+'“ ist keine Musik.',e.to||e.files.length!==1?'Klick den Eintrag an. Unten steht der Inhalt, und neben jedem Lied geht es zu den Tags.':'Tags gibt es nur bei Liedern, zum Beispiel MP3. Beim YouTube-Video in den Transfers: Rechtsklick → „Auch als Musik laden“.');sharedPick=e;sharedMany=[e];sharedMark();sharedInside()}},{icon:'preview',label:'Datei öffnen',off:!e.path,fn:()=>send('launch',{path:e.path})},null,{icon:'cancel',label:'Aus dem Verlauf nehmen',fn:()=>{past=past.filter(x=>x!==e);pastSave();sharedFill()}}])}
 }
 if(!list.length)t.insertRow().insertCell().textContent='Noch nichts geladen.';if(!editing)sharedInside()
}
function sharedZeile(e,row,c){
 c.append(el('span',null,'indent'));c.insertAdjacentHTML('beforeend',icon(isMusic(e.name)?'music':'video'));c.append(e.name);c.title=e.name;for(let i=0;i<3;i++)row.insertCell()
 if(gone.has(e.saveTo))row.classList.add('off');if(e===sharedPick||sharedMany.includes(e))row.classList.add('sel')
 row.onmousedown=v=>sharedClick(e,v);row.ondblclick=()=>oeffne('launch',e.path)
 row.oncontextmenu=v=>{v.preventDefault();const m=sharedMusic();openMenu(v,sharedMany.length>1?sharedMany.length+' Einträge':'Shared Files',[{icon:'preview',label:'Abspielen',bold:true,off:sharedMany.length>1,fn:()=>oeffne('launch',e.path)},{icon:'open',label:'Im Ordner zeigen',off:sharedMany.length>1,fn:()=>oeffne('reveal',e.path)},...(m.length>1?[{icon:'comment',label:'Tags zusammen bearbeiten …',fn:()=>batchOpen(m)}]:[])])}
}
const isMusic=n=>/\.(mp3|m4a|opus|flac|ogg)$/i.test(n||'')
let editing=null
function pastMove(e,from,to){const a=from.split('/').pop(),b=to.split('/').pop();e.files=e.files.map(f=>f===a?b:f);if(e.path===from){e.path=to;if(e.name===a.replace(/\.\w+$/,''))e.name=b.replace(/\.\w+$/,'')}pastSave()}
function sharedForget(){if((sharedMany.length?sharedMany:[sharedPick]).every(e=>!e||e.eltern))return log('Zum Entfernen das ganze Album auswählen, nicht ein einzelnes Lied.');const alt=past;merke('Aus dem Verlauf nehmen',()=>{const da=new Set(past.map(e=>e.key));past=[...alt.filter(e=>!da.has(e.key)),...past].sort((a,b)=>a.at-b.at);pastSave();if(page===5)sharedFill()});const out=new Set(sharedMany.length?sharedMany:[sharedPick]);past=past.filter(x=>!out.has(x));sharedPick=null;sharedMany=[];editing=null;pastSave();sharedFill()}
function sharedMark(){const t=$('shared');sharedList.forEach((x,n)=>t.rows[n]?.classList.toggle('sel',sharedMany.includes(x)))}
function sharedClick(e,v){
 if(v.button===2||v.ctrlKey){if(sharedMany.includes(e))return;sharedMany=[e];sharedPick=sharedFrom=e}
 else if(v.shiftKey&&sharedList.includes(sharedFrom)){const a=sharedList.indexOf(sharedFrom),b=sharedList.indexOf(e);sharedMany=sharedList.slice(Math.min(a,b),Math.max(a,b)+1);sharedPick=e}
 else if(v.metaKey){if(!sharedMany.length&&sharedPick)sharedMany=[sharedPick];sharedMany=sharedMany.includes(e)?sharedMany.filter(x=>x!==e):[...sharedMany,e];sharedPick=sharedMany.at(-1)||null;sharedFrom=e}
 else{sharedMany=[e];sharedPick=sharedFrom=e}
 sharedMark();sharedInside()
}
function sharedAll(){sharedMany=[...sharedList];sharedPick=sharedMany[0]||null;sharedMark();sharedInside()}
function sharedMusic(){return [...new Set(sharedMany.flatMap(e=>e.to?[]:e.files.filter(isMusic).map(f=>e.files.length===1&&e.path?e.path:e.saveTo+'/'+f)))]}

// ---- Mehrere Lieder zusammen: leere Felder bleiben bei jedem Lied, wie sie sind
function readTags(json){let d={};try{d=JSON.parse(json)}catch{};const t={};for(const src of [d.format?.tags,d.streams?.find(s=>s.codec_type==='audio')?.tags])for(const k in src||{})t[k.toLowerCase()]??=String(src[k]).normalize('NFC');return [t,+d.format?.duration||0]}
function batchOpen(paths){
 if(!paths.length)return;if(paths.length===1)return editTags(paths[0])
 blickMerker.clear();$('inside').classList.remove('mitblick');paths=[...paths].sort((a,b)=>a.localeCompare(b,'de',{numeric:true}));editing={batch:paths,tags:{},found:{},cover:'',open:paths.length}
 $('inside').replaceChildren(el('p',paths.length+' Lieder werden gelesen …'));for(const path of paths)send('tagread',{path,plain:'1'})
}
function batchShow(){
 const e=editing,l=$('inside');if(!l)return;const g=el('div',null,'tagger'),pic=el('div',null,'cover'),form=el('div',null,'tagform');e.f={};e.first={}
 pic.append(el('span','Cover für alle wählen'));pic.onclick=()=>send('cover')
 for(const [k,n] of FIELDS){
  const all=new Set(e.batch.map(p=>e.tags[p]?.[k]||'')),i=el('input');e.first[k]=i.value=all.size===1?[...all][0]:'';if(all.size>1)i.placeholder='verschieden, bleibt so'
  if(k==='title'||k==='track'){i.disabled=true;i.placeholder='bleibt bei jedem Lied'};e.f[k]=i;const w=el('label');w.append(el('span',n),i);form.append(w)
 }
 const tickbox=(t,k)=>{const c=el('input');c.type='checkbox';e[k]=c;const w=el('label',null,'wide');w.append(c,' '+t);return w}
 const row=el('div',null,'row'),b=(t,f)=>{const x=el('button',t);x.onclick=f;row.append(x);return x}
 b('Alle speichern',batchSave);b('Jedes Lied im Internet suchen',batchSearch);const box=el('div',null,'batchlist');box.id='batchlist'
 const right=el('div');right.append(el('b',e.batch.length+' Lieder zusammen bearbeiten'),form,tickbox('Nummern von 1 an durchzählen (nach Dateiname)','count'),tickbox('Dateien in „Interpret - Titel“ umbenennen','ren'),row,box);g.append(pic,right);l.replaceChildren(g);batchList()
}
function batchList(){const e=editing,b=$('batchlist');if(!b||!e?.batch)return;b.replaceChildren(...e.batch.map((p,n)=>{const t={...e.tags[p],...e.found[p]},x=el('div',(e.found[p]?'✓ ':'')+(n+1)+'.  '+(t.title?(t.artist?t.artist+' – ':'')+t.title:p.split('/').pop())+(t.album?'  ·  '+t.album:'')+(t.date?'  ·  '+t.date:''));x.title=p;return x}))}
const tagFields=c=>({title:c.title,artist:c.artist,album:c.album,album_artist:c.albumArtist||c.artist,date:c.year||'',genre:c.genre||'',track:c.track?c.track+(c.tracks?'/'+c.tracks:''):''})
async function batchSearch(){
 const e=editing;let hit=0;log('Der Esel sucht '+e.batch.length+' Lieder …')
 for(const p of e.batch){
  const t=e.tags[p]||{},title=[t.artist,t.title].filter(Boolean).join(' - ')||p.split('/').pop().replace(/\.\w+$/,'').replace(/^\d+\s*[-.]\s*/,'')
  try{const info={title,channel:t.artist||'',duration:t.length||0};let list=await tagSearch(info,false);if(!list[0]?.sure)list=await tagSearch(info,true);let c=list.find(o=>o.sure);if(editing!==e)return;if(c){c=await tagFinish(c,list,t.album);e.found[p]={...tagFields(c),cover:c.cover};hit++}}catch{}
  if(editing!==e)return;batchList()
 }
 log(hit+' von '+e.batch.length+' Liedern sicher gefunden. Noch auf „Alle speichern“ klicken, der Rest bleibt unverändert.',null,hit?'ok':'bad')
}
let batchRun=null
function batchSave(){
 const e=editing;if(batchRun)return
 const jobs=e.batch.map((p,n)=>{
  const v={};for(const [k] of FIELDS){const typed=e.f[k].value.trim();v[k]=typed!==e.first[k]?typed:e.found[p]?.[k]||e.tags[p]?.[k]||''}
  if(e.count.checked)v.track=(n+1)+'/'+e.batch.length
  const cover=e.cover||e.found[p]?.cover||'';return {id:'batch',path:p,cover,keep:cover?'0':'1',name:e.ren.checked&&v.title?safe([v.artist,v.title].filter(Boolean).join(' - ')):'',...v}
 })
 batchRun={jobs,all:jobs.length,good:0,now:null,out:[]};batchNext()
}
function batchNext(){
 const b=batchRun,j=b.jobs.shift()
 if(!j){batchRun=null;log(b.good+' von '+b.all+' Liedern gespeichert.',null,b.good===b.all?'ok':'bad');if(page===5&&editing?.batch){editing=null;sharedFill();batchOpen(b.out)}return}
 b.now=j;send('tag',j)
}
function batchDone(path,err){const b=batchRun;if(!b)return;if(err)log(b.now.path.split('/').pop()+': '+err,null,'bad');else b.good++;b.out.push(path);moved(b.now.path,path);batchNext()}
function moved(old,path){if(old===path)return;const k=sharedLieder.get(old);if(k){const n=path.split('/').pop();sharedLieder.delete(old);Object.assign(k,{key:path,path,name:n,files:[n]});sharedLieder.set(path,k)}for(const e of past)if(e.path===old||e.saveTo===old.slice(0,old.lastIndexOf('/')))pastMove(e,old,path);for(const v of videos)if(v.path===old){v.path=path;v.title=path.split('/').pop().replace(/\.\w+$/,'')}videoSave()}
function sharedInside(){
 const e=sharedPick,l=$('inside');if(!l)return;editing=null;l.classList.remove('mitblick')
 if(sharedMany.length>1){const m=sharedMusic();if(m.length)return batchOpen(m);l.textContent=sharedMany.length+' Einträge gewählt. Darunter ist keine Musik.';return}
 if(!e){l.textContent='Eintrag anklicken zeigt den Inhalt, Doppelklick öffnet den Zielordner. Bei Musik lassen sich hier die Tags bearbeiten, mit ⌘-Klick oder ⇧-Klick auch bei mehreren Liedern zusammen.';return}
 if(!e.to&&e.files.length===1&&isMusic(e.files[0]))return editTags(e.path||e.saveTo+'/'+e.files[0]);if(e.eltern)blickPfad=e.path
 send('files',{path:e.to||e.saveTo})
}
function fileList(names){
 const l=$('inside'),e=sharedPick;if(!l||!e||editing)return;const at=e.to||e.saveTo;if(!e.to)names=names.filter(n=>e.files.includes(n)).concat(names.filter(n=>!e.files.includes(n)))
 const top=el('div',null,'file'),liste=el('div',null,'blickliste'),seite=el('div',null,'blick'),schau=names.filter(n=>isMusic(n)||FILM.test(n));seite.id='blick';top.append(el('b',(e.to?'Entpackt in ':'Liegt in ')+at));liste.append(top);l.replaceChildren(liste);if(schau.length){l.append(seite);l.classList.add('mitblick')}else l.classList.remove('mitblick');const songs=names.filter(isMusic);if(songs.length>1){const b=el('button','Tags bearbeiten …');b.onclick=()=>{const on=[...liste.querySelectorAll('.file input:checked')].map(c=>at+'/'+c.value);batchOpen(on.length?on:songs.map(n=>at+'/'+n))};b.title='Angehakte Lieder, ohne Haken alle';const sp=el('span');top.append(sp,b)}if(!names.length)liste.append(el('p','Der Ordner ist leer oder wurde verschoben. Der Esel kennt nur den letzten Ort.'))
 for(const n of names){const x=el('div',null,'entry file');if(songs.length>1&&isMusic(n)){const c=el('input');c.type='checkbox';c.value=n;x.append(c)}x.append(el('span',n));x.ondblclick=()=>send('launch',{path:at+'/'+n});if(isMusic(n)){const b=el('button','Tags …');b.onclick=()=>editTags(at+'/'+n);x.append(b)}if(schau.includes(n)){x.dataset.pfad=at+'/'+n;x.onmousedown=v=>{if(!/^(BUTTON|INPUT)$/.test(v.target.tagName))blickAuf(x)}}liste.append(x)}
 const alt=[...liste.querySelectorAll('[data-pfad]')];if(alt.length)blickAuf(alt.find(x=>x.dataset.pfad===blickPfad)||alt[0])
}
// Ein Klick auf die Datei zeigt nur, was drinsteht. Geändert wird nichts
let blickPfad='';const blickMerker=new Map()
function blickAuf(x){
 if(!x)return;for(const y of x.parentNode.querySelectorAll('.entry.sel'))y.classList.remove('sel');x.classList.add('sel');x.scrollIntoView({block:'nearest'})
 blickPfad=x.dataset.pfad;const da=blickMerker.get(blickPfad);if(da)return blickZeigen(...da)
 setTimeout(()=>{if(blickPfad===x.dataset.pfad&&!blickMerker.has(blickPfad))send('tagread',{path:blickPfad})},90)
}
function blickZeigen(json,cover){
 const s=$('blick');if(!s)return;let d={};try{d=JSON.parse(json)}catch{}
 const [t,lang]=readTags(json),f=d.format||{},ton=d.streams?.find(x=>x.codec_type==='audio'),bild=d.streams?.find(x=>x.codec_type==='video'&&!x.disposition?.attached_pic),name=blickPfad.split('/').pop(),musik=isMusic(name)
 const c=el('div',null,'cover');if(cover){const i=el('img');i.src=cover;c.append(i)}else c.append(el('span',musik?'Kein Cover':'Kein Bild'))
 const min=lang>0?Math.floor(lang/3600)?new Date(lang*1000).toISOString().slice(11,19):Math.floor(lang/60)+':'+two(Math.floor(lang%60)):''
 const zeilen=musik?[['Titel',t.title],['Interpret',t.artist],['Album',t.album],['Nummer',t.track],['Jahr',(t.date||'').slice(0,4)],['Richtung',t.genre]]:[['Titel',t.title],['Bild',bild?bild.width+' × '+bild.height:''],['Ton',ton?(ton.codec_name||'').toUpperCase()+(ton.channels?', '+(ton.channels>2?ton.channels-1+'.1':ton.channels===2?'Stereo':'Mono'):''):'']]
 zeilen.push(['Länge',min],['Qualität',[name.split('.').pop().toUpperCase(),+f.bit_rate?Math.round(f.bit_rate/1000)+' kbit/s':'',size(+f.size)].filter(x=>x&&x!=='–').join(', ')])
 const tab=el('table');for(const [k,v] of zeilen){if(!v&&!musik)continue;const z=tab.insertRow();z.append(el('th',k));const w=el('td',v||'fehlt',v?'':'fehlt');w.title=v||'';z.append(w)}
 const re=el('div');re.append(tab);const b=el('button','Abspielen');b.onclick=()=>send('launch',{path:blickPfad});re.append(b);s.replaceChildren(c,re)
}
function editTags(path){blickMerker.clear();$('inside').classList.remove('mitblick');editing={path};$('inside').replaceChildren(el('p','Tags werden gelesen …'));send('tagread',{path})}
function tagRead([path,json,cover]){
 if(!editing){if(blickMerker.size>80)blickMerker.clear();blickMerker.set(path,[json,cover]);if(path===blickPfad)blickZeigen(json,cover);return}
 const [t,length]=readTags(json)
 if(editing?.batch){if(path in editing.tags||!editing.batch.includes(path))return;editing.tags[path]={...t,length};if(--editing.open===0)batchShow();return}
 if(!editing||editing.path!==path||!$('inside'))return
 editing={path,cover:'',length,had:!!cover};editorShow({title:t.title,artist:t.artist,album:t.album,album_artist:t.album_artist,date:t.date,genre:t.genre,track:t.track},cover)
}
const FIELDS=[['title','Titel'],['artist','Interpret'],['album','Album'],['album_artist','Album-Interpret'],['track','Nummer im Album'],['date','Jahr'],['genre','Richtung']]
function editorShow(t,cover){
 const l=$('inside'),g=el('div',null,'tagger'),pic=el('div',null,'cover'),form=el('div',null,'tagform'),file=editing.path.split('/').pop();editing.f={}
 const img=el('img');img.hidden=!cover;if(cover)img.src=cover;pic.append(img);if(!cover)pic.append(el('span','Kein Cover'));pic.title='Klicken: anderes Cover wählen';pic.onclick=()=>send('cover')
 for(const [k,n] of FIELDS){const i=el('input');i.value=t[k]||'';i.onkeydown=e=>{if(e.key==='Enter')editorSave()};editing.f[k]=i;const w=el('label');w.append(el('span',n),i);form.append(w)}
 const ren=el('input');ren.type='checkbox';editing.ren=ren;const rl=el('label',null,'wide');rl.append(ren,' Datei in „Interpret - Titel“ umbenennen')
 const row=el('div',null,'row'),b=(t,f)=>{const x=el('button',t);x.onclick=f;row.append(x)}
 b('Speichern',editorSave);b('Im Internet suchen …',editorSearch);b('Abspielen',()=>send('launch',{path:editing.path}));if(sharedPick&&(sharedPick.to||sharedPick.files.length>1))b('Zurück zur Liste',()=>{editing=null;send('files',{path:sharedPick.to||sharedPick.saveTo})})
 const right=el('div');right.append(el('b',file),form,rl,row);g.append(pic,right);l.replaceChildren(g)
}
function coverPicked([path,data]){if(!editing)return;editing.cover='file:'+path;const p=document.querySelector('.cover');if(p){const i=el('img');i.src=data;p.replaceChildren(i)}}
function editorSave(){
 const e=editing;if(!e?.f)return;const v={};for(const [k] of FIELDS)v[k]=e.f[k].value.trim()
 send('tag',{id:'editor',path:e.path,cover:e.cover,keep:e.cover?'0':'1',name:e.ren.checked&&v.title?safe([v.artist,v.title].filter(Boolean).join(' - ')):'',...v})
}
function editorSaved(path,err){
 if(err)return log('Tags konnten nicht gespeichert werden: '+err,null,'bad');log('Tags gespeichert: '+path.split('/').pop(),null,'ok')
 const old=editing?.path;if(old)moved(old,path)
 if(page===5){if(old!==path)sharedFill();editTags(path)}
}
async function editorSearch(){
 const e=editing,now=()=>Object.fromEntries(FIELDS.map(([k])=>[k,e.f[k].value.trim()])),t=now(),a=await ask({title:'Tags suchen',text:'Interpret und Titel:',input:tagClean([t.artist,t.title||e.path.split('/').pop().replace(/\.\w+$/,'')].filter(Boolean).join(' - ')),ok:'Suchen'})
 const c=a&&await tagChoose(a.input,e.length);if(!c||editing!==e)return
 const set=tagFields(c);for(const k in set)if(set[k])e.f[k].value=set[k]
 if(c.cover){e.cover=c.cover;const p=document.querySelector('.cover');p?.replaceChildren(el('span','Neues Cover wird beim Speichern geladen'))}log('Gefunden: '+tagText(c)+'. Noch auf Speichern klicken.',null,'ok')
}
async function tagChoose(text,length){
 if(!text.trim())return;log('Suche nach passenden Liedern …')
 const list=await tagSearch({title:text.trim(),duration:length||0},true),top=offizielle(list,text);if(!top.length){eselSagt('Kein offizielles Lied gefunden.','Apple Music und Deezer kennen „'+text.trim()+'“ nicht. Schreib es als „Interpret - Titel“, dann findet der Esel mehr.');log('Kein offizielles Lied gefunden.',null,'bad');return}
 const c=await ask({title:'Welches Lied ist es?',choices:top.map((o,n)=>[n,o.artist+' – '+o.title+(o.album&&o.album!==o.title?'  ·  '+o.album:'')+(o.year?'  ·  '+o.year:'')+(o.duration?'  ·  '+duration(o.duration):'')]),pick:0,ok:'Übernehmen'});return c&&tagFinish(top[+c.choice],list,top[+c.choice].album)
}

// ---- Rückgängig. Entferntes ist fünf Minuten nur versteckt und wird erst dann wirklich gelöscht.
// So kommt es mit allem zurück, was schon geladen war.
const versteckt=new Set(),schritte=[],wegListe=[];let zuletztZurueck=0
function merke(text,fn,eintrag){schritte.push({text,fn,eintrag});if(schritte.length>30)schritte.shift()}
async function rueckgaengig(){
 const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))return document.execCommand('undo')
 if($('dlg').open||$('ask').open||Date.now()-zuletztZurueck<250)return;zuletztZurueck=Date.now()
 const s=schritte.pop();if(!s)return log('Es gibt nichts zum Zurückholen.')
 await s.fn();log('Rückgängig gemacht: '+s.text+'.',null,'ok');merge();poll()
}
function ohneWeg(r){
 if(!versteckt.size)return r
 const paar=(links,packs)=>{
  const da=links.filter(l=>!versteckt.has(l.uuid));if(da.length===links.length)return [links,packs]
  const alle=new Map(),rest=new Map();for(const l of links)alle.set(l.packageUUID,(alle.get(l.packageUUID)||0)+1);for(const l of da){if(!rest.has(l.packageUUID))rest.set(l.packageUUID,[]);rest.get(l.packageUUID).push(l)}
  return [da,packs.filter(p=>!alle.has(p.uuid)||rest.has(p.uuid)).map(p=>{const k=rest.get(p.uuid);if(!k||k.length===alle.get(p.uuid))return p;const sum=f=>k.reduce((n,l)=>n+(l[f]>0?l[f]:0),0);return {...p,childCount:k.length,bytesTotal:sum('bytesTotal'),bytesLoaded:sum('bytesLoaded'),finished:k.every(l=>l.finished)}})]
 }
 const [dl,dp]=paar(r.dl,r.dp),[gl,gp]=paar(r.gl,r.gp);return {dl,dp,gl,gp}
}
async function anhalten(ids){
 const hot=raw.dl.some(x=>x.running&&ids.includes(x.uuid));await jd('/downloadsV2/setEnabled',false,ids,[]);if(!hot)return
 const others=raw.dl.some(x=>x.enabled&&!x.finished&&!ids.includes(x.uuid));await jd('/downloadcontroller/stop')
 for(let i=0;i<40&&others;i++){await wait(250);if(['IDLE','STOPPED_STATE'].includes(await jd('/downloadcontroller/getCurrentState'))){await jd('/downloadcontroller/start');break}}
}
async function wegraeumen(art,items,own){
 const l=items.filter(x=>typeof x.uuid==='number'),ids=l.map(x=>x.uuid),an=art==='dl'?l.filter(x=>x.enabled&&!x.finished).map(x=>x.uuid):[]
 const film=own.map(v=>({at:videos.indexOf(v),v:{...v,state:v.state==='run'?'wait':v.state,speed:0}})).sort((a,b)=>a.at-b.at)
 const e={art,ids,zeit:Date.now(),merk:l.map(x=>({a:art,n:x.name,u:x.url||''}))}
 if(own.length)videoDrop([...own])
 if(ids.length){ids.forEach(x=>versteckt.add(x));wegListe.push(e);wegSpeichern()}
 merke(many(items.length,'Eintrag','Einträge')+' entfernen',async()=>{
  for(const f of film)if(!videos.some(v=>v.uuid===f.v.uuid)){
   if(f.v.stage==='grab')beforeGrab?.set(f.v.uuid,'ONLINE')
   videos.splice(Math.min(f.at,videos.length),0,f.v);if(f.v.looking)videoProbe(f.v)
  }
  videoSave();videoPump()
  if(!ids.length)return
  ids.forEach(x=>{versteckt.delete(x);if(art==='gl')beforeGrab?.set(x,'ONLINE')});const i=wegListe.indexOf(e);if(i>=0)wegListe.splice(i,1);wegSpeichern()
  if(an.length)await act('Zurückholen',jd('/downloadsV2/setEnabled',true,an,[]))
 },ids.length?e:null)
 raw=ohneWeg(raw);merge();if(an.length)await act('Entfernen',anhalten(an))
}
function wegSpeichern(){settings.weg=wegListe.flatMap(e=>e.merk).slice(-2000);saveSettings()}
async function endgueltig(art,vor=Infinity){
 for(const e of wegListe.filter(e=>(!art||e.art===art)&&e.zeit<vor)){
  wegListe.splice(wegListe.indexOf(e),1);const i=schritte.findIndex(s=>s.eintrag===e);if(i>=0)schritte.splice(i,1)
  await act('Entfernen',jd((e.art==='dl'?'/downloadsV2':'/linkgrabberv2')+'/removeLinks',e.ids,[]));wegSpeichern()
 }
}
function wegAlt(){if(ready&&wegListe.length)endgueltig('',Date.now()-300000)}
// Was beim letzten Beenden noch versteckt war, jetzt wirklich entfernen
let altGeprueft=false
function altesWeg(){
 if(altGeprueft)return;altGeprueft=true;if(!settings.weg?.length||wegListe.length)return
 const soll=new Map();for(const w of settings.weg){const k=w.a+'|'+w.n+'|'+w.u;soll.set(k,(soll.get(k)||0)+1)}
 const nimm=(a,l)=>l.filter(x=>{const k=a+'|'+x.name+'|'+(x.url||''),n=soll.get(k)||0;if(!n||a==='dl'&&x.enabled&&!x.finished)return false;soll.set(k,n-1);return true}).map(x=>x.uuid)
 const d=nimm('dl',raw.dl),g=nimm('gl',raw.gl);settings.weg=[];saveSettings()
 if(d.length)act('Aufräumen',jd('/downloadsV2/removeLinks',d,[]));if(g.length)act('Aufräumen',jd('/linkgrabberv2/removeLinks',g,[]))
}

// ---- Fertig-Meldung
// Solange der Motor noch auspackt, wartet die Meldung
let packtAus=false
async function auspackSehen(){if(!wartend.size||!ready)return;try{packtAus=((await jd('/extraction/getQueue'))||[]).length>0}catch{packtAus=false}}
const wartend=new Map(),FERTIG=[
 'Der Esel hat geliefert und steht jetzt im Flur. Karotte wäre nett.','Paket ist da. Die Nachbarn haben nichts gemerkt.','Abgeliefert, ohne Kratzer und fast ohne Eselshaare.','Der Esel hat unterwegs nur einmal Pause gemacht. Höchstens zweimal.',
 'Alles da. Der Esel tut jetzt so, als wäre das leicht gewesen.','Auftrag erledigt. Der Esel verlangt Heu, und zwar das gute.','Steht im Stall und wartet auf dich.','Der Esel schwört, er hat nicht reingeguckt. Er fand es aber gut.',
 'Zugestellt. Unterschreiben musst du nicht, der Esel kann eh nicht lesen.','Geladen und gestriegelt. Also das Paket, nicht der Esel.','Der Esel ist da, die Post kommt erst morgen.','Fertig. Der Esel legt die Ohren an und macht ein Nickerchen.',
 'Der Esel war schneller als die Waschmaschine.','Pünktlich wie die Bahn. Also, pünktlicher.']
let fertigNeu=[],fertigUhr=0,letzterSatz=-1
function fertig(e){
 fertigNeu.push(e);clearTimeout(fertigUhr);fertigUhr=setTimeout(()=>{
  const l=fertigNeu;fertigNeu=[];let n;do n=Math.floor(Math.random()*FERTIG.length);while(n===letzterSatz);letzterSatz=n
  const t=l.length===1?'„'+l[0].name+'“ ist fertig'+(l[0].to?' und ausgepackt.':'.'):many(l.length,'Paket ist','Pakete sind')+' fertig.',x=l[l.length-1]
  log(FERTIG[n],null,'fun');eselSagt(t,FERTIG[n],l.length===1?'Öffnen':'Shared Files',()=>{if(l.length>1)return show(5);x.to?oeffne('folder',x.to):x.path?oeffne('launch',x.path):oeffne('folder',x.saveTo)})
  ton('Glass');if(!document.hasFocus())send('melde',{title:t,text:FERTIG[n]})
 },900)
}

// ---- Schon mal geladen?
const allerwelt=/^(sample|cover|folder|readme|info|index|download|video|audio|track ?\d*|\d+)\.\w+$/i
function schonDa(list){
 const treffer=new Map(),alte=[...past].reverse()
 for(const l of list){const e=alte.find(e=>l.url&&e.urls?.includes(l.url)||l.name.length>7&&/\.\w{2,4}$/.test(l.name)&&!allerwelt.test(l.name)&&e.files.includes(l.name));if(e&&!treffer.has(e))treffer.set(e,l)}
 if(!treffer.size)return
 const [e]=[...treffer.keys()].slice(-1),wann=new Date(e.at),tag=wann.toDateString()===new Date().toDateString()?'heute um '+wann.toLocaleTimeString('de-CH',{hour:'2-digit',minute:'2-digit'}):'am '+wann.toLocaleDateString('de-CH')
 const t='„'+e.name+'“ hattest du schon '+tag+'.',x=(treffer.size>1?'Und '+many(treffer.size-1,'weiteres Paket','weitere Pakete')+' auch. ':'')+'Der Esel schleppt es nochmal, wenn du es startest. Nötig ist es vielleicht nicht.'
 log(t+' '+x);eselSagt(t,x,'Ordner öffnen',()=>oeffne('folder',e.to||e.saveTo))
}

// ---- Reicht der Platz?
const platzFragen=[],platzGesagt=new Map();let platzUhr=0
function platzIst(l){platzFragen.shift()?.(l)}
function platzBald(){clearTimeout(platzUhr);platzUhr=setTimeout(()=>platzPruefen(),1500)}
async function platzPruefen(dazu=[]){
 const offen=x=>Math.max(0,(x.bytesTotal>0?x.bytesTotal:0)-(x.bytesLoaded||0)),ort=new Map([...raw.dp,...raw.gp].map(p=>[p.uuid,p.saveTo]))
 const last=new Map(),leg=(d,a,b)=>{if(!d)return;const x=last.get(d)||[0,0];x[0]+=a;x[1]+=b;last.set(d,x)}
 const eigen=await whereTo()
 for(const x of [...raw.dl.filter(l=>l.enabled&&!l.finished),...dazu]){const d=ort.get(x.packageUUID)||folder;leg(d,offen(x),0);if(ARCHIVE.test(x.name))leg(auspackZiel.get(x.packageUUID)||eigen||d,0,x.bytesTotal>0?x.bytesTotal:0)}
 for(const v of videos)if(v.stage==='dl'&&['run','wait'].includes(v.state))leg(v.dir||videoHome(v),Math.max(0,(v.total||0)-(v.loaded||0)),0)
 const dirs=[...last.keys()];if(!dirs.length)return
 const frei=await new Promise(r=>{platzFragen.push(r);send('platz',{paths:dirs.join('\n')})}),vol=new Map()
 dirs.forEach((d,i)=>{const f=frei[i];if(!f||!(f.frei>=0))return;if(f.platte==='/System/Volumes/Data')f.platte='/';const v=vol.get(f.platte)||{frei:f.frei,laden:0,aus:0};v.laden+=last.get(d)[0];v.aus+=last.get(d)[1];vol.set(f.platte,v)})
 for(const [name,v] of vol){
  const zuwenig=v.laden>v.frei,eng=!zuwenig&&v.laden+v.aus>v.frei;if(!zuwenig&&!eng){platzGesagt.delete(name);continue}
  const fehlt=v.laden+(eng?v.aus:0)-v.frei,alt=platzGesagt.get(name);if(alt&&alt.z===zuwenig&&Date.now()-alt.t<900000&&fehlt<alt.f*1.2)continue
  platzGesagt.set(name,{z:zuwenig,t:Date.now(),f:fehlt})
  const wo=name==='/'?'deinem Mac':'„'+name.split('/').pop()+'“',t=zuwenig?'Der Stall ist zu klein: Es fehlen '+size(fehlt)+'.':'Zum Auspacken wird es eng.'
  const x=zuwenig?'Der Esel muss noch '+size(v.laden)+' holen, auf '+wo+' sind nur '+size(v.frei)+' frei. Platz machen oder einen anderen Ordner wählen.':'Zum Laden reicht es auf '+wo+'. Zum Entpacken braucht der Esel etwa '+size(fehlt)+' mehr.'
  log(t+' '+x,null,'');eselSagt(t,x,'Ordner zeigen',()=>send('folder',{path:dirs[0]}))
 }
}

// ---- Bremse auf „Disconnect“: 1. Klick bremst, 2. hält an, 3. lädt normal
const videoTempo=()=>Math.max(10,Math.round(settings.bremsTempo/(raw.dl.some(l=>l.running)?2:1)/Math.max(1,Math.min(settings.ytParallel,videos.filter(v=>v.stage==='dl'&&['run','wait'].includes(v.state)).length))))
async function bremsen(neu){
 const alt=settings.bremse?.alt||null;settings.bremse={alt,tag:!!settings.bremse?.tag};saveSettings();counts()
 if(ready)await act('Bremse',(async()=>{
  if(!alt)settings.bremse.alt=[await jd('/config/get',GENERAL,null,'DownloadSpeedLimitEnabled'),await jd('/config/get',GENERAL,null,'DownloadSpeedLimit')];saveSettings()
  await jd('/config/set',GENERAL,null,'DownloadSpeedLimit',Math.round(settings.bremsTempo*1024/(videosBusy()?2:1)));await jd('/config/set',GENERAL,null,'DownloadSpeedLimitEnabled',true)
 })())
 videoNeustart();if(!neu)log('Auf die Bremse getreten: Der Esel trabt nur noch mit höchstens '+settings.bremsTempo+' KB/s. Nochmal klicken hält an.')
}
async function bremseLos(){
 const b=settings.bremse;if(!b)return;settings.bremse=null;saveSettings();counts()
 if(ready&&b.alt)await act('Bremse',(async()=>{await jd('/config/set',GENERAL,null,'DownloadSpeedLimit',b.alt[1]);await jd('/config/set',GENERAL,null,'DownloadSpeedLimitEnabled',!!b.alt[0])})())
 videoNeustart()
}
// Ein laufendes Video kennt nur sein Tempo vom Start: kurz anhalten, es geht an derselben Stelle weiter
function videoNeustart(){
 const l=videos.filter(v=>v.state==='run'&&!/Tags/.test(v.status||''));if(!l.length)return
 for(const v of l){send('youtube',{cmd:'stop',id:v.uuid});v.state='wait';v.speed=0;v.at=Date.now()+1400};setTimeout(videoPump,1600)
}

// ---- Nach dem letzten Download schlafen oder ausschalten
let danach='',danachScharf=false,danachSeit=0
function danachSetzen(v){
 danach=v;danachScharf=false;danachSeit=0;if(!v)return log('Nach dem letzten Download passiert nichts.')
 if(v==='aus')send('energie',{was:'fragen'})
 log('Nach dem letzten Download '+(v==='aus'?'schaltet der Esel den Mac aus.':'legt der Esel den Mac schlafen.'))
}
const nochWas=()=>videosBusy()||downloads.links.some(l=>l.enabled&&['run','wait'].includes(kind(l)))||['RUNNING','PAUSE','STOPPING'].includes(dlState)||wartend.size>0
async function danachSehen(){
 if(!danach||danachSeit<0)return
 if(nochWas()){if(videosBusy()||['RUNNING','PAUSE'].includes(dlState))danachScharf=true;danachSeit=0;return}
 if(!danachScharf)return;const now=Date.now();if(!danachSeit){danachSeit=now;return}
 if(now-danachSeit<8000)return;danachSeit=-1
 if(ready&&((await jd('/extraction/getQueue').catch(()=>0))||[]).length){danachSeit=0;return}
 const was=danach,wort=was==='aus'?'ausschalten':'schlafen legen';send('front')
 let rest=60,aus=false;const a=ask({title:'Alles geladen',text:'Der Esel will den Mac '+wort+'. Noch 60 Sekunden.',ok:'Sofort',cancel:'Abbrechen'}).then(x=>{aus=true;return x})
 const uhr=setInterval(()=>{if($('asktitle').textContent!=='Alles geladen')return;rest--;const p=$('askbody').querySelector('p');if(p&&!aus)p.textContent='Der Esel will den Mac '+wort+'. Noch '+many(rest,'Sekunde','Sekunden')+'.';if(rest<=0&&!aus)$('askbody').querySelector('button')?.click()},1000)
 const ja=await a;clearInterval(uhr);danach='';danachScharf=false;danachSeit=0;if(page===10)show(10)
 if(!ja)return log('Abgebrochen. Der Mac bleibt an.')
 log('Gute Nacht. Der Esel macht das Licht aus.');await wait(1500);send('energie',{was})
}

// ---- Restvolumen unten in der Leiste
async function restZeigen(){
 if(!ready)return;let l=[];try{l=await accounts()}catch{return}
 const t=[['Deepbrid',/deepbrid/i],['LinkSnappy',/linksnappy/i]].map(([n,r])=>{const a=l.find(a=>r.test(a.hostname)&&a.enabled!==false&&!a.errorString);return a&&n+': '+(a.trafficMax>0&&a.trafficLeft>=0?size(a.trafficLeft)==='–'?'leer':size(a.trafficLeft):'∞')}).filter(Boolean)
 $('rest').hidden=!t.length;$('rest').textContent=t.join('  ·  ');$('rest').title='Restvolumen. ∞ heißt unbegrenzt. Klick öffnet die Konten.'
}
$('rest').onclick=()=>show(2)

// ---- Archive erst nach ein paar Tagen in den Papierkorb
async function archiveWeg(){
 for(const e of past.filter(e=>e.weg&&e.weg<Date.now()&&e.to)){
  const pfade=e.files.filter(f=>ARCHIVE.test(f)).map(f=>(e.archiv||e.saveTo)+'/'+f),da=new Set(await gibtEs([e.to,...pfade]))
  if(!da.has(e.to)||settings.archivTage<1)continue
  e.weg=0;const weg=pfade.filter(f=>da.has(f));for(const f of weg)send('trash',{path:f});if(weg.length)log('Ausgepacktes Archiv „'+e.name+'“ weggeräumt: '+many(weg.length,'Datei','Dateien')+' im Papierkorb. Der Inhalt bleibt.')
 }
 pastSave()
}

// ---- Kaputtes Archiv: nur den defekten Teil neu holen, einmal
const gerettet=new Set()
function retten(){
 const krank=raw.dl.filter(l=>l.finished&&/CRC/.test(l.extractionStatus||'')&&!gerettet.has(l.uuid));if(!krank.length||!ready)return
 for(const id of new Set(krank.map(l=>l.packageUUID))){
  const teile=raw.dl.filter(l=>l.packageUUID===id&&ARCHIVE.test(l.name)),k=krank.filter(l=>l.packageUUID===id);k.forEach(l=>gerettet.add(l.uuid));if(teile.length>1&&k.length>=teile.length)continue
  const ids=k.map(l=>l.uuid),t='„'+k[0].name+'“ ist unterwegs kaputtgegangen.',x=teile.length>1?'Der Esel holt nur '+(k.length>1?'die '+k.length+' defekten Teile':'diesen Teil')+' neu, der Rest bleibt. Danach packt er nochmal aus.':'Der Esel holt die Datei nochmal und packt dann neu aus.'
  log(t+' '+x);eselSagt(t,x);act('Retten',(async()=>{await jd('/downloadsV2/resetLinks',ids,[]);await jd('/downloadsV2/setEnabled',true,ids,[]);if(dlState!=='RUNNING')await jd('/downloadsV2/forceDownload',ids,[])})())
 }
}
// Gleiche Datei bei einem anderen Hoster: der Esel nimmt den nächsten Link
function ausweichen(l,list){
 const n=list.find(x=>x!==l&&x.packageUUID===l.packageUUID&&x.name===l.name&&x.host!==l.host&&!x.finished&&['wait','pause'].includes(kind(x)));if(!n||typeof n.uuid!=='number')return
 log('Bei '+l.host+' klappt es nicht. Der Esel versucht dieselbe Datei bei '+n.host+'.',n);act('Ausweichen',(async()=>{if(!n.enabled)await jd('/downloadsV2/setEnabled',true,[n.uuid],[]);await jd('/downloadsV2/setPriority','HIGHER',[n.uuid],[])})())
}

// ---- Nachts volle Kraft, tagsüber gebremst
let nachtStand=null
const istNacht=()=>{const d=new Date(),h=d.getHours(),a=+settings.nachtVon,b=+settings.nachtBis;return a===b||(a<b?h>=a&&h<b:h>=a||h<b)}
async function nachtSehen(neu){
 if(!settings.nacht||!ready){if(nachtStand!==null||settings.bremse?.tag&&ready&&!settings.nacht){nachtStand=null;if(settings.bremse?.tag)await bremseLos()}return}
 const jetzt=istNacht()?'nacht':'tag';if(jetzt===nachtStand&&!neu)return;nachtStand=jetzt
 if(jetzt==='tag'){if(settings.bremse)return;settings.bremse={alt:null,tag:true};await bremsen(true);log('Es ist Tag: Der Esel lädt mit höchstens '+settings.bremsTempo+' KB/s. Ab '+settings.nachtVon+' Uhr gibt er Vollgas.')}
 else if(settings.bremse?.tag){await bremseLos();log('Es ist Nacht. Der Esel galoppiert mit voller Kraft.',null,'ok')}
}

// ---- DLC-Dateien, die im Download-Ordner landen, von selbst übernehmen
let schauSeit=Date.now();const schonGeholt=new Set()
function schauen(){if(ready&&settings.schauDlc)send('schau',{dir:folder,seit:String(schauSeit)})}
function schauGefunden(l){for(const [p] of l)if(!schonGeholt.has(p)){schonGeholt.add(p);log('Der Esel hat „'+p.split('/').pop()+'“ im Download-Ordner gefunden.');send('containerlesen',{path:p})}}

// ---- Laune vom Esel und Mini-Esel
let launeJetzt=''
function laune(){
 const tempo=speed+videos.reduce((n,v)=>n+(v.state==='run'?v.speed||0:0),0),x=Date.now()-letzterFehler<45000?'bockt':tempo>1024?'rennt':'schlaeft'
 if(x!==launeJetzt){launeJetzt=x;document.body.dataset.laune=x;$('laune').title={bockt:'Der Esel bockt. Was los ist, steht unter Messages.',rennt:'Der Esel rennt.',schlaeft:'Der Esel schläft.'}[x]}
 if(!document.body.classList.contains('minimodus'))return
 const l=downloads.links.filter(k=>k.enabled&&!k.finished),a=gewichte(l).reduce((n,x)=>n+x,0),b=l.reduce((n,k)=>n+(k.bytesLoaded||0),0),pct=a?100*b/a:0
 $('minitempo').textContent=tempo>1024?rate(tempo):x==='bockt'?'bockt':'schläft';$('minibalken').style.width=pct+'%';$('minirest').textContent=l.length?many(l.length,'Datei','Dateien')+'  ·  '+pct.toFixed(0)+' %'+(tempo>1024&&a>b?'  ·  '+duration((a-b)/tempo):''):'Nichts zu tun'
}
function mini(an){document.body.classList.toggle('minimodus',an);if(an&&page===4)show(3);send('klein',{on:an?'1':'0'});laune()}
$('mini').onmousedown=e=>{if(e.target.tagName!=='BUTTON'&&e.detail<2)send('drag')}
$('mini').ondblclick=()=>mini(false)

// ---- Ein Satz zum Start und der Dienstgrad
const RAENGE=[[0,'Fohlen'],[1,'Packesel'],[25,'Lastenesel'],[100,'Bergesel'],[250,'Oberesel'],[1000,'Eselkönig'],[5000,'Alter Esel']]
const rang=b=>RAENGE.filter(r=>b/1073741824>=r[0]).pop()[1]
function tagesSatz(){
 const g=new Date();g.setDate(g.getDate()-1);const n=stats.days[dayKey(g)]||0,w=downloads.packages.filter(p=>p.kids?.some(k=>!k.finished)).length
 const a=n>0?'Gestern hat der Esel '+size(n)+' geschleppt':'Gestern hatte der Esel frei',b=w?', '+(w===1?'ein Paket wartet':w+' Pakete warten')+' noch.':', heute wartet nichts.'
 log(a+b,null,'fun')
}

// ---- Entpacken nach …: pro Paket wählen, wohin. '' = wie immer, '-' = gar nicht
const auspackZiel=new Map(),kurzPfad=d=>d.replace(/^\/Users\/[^/]+/,'~').replace(/^\/Volumes\//,''),auspackText=z=>z==='-'?'gar nicht':z?kurzPfad(z):'wie immer'
function auspackPakete(){const l=downloads.items().filter(x=>typeof x.uuid==='number'&&ARCHIVE.test(x.name)),ids=new Set(l.map(x=>x.packageUUID));return downloads.packages.filter(p=>ids.has(p.uuid))}
async function auspackInfo(ids){
 const l=(await jd('/extraction/getArchiveInfo',[],ids))||[];if(!l.length)return l
 const s=(await jd('/extraction/getArchiveSettings',l.map(a=>a.archiveId)).catch(()=>0))||[]
 return l.map((a,i)=>({...a,settings:s.find(x=>x?.archiveId===a.archiveId)||s[i]||{}}))
}
async function auspackLesen(ids){
 for(const id of ids)try{const a=(await auspackInfo([id])).map(x=>x.settings||{})[0];if(a)auspackZiel.set(id,a.autoExtract===false?'-':!a.extractPath||settings.entpackImmer[id]===a.extractPath?'':a.extractPath)}catch{}
}
async function auspackOrt(id){await auspackLesen([id]);const z=auspackZiel.get(id);return z==='-'?'':z||''}
function auspackKnopf(){
 const p=auspackPakete(),k=$('auspack');k.hidden=!p.length||page!==3;if(!p.length)return
 const neu=p.filter(x=>!auspackZiel.has(x.uuid)).map(x=>x.uuid);if(neu.length&&ready)auspackLesen(neu).then(()=>{if(!k.hidden)auspackKnopf()})
 const z=new Set(p.map(x=>auspackZiel.get(x.uuid)||''));k.title='Wohin das Archiv entpackt wird. Jetzt: '+(z.size>1?'verschieden':auspackText([...z][0]))
}
function auspackMenu(){
 const p=auspackPakete(),ids=p.map(x=>x.uuid),ist=z=>p.length>0&&p.every(x=>(auspackZiel.get(x.uuid)||'')===z),hier=p.length>0&&p.every(x=>x.saveTo&&auspackZiel.get(x.uuid)===x.saveTo)
 const orte=settings.entpackOrte.filter(d=>!p.some(x=>x.saveTo===d))
 return [{label:'Wie immer',on:ist(''),fn:()=>auspackSetzen(ids,'')},{label:'Gleicher Ordner wie das Archiv',on:hier,fn:()=>auspackSetzen(ids,'.')},
  ...(orte.length?[null,...orte.map(d=>({label:kurzPfad(d),on:ist(d),fn:()=>auspackSetzen(ids,d)}))]:[]),null,
  {label:'Ordner auswählen …',bold:true,fn:()=>send('choose',{tag:'entpack|'+ids.join(',')})},{label:'Nicht entpacken',on:ist('-'),fn:()=>auspackSetzen(ids,'-')}]
}
// Der Motor kann eine Wahl nicht löschen. „Wie immer“ heißt darum: der Ordner, den er von selbst genommen hätte
async function auspackImmer(p,a){
 let d=await whereTo()||p.saveTo;try{if(await jd('/config/get',UNPACK,UNPACKCFG,'SubpathEnabled')){const s=String(await jd('/config/get',UNPACK,UNPACKCFG,'SubPath')||'').replace(/%ARCHIVENAME%|<jd:archivename>/gi,safe(a.archiveName||p.name)).replace(/%PACKAGENAME%|<jd:packagename>/gi,safe(p.name));if(s&&!/[%<]/.test(s))d+='/'+s}}catch{}
 const k=Object.keys(settings.entpackImmer);if(k.length>300)delete settings.entpackImmer[k[0]];settings.entpackImmer[p.uuid]=d;saveSettings();return d
}
async function auspackSetzen(ids,ziel,still){
 const von_selbst=await jd('/config/get',GRAB,null,'AutoExtractionEnabled').catch(()=>true)!==false,packs=downloads.packages.filter(p=>ids.includes(p.uuid)),vorher=packs.map(p=>[p.uuid,auspackZiel.get(p.uuid)||'']);if(!packs.length)return
 if(ziel&&ziel!=='-'&&ziel!=='.'){settings.entpackOrte=[ziel,...settings.entpackOrte.filter(d=>d!==ziel)].slice(0,6);saveSettings()}
 const fertige=[]
 for(const p of packs){
  const z=ziel==='.'?p.saveTo:ziel,liste=await act('Entpacken nach',auspackInfo([p.uuid]))||[];if(!liste.length){log('„'+p.name+'“ ist kein Archiv, das der Esel kennt.');continue}
  for(const a of liste)await act('Entpacken nach',jd('/extraction/setArchiveSettings',a.archiveId,{...a.settings,archiveId:a.archiveId,autoExtract:z!=='-'&&(!!z||von_selbst),extractPath:z==='-'?a.settings?.extractPath||'':z||(a.settings?.extractPath?await auspackImmer(p,a):'')}))
  auspackZiel.set(p.uuid,z);const k=(p.kids||[]).filter(x=>ARCHIVE.test(x.name));if(!still&&z!=='-'&&k.length&&k.every(x=>x.finished))fertige.push(p)
 }
 auspackKnopf();if(still)return
 log((packs.length===1?'„'+packs[0].name+'“':many(packs.length,'Paket','Pakete'))+(ziel==='-'?' wird nicht entpackt.':ziel===''?' wird wie immer entpackt.':ziel==='.'?' wird im gleichen Ordner entpackt.':' wird entpackt nach '+kurzPfad(ziel)+'.'),null,'ok')
 merke('Entpacken nach',async()=>{for(const [id,z] of vorher)await auspackSetzen([id],z,true)})
 if(fertige.length)auspackNochmal(fertige)
}
// Schon fertig geladen: gleich (nochmal) dorthin auspacken
async function auspackNochmal(packs){
 for(const p of packs){const e=past.find(x=>x.key===pastKey(p));if(e)Object.assign(e,{to:'',asked:false,warten:true,nochmal:Date.now()-1000});wartend.set(pastKey(p),Date.now())}
 await act('Entpacken',jd('/extraction/startExtractionNow',[],packs.map(p=>p.uuid)));await wait(2500)
 for(let i=0;i<3600;i++){let n=1;try{n=((await jd('/extraction/getQueue'))||[]).length}catch{};if(!n)break;await wait(1000)}
 for(const p of packs){const e=past.find(x=>x.key===pastKey(p));if(e)e.warten=false}poll()
}
$('auspack').onclick=e=>{e.stopPropagation();const p=auspackPakete();if(p.length)openMenu(e,'Entpacken nach',auspackMenu())}
downloads.neu=auspackKnopf

// ---- Statistik
const two=n=>String(n).padStart(2,'0'),dayKey=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate()),hourKey=d=>dayKey(d)+'T'+two(d.getHours())
function count(host,n){if(!(n>0))return;const d=new Date(),h=hourKey(d),k=dayKey(d),vorher=rang(stats.total);stats.total+=n;if(rang(stats.total)!==vorher){const t='Befördert: Der Esel ist jetzt '+rang(stats.total)+'.',x=size(stats.total)+' getragen, ohne zu murren. Fast ohne.';log(t+' '+x,null,'fun');eselSagt(t,x)};stats.hours[h]=(stats.hours[h]||0)+n;stats.days[k]=(stats.days[k]||0)+n;stats.hosts[host||'?']=(stats.hosts[host||'?']||0)+n}
function live(){
 stats.seconds++;const v=speed+videos.reduce((n,x)=>n+(x.state==='run'?x.speed||0:0),0);if(v>stats.peak)stats.peak=v
 if(stats.seconds%30)return
 for(const [m,keep] of [[stats.hours,96],[stats.days,800]]){const k=Object.keys(m).sort();for(const x of k.slice(0,Math.max(0,k.length-keep)))delete m[x]}
 send('store',{name:'statistik',text:JSON.stringify(stats)})
}
let statView='live'
const STATS=[['live','Jetzt gerade'],['hours','Letzte 24 Stunden'],['week','Letzte 7 Tage'],['days','Letzte 30 Tage'],['months','Letzte 12 Monate'],['hosts','Hoster'],['mule','Esel-Akte']]
function statsPage(p){
 const w=el('div',null,'split'),l=el('div',null,'box'),g=el('div');g.id='graphs';l.append(el('b','⊟ Statistik'))
 for(const [k,t] of STATS){const e=el('div','　⊞ '+t,'entry'+(k===statView?' sel':''));e.onclick=()=>{statView=k;show(8)};l.append(e)}
 const n=el('div');n.id='numbers';l.append(el('hr'),n);w.append(l,g);p.append(w)
 if(statView==='mule'){g.className='box facts';const t=el('table');for(const [k,v] of muleFacts()){const q=t.insertRow();q.append(el('th',k),el('td',v))};g.append(t)}
 else for(let i=0;i<(statView==='live'?3:1);i++)g.append(el('canvas'))
 g.classList.toggle('one',statView!=='live');draw()
}
function muleFacts(){
 const days=Object.entries(stats.days).sort((a,b)=>b[1]-a[1])[0],top=Object.entries(stats.hosts).sort((a,b)=>b[1]-a[1])[0],gb=stats.total/1073741824
 return [['Im Dienst seit',new Date(stats.since||Date.now()).toLocaleDateString('de-CH',{dateStyle:'long'})],['Aus dem Stall geholt',many(stats.starts,'Mal','Mal')],['Insgesamt getragen',size(stats.total)],['Abgelieferte Dateien',String(stats.files)],['Ganze Pakete',String(stats.packs)],['Davon ausgepackt',String(stats.unpacked)],['Gestolpert',many(stats.bad,'Mal','Mal')],['Verscheuchte Popups',String(stats.popups)],['Schnellster Galopp',rate(stats.peak)],['Bester Tag',days?new Date(days[0]+'T12:00').toLocaleDateString('de-CH')+' mit '+size(days[1]):'–'],['Lieblingsfutter',top?top[0]+' ('+size(top[1])+')':'–'],['Auf Disketten wären das',Math.ceil(stats.total/1474560).toLocaleString('de-CH')+' Stück'],['Mit 56k-Modem bräuchte das',duration(stats.total/5600).replace(/^(\d{3,}) h.*/,(m,h)=>Math.round(h/24)+' Tage')],['Dienstgrad',rang(stats.total)+(RAENGE.find(r=>r[0]>gb)?' (nächster: '+RAENGE.find(r=>r[0]>gb)[1]+' ab '+RAENGE.find(r=>r[0]>gb)[0]+' GB)':'')],['Gefressene Karotten',String(Math.floor(gb*3))]]
}
function draw(){
 if(page!==8||!$('numbers'))return
 const run=downloads.links.filter(l=>l.running).length,today=stats.days[dayKey(new Date())]||0
 $('numbers').replaceChildren(...[['Heute',size(today)],['Insgesamt',size(stats.total)],['Aktiv',String(run)],['In der Liste',String(downloads.links.length)],['Spitze',rate(stats.peak)]].map(([a,b])=>{const d=el('div',null,'num');d.append(el('span',a),el('b',b));return d}))
 const cs=[...document.querySelectorAll('#graphs canvas')],ready=c=>{const d=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;c.width=w*d;c.height=h*d;const g=c.getContext('2d');g.scale(d,d);g.font='11px Tahoma,Arial';return [g,w,h]}
 if(statView==='live')return cs.forEach((c,k)=>{
  const [g,w,h]=ready(c),data=historyData.map(r=>r[k]),max=Math.max(1,...data)
  g.fillStyle='#bec8ff';g.fillText(['Download (KB/s)','Aktive Transfers','Fertige Dateien'][k],12,15)
  g.strokeStyle='#687098';g.setLineDash([1,3]);for(let n=0;n<5;n++){const y=25+(h-42)*n/4;g.fillText((max*(4-n)/4).toFixed(max<10?1:0),6,y);g.beginPath();g.moveTo(59,y);g.lineTo(w-9,y);g.stroke()}
  g.setLineDash([]);g.strokeStyle=['cyan','#ff2854','#adaeff'][k];g.beginPath();data.forEach((v,n)=>g.lineTo(w-10-(data.length-1-n)*(w-70)/119,h-17-v/max*(h-42)));g.stroke()
 })
 if(!cs[0])return
 const [g,w,h]=ready(cs[0]),now=new Date(),bars=[]
 if(statView==='hours')for(let i=23;i>=0;i--){const d=new Date(now-i*36e5);bars.push([two(d.getHours()),stats.hours[hourKey(d)]||0])}
 if(statView==='week'||statView==='days')for(let i=statView==='week'?6:29;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);bars.push([statView==='week'?d.toLocaleDateString('de-CH',{weekday:'short'}):String(d.getDate()),stats.days[dayKey(d)]||0])}
 if(statView==='months')for(let i=11;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1),k=d.getFullYear()+'-'+two(d.getMonth()+1);bars.push([d.toLocaleDateString('de-CH',{month:'short'}),Object.entries(stats.days).reduce((n,[a,b])=>n+(a.startsWith(k)?b:0),0)])}
 if(statView==='hosts')bars.push(...Object.entries(stats.hosts).sort((a,b)=>b[1]-a[1]).slice(0,10))
 const max=Math.max(1,...bars.map(b=>b[1])),sum=bars.reduce((n,b)=>n+b[1],0),bw=(w-90)/Math.max(1,bars.length)
 g.fillStyle='#bec8ff';g.fillText(STATS.find(x=>x[0]===statView)[1]+'   ·   '+size(sum),12,16)
 if(!sum){g.fillText('Noch nichts geladen. Der Esel wartet.',w/2-90,h/2);return}
 g.strokeStyle='#687098';g.setLineDash([1,3]);for(let n=0;n<5;n++){const y=34+(h-64)*n/4;g.fillStyle='#bec8ff';g.fillText(size(max*(4-n)/4),8,y+3);g.beginPath();g.moveTo(74,y);g.lineTo(w-10,y);g.stroke()};g.setLineDash([])
 bars.forEach(([t,v],n)=>{const x=78+n*bw,bh=v/max*(h-64),y=h-30-bh,f=g.createLinearGradient(x,0,x+bw*.72,0);f.addColorStop(0,'#003c00');f.addColorStop(.5,'#00f000');f.addColorStop(1,'#004800');g.fillStyle=f;g.fillRect(x,y,bw*.72,bh);g.fillStyle='#bec8ff';g.save();g.beginPath();g.rect(x-2,h-26,bw,20);g.clip();g.fillText(t,x,h-13);g.restore();if(v&&bw>46)g.fillText(size(v),x,y-5)})
}

// ---- Updates: leise im Hintergrund, nie während etwas läuft
let upd='?',updTry=0,afterScript=null
function updateText(){return {'?':'Noch nicht nach Updates gesucht.',ok:'Alles ist aktuell. Der Esel ist auf dem neuesten Stand.',warten:'Ein Update ist da. Es kommt leise drauf, sobald alle Downloads fertig sind.',laeuft:'Ein Update wird gerade leise eingespielt …'}[upd]}
function showUpdate(x){upd=x;$('upd').textContent={'?':'…',ok:'✓ Aktuell',warten:'↑ Update bereit',laeuft:'↻ Update läuft'}[x];$('upd').title=updateText();if($('updtext'))$('updtext').textContent=updateText()}
async function idle(){return ready&&!calm&&!raw.dl.some(l=>l.running)&&!['RUNNING','PAUSE'].includes(dlState)&&!$('ask').open&&!await jd('/linkgrabberv2/isCollecting')&&!((await jd('/extraction/getQueue'))||[]).length}
async function quietRestart(){upd==='laeuft'||showUpdate('laeuft');calm=true;send('quiet',{on:'1'});ready=false;send('jd',{id:'0',path:'/update/restartAndUpdate',params:'[]'});setTimeout(()=>{if(calm){calm=false;send('motor')}},120000)}
async function checkUpdate(loud){
 if(!ready){if(loud)log('Der Motor ist noch nicht bereit.');return}
 try{
  if(loud){log('Der Esel schaut nach Updates …');await jd('/update/runUpdateCheck').catch(()=>0);await wait(9000)}
  if(await jd('/update/isUpdateAvailable')!==true){showUpdate('ok');if(loud)log(updateText(),null,'ok');return}
  // Nicht in Schleife neu starten, falls ein Update sich nicht einspielen lässt
  if(Date.now()-updTry<36e5&&!loud)return
  if(await idle()){updTry=Date.now();quietRestart()}else{if(upd!=='warten')log('Ein Update ist da. Es wartet, bis alle Downloads fertig sind.');showUpdate('warten')}
 }catch{}
}
async function afterQuiet(){
 showUpdate('ok');settings.lastUpdate=Date.now();saveSettings()
 if(afterScript){const f=afterScript;afterScript=null;await f()}else {log('Update erfolgreich. Alles ist aktuell, der Esel ist auf dem neuesten Stand.',null,'ok');if(settings.scripts)scriptsOn()}
 poll()
}

// ---- Options
const CATS=[['Allgemein','⌂'],['Downloads','↓'],['YouTube','▶'],['Linksammler','⊞'],['Entpacken','▣'],['Browser','◉'],['Skripte','✎'],['Aussehen','◧'],['Profi','⚙']]
const quick={Downloads:[['Gleichzeitige Downloads',GENERAL,'MaxSimultaneDownloads'],['Verbindungen pro Datei',GENERAL,'MaxChunksPerFile'],['Tempolimit einschalten',GENERAL,'DownloadSpeedLimitEnabled'],['Tempolimit in KB/s',GENERAL,'DownloadSpeedLimit',1024],['Beim Start weiterladen',GENERAL,'AutoStartDownloadOption'],['Wenn die Datei schon da ist',GENERAL,'IfFileExistsAction'],['Fertige aus der Liste räumen',GENERAL,'CleanupAfterDownloadAction'],['Neue Versuche bei Fehlern',GENERAL,'MaxPluginRetries']],
 Linksammler:[['Links automatisch übernehmen',GRAB,'LinkgrabberAutoConfirmEnabled'],['Danach automatisch starten',GRAB,'LinkgrabberAutoStartEnabled'],['Neue Links oben einfügen',GRAB,'LinkgrabberAddAtTop'],['Einzelne Dateien in ein Sammelpaket',GRAB,'VariousPackageEnabled'],['Offline-Links in ein eigenes Paket',GRAB,'OfflinePackageEnabled']],
 Entpacken:[['Automatisch entpacken',GRAB,'AutoExtractionEnabled'],['Eigener Entpack-Ordner',UNPACK,'CustomExtractionPathEnabled'],['Entpack-Ordner',UNPACK,'CustomExtractionPath'],['In einen Unterordner entpacken',UNPACK,'SubpathEnabled'],['Name des Unterordners',UNPACK,'SubPath'],['Archive danach',UNPACK,'DeleteArchiveFilesAfterExtractionAction'],['Archiv-Links danach aus der Liste',UNPACK,'DeleteArchiveDownloadlinksAfterExtraction'],['Archive in Archiven auch entpacken',UNPACK,'DeepExtractionEnabled'],['Nach unbekannten Passwörtern fragen',UNPACK,'AskForUnknownPasswordsEnabled'],['Passwortliste (eins pro Zeile)',UNPACK,'PasswordList']]}
let cat='Allgemein'
function optionsPage(p){
 const w=el('div',null,'prefs'),nav=el('div',null,'box'),body=el('div',null,'prefbody');w.append(nav,body);p.append(w);p.classList.add('fill')
 for(const [n,i] of CATS){const e=el('div',null,'entry'+(n===cat?' sel':''));e.append(el('i',i),n);e.onclick=()=>{cat=n;show(9)};nav.append(e)}
 const box=t=>{const f=el('fieldset');f.append(el('legend',t));body.append(f);return f}
 const tick=(f,t,key,fn,doc)=>{const c=el('input');c.type='checkbox';c.checked=settings[key];c.onchange=()=>{settings[key]=c.checked;saveSettings();fn?.(c.checked)};f.append(optionRow(t,c,doc))}
 const pickDir=(f,t,path,tag)=>{const w=el('div',null,'pick'),b=el('button',path||'Wie Download-Ordner');b.title=path||'Klicken zum Auswählen';b.onclick=()=>send('choose',{tag});w.append(b);if(settings[tag]){const x=el('button','Zurücksetzen');x.onclick=()=>{settings[tag]='';saveSettings();show(9)};w.append(x)}f.append(optionRow(t,w))}
 const pick=(f,t,key,list,fn)=>{const x=el('select');for(const [v,l] of list){const o=el('option',l);o.value=v;x.append(o)};x.value=String(settings[key]);x.onchange=()=>{settings[key]=typeof settings[key]==='number'?+x.value:x.value;saveSettings();fn?.()};f.append(optionRow(t,x))}
 if(cat==='Allgemein'){
  const f=box('Allgemein');pickDir(f,'Download-Ordner',folder,'standard');tick(f,'Kopierte Links automatisch erkennen','clipboard',on=>{send('clipboard',{on:on?'1':'0'});log(on?'Kopierte Links werden ab jetzt erkannt.':'Kopierte Links werden nicht mehr beachtet.')});tick(f,'Neue Links sofort laden','autostart');tick(f,'DLC-Dateien im Download-Ordner von selbst übernehmen','schauDlc');tick(f,'Töne, wenn etwas fertig ist oder schiefgeht','toene')
  const k=box('Ordner nach Art');for(const [key,t] of KINDS)pickDir(k,t,settings[key],key);k.append(el('p','Gilt für alles Neue, auch für YouTube-Musik. Gemischte Pakete bleiben im Download-Ordner. Wohin entpackt wird, steht unter Entpacken.'))
  const tm=box('Filmtitel mit TMDB'),tb=el('button',settings.tmdb?'Schlüssel ändern …':'Schlüssel eintragen …');tb.onclick=async()=>{if(await tmdbSchluessel()){log('TMDB-Schlüssel gespeichert.');show(9)}};tm.append(el('p',settings.tmdb?'✓ Eingerichtet. Beim Umbenennen „Abgleichen mit TMDB“ anhaken.':'Für „Abgleichen mit TMDB“ beim Umbenennen. Der Schlüssel ist kostenlos.'),tb,el('p','Dieses Produkt nutzt die TMDB-API, ist aber nicht von TMDB unterstützt oder zertifiziert.'))
  const u=box('Updates'),t=el('p',updateText());t.id='updtext';const b=el('button','Jetzt nachsehen');b.onclick=()=>checkUpdate(true);u.append(t,el('p','Updates kommen von selbst und leise, nie während eines Downloads.'),b)
 }
 if(cat==='YouTube'){const f=box('Was geholt wird');pick(f,'Einzelne Videos laden als','ytMode',[['video','Video'],['music','Musik'],['both','Beides']]);pick(f,'Playlists laden als','ytList',[['ask','Jedes Mal fragen'],['same','Wie einzelne Videos'],['video','Videos'],['music','Musik'],['both','Beides']]);pick(f,'Standard-Qualität','ytQuality',QUALITY.filter(q=>q[0]!=='audio'),()=>{for(const v of videos)if(v.stage==='grab'&&!v.quality)videoMeasure(v);merge()});pick(f,'Musikformat','ytAudio',[['mp3','MP3 (läuft überall)'],['m4a','M4A (beste Wahl für Apple)'],['opus','Opus (Original von YouTube)']]);tick(f,'Playlists durchnummerieren','ytNumber');tick(f,'Offizielle Musik: echte Tags und Cover suchen','ytTags',null,'Nur wenn der Kanal der Interpret selbst ist (auch „Interpret – Thema“) und der Titel sauber ist. Interpret, Titel, Album, Nummer, Jahr, Richtung und Cover von Deezer, Apple Music und MusicBrainz. Alle anderen Videos behalten ihren Namen.');tick(f,'Videos: Titel, Kanal und Vorschaubild in die Datei schreiben','ytCover');tick(f,'Untertitel mitnehmen','ytSubs');const lang=el('input');lang.value=settings.ytLang;lang.onchange=()=>{settings.ytLang=lang.value.replace(/\s/g,'')||'de,en';saveSettings()};f.append(optionRow('Sprachen der Untertitel',lang,'Kürzel mit Komma, zum Beispiel: de,tr,en'));const g=box('Laden');pick(g,'Gleichzeitige Videos','ytParallel',[1,2,3,4,5,6].map(n=>[n,n]),videoPump);pickDir(g,'Ordner für Videos',settings.ytFolder||settings.dirVideo||(folder?folder+'/YouTube':''),'ytFolder');g.append(optionRow('Ordner für Musik',el('span',settings.dirMusic||'Wie bei den Videos'),'Ändern unter Allgemein → Ordner nach Art'));const a=el('button',settings.youtube?'Angemeldet – Konto ansehen':'Anmelden …');a.onclick=()=>show(2);g.append(optionRow('YouTube-Konto',a))}
 if(cat==='Browser'){
  const f=box('Browser'),h=el('input');h.value=settings.home;h.onchange=()=>{const u=webAddress(h.value);if(u){settings.home=h.value=u;saveSettings();log('Startseite gespeichert.')}};f.append(optionRow('Startseite',h));tick(f,'Werbeblocker','blocker',on=>send('web',{cmd:'blocker',on:on?'1':'0'}),blockerText)
 }
 if(quick[cat])quickBox(box(cat),quick[cat])
 if(cat==='Downloads'){const f=box('Bremse'),n=el('input');n.type='number';n.min=10;n.value=settings.bremsTempo;n.style.width='110px';n.onchange=async()=>{settings.bremsTempo=Math.max(10,Math.round(+n.value)||500);n.value=settings.bremsTempo;saveSettings();log('Bremse: höchstens '+settings.bremsTempo+' KB/s.');if(settings.bremse)await bremsen(true)};f.append(optionRow('Gebremst höchstens (KB/s)',n,'Klick auf „Disconnect“: 1. Klick bremst, 2. Klick hält an, 3. Klick lädt wieder normal.'))
  const k=box('Nachts laden'),uhr=key=>{const x=el('select');for(let h=0;h<24;h++){const o=el('option',h+' Uhr');o.value=h;x.append(o)};x.value=settings[key];x.onchange=()=>{settings[key]=+x.value;saveSettings();nachtSehen()};return x}
  tick(k,'Nachts volle Kraft, tagsüber gebremst','nacht',()=>nachtSehen(),'Tagsüber gilt das Tempo der Bremse.');k.append(optionRow('Volle Kraft ab',uhr('nachtVon')),optionRow('Gebremst ab',uhr('nachtBis')))}
 if(cat==='Entpacken'){const f=box('Aufräumen'),n=el('input');n.type='number';n.min=0;n.max=90;n.value=settings.archivTage;n.style.width='110px';n.onchange=()=>{settings.archivTage=Math.max(0,Math.min(90,Math.round(+n.value)||0));n.value=settings.archivTage;saveSettings();log(settings.archivTage?'Archive kommen '+many(settings.archivTage,'Tag','Tage')+' nach dem Entpacken in den Papierkorb.':'Archive bleiben liegen.')};f.append(optionRow('Archive in den Papierkorb nach (Tage)',n,'0 heißt nie. Nur was fehlerfrei ausgepackt ist, und nur was ab jetzt dazukommt.'))}
 if(cat==='Aussehen')stylePicker(body)
 if(cat==='Skripte')scriptsPage(body)
 if(cat==='Profi'){
  const f=box('Alle Einstellungen vom Motor'),s=el('input'),out=el('div');s.placeholder='Suchen, zum Beispiel: proxy, chunk, captcha';s.style.width='100%';f.append(el('p','Hier steckt jede einzelne Einstellung von JDownloader drin. Nur ändern, wenn du weißt, was sie macht.'),s,out);let timer
  s.oninput=()=>{clearTimeout(timer);timer=setTimeout(async()=>{
   const q=s.value.trim();out.replaceChildren();if(q.length<2||!ready)return
   const list=await act('Suche',query('(?i).*'+q.replace(/[^\p{L}\p{N} _-]/gu,'.').replace(/\s+/g,'.*')+'.*',true))||[]
   out.append(el('p',list.length>100?list.length+' Treffer, die ersten 100:':many(list.length,'Treffer','Treffer')))
   for(const x of list.slice(0,100))out.append(optionRow(x.interfaceName.split('.').pop()+' → '+x.key.replace(/([a-z])([A-Z])/g,'$1 $2'),control(x),x.docs))
  },350)};s.focus()
 }
}
async function quickBox(f,opts){
 if(!ready){f.append(el('p',motor.text));return}
 try{const list=await query('.*('+[...new Set(opts.map(o=>o[2]))].join('|')+')$',false)
  for(const [label,iface,key,unit] of opts){const x=list.find(x=>x.interfaceName===iface&&x.key===key);if(x){x.label=label;f.append(optionRow(label,control(x,unit),key==='SubPath'?'%ARCHIVENAME% ist der Release-Name, %PACKAGENAME% der Name des Pakets.':''))}}
 }catch(e){log('Einstellungen nicht lesbar: '+e.message)}
}

// ---- Skripte (Ereignis-Skripter von JDownloader)
const EVI='org.jdownloader.extensions.eventscripter.EventScripterConfig',EVS='cfg/org.jdownloader.extensions.eventscripter.EventScripterExtension',EVC='org.jdownloader.extensions.eventscripter.EventScripterExtension'
const TRIGGER=[['ON_ARCHIVE_EXTRACTED','Archiv wurde entpackt'],['ON_PACKAGE_FINISHED','Paket ist fertig'],['ON_DOWNLOAD_CONTROLLER_START','Ein Download startet'],['ON_DOWNLOAD_CONTROLLER_STOPPED','Ein Download hört auf'],['ON_NEW_FILE','Eine neue Datei ist da'],['ON_NEW_LINK','Ein neuer Link kommt dazu'],['ON_NEW_CRAWLER_JOB','Links werden gesucht'],['ON_JDOWNLOADER_STARTED','Motor ist gestartet'],['INTERVAL','Regelmäßig'],['NONE','Nur von Hand']]
const STARTER={name:'Neues Skript',eventTrigger:'ON_PACKAGE_FINISHED',enabled:false,eventTriggerSettings:{},script:'// Wird ausgeführt, wenn das gewählte Ereignis eintritt.\n// "package" ist hier das fertige Paket.\nlog("Fertig: " + package.getName());\n'}
let scripts=null,scriptAt=0
// Erst zufrieden sein, wenn der Skripter zweimal hintereinander wirklich an ist
async function scriptsOn(){
 let good=0
 for(let i=0;i<40;i++){
  try{if(await jd('/extensions/isInstalled','eventscripter')){if(await jd('/extensions/isEnabled',EVC)===true){if(++good>1)return true}else{good=0;await jd('/extensions/setEnabled',EVC,true)}}}catch{}
  await wait(1200)
 }
 return false
}
async function scriptsPage(body){
 const f=el('fieldset');f.append(el('legend','Skripte'));body.append(f)
 if(!ready){f.append(el('p',motor.text));return}
 const on=await jd('/extensions/isInstalled','eventscripter').catch(()=>false)&&await jd('/extensions/isEnabled',EVC).catch(()=>false)
 if(!f.isConnected)return
 if(!on){
  const b=el('button','Skripte einschalten');f.append(el('p','Skripte führen eigene Befehle aus, wenn etwas passiert, zum Beispiel nach dem Entpacken. Der Motor holt dafür einmal einen Zusatz und startet leise neu. Das dauert etwa 20 Sekunden.'),b)
  b.onclick=async()=>{if(!await idle())return log('Erst die laufenden Downloads fertig werden lassen, dann Skripte einschalten.');b.disabled=true;b.textContent='Wird eingeschaltet …';await jd('/extensions/install','eventscripter').catch(()=>0);for(let i=0;i<20&&await jd('/update/isUpdateAvailable')!==true;i++)await wait(1000)
   afterScript=async()=>{settings.scripts=true;saveSettings();log(await scriptsOn()?'Skripte sind eingeschaltet.':'Skripte ließen sich nicht einschalten. Unter Options → Skripte nochmal versuchen.');if(page===9)show(9)};quietRestart()}
  return
 }
 scripts=await jd('/config/get',EVI,EVS,'Scripts').catch(()=>null)||[]
 if(!f.isConnected)return
 scriptAt=Math.min(scriptAt,Math.max(0,scripts.length-1))
 const grid=el('div',null,'scripts'),list=el('div',null,'box'),ed=el('div');grid.append(list,ed)
 const bar=el('div',null,'row'),b=(t,fn)=>{const x=el('button',t);x.onclick=fn;return x}
 bar.append(b('Neu',()=>{scripts.push({...STARTER,id:Date.now()});scriptAt=scripts.length-1;scriptSave('Neues Skript angelegt.')}),b('Aus Datei laden …',()=>send('import')),b('Sichern …',()=>send('export',{name:'deMule-Skripte.json',text:JSON.stringify(scripts,null,1)})))
 f.append(el('p','Deine alten JDownloader-Skripte: Datei laden oder ein neues Skript anlegen und den Text einfügen. Beim ersten Lauf fragt der Motor um Erlaubnis.'),bar,grid)
 scripts.forEach((x,n)=>{const e=el('div',(x.enabled?'● ':'○ ')+x.name,'entry'+(n===scriptAt?' sel':''));e.onclick=()=>{scriptAt=n;show(9)};list.append(e)})
 const x=scripts[scriptAt];if(!x){list.textContent='Noch kein Skript.';return}
 const name=el('input'),trig=el('select'),en=el('input'),code=el('textarea');name.value=x.name||'';en.type='checkbox';en.checked=x.enabled;code.value=x.script||'';code.spellcheck=false
 for(const [v,t] of TRIGGER.some(t=>t[0]===x.eventTrigger)?TRIGGER:[...TRIGGER,[x.eventTrigger,x.eventTrigger]]){const o=el('option',t);o.value=v;trig.append(o)};trig.value=x.eventTrigger
 code.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();code.setRangeText('  ',code.selectionStart,code.selectionEnd,'end')}}
 const lab=el('label');lab.append(en,' Eingeschaltet');const top=el('div',null,'row');top.append(name,trig,lab)
 const low=el('div',null,'row');low.append(b('Speichern',()=>{Object.assign(x,{name:name.value.trim()||'Skript',eventTrigger:trig.value,enabled:en.checked,script:code.value});scriptSave('Skript „'+x.name+'“ gespeichert.')}),b('Löschen',async()=>{if(await ask({title:'Skript löschen',text:'„'+x.name+'“ wirklich löschen?',ok:'Löschen'})){scripts.splice(scriptAt,1);scriptSave('Skript gelöscht.')}}))
 ed.append(top,code,low)
}
async function scriptSave(text){const ok=await act('Skript',jd('/config/set',EVI,EVS,'Scripts',scripts));log(ok===true?text:'Der Motor hat das Skript nicht angenommen.',null,ok===true?'ok':'bad');if(page===9)show(9)}
function scriptFile([name,text]){
 if(!scripts)return;let add=[]
 try{const d=JSON.parse(text);for(const x of Array.isArray(d)?d:d.scripts||[d])if(x&&typeof x.script==='string')add.push({...STARTER,...x,id:Date.now()+add.length})}catch{add=[{...STARTER,name:name.replace(/\.\w+$/,''),script:text,id:Date.now()}]}
 if(!add.length)return log(name+' enthält kein Skript.');scripts.push(...add);scriptAt=scripts.length-1;scriptSave(many(add.length,'Skript','Skripte')+' aus '+name+' geladen.')
}
log('deMule v0.9.2. Der Esel ist zurück!')
send('load')

