// deMule für Mavericks. Gleiche Oberfläche und gleicher Motor wie die große App,
// hier trägt ein altes Electron das Fenster, weil das WebKit von 10.9 zu alt ist.
const {app,Tray,BrowserWindow,ipcMain,dialog,shell,clipboard,Menu,powerSaveBlocker}=require('electron')
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),https=require('https'),crypto=require('crypto')
const {spawn,execFile}=require('child_process'),{URL}=require('url')
const HOME=os.homedir(),BASE=process.env.DEMULE_BASE||path.join(HOME,process.platform==='darwin'?'Library/Application Support/demule':'.demule')
const RES=process.env.DEMULE_RES||process.resourcesPath,wait=ms=>new Promise(r=>setTimeout(r,ms))
const exists=p=>typeof p==='string'&&p[0]==='/'&&fs.existsSync(p)
function mkdirs(p){if(fs.existsSync(p))return;mkdirs(path.dirname(p));try{fs.mkdirSync(p)}catch(e){if(e.code!=='EEXIST')throw e}}
function wipe(p){let s;try{s=fs.lstatSync(p)}catch(e){return}if(s.isDirectory()){for(const f of fs.readdirSync(p))wipe(path.join(p,f));fs.rmdirSync(p)}else fs.unlinkSync(p)}
function put(file,text,mode){mkdirs(path.dirname(file));const t=file+'.neu';fs.writeFileSync(t,text,{mode:mode||0o644});fs.renameSync(t,file)}
const text=p=>{try{return fs.readFileSync(p,'utf8')}catch(e){return null}}
const nfc=s=>s.normalize('NFC')
app.setPath('userData',path.join(BASE,'fenster'))
app.commandLine.appendSwitch('disable-http-cache')
app.disableHardwareAcceleration() // schlichte Oberfläche, alte Grafikkarten: so zeichnet es überall gleich

// ---- Einstellungen der App selbst
const PREFS=path.join(BASE,'einstellungen.json');let prefs={};try{prefs=JSON.parse(text(PREFS))||{}}catch(e){}
const pref=(k,v)=>{prefs[k]=v;put(PREFS,JSON.stringify(prefs))}

// ---- Internet: aktuelle Zertifikate mitbringen, die von 10.9 sind abgelaufen
const CA=(()=>{const t=text(path.join(RES,'cacert.pem'));return t?t.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g):undefined})()
function request(url,{file,timeout=60000,hops=8}={}){
 return new Promise((ok,no)=>{
  const u=new URL(url);if(u.protocol!=='https:')return no(Error('Nur https'))
  const r=https.get({hostname:u.hostname,port:u.port||443,path:u.pathname+u.search,ca:CA,headers:{'User-Agent':'demule/0.6 ( https://github.com/erkoooo )',Accept:'*/*'}},res=>{
   if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location){res.resume();return hops?ok(request(new URL(res.headers.location,url).href,{file,timeout,hops:hops-1})):no(Error('Zu viele Umleitungen'))}
   if(res.statusCode!==200){res.resume();return no(Error('Server antwortet mit '+res.statusCode))}
   let got=0;const want=Number(res.headers['content-length']||0),short=()=>want&&got<want
   res.on('data',d=>{got+=d.length});res.on('aborted',()=>no(Error('Verbindung abgebrochen')))
   if(file){const w=fs.createWriteStream(file);res.pipe(w);w.on('error',no);w.on('finish',()=>short()?no(Error('Datei unvollständig')):ok(file))}
   else{const parts=[];res.on('data',d=>parts.push(d));res.on('end',()=>short()?no(Error('Antwort unvollständig')):ok(Buffer.concat(parts)))}
  })
  r.on('error',no);r.setTimeout(timeout,()=>r.abort())
 })
}

