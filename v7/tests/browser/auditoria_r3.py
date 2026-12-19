"""Aceite R3: aplicativo real no laboratório local, falhas na fronteira do armazenamento."""
import copy,json,tempfile,threading,time,uuid
import auditoria_r2 as lab
from auditoria_r2 import (Handler,server,book,bid,noteID,board,go,ev,click,ok,wait,until,pick,shot)
args=lab.args
calls=[];flags={}
original=Handler.action
def injected(self,acct,key,action,args):
 if action in ('eq_write','eq_v7_restore'):calls.append(action)
 if action=='eq_read' and flags.get('unreadable'):return self.err(503,'network')
 if action=='eq_write':
  gate=flags.pop('gate',None)
  if gate:gate.wait(18)
  delay=flags.pop('delay',0)
  if delay:time.sleep(delay)
  if flags.pop('refuse',False):
   flags['unreadable']=True;return self.err(503,'network')
  if flags.pop('lose',False):
   flags['unreadable']=True
   emit=self.obj
   self.obj=lambda code,body:emit(503,{'code':'network'}) if code==200 else emit(code,body)
   try:return original(self,acct,key,action,args)
   finally:self.obj=emit
 return original(self,acct,key,action,args)
Handler.action=injected
acct=lambda:server.state.data['a']
writes=lambda:calls.count('eq_write')
def row(table,id):return next((i for i in book()[table] if i['id']==id),None)
def field(sel,value):
 ev('const el=q('+json.dumps(sel)+');el.focus();el.value='+json.dumps(value)+';el.dispatchEvent(new Event("input",{bubbles:true}));')
def text(sel,frame=True):return ev('return q('+json.dumps(sel)+')?.textContent',frame) or ''
def shown(sel):return bool(ev('return q('+json.dumps(sel)+')?.getClientRects().length'))
def settled():until(lambda:not shown('dialog[open]'),'folha fechada')
def press(sel,key):
 ev('q('+json.dumps(sel)+').focus()');lab.b.key(key)
def edit():
 wait('.boardAdmin summary')
 if not ev("return q('.boardAdmin').open"):press('.boardAdmin summary','Return')
 press('.boardAdmin [data-a=rename]','Return');wait('dialog input[name=name]')
def expect_focus():
 return ev("let el=d.activeElement;return !!el?.getClientRects().length&&(el.matches('.boardAdmin summary')||el.matches('.boardAdmin[open] [data-a=rename]'))")
def boards():
 lab.openboard();count=writes();rev=row('boards',bid)['rev']
 edit();lab.b.key('Escape');settled()
 ok('R3-03 Escape intacto volta a controle visível',expect_focus())
 edit();field('dialog textarea','não guardar');lab.b.key('Escape');until(lambda:'Cancelar' in text('#formError'),'aviso ao pressionar Escape')
 ok('R3-03 Escape alterado preserva o texto e explica a saída',shown('dialog[open]') and 'Cancelar' in text('#formError') and ev("return q('dialog textarea').value")== 'não guardar')
 click('dialog [data-a=close]');settled()
 ok('R3-03 cancelar explicitamente não grava e retorna foco',writes()==count and row('boards',bid)['rev']==rev and expect_focus())
 name=('Casa: '+('observações regionais e próximos passos '*4)).strip()
 edit();field('dialog input[name=name]',name)
 gate=flags['gate']=threading.Event();click('dialog [type=submit]')
 until(lambda:writes()>count,'escrita lenta recebida')
 ok('R3-01 nome e descrição protegidos, estado anunciado na própria folha',
    ev("const f=q('dialog form');return f.elements.name.readOnly&&f.elements.description.readOnly&&f.querySelector('[data-a=close]').disabled&&f.querySelector('[role=status]').textContent.includes('Salvando quadro')"))
 press('dialog textarea','x');lab.b.key('Escape');click('dialog [data-a=close]')
 ok('R3-01 digitação, Escape e cancelar não interferem no pedido',shown('dialog[open]') and ev("return q('dialog input[name=name]').value")==name and ev("return !q('dialog textarea').value.includes('não guardar')&&!q('dialog textarea').value.endsWith('x')"))
 shot('quadro-salvando');gate.set();settled()
 ok('R3-03 salvar com título longo devolve o foco ao menu fechado',expect_focus() and not ev("return q('.boardAdmin').open") and row('boards',bid)['name']==name and row('boards',bid)['rev']==rev+1)
 lab.b.key('Return');wait('.boardAdmin [data-a=rename]');ok('R3-03 menu reabre sem atravessar a página',True)
 edit();field('dialog textarea','Cursor preservado')
 flags['unreadable']=True
 # Gesto síncrono: submit enxerga a seleção nativa antes da entrega de select.
 ev("q('dialog textarea').setSelectionRange(3,6,'backward');q('dialog [type=submit]').click()")
 until(lambda:'não foi enviada' in text('#formError') and pick('dialog textarea'),'erro antes de enviar com foco devolvido')
 ok('R3-01 falha antes do envio preserva campos e seleção',pick('dialog textarea') and ev("const a=q('dialog textarea');return !a.readOnly&&a.value==='Cursor preservado'&&a.selectionStart===3&&a.selectionEnd===6&&a.selectionDirection==='backward'"))
 flags.clear();click('dialog [type=submit]');settled()
 ok('R3-01 retentativa edita apenas uma revisão',row('boards',bid)['description']=='Cursor preservado' and row('boards',bid)['rev']==rev+2)
 go('/quadros');wait('.addtile');press('.addtile','Return');wait('dialog input[name=name]');lab.b.key('Escape');settled()
 ok('R3-03 novo quadro intacto volta ao acionador',pick('.addtile'))
 press('.addtile','Return');wait('dialog input[name=name]');field('dialog input[name=name]','Quadro sem modelo')
 count=writes();flags['lose']=True;click('dialog [type=submit]');until(lambda:'Conferir gravação' in text('dialog [type=submit]'),'quadro novo sem recibo')
 ok('R3-01 cria uma só vez e mantém proposta imutável sem recibo',len([b for b in book()['boards'] if b['name']=='Quadro sem modelo'])==1 and ev("return q('dialog input[name=name]').readOnly"))
 flags.clear();click('dialog [type=submit]');settled();wait('.boardMast h1')
 ok('R3-01 confirma criação sem reenviar; quadro novo recebe o foco',writes()==count+1 and pick('.boardMast h1') and text('.boardMast h1')=='Quadro sem modelo')
