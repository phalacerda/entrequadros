"""Jornada sintética A-Q01 e foco ampliado A-Q02. Nunca acessa um serviço real."""
import json,tempfile,copy
import auditoria_r2 as lab
from auditoria_r2 import Handler,server,ev,go,click,wait,until,ok,shot,pick
args=lab.args; actions=[]; losing=False
post=Handler.post;original=Handler.action
def count(self,p,q,body):
 if p=='/api/caderno' and body.get('action')=='eq_write':actions.append(('POST',None))
 return post(self,p,q,body)
def action(self,acct,key,name,params):
 global losing
 actions.append((name,key))
 if losing and name=='eq_write':
  losing=False;emit=self.obj
  def lost(status,body):
   if status==200:
    self.st.mode='expirar'
    return emit(503,{'code':'network'})
   return emit(status,body)
  self.obj=lost
  try:return original(self,acct,key,name,params)
  finally:self.obj=emit
 return original(self,acct,key,name,params)
Handler.post=count;Handler.action=action
writes=lambda:actions.count(('POST',None))
uid=server.state.users['a']['id'];who='Caderno sintético A';whoB='Conta nova (vazia)'
server.state.data['vazia'].update(version=2,snapshot=lab.servidor.dados.caderno())
def row():
 return next((v for v in server.state.data['a']['snapshot']['boards'] if v['id']==lab.bid),None)
def val(js):return ev(js)
def txt(sel):return ev('return q('+json.dumps(sel)+')?.textContent') or ''
def outer(s):return ev(s,False)
def login(name=who):
 server.state.mode='nenhum';go('/entrar')
 def button(value):return outer('const e=qa("button,a").find(x=>x.textContent.trim()==='+json.dumps(value)+');if(e)e.click();return !!e')
 until(lambda:button('Continuar com Google'),'login fictício');until(lambda:button(name),'titular fictício')
 until(lambda:ev("return !!q('.boardAdmin,.tile,.addtile')"),'caderno aberto')
def edit():
 go(lab.board);wait('.boardAdmin summary');click('.boardAdmin summary');click('.boardAdmin [data-a=rename]');wait('dialog[open]')
def field(sel,value):
 ev('const el=q('+json.dumps(sel)+');el.focus();el.value='+json.dumps(value)+';el.dispatchEvent(new Event("input",{bubbles:true}));')
def expire(save=True):
 server.state.mode='expirar'
 if save:click('dialog [type=submit]')
 until(lambda:outer('return !!q("#route-error[data-error=expired]")'),'expirou')
def review():
 wait('#pilotBoardRecover:not([hidden])');click('#pilotBoardRecover');wait('.boardReviewDraft')
def closed():until(lambda:not ev('return q("dialog").open'),'folha fechada')
def resume():
 click('[data-a=resumeBoardDraft]');wait('.boardSheet')
def drop():
 click('[data-a=dropBoardDraft]');closed()
def escape_recovered(kind,expected):
 n=writes();lab.b.key('Escape')
 until(lambda:pick('dialog [data-a=close]'),'ação de saída focada')
 ok(kind+' retomado: Escape orienta e foca Fechar, não Cancelar',txt('dialog [data-a=close]')=='Fechar' and 'escolha Fechar' in txt('#formError'))
 click('dialog [data-a=close]');closed();review()
 ok(kind+' retomado: Fechar conserva o texto sem enviar',writes()==n and ev('return q("fieldset textarea").value')==expected)
def logoff():
 go('/conta');until(lambda:outer('return !!q("[data-action=logout]")'),'conta');click('[data-action=logout]',False);click('[data-action=confirm-logout]',False)
 until(lambda:outer('return d.location.pathname')=='/','saída')
def expire_draft(s):
 edit();field('dialog textarea',s);expire()
