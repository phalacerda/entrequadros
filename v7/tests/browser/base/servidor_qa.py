"""Aplicação estática e simulador OAuth/RPC em duas portas de loopback; somente QA."""
import argparse
import base64
import copy
import hashlib
import hmac
import json
import mimetypes
import secrets
import threading
import time
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlencode, urlsplit

LOOPBACK = '127.0.0.1'
USERS = {key: {'id': '00000000-0000-4000-8000-' + str(index).zfill(12),
               'email': 'caderno-' + key + '@example.invalid',
               'aud': 'authenticated', 'role': 'authenticated',
               'app_metadata': {'provider':'google','providers':['google']}, 'user_metadata': {}}
         for index,key in enumerate(('a','b','negado'), 1)}
ROUTES = {'/', '/entrar', '/auth/callback', '/quadros', '/conta'}


def b64(data):
    return base64.urlsafe_b64encode(data).decode().rstrip('=')


class Backend:
    """O estado e os controles de falha permanecem na memória do processo de teste."""
    def __init__(self, app, api):
        self.app,self.api=app,api
        self.lock=threading.RLock()
        self.codes={};self.at={};self.rt={};self.grants={}
        self.lines_at={};self.lines_rt={}
        self.files={k:{'version':0,'snapshot':None} for k in USERS}
        self.failure=None;self.short_next_session=False
        self.sign=secrets.token_bytes(32)
        self.events=[]

    def session(self,key,family=None):
        now=int(time.time());ttl=35 if self.short_next_session else 3600
        self.short_next_session=False
        payload={'iss':self.api+'/auth/v1','sub':USERS[key]['id'],'email':USERS[key]['email'],
                 'aud':'authenticated','role':'authenticated','iat':now,'exp':now+ttl,'jti':secrets.token_hex(12)}
        raw=b64(b'{"alg":"HS256","typ":"JWT"}')+'.'+b64(json.dumps(payload).encode())
        at=raw+'.'+b64(hmac.new(self.sign,raw.encode(),hashlib.sha256).digest())
        rt=secrets.token_urlsafe(40)
        self.at[at]=key;self.rt[rt]=key
        sid=family or secrets.token_hex(12)
        self.lines_at[at]=sid;self.lines_rt[rt]=sid
        return {'access_token':at,'refresh_token':rt,'token_type':'bearer','expires_in':ttl,
                'expires_at':now+ttl,'user':USERS[key]}

    def expire(self,key,refresh=True):
        with self.lock:
            self.at={k:v for k,v in self.at.items() if v!=key}
            if refresh:self.rt={k:v for k,v in self.rt.items() if v!=key}

    def tokens_for(self,request):
        return self.at.get(request.headers.get('Authorization','').removeprefix('Bearer '))


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass  # códigos de troca e cabeçalhos nunca aparecem nos logs
    def send(self,status,body=b'',type_='text/plain; charset=utf-8',headers=()):
        self.send_response(status);self.send_header('Content-Type',type_)
        self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)))
        for key,val in headers:self.send_header(key,val)
        if self.server.role=='api' and self.headers.get('Origin')==self.server.state.app:
            self.send_header('Access-Control-Allow-Origin',self.server.state.app)
            self.send_header('Vary','Origin')
            self.send_header('Access-Control-Allow-Headers','authorization, apikey, content-type, x-client-info, accept-profile, content-profile, x-supabase-api-version, prefer')
            self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS')
        self.end_headers()
        if self.command!='HEAD':
            try:self.wfile.write(body)
            except (BrokenPipeError,ConnectionResetError):pass
    def obj(self,status,data):
        self.send(status,json.dumps(data,ensure_ascii=False).encode(),'application/json; charset=utf-8')
    def reject(self,status,code,message):
        self.obj(status,{'code':code,'message':message,'error':code,'error_description':message})
    def redirect(self,to):
        self.send(302,headers=[('Location',to)])
    def do_OPTIONS(self):
        self.send(204)
    def do_HEAD(self):
        self.do_GET()
    def do_GET(self):
        path=urlsplit(self.path)
        if self.server.role=='app':return self.static(unquote(path.path))
        with self.server.state.lock:self.api_get(path.path,parse_qs(path.query))
    def static(self,path):
        root=self.server.root
        f=(root/path.lstrip('/')).resolve()
        if not f.is_relative_to(root):return self.send(404)
        if f.is_file() and f.name not in ('_headers','_redirects'):
            content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
            return self.send(200,f.read_bytes(),content_type,self.server.headers_for(path))
        if '.' in Path(path).name:return self.send(404)
        self.send(200 if path.rstrip('/') in ROUTES or path=='/' else 404,
                  (root/'index.html').read_bytes(),'text/html; charset=utf-8',self.server.headers_for(path))
    def api_get(self,path,q):
        d=self.server.state
        if path=='/auth/v1/authorize':
            val=lambda k:q.get(k,[''])[0]
            cb=val('redirect_to')
            valid=(val('provider')=='google' and val('code_challenge_method').lower()=='s256' and
                   bool(val('code_challenge')) and urlsplit(cb)._replace(query='',fragment='').geturl()==d.app+'/auth/callback')
            if not valid:return self.reject(400,'invalid_request','Solicitação de teste inválida')
            grant=secrets.token_urlsafe(18)
            d.grants[grant]={'cb':cb,'challenge':val('code_challenge'),'state':val('state')}
            d.events.append('authorize-s256')
            options=''.join('<p><button name="conta" value="'+key+'" id="escolher-'+key+'">'+label+'</button></p>'
                            for key,label in [('a','Caderno A'),('b','Caderno B'),('negado','Conta sem convite'),('cancelar','Cancelar')])
            page='<!doctype html><html lang="pt-BR"><title>Contas fictícias de ensaio</title><main><h1>Contas de teste</h1><form method="post" action="/escolher"><input type="hidden" name="pedido" value="'+grant+'">'+options+'</form></main></html>'
            return self.send(200,page.encode(),'text/html; charset=utf-8')
        if path=='/auth/v1/user':
            key=d.tokens_for(self)
            if not key:return self.reject(401,'bad_jwt','Sessão expirada no ensaio')
            d.events.append('user-'+key)
            return self.obj(200,USERS[key])
        self.reject(404,'not_found','Rota desconhecida')
    def do_POST(self):
        if self.server.role!='api':return self.send(405)
        path=urlsplit(self.path)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if size<0 or size>8_000_000:return self.send(413)
            raw=self.rfile.read(size)
            if 'application/x-www-form-urlencoded' in self.headers.get('Content-Type',''):
                body={k:v[0] for k,v in parse_qs(raw.decode()).items()}
            else:body=json.loads(raw or b'{}')
        except (ValueError,UnicodeError):return self.send(400)
        if not isinstance(body,dict):return self.send(400)
        with self.server.state.lock:self.api_post(path.path,parse_qs(path.query),body)
    def api_post(self,path,query,body):
        d=self.server.state
        if path=='/escolher':
            grant=d.grants.pop(body.get('pedido'),None)
            if not grant:return self.reject(400,'invalid_grant','Pedido encerrado')
            key=body.get('conta')
            if key=='cancelar':result={'error':'access_denied','error_description':'Cancelado no simulador'}
            elif key in USERS:
                code=secrets.token_urlsafe(30);d.codes[code]=(key,grant['challenge'])
                result={'code':code}
            else:return self.send(400)
            if grant['state']:result['state']=grant['state']
            sep='&' if '?' in grant['cb'] else '?'
            return self.redirect(grant['cb']+sep+urlencode(result))
        if path=='/auth/v1/token':
            grant=query.get('grant_type',[''])[0]
            if grant=='pkce':
                pair=d.codes.pop(body.get('auth_code'),None)
                verifier=body.get('code_verifier','')
                if not pair or not verifier or b64(hashlib.sha256(verifier.encode()).digest())!=pair[1]:
                    return self.reject(400,'invalid_grant','Verificação PKCE recusada')
                key=pair[0];family=None;d.events.append('pkce-ok-'+key)
            elif grant=='refresh_token':
                refresh=body.get('refresh_token');key=d.rt.pop(refresh,None);family=d.lines_rt.pop(refresh,None)
                if not key:return self.reject(400,'refresh_token_not_found','Sessão encerrada')
                d.events.append('refresh-'+key)
            else:return self.reject(400,'unsupported_grant_type','Método de ensaio não suportado')
            return self.obj(200,d.session(key,family))
        key=d.tokens_for(self)
        if not key:return self.reject(401,'PGRST303','Sessão de teste expirada')
        if path=='/auth/v1/logout':
            family=d.lines_at.get(self.headers.get('Authorization','').removeprefix('Bearer '))
            for table,lines in ((d.at,d.lines_at),(d.rt,d.lines_rt)):
                for token in [t for t in table if lines.get(t)==family]:
                    table.pop(token,None);lines.pop(token,None)
            d.events.append('logout-'+key);return self.send(204)
        if path not in ('/rest/v1/rpc/eq_read','/rest/v1/rpc/eq_head','/rest/v1/rpc/eq_write'):
            return self.reject(404,'not_found','RPC desconhecida')
        if key=='negado':
            d.events.append('denied');return self.reject(403,'42501','Convite necessário')
        if d.failure=='network':
            return self.reject(503,'unavailable','Serviço temporariamente indisponível no ensaio')
        actual=d.files[key]
        if path.endswith('eq_head'):
            d.events.append('head-'+key)
            return self.obj(200,{'version':actual['version']})
        if path.endswith('eq_read'):
            d.events.append('read-'+key)
            return self.obj(200,actual)
        if d.failure=='write-offline':
            return self.reject(503,'unavailable','Falha de gravação controlada')
        if body.get('expected_version')!=actual['version']:
            d.events.append('conflict-'+key)
            return self.reject(409,'40001','Outra sessão salvou primeiro')
        snapshot=body.get('new_snapshot')
        if not isinstance(snapshot,dict) or snapshot.get('format')!='entrequadros' or snapshot.get('version')!=4:
            return self.reject(400,'22023','Cópia incompatível')
        d.files[key]={'version':actual['version']+1,'snapshot':copy.deepcopy(snapshot)}
        d.events.append('write-'+key)
        return self.obj(200,{'version':actual['version']+1})


