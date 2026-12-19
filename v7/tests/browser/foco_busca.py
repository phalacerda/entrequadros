"""Escolher tarefa existente, pela rota real com contas de laboratório.
python3 v7/tests/browser/foco_busca.py 390 --engine chromium [--out DIR]
--controle /caminho/do/checkout compara a versão anterior sem instalar nada.
"""
import copy, json, random, sys, tempfile, uuid
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path

# Mesmas asserções focais podem ser executadas contra uma árvore congelada.
feedback_only='--feedback' in sys.argv
if feedback_only:sys.argv.remove('--feedback')
web=None
if '--web' in sys.argv:
 i=sys.argv.index('--web');web=Path(sys.argv[i+1]);del sys.argv[i:i+2]
controle=None
if '--controle' in sys.argv:
 i=sys.argv.index('--controle');controle=Path(sys.argv[i+1]);del sys.argv[i:i+2]
import auditoria_r2 as lab
from auditoria_r2 import book, server, go, ev, click, tap, until, wait, pick, ok, shot
if web or controle:lab.servidor.WEB=(web or controle).resolve()/'v7/web'
j=json.dumps
# O servidor de teste retém só indicadores, nunca corpos ou parâmetros de sessão.
observe={'consulta_na_rede':False,'escritas':0}
old_post,old_get=lab.Handler.post,lab.Handler.do_GET
def post(self,path,params,body):
 observe['consulta_na_rede']|='indisponivel-privado' in (self.path+j(body))
 observe['escritas']+=body.get('action') in ('eq_write','eq_v7_commit','eq_v7_restore')
 return old_post(self,path,params,body)
def get(self):
 observe['consulta_na_rede']|='indisponivel-privado' in self.path
 return old_get(self)
lab.Handler.post,lab.Handler.do_GET=post,get
button='[data-a=focusChooseTask]';query='dialog [data-choice-query]';sel='dialog select[name=taskId]'
submit='dialog [type=submit]';cancel='dialog [data-a=close]'
long='Conferir a exposição de cerâmica e registrar a cor das peças selecionadas para a próxima visita ao acervo municipal'
sample=next(i for i in book()['items'] if i['type']=='task')
def fixture(n):
 with server.state.lock:
  b=book();left,right,other=b['boards'][:3];left['name'],right['name'],other['name']='Acervo','Estúdio','Oficina'
  rng=random.Random(20261219+n)
  b['items']=[i for i in b['items'] if i['type']!='task']
  ids=[]
  for i in range(n):
   ident=str(uuid.uuid5(uuid.NAMESPACE_URL,'busca-'+str(n)+'-'+str(i)));ids.append(ident)
   t=dict(sample,id=ident,title=('Registro %03d'%i),boardId=rng.choice((left,other))['id'],done=False,pinned=False,subtasks=[],links=[],date='')
   if i in (n-1,n-2):t.update(title=long,boardId=right['id'] if i==n-1 else left['id'])
   b['items'].append(t)
  server.state.data['a']['version']+=1
 return ids
def val(s):return ev('return q('+j(s)+')?.value')
def search(s):ev('const e=q('+j(query)+');e.focus();e.value='+j(s)+';e.dispatchEvent(new Event("input",{bubbles:true}))')
def focus(s):ev('q('+j(s)+').focus()')
def opened(n):
 ids=fixture(n);go('/foco');wait(button);focus(button);lab.b.key('Return');wait(sel)
 ok(str(n)+' opções sem digitar',ev('return q('+j(sel)+').length')==n)
 return ids
def closed():until(lambda:not ev("return !!q('dialog[open]')"),'folha fechada')
def count():return ev("return qa('.dayChoiceRow').length")
def remove():
 click('.dayChoiceRemove');until(lambda:count()==0,'removida só de Hoje')
def picked(id):
 until(lambda:ev("return q('.dayChoiceRemove')?.dataset.id")==id,'ID correto em Hoje')
 ok('Escolha única '+id,count()==1)
def arrows(n):
 start=ev("return q('dialog select').selectedIndex")
 for index in range(start+1,start+n+1):
  lab.b.key('Down' if lab.args.engine=='webkit' else 'ArrowDown')
  # Espera o evento nativo ser aplicado; não reenvia a tecla em caso de atraso.
  until(lambda:ev("return q('dialog select').selectedIndex")==index,'seta no seletor: '+str(index))