def scenarios():
 global losing
 login();base=copy.deepcopy(row());n=writes()
 edit();field('dialog input[name=name]','Casa · proposta');field('dialog textarea','\nTexto só do titular A')
 expire()
 ok('Expiração antes da escrita: sem POST, ID e revisão intactos',writes()==n and row()==base)
 ok('Portão não mostra nem sugere o texto',outer('return !document.querySelector("iframe")&&!document.body.innerText.includes("proposta")&&!document.body.innerText.includes("titular A")'))
 start=len(actions);login(whoB)
 ok('Outro titular não acessa o rascunho nem recebe opção de recuperação',ev('return q("#pilotBoardRecover").hidden&&!document.body.innerText.includes("titular A")'))
 ok('Entrar como B não lê o caderno de A nem envia o rascunho',writes()==n and not any(k=='a' for _,k in actions[start:]))
 logoff();login();review()
 ok('Mesmo titular: nome, descrição e quebra inicial preservados sem POST',writes()==n and ev('return q("fieldset input").value')=='Casa · proposta' and ev('return q("fieldset textarea").value')=='\nTexto só do titular A')
 click('dialog [data-a=close]');closed()
 ok('Fechar revisão conserva rascunho e não grava',pick('#pilotBoardRecover') and writes()==n)
 review();resume();escape_recovered('Quadro existente','\nTexto só do titular A');resume()
 ok('Retomar preenche campos sem modificar a conta',ev('return q("dialog textarea").value')=='\nTexto só do titular A' and row()==base)
 ev('const b=q("dialog [type=submit]");b.click();b.click()');closed()
 ok('Salvar explícito uma vez no ID original',row()['id']==base['id'] and row()['rev']==base['rev']+1 and row()['description']=='\nTexto só do titular A' and writes()==n+1)
 n=writes();base=copy.deepcopy(row());edit();field('dialog textarea','Envio recebido sem recibo');losing=True;click('dialog [type=submit]');until(lambda:outer('return !!q("#route-error[data-error=expired]")'),'expiração após commit')
 login();review()
 ok('Commit sem resposta: já consta; nunca oferece reenvio',writes()==n+1 and row()['rev']==base['rev']+1 and 'já constam' in txt('.boardReviewDraft') and not ev('return !!q("[data-a=resumeBoardDraft]")'))
 drop();ok('Descartar devolve o foco a uma ação visível',ev('const el=d.activeElement,r=el.getBoundingClientRect();return el.matches("button,summary")&&r.top>=0&&r.bottom<=d.defaultView.innerHeight'))
 ok('Descartar após recibo ausente não altera Id ou revisão',writes()==n+1 and row()['id']==base['id'] and not ev('return !q("#pilotBoardRecover").hidden'))
 for mode in ['mudou','excluído']:
  n=writes();base=copy.deepcopy(row());snapshot=copy.deepcopy(server.state.data['a']['snapshot']);expire_draft('Rascunho '+mode)
  with server.state.lock:
   if mode=='mudou':row()['description']='Outro dispositivo';row()['rev']+=1
   else:
    snap=server.state.data['a']['snapshot'];snap['boards'].remove(row())
    kept=[i for i in snap['items'] if i['boardId']!=lab.bid];remaining={i['id'] for i in kept}
    for i in kept:i['links']=[x for x in i.get('links',[]) if x in remaining]
    snap['items']=kept;snap['routines']=[r for r in snap['routines'] if r['boardId']!=lab.bid]
    snap['routineChecks']=[c for c in snap['routineChecks'] if c['routineId'] in {r['id'] for r in snap['routines']}]
   server.state.data['a']['version']+=1
  after=copy.deepcopy(row())
  # Um quadro excluído não deve continuar sendo o destino inicial.
  login();review()
  ok('Divergência '+mode+': texto disponível, sem sobrescrever ou recriar',ev('return q("fieldset textarea").value')=='Rascunho '+mode and not ev('return !!q("[data-a=resumeBoardDraft]")') and row()==after and writes()==n)
  drop();ok('Descarte explícito de divergência '+mode+' é somente local',row()==after and writes()==n)
  with server.state.lock:
   if mode=='excluído':server.state.data['a']['snapshot']=snapshot;server.state.data['a']['version']+=1
 # Novo quadro sem modelo tem o mesmo contrato de saída da edição recuperada.
 n=writes();boardcount=len(server.state.data['a']['snapshot']['boards']);go('/quadros');wait('.addtile');click('.addtile');wait('.boardSheet')
 field('dialog input[name=name]','Quadro proposto');field('dialog textarea','Descrição de uma proposta nova');expire();login();review();resume()
 escape_recovered('Quadro novo','Descrição de uma proposta nova');drop()
 ok('Descartar a criação proposta não materializa o quadro',writes()==n and len(server.state.data['a']['snapshot']['boards'])==boardcount)
 # Depois de Retomar, a leitura imediatamente anterior à escrita também protege o CAS.
 n=writes();expire_draft('Rascunho que não pode sobrescrever o restauro');login();review();resume()
 with server.state.lock:
  row()['description']='Restauro sintético, mesma revisão do quadro';server.state.data['a']['version']+=1;kept=copy.deepcopy(row())
 click('dialog [type=submit]');until(lambda:'preservado' in txt('#formError'),'divergência na leitura para gravar')
 ok('Corrida após retomar: até a mesma revisão com texto divergente é protegida',writes()==n and row()==kept)
 click('dialog [data-a=close]');closed();review();drop()
 # Bloqueio pontual só na escrita de rascunho do editor, sem afetar a autenticação.
 n=writes();base=copy.deepcopy(row());edit()
 ev("const W=d.defaultView;W.savedSet=W.Storage.prototype.setItem;W.Storage.prototype.setItem=function(k,v){if(k.startsWith('eq:board-drafts:'))throw new DOMException('Cheio','QuotaExceededError');return W.savedSet.call(this,k,v)}")
 field('dialog textarea','Texto ainda copiável')
 ok('Sem espaço: aviso ocorre na edição, antes de perder o texto','Copie o nome' in txt('#formError'))
 prev=len([1 for action,key in actions if action=='eq_read']);click('dialog [type=submit]')
 ok('Sem espaço: não verifica sessão nem envia; formulário conserva o texto',ev('return q("dialog").open&&q("dialog textarea").value==="Texto ainda copiável"') and writes()==n and row()==base and len([1 for action,key in actions if action=='eq_read'])==prev)
 ev("d.defaultView.Storage.prototype.setItem=d.defaultView.savedSet");click('dialog [data-a=close]');closed()
 n=writes();expire_draft('Será limpo na saída');login();review();click('dialog [data-a=close]');closed();logoff();login()
 ok('Sair explicitamente remove o rascunho desse titular',ev('return q("#pilotBoardRecover").hidden') and writes()==n)
