(async()=>{
 const say=(...a)=>send('testlog',{text:a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')}),ok=(n,c,x='')=>say(c?'OK':'FEHLER',n,x)
 const until=async(f,s=60)=>{for(let i=0;i<s*4;i++){try{if(await f())return true}catch{}await wait(250)}return false}
 window.onerror=m=>say('FEHLER JS',String(m));window.onunhandledrejection=e=>say('FEHLER Promise',String(e.reason))
 try{
 const t=Date.now();ok('Motor bereit',await until(()=>ready,240),Math.round((Date.now()-t)/1000)+' s')
 await wait(3000)
 if(PHASE===2){
  ok('Liste nach Neustart noch da',await until(()=>downloads.links.length>=4,20),downloads.links.map(l=>[l.name,l.bytesLoaded,l.finished]))
  await goAll();ok('weitergeladen',await until(()=>downloads.links.every(l=>l.finished),60),downloads.links.map(l=>[l.name,l.status]))
  show(3);await wait(3500);say('BILD transfers');await wait(2500)
  await clearDone();ok('aufgeräumt',await until(()=>downloads.links.length===0,10))
  send('close');return
 }
 const B='http://127.0.0.1:8123/'
 addLinks(B+'Mein.Film.part1.rar '+B+'Mein.Film.part2.rar\n'+B+'Anderer.Film.rar\n'+B+'Noch.Einer.mkv');$('autostart').checked=false;await beginJobs()
 ok('Linksammler',await until(()=>grabber.links.length===4&&grabber.links.every(l=>l.availability==='ONLINE'),40),grabber.packages.map(p=>[p.name,p.childCount]))
 await wait(1500);say('BILD linksammler');await wait(2500)
 const film=grabber.packages.find(p=>p.name==='Mein.Film');grabber.reveal('l'+grabber.links.find(l=>l.packageUUID===film.uuid).uuid)
 const prow=grabber.rows.get('p'+film.uuid);grabber.select([prow]);const [,gp]=grabber.ids();await jd('/linkgrabberv2/setPriority','HIGHEST',[],gp)
 ok('Priorität',await until(()=>grabber.packages.find(p=>p.name==='Mein.Film').priority==='HIGHEST',10))
 const last=grabber.packages.at(-1).uuid;await jd('/linkgrabberv2/movePackages',[last],0);ok('nach oben',await until(()=>grabber.packages[0].uuid===last,10))
 settings.dirVideo=folder+'/Videos';ok('Ordner nach Art',await until(()=>grabber.packages.find(p=>p.name==='Noch.Einer').saveTo.endsWith('/Videos/Noch.Einer'),12),grabber.packages.map(p=>p.saveTo));
 grabber.select([]);await confirmLinks(true)
 ok('läuft',await until(()=>downloads.links.filter(l=>l.running&&l.bytesLoaded>0).length>=3,40),dlState)
 const one=downloads.links.find(l=>l.name==='Mein.Film.part1.rar');downloads.reveal('l'+one.uuid);await hold()
 ok('Auswahl pausiert, Rest läuft',await until(()=>{const a=downloads.links.find(l=>l.uuid===one.uuid);return !a.running&&!a.enabled&&!a.finished&&downloads.links.some(l=>l.running)},25),downloads.links.map(l=>[l.name,!!l.running,!!l.enabled,l.bytesLoaded]))
 downloads.reveal('l'+one.uuid);await start();ok('Auswahl fortgesetzt',await until(()=>{const a=downloads.links.find(l=>l.uuid===one.uuid);return a.running||a.finished||a.bytesLoaded>one.bytesLoaded+1e6},60),downloads.links.map(l=>[l.name,!!l.running,!!l.enabled,l.bytesLoaded,l.status]))
 downloads.select([]);stop();ok('Stopp',await until(()=>!downloads.links.some(l=>l.running),15),dlState)
 // Rückgängig: kommt mit allem zurück, was schon geladen war
 {const x=downloads.links.find(l=>!l.finished&&l.bytesLoaded>0&&/^Mein/.test(l.name)),da=()=>downloads.links.find(l=>l.uuid===x.uuid);downloads.reveal('l'+x.uuid);removeDownloads();await until(()=>$('ask').open,5);$('ask').querySelector('.right button').click()
  ok('entfernt, versteckt',await until(()=>!da()&&versteckt.size===1,10));await wait(2500);ok('bleibt weg',!da());await rueckgaengig();ok('zurückgeholt',await until(()=>da()?.enabled&&da().bytesLoaded>=x.bytesLoaded,10),[x.bytesLoaded,da()?.bytesLoaded])
  const p=downloads.packages.find(p=>p.uuid===x.packageUUID);downloads.select([downloads.rows.get('p'+p.uuid)]);await jd('/downloadsV2/renamePackage',p.uuid,'Neu');merke('Umbenennen',()=>jd('/downloadsV2/renamePackage',p.uuid,p.name));await until(()=>downloads.packages.some(q=>q.name==='Neu'),8);await rueckgaengig();ok('Name zurück',await until(()=>downloads.packages.some(q=>q.uuid===p.uuid&&q.name===p.name),8))}
 // Bremse
 downloads.select([]);settings.bremsTempo=200;toggleRun();await until(()=>downloads.links.some(l=>l.running),20);await wait(1500);const schnell=speed;toggleRun()
 ok('Bremse an',await until(async()=>settings.bremse?.alt&&await jd('/config/get',GENERAL,null,'DownloadSpeedLimitEnabled')===true,8));await wait(14000);ok('gebremst',speed>0&&speed<200*1024*1.3,[rate(schnell),rate(speed),$('speed').textContent])
 toggleRun();ok('2. Klick hält an',await until(()=>!downloads.links.some(l=>l.running)&&!['RUNNING','PAUSE'].includes(dlState),20),dlState);await wait(1500)
 toggleRun();ok('3. Klick lädt normal',await until(()=>!settings.bremse&&downloads.links.some(l=>l.running)||downloads.links.every(l=>l.finished),20));ok('Limit wieder wie vorher',await until(async()=>await jd('/config/get',GENERAL,null,'DownloadSpeedLimitEnabled')===false,8))
 stop();await until(()=>!downloads.links.some(l=>l.running),15)
 // Platz
 {const f=new Promise(r=>{platzFragen.push(r);send('platz',{paths:folder+'/gibt/es/nicht\n/'})});const x=await Promise.race([f,wait(8000)]);ok('freier Platz',x?.[0]?.frei>1e6&&x[1]?.platte==='/',x)
  const v={uuid:'yplatz',stage:'dl',state:'run',url:'x',title:'Riese',dir:folder,total:9e14,loaded:0,quality:''};videos.push(v);await platzPruefen();ok('Platz-Meldung',/Stall ist zu klein/.test($('esel')?.textContent||''),$('esel')?.textContent);videos.splice(videos.indexOf(v),1);show(3);await wait(500);say('BILD platz');await wait(2500)}
 // Suche
 $('count').click();$('suche').value='anderer';filterRows();ok('Suche',downloads.order.length===1&&/Anderer/.test(downloads.order[0].data.name),downloads.order.length);await wait(400);say('BILD suche');await wait(2000);sucheAuf(false);ok('Suche zu',downloads.order.length>1)
 const gone=downloads.links.find(l=>l.name==='Noch.Einer.mkv');downloads.reveal('l'+gone.uuid);removeDownloads();await until(()=>$('ask').open,5);$('ask').querySelector('.right button').click();ok('entfernt',await until(()=>downloads.links.length===3,10))
 cat='Downloads';show(9);ok('Einstellungen',await until(()=>document.querySelectorAll('#page .opt').length===12,15),document.querySelectorAll('#page .opt').length)
 const n=[...document.querySelectorAll('#page .opt')].find(o=>o.textContent.startsWith('Gleichzeitige Downloads')).querySelector('input');n.value=5;n.onchange();ok('gespeichert',await until(async()=>await jd('/config/get',GENERAL,null,'MaxSimultaneDownloads')===5,8))
 cat='Entpacken';show(9);await until(()=>document.querySelectorAll('#page .opt').length===10,10);say('BILD entpacken');await wait(2500)
 const pw=[...document.querySelectorAll('#page .opt')].find(o=>o.textContent.startsWith('Passwortliste')).querySelector('textarea');pw.value='eins\nzwei';pw.onchange();ok('Passwortliste',await until(async()=>JSON.stringify(await jd('/config/get',UNPACK,UNPACKCFG,'PasswordList'))==='["eins","zwei"]',8),await jd('/config/get',UNPACK,UNPACKCFG,'PasswordList'))
 cat='Profi';show(9);const s=document.querySelector('#page input[placeholder^=Suchen]');s.value='proxy';s.oninput();await until(()=>/Treffer/.test(s.nextSibling.textContent),10);say('Suche:',s.nextSibling.firstChild?.textContent||'');await wait(500);say('BILD optionen');await wait(2500)
 say('Enums',(await query('.*(IfFileExistsAction|AutoStartDownloadOption|CleanupAfterDownloadAction)$',false)).map(x=>[x.key,x.enumOptions]))
 show(2);await wait(1500);const f=[...document.querySelectorAll('#page fieldset input')];f[0].value='deepbrid.com';f[0].oninput();f[2].value='falscherkey';[...document.querySelectorAll('#page fieldset button')][0].click()
 ok('Konto geprüft',await until(async()=>(await accounts()).some(a=>a.errorString),25),(await accounts()).map(a=>[a.hostname,a.errorString]));await wait(2500);say('BILD konten');await wait(2500)
 for(const a of await accounts())await jd('/accountsV2/removeAccounts',[a.uuid])
 setInterval(()=>{if($('ask').open){const t=$('asktitle').textContent;say('Frage:',t,$('askbody').textContent.slice(0,170));if(/Passwort/.test(t))$('ask').querySelector('.right button:last-child').click();else $('ask').querySelector('.right button').click()}},500)
 ok('Werbeblocker geladen',await until(()=>/scharf|aufgefrischt/.test(blockerText),60),blockerText)
 show(4);await wait(window.externBrowser?25000:800);send('web',{cmd:'go',url:B+'web'});ok('Browser',await until(()=>/ergebnis/.test(current()?.title||''),25),current()?.title)
 ok('Werbeskript blockiert',/script=blockiert/.test(current()?.title||''));ok('Werbefläche weg',/ad=none/.test(current()?.title||''),blockerText);ok('Popup gesperrt',web.tabs.length===1||window.externBrowser&&web.tabs.length<=2,web.tabs.length);ok('CNL im Browser',await until(()=>grabber.links.some(l=>l.name==='Click.Load.part1.rar'),25));await jd('/linkgrabberv2/clearList')
 send('web',{cmd:'go',url:B+'behaelter.dlc'});ok('DLC im Browser',await until(()=>grabber.links.length>=3,40));await jd('/linkgrabberv2/clearList');show(4);send('web',{cmd:'go',url:'https://easylist.to/'});await wait(4000);say('BILD browser');await wait(2500)
 // Skripte einschalten: Zusatz holen, leise neu starten
 await wait(1500);cat='Skripte';show(9);await until(()=>[...document.querySelectorAll('#page button')].some(b=>/einschalten/.test(b.textContent)),10)
 const sb=[...document.querySelectorAll('#page button')].find(b=>/einschalten/.test(b.textContent));if(sb){const x=Date.now();sb.click();ok('Skripte eingeschaltet, leiser Neustart',await until(()=>!calm&&book.some(e=>/Skripte sind eingeschaltet/.test(e.x)),120),Math.round((Date.now()-x)/1000)+' s')}
 await wait(3500);ok('Motor wieder da',ready&&downloads.links.length===3);show(9);await until(()=>scripts,10);const good=[]
 for(const [t] of TRIGGER){await jd('/config/set',EVI,EVS,'Scripts',[{...STARTER,eventTrigger:t,id:1}]).catch(()=>0);const g=await jd('/config/get',EVI,EVS,'Scripts').catch(()=>0);if(g?.[0]?.eventTrigger===t)good.push(t)}ok('Auslöser',good.length===TRIGGER.length,good)
 scripts=[{...STARTER,name:'Test',enabled:true,eventTrigger:'ON_ARCHIVE_EXTRACTED',id:77,script:'writeFile("'+folder+'/skript.txt","lief "+archive.getName(),false);'}];await scriptSave('Skript gespeichert.');await wait(1500);say('Skript im Motor',await jd('/config/get',EVI,EVS,'Scripts'),await jd('/extensions/isEnabled',EVC))
 await until(async()=>!await jd('/linkgrabberv2/isCollecting')&&grabber.links.length===0,20);await jd('/linkgrabberv2/clearList');await wait(1500)
 // Entpacken in Ordner mit Release-Namen
 await jd('/config/set',UNPACK,UNPACKCFG,'SubpathEnabled',true);say('SubPath vorher',await jd('/config/get',UNPACK,UNPACKCFG,'SubPath'));await jd('/config/set',UNPACK,UNPACKCFG,'SubPath','%ARCHIVENAME%')
 await collect(B+'Mein.Release.2026.German.1080p.zip');await until(()=>grabber.links.length===1,25);grabber.select([]);await confirmLinks(true)
 setTimeout(async()=>say('Dialoge',await jd('/dialogs/list'),$('ask').open,$('asktitle').textContent,await jd('/extraction/getQueue')),9000)
 ok('entpackt, Ordner gemerkt',await until(()=>past.some(e=>e.to),60),past.map(e=>[e.name,e.to,e.inner]));await wait(9000);say('Dialoge danach',await jd('/dialogs/list'),$('ask').open);show(5);sharedPick=past.find(e=>e.to);sharedFill();await wait(600);say('BILD shared');await wait(2500)
 await collect(B+'Echtes.RAR.Probe.rar');await until(()=>grabber.links.length===1,25);grabber.select([]);await confirmLinks(true);ok('RAR entpackt',await until(()=>past.some(e=>/Echtes/.test(e.name)&&e.to),60),past.map(e=>[e.name,e.to,e.inner]))
 ok('Fertig-Meldung',await until(()=>/Echtes/.test($('esel')?.textContent||''),8),$('esel')?.textContent);show(3);await wait(400);say('BILD fertig');await wait(2500)
 await endgueltig();await collect(B+'Echtes.RAR.Probe.rar');ok('Schon geladen',await until(()=>/hattest du schon/.test($('esel')?.textContent||''),25),$('esel')?.textContent);await jd('/linkgrabberv2/clearList')
 danachSetzen('schlaf');danachScharf=true;ok('Nach dem letzten Download',await until(()=>$('ask').open&&$('asktitle').textContent==='Alles geladen',90),[dlState,downloads.links.map(l=>[l.name,kind(l)])]);if($('ask').open)[...$('ask').querySelectorAll('.right button')].pop().click();await wait(500);ok('Schlafen abgebrochen',danach==='')
 danach=''
 {await until(async()=>!await jd('/linkgrabberv2/isCollecting')&&grabber.links.length===0,20);send('schau',{dir:folder,seit:'1'});ok('Ordner im Blick',await until(()=>grabber.links.length>=3,30),grabber.links.length);await jd('/linkgrabberv2/clearList')}
 tagesSatz();mini(true);await wait(1200);ok('Mini-Esel',innerWidth<400&&innerHeight<120,[innerWidth,innerHeight]);say('BILD mini');await wait(2500);mini(false);await wait(1200);ok('wieder groß',innerWidth>800,[innerWidth,innerHeight]);cat='Allgemein';show(9);await wait(500);say('BILD allgemein');await wait(2500);show(3)
 // Ausblenden: läuft es wirklich weiter?
 {const z=tickZuletzt;let n=0,l=z;send('weg');const b=Date.now();while(Date.now()-b<15000){await wait(300);if(tickZuletzt!==l){l=tickZuletzt;n++}}say('BILD weg');ok('läuft ausgeblendet weiter',n>=6,n);await wait(1500);send('front');await wait(1500);ok('wieder da',document.visibilityState==='visible',document.visibilityState)}
 // Entpacken nach …
 {await jd('/linkgrabberv2/clearList');await wait(1500);show(3);await collect(B+'Zweites.RAR.Probe.rar');await until(()=>grabber.links.length===1,25);grabber.select([]);await confirmLinks(false);show(3)
  await until(()=>downloads.packages.some(p=>/Zweites/.test(p.name)),10);const q=()=>downloads.packages.find(p=>/Zweites/.test(p.name)),zeile=()=>downloads.select([downloads.order.find(r=>/Zweites/.test(r.data.name))]);zeile()
  say('Archiv vorher',await auspackInfo([q().uuid]));ok('Knopf da',!$('auspack').hidden);await auspackSetzen([q().uuid],folder+'/Ziel');auspackZiel.clear();ok('Ziel gemerkt',await auspackOrt(q().uuid)===folder+'/Ziel',await auspackInfo([q().uuid]))
  $('auspack').click();await wait(400);say('BILD auspack');await wait(2500);$('ctx').hidden=true
  zeile();await start();ok('dorthin entpackt',await until(()=>past.some(e=>/Zweites/.test(e.name)&&e.to.startsWith(folder+'/Ziel')),60),past.filter(e=>/Zweites/.test(e.name)).map(e=>[e.to,e.inner]))
  await auspackSetzen([q().uuid],folder+'/Ziel2');ok('nochmal woanders',await until(()=>past.some(e=>/Zweites/.test(e.name)&&e.to.startsWith(folder+'/Ziel2')),60),past.filter(e=>/Zweites/.test(e.name)).map(e=>[e.to,e.inner]))
  await auspackSetzen([q().uuid],'-');auspackZiel.clear();await auspackLesen([q().uuid]);ok('nicht entpacken',auspackZiel.get(q().uuid)==='-');await auspackSetzen([q().uuid],'',true);auspackZiel.clear();await auspackLesen([q().uuid]);ok('wie immer',auspackZiel.get(q().uuid)==='',await auspackInfo([q().uuid]))}
 // Umbenennen und Albumansicht
 {settings.umben={jahr:true};settings.tmdb='00000000000000000000000000000000';ask({title:'Paket umbenennen',input:'Film.X.1999.x264.WebRip.KLAUS94',dots:true,ok:'Umbenennen'});await wait(500);const f=document.querySelector('#askbody input:not([type=checkbox])');ok('Jahr erkannt',f.value==='Film X (1999)',f.value);const r=await tmdbSuche('Film X','1999');ok('TMDB meldet falschen Schlüssel',/Schlüssel/.test(r.fehler||''),r);say('BILD umbenennen');await wait(2500);$('ask').close();settings.umben=null;settings.tmdb=''}
 eselSagt('„Dark.S01E03“ ist fertig und ausgepackt.','Der Esel hat geliefert und steht jetzt im Flur. Karotte wäre nett.','Öffnen',()=>0);show(3);await wait(900);say('BILD esel');await wait(2500)
 // Musik-Tags mit echten Liedern
 if(typeof PROBE==='object'&&PROBE?.title)say('DEIN LINK',PROBE.title,'/',PROBE.author_name);
 for(const [title,channel,duration,album] of [...(typeof PROBE==='object'&&PROBE?.title?[[PROBE.title,PROBE.author_name,0]]:[]),['Şımarık','Tarkan - Topic',236,'Ölürüm Sana'],['Du hast','Rammstein - Topic',234,'Sehnsucht'],['Blinding Lights','The Weeknd - Topic',200,'After Hours'],['Firuze','Sezen Aksu - Topic',330,'Firuze'],['Take on Me','a-ha - Topic',225,'Hunting High and Low'],['Nilüfer','Müslüm Gürses - Topic',290],['Roller','Apache 207 - Topic',158],['Bohemian Rhapsody','Queen - Topic',355,'A Night at the Opera'],['Urlaub Strandlied Nummer Acht','Peter Lustighausen - Topic',733]]){
  const x={title,channel,duration,album};let l=await tagSearch(x,false);if(!l[0]?.sure)l=await tagSearch(x,true);const c=l.find(o=>o.sure);const t=c?await tagFinish(c,l,album):null;say('TAG',title,'=>',t?[tagText(t),t.track,t.cover?'Cover':'ohne Cover',t.from]:['kein sicherer Treffer',l.slice(0,2).map(o=>[o.artist,o.title,+o.s.toFixed(2)])])
  if(/mar/.test(title)&&t){const v={uuid:'y1',stage:'dl',state:'run',url:'x',title,path:folder+'/probe.mp3',quality:'audio',loaded:1,total:1,finishedDate:0};videos.push(v);tagWrite(v,t);ok('MP3 geschrieben',await until(()=>v.state==='done',30),v.path)
   await wait(1500);show(5);tagPick(v);ok('Tag-Editor',await until(()=>editing?.f,10),editing?.f?Object.values(editing.f).map(i=>i.value):'');await wait(600);say('BILD tags');await wait(2500);if(editing?.f){editing.f.genre.value='Türk Pop';editorSave();await wait(2500);ok('von Hand geändert',await until(()=>editing?.f?.genre.value==='Türk Pop',10),editing?.f?.genre.value||'');ok('Cover bleibt',editing.had)
    const P=v.path.replace(/[^/]+$/,'');send('tag',{id:'x',path:P+'eins.mp3',cover:'',keep:'1',name:'',title:'Lied Eins',artist:'Alt'});send('tag',{id:'x',path:P+'zwei.mp3',cover:'',keep:'1',name:'',title:'Lied Zwei',artist:'Alt'});await wait(2000)
    batchOpen([P+'eins.mp3',P+'zwei.mp3']);ok('Mehrere Tags gelesen',await until(()=>editing?.batch&&editing.f,10)&&editing.f.artist.value==='Alt');editing.f.artist.value='Neuer Interpret';editing.f.album.value='Gemeinsames Album';editing.count.checked=true;await wait(500);say('BILD mehrere');await wait(2500);batchSave();ok('Mehrere gespeichert',await until(()=>!batchRun&&editing?.batch&&editing.tags[P+'zwei.mp3']?.album==='Gemeinsames Album',15),editing?.tags)}videoDrop([v])}
 }
 ok('Klassiker unangetastet',!isOfficial({title:'Ismail YK - Bas Gaza (official new new 2007)',channel:'retroklip'})&&!isOfficial({title:'Tarkan - Şımarık (Official Video)',channel:'Tarkan'})&&isOfficial({title:'LAKEY INSPIRED - By The Pool',channel:'LAKEY INSPIRED'})&&isOfficial({title:'Şımarık',channel:'Tarkan - Topic'}))
 // YouTube
 collect('https://www.youtube.com/watch?v=dHbqvXZoWeM&');await until(()=>videos.length&&!videos[0].looking,150);say('YouTube:',videos.map(v=>[v.title,v.offline,v.comment,v.height,v.total]),book.filter(e=>/YouTube/.test(e.x)).map(e=>e.x));videoDrop([...videos])
 await container(['test.dlc',DLC]);ok('DLC',await until(()=>grabber.links.length>=3,40),grabber.links.map(l=>l.name));await jd('/linkgrabberv2/clearList')
 say('Dialogtyp',await jd('/dialogs/getTypeInfo','org.jdownloader.extensions.extraction.ExtractPasswordDialogInterface').catch(e=>e.message))
 await goAll();await until(()=>downloads.links.some(l=>l.running),15);await wait(1500)
 say('Meldungen:\n'+book.map(e=>e.x).join('\n'))
 send('close')
 }catch(e){say('FEHLER Ablauf',String(e),e.stack||'');send('close')}
})()