def gesture_case(n):
 ids=opened(n)
 if n==9:
  expected=ids[1]
  ok('9 foco direto no seletor',pick(sel))
  gestures=ev('return Array.from(q('+j(sel)+').options).findIndex(o=>o.value==='+j(expected)+')')
  ok('Lista curta começa na primeira opção',ev("return q('dialog select').selectedIndex")==0)
  arrows(gestures)
 else:
  expected=ids[-1]
  if controle:
   at=ev('return Array.from(q('+j(sel)+').options).findIndex(o=>o.value==='+j(expected)+')')
   arrows(at);gestures=at
  else:
   ok('249 busca em foco',pick(query))
   if lab.args.engine=='chromium':lab.b.send('text','CERAMICA')
   else:lab.b.paste('CERAMICA')
   ok('Trecho no título: dois homônimos com quadros distintos',
    ev("return Array.from(q('dialog select').options,o=>o.textContent.split(' · ')[0]).join(',')")== 'Acervo,Estúdio')
   lab.b.key('Tab');ok('Tab da busca chega diretamente à lista',pick(sel) and count()==0)
   arrows(1);gestures=3 # uma colagem, Tab e seta
 if n==249:shot('controle' if controle else 'busca')
 ok(str(n)+' candidato certo no select',val(sel)==expected)
 lab.b.key('Tab');ok('Cancelar segue o seletor '+str(n),pick(cancel));lab.b.key('Tab');ok('Confirmar por teclado '+str(n),pick(submit))
 snapshot=copy.deepcopy(book());lab.b.key('Return');picked(expected);ok('Caderno inalterado '+str(n),snapshot==book())
 lab.measure['gestos-'+str(n)]=1+gestures+3  # abrir + localizar + Tab, Tab, Enter
 remove()
@contextmanager
def outra_aba():
 # Dois contextos de navegação de topo, na mesma sessão. A sincronização é da aplicação;
 # o ensaio nunca grava diretamente na seleção nem dispara choicesupdated.
 main=lab.b
 if lab.args.engine=='chromium':
  assert main.js("Boolean(window.abaDoEnsaio=window.open('/foco','_blank'))"),'aba não abriu'
  run=main.js;doc="window.abaDoEnsaio.document"
  close=lambda:main.js('void window.abaDoEnsaio.close()')
 else:
  from webkit_driver import fun,P,S,I
  peer=copy.copy(main)
  peer.view=fun(main.web,'webkit_web_view_new_with_related_view',P,P)(main.view)
  window=fun(main.gtk,'gtk_window_new',P,I)(0)
  fun(main.gtk,'gtk_window_set_default_size',None,P,I,I)(window,lab.w,lab.height)
  fun(main.gtk,'gtk_container_add',None,P,P)(window,peer.view)
  fun(main.gtk,'gtk_widget_show_all',None,P)(window)
  fun(main.web,'webkit_web_view_load_uri',None,P,S)(peer.view,(lab.base+'/foco').encode())
  run=peer.js;doc='document'
  close=lambda:fun(main.gtk,'gtk_widget_destroy',None,P)(window)
 def act(code):
  return run("(()=>{const d="+doc+".querySelector('iframe')?.contentDocument;if(!d)return false;const q=s=>d.querySelector(s);"+code+"})()")
 try:yield act
 finally:close()

