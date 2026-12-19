"""Aceite R2: uma jornada, dois motores. Só dados fictícios e servidores em loopback.
python3 v7/tests/browser/auditoria_r2.py 390 [--engine webkit|chromium] [--out DIR]
"""
import argparse, copy, json, sys, subprocess, tempfile, threading, time, uuid
from datetime import date,timedelta
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE.parent/'laboratorio'),str(HERE/'base')]
import servidor
arg=argparse.ArgumentParser(description=__doc__)
arg.add_argument('width',type=int,choices=[320,390,1280]);arg.add_argument('--engine',choices=['webkit','chromium'],default='webkit');arg.add_argument('--out',type=Path)
arg.add_argument('--consulta',action='store_true',help='Somente o ensaio de consulta; em 320 px usa altura de 480 px.')
args=arg.parse_args(); w=args.width; height=480 if w==320 and args.consulta else 900 if w>820 else 844; D=args.out
if D:D.mkdir(parents=True,exist_ok=True)
class Handler(servidor.Handler):
    def action(self,acct,key,action,args):
        if action in ('eq_write','eq_v7_commit'):self.st.writes=getattr(self.st,'writes',0)+1
        if action=='eq_read':
            self.st.reads=getattr(self.st,'reads',0)+1
            fence=getattr(self.st,'step_read_fence',None)
            if fence:
                arrived,resume=fence;arrived.set()
                self.st.lock.release()
                try:assert resume.wait(20),'leitura da fixture não liberada'
                finally:self.st.lock.acquire()
            if getattr(self.st,'step_read_error',False):return self.err(503,'network')
            older=getattr(self.st,'step_old_read',None)
            if older:return self.obj(200,older)
        if action=='eq_head':
            self.st.receipt_heads=getattr(self.st,'receipt_heads',0)+1
            change=getattr(self.st,'on_step_head',None)
            if change:
                self.st.on_step_head=None
                change()  # O servidor já tem o lock; o marcador desta resposta conterá a nova versão.
        if action=='eq_v7_commit' and getattr(self.st,'slow_task',False):
            self.st.slow_task=False
            time.sleep(.8) # torna observável a navegação feita antes da confirmação da linha.
        return super().action(acct,key,action,args)
server=servidor.ThreadingHTTPServer(('127.0.0.1',0),Handler)
base='http://127.0.0.1:'+str(server.server_port);server.state=servidor.State(base)
threading.Thread(target=server.serve_forever,daemon=True).start()
book=lambda:server.state.data['a']['snapshot']
bid=next(x['id'] for x in book()['boards'] if x['name']=='Casa')
board='/quadros?quadro='+bid
title='Caderno de campo: observações sobre a visita ao acervo e encaminhamentos para a próxima reunião de trabalho'
noteID=str(uuid.uuid5(uuid.NAMESPACE_URL,'ensaio-r2-nota'))
def populate():
 s=book();s['items']=[i for i in s['items'] if i['boardId']!=bid]
 common=dict(boardId=bid,rev=1,createdAt='2026-12-09T09:00:00.000Z',pinned=False,date='',links=[],subtasks=[])
 for i in range(24):
  s['items'].append(dict(common,id=str(uuid.uuid5(uuid.NAMESPACE_URL,'ensaio-r2-tarefa'+str(i))),type='task',title='Item %02d: conferir a ficha do acervo'%i,updatedAt='2026-12-10T09:%02d:00.000Z'%(59-i),done=i>=20))
 s['items'].append(dict(common,id=noteID,type='note',title=title,updatedAt='2026-12-11T10:00:00.000Z',body='# Visita ao acervo\n\n'+'\n\n'.join('Parágrafo: observação sintética do acervo e dos próximos passos.' for _ in range(90))))
def task_state(id):
 with server.state.lock:
  task=next(i for i in book()['items'] if i['id']==id)
  return task['rev'],task['done']
def task_box(id):return 'input[data-a="toggleTask"][data-id="'+id+'"]'
def task_lane(id,lane):
 return ev('return q('+json.dumps(task_box(id))+')?.closest(".taskLane")?.dataset.status')==lane
def available_tasks():return [i for i in book()['items'] if i['type']=='task' and not i['done']]
def mark_all():
 with server.state.lock:
  for i in available_tasks():i['done']=True