// ---- Motor: JDownloader, unsichtbar, nur über seine lokale Schnittstelle
const DIR=path.join(BASE,'motor'),JAR=path.join(DIR,'JDownloader.jar'),PORT=31289
const agent=new http.Agent({keepAlive:true,maxSockets:12})
const motor={
 quiet:false,process:null,quitting:false,quickExits:0,
 async start(){
  try{
   this.prepare()
   if(!fs.existsSync(JAR)){
    engine('laden','Der Motor wird einmalig geladen (JDownloader). Das dauert kurz.')
    await request('https://installer.jdownloader.org/JDownloader.jar',{file:JAR+'.neu'});fs.renameSync(JAR+'.neu',JAR)
   }
   if(await this.alive()){ // Rest von einem Absturz
    this.get('/system/exitJD',[]).catch(()=>{})
    for(let n=0;n<20&&await this.alive();n++)await wait(500)
    const pid=Number(text(path.join(DIR,'demule.pid')));if(pid>1&&await this.alive()){try{process.kill(pid,'SIGKILL')}catch(e){}await wait(500)}
   }
   this.launch()
  }catch(e){engine('fehler','Der Motor konnte nicht geladen werden: '+e.message)}
 },
 write(name,value,always){const f=path.join(DIR,'cfg',name);if(always||!fs.existsSync(f))put(f,JSON.stringify(value))},
 prepare(){
  mkdirs(path.join(DIR,'cfg'))
  this.write('org.jdownloader.api.RemoteAPIConfig.json',{deprecatedapienabled:true,deprecatedapiport:PORT,deprecatedapilocalhostonly:true,headlessmyjdownloadermandatory:false},true)
  this.write('org.jdownloader.api.RemoteAPIConfig.externinterfaceauth.json',['filecrypt.cc','filecrypt.co','filecrypt.to'])
  this.write('language.json','de')
  const d=path.join(HOME,'Downloads/demule');mkdirs(d);this.write('org.jdownloader.settings.GeneralSettings.json',{defaultdownloadfolder:d})
 },
 launch(){
  if(this.quitting)return
  const began=Date.now(),p=spawn(process.env.DEMULE_JAVA||path.join(RES,'java/bin/java'),['-Xmx768m','-Djd.randomNumber='+CNL,'-Djava.awt.headless=true','-jar',JAR,'-norestart'],{cwd:DIR,stdio:'ignore'})
  let over=false;const end=()=>{if(!over){over=true;this.ended(began)}}
  p.on('error',e=>{over=true;this.process=null;engine('fehler','Der Motor startet nicht: '+e.message)});p.on('exit',end)
  this.process=p;if(!p.pid)return
  put(path.join(DIR,'demule.pid'),String(p.pid))
  if(!this.quiet)engine('start','Der Motor startet …')
  ;(async()=>{while(this.process===p){if(await this.alive()){this.quickExits=0;const calm=this.quiet;this.quiet=false;return engine(calm?'leise':'bereit','Der Esel ist bereit.')}await wait(400)}})()
 },
 // JDownloader beendet sich nach Updates selbst und will neu gestartet werden
 ended(began){
  this.process=null;if(this.quitting)return
  if(Date.now()-began<60000)this.quickExits++
  if(this.quickExits>8)return engine('fehler','Der Motor beendet sich immer wieder. Unter Tools neu starten.')
  engine(this.quiet?'pause':'update','Update wird eingespielt, der Motor startet neu …');setTimeout(()=>this.launch(),700)
 },
 restart(){
  this.quiet=false;this.quickExits=0;const p=this.process;if(!p)return this.start()
  p.kill();setTimeout(()=>{if(this.process===p)p.kill('SIGKILL')},8000)
 },
 async stop(){
  this.quitting=true;const p=this.process;if(!p)return
  this.get('/system/exitJD',[]).catch(()=>{})
  for(let n=0;n<60&&p.exitCode===null&&p.signalCode===null;n++){if(n===16)p.kill();if(n===48)p.kill('SIGKILL');await wait(250)}
 },
 alive(){return new Promise(ok=>{const r=http.get({host:'127.0.0.1',port:PORT,path:'/jd/version'},s=>{s.resume();ok(s.statusCode===200)});r.on('error',()=>ok(false));r.setTimeout(2000,()=>r.abort())})},
 get(route,args){return new Promise((ok,no)=>{
  if(!/^(\/[A-Za-z0-9]+)+$/.test(route))return no(Error('Ungültige Anfrage'))
  const q=args.map(a=>encodeURIComponent(JSON.stringify(a)).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())).join('&')
  const r=http.get({host:'127.0.0.1',port:PORT,path:route+(q?'?'+q:''),agent},s=>{const parts=[];s.on('data',d=>parts.push(d));s.on('end',()=>ok([s.statusCode===200,Buffer.concat(parts).toString()]));s.on('aborted',()=>no(Error('Verbindung abgebrochen')))})
  r.on('error',no);r.setTimeout(60000,()=>r.abort())
 })}
}
const engine=(state,t)=>js('engine',[state,t])