def duas_abas():
 ids=opened(14);target,neighbor=ids[-1],ids[-2]
 search('estudio');click(submit);picked(target)
 tap(button);wait(sel)
 options=lambda:ev("return Array.from(q('dialog select').options,o=>o.value)")
 ok('A abre com 13 tarefas e exclui a já escolhida',len(options())==13 and target not in options())
 search('EsTuDiO');ev("q('[data-choice-query]').setSelectionRange(1,4)")
 with outra_aba() as peer:
  def peer_click(s):
   until(lambda:peer('const e=q('+j(s)+');if(!e||e.disabled||!e.getClientRects().length)return false;e.click();return true'),s)
  def peer_choose():
   peer_click(button)
   until(lambda:peer('const s=q('+j(sel)+');if(!s)return false;s.value='+j(target)+';s.dispatchEvent(new d.defaultView.Event("change",{bubbles:true}));return s.value==='+j(target)),'alvo em B')
   peer_click(submit)
  peer_click('.dayChoiceRemove[data-id="'+target+'"]')
  until(lambda:count()==0,'Hoje em A após retirada em B')
  ok('Retirar em B recupera a tarefa no filtro aberto em A',options()==[target] and val(sel)==target and
     val(query)=='EsTuDiO' and pick(query) and ev("let e=q('[data-choice-query]');return [e.selectionStart,e.selectionEnd]")==[1,4])
  shot('duas-abas-retirada')
  search('');ok('Sem reabrir, 14 elegíveis sem duplicatas',set(options())==set(ids) and len(options())==14)
  search('ceramica');focus(sel)
  ok('Busca ambígua mantém o alvo enquanto elegível',val(sel)==target)
  peer_choose();until(lambda:count()==1,'Hoje em A após escolha em B')
  ok('Escolha em B retira o alvo, preserva filtro e foco na lista',options()==[neighbor] and
     val(sel)==neighbor and val(query)=='ceramica' and pick(sel))
  peer_click('.dayChoiceRemove[data-id="'+target+'"]');until(lambda:count()==0,'segunda retirada em B')
  ok('Retorno de candidato preserva a seleção ainda elegível',set(options())=={target,neighbor} and
     val(sel)==neighbor and pick(sel) and ev("return q('.choiceCount').textContent")== '2 tarefas disponíveis.')
  search('estudio');focus(sel);peer_choose();until(lambda:count()==1,'seleção tornou-se indisponível')
  ok('Sem resultado após a escolha em B: busca focada e confirmação desabilitada',
     not options() and pick(query) and ev("return q('dialog [type=submit]').disabled"))
  shot('duas-abas')
  click(cancel);closed();ok('Cancelar após a atualização volta ao acionador',pick(button))
 remove()
def observar_escolhas():
 ev("""const w=d.defaultView,s=q('#dayChoiceStatus'),r=w.provaEscolha={s,puts:0,sinais:0,consultas:0,erros:0,textos:[],desmontou:false};
 const tx=w.IDBDatabase.prototype.transaction,put=w.IDBObjectStore.prototype.put;
 w.IDBDatabase.prototype.transaction=function(...args){
   if(this.name==='entrequadros.escolhas-hoje.v1'){
     r.consultas++;if(r.falhar){r.falhar=false;r.erros++;throw Error('consulta sintética indisponível');}
   }return tx.apply(this,args)};
 w.IDBObjectStore.prototype.put=function(...args){
   if(this.transaction.db.name==='entrequadros.escolhas-hoje.v1')r.puts++;
   return put.apply(this,args)};
 w.addEventListener('eq-escolhas-hoje-mudaram',()=>r.sinais++);
 new w.MutationObserver(()=>r.textos.push(s.textContent)).observe(s,{childList:true,characterData:true,subtree:true});
 new w.MutationObserver(ms=>{if(ms.some(m=>Array.from(m.removedNodes,n=>n===s||n.contains(s)).some(Boolean)))r.desmontou=true})
   .observe(d.body,{childList:true,subtree:true});""")

