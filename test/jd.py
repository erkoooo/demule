# Versuch: JDownloader unsichtbar starten und komplett über die lokale Schnittstelle steuern
import json,os,subprocess,time,urllib.request,urllib.parse,pathlib,sys,hashlib
jd=pathlib.Path('jd').resolve();out=pathlib.Path('out').resolve();cfg=jd/'cfg';cfg.mkdir(parents=True,exist_ok=True);out.mkdir(exist_ok=True)
API='http://127.0.0.1:3128';T0=time.time()
def say(*a):print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
(cfg/'org.jdownloader.api.RemoteAPIConfig.json').write_text(json.dumps({'deprecatedapienabled':True,'deprecatedapiport':3128,'deprecatedapilocalhostonly':True,'headlessmyjdownloadermandatory':False}))
(cfg/'language.json').write_text('"de"')
(cfg/'org.jdownloader.settings.GeneralSettings.json').write_text(json.dumps({'defaultdownloadfolder':str(out/'dl')}))
def get(p,*a,timeout=20):
    q='?'+'&'.join(urllib.parse.quote(json.dumps(x)) for x in a) if a else ''
    with urllib.request.urlopen(API+p+q,timeout=timeout) as r:return r.read().decode()
def call(p,*a):
    try:return json.loads(get(p,*a)).get('data')
    except urllib.error.HTTPError as e:say('FEHLER',p,e.code,e.read().decode()[:300])
    except Exception as e:say('FEHLER',p,repr(e))
java=os.environ.get('JAVA','java');log=open(out/'jd.log','w');proc=None
def up():
    try:get('/help',timeout=3);return True
    except Exception:return False
ok=False
while time.time()-T0<420:
    if proc is None or proc.poll() is not None:
        if proc:say('JDownloader beendet mit',proc.returncode,'- starte neu')
        proc=subprocess.Popen([java,'-Djava.awt.headless=true','-jar',str(jd/'JDownloader.jar'),'-norestart'],cwd=jd,stdin=subprocess.DEVNULL,stdout=log,stderr=log)
    if up():ok=True;break
    time.sleep(3)
say('Schnittstelle erreichbar:',ok)
if not ok:sys.exit(1)
(out/'help.txt').write_text(get('/help'))
time.sleep(10)
say('Version',call('/jd/version'),call('/jd/getCoreRevision'))
h=call('/accountsV2/listPremiumHoster') or [];say('Hoster mit Konto:',len(h),{k:[x for x in h if k in x.lower()] for k in('deepbrid','linksnappy','ddownload','rapidgator')})

def post(p,*a):
    for body in ({'params':[json.dumps(x) for x in a]},{'params':list(a)},{'url':p,'params':[json.dumps(x) for x in a],'rid':1,'apiVer':1}):
        try:
            r=urllib.request.Request(API+p,json.dumps(body).encode(),{'Content-Type':'application/json; charset=utf-8'});say('POST ok',list(body),type(body['params'][0]).__name__,urllib.request.urlopen(r,timeout=10).read()[:150])
        except Exception as e:say('POST nein',list(body),type(body['params'][0]).__name__,getattr(e,'read',lambda:repr(e))()[:200])