// ---- Browser: Chromium Legacy in eigenen Fenstern. Eine kleine Erweiterung verbindet ihn mit deMule.
// Daran erkennt der Motor, dass ein Click'n'Load aus dem eigenen Browser kommt, und fragt nicht nach
const CNL=crypto.randomBytes(16).toString('hex')
const TOKEN=crypto.randomBytes(24).toString('hex'),CHROMIUM=process.env.DEMULE_CHROMIUM||path.join(RES,'Chromium.app/Contents/MacOS/Chromium')
const lines={web:[],yt:[],ui:[]},waiting={web:null,yt:null,ui:null},seen={web:0,yt:0,ui:0};let bridgePort=0
let orderId=0
// Aufträge bleiben liegen, bis die Erweiterung sie bestätigt hat
function order(who,cmd){lines[who].push(Object.assign({id:++orderId},cmd));flush(who)}
function flush(who){const r=waiting[who];if(!r||!lines[who].length)return;waiting[who]=null;r.end(JSON.stringify(lines[who]))}
const bridge=http.createServer((q,r)=>{
 const who=['yt','ui'].includes(q.headers['x-wer'])?q.headers['x-wer']:'web'
 if(q.headers['x-demule']!==TOKEN||q.headers.host!=='127.0.0.1:'+bridgePort){r.statusCode=403;return r.end()}
 seen[who]=Date.now();r.setHeader('Content-Type','application/json')
 if(q.method==='GET'){const done=Number(q.headers['x-fertig'])||0;lines[who]=lines[who].filter(c=>c.id>done);if(waiting[who])waiting[who].end('[]');waiting[who]=r;q.on('close',()=>{if(waiting[who]===r)waiting[who]=null});setTimeout(()=>{if(waiting[who]===r){waiting[who]=null;r.end('[]')}},20000);return flush(who)}
 const parts=[];let n=0;q.on('data',d=>{n+=d.length;if(n>3e7)q.destroy();else parts.push(d)})
 q.on('end',()=>{r.end('[]');let m;try{m=JSON.parse(Buffer.concat(parts).toString())}catch(e){return}hear(who,m)})
})
function hear(who,m){
 if(who==='ui'){if(Array.isArray(m))for(const d of m)handle(d);return}
 if(who==='yt'){if(m.kekse)youtube.cookies(m.kekse);return}
 if(m.fehler)say('Browser: '+String(m.fehler).slice(0,200))
 else if(m.state){if(browser.process)js('webState',m.state)}
 else if(m.file&&/^https?:/.test(m.file))js('webFile',m.file)
 else if(m.container)js('container',[String(m.container[0]),String(m.container[1])])
 else if(m.note)js('webNote',String(m.note))
}
function extension(who){
 const from=path.join(RES,'erweiterung'),to=path.join(BASE,'browser','erweiterung-'+who);mkdirs(to)
 for(const f of fs.readdirSync(from))fs.writeFileSync(path.join(to,f),fs.readFileSync(path.join(from,f)))
 fs.writeFileSync(path.join(to,'config.js'),'const DEMULE='+JSON.stringify({port:bridgePort,token:TOKEN,wer:who}),{mode:0o600})
 return to
}
function chromium(profile,who,extra){
 const ext=[extension(who)];if(who==='web'&&prefs.blocker!==false)ext.push(path.join(RES,'uBlock0.chromium'))
 return launchChromium(profile,['--disable-features=Translate,MediaRouter','--load-extension='+ext.join(','),...extra])
}
function launchChromium(profile,extra){
 const env=Object.assign({},process.env);for(const k of Object.keys(env))if(/^(DEMULE|ELECTRON|NODE)_/.test(k))delete env[k]
 return spawn(CHROMIUM,['--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--lang=de',...(process.env.DEMULE_CHROMIUM_ARGS||'').split(' ').filter(Boolean),...extra],{stdio:'ignore',env})
}
const WEBDIR=path.join(BASE,'browser/profil'),YTDIR=path.join(BASE,'browser/youtube')
const browser={
 process:null,url:'',
 open(url){
  if(this.process)return order('web',{cmd:'new',url})
  lines.web=[]
  const p=chromium(WEBDIR,'web',['--window-size=1120,780',url]);this.process=p
  js('webNote','Der Browser startet …')
  const end=()=>{if(this.process===p){this.process=null;js('webState',{active:'',tabs:[]})}}
  p.on('exit',end);p.on('error',e=>{end();js('webNote','Der Browser startet nicht: '+e.message)})
 },
 command(d){
  const url=/^https?:\/\//i.test(d.url||'')?d.url:''
  if(d.cmd==='new'||d.cmd==='go'){if(!url)return;if(d.cmd==='new'||!this.process)return this.open(url);return order('web',{cmd:'go',url})}
  if(d.cmd==='blocker'){const on=d.on!=='0';if((prefs.blocker!==false)!==on){pref('blocker',on);if(this.process)js('webNote','Das gilt, sobald der Browser einmal neu geöffnet wurde.')}return}
  if(['select','close','back','forward','reload','stop','focus'].includes(d.cmd)&&this.process)order('web',{cmd:d.cmd,tab:d.tab||''})
 }
}