def note_open(id):
 lab.openboard();click('a[data-a=openNote][data-id="'+id+'"]');wait('#nb')
def note_err():wait('#saveError [data-a=retry]')
def saved():until(lambda:text('#status')=='Salvo na conta','nota salva')
def notes():
 note_open(noteID);count=writes();rev=row('items',noteID)['rev']
 flags['unreadable']=True;field('#nb','Primeira escrita local');note_err()
 ok('R3-02 sem envio: sem mutação nem cópia',writes()==count and row('items',noteID)['rev']==rev and 'não foi enviada' in text('#saveError') and not shown('#saveError [data-a=copyDraft]'))
 flags.clear();click('#saveError [data-a=retry]');saved()
 ok('R3-02 envio posterior confirma uma revisão',row('items',noteID)['rev']==rev+1 and writes()==count+1)
 count=writes();flags['lose']=True;field('#nb','Recebido sem recibo');note_err();click('#saveError [data-a=retry]');until(lambda:text('#status')=='Alterações pendentes','conferência ainda sem conexão');note_err()
 ok('R3-02 offline continua pendente sem simular conflito',row('items',noteID)['rev']==rev+2 and writes()==count+1 and 'nesta aba' in text('#saveError') and not shown('#saveError [data-a=copyDraft]'))
 shot('nota-conferir')
 with server.state.lock:
  other=next(i for i in book()['items'] if i['type']=='task');other['title']='Outra sessão: preservar';other['rev']+=1;acct()['version']+=1
 flags.clear();click('#saveError [data-a=retry]');saved()
 ok('R3-02 recibo conciliado sem reescrever caderno ou irmão',row('items',noteID)['rev']==rev+2 and writes()==count+1 and row('items',other['id'])['title']=='Outra sessão: preservar')
 count=writes();flags.update(lose=True,delay=1.2);field('#nb','A, enviado')
 until(lambda:writes()>count,'envio A');field('#nb','B, digitado durante o envio');note_err()
 ok('R3-02 conserva B enquanto A foi aceito',ev("return q('#nb').value")=='B, digitado durante o envio' and row('items',noteID)['body']=='A, enviado')
 flags.clear();click('#saveError [data-a=retry]');saved()
 ok('R3-02 confirma A e salva somente B como nova revisão',writes()==count+2 and row('items',noteID)['body']=='B, digitado durante o envio' and row('items',noteID)['rev']==rev+4)
 # O POST saiu, mas não foi aplicado: a próxima conferência repete o CAS, uma vez.
 count=writes();flags['refuse']=True;field('#nb','Enviado sem chegar ao armazenamento');note_err()
 ok('R3-02 operação recusada antes do commit mantém revisão',row('items',noteID)['rev']==rev+4 and writes()==count+1)
 flags.clear();click('#saveError [data-a=retry]');saved()
 ok('R3-02 CAS recusado é repetido uma vez',row('items',noteID)['rev']==rev+5 and writes()==count+2)
 # Cada contraprova começa em um perfil de nota diferente, com o mesmo caderno.
 for mode in ('alterada','movida','excluída','mesma revisão'):
  ident=ids[mode];note_open(ident);flags['refuse' if mode=='mesma revisão' else 'lose']=True;field('#nb','Texto do pedido');note_err();count=writes()
  with server.state.lock:
   target=row('items',ident)
   if mode=='excluída':
    clone=dict(target,id=str(uuid.uuid4()));book()['items'].append(clone);book()['items'].remove(target)
   else:
    target['rev']+=1
    if mode=='mesma revisão':target.update(body='Texto do pedido',updatedAt='2026-12-18T12:30:00.000Z')
    elif mode=='movida':target['boardId']=next(b['id'] for b in book()['boards'] if b['id']!=bid)
    else:target['title']='Título remoto: mesmo corpo'
   acct()['version']+=1
  before=copy.deepcopy(book());flags.clear();click('#saveError [data-a=retry]');wait('#saveError [data-a=copyDraft]')
  ok('R3-02 '+mode+' não é confirmação, não escreve e conserva texto local',writes()==count and before==book() and ev("return q('#nb').value")=='Texto do pedido' and 'mudou' in text('#saveError'))
  click('.noteConflict summary')
  ok('R3-02 permite conferir estado remoto: '+mode,
     'não estava disponível' in text('.noteConflict') if mode=='excluída' else 'Texto do pedido' in text('.noteConflict'))
  # Escolha deliberada de cópia, após conferir o original. Sai sem beforeunload.
  click('#saveError [data-a=copyDraft]')
  until(lambda:writes()==count+1 and not shown('dialog[open]') and not shown('#saveError [data-a=copyDraft]'),'cópia a pedido')
  ok('R3-02 cópia explícita preserva original: '+mode,row('items',ident)==next((i for i in before['items'] if i['id']==ident),None) and len(book()['items'])==len(before['items'])+1)
