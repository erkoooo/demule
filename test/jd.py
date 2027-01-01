# Versuch: JDownloader unsichtbar starten und komplett über die lokale Schnittstelle steuern
import json,os,subprocess,time,urllib.request,urllib.parse,pathlib,sys,hashlib
jd=pathlib.Path('jd').resolve();out=pathlib.Path('out').resolve();cfg=jd/'cfg';cfg.mkdir(parents=True,exist_ok=True);out.mkdir(exist_ok=True)
API='http://127.0.0.1:3128';T0=time.time()
def say(*a):print(f'[{time.time()-T0:5.0f}s]',*a,flush=True)
(cfg/'org.jdownloader.api.RemoteAPIConfig.json').write_text(json.dumps({'deprecatedapienabled':True,'deprecatedapiport':3128,'deprecatedapilocalhostonly':True,'headlessmyjdownloadermandatory':False}))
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
say('addLinks',call('/linkgrabberv2/addLinks',{'links':'http://127.0.0.1:8123/Mein.Film.part1.rar\nhttp://127.0.0.1:8123/Mein.Film.part2.rar','autostart':False,'overwritePackagizerRules':True}))
Q={'bytesTotal':True,'availability':True,'url':True,'host':True,'enabled':True,'packageUUIDs':None,'maxResults':-1,'startAt':0}
for _ in range(20):
    time.sleep(2);L=call('/linkgrabberv2/queryLinks',Q) or []
    if len(L)>=2 and not call('/linkgrabberv2/isCollecting'):break
say('Linksammler',json.dumps(L,ensure_ascii=False))
P=call('/linkgrabberv2/queryPackages',{'childCount':True,'bytesTotal':True,'availableOnlineCount':True,'maxResults':-1,'startAt':0}) or [];say('Pakete',json.dumps(P,ensure_ascii=False))
call('/linkgrabberv2/moveToDownloadlist',[x['uuid'] for x in L],[x['uuid'] for x in P]);call('/downloadcontroller/start')
D={'bytesLoaded':True,'bytesTotal':True,'speed':True,'eta':True,'status':True,'running':True,'finished':True,'enabled':True,'host':True,'maxResults':-1,'startAt':0}
def show():
    L=call('/downloadsV2/queryLinks',D) or [];say(call('/downloadcontroller/getCurrentState'),[(x['name'],x.get('bytesLoaded'),x.get('speed'),x.get('eta'),x.get('status'),x.get('finished')) for x in L]);return L
time.sleep(4);show();say('stop',call('/downloadcontroller/stop'));time.sleep(3);show();call('/downloadcontroller/start')
for _ in range(15):
    time.sleep(3);L=show()
    if L and all(x.get('finished') for x in L):break
want=subprocess.check_output([sys.executable,'test/server.py','x'],text=True).strip()
for f in (out/'dl').rglob('*.rar'):say(f.name,'OK' if hashlib.sha256(f.read_bytes()).hexdigest()==want else 'FEHLER')
dlc=pathlib.Path('test/test.dlc').read_text();import base64
say('DLC',call('/linkgrabberv2/addContainer','DLC','data:application/octet-stream;base64,'+base64.b64encode(dlc.encode()).decode()))
time.sleep(15);say('nach DLC',[(x['name'],x.get('availability')) for x in call('/linkgrabberv2/queryLinks',Q) or []])
say('CNL',urllib.request.urlopen('http://127.0.0.1:9666/jdcheck.js',timeout=5).read()[:80])
A=call('/config/list') or [];say('Einstellungen gesamt',len(A));(out/'config.json').write_text(json.dumps(A,ensure_ascii=False,indent=0))
say('Captchas',call('/captcha/list'))
say('Speicher MB',int(subprocess.check_output(['ps','-o','rss=','-p',str(proc.pid)]))//1024)
t=time.time();call('/jd/exitJD') ;
try:proc.wait(25);say('sauber beendet nach',round(time.time()-t),'s')
except Exception:say('beendet sich nicht, kill');proc.kill()
t=time.time();proc=subprocess.Popen([java,'-Djava.awt.headless=true','-jar',str(jd/'JDownloader.jar'),'-norestart'],cwd=jd,stdin=subprocess.DEVNULL,stdout=log,stderr=log)
while time.time()-t<90 and not up():time.sleep(.5)
say('zweiter Start bis bereit:',round(time.time()-t,1),'s');time.sleep(5);show();proc.kill()