// ---- YouTube: Anmeldung im eigenen Chromium-Fenster, laden mit yt-dlp
const TOOLS=path.join(BASE,'youtube'),YTDLP=path.join(TOOLS,'yt-dlp'),COOKIES=path.join(BASE,'browser/youtube-anmeldung.txt')
const PYTHON=process.env.DEMULE_PYTHON||path.join(RES,'python/bin/python3.11')
const env={PATH:'/usr/bin:/bin',HOME,LANG:'en_US.UTF-8',TMPDIR:os.tmpdir(),PYTHONDONTWRITEBYTECODE:'1'}
const youtube={
 runs:new Map(),login:null,quiet:null,fetching:null,
 signIn(){
  if(this.login)return
  if(this.quiet){this.quiet.kill();this.quiet=null}
  const p=chromium(YTDIR,'yt',['--window-size=520,720','--app=https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F']);this.login=p
  const end=()=>{if(this.login===p){this.login=null;js('youtubeState','abgebrochen')}}
  p.on('exit',end);p.on('error',end)
  // Auf dem Mac läuft Chromium ohne Fenster weiter; die Erweiterung meldet das Schließen
 },
 cookies(all){
  if(all==='zu'){const p=this.login;if(p)p.kill();return}
  const good=Array.isArray(all)?all.filter(c=>/(^|\.)(youtube|google)\.com$/.test(c.domain)):[]
  const ok=good.some(c=>c.name==='LOGIN_INFO')&&good.some(c=>c.name==='SAPISID'),silent=!this.login
  if(!ok){if(silent&&this.quiet){js('youtubeState','abgelaufen');this.quiet.kill();this.quiet=null}return}
  const line=c=>[(c.httpOnly?'#HttpOnly_':'')+c.domain,c.domain[0]==='.'?'TRUE':'FALSE',c.path,c.secure?'TRUE':'FALSE',Math.round(c.expirationDate||0),c.name,c.value].join('\t')
  put(COOKIES,'# Netscape HTTP Cookie File\n'+good.map(line).join('\n')+'\n',0o600)
  js('youtubeState',silent?'frisch':'angemeldet')
  const p=this.login||this.quiet;this.login=this.quiet=null;if(p)setTimeout(()=>p.kill(),1500)
 },
 refresh(){
  if(this.login||this.quiet)return
  const p=chromium(YTDIR,'yt',['--no-startup-window']);this.quiet=p;p.on('error',()=>{})
  p.on('exit',()=>{if(this.quiet===p)this.quiet=null});setTimeout(()=>{if(this.quiet===p){p.kill();this.quiet=null}},60000)
 },
 signOut(){for(const k of ['login','quiet'])if(this[k]){this[k].kill();this[k]=null}setTimeout(()=>{try{wipe(YTDIR);wipe(COOKIES)}catch(e){}},1500)},
 // yt-dlp liegt bei und wird täglich leise aufgefrischt
 ready(){
  if(!this.fetching)this.fetching=(async()=>{
   if(!fs.existsSync(YTDLP)){mkdirs(TOOLS);fs.writeFileSync(YTDLP,fs.readFileSync(path.join(RES,'yt-dlp')))}
   if(Date.now()-Number((prefs.ytdlp||'|0').split('|')[1])>864e5)this.freshen()
  })().then(()=>{this.fetching=null},e=>{this.fetching=null;throw e})
  return this.fetching
 },
 // Auffrischen getrennt vom Laden, damit nie ein Link darauf warten muss
 async freshen(){
  if(this.busy)return;this.busy=true;const old=(prefs.ytdlp||'|0').split('|')[0]
  try{
   await wait(20000);if(this.runs.size)return
   const tag=JSON.parse(await request('https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest',{timeout:15000})).tag_name
   if(tag&&tag!==old){await request('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp',{file:YTDLP+'.neu'})
    const t=await output(PYTHON,['-I',YTDLP+'.neu','--version']);if(!/^\d{4}\./.test(t.toString()))return
    fs.renameSync(YTDLP+'.neu',YTDLP);js('youtubeNote','YouTube-Werkzeug leise aktualisiert ('+tag+').')}
   pref('ytdlp',(tag||old)+'|'+Date.now())
  }catch(e){}finally{this.busy=false}
 },
 async run(id,args,line,end){
  let tmp;this.runs.set(id,null)
  const over=(code,err)=>{if(tmp)try{fs.unlinkSync(tmp)}catch(e){}if(!this.runs.has(id))return;this.runs.delete(id);end(code,err)}
  try{const r=this.ready();await r}catch(e){return over(-1,'Das YouTube-Werkzeug fehlt noch: '+e.message)}
  if(!this.runs.has(id))return
  if(fs.existsSync(COOKIES)){tmp=path.join(os.tmpdir(),'demule-'+crypto.randomBytes(12).toString('hex'));fs.writeFileSync(tmp,fs.readFileSync(COOKIES),{mode:0o600})}
  const p=spawn(PYTHON,['-I',YTDLP,'--ignore-config','--cache-dir',path.join(TOOLS,'merker'),'--socket-timeout','15','--js-runtimes','quickjs:'+path.join(RES,'werkzeuge/qjs'),'--ffmpeg-location',path.join(RES,'werkzeuge'),...(tmp?['--cookies',tmp]:[]),...args],{env,stdio:['ignore','pipe','pipe']})
  this.runs.set(id,p);let rest='',err='';p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8')
  p.stdout.on('data',d=>{rest+=d;const l=rest.split('\n');rest=l.pop();if(this.runs.get(id)===p)l.forEach(line)})
  p.stderr.on('data',d=>{err=(err+d).slice(-20000)})
  p.on('error',e=>over(-1,e.message));p.on('close',code=>{if(rest&&this.runs.get(id)===p)line(rest);over(code,err)})
 },
 stop(id){const p=this.runs.get(id);this.runs.delete(id);if(p)p.kill()},
 stopAll(){for(const id of [...this.runs.keys()])this.stop(id)},
 reason(t){const l=t.split('\n').filter(Boolean),sauber=x=>x.replace(/^(ERROR|WARNING):\s*(\[[^\]]+\]\s*)?([\w-]{11}:\s*)?/,''),w=l.find(x=>/^WARNING/.test(x)&&/HTTP Error|Unable to download|not a bot|try again/i.test(x));return sauber([...l].reverse().find(x=>x.startsWith('ERROR'))||l.pop()||'Unbekannter Fehler')+(w?' [Grund: '+sauber(w).replace(/[\[\]]/g,'').slice(0,200)+']':'')},
 command(d){
  const id=d.id||'',url=d.url||'',web=/^https?:\/\//i.test(url)
  if(d.cmd==='in')this.signIn();else if(d.cmd==='out')this.signOut();else if(d.cmd==='fresh')this.refresh();else if(d.cmd==='stop')this.stop(id)
  else if(d.cmd==='warm')this.ready().then(()=>output(PYTHON,['-I',YTDLP,'--version']),()=>{})
  else if(d.cmd==='probe'&&web){let json='';this.run(id,['-J','--flat-playlist','--no-warnings','--',url],l=>{json+=l},(code,e)=>js('ytInfo',[id,code===0?json:'',code===0?'':this.reason(e)]))}
  else if(d.cmd==='load'&&web&&(d.dir||'')[0]==='/'){
   try{mkdirs(d.dir)}catch(e){return js('ytDone',[id,'',0,e.message,''])}
   let file='',info='',last=0
   this.run(id,[...(d.args||'').split('\n').filter(Boolean),'--newline','--progress','--no-playlist','-N',/^--limit-rate$/m.test(d.args||'')?'1':'4','--no-mtime','--progress-template','download:DM|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s','--progress-template','postprocess:DP|%(info.postprocessor)s','--print','after_move:DF|%(filepath)s','--print','after_move:DI|%(.{title,track,artist,artists,album,release_year,channel,uploader,duration,thumbnail})j','-o',d.dir.replace(/%/g,'%%')+'/'+(d.nr||'')+'%(title).180B.%(ext)s','--',url],l=>{
    if(l.startsWith('DF|'))file=l.slice(3);else if(l.startsWith('DI|'))info=l.slice(3)
    else if(l.startsWith('DM|')){if(Date.now()-last>400){last=Date.now();js('ytProgress',[id,l])}}else if(l.startsWith('DP|'))js('ytProgress',[id,l])
   },(code,e)=>{let n=0;try{n=fs.statSync(file).size}catch(x){}js('ytDone',[id,code===0?file:'',n,code===0?'':this.reason(e),info])})
  }
 }
}

