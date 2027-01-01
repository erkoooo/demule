# Testserver: langsame Datei mit Range-Unterstützung und eine Hoster-Seite
import http.server,socketserver,time,sys,hashlib,random
DATA=random.Random(7).randbytes(16_000_000);STEP=100_000
class H(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*a):pass
    def do_GET(self):
        print(self.path,self.headers.get('Range','-'),flush=True)
        if self.path.startswith('/seite'):
            b=b'<html><head><title>Download Mein.Film.part3.rar - hoster</title></head></html>'
            self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b);return
        if self.path.startswith('/fehlt'):self.send_error(404);return
        r=self.headers.get('Range');a=int(r.split('=')[1].split('-')[0]) if r else 0
        self.send_response(206 if r else 200);self.send_header('Content-Type','application/octet-stream');self.send_header('Accept-Ranges','bytes');self.send_header('ETag','"abc"');self.send_header('Last-Modified','Thu, 01 Jan 2026 00:00:00 GMT')
        if r:self.send_header('Content-Range',f'bytes {a}-{len(DATA)-1}/{len(DATA)}')
        self.send_header('Content-Length',str(len(DATA)-a));self.end_headers()
        try:
            for i in range(a,len(DATA),STEP):self.wfile.write(DATA[i:i+STEP]);time.sleep(.05)
        except OSError:print('abgebrochen',self.path,flush=True)
    def do_HEAD(self):self.send_response(200);self.send_header('Content-Length',str(len(DATA)));self.end_headers()
class S(socketserver.ThreadingMixIn,http.server.HTTPServer):daemon_threads=True;handle_error=lambda *a:None
if len(sys.argv)>1:print(hashlib.sha256(DATA).hexdigest())
else:S(('127.0.0.1',8123),H).serve_forever()
