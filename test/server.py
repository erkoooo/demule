# Testserver: langsame Datei mit Range-Unterstützung und eine Hoster-Seite
import http.server,socketserver,time,sys,hashlib,random
DATA=random.Random(7).randbytes(16_000_000);STEP=100_000;K='31323334353637383930393837363534';C='aVxLIHHorvSd8Vy9+C7p2/YrloAN4ldRPi/dLsVrxTPoWkkyWv8dLMdJ+rGBDzjyWMFWkxxMWJ5epGh3AAcEHbLhkxAxaOfzjdcTUu7jqMX5t1nWw63+JzQ1QFJ7cxg8'
import io,zipfile
_f=io.BytesIO()
with zipfile.ZipFile(_f,'w') as _z:_z.writestr('film.mkv',DATA[:2000000]);_z.writestr('info.nfo','Esel')
ZIP=_f.getvalue()
import zlib,struct
def rar(name,d): # RAR ohne Kompression
    h=lambda b:struct.pack('<H',zlib.crc32(b)&0xffff)+b
    n=name.encode();f=struct.pack('<BHHIIBIIBBHI',0x74,0x8000,32+len(n),len(d),len(d),3,zlib.crc32(d),0x5c210000,20,0x30,len(n),0o100644)+n
    return b'Rar!\x1a\x07\x00'+h(struct.pack('<BHH',0x73,0,13)+bytes(6))+h(f)+d+bytes.fromhex('c43d7b00400700')
RAR=rar('esel.mkv',DATA[:1500000])
class H(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a):pass
    def do_GET(self):
        print(self.path,self.headers.get('Range','-'),flush=True)
        if self.path.startswith('/web'):
            b=("""<!DOCTYPE html><title>Testseite</title><h1>Testseite</h1><div class="adsbygoogle2" id="ad" style="height:50px;width:300px;background:red">WERBUNG</div>
<iframe name="x" style="display:none"></iframe><form id="cnl" target="x" method="POST" action="http://127.0.0.1:9666/flash/addcrypted2"><input type="hidden" name="jk" value="function f(){ return '%s';}"><input type="hidden" name="crypted" value="%s"><input type="hidden" name="source" value="http://127.0.0.1:8123/web"></form>
<script>setTimeout(()=>{const s=document.createElement('script');s.src='https://securepubads.g.doubleclick.net/tag/js/gpt.js';s.onload=()=>fin('durch');s.onerror=()=>fin('blockiert');document.head.append(s)},300)
function fin(x){window.open('http://popup.test/');setTimeout(()=>{location.href='/ergebnis?script='+x+'&ad='+getComputedStyle(document.getElementById('ad')).display},300);document.getElementById('cnl').submit()}</script>"""%(K,C)).encode()
            self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
        if self.path.startswith('/ergebnis'):
            b=('<title>'+self.path+'</title><h1>Der Esel im Netz</h1><p>'+self.path+'<p><a href="/behaelter.dlc">DLC</a>').encode()
            self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
        if self.path.startswith('/behaelter.dlc') :
            b=open('test/test.dlc','rb').read()
            self.send_response(200);self.send_header('Content-Type','application/octet-stream');self.send_header('Content-Disposition','attachment; filename="'+self.path[1:]+'"');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
        if self.path.startswith('/seite'):
            b=b'<html><head><title>Download Mein.Film.part3.rar - hoster</title></head></html>'
            self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
        if self.path.startswith('/fehlt'):self.send_error(404);return
        D=ZIP if self.path.endswith('.zip') else RAR if self.path.endswith('.Probe.rar') else DATA
        r=self.headers.get('Range');a=int(r.split('=')[1].split('-')[0]) if r else 0
        self.send_response(206 if r else 200);self.send_header('Content-Type','application/octet-stream');self.send_header('Accept-Ranges','bytes');self.send_header('ETag','"abc"');self.send_header('Last-Modified','Thu, 01 Jan 2026 00:00:00 GMT')
        if r:self.send_header('Content-Range',f'bytes {a}-{len(D)-1}/{len(D)}')
        self.send_header('Content-Length',str(len(D)-a));self.end_headers()
        try:
            for i in range(a,len(D),STEP):self.wfile.write(D[i:i+STEP]);time.sleep(.05)
        except OSError:print('abgebrochen',self.path,flush=True)
    def do_HEAD(self):self.send_response(200);self.send_header('Content-Length',str(len(ZIP if self.path.endswith('.zip') else RAR if self.path.endswith('.Probe.rar') else DATA)));self.end_headers()
class S(socketserver.ThreadingMixIn,http.server.HTTPServer):daemon_threads=True;handle_error=lambda *a:None
if len(sys.argv)>1:print(hashlib.sha256(DATA).hexdigest())
else:S(('127.0.0.1',8123),H).serve_forever()