post('/linkgrabberv2/queryPackages',{'maxResults':-1,'startAt':0,'saveTo':True})
B='http://127.0.0.1:8123/'
big='\n'.join(B+f'Serie.S01E{i:04d}.'+'x'*60+'.part1.rar' for i in range(900));say('großer GET',len(big),call('/linkgrabberv2/addLinks',{'links':big,'autostart':False}))
time.sleep(8)
Q={'bytesTotal':True,'availability':True,'url':True,'host':True,'enabled':True,'priority':True,'status':True,'comment':True,'variantName':True,'variants':True,'maxResults':-1,'startAt':0}
PQ={'childCount':True,'bytesTotal':True,'saveTo':True,'hosts':True,'enabled':True,'priority':True,'availableOnlineCount':True,'availableOfflineCount':True,'status':True,'maxResults':-1,'startAt':0}
t=time.time();say('Links',len(call('/linkgrabberv2/queryLinks',Q) or []),'in',round(time.time()-t,2),'s');call('/linkgrabberv2/clearList')
call('/linkgrabberv2/addLinks',{'links':B+'Mein.Film.part1.rar\n'+B+'Mein.Film.part2.rar\n'+B+'Anderer.Film.rar\n'+B+'fehlt/Weg.rar\nhttp://127.0.0.1:1/Tot.rar\nhttps://www.youtube.com/watch?v=jNQXAC9IVRw','autostart':False})
time.sleep(14);L=call('/linkgrabberv2/queryLinks',Q);P=call('/linkgrabberv2/queryPackages',PQ);say('L',json.dumps(L,ensure_ascii=False)[:2500]);say('P',json.dumps(P,ensure_ascii=False)[:1800])
ids=[p['uuid'] for p in P];say('nach oben 0',call('/linkgrabberv2/movePackages',[ids[-1]],0),[p['name'] for p in call('/linkgrabberv2/queryPackages',PQ)])
say('prio',call('/linkgrabberv2/setPriority','HIGHEST',[],[ids[0]]))
call('/linkgrabberv2/moveToDownloadlist',[],ids);call('/downloadcontroller/start')
D={'bytesLoaded':True,'bytesTotal':True,'speed':True,'eta':True,'status':True,'extractionStatus':True,'advancedStatus':True,'running':True,'finished':True,'enabled':True,'skipped':True,'priority':True,'host':True,'url':True,'maxResults':-1,'startAt':0}
DP={k:True for k in('bytesLoaded','bytesTotal','childCount','enabled','eta','finished','hosts','priority','running','saveTo','speed','status')};DP.update(maxResults=-1,startAt=0)
for i in range(7):
    time.sleep(4);say('D',json.dumps([{k:v for k,v in x.items() if k not in('url','uuid','packageUUID','advancedStatus')} for x in call('/downloadsV2/queryLinks',D)],ensure_ascii=False)[:1500])
    if i==0:
        x=call('/downloadsV2/queryLinks',D)[0];say('aus',call('/downloadsV2/setEnabled',False,[x['uuid']],[]));say('pause',call('/downloadcontroller/pause',True),call('/downloadcontroller/getCurrentState'),call('/downloadcontroller/pause',False))
    if i==2:say('an',call('/downloadsV2/setEnabled',True,[x['uuid']],[]),'force',call('/downloadsV2/forceDownload',[x['uuid']],[]))
say('DP',json.dumps(call('/downloadsV2/queryPackages',DP),ensure_ascii=False)[:1500])
say('advanced',json.dumps((call('/downloadsV2/queryLinks',D) or [{}])[0],ensure_ascii=False)[:800])
for m in('DELETE_FINISHED',):say('cleanup',call('/downloadsV2/cleanup',[],[],m,'REMOVE_LINKS_ONLY','ALL'))
say('übrig',[x['name'] for x in call('/downloadsV2/queryLinks',D)])
say('mit Datei',call('/downloadsV2/cleanup',[x['uuid'] for x in call('/downloadsV2/queryLinks',D)],[],'DELETE_ALL','REMOVE_LINKS_AND_RECYCLE_FILES','SELECTED'),len(call('/downloadsV2/queryLinks',D)))
say('Dialoge',call('/dialogs/list'),[call('/dialogs/get',i,False,True) for i in call('/dialogs/list') or []])
for h in('deepbrid.com','linksnappy.com'):
    say('Konto',h,call('/accountsV2/addAccount',h,'niemand','falsch'))
time.sleep(12);say('Konten',json.dumps(call('/accountsV2/listAccounts',{'userName':True,'validUntil':True,'trafficLeft':True,'trafficMax':True,'enabled':True,'valid':True,'error':True,'maxResults':-1,'startAt':0}),ensure_ascii=False))
AQ={'configInterface':'','pattern':'.*(MaxSimultaneDownloads|DeleteArchiveFilesAfterExtractionAction|extraction.*(Enabled|PasswordList)|CleanupAfterDownloadAction).*','includeExtensions':True,'docs':True,'values':True,'defaultValues':True,'enumInfo':True}
say('config',json.dumps(call('/config/query',AQ),ensure_ascii=False)[:3000])
say('set',call('/config/set','org.jdownloader.settings.GeneralSettings',None,'MaxSimultaneDownloads',5),call('/config/get','org.jdownloader.settings.GeneralSettings',None,'MaxSimultaneDownloads'))
say('Extraktion',call('/extraction/getQueue'),'Update',call('/update/isUpdateAvailable'))
t=time.time();say('exit',call('/system/exitJD'))
try:proc.wait(25);say('sauber beendet nach',round(time.time()-t,1),'s')
except Exception:say('beendet sich nicht');proc.kill()
