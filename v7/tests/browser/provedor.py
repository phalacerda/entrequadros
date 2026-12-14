"""Provedor e RPC sintéticos, usados só pelo teste em loopback, sem dados reais."""
import copy
import hashlib
import hmac
import html
import json
import secrets
import time
import uuid
from urllib.parse import urlsplit,urlencode

from servidor_qa import Backend, Handler, b64

APP='https://entrequadros-fixture.example.invalid'
PROJECT='https://fixture-supabase.example.invalid'
NAMES={'a':'Caderno A','b':'Caderno B','c':'Conta bloqueada','pausa':'Nova durante a pausa',
       'semmail':'Google sem e-mail','outro':'Outro provedor','email':'Entrada por e-mail','misto':'Identidades vinculadas'}


class Provider(Backend):
    def __init__(self,admission_key,existing):
        super().__init__(APP,PROJECT)
        self.proof_key=admission_key
        self.users={};self.sessions={};self.records={};self.proofs=[];self.direct=[];self.upstream_basic=False
        self.paused=False;self.blocked={'c'};self.admitted={'a'};self.insertions=[]
        self.files={name:{'version':0,'snapshot':None} for name in NAMES}
        self.files['a']={'version':7,'snapshot':copy.deepcopy(existing)}
        for index,key in enumerate(NAMES,1):
            uid='5b78bc70-282c-40d1-99a7-'+str(index).zfill(12)
            providers={'outro':['github'],'email':['email'],'misto':['google','github']}.get(key,['google'])
            self.users[key]={'id':uid,'email':None if key=='semmail' else key+'@example.invalid',
                'aud':'authenticated','role':'authenticated','is_anonymous':False,
                'identities':[{'id':str(uuid.uuid4()),'user_id':uid,'provider':x,
                               'identity_data':{'sub':uid,'email_verified':True}} for x in providers],
                'app_metadata':{'provider':providers[0],'providers':providers},'user_metadata':{}}

    def session(self,key,family=None):
        user=self.users[key];now=int(time.time());ttl=35 if self.short_next_session else 3600
        self.short_next_session=False
        family=family or str(uuid.uuid4())
        method='password' if key=='email' else 'oauth'
        claims={'iss':PROJECT+'/auth/v1','sub':user['id'],'aud':'authenticated','role':'authenticated',
                'exp':now+ttl,'iat':now,'session_id':family,'is_anonymous':False,
                'amr':[{'method':method,'timestamp':now}],'jti':secrets.token_hex(8)}
        raw=b64(b'{"alg":"HS256","typ":"JWT"}')+'.'+b64(json.dumps(claims,separators=(',',':')).encode())
        at=raw+'.'+b64(hmac.new(self.sign,raw.encode(),hashlib.sha256).digest())
        rt=secrets.token_urlsafe(36)
        self.at[at]=key;self.rt[rt]=key;self.lines_at[at]=family;self.lines_rt[rt]=family
        self.records[at]=claims;self.sessions[family]=key
        self.database.call({'op':'session','sid':family,'uid':user['id'],'providers':[i['provider'] for i in user['identities']]})
        return {'access_token':at,'refresh_token':rt,'token_type':'bearer','expires_at':now+ttl,'expires_in':ttl,'user':user}

class ProviderHandler(Handler):
    def api_get(self,path,q):
        d=self.server.state
        if d.leaks(self.path,dict(self.headers)):
            d.upstream_basic=True;return self.send(400)
        if self.headers.get('Authorization','').lower().startswith('basic '):
            d.upstream_basic=True;return self.send(400)
        if path=='/auth/v1/user':
            key=d.tokens_for(self);at=self.headers.get('Authorization','').removeprefix('Bearer ')
            if not key or d.records[at]['exp']<time.time():return self.reject(401,'bad_jwt','Sessão de ensaio expirada')
            return self.obj(200,d.users[key])
        if path!='/auth/v1/authorize':return self.send(404)
        value=lambda k:q.get(k,[''])[0]
        cb=value('redirect_to')
        if cb!=APP+'/auth/callback' or value('provider')!='google' or value('code_challenge_method').lower()!='s256' or not value('code_challenge'):
            return self.reject(400,'invalid_request','Pedido inválido')
        nonce=secrets.token_urlsafe(20)
        d.grants[nonce]={'cb':cb,'challenge':value('code_challenge'),'state':value('state')}
        buttons=''.join('<p><button name="conta" value="'+key+'" id="escolher-'+key+'">'+html.escape(label)+'</button></p>' for key,label in {**NAMES,'cancelar':'Cancelar'}.items())
        self.send(200,('<!doctype html><meta charset="utf-8"><title>Identidades fictícias</title><form action="/escolher" method="post"><input type="hidden" name="pedido" value="'+nonce+'">'+buttons+'</form>').encode(),'text/html; charset=utf-8')

    def api_post(self,path,q,body):
        d=self.server.state
        if d.leaks(self.path+json.dumps(body),dict(self.headers)):
            d.upstream_basic=True;return self.send(400)
        if self.headers.get('Authorization','').lower().startswith('basic '):
            d.upstream_basic=True;return self.send(400)
        if path=='/escolher':
            grant=d.grants.pop(body.get('pedido'),None);key=body.get('conta')
            if not grant:return self.send(400)
            if key=='cancelar':result={'error':'access_denied'}
            elif key not in d.users:return self.send(400)
            else:
                code=secrets.token_urlsafe(24);d.codes[code]=(key,grant['challenge']);result={'code':code}
            if grant['state']:result['state']=grant['state']
            return self.redirect(grant['cb']+'?'+urlencode(result))
        if path.startswith('/auth/v1/'):return super().api_post(path,q,body)
        key=d.tokens_for(self)
        if not key:return self.reject(401,'PGRST303','Sessão necessária')
        if path!='/rest/v1/rpc/eq_pilot_request':return self.send(404)
        token=self.headers.get('Authorization','').removeprefix('Bearer ')
        result=d.database.raw({'op':'rpc','params':body,'claims':d.records[token]})
        code=result.get('error')
        call={'action':body.get('p_action'),'who':key,'code':code,'mensagem':result.get('diagnostic')}
        if call['action']=='eq_v7_state' and json.loads(body['p_args']).get('index') is True and not code:
            idx=result['value'].get('snapshot') or {}
            call['index']=True;call['notaNoIndice']=any(row.get('type')=='note' or 'body' in row for row in idx.get('items',[]))
        d.rpc.append(call)
        if code:return self.reject({'42501':403,'40001':409,'22023':400}.get(code,500),code,'Resposta SQL local')
        return self.obj(200,result['value'])
