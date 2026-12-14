"""HTTPS e PostgreSQL em loopback. Auth/Google e o transporte PostgREST são simulados."""
import base64
import hashlib
import http.client
import json
import os
from pathlib import Path
import secrets
import select
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
from http.server import ThreadingHTTPServer
from socketserver import ThreadingTCPServer,BaseRequestHandler
from urllib.parse import urlsplit
from zipfile import ZipFile

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE/'base'))
sys.path.insert(0,str(ROOT))
from provedor import Provider,ProviderHandler,APP,PROJECT
from empacotar import build_pilot
HOST=urlsplit(APP).hostname
PROJECT_HOST=urlsplit(PROJECT).hostname

class Pg:
    def __init__(self):
        self.p=subprocess.Popen(['node',str(HERE/'postgres.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
        self.lock=threading.Lock()
    def raw(self,q):
        with self.lock:
            self.p.stdin.write(json.dumps(q)+'\n');self.p.stdin.flush()
            return json.loads(self.p.stdout.readline())
    def call(self,q):
        v=self.raw(q)
        if 'error' in v:raise RuntimeError(v['error']+' '+v.get('diagnostic',''))
        return v['value']
    def close(self):
        self.p.stdin.close();self.p.wait(timeout=20)

class Tunnel(BaseRequestHandler):
    def handle(self):
        try:
            h=b''
            while b'\r\n\r\n' not in h and len(h)<8192:
                part=self.request.recv(512)
                if not part:return
                h+=part
            fields=h.split(b'\r\n',1)[0].decode().split()
            dst=fields[1] if len(fields)==3 and fields[0]=='CONNECT' else None
            port=self.server.ports.get(dst)
            if port is None:
                self.request.sendall(b'HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return
            self.server.used.add(dst)
            with socket.create_connection(('127.0.0.1',port),timeout=10) as upstream:
                self.request.sendall(b'HTTP/1.1 200 Connection Established\r\n\r\n')
                while True:
                    rd,_,_=select.select((self.request,upstream),(),(),45)
                    if not rd:return
                    for src in rd:
                        chunk=src.recv(65536)
                        if not chunk:return
                        (upstream if src is self.request else self.request).sendall(chunk)
        except OSError:return

class Proxy(ThreadingTCPServer):
    daemon_threads=True

def start(server):
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server

class Env:
    def __init__(self):
        self.services=[];self.db=None;self.worker=None
        self.temp=tempfile.TemporaryDirectory(prefix='v7-browser-')
        self.directory=Path(self.temp.name);self.public='sb_publishable_'+secrets.token_urlsafe(32)
        self.secret=secrets.token_urlsafe(32);self.key=secrets.token_urlsafe(32)
        self.fixture=json.loads((ROOT/'tests/base/v6.json').read_text())
    def __enter__(self):
        try:return self.start()
        except BaseException:self.close();raise
    def start(self):
        archive=self.directory/'piloto.zip';build_pilot(archive,self.public,self.secret)
        self.sha=hashlib.sha256(archive.read_bytes()).hexdigest()
        with ZipFile(archive) as z:
            assert z.testzip() is None and set(z.namelist())=={'_headers','_worker.js','_routes.json','index.html','404.html'}
            assert all(self.secret.encode() not in z.read(f) and self.key.encode() not in z.read(f) for f in z.namelist());z.extractall(self.directory)
        self.data=Provider(self.key,self.fixture);self.data.rpc=[]
        self.data.leaks=lambda path,headers:any(v in path+json.dumps(headers) for v in (self.secret,self.key,base64.b64encode(('piloto:'+self.secret).encode()).decode()))
        self.db=Pg();self.data.database=self.db
        self.pg=self.db.call({'op':'init','secret':self.key,'snapshot':self.fixture,'actor':self.data.users['a']['id']})
        self.cert=self.directory/'cert.pem';self.tlskey=self.directory/'ssl.key'
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN='+HOST,
            '-addext','subjectAltName=DNS:'+HOST+',DNS:'+PROJECT_HOST,'-keyout',str(self.tlskey),'-out',str(self.cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        services=[]
        for tls in (False,True):
            s=ThreadingHTTPServer(('127.0.0.1',0),ProviderHandler);s.state=self.data;s.role='api'
            if tls:
                sslctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);sslctx.load_cert_chain(self.cert,self.tlskey);s.socket=sslctx.wrap_socket(s.socket,server_side=True)
            self.services.append(start(s));services.append(s)
        cfg={'entry':str(self.directory/'_worker.js'),'cert':str(self.cert),'key':str(self.tlskey),'provider':PROJECT,'mockPort':services[0].server_port,
             'bindings':{'PILOT_HOST':HOST,'PILOT_SECRET':self.secret,'SUPABASE_PUBLISHABLE_KEY':self.public,'EQ_ADMISSION_KEY':self.key}}
        self.worker=subprocess.Popen(['node',str(HERE/'servir_worker.mjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
        self.worker.stdin.write(json.dumps(cfg));self.worker.stdin.close()
        self.port=json.loads(self.worker.stdout.readline())['port']
        self.proxy=Proxy(('127.0.0.1',0),Tunnel);self.proxy.ports={HOST+':443':self.port,PROJECT_HOST+':443':services[1].server_port};self.proxy.used=set()
        self.services.append(start(self.proxy));self.proxy_url='http://127.0.0.1:'+str(self.proxy.server_address[1]);return self
    def get(self,path,basic=False,host=HOST,method='GET'):
        conn=http.client.HTTPSConnection('127.0.0.1',self.port,context=ssl._create_unverified_context(),timeout=10)
        try:
            h={'Host':host}
            if basic:h['Authorization']='Basic '+base64.b64encode(('piloto:'+(self.secret if basic is True else 'invalida')).encode()).decode()
            conn.request(method,path,headers=h);r=conn.getresponse();return r.status,r.read(),r.getheader('cache-control')
        finally:conn.close()
    def close(self):
        for s in reversed(self.services):s.shutdown();s.server_close()
        if self.worker:self.worker.terminate();self.worker.wait(timeout=8)
        if self.db:self.db.close()
        self.temp.cleanup()
    def __exit__(self,*unused):self.close()