def recibo_de_escolha(quadro):
 nome='Quadro' if quadro else 'Foco'
 escolher='.dayChoiceButton[aria-pressed=false]' if quadro else button
 retirar='.dayChoiceButton[aria-pressed=true]' if quadro else '.dayChoiceRemove'
 retry='[data-a=dayChoiceRetry]'
 sucesso='Tarefa escolhida para hoje neste navegador.'
 erro='Não foi possível consultar as escolhas neste navegador.'
 go(lab.board if quadro else '/foco');wait(escolher)
 observar_escolhas()
 def trace(expr):return ev('const r=d.defaultView.provaEscolha;return '+expr)
 def has(message):return trace('r.s.textContent')==message
 def again():ev("const w=d.defaultView;w.dispatchEvent(new w.Event('focus'))")
 def press(sel):focus(sel);lab.b.key('Return')
 def writes():return trace('[r.puts,r.sinais]')
 def stable():return trace("!r.desmontou&&r.s===q('#dayChoiceStatus')&&qa('#dayChoiceStatus').length===1")
 ok(nome+': região educada e atômica presente mesmo vazia',has('') and stable() and trace("r.s.getAttribute('aria-live')==='polite'&&r.s.getAttribute('aria-atomic')==='true'&&d.defaultView.getComputedStyle(r.s).display!=='none'"))
 press(escolher)
 if not quadro:wait(submit);press(submit)
 until(lambda:has(sucesso),nome+' escolha confirmada')
 until(lambda:trace('r.consultas>=2'),nome+' releitura após confirmação')
 ok(nome+': um gesto, uma gravação local e um só recibo',writes()==[1,1] and stable() and trace('r.textos.filter(t=>t==='+j(sucesso)+').length')==1)
 # Enquanto o caderno muda em outra sessão, o render completo não pode retirar a região.
 with server.state.lock:
  changed=next(i for i in book()['boards'] if i['id']==lab.bid)
  changed['name']='Casa da prova '+nome;server.state.data['a']['version']+=1
 again()
 until(lambda:ev('return q("#nav").textContent.includes('+j(changed['name'])+')'),'revisão sintética recebida')
 ok(nome+': render do caderno não reanuncia sucesso',stable() and has(sucesso) and trace('r.textos.filter(t=>t==='+j(sucesso)+').length')==1)
 focus('#taskPanelHeading' if quadro else '#dayChoiceHeading')
 ev('d.defaultView.provaEscolha.falhar=true');again();wait(retry)
 ok(nome+': falha de consulta substitui o sucesso',has(erro) and stable() and not ev('return d.body.textContent.includes('+j(sucesso)+')') and not ev('return !!q('+j(retirar)+')') and writes()==[1,1])
 shot('erro-consulta-'+nome)
 antes=trace('r.textos.length')
 ev('d.defaultView.provaEscolha.falhar=true');press(retry);until(lambda:trace('r.erros')==2,'consulta repetida')
 ok(nome+': erro idêntico não repete anúncio e conserva o teclado',trace('r.textos.length')==antes and pick(retry))
 press(retry);wait(retirar)
 until(lambda:pick('#taskPanelHeading' if quadro else '#dayChoiceHeading'),'destino do teclado')
 ok(nome+': Tentar novamente apenas consulta a escolha existente',has('') and stable() and writes()==[1,1])
 n=trace('r.consultas');antes=trace('r.textos.length');again();until(lambda:trace('r.consultas')>n,'consulta idêntica executada')
 ok(nome+': consulta idêntica não recria recibo',has('') and stable() and writes()==[1,1] and trace('r.textos.length')==antes)
 focus(retirar);ev('d.defaultView.provaEscolha.falhar=true');lab.b.key('space');wait(retry)
 ok(nome+': erro de gravação não é erro de consulta nem confirmação',has('Não foi possível confirmar se a escolha foi retirada.') and stable() and writes()==[1,1])
 press(retry);wait(retirar);press(retirar)
 until(lambda:has('Escolha retirada neste navegador.'),nome+' retirada por novo gesto')
 ok(nome+': somente novo gesto confirmado recebe novo recibo',stable() and writes()==[2,2])