def zoom_focus():
 import ctypes as C
 lab.fun(lab.b.web,'webkit_web_view_set_zoom_level',None,lab.P,C.c_double)(lab.b.view,2.0)
 for theme in ['light','dark']:
  edit();ev("d.documentElement.dataset.theme="+json.dumps(theme));field('dialog textarea','Descrição a preservar');base=ev('return [scrollY,q("#scroll").scrollTop]');lab.b.key('Escape')
  until(lambda:pick('dialog [data-a=close]'),'Cancelar focado')
  box=ev('let m=q("dialog"),b=d.activeElement.getBoundingClientRect(),r=m.getBoundingClientRect();return [b.top,b.bottom,r.top,r.bottom,m.scrollTop,scrollY,q("#scroll").scrollTop,innerWidth]')
  ok('A-Q02 '+theme+' Cancelar visível em zoom real sem mover a página',box[0]>=box[2] and box[1]<=box[3] and box[5:7]==base and box[7]<200)
  if lab.D:lab.measure['foco-'+theme]=box;shot('cancelar-zoom-'+theme)
  click('dialog [data-a=close]');closed();edit();ok('A-Q02 '+theme+' reabre sem reaplicar o descarte',ev('return q("dialog textarea").value')==row()['description']);click('dialog [data-a=close]');closed()
with tempfile.TemporaryDirectory() as profile:
 if args.engine=='chromium':lab.b=lab.Chromium()
 else:
  from webkit_driver import Browser,fun,P,S
  lab.fun,lab.P,lab.S=fun,P,S;lab.b=Browser(profile,width=lab.w,height=lab.height)
 try:
  if lab.w==320 and args.engine=='webkit':login();zoom_focus()
  else:scenarios()
  ok('Sem geração no simulador',not server.state.paint.provider_calls)
  if args.engine=='chromium':ok('Sem exceções de página no Chromium',not lab.b.send('errors'))
 finally:
  if lab.D:(lab.D/'resultado.json').write_text(json.dumps(dict(engine=lab.b.version,checks=lab.checks,medidas=lab.measure),indent=2,ensure_ascii=False))
  lab.b.close();server.shutdown()