// ---- Musik-Tags
const tool=n=>path.join(RES,'werkzeuge',n)
function output(cmd,args,errors){return new Promise(ok=>{const p=spawn(cmd,args,{env,stdio:['ignore','pipe','pipe']}),o=[];let e='';p.stdout.on('data',d=>o.push(d));p.stderr.on('data',d=>{e+=d});p.on('error',x=>ok(errors?[-1,x.message]:Buffer.alloc(0)));p.on('close',c=>ok(errors?[c,e]:Buffer.concat(o)))})}
const SQUARE=['-an','-vf','scale=300:300:force_original_aspect_ratio=increase,crop=300:300','-frames:v','1','-c:v','mjpeg','-q:v','3','-f','image2pipe','-']
const picture=async file=>{const d=await output(tool('ffmpeg'),['-v','error','-i',file,...SQUARE]);return d.length?'data:image/jpeg;base64,'+d.toString('base64'):''}
async function tagRead(d){
 if(!exists(d.path)){js('log','Nicht mehr an diesem Ort: '+path.basename(d.path||''));return js('tagRead',[d.path||'','{}',''])}
 const info=await output(tool('ffprobe'),['-v','error','-show_format','-show_streams','-of','json',d.path])
 js('tagRead',[d.path,info.toString(),d.plain==='1'?'':await picture(d.path)])
}
async function tagWrite(d){
 const old=d.path||'/',ext=path.extname(old).slice(1).toLowerCase(),dir=path.join(os.tmpdir(),'demule-'+crypto.randomBytes(12).toString('hex'));fs.mkdirSync(dir)
 try{
  let cover='';const want=d.cover||''
  if(ext!=='opus'&&ext!=='ogg'&&want){
   let raw=want.startsWith('file:/')?want.slice(5):''
   if(/^https:/.test(want))raw=await request(want,{file:path.join(dir,'roh')}).catch(()=>'')
   if(raw){const f=path.join(dir,'cover.jpg');await output(tool('ffmpeg'),['-v','error','-y','-i',raw,'-frames:v','1','-c:v','mjpeg','-q:v','3','-f','image2','-update','1',f]);if(fs.existsSync(f))cover=f}
  }
  let meta=';FFMETADATA1\n';for(const k of ['title','artist','album','album_artist','date','genre','track'])if(d[k])meta+=k+'='+nfc(d[k]).replace(/([=;#\\])/g,'\\$1').replace(/\n/g,' ')+'\n'
  const sheet=path.join(dir,'tags.txt'),out=path.join(dir,'neu.'+ext);fs.writeFileSync(sheet,meta)
  const a=['-v','error','-y','-i',old,...(cover?['-i',cover]:[]),'-f','ffmetadata','-i',sheet,...(cover?['-map','0:a','-map','1:v','-c','copy','-disposition:v','attached_pic','-metadata:s:v','title=Album cover','-metadata:s:v','comment=Cover (front)']:['-map',d.keep==='1'?'0':'0:a','-c','copy'])]
  if(ext==='mp3')a.push('-id3v2_version','3')
  const at=cover?2:1;a.push('-map_metadata',String(at));if(ext==='opus'||ext==='ogg')a.push('-map_metadata:s:a:0',at+':g')
  const [code,err]=await output(tool('ffmpeg'),[...a,out],true)
  if(code!==0||!fs.existsSync(out))return js('tagDone',[d.id||'',old,0,err.slice(0,200)])
  const home=path.dirname(old),name=d.name||path.basename(old,path.extname(old));let to=path.join(home,name+'.'+ext)
  for(let n=2;to!==old&&to.toLowerCase()!==old.toLowerCase()&&fs.existsSync(to);n++)to=path.join(home,name+' ('+n+').'+ext)
  // Erst vollständig daneben legen, dann tauschen
  const near=path.join(home,'.demule-'+crypto.randomBytes(6).toString('hex'));fs.copyFileSync(out,near);fs.renameSync(near,old);if(to!==old)fs.renameSync(old,to)
  js('tagDone',[d.id||'',to,fs.statSync(to).size,''])
 }catch(e){js('tagDone',[d.id||'',old,0,e.message])}finally{try{wipe(dir)}catch(e){}}
}

// ---- Fenster
let win,splash,busy=0,closing=false,clipTimer=0,clipText=''
function js(fn,value){if(closing)return;if(view.on)return order('ui',{fn,value:value===undefined?null:value});if(win&&!closing&&!win.isDestroyed())win.webContents.executeJavaScript('typeof '+fn+'==="function"&&void '+fn+'('+JSON.stringify(value===undefined?null:value).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+')').catch(()=>{})}
const say=t=>js('log',t)
// Fenster mit eingebautem Browser: Chromium Legacy zeigt Oberfläche und Webseiten gemeinsam
const view={on:false,process:null,alive:false,
 start(){
  const from=path.join(RES,'fenster'),to=path.join(BASE,'browser/fenster');mkdirs(to)
  for(const f of fs.readdirSync(from)){const a=path.join(from,f),b=path.join(to,f);let same=false;try{same=fs.statSync(b).size===fs.statSync(a).size&&fs.readFileSync(a).equals(fs.readFileSync(b))}catch(e){}if(!same)fs.writeFileSync(b,fs.readFileSync(a))}
  fs.writeFileSync(path.join(to,'config.js'),'const DEMULE='+JSON.stringify({port:bridgePort,token:TOKEN,cnl:CNL,style:prefs.frame||'xp',bau:app.getVersion()}),{mode:0o600})
  // Chromiums Hinweis „läuft im Hintergrund weiter“ gehört nicht zu deMule
  const state=path.join(BASE,'browser/deMule/Local State');let ls={};try{ls=JSON.parse(text(state))||{}}catch(e){}
  ls.apps=Object.assign({},ls.apps,{'notify-when-apps-keep-chrome-alive':false});try{put(state,JSON.stringify(ls),0o600)}catch(e){}
  this.on=true;this.alive=false
  const p=launchChromium(path.join(BASE,'browser/deMule'),['--disable-features=ChromeAppsDeprecation,Translate,MediaRouter,IntensiveWakeUpThrottling','--silent-launch','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--load-and-launch-app='+to]);this.process=p
  const over=e=>{if(this.process!==p)return;this.process=null;if(closing)return;if(this.alive)finish();else this.fail(e&&e.message||'beendet')}
  p.on('exit',()=>over());p.on('error',over);this.timer=setTimeout(()=>{if(!this.alive&&!closing)this.fail('keine Antwort')},45000)
 },
 ready(){if(this.alive)return;this.alive=true;clearTimeout(this.timer);if(splash)splash.destroy();splash=null;if(app.dock)app.dock.hide();order('ui',{fn:'vorn'});setTimeout(()=>this.dock(),15000)},
 // Chromium legt für das Fenster ein zweites Dock-Symbol an. Es gehört zu einer kleinen Hilfs-App, die kein Symbol braucht (gilt ab dem nächsten Start)
 dock(){
  for(const d of ['Chromium Apps.localized','Chrome Apps.localized']){
   const a=path.join(HOME,'Applications',d,'deMule.app'),f=path.join(a,'Contents/Info');if(!fs.existsSync(f+'.plist'))continue
   execFile('/usr/bin/defaults',['read',f,'LSUIElement'],(e,t)=>{if(!e&&/^1/.test(t))return;execFile('/usr/bin/defaults',['write',f,'LSUIElement','-bool','true'],e=>{if(e)return;execFile('/bin/chmod',['644',f+'.plist'],()=>execFile('/usr/bin/codesign',['-f','-s','-',a],()=>execFile('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister',['-f',a],()=>0)))})})
  }
 },
 // Notfall: dann wenigstens die Oberfläche im alten Fenster zeigen
 fail(why){if(!this.on)return;this.on=false;this.note=why;lines.ui=[];clearTimeout(this.timer);const p=this.process;this.process=null;if(p)p.kill();if(app.dock)app.dock.show();show()}
}
function nearest(p){if((p||'')[0]!=='/')return '';while(p!=='/'&&p!==HOME){if(fs.existsSync(p))return fs.statSync(p).isDirectory()?p:path.dirname(p);p=path.dirname(p)}return ''}
const STORES=['verlauf','statistik','protokoll','videos'],storeFile=n=>STORES.includes(n)?path.join(BASE,n+'.json'):''
// Dialoge gehören zum Kern; ohne eigenes Fenster müssen sie nach vorn geholt werden
const owner=()=>{if(win)return [win];app.focus();return []}
const open=o=>new Promise(ok=>dialog.showOpenDialog(...owner(),o,f=>ok(f||[])))
const actions={
 load(){
  if(view.on)view.ready();else if(view.note)setTimeout(()=>say('Der eingebaute Browser startet hier nicht ('+view.note+'). Die Seiten öffnen sich darum in einem eigenen Fenster.'),1500)
  const saved={settings:prefs.settings||'{}'};for(const n of STORES){const t=text(storeFile(n));if(t)saved[n]=t}
  js('restore',saved);if(!view.on)js('blockerState',{lists:1,text:prefs.blocker===false?'Werbeblocker ist aus.':'Werbeblocker ist scharf (uBlock Origin).'});motor.start()
 },
 save(d){pref('settings',d.settings||'{}')},
 async jd(d){let a;try{a=JSON.parse(d.params||'[]')}catch(e){return js('jdReply',[d.id,false,'Ungültige Anfrage'])}try{const [ok,t]=await motor.get(d.path||'',a);js('jdReply',[d.id,ok,t])}catch(e){js('jdReply',[d.id,false,e.message])}},
 motor(){motor.restart()},quiet(d){motor.quiet=d.on==='1'},
 store(d){const f=storeFile(d.name);if(f)put(f,d.text||'')},
 web(d){if(view.on){if(d.cmd==='blocker')pref('blocker',d.on!=='0');return}browser.command(d)},behaelter(d){js('container',[String(d.name),String(d.data)])},youtube(d){youtube.command(d)},
 async fetch(d){let t='';try{const u=new URL(d.url);if(['api.deezer.com','itunes.apple.com','musicbrainz.org','api.themoviedb.org','www.youtube.com'].includes(u.hostname))t=(await request(d.url,{timeout:18000})).toString()}catch(e){}js('fetched',[d.id,t])},
 tag:tagWrite,tagread:tagRead,
 async cover(){const [f]=await open({properties:['openFile'],filters:[{name:'Bilder',extensions:['jpg','jpeg','png','webp','gif','bmp','tif','tiff']}]});if(f)js('coverPicked',[f,await picture(f)])},
 unpacked(d){
  const since=Number(d.since||0)-5000,archives=new Set((d.files||'').split('\n').map(nfc));let list=[];try{list=fs.readdirSync(d.path).filter(n=>n[0]!=='.')}catch(e){}
  const fresh=list.map(nfc).filter(n=>{if(archives.has(n))return false;try{const s=fs.statSync(path.join(d.path,n));return Math.max(s.birthtimeMs,s.ctimeMs)>since}catch(e){return false}}),dirs=fresh.filter(n=>fs.statSync(path.join(d.path,n)).isDirectory())
  js('unpackedTo',[d.id||'',dirs.length===1&&fresh.length===1?path.join(d.path,dirs[0]):d.path,fresh.sort()])
 },
 check(d){js('checked',(d.paths||'').split('\n').filter(exists))},
 platz(d){
  const l=(d.paths||'').split('\n'),da=l.map(p=>{while(p&&p!=='/'&&!exists(p))p=path.dirname(p);return p||'/'})
  Promise.all(da.map(p=>new Promise(ok=>execFile('/bin/df',['-kP',p],(e,t)=>{const m=String(t||'').trim().split('\n').pop().match(/\s(\d+)\s+\d+\s+(-?\d+)\s+\d+%\s+(.+)$/);ok(!e&&m?{frei:Math.max(0,+m[2])*1024,platte:m[3]}:null)})))).then(x=>js('platzIst',x))
 },
 melde(d){const {Notification}=require('electron');if(!Notification||!Notification.isSupported())return;const n=new Notification({title:d.title||'deMule',body:d.text||'',silent:false});n.on('click',()=>actions.front());n.show();actions.letzte=n},
 energie(d){
  if(process.env.DEMULE_STILL)return say('Test: '+d.was)
  if(d.was==='schlaf')execFile('/usr/bin/pmset',['sleepnow'],e=>{if(e)say('Schlafen legen hat nicht geklappt: '+e.message)})
  if(d.was==='aus')execFile('/usr/bin/osascript',['-e','tell application "System Events" to shut down'],e=>{if(e)say('Ausschalten hat nicht geklappt: '+e.message)})
 },
 ton(d){if(/^\w+$/.test(d.name||'')&&!process.env.DEMULE_STILL)execFile('/usr/bin/afplay',['-v','0.6','/System/Library/Sounds/'+d.name+'.aiff'],()=>0)},
 schau(d){const seit=Number(d.seit)||Date.now(),l=[];for(const o of new Set([path.join(HOME,'Downloads'),d.dir||'']))if(o)try{for(const n of fs.readdirSync(o))if(/\.(dlc|ccf|rsdf)$/i.test(n)&&n[0]!=='.'){const s=fs.statSync(path.join(o,n)),t=Math.max(s.mtimeMs,s.ctimeMs,s.birthtimeMs);if(s.isFile()&&s.size>0&&s.size<5e6&&t>seit)l.push([path.join(o,n),t])}}catch(e){}if(l.length)js('schauGefunden',l)},
 containerlesen(d){if(/\.(dlc|ccf|rsdf)$/i.test(d.path||'')&&exists(d.path))js('container',[path.basename(d.path),fs.readFileSync(d.path).toString('base64')])},
 klein(d){if(!win)return;if(d.on==='1'){this.gross=win.getBounds();const a=require('electron').screen.getDisplayMatching(this.gross).workArea;win.setMinimumSize(200,60);win.setBounds({width:270,height:68,x:a.x+a.width-286,y:a.y+a.height-84});win.setAlwaysOnTop(true)}else{win.setAlwaysOnTop(false);if(this.gross)win.setBounds(this.gross);win.setMinimumSize(856,440)}},
 async import(){for(const f of await open({properties:['openFile','multiSelections'],filters:[{name:'Skripte',extensions:['json','js','txt']}]}))js('scriptFile',[path.basename(f),text(f)||''])},
 export(d){dialog.showSaveDialog(...owner(),{defaultPath:d.name||'deMule.txt'},f=>{if(!f)return;try{put(f,d.text||'');say('Gespeichert: '+path.basename(f))}catch(e){say('Speichern hat nicht geklappt: '+e.message)}})},
 launch(d){
  if(exists(d.path))return shell.openItem(d.path)
  // Halbe Datei schon ansehen: Verweis mit richtiger Endung, damit das passende Programm aufgeht
  if(exists(d.path+'.part')){const f=path.join(BASE,'vorschau',path.basename(d.path));try{wipe(path.dirname(f));mkdirs(path.dirname(f));fs.symlinkSync(d.path+'.part',f);return shell.openItem(f)}catch(e){}}
  say('Die Datei gibt es noch nicht oder sie wurde verschoben.')
 },
 busy(d){busy=Number(d.n)||0},frame(d){if(['xp','vista','platinum','aqua'].includes(d.style))pref('frame',d.style)},
 files(d){let l=[];try{l=fs.readdirSync(d.path).filter(n=>n[0]!=='.').map(nfc).sort(new Intl.Collator('de',{numeric:true}).compare)}catch(e){}js('fileList',l)},
 reveal(d){exists(d.path)?shell.showItemInFolder(d.path):say('Die Datei gibt es noch nicht oder sie wurde verschoben.')},
 folder(d){const p=nearest(d.path);p?shell.openItem(p):say('Diesen Ordner gibt es nicht mehr.')},
 trash(d){if(exists(d.path))shell.moveItemToTrash(d.path)},
 copy(d){clipText=d.text||'';clipboard.writeText(clipText)},
 open(d){if(/^https?:\/\//i.test(d.url||''))browser.open(d.url)},
 async choose(d){const [f]=await open({properties:['openDirectory','createDirectory'],buttonLabel:'Auswählen'});if(f)js('chosen',[d.tag||'',f])},
 async container(){for(const f of await open({properties:['openFile','multiSelections'],filters:[{name:'Container',extensions:['dlc','ccf','rsdf']}]}))js('container',[path.basename(f),fs.readFileSync(f).toString('base64')])},
 clipboard(d){clearInterval(clipTimer);if(d.on!=='1')return;clipText=clipboard.readText();clipTimer=setInterval(()=>{const t=clipboard.readText();if(t===clipText)return;clipText=t;if(t.length<5e5&&/https?:\/\//.test(t))js('copied',t)},1000)},
 front(){if(view.on)return order('ui',{fn:'vorn'});if(win.isMinimized())win.restore();win.show();win.focus();if(app.focus)app.focus()},
 weg(){if(win)win.hide()},
 close(){quit()},min(){win.minimize()},zoom(){win.isMaximized()?win.unmaximize():win.maximize()}
}
function handle(d){if(!d||!Object.prototype.hasOwnProperty.call(actions,d.action))return;Promise.resolve().then(()=>actions[d.action](d)).catch(x=>say('Das hat nicht geklappt: '+x.message))}
ipcMain.on('app',(e,d)=>{if(win&&e.sender===win.webContents)handle(d)})

async function quit(){
 if(closing)return
 if(busy>0&&!process.env.DEMULE_STILL&&dialog.showMessageBox(...owner(),{type:'question',message:'deMule beenden?',detail:'Laufende Downloads werden angehalten und gehen beim nächsten Start weiter.',buttons:['Weiterlaufen lassen','Beenden'],defaultId:0,cancelId:0})===0)return
 finish()
}
async function finish(){
 if(closing)return;closing=true;if(win)win.hide();if(splash)splash.destroy();youtube.stopAll()
 const offen=[view.process,browser.process,youtube.login,youtube.quiet].filter(Boolean);if(view.on&&view.process){order('ui',{fn:'zumachen'});await wait(500)}
 for(const p of offen)p.kill()
 clearInterval(clipTimer);await motor.stop();for(const p of offen)if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL');app.exit(0)
}
function show(){
 win=new BrowserWindow({width:1024,height:738,minWidth:856,minHeight:440,frame:false,show:false,title:'deMule',backgroundColor:'#ece9d8',webPreferences:{nodeIntegration:false,contextIsolation:false,preload:path.join(__dirname,'preload.js'),backgroundThrottling:false}})
 win.on('close',e=>{if(!closing){e.preventDefault();quit()}})
 win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.on('new-window',e=>e.preventDefault())
 const probe=path.join(__dirname,'pruefung.js');if(fs.existsSync(probe))require(probe)({win,app})
 win.loadFile(path.join(__dirname,'index.html'),{query:{style:prefs.frame||'xp'}})
 win.once('ready-to-show',()=>{if(splash)splash.destroy();splash=null;if(!closing)win.show()})
}
// Der Eselkopf oben in der Menüleiste
let kopf=null
function eselkopf(){
 const f=path.join(RES,'kopf.png');if(!fs.existsSync(f))return
 try{kopf=new Tray(f)}catch(e){return}
 kopf.setToolTip('deMule');kopf.on('click',()=>actions.front())
 kopf.on('right-click',()=>kopf.popUpContextMenu(Menu.buildFromTemplate([{label:'deMule öffnen',click:()=>actions.front()},{label:'Mini-Esel',click:()=>{actions.front();js('mini',true)}},{label:'Ausblenden',click:()=>view.on?order('ui',{fn:'verstecken'}):win.hide()},{type:'separator'},{label:'Beenden',click:quit}])))
}
function greet(){
 const logo=path.join(RES,'logo.png');if(!fs.existsSync(logo))return
 const s=require('electron').nativeImage.createFromPath(logo).getSize(),h=Math.round(330*s.height/s.width)
 splash=new BrowserWindow({width:330,height:h,frame:false,transparent:true,hasShadow:false,resizable:false,alwaysOnTop:true,skipTaskbar:true})
 splash.loadURL('data:text/html,'+encodeURIComponent('<style>html,body{margin:0;overflow:hidden;background:transparent}img{width:330px;animation:a .35s}@keyframes a{from{opacity:0}}</style><img src="data:image/png;base64,'+fs.readFileSync(logo).toString('base64')+'">'))
}
if(!app.requestSingleInstanceLock())app.exit(0)
app.on('second-instance',()=>actions.front());app.on('activate',()=>{if(view.alive&&view.on)actions.front();else if(win&&!closing)win.show()})
app.on('before-quit',e=>{if(!closing){e.preventDefault();quit()}});app.on('window-all-closed',()=>{})
app.on('ready',()=>{
 eselkopf()
 powerSaveBlocker.start('prevent-app-suspension')
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'deMule',submenu:[{label:'deMule ausblenden',role:'hide'},{type:'separator'},{label:'Beenden',accelerator:'CmdOrCtrl+Q',click:quit}]},{label:'Bearbeiten',submenu:[{label:'Rückgängig',role:'undo'},{type:'separator'},{label:'Ausschneiden',role:'cut'},{label:'Kopieren',role:'copy'},{label:'Einfügen',role:'paste'},{label:'Alles auswählen',accelerator:'CmdOrCtrl+A',click:()=>js('selectEverything',null)}]}]))
 bridge.listen(0,'127.0.0.1',()=>{bridgePort=bridge.address().port;greet();fs.existsSync(path.join(RES,'fenster'))?view.start():show()})
})