def feedback_local():
 # Dois defeitos independentes: executa ambos também contra a candidata anterior.
 falhas=[]
 def caso(nome,fn):
  try:fn()
  except AssertionError as exc:
   falhas.append((nome,str(exc)));print('FALHOU',nome,exc,flush=True)
 retry='#dayBoardProblem [data-a=dayChoiceRetry]'
 def estado():
  return ev("const r=d.defaultView.provaEscolha;return [r.puts,r.sinais,r.s.textContent,r.erros,r.textos,r.desmontou,r.s===q('#dayChoiceStatus')&&qa('#dayChoiceStatus').length===1]")
 def falhar():ev("d.defaultView.provaEscolha.falhar=true")
 def passiva():ev("const w=d.defaultView;w.dispatchEvent(new w.Event('focus'))")
 def iniciar(tema):
  go(lab.board);wait('.dayChoiceButton[aria-pressed]')
  if ev('return d.documentElement.dataset.theme')!=tema:
   click('[data-act=tema]',False);until(lambda:ev('return d.documentElement.dataset.theme')==tema,'tema')
  observar_escolhas()
 def reter():
  ev("""const w=d.defaultView,p=w.IDBTransaction.prototype,k=Object.getOwnPropertyDescriptor(p,'oncomplete'),r=w.provaEscolha;
   Object.defineProperty(p,'oncomplete',{...k,set(fn){if(this.db.name!=='entrequadros.escolhas-hoje.v1')return k.set.call(this,fn);
    Object.defineProperty(p,'oncomplete',k);k.set.call(this,function(e){r.entregar=()=>fn.call(this,e)})}})""")
 def linha(tema):
  iniciar(tema)
  ident=ev("return qa('.dayChoiceButton')[19].dataset.id")
  alvo='.dayChoiceButton[data-id="'+ident+'"]'
  if ev('return q('+j(alvo)+').getAttribute("aria-pressed")')=='true':
   click(alvo);until(lambda:ev('return q('+j(alvo)+').getAttribute("aria-pressed")')=='false','preparar linha')
  lab.b.pump(.15);base=estado()[:2];quantidade=estado()[4].count('Tarefa escolhida para hoje neste navegador.')
  ev('let e=q('+j(alvo)+');e.scrollIntoView({block:"center"});e.focus({preventScroll:true})')
  lab.b.key('Return');sucesso='Tarefa escolhida para hoje neste navegador.'
  until(lambda:estado()[2]==sucesso,'escolha confirmada');lab.b.pump(.15)
  alinhamento=ev('return Math.round(q('+j(alvo)+').getBoundingClientRect().top)')
  falhar();lab.b.key('space');wait(retry)
  def geometria():
   return ev('const el=q('+j(alvo)+""");const ctl=el.parentElement.querySelector('[data-a=dayChoiceInspect]'),rect=n=>Math.round(n.getBoundingClientRect().top);
    const local=el.parentElement,v=sc.getBoundingClientRect();return {texto:local.innerText,ativo:d.activeElement===el, topo:rect(el),aviso:rect(q('#dayChoiceStatus')),
     consulta:ctl?.innerText||null,alvoVisivel:el.getBoundingClientRect().top>=v.top&&el.getBoundingClientRect().bottom<=v.bottom,
     retryVisivel:!!ctl&&ctl.getBoundingClientRect().top>=v.top&&ctl.getBoundingClientRect().bottom<=v.bottom,
     semEstado:!el.hasAttribute('aria-pressed'),vivo:!!local.querySelector('[role=status],[aria-live],[role=alert]'),
     lateral:sc.scrollWidth-sc.clientWidth,largura:d.documentElement.scrollWidth-d.defaultView.innerWidth};""")
  g=geometria();print('Linha 20',tema,'antes',alinhamento,'após',g,flush=True);shot('linha-20-'+tema)
  puts,sinais,msg,_,textos,soltou,estavel=estado()
  ok('Retirada incerta na linha 20 · '+tema,g['ativo'] and g['semEstado'] and g['alvoVisivel'] and g['retryVisivel'] and
     'sem confirmação' in g['texto'] and 'Consultar' in g['consulta'] and not any(x in g['texto'] for x in ('Escolher para hoje','Escolhida para hoje')) and
     not g['vivo'] and max(g['lateral'],g['largura'])<=1 and estavel and not soltou and msg=='Não foi possível confirmar se a escolha foi retirada.' and
     textos.count(sucesso)==quantidade+1 and [puts,sinais]==[b+1 for b in base])
  if not pick('[data-a=dayChoiceInspect]'):lab.b.key('Tab')
  ok('Consulta da própria linha alcançável · '+tema,pick('[data-a=dayChoiceInspect]'))
  falhar();lab.b.key('Return');until(lambda:estado()[3]==2,'reconsulta indisponível')
  ok('Reconsulta falhou sem refazer retirada · '+tema,estado()[2]=='Não foi possível consultar as escolhas neste navegador.' and
     'sem confirmação' in geometria()['texto'] and pick('[data-a=dayChoiceInspect]') and estado()[:2]==[puts,sinais])
  lab.b.key('Return');until(lambda:ev('return q('+j(alvo)+').getAttribute("aria-pressed")')=='true','recuperar escolha')
  ok('Consulta restaura a linha sem trocar de lugar · '+tema,pick(alvo) and geometria()['alvoVisivel'] and estado()[:3]==[puts,sinais,''] and not estado()[5])
  click(alvo);until(lambda:estado()[2]=='Escolha retirada neste navegador.','devolver a fixture')
 def foco(caminho):
  iniciar('light');focus('#taskPanelHeading');falhar();passiva();wait(retry);focus(retry)
  if caminho=='passiva':passiva()
  else:
   reter();lab.b.key('Return');until(lambda:ev('return !!d.defaultView.provaEscolha.entregar'),'terminal de consulta')
   if caminho=='shell':ev("q('[data-act=tema]').focus()",False)
   else:
    focus('input[data-a=toggleTask]');assert pick('input[data-a=toggleTask]'),'o outro controle precisa ter recebido o foco'
   ev('d.defaultView.provaEscolha.entregar()')
  until(lambda:not ev('return !!q('+j(retry)+')'),'controle retirado')
  lab.b.pump(.1)
  onde=[ev('return [d.activeElement.tagName,d.activeElement.dataset.act]',False),ev('return [d.activeElement.tagName,d.activeElement.id]')]
  print('Foco após consulta',caminho,onde,flush=True)
  ok('Destino do foco após consulta · '+caminho,estado()[:3]==[0,0,''] and
     (onde[0][1]=='tema' if caminho=='shell' else onde[1][1]=='taskPanelHeading' if caminho=='passiva' else pick('input[data-a=toggleTask]')))
 def tardia():
  iniciar('light');alvo='.dayChoiceButton[aria-pressed=false]'
  focus(alvo);lab.b.key('Return');wait('#dayChoiceOpen');lab.b.pump(.18)
  # Atrasa apenas o terminal da leitura desta visita. A gravação anterior já terminou.
  ev('''const w=d.defaultView,t=w.IDBDatabase.prototype.transaction,r=w.provaEscolha;
   w.IDBDatabase.prototype.transaction=function(...args){if(this.name!=='entrequadros.escolhas-hoje.v1')return t.apply(this,args);
    w.IDBDatabase.prototype.transaction=t;const tx={abort(){},objectStore(){return {get(){r.soltarErro=()=>tx.onabort();return {}}}}};return tx}''')
  passiva();until(lambda:ev('return !!d.defaultView.provaEscolha.soltarErro'),'leitura antiga iniciada')
  focus('#dayChoiceOpen');lab.b.key('Return');wait('#dayChoiceHeading')
  ev('''const w=d.defaultView,s=q('#dayChoiceStatus'),r=w.provaEscolha;r.outros=[];
   new w.MutationObserver(()=>r.outros.push(s.textContent)).observe(s,{subtree:true,childList:true,characterData:true});r.soltarErro()''')
  until(lambda:ev("return !!q('.dayChoiceRemove,[data-a=dayChoiceRetry]')"),'projeção no Foco')
  lab.b.pump(.20)
  res=ev("return [q('#dayChoiceStatus').textContent,d.defaultView.provaEscolha.outros,!!q('.dayChoiceRemove'),!!q('[data-a=dayChoiceRetry]')]")
  print('Leitura antiga no destino',res,flush=True)
  ok('Falha tardia do Quadro não é anunciada no Foco',res[0]=='' and not any(res[1]) and res[2] and not res[3])
  # O terminal real da escrita ainda atualiza a projeção; só o recibo não atravessa visitas.
  reter();focus('.dayChoiceRemove');lab.b.key('Return');until(lambda:ev('return !!d.defaultView.provaEscolha.entregar'),'retirada em andamento')
  focus('.dayChoiceRow a');lab.b.key('Return');wait('#taskPanelHeading')
  ev("d.defaultView.provaEscolha.entregar()")
  until(lambda:estado()[:2]==[2,2],'retirada conciliada')
  ok('Retirada confirmada no destino sem recibo antigo',ev("return !q('#dayChoiceStatus').textContent&&!q('.dayChoiceButton[aria-pressed=true]')"))
 orig={}
 with server.state.lock:
  for t in book()['items']:
   if t['type']=='task':
    orig[t['id']]=t['title'];t['title']+=': '+long
  server.state.data['a']['version']+=1
 for tema in ('light','dark'):caso('linha '+tema,lambda:linha(tema))
 for caminho in ('shell','passiva','editor'):caso('foco '+caminho,lambda:foco(caminho))
 caso('resposta antiga',tardia)
 with server.state.lock:
  for t in book()['items']:
   if t['id'] in orig:t['title']=orig[t['id']]
  server.state.data['a']['version']+=1
 assert not falhas,falhas


