(async()=>{
 const say=(...a)=>send('testlog',{text:a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')}),ok=(n,c,x='')=>say(c?'OK':'FEHLER',n,x)
 const until=async(f,s=60)=>{for(let i=0;i<s*4;i++){try{if(await f())return true}catch{}await wait(250)}return false}
 window.onerror=m=>say('FEHLER JS',String(m));window.onunhandledrejection=e=>say('FEHLER Promise',String(e.reason))
 try{
 const t=Date.now();ok('Motor bereit',await until(()=>ready,240),Math.round((Date.now()-t)/1000)+' s')
 await wait(3000)
 if(PHASE===2){
  ok('Liste nach Neustart noch da',await until(()=>downloads.links.length===3,20),downloads.links.map(l=>[l.name,l.bytesLoaded,l.finished]))
  await goAll();ok('weitergeladen',await until(()=>downloads.links.filter(l=>l.finished).length===3,60),downloads.links.map(l=>[l.name,l.status]))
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
 grabber.select([]);await confirmLinks(true)
 ok('läuft',await until(()=>downloads.links.filter(l=>l.running&&l.bytesLoaded>0).length>=3,40),dlState)
 const one=downloads.links.find(l=>l.name==='Mein.Film.part1.rar');downloads.reveal('l'+one.uuid);await hold()
 ok('Auswahl pausiert, Rest läuft',await until(()=>{const a=downloads.links.find(l=>l.uuid===one.uuid);return !a.running&&!a.enabled&&!a.finished&&downloads.links.some(l=>l.running)},25),downloads.links.map(l=>[l.name,!!l.running,!!l.enabled,l.bytesLoaded]))
 downloads.reveal('l'+one.uuid);await start();ok('Auswahl fortgesetzt',await until(()=>downloads.links.find(l=>l.uuid===one.uuid).running,20))
 downloads.select([]);stop();ok('Stopp',await until(()=>!downloads.links.some(l=>l.running),15),dlState)
 const gone=downloads.links.find(l=>l.name==='Noch.Einer.mkv');downloads.reveal('l'+gone.uuid);removeDownloads();await until(()=>$('ask').open,5);$('ask').querySelector('.right button').click();ok('entfernt',await until(()=>downloads.links.length===3,10))
 show(9);ok('Einstellungen',await until(()=>document.querySelectorAll('#page .opt').length>20,15),document.querySelectorAll('#page .opt').length)
 const n=[...document.querySelectorAll('#page .opt')].find(o=>o.textContent.startsWith('Gleichzeitige Downloads')).querySelector('input');n.value=5;n.onchange();ok('gespeichert',await until(async()=>await jd('/config/get',GENERAL,null,'MaxSimultaneDownloads')===5,8))
 const pw=[...document.querySelectorAll('#page .opt')].find(o=>o.textContent.startsWith('Passwortliste')).querySelector('textarea');pw.value='eins\nzwei';pw.onchange();ok('Passwortliste',await until(async()=>JSON.stringify(await jd('/config/get',UNPACK,UNPACKCFG,'PasswordList'))==='["eins","zwei"]',8),await jd('/config/get',UNPACK,UNPACKCFG,'PasswordList'))
 const s=document.querySelector('#page input[placeholder^=Suchen]');s.value='proxy';s.oninput();await until(()=>/Treffer/.test(s.nextSibling.textContent),10);say('Suche:',s.nextSibling.firstChild?.textContent||'');await wait(500);say('BILD optionen');await wait(2500)
 say('Enums',(await query('.*(IfFileExistsAction|AutoStartDownloadOption|CleanupAfterDownloadAction)$',false)).map(x=>[x.key,x.enumOptions]))
 show(2);await wait(1500);const f=[...document.querySelectorAll('#page input')];f[0].value='deepbrid.com';f[0].oninput();f[2].value='falscherkey';[...document.querySelectorAll('#page fieldset button')][0].click()
 ok('Konto geprüft',await until(async()=>(await accounts()).some(a=>a.errorString),25),(await accounts()).map(a=>[a.hostname,a.errorString]));await wait(2500);say('BILD konten');await wait(2500)
 for(const a of await accounts())await jd('/accountsV2/removeAccounts',[a.uuid])
 await container(['test.dlc',DLC]);ok('DLC',await until(()=>grabber.links.length>=3,40),grabber.links.map(l=>l.name));await jd('/linkgrabberv2/clearList')
 say('Dialogtyp',await jd('/dialogs/getTypeInfo','org.jdownloader.extensions.extraction.ExtractPasswordDialogInterface').catch(e=>e.message))
 await goAll();await until(()=>downloads.links.some(l=>l.running),15);await wait(1500)
 say('Meldungen:\n'+[...$('log').children].map(x=>x.textContent).join('\n'))
 send('close')
 }catch(e){say('FEHLER Ablauf',String(e),e.stack||'');send('close')}
})()