def backup():
 go('/conta');until(lambda:bool(text('#saved-summary',False)),'conta')
 server.state.mode='network';click('[data-action=export]',False);until(lambda:'exportar' in text('#account-status',False),'exportação falha')
 ok('Cópia: falha real de exportação',True)
 server.state.mode='nenhum';click('[data-action=export]',False);until(lambda:'solicitado' in text('#account-status',False),'exportação solicitada')
 ok('Cópia: novo pedido não promete download concluído',True)
 version=acct()['version'];fixture=json.dumps(dict(book(),format='entrequadros',version=4))
 ev("const f=new File(["+json.dumps(fixture)+"],'sintetico.json',{type:'application/json'});const dt=new DataTransfer();dt.items.add(f);q('#backup-file').files=dt.files;q('#backup-file').dispatchEvent(new Event('change',{bubbles:true}))",False)
 until(lambda:ev("return q('#restore-dialog').open",False),'prévia da cópia')
 ok('Cópia: prévia foca Cancelar',ev("return d.activeElement.matches('[data-action=cancel-restore]')",False))
 click('[data-action=cancel-restore]',False)
 ok('Cópia: cancelamento não toca a conta',acct()['version']==version and 'eq_v7_restore' not in calls)
ids={mode:str(uuid.uuid5(uuid.NAMESPACE_URL,'aceite-r3-'+mode)) for mode in ('alterada','movida','excluída','mesma revisão')}
for mode,id in ids.items():book()['items'].append(dict(row('items',noteID),id=id,title=mode,body='rascunho de teste'))
with tempfile.TemporaryDirectory() as profile:
 if args.engine=='chromium':lab.b=lab.Chromium()
 else:
  from webkit_driver import Browser,fun,P,S
  lab.fun,lab.P,lab.S=fun,P,S;lab.b=Browser(profile,width=lab.w,height=lab.height)
 try:
  lab.enter();backup();boards();notes()
  ok('Sem geração, nem no simulador',not server.state.paint.provider_calls)
  if args.engine=='chromium':ok('Chromium sem erros de página',not lab.b.send('errors'))
 finally:
  if lab.D:(lab.D/'resultados.json').write_text(json.dumps(dict(engine=lab.b.version,width=lab.w,checks=lab.checks),indent=2,ensure_ascii=False))
  lab.b.close();server.shutdown()