class Servers:
    def __init__(self,root,app_port=4173,api_port=4174):
        self.app='http://127.0.0.1:'+str(app_port);self.api='http://127.0.0.1:'+str(api_port)
        self.state=Backend(self.app,self.api);self.root=Path(root).resolve();self.stack=ExitStack()
        self.ports=[('app',app_port),('api',api_port)]
    def __enter__(self):
        from fnmatch import fnmatchcase
        blocks={};current=None
        f=self.root/'_headers'
        for line in f.read_text().splitlines() if f.exists() else []:
            if not line.strip() or line.lstrip().startswith('#'):continue
            if line[0]=='/':current=line.strip();blocks[current]=[]
            elif current and ':' in line:blocks[current].append(tuple(x.strip() for x in line.split(':',1)))
        def headers(path):
            result={}
            for k,h in blocks.items():
                if fnmatchcase(path,k):result.update(h)
            return list(result.items())
        try:
            for role,port in self.ports:
                s=ThreadingHTTPServer((LOOPBACK,port),Handler)
                self.stack.callback(s.server_close)
                s.role=role;s.root=self.root;s.state=self.state;s.headers_for=headers
                th=threading.Thread(target=s.serve_forever,daemon=True);th.start()
                self.stack.callback(th.join);self.stack.callback(s.shutdown)
        except BaseException:
            self.stack.close();raise
        return self
    def __exit__(self,*exc):self.stack.close()


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--dist',type=Path,required=True)
    p.add_argument('--app-port',type=int,default=4173);p.add_argument('--api-port',type=int,default=4174)
    args=p.parse_args()
    if not (args.dist/'index.html').is_file():p.error('Gere a build local antes de servir.')
    with Servers(args.dist,args.app_port,args.api_port) as s:
        print(s.app,'· OAuth e dados de ensaio em',s.api,flush=True)
        try:threading.Event().wait()
        except KeyboardInterrupt:pass