populate()
class Chromium:
 def __init__(self):
  self.p=subprocess.Popen(['node',str(HERE/'chromium-driver.cjs'),base,str(w),str(height)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
  self.version=json.loads(self.p.stdout.readline())['version']
 def send(self,cmd,arg=None):
  self.p.stdin.write(json.dumps([cmd,arg])+'\n');self.p.stdin.flush()
  r=json.loads(self.p.stdout.readline())
  if 'error' in r:raise AssertionError(r['error'])
  return r.get('val')
 def js(self,expr):return self.send('js',expr)
 def pump(self,s):time.sleep(s)
 def key(self,k):self.send('key',k)
 def png(self,p):self.send('png',str(p))
 def close(self):
  if self.p.poll() is None:
   self.send('end');self.p.stdin.close();self.p.wait(20)
def go(path):
 if args.engine=='chromium':b.send('go',path)
 else:fun(b.web,'webkit_web_view_load_uri',None,P,S)(b.view,(base+path).encode())
 b.pump(.38)
def ev(js,frame=True):
 doc="document.querySelector('iframe')?.contentDocument" if frame else 'document'
 return b.js("(()=>{const d="+doc+";if(!d)return null;const q=s=>d.querySelector(s),qa=s=>[...d.querySelectorAll(s)],sc=q('#scroll');"+js+"})()")
def click(sel,frame=True):
 if not ev('let el=q('+json.dumps(sel)+');if(!el||!el.getClientRects().length)return false;el.click();return true',frame):
  raise AssertionError('controle ausente: '+sel)
def tap(sel):
 if args.engine=='chromium' and w<700:b.send('tap',sel)
 else:click(sel)
def until(condition,desc,attempts=75):
 for _ in range(attempts):
  try:
   if condition():return
  except AssertionError as error:
   if 'Execution context was destroyed' not in str(error):raise
  b.pump(.10)
 raise AssertionError('tempo excedido: '+desc)
def wait(sel):until(lambda:ev('return !!q('+json.dumps(sel)+')?.getClientRects().length'),sel)
def pick(f):
 return ev('return d.activeElement.matches('+json.dumps(f)+')')
checks={};measure={}
def ok(k,v):
 print(k,v,flush=True);checks[k]=bool(v);assert v,k
def shot(name):
 if D:b.png(D/(str(w)+'-'+name+'.png'))
def enter():
 go('/entrar')
 if args.engine=='chromium':
  b.send('outerButton','Continuar com Google');b.send('outerButton','Caderno sintético A');wait('.tile');return
 def by_text(s):
  return ev("let e=qa('button,a').find(e=>e.innerText.trim()==="+json.dumps(s)+");if(!e)return false;e.click();return true",False)
 until(lambda:by_text('Continuar com Google'),'entrar');until(lambda:by_text('Caderno sintético A'),'acessar perfil sintético');wait('.tile')
def openboard():
 go(board);wait('input[data-a="toggleTask"]')
def status_filter(status):
 ev("const f=q('#taskStatus');f.value="+json.dumps(status)+";f.dispatchEvent(new Event('change',{bubbles:true}))")
def sel(status):return '.taskLane[data-status="'+status+'"] input[data-a="toggleTask"]'
def toggle_twice():
 ids=ev("return qa("+json.dumps(sel('open'))+").slice(0,3).map(e=>e.dataset.id)")
 ev("q("+json.dumps(sel('open'))+").focus();sc.scrollTop=0")
 for n in range(2):
  old=ev('return sc.scrollTop')
  b.key('space');expected=ids[n+1]
  until(lambda:ev('return d.activeElement.dataset.id')==expected,'foco na linha vizinha '+str(n))
  delta=abs(ev('return sc.scrollTop')-old);measure['deslocamento-'+str(n+1)]=delta
  ok('R2-01 conclusão consecutiva '+str(n+1),delta<135 and ev("return d.activeElement.closest('.taskLane').dataset.status==='open'"))
 ok('R2-01 mensagem e localização',ev("return q('#taskChangeStatus').textContent.includes('Concluída')&&!q('[data-a=locateTaskChange]').hidden"))
 reopened=ids[1];rev,done=task_state(reopened);assert done
 click('[data-a=locateTaskChange]');ok('R2-01 localização é intencional',pick(task_box(reopened)))
 group=ev("return qa("+json.dumps(sel('done'))+").map(e=>e.dataset.id)")
 pos=group.index(reopened);neighbor=group[pos+1] if pos+1<len(group) else group[pos-1]
 b.key('space')
 until(lambda:task_state(reopened)==(rev+1,False) and task_lane(reopened,'open'),
       'item localizado reaberto na conta sintética e na lista')
 ok('R2-01 reabre sem seguir ao outro grupo',pick(task_box(neighbor)) and task_lane(neighbor,'done') and
    ev("return q('#taskChangeStatus').textContent.includes('Reaberta: Item 01')"))
 click('[data-a=taskView][data-id=columns]');status_filter('open')
 ev("q("+json.dumps(sel('open'))+").focus()");b.key('space')
 until(lambda:ev("return q('#taskChangeStatus').textContent.includes('Concluída')"),'Colunas/Abertas')
 ok('R2-01 colunas, filtro e foco local',pick(sel('open')) and ev("return q('.taskLanes').dataset.layout==='columns'"))
def moving_focus():
 status_filter('all')
 # A e B são tarefas diferentes e a ficha focada continua identificável mesmo após a ordenação.
 for mode in ('summary','command','outside','shell'):
  ids=ev("return qa("+json.dumps(sel('open'))+").slice(0,2).map(e=>e.dataset.id)")
  a='input[data-a=toggleTask][data-id="'+ids[0]+'"]';row='.boardTask[data-board-item="'+ids[1]+'"]'
  summary=row+' .taskActionsMenu summary';action=row+' .boardLinkAction'
  btarget=summary if mode=='summary' else action if mode=='command' else '.boardJump summary' if mode=='outside' else '[data-act=tema]'
  rev=next(x['rev'] for x in book()['items'] if x['id']==ids[0]);server.state.slow_task=True
  ev('q('+json.dumps(a)+').focus()');b.key('space')
  until(lambda:ev('return q('+json.dumps(a)+')?.disabled'),'gravação de A em curso')
  if mode=='command':ev('q('+json.dumps(summary)+').focus()');b.key('Return');wait(action)
  if mode=='summary':ev('q('+json.dumps(summary)+').parentElement.open=false')
  ev('q('+json.dumps(btarget)+').focus()',mode!='shell')
  until(lambda:ev('return q('+json.dumps(a)+')?.closest(".taskLane")?.dataset.status==="done"'),'linha A confirmada')
  if mode=='shell':kept=ev('return d.activeElement.matches('+json.dumps(btarget)+')',False)
  else:kept=pick(btarget)
  ok('R2-01 latência 800 ms, preserva '+mode,kept)
  if mode in ('summary','command'):
   ok('R2-01 mantém abertura original '+mode,ev('return q('+json.dumps(summary)+').parentElement.open')==(mode=='command'))
  ok('R2-01 sem duplicar gravação '+mode,len([x for x in book()['items'] if x['id']==ids[0] and x['done'] and x['rev']==rev+1])==1)
 # A resposta não deve apagar um novo filtro sem resultados nem deslocar seu controle.
 changed=ev('return q('+json.dumps(sel('open'))+').dataset.id')
 a=task_box(changed);rev,done=task_state(changed);assert not done
 with server.state.lock:
  task=next(i for i in book()['items'] if i['id']==changed)
  task['subtasks']=[dict(id=str(uuid.uuid4()),title='Etapa fora do filtro',done=False)]
 openboard()
 server.state.slow_task=True
 ev('q('+json.dumps(a)+').focus()');b.key('space')
 until(lambda:ev('return q('+json.dumps(a)+')?.disabled'),'gravação antes do novo filtro')
 ev("q('.taskOptions').open=true;let f=q('#taskDue');f.focus();f.value='today';f.dispatchEvent(new Event('change',{bubbles:true}))")
 until(lambda:task_state(changed)==(rev+1,True) and ev("return !!q('#taskChangeStatus').textContent"),
       'confirmação do item sob o novo filtro')
 today_empty=lambda:ev("return !!q('.taskFilterEmpty')&&q('#taskDue').value==='today'&&q('#taskStatus').value==='all'")
 ok('R2-01 respeita filtro alterado durante a gravação',pick('#taskDue') and today_empty())
 ok('E4 filtro trocado não transplanta o texto nem a ação da subtarefa',
    ev("return q('#taskChangeStatus').textContent.startsWith('Concluída:')&&!q('#taskChangeStatus').textContent.includes('em aberto')&&q('[data-a=openTaskStep]').hidden"))
 locate='[data-a=locateTaskChange]'
 ev('q('+json.dumps(locate)+').focus()');b.key('Return')
 section='.taskOutsideFilter'
 ok('R2-01 localizar fora do filtro revela e foca a tarefa certa',
    ev("const t=q("+json.dumps(section+' '+a)+");if(!t)return false;const r=t.getBoundingClientRect(),s=sc.getBoundingClientRect();"
       "return t.checked&&r.width>0&&r.top>=s.top-2&&r.bottom<=s.bottom+2&&t===d.activeElement"))
 ok('R2-01 localizar mantém filtro, endereço e item único',today_empty() and ev(
    'return qa('+json.dumps(a)+').length===1&&!new URL(d.defaultView.parent.location.href).searchParams.has("item")'))
 shot('tarefa-fora-do-filtro')
 tap('[data-a=dismissTaskReveal]')
 ok('R2-01 volta aos resultados sem mexer no filtro ou na tarefa',pick(locate) and today_empty() and
    not ev('return !!q('+json.dumps(section)+')') and task_state(changed)==(rev+1,True))
 tap(locate);wait(section+' '+a)
 ev("let f=q('#taskDue');f.focus();f.value='all';f.dispatchEvent(new Event('change',{bubbles:true}))")
 ok('R2-01 novo filtro fecha a revelação sem duplicar nem roubar foco',pick('#taskDue') and task_lane(changed,'done') and
    ev('return qa('+json.dumps(a)+').length===1&&!q('+json.dumps(section)+')&&q('+json.dumps(locate)+').hidden'))
def section_tests(empty=False):
 for key,next_action in [('task','newItem'),('goal','newItem'),('routine','routineNew'),('note','newNote')]:
  ev("q('.boardMast h1').focus();sc.scrollTop=0");b.key('Tab')
  ok('R2-02 atalho antes dos itens '+key+str(empty),pick('.boardJump summary'))
  b.key('Return');wait('.boardJump[open] nav')
  if key=='task':b.key('Tab');b.key('Return')
  else:tap('[data-a=boardSection][data-id="'+key+'"]')
  until(lambda:pick('[data-type="'+key+'"] .sectionHead h2'),key)
  ok('R2-02 foco e rolagem '+key+str(empty),ev("let r=d.activeElement.getBoundingClientRect(),s=sc.getBoundingClientRect();return r.top>=s.top-2&&r.bottom<=s.bottom"))
  b.key('Tab');ok('R2-02 próximo controle '+key+str(empty),pick('[data-type="'+key+'"] [data-a="'+next_action+'"]'))
 if not empty:shot('atalho-notas')
def note_tests():
 click('[data-a=openNote][data-id="'+noteID+'"]');wait('#nb')
 for label,st in [('longo',title),('palavra','X'*120),('curto','Acervo'),('vazio','')]:
  ev("let t=q('#nt');t.value="+json.dumps(st)+";t.dispatchEvent(new Event('input',{bubbles:true}));q('#nb').focus();q('#nb').setSelectionRange(50,91);q('#nb').scrollTop=185;")
  before=ev("let a=q('#nb');return [a.selectionStart,a.selectionEnd,a.scrollTop]")
  click('#mdPreviewTab');wait('#noteReadingTitle')
  data=ev("let h=q('#noteReadingTitle');return {text:h.textContent,h:h.offsetHeight,w:h.clientWidth,sw:h.scrollWidth,lh:parseFloat(d.defaultView.getComputedStyle(h).lineHeight),wide:sc.scrollWidth-sc.clientWidth,field:q('#nt').hidden}")
  measure['titulo-'+label]=data
  ok('R2-03 leitura '+label,data['text']==(st or 'Nota sem título') and data['sw']<=data['w']+1 and data['wide']<=1 and data['field'] and (label not in ['longo','palavra'] or data['h']>2*data['lh']))
  if label=='longo':
   ok('R2-03 título principal único e seção de leitura subordinada',ev("return qa('.editor h1:not([hidden])').length===1&&q('#noteReadingTitle').tagName==='H1'&&q('#mdPreview h2')?.textContent==='Visita ao acervo'"))
   shot('leitura-clara')
  click('#mdWriteTab')
  ok('R2-03 preserva seleção/rolagem '+label,ev("let a=q('#nb');return [a.selectionStart,a.selectionEnd,a.scrollTop]")==before)
 # Tema escuro e persistência da nota sem título (o texto continua salvo).
 until(lambda:ev("return q('#status').textContent==='Salvo na conta'"),'salvamento de nota')
 click('[data-act=tema]',False);b.pump(.2);go(board);wait('[data-a=openNote]');click('[data-a=openNote][data-id="'+noteID+'"]');wait('#nb');click('#mdPreviewTab')
 ok('R2-03 releitura escura sem perda',ev("return !q('#noteReadingTitle').hidden&&q('#noteReadingTitle').textContent==='Nota sem título'&&q('#mdPreview').textContent.includes('observação sintética')") and ev("return q('.q7App').dataset.theme==='dark'",False))
 shot('leitura-escura')
def capture_name(label):
 ev("q('dialog input[name=title]').value="+json.dumps(label)+";q('dialog select[name=boardId]').value="+json.dumps(bid))
def focus_tests():
 mark_all();go('/foco');start='[data-a=focusCaptureTask]';wait(start);tap(start);wait('dialog form');capture_name('Não gravar')
 click('dialog [data-a=close]');ok('R2-04 cancelar não cria',not available_tasks())
 tap(start);wait('dialog form');capture_name('Passo criado no Foco');click('dialog [type=submit]');wait('.dayChoiceRemove')
 ok('R2-04 escolha sem reencontrar e sem prazo',len(available_tasks())==1 and not available_tasks()[0]['date'] and ev("return q('.dayChoiceRow').textContent.includes('Passo criado no Foco')"))
 shot('foco-hoje');tap('.dayChoiceRemove');until(lambda:not ev("return !!q('.dayChoiceRemove')"),'retirar');ok('R2-04 retirar não conclui',len(available_tasks())==1)
 mark_all();go('/foco');wait(start);tap(start);wait('dialog form');capture_name('Etapa parcial')
 # Simula uma falha pontual ao escrever a escolha local, depois da gravação da tarefa.
 ev("""const win=d.defaultView,p=win.IDBObjectStore.prototype,orig=p.put;
 p.put=function(v,...rest){if(this.name==='contas'&&v?.ids?.length&&this.transaction.db.name==='entrequadros.escolhas-hoje.v1'){p.put=orig;throw Error('indisponibilidade sintética');}return orig.call(this,v,...rest)}""")
 click('dialog [type=submit]');wait('#notice button')
 pid=available_tasks()[0]['id'];rev=available_tasks()[0]['rev']
 ok('R2-04 falha parcial é explícita',len(available_tasks())==1 and ev("return q('#notice').textContent.includes('Tarefa guardada')&&q('#notice').textContent.includes('não foi confirmada')"))
 tap('#notice button');wait('.dayChoiceRemove');ok('R2-04 repetir só a seleção',len(available_tasks())==1 and available_tasks()[0]['id']==pid and available_tasks()[0]['rev']==rev and ev('return q(".dayChoiceRemove").dataset.id')==pid)
 tap('.dayChoiceRemove');until(lambda:not ev("return !!q('.dayChoiceRemove')"),'retirar')
 go('/quadros');wait('[data-a=captureTask]');click('[data-a=captureTask]');wait('dialog form');capture_name('Captura de visão geral');click('dialog [type=submit]');wait('[data-a=capturedTask]')
 go('/foco');wait('[data-a=focusChooseTask]');ok('R2-04 captura genérica não escolhe para hoje',len(available_tasks())==2 and not ev("return !!q('.dayChoiceRemove')"))
 # Se a data confirmada muda após abrir a folha, não escolher silenciosamente o novo dia.
 mark_all();go('/foco');wait(start);tap(start);wait('dialog form');capture_name('Virada de dia')
 old_date=servidor.today(); next_day=(date.fromisoformat(old_date)+timedelta(days=1)).isoformat()
 events=len(server.state.data['a']['events'])
 click('dialog [data-a=addDate]');ev("q('dialog input[name=date]').value="+json.dumps(next_day))
 with server.state.lock:servidor.today=lambda:next_day
 click('dialog [type=submit]');wait('#notice button')
 ok('R2-04 virada do dia pede novo gesto',ev("return q('#notice').textContent.includes('O dia mudou')&&!q('.dayChoiceRow')"))
 tap('#notice button');wait('.dayChoiceRemove');one=available_tasks()
 ok('R2-04 novo dia sem duplicar nem alterar prazo/pinceladas',len(one)==1 and one[0]['date']==next_day and len(server.state.data['a']['events'])==events)
def last_empty():
 mark_all();s=book()
 # Quadro vazio, título longo, e depois uma única tarefa no grupo de origem.
 with server.state.lock:
  s['boards']=list(s['boards'])
  next(b for b in s['boards'] if b['id']==bid)['name']='Acervo '+('regional '*8)
  only=next(i for i in s['items'] if i['boardId']==bid and i['type']=='task');single=only['id']
  s['items']=[i for i in s['items'] if i['boardId']!=bid]
 go(board);wait('.boardMast h1');section_tests(True)
 ok('R2-02 vazio / nome longo sem overflow',ev("return sc.scrollWidth<=sc.clientWidth+1"))
 with server.state.lock:
  only['done']=False;s['items'].append(only)
 openboard();ev("q('input[data-a=toggleTask]').focus()");b.key('space')
 until(lambda:pick('.taskLane[data-status=open] h3'),'título do último grupo')
 ok('R2-01 última tarefa, grupo vazio',ev("return !!q('.taskLane[data-status=open] .taskLaneEmpty')"))
 click('[data-a=locateTaskChange]');ok('R2-01 reencontra último item',ev('return d.activeElement.dataset.id')==single)
 status_filter('done');ev("q('input[data-a=toggleTask]').focus()");b.key('space')
 until(lambda:pick('.taskLane[data-status=done] h3'),'última concluída no filtro')
 ok('R2-01 última concluída em Concluídas',ev("return !q('.taskLane[data-status=done] input')"))
def local_receipt():
 # O título e os IDs vêm do caderno sintético. Nenhuma rota ou chamada de produção.
 from copy import deepcopy
 sid=lambda text:str(uuid.uuid5(uuid.NAMESPACE_URL,'e4:'+text))
 tasks=[dict(id=sid(str(j)),boardId=bid,type='task',title='Ficha %03d'%j,rev=1,done=False,
             createdAt='2026-12-02T00:00:00.000Z',updatedAt='2026-12-02T%02d:%02d:00.000Z'%divmod(j,60),
             date='',pinned=False,links=[],subtasks=[]) for j in range(249)]
 link='[data-a=openTaskStep]';state='#taskChangeStatus'
 for pos,count,mode,unique,long in [(0,0,'list',False,False),(179,0,'columns',False,False),
       (0,1,'columns',False,False),(0,3,'list',False,False),(179,1,'list',False,True),(179,1,'columns',False,'extremo'),(179,3,'columns',False,False),
       (248,0,'list',False,False),(248,1,'columns',False,False),(248,3,'list',False,False),(0,1,'columns',True,False)]:
  with server.state.lock:
   rows=deepcopy(tasks[:1] if unique else tasks)
   changed=rows[-1-pos]
   if long:changed['title']='Acervo municipal '+'X'*(1536 if long=='extremo' else 95)
   steps=[dict(id=sid('archived'),title='Etapa pronta',done=True)]+[
    dict(id=sid('step'+str(j)),title=('Conferir '+'Y'*(1536 if long=='extremo' else 96) if long else 'Etapa %d'%j),done=False) for j in range(count)]
   changed['subtasks']=deepcopy(steps);book()['items']=rows;server.state.data['a']['version']+=1
  openboard()
  dark=count in (1,3) and mode=='list'
  if ev('return q(".q7App").dataset.theme==="dark"',False)!=dark:click('[data-act=tema]',False)
  click('[data-a=taskView][data-id='+mode+']');status_filter('open')
  ident=changed['id'];box=task_box(ident);rev=server.state.data['a']['version'];art=server.state.data['a']['art_version']
  ids=ev('return qa('+json.dumps(sel('open'))+').map(e=>e.dataset.id)')
  assert ids[pos]==ident
  neighbor=ids[pos+1] if pos+1<len(ids) else ids[pos-1] if pos else None
  ev('const e=q('+json.dumps(box)+');e.scrollIntoView({block:"center"});e.focus({preventScroll:true})')
  y=ev('return sc.scrollTop');b.key('space');until(lambda:ev('return !!q("#taskChangeStatus")?.textContent'),'recibo confirmado')
  label=('única' if unique else str(pos+1))+'-'+str(count)+'-'+mode
  geometry=ev("""const r=q('.taskChangeFeedback'), visible=e=>{const box=e.getBoundingClientRect(),v=sc.getBoundingClientRect();
   const x=box.left+box.width/2,y=box.top+box.height/2,win=d.defaultView,iframe=win.frameElement,fr=iframe.getBoundingClientRect();
   return box.width>0&&box.height>0&&box.top>=v.top-1&&box.bottom<=v.bottom+1&&box.left>=v.left-1&&box.right<=v.right+1&&
    e.contains(d.elementFromPoint(x,y))&&win.parent.document.elementFromPoint(fr.left+x,fr.top+y)===iframe};
   const actions=[...r.querySelectorAll('button:not([hidden]),a:not([hidden])')];return {
   visible:visible(q('#taskChangeStatus')),actions:actions.every(visible),box:visible(d.activeElement),
   height:q('#taskChangeStatus').getBoundingClientRect().height,targets:actions.every(e=>e.offsetHeight>=44&&e.offsetWidth>=44),
   overflow:sc.scrollWidth-sc.clientWidth,scroll:sc.scrollTop,focus:d.activeElement.dataset.id||d.activeElement.tagName}""")
  geometry['delta']=round(geometry.pop('scroll')-y,1);measure['recibo-'+label]=geometry
  print('E4 GEOMETRIA',label,geometry,flush=True)
  if long or pos==248:shot('recibo-'+label)
  ok('E4 recibo, alvos e foco inteiros '+label,all(geometry[k] for k in ('visible','actions','box','targets')) and
     geometry['overflow']<=1 and geometry['focus']==(neighbor or 'H3') and (pos!=179 or abs(geometry['delta'])<=2))
  text=ev('return q("#taskChangeStatus").textContent')
  preview=lambda t:t+'.' if len(t)<=128 else t[:64].rstrip()+'…'
  expected='Concluída: '+preview(changed['title'])+(' Subtarefa em aberto: '+preview(steps[1]['title']) if count==1 else ' 3 subtarefas em aberto.' if count else '')
  assert text==expected and ev('return !q("[data-a=locateTaskChange]").hidden&&q("#taskStatus").value==="open"')
  assert ev('return q("[data-a=openTaskStep]").hidden')==(not count)
  if count:
   assert ev('return q("[data-a=openTaskStep]").textContent')==('Ver subtarefa' if count==1 else 'Ver primeira em aberto')
   ev('q("[data-a=openTaskStep]").focus()');b.key('Return')
   goal='dialog [data-a=detailSubToggle][data-id="'+steps[1]['id']+'"]'
   until(lambda:pick(goal),'uma ativação chega à primeira pendência')
   assert ev("return q('dialog #sheetTitle').textContent==='Subtarefas'&&!q('dialog h3')&&!!(q('dialog .subList').compareDocumentPosition(q('dialog form'))&4)")
   assert ev('return d.activeElement.getAttribute("aria-checked")==="false"')
   assert ev('return d.activeElement.getAttribute("aria-label")')==steps[1]['title']
   until(lambda:ev('return new URL(location.href).searchParams.get("subtarefa")',False)==steps[1]['id'],'endereço da subtarefa na janela')
   b.key('Escape');until(lambda:pick(link),'Escape devolve o foco ao atalho vivo')
   assert ev('return !q("dialog").open&&q("#taskStatus").value==="open"')
  saved=next(i for i in book()['items'] if i['id']==ident)
  ok('E4 uma revisão, nenhuma escrita por navegação '+label,saved['rev']==2 and saved['done'] and saved['subtasks']==steps and
     server.state.data['a']['version']==rev+1 and server.state.data['a']['art_version']<=art+1)
  cases={(179,0,'columns'):'locate',(179,1,'list'):'link',(179,1,'columns'):'changed-escape',
         (179,3,'columns'):'changed-back',(248,3,'list'):'back',(248,1,'columns'):'outside',(248,0,'list'):'removed-neighbor'}
  case=cases.get((pos,count,mode))
  if case:receipt_focus_recovery(case,ident,neighbor)
def receipt_focus_recovery(case,ident,neighbor):
 link='[data-a=openTaskStep]';locate='[data-a=locateTaskChange]'
 y=ev('return sc.scrollTop');version=server.state.data['a']['version']
 if case in ('changed-escape','changed-back','back'):
  ev('q('+json.dumps(link)+').focus()');b.key('Return')
  until(lambda:ev('return !!q("dialog[open]")') and ev('return new URL(location.href).searchParams.has("subtarefa")',False),'folha da mesma tarefa')
 elif case=='outside':ev('q("[data-act=tema]").focus()',False)
 else:ev('q('+json.dumps(locate if case in ('locate','removed-neighbor') else link)+').focus()')
 changed=case!='back'
 if changed:
  with server.state.lock:
   task=next(i for i in book()['items'] if i['id']==ident)
   step=next((x for x in task['subtasks'] if not x['done']),None)
   if step:step['done']=True
   else:task['subtasks'].append(dict(id=str(uuid.uuid4()),title='Etapa da segunda sessão',done=False))
   task['rev']+=1;server.state.data['a']['version']+=1
   if case=='removed-neighbor':book()['items']=[i for i in book()['items'] if i['id']!=neighbor]
  ev('q("iframe").contentWindow.postMessage({type:"eq-refresh"},location.origin)',False)
  until(lambda:ev('return !q("#taskChangeStatus")?.textContent'),'recibo vencido eliminado ainda na origem')
 if case=='changed-escape':b.key('Escape')
 elif 'back' in case:ev('history.back()',False)
 if case=='outside':
  ok('E4.1 sincronização não toma o foco externo',ev('return d.activeElement.matches("[data-act=tema]")',False))
 else:
  until(lambda:pick(sel('open') if case=='removed-neighbor' else task_box(neighbor)),'foco na vizinha após '+case)
  usable=ev('let r=d.activeElement.getBoundingClientRect(),v=sc.getBoundingClientRect();return !q("dialog[open]")&&q("#taskStatus").value==="open"&&!q("#taskChangeStatus").textContent&&!q("[data-a=openTaskStep]:not([hidden])")&&r.top>=v.top-1&&r.bottom<=v.bottom+1')
  after=ev('return sc.scrollTop');delta=after-y
  minimum=ev('const r=d.activeElement.getBoundingClientRect(),v=sc.getBoundingClientRect(),dy='+str(delta)+';return Math.min(0,r.top+dy-v.top)+Math.max(0,r.bottom+dy-v.bottom)')
  ok('E4.1 foco e posição após '+case,usable and abs(delta-(minimum if case=='removed-neighbor' else 0))<=2)
  b.key('Tab');ok('E4.1 Tab não volta ao topo '+case,abs(ev('return sc.scrollTop')-after)<180)
 assert server.state.data['a']['version']==version+int(changed)
def receipt_boundaries():
 # A última fixture conserva uma tarefa concluída e um acionador focado.
 task=next(t for t in book()['items'] if t['type']=='task');box=task_box(task['id'])
 receipt='[data-a=openTaskStep]';at=lambda:ev("return !!q('#taskChangeStatus')?.textContent")
 def refresh():
  ev('const frame=q("iframe");frame.contentWindow.postMessage({type:"eq-refresh"},location.origin)',False)
 def silent():
  return ev('return !q("#taskChangeStatus")?.textContent&&!q("[data-a=openTaskStep]:not([hidden]),[data-a=locateTaskChange]:not([hidden])")')
 # No marcador idêntico, observar DOM e a leitura efetiva, não apenas o relógio.
 ev('d.defaultView.watchE4=0;new MutationObserver(()=>d.defaultView.watchE4++).observe(q("#taskChangeStatus"),{childList:true,characterData:true,subtree:true})')
 head=getattr(server.state,'receipt_heads',0);refresh()
 until(lambda:getattr(server.state,'receipt_heads',0)>head,'consulta real de revisão idêntica')
 ok('E4 leitura idêntica não reanuncia',at() and pick(receipt) and ev('return d.defaultView.watchE4')==0)
 with server.state.lock:
  task['subtasks'][-1]['id']=str(uuid.uuid4());task['rev']+=1;server.state.data['a']['version']+=1
 refresh();until(silent,'nova revisão elimina mensagem e endereço juntos')
 ok('E4 sincronização invalida texto e ambos os atalhos juntos',silent())
 status_filter('done');ev('q('+json.dumps(box)+').focus()');b.key('space')
 until(at,'reabertura confirmada')
 assert ev("return q('#taskChangeStatus').textContent.startsWith('Reaberta:')&&!q('#taskChangeStatus').textContent.includes('em aberto')&&q('[data-a=openTaskStep]').hidden")
 status_filter('open');saved=task_state(task['id']);version=server.state.data['a']['version']
 with server.state.lock:server.state.mode='network'
 try:
  ev('q('+json.dumps(box)+').focus()');b.key('space')
  until(lambda:ev('return !q('+json.dumps(box)+').disabled&&!!q("#notice").textContent'),'falha de gravação informada')
  ok('E4 rede sem confirmação não mostra sucesso nem altera a tarefa',silent() and task_state(task['id'])==saved and server.state.data['a']['version']==version)
 finally:server.state.mode='nenhum'
def known_step_changes():
 """Mudança remota sintetizada na fixture; a navegação nesta aba nunca escreve."""
 st=server.state;sid=str(uuid.uuid4());tid=str(uuid.uuid4())
 common='[data-a=detailSubs][data-id="'+tid+'"]';step='[data-a=detailSubToggle][data-id="'+sid+'"]'
 def signal():ev('q("iframe").contentWindow.postMessage({type:"eq-refresh"},location.origin)',False)
 def closed():return ev('return !q("dialog[open]")')
 def open_common():ev('const e=q('+json.dumps(common)+');e.focus();e.click()')
 def focus_data():return ev("let e=q('#first');return [e===d.activeElement,e?.value,e?.selectionStart,e?.selectionEnd]")
 def controls():return ev("return qa('dialog[open] input,dialog[open] [data-a]:not([data-a=close])').length")
 def blocked():return ev("return q('dialog[open] [role=status]')?.textContent")
 for change in ('marcada','renomeada','removida','outra edição','outra origem','revisão intermediária','rede'):
  with st.lock:
   original=dict(id=tid,boardId=bid,type='task',title='Organizar fichas',done=False,rev=1,
    createdAt='2026-12-15T12:00:00.000Z',updatedAt='2026-12-15T12:00:00.000Z',
    date='',links=[],pinned=False,subtasks=[dict(id=sid,title='Zebra',done=False)])
   book()['items']=[original];st.data['a']['version']+=1
  openboard();click('[data-a=taskView][data-id=list]');status_filter('all');wait(common)
  writes=getattr(st,'writes',0);reads=st.reads;open_common();wait(step)
  ok('E5-F corrente sem consulta extra '+change,st.reads==reads)
  if change=='outra origem':
   click('dialog [data-a=close]');until(closed,'sair das subtarefas')
   click('[data-a=newItem][data-id=task]');wait('dialog #first')
  ev("let e=q('#first');e.focus();e.value='Texto local';e.dispatchEvent(new Event('input',{bubbles:true}));e.setSelectionRange(2,7)")
  observed=threading.Event()
  def change_on_head():
   if change=='renomeada':original['subtasks'][0]['title']='Lince'
   elif change=='removida':original['subtasks']=[]
   else:original['subtasks'][0]['done']=True
   original['rev']+=1;st.data['a']['version']+=1
   if change=='revisão intermediária':
    st.step_old_read={'version':st.data['a']['version'],'snapshot':copy.deepcopy(book())}
    original['subtasks'][0]['title']='Lince';original['rev']+=1;st.data['a']['version']+=1
   observed.set()
  # Outra consulta pode ocupar o único voo. A mudança da fixture só ocorre quando
  # o servidor recebe o head que a anunciará, inclusive se for o ciclo normal de 15 s.
  st.on_step_head=change_on_head;signal()
  until(observed.is_set,'pré-condição: consulta em que a fixture mudou',attempts=220)
  until(lambda:ev("return q('#pilotStatus').textContent.includes('edição continua aberta')"),'mudança conhecida')
  ok('E5-F conserva edição e seleção '+change,focus_data()==[True,'Texto local',2,7])
  if change in ('renomeada','outra edição','outra origem'):click('dialog [data-a=close]')
  else:b.key('Escape')
  until(closed,'sai da edição');until(lambda:not ev("return q('#pilotStatus').textContent.includes('edição continua aberta')"),'aviso encerrado')
  arrived,resume=st.step_read_fence=(threading.Event(),threading.Event())
  try:
   open_common();until(lambda:arrived.is_set(),'leitura de confirmação')
   ok('E5-F espera sem lista nem escrita '+change,blocked()=='Atualizando subtarefas…' and controls()==0 and pick('dialog [data-a=close]'))
   ok('E5-F único Fechar tem alvo de 44 px '+change,ev("let r=q('dialog [data-a=close]').getBoundingClientRect();return r.height>=44&&r.width>=44"))
   if change=='outra edição':
    b.key('Escape');until(closed,'escape antes da resposta');click('[data-a=newItem][data-id=task]')
    wait('dialog #first');ev("let e=q('#first');e.focus();e.value='Próxima tarefa';e.dispatchEvent(new Event('input',{bubbles:true}));e.setSelectionRange(1,4)")
   st.step_read_error=change=='rede'
  finally:st.step_read_fence=None;resume.set()
  if change=='outra edição':
   b.pump(.2);ok('E5-F retorno tardio não toca a outra edição',focus_data()==[True,'Próxima tarefa',1,4] and not visible_steps())
   click('dialog [data-a=close]');until(closed,'sair da outra edição')
  elif change in ('rede','revisão intermediária'):
   until(lambda:'Não foi possível confirmar' in (blocked() or ''),'erro sem controles')
   ok('E5-F nem falha nem revisão inferior habilita a lista '+change,controls()==0)
   st.step_read_error=False;st.step_old_read=None;signal();wait(step)
   ok('E5-F recupera a última revisão '+change,ev("const e=q('dialog [data-a=detailSubToggle]');return [e.getAttribute('aria-label'),e.getAttribute('aria-checked')]")==['Lince' if change=='revisão intermediária' else 'Zebra','true'])
  else:
   wait('dialog[open] .subEntry')
   rows=ev("return qa('dialog [data-a=detailSubToggle]').map(e=>[e.getAttribute('aria-label'),e.getAttribute('aria-checked')])")
   expected=[] if change=='removida' else [['Lince','false']] if change=='renomeada' else [['Zebra','true']]
   ok('E5-F confirmada '+change,rows==expected and pick('dialog [data-a=close]'))
  if change=='renomeada':
   b.key('Escape');until(closed,'sair da folha atualizada')
   until(lambda:pick(common),'Escape devolve o foco ao acionador reconstruído')
  if not closed():
   if change=='marcada':
    # O evento close nativo é entregue depois de close(). Não recuperar o foco que já saiu do iframe.
    ev("q('dialog [data-a=close]').click();d.defaultView.parent.document.querySelector('[data-act=tema]').focus()")
    b.pump(.15);ok('E5-F Fechar não retoma o foco já em Tema',ev("return d.activeElement.dataset.act==='tema'",False))
   else:click('dialog [data-a=close]')
   until(closed,'voltar ao quadro')
  ok('E5-F abrir e sair não escreve '+change,getattr(st,'writes',0)==writes)
 go(board+'&item='+tid+'&subtarefa='+sid);wait(step)
 ev("q('dialog [data-a=close]').click();d.defaultView.parent.document.querySelector('[data-act=tema]').focus()")
 until(lambda:not ev("return new URL(location.href).searchParams.has('subtarefa')",False),'fechamento efetivo da rota profunda')
 ok('E5-F fechar rota de subtarefa não toma o foco externo',ev("return d.activeElement.dataset.act==='tema'",False))
def visible_steps():return ev("return !!q('dialog[open] .subtaskSheet')")
def consultation():
 """Um alvo por ID. Abrir, consultar e sair nunca modifica o caderno."""
 st=server.state;tid=str(uuid.uuid4());common='[data-a=detailSubs][data-id="'+tid+'"]'
 def board_row():return next(b for b in book()['boards'] if b['id']==bid)
 original_board=board_row()['name']
 route=board+'&item='+tid+'&subtarefa='
 def control(action,id):return 'dialog [data-a='+action+'][data-id="'+id+'"]'
 def rects():
  return ev("""const m=q('dialog'),c=q('.entryContext'),h=q('#sheetTitle'),e=d.activeElement,body=q('.subConsultBody')||m;
   const inside=n=>{const a=n.getBoundingClientRect(),clip=m.getBoundingClientRect(),fr=d.defaultView.frameElement,outer=fr.getBoundingClientRect();
     const x=a.x+a.width/2,y=a.y+a.height/2;return a.top>=clip.top-1&&a.bottom<=clip.bottom+1&&a.left>=clip.left-1&&a.right<=clip.right+1&&
      n.contains(d.elementFromPoint(x,y))&&d.defaultView.parent.document.elementFromPoint(outer.left+x,outer.top+y)===fr};
   // Medir os primeiros glifos nos dois nomes, não apenas o retângulo do cabeçalho.
   const textStart=n=>{const range=d.createRange();range.setStart(n.firstChild,0);range.setEnd(n.firstChild,Math.min(4,n.textContent.length));
     const r=range.getBoundingClientRect(),box=n.getBoundingClientRect();
     return {width:box.width,inkWidth:r.width,visible:r.width>0&&r.left>=box.left-.5&&r.right<=box.right+.5&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&inside(n)}};
   return {heading:inside(h),context:inside(c),focus:inside(e),id:e.dataset.id,action:e.dataset.a,
    board:textStart(q('.subBoardName')),task:textStart(q('.subTaskName')),
    overflow:Math.max(m.scrollWidth-m.clientWidth,body.scrollWidth-body.clientWidth),scroll:body.scrollTop,
    height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,
    label:h.textContent,fieldFirst:!!(q('.subEntry').compareDocumentPosition(q('.subList'))&4)}""")
 for dark in (False,True):
  openboard()
  if ev('return q(".q7App").dataset.theme==="dark"',False)!=dark:click('[data-act=tema]',False)
  for n,long_board in ((1,False),(14,False),(101,False),(101,True)):
   parent='Conferência de acervo'
   if n==14:parent=('Conferir as molduras e levar os documentos do acervo à biblioteca para catalogação. '*2)[:128]
   if n==101:parent=(parent+' '+'P'*1536)[:1536]
   # A jornada anterior pode ter renomeado o quadro; o controle curto desta matriz é Casa.
   board_name=('Memórias do acervo '+'M'*1536)[:1536] if long_board else 'Casa'
   title=('Zebra '+'Y'*1536)[:1536] if n==101 else 'Zebra'
   steps=[dict(id=str(uuid.uuid4()),title=title if j in (0,n-1) else ['Óleo','Areia','Papel'][j%3],done=j<n-1) for j in range(n)]
   sid=steps[-1]['id'];box=control('detailSubToggle',sid);edit=control('detailSubEdit',sid);remove=control('detailSubDelete',sid)
   with st.lock:
    row=dict(id=tid,boardId=bid,type='task',title=parent,rev=1,done=False,createdAt='2026-12-02T00:00:00.000Z',
     updatedAt='2026-12-02T00:00:00.000Z',pinned=False,date='',links=[],subtasks=copy.deepcopy(steps))
    board_row()['name']=board_name;book()['items']=[row];st.data['a']['version']+=1
   writes=getattr(st,'writes',0)
   if n==14:
    go('/quadros?visao=busca');wait('#query')
    ev("const e=q('#query');e.value='Zebra';e.dispatchEvent(new Event('input',{bubbles:true}))")
    result='#results a[href*="'+sid+'"]';wait(result);ev('q('+json.dumps(result)+').focus()');b.key('Return')
   else:go(route+sid)
   until(lambda:pick(box),'caixa do ID pedido');b.pump(.2)
   label=('escuro' if dark else 'claro')+'-'+str(n)+('-quadro-longo' if long_board else '');g=rects();measure['consulta-'+label]=g
   shot('consulta-'+label)
   ok('R6 quadro e tarefa mostram texto legível '+label,g['board']['visible'] and g['task']['visible'])
   ok('R6 título, contexto e alvo visíveis '+label,g['heading'] and g['context'] and g['focus'] and g['overflow']==0 and g['height']>=44 and g['width']>=44 and (n!=1 or g['scroll']==0))
   ok('R6 árvore de consulta e ordem original '+label,g['label']=='Subtarefas' and not g['fieldFirst'] and
    ev("""const m=q('dialog[open]');return m.getAttribute('aria-labelledby')==='sheetTitle'&&!m.querySelector('h3')&&
      m.querySelector('label').textContent==='Título da nova subtarefa'&&m.querySelector('button[type=submit]').matches('.secondary')""") and
    ev("return qa('dialog [role=checkbox]').map(e=>e.dataset.id)")==[s['id'] for s in steps] and
    ev("return [d.activeElement.getAttribute('aria-label'),d.activeElement.getAttribute('aria-checked'),q('.subBoardName').textContent.trim(),q('.subTaskName').textContent]")==[title,'false',board_name,parent])
   input_quality=ev(r'''const e=q('dialog #first'),s=getComputedStyle(e),lum=rgb=>{const c=rgb.match(/\d+/g).slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
    const border=lum(s.borderTopColor),ratio=bg=>(Math.max(border,bg)+.05)/(Math.min(border,bg)+.05);
    return [e.getBoundingClientRect().height,ratio(lum(s.backgroundColor)),ratio(lum(getComputedStyle(q('dialog')).backgroundColor))]''')
   measure['campo-'+label]=input_quality
   ok('R6 caixa de entrada 44 px e borda em repouso '+label,input_quality[0]>=44 and min(input_quality[1:])>=3)
   for selector in (edit,remove,'dialog #first','dialog button[type=submit]','dialog [data-a=close]'):
    b.key('Tab');ok('R6 Tab desobstruído '+label+' '+selector,pick(selector) and rects()['focus'])
   if n==14 and not dark:
    ev("const e=q('dialog #first');e.focus();e.value='Aquarela';e.dispatchEvent(new Event('input',{bubbles:true}));e.setSelectionRange(2,5,'backward')")
    click(remove);wait('.subRemoval');b.key('Escape');until(lambda:pick(remove),'cancelar exclusão')
    def field_state():return ev("const e=q('dialog #first');return [e.value,e.selectionStart,e.selectionEnd,e.selectionDirection]")
    expected=['Aquarela',2,5,'backward'];assert field_state()==expected
    ev('q('+json.dumps(box)+').focus()');b.key('space');until(lambda:ev("return d.activeElement.getAttribute('aria-checked')==='true'"),'marcar somente quando solicitado')
    ok('R6 rascunho e seleção sobrevivem a marcar e cancelar exclusão',field_state()==expected and getattr(st,'writes',0)==writes+1)
    click(edit);wait('dialog [data-a=detailSubCancel]')
    ok('R6 edição mantém campo primeiro e foco',pick('dialog #first') and ev("return [q('#sheetTitle').textContent,q('#first').value,q('dialog button[type=submit]')?.textContent]")==['Editar subtarefa',title,'Salvar subtarefa'])
    click('[data-a=detailSubCancel]');until(lambda:pick(edit),'cancelar edição volta à linha em consulta')
    def submit_title(value):
     ev("const e=q('dialog #first');e.value="+json.dumps(value)+";e.dispatchEvent(new Event('input',{bubbles:true}));e.form.requestSubmit()")
    click(edit);wait('dialog [data-a=detailSubCancel]');submit_title('Etapa revista');until(lambda:pick(edit),'salvar edição volta à mesma linha')
    assert ev('return q('+json.dumps(box)+').getAttribute("aria-label")')=='Etapa revista'
    submit_title('Etapa adicional');until(lambda:len(book()['items'][0]['subtasks'])==n+1,'cadastro sem abrir outra folha')
    added=book()['items'][0]['subtasks'][-1];added_box=control('detailSubToggle',added['id']);wait(added_box)
    assert [x['id'] for x in book()['items'][0]['subtasks'][:-1]]==[x['id'] for x in steps]
    click(control('detailSubDelete',added['id']));wait('.subRemoval');click('.subRemoval .destructive')
    until(lambda:not ev('return !!q('+json.dumps(added_box)+')') and pick('dialog #first'),'exclusão confirmada')
    ok('R6 ações explícitas salvam, adicionam e excluem só a etapa indicada',getattr(st,'writes',0)==writes+4 and
     [x['id'] for x in book()['items'][0]['subtasks']]==[x['id'] for x in steps])
   else:ok('R6 consulta não grava '+label,getattr(st,'writes',0)==writes and row['subtasks']==steps)
   b.key('Escape');until(lambda:not ev("return !!q('dialog[open]')"),'saída da consulta')
  # ID inexistente: nem uma caixa homônima nem uma folha para uma etapa inventada.
  go(route+str(uuid.uuid4()));until(lambda:ev("return !!q('#notice')?.textContent.includes('Essa subtarefa não está mais disponível.')"),'id não disponível')
  assert not ev("return !!q('dialog[open]')")
  with st.lock:board_row()['name']=original_board;book()['items'][0]['subtasks']=[];st.data['a']['version']+=1
  openboard();wait(common);click(common);wait('.subEntry')
  ok('R6 cadastro sem etapas '+str(dark),pick('dialog #first') and ev("return q('#sheetTitle').textContent==='Nova subtarefa'&&!q('.subList')&&q('.subEntry button').matches('.primary')"))
  b.key('Escape')
if __name__=='__main__':
 with tempfile.TemporaryDirectory() as profile:
  if args.engine=='chromium':b=Chromium()
  else:
   from webkit_driver import Browser,fun,P,S
   b=Browser(profile,width=w,height=height)
  try:
   enter()
   if not args.consulta:
    openboard();toggle_twice();moving_focus();section_tests();note_tests();focus_tests();last_empty();local_receipt();receipt_boundaries();known_step_changes()
   consultation()
   ok('laboratório sem geração',not server.state.paint.provider_calls)
   if args.engine=='chromium':ok('Chromium sem erros de página',not b.send('errors'))
  finally:
   if D:(D/('resultados-'+str(w)+'.json')).write_text(json.dumps(dict(engine=b.version,checks=checks,medidas=measure),indent=2,ensure_ascii=False))
   b.close();server.shutdown()
