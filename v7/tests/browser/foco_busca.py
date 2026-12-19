"""Escolher tarefa existente, pela rota real com contas de laboratório.
python3 v7/tests/browser/foco_busca.py 390 --engine chromium [--out DIR]
--controle /caminho/do/checkout compara a versão anterior sem instalar nada.
"""
import copy, json, random, sys, tempfile, uuid
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path

controle=None
if '--controle' in sys.argv:
 i=sys.argv.index('--controle');controle=Path(sys.argv[i+1]);del sys.argv[i:i+2]
import auditoria_r2 as lab
from auditoria_r2 import book, server, go, ev, click, tap, until, wait, pick, ok, shot
if controle:lab.servidor.WEB=controle.resolve()/'v7/web'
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
def cases():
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
 ok('Virada do dia não escolhe no novo dia',count()==0 and book()==snap)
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
 ok('Outra conta abre sua própria lista sem consulta nem candidato anterior',not val(query) and ids[-1] not in ev("return Array.from(q('dialog select').options,o=>o.value)"))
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
  else:cases()
  if lab.args.engine=='chromium':ok('Sem erros de página Chromium',not lab.b.send('errors'))
 finally:
  if lab.D:(lab.D/'resultado.json').write_text(j(dict(engine=lab.b.version,checks=lab.checks,gestos=lab.measure),indent=2,ensure_ascii=False))
  lab.b.close();server.shutdown()
