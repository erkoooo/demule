# Steuert das Fenster mit eingebautem Browser über die Entwickler-Schnittstelle
import json,time,urllib.request,websocket,subprocess
def ziele():
    try:return json.load(urllib.request.urlopen('http://127.0.0.1:9333/json',timeout=3))
    except Exception:return []
def js(t,code):
    w=websocket.create_connection(t['webSocketDebuggerUrl'],timeout=20);w.send(json.dumps({'id':1,'method':'Runtime.evaluate','params':{'expression':code,'awaitPromise':True,'returnByValue':True,'userGesture':True}}))
    while 1:
        r=json.loads(w.recv())
        if r.get('id')==1:break
    w.close();q=r.get('result',{});return q.get('exceptionDetails',{}).get('exception',{}).get('description') or q.get('result',{}).get('value')
bild=lambda n:subprocess.run(['screencapture','-x','out/'+n+'.png'])
ok=lambda n,b,*x:print('OK' if b else 'FEHLER','Fenster:',n,*x,flush=True)
ui=None
for _ in range(80):
    ui=next((t for t in ziele() if t['url'].endswith('/index.html')),None)
    if ui:break
    time.sleep(.5)
ok('startet mit eingebautem Browser',ui);
if ui:
    B='http://127.0.0.1:8123/';time.sleep(4);ok('Werbeblocker','scharf' in js(ui,'blockerText'));bild('fenster1')
    js(ui,f"settings.home='{B}seite';show(4)");time.sleep(4);bild('fenster2');ok('Seite im Fenster','hoster' in js(ui,'JSON.stringify(web.tabs)'))
    js(ui,f"send('web',{{cmd:'go',url:'{B}web'}})");time.sleep(5);ok('weiter','ergebnis' in js(ui,'JSON.stringify(web.tabs)'),js(ui,'JSON.stringify(web.tabs)'));ok('kein zweites Fenster',len(ziele())<=4,[(t['type'],t['url'][:60]) for t in ziele()])
    js(ui,"send('web',{cmd:'new',url:'https://easylist.to/'})");time.sleep(7);bild('fenster3')
    for _ in range(90):
        if js(ui,'ready'):break
        time.sleep(1)
    ok('Motor verbunden',js(ui,'ready'));print(subprocess.run("lsappinfo list | grep -iE 'chromium|demule|electron' | head; ls ~/Applications 2>/dev/null",shell=True,capture_output=True,text=True).stdout)
    js(ui,"send('weg')");time.sleep(4);bild('fenster-weg');a=js(ui,'tickZuletzt');time.sleep(4);ok('läuft ausgeblendet weiter',js(ui,'tickZuletzt')-a>2000,js(ui,'JSON.stringify([fenster().outerBounds.left,fenster().outerBounds.top])'));js(ui,"send('front')");time.sleep(2);bild('fenster-da');ok('wieder da',js(ui,'fenster().outerBounds.left')>=0)
    js(ui,"mini(true)");time.sleep(2);bild('fenster-mini');js(ui,"mini(false)");time.sleep(1)
    js(ui,"send('close')")