def cases():
 feedback_local()
 recibo_de_escolha(False);recibo_de_escolha(True)
 duas_abas()
 fixture(0);go('/foco');wait('[data-a=focusCaptureTask]');ok('Vazio oferece criação, não cria',not count() and not any(i['type']=='task' for i in book()['items']))
 ids=opened(1);click(cancel);closed();ok('Cancelar sem escolher volta ao acionador',pick(button) and not count())
 tap(button);wait(sel);click(submit);picked(ids[0]);remove()
 gesture_case(9);gesture_case(249)
 ids=opened(249);search('ceramica');ev("const e=q('dialog select');e.selectedIndex=1;e.dispatchEvent(new Event('change',{bubbles:true}))")
 search('StuDIO');ok('Busca pelo quadro sem acento preserva o candidato elegível',val(sel)==ids[-1])
 lab.b.key('Return');ok('Enter na consulta só vai à lista',pick(sel) and not count())
 search('registro 100');ok('Não confirma candidato escondido ao mudar o termo',val(sel)==ids[100] and '100' in ev("return q('.choicePreview').textContent"))
 search('indisponivel-privado');lab.b.key('Return')
 ok('Zero resultados é textual, ações protegidas e rota intacta',ev("return !q('dialog select').length&&q('dialog select').disabled&&q('dialog [type=submit]').disabled&&!q('.choiceClear').hidden&&q('[role=status].choiceCount').textContent==='Nenhuma tarefa encontrada.'&&q('.choicePreview').hidden&&!location.href.includes('privado')&&!d.defaultView.location.href.includes('privado')"))
 click('dialog .choiceClear');ok('Limpar volta ao campo e recupera 249',pick(query) and not val(query) and ev("return q('dialog select').length")==249)
 search('indisponivel-privado');lab.b.key('Escape');closed()
 ok('Escape no vazio também volta ao acionador sem escolher',pick(button) and not count())
 tap(button);wait(sel);ok('Reabrir não repõe a consulta',not val(query))
 search('estudio')
 if lab.args.engine=='chromium':
  lab.b.send('media',{'reducedMotion':'reduce'})
  ok('Movimento reduzido sem animação na folha',ev("return d.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches&&d.defaultView.getComputedStyle(q('dialog form')).animationName==='none'"))
 for theme in ['light','dark']:
  if ev("return q('.q7App').dataset.theme",False)!=theme:click('[data-act=tema]',False)
  until(lambda:ev('return d.documentElement.dataset.theme')==theme,'tema sincronizado')
  ok('Título inteiro e alvos de 44 px · '+theme,ev("""
   const m=q('dialog'),p=q('.choicePreview'),rect=p.getBoundingClientRect();
   return p.textContent=== 'Estúdio · '+"""+j(long)+"""&&p.scrollWidth<=p.clientWidth+1&&p.scrollHeight<=p.clientHeight+1&&
   rect.right<=m.getBoundingClientRect().right&&m.scrollWidth<=m.clientWidth+1&&
   Array.from(m.querySelectorAll('input,select,button')).filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44)
  """))
  shot('titulo-'+theme)
 snap=copy.deepcopy(book());ev("let b=q('dialog [type=submit]');b.click();b.click()");picked(ids[-1]);remove()
 ok('Clique duplo não escreve no caderno',book()==snap)
 tap(button);wait(sel);search('estudio')
 old=lab.servidor.today;lab.servidor.today=lambda:(date.fromisoformat(old())+timedelta(days=1)).isoformat()
 click(submit);closed();wait(button)
 until(lambda:pick('#dayChoiceHeading'),'foco depois da conferência')
 ok('Virada do dia não escolhe no novo dia nem reapresenta recibo antigo',count()==0 and book()==snap and ev("return q('#dayChoiceStatus').textContent")== 'O dia mudou. Confira suas escolhas para hoje.')
 tap(button);wait(sel);search('estudio')
 ev("""const p=d.defaultView.IDBObjectStore.prototype,orig=p.put;p.put=function(v,...args){
  if(this.name==='contas'&&v?.ids?.length){p.put=orig;throw Error('indisponibilidade sintética')}return orig.call(this,v,...args)}""")
 click(submit);wait('[data-a=dayChoiceRetry]')
 ok('Erro de armazenamento explícito sem escolha nem escrita',ev("return q('.dayChoiceState').textContent.includes('Não foi possível')") and count()==0 and book()==snap)
 click('[data-a=dayChoiceRetry]');wait(button);tap(button);wait(sel);search('estudio');click(submit);picked(ids[-1]);remove()
 tap(button);wait(sel);search('indisponivel-privado')
 ok('Sem rascunho nem busca em URL/armazenamento',ev("""const w=d.defaultView;return !q('dialog form').hasAttribute('data-edited')&&
   ![location.href,w.location.href,JSON.stringify(w.localStorage),JSON.stringify(w.sessionStorage)].join(' ').includes('indisponivel-privado')"""))
 # Saída pelo menu da interface, mesmo com uma consulta sem resultado.
 if lab.w<=820:click('#moreDest',False);link='#mobileMenu a[href="/conta"]'
 else:link='#rail a[href="/conta"]'
 click(link,False);until(lambda:ev("return !!q('[data-action=logout]')",False),'conta')
 ok('Saída de Foco descarta a busca',not ev("return !!q('dialog [data-choice-query]')"))
 click('[data-action=logout]',False);click('[data-action=confirm-logout]',False)
 until(lambda:ev("return !q('iframe')&&!q('#logout-dialog')&&location.pathname==='/'",False),'conta encerrada')
 with server.state.lock:
  other=server.state.data['vazia'];other.update(snapshot=lab.servidor.dados.caderno(),version=1)
 go('/entrar')
 def outer(text):
  until(lambda:ev("const e=qa('a,button').find(e=>e.innerText.trim()==="+j(text)+");if(!e)return false;e.click();return true",False),text)
 outer('Continuar com Google');outer('Conta nova (vazia)');wait('.tile')
 go('/foco');wait(button);tap(button);wait(sel)
 ok('Outra conta abre sua própria lista sem consulta nem candidato anterior',not val(query) and not ev("return q('#dayChoiceStatus').textContent") and ids[-1] not in ev("return Array.from(q('dialog select').options,o=>o.value)"))
 search('indisponivel-privado')
 # Notificação da camada de sessão: o editor e a shell descartam o DOM privado.
 ev("d.defaultView.dispatchEvent(new d.defaultView.Event('eq-session-expired'))")
 until(lambda:ev("return !q('iframe')&&d.body.innerText.includes('Sua sessão terminou')",False),'fim da sessão')
 ok('Expiração remove consulta e resultados',not ev("return !!q('[data-choice-query]')||d.body.innerText.includes('indisponivel-privado')",False))
 ok('Sem consulta na rede, escrita remota ou geração',book()==snap and not observe['consulta_na_rede'] and not observe['escritas'] and not server.state.paint.provider_calls)
with tempfile.TemporaryDirectory() as profile:
 if lab.args.engine=='chromium':lab.b=lab.Chromium()
 else:
  from webkit_driver import Browser,fun,P,S
  lab.fun,lab.P,lab.S=fun,P,S;lab.b=Browser(profile,width=lab.w,height=lab.height)
 try:
  lab.enter()
  if controle:gesture_case(9);gesture_case(249)
  elif feedback_only:feedback_local()
  else:cases()
  if lab.args.engine=='chromium':ok('Sem erros de página Chromium',not lab.b.send('errors'))
 finally:
  if lab.D:(lab.D/'resultado.json').write_text(j(dict(engine=lab.b.version,checks=lab.checks,gestos=lab.measure),indent=2,ensure_ascii=False))
  lab.b.close();server.shutdown()
