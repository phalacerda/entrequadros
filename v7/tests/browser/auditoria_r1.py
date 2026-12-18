"""Aceite da R1 com WebKitGTK e provedores exclusivamente sintéticos, em loopback.
Uso: python3 v7/tests/browser/auditoria_r1.py 390 [pasta-para-evidencias]
"""
import ctypes, json, sys, threading, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE/'base'),str(HERE.parent/'laboratorio')]
from webkit_driver import Browser,fun,P,S
import servidor
w=int(sys.argv[1]); D=Path(sys.argv[2]) if len(sys.argv)>2 else None
if D:D.mkdir(parents=True,exist_ok=True)
sv=servidor.ThreadingHTTPServer(('127.0.0.1',0),servidor.Handler)
B='http://127.0.0.1:'+str(sv.server_port);sv.state=servidor.State(B)
threading.Thread(target=sv.serve_forever,daemon=True).start()
bid='35ca2a8e-1dec-4c90-a278-d9d079be23c5'; board='/quadros?quadro='+bid
def readings():
 return b.js("[...(window.eqChecks||[]),...(document.querySelector('iframe')?.contentWindow?.eqChecks||[])]")
def go(path):
 messages.extend(readings() or [])
 fun(b.web,'webkit_web_view_load_uri',None,P,S)(b.view,(B+path).encode());b.pump(.94)
def ev(js,frame=True):
 d="document.querySelector('iframe')?.contentDocument" if frame else "document"
 return b.js("(()=>{const d="+d+";if(!d)return null;const q=s=>d.querySelector(s),qq=s=>[...d.querySelectorAll(s)];"+js+"})()")
def click(selector,frame=True):
 return ev("const el=q("+json.dumps(selector)+");if(!el||!el.getClientRects().length)return false;el.click();return true",frame)
def tick():b.pump(.36)
def until(test):
 for _ in range(55):
  if test():return True
  b.pump(.16)
 return False
def shot(k):
 if D:b.png(D/f'{w}-{k}.png')
def ok(k,val):
 print(k, val,flush=True);observed[k]=val;assert val,k
def login(label):
 go('/entrar');ev("qq('button').find(e=>e.innerText.includes('Continuar com Google'))?.click()",False);tick()
 ev("qq('button,a').find(e=>e.innerText.trim()==="+json.dumps(label)+")?.click()",False);b.pump(1)
def box(sel):
 return ev("const e=q("+json.dumps(sel)+");if(!e)return null;const r=e.getBoundingClientRect();return {t:r.top,b:r.bottom,h:d.defaultView.innerHeight}")
observed={};messages=[]
def run():
 go('/');ok('A12 opções e links',ev("return d.body.innerText.includes('Escolha os quadros')&&!!q('.hpShortcuts a[href=\"#privacidade\"]')",False))
 login('Caderno sintético A');go('/quadros')
 v=box('.shelf .tile');ok('A02 primeiro quadro visível',v and 0<=v['t']<v['b']<=v['h']);observed['quadro_px']=v;shot('inicio')
 ok('A05 Novo global',click('[data-a=new]'));tick();ok('Nova rotina global',click('[data-a=choose][data-id=routine]'));tick();ok('seletor de quadro',ev("return !!q('dialog[open] select[name=boardId]')"));click('dialog[open] [type=submit]');tick();ok('formulário rotina',ev("return !!q('dialog[open] .routineForm')"))
 go(board);v=box('input[data-a=toggleTask]');ok('A03 primeira tarefa visível',v and 0<=v['t']<v['b']<=v['h']);observed['tarefa_px']=v;shot('quadro')
 ok('A06 abrir ações',click('.taskActionsMenu summary'));tick();ok('ações de tarefa preservadas',ev("return ['moveTask','detailLinks','detailPin','remove'].every(a=>q('.taskActionsMenu[open] [data-a='+a+']')?.getClientRects().length)"))
 ev("q('.taskActionsMenu[open] button').focus()");b.key('Escape');tick();ok('Escape devolve foco',ev("return !q('.taskActionsMenu[open]')&&d.activeElement.matches('.taskActionsMenu summary')"))
 click('[data-a=new]');tick();click('[data-a=choose][data-id=routine]');tick();ok('A05 rotina herda quadro',ev("return !!q('dialog[open] .routineForm')"))
 go('/foco');ok('A08 escolher tarefa',click('[data-a=focusChooseTask]'));tick();chosen=ev("return q('select[name=taskId]').value");click('dialog[open] [type=submit]');b.pump(.65)
 ok('A08 escolha mantida',ev("return q('.dayChoiceRemove')?.dataset.id==="+json.dumps(chosen)))
 click('.dayChoiceRemove');b.pump(.45);ok('retirar sem concluir',ev("return !q('.dayChoiceRemove')&&!!q('[data-a=focusChooseTask]')"))
 go('/quadros?visao=calendario');click('[data-a=calDay]');tick();click('[data-a=calAgendaJump]');tick();ok('A11 foco da agenda',ev("return d.activeElement.id==='calAgenda'&&!!q('.calDayCount').textContent"));click('[data-a=calGridJump]');tick();ok('A11 voltar ao dia',ev("return d.activeElement.dataset.a==='calDay'"))
 go('/quadros?visao=revisao&quadro='+bid);ok('A11 destino da reflexão',ev("return q('#reviewReflection').textContent.includes('não no Diário')"))
 for route in ['/galeria','/conta']:
  go(route)
  if route=='/conta':
   ok('A01 A13 cópias antes de plano',ev("const t=d.body.innerText;return t.includes('Nenhum dos dois arquivos')&&t.indexOf('Este segundo JSON')<t.indexOf('No piloto não há cobrança')",False));shot('conta')
  if w<=820:click('#moreDest',False);tick();q='#mobileMenu a[href="/quadros?visao=busca"]'
  else:q='#rail a[href="/quadros?visao=busca"]'
  ok('A07 busca de '+route,click(q,False));b.pump(.65);ok('A07 destino busca '+route,ev("return !!q('#query')"))
 go('/quadros?visao=busca&quadro='+bid);ev("const f=q('#query');f.value='Medir';f.dispatchEvent(new Event('input',{bubbles:true}));");tick()
 ok('A07 resultado localizado',ev("return !!q('[data-a=lookupOpen]')"))
 ev("q('[data-a=lookupOpen]').focus()");result=ev("return q('[data-a=lookupOpen]').dataset.id");click('[data-a=lookupOpen]');tick();b.js('history.back()');b.pump(.6)
 ok('A07 volta com termo e escopo',ev("return q('#query')?.value==='Medir'&&d.defaultView.parent.location.search.includes('quadro=')"))
 ok('A07 foco retorna ao resultado',ev("return d.activeElement.dataset.a==='lookupOpen'&&d.activeElement.dataset.id==="+json.dumps(result)))
 go(board);click('.boardAdmin summary');tick()
 with sv.state.lock:sv.state.paint.control({'modo':['on'],'geracao':['on'],'chave':['on'],'provedor':['ok']})
 go(board);click('.boardAdmin summary');tick();ok('A09 abrir editor',click('[data-paint-open=board]'));tick()
 ok('A09 comparação lado a lado',ev("const r=qq('.paintCompare figure').map(e=>e.getBoundingClientRect());return r.length===2&&Math.abs(r[0].top-r[1].top)<2&&r[1].left>=r[0].right-1"));shot('capas')
 ok('A09 geração só no mock',click('[data-paint=generate]'));until(lambda:ev("return !!q('[data-paint=apply]:enabled')"))
 ok('A09 aplicar tem destaque e custo informado',ev("return q('.paintPrimary')?.dataset.paint==='apply'&&q('.paintStatus').textContent.includes('limite diário')"))
 count=lambda:len(sv.state.paint.provider_calls)
 n=count();ok('A09 provedor local chamado uma vez',n==1);click('[data-paint=discard]');tick();ok('A09 descartar não gera',count()==n and not ev("return !!q('[data-paint=apply]')"))
 click('[data-paint=generate]');until(lambda:ev("return !!q('[data-paint=apply]:enabled')"));click('[data-paint=apply]');until(lambda:ev("return !!q('[data-paint=restore]:enabled')&&!!q('.boardSeal img.paintCover')"));ok('A09 capa aplicada',ev("return !!q('.boardSeal img.paintCover')"));click('[data-paint=restore]');until(lambda:not ev("return !!q('.boardSeal img.paintCover')"))
 ok('A09 aplicar e restaurar não geram',count()==2 and not ev("return !!q('.boardSeal img.paintCover')"))
 go(board);click('[data-a=openNote]');tick();ok('A14 título sem repetir conteúdo pessoal',ev("return q('h1')?.textContent.includes('Editor de nota')"))
 for points in [0,7,16]:
  with sv.state.lock:
   o=sv.state.data['a']['paintings'][0];o['points']=points;o['completed_at']='2026-12-18T18:00:00Z' if points==16 else None
  go('/galeria');ok(f'A10 galeria {points}',ev("return "+("!!q('.collectionItem')&&!q('.galleryProgress')" if points==16 else f"!!q('.galleryProgress')&&!q('.collectionItem')&&q('.galleryProgress').innerText.includes('{points} de 16')"),False));shot('galeria-'+str(points))
 go(board);b.js("void document.querySelector('[data-act=tema]')?.click()");tick();ok('A14 tema escuro',ev("return q('.q7App').dataset.theme==='dark'",False))
 b.js("void document.querySelector('[data-act=tema]')?.click()");tick()
 fun(b.web,'webkit_web_view_set_zoom_level',None,P,ctypes.c_double)(b.view,2.0);b.pump(.4)
 ok('A14 zoom 200% no Quadro',ev("return d.documentElement.scrollWidth<=d.defaultView.innerWidth+1&&q('.boardMast h1').offsetHeight>0"))
 shot('quadro-zoom200');fun(b.web,'webkit_web_view_set_zoom_level',None,P,ctypes.c_double)(b.view,1.0)
 # O nome longo é da fixture; nenhum dado de conta real está no teste.
 with sv.state.lock:
  book=sv.state.data['a']['snapshot'];field=next(o for o in book['boards'] if o['id']==bid);field['name']='Nome longo '+('x'*212)
 go(board);ok('A14 título longo sem transbordar',ev("return q('.boardMast h1').textContent.length>200 && d.documentElement.scrollWidth<=d.defaultView.innerWidth+1 && q('.boardMast h1').scrollWidth<=q('.boardMast h1').clientWidth+1"))
 # Um perfil sintético novo, sem reaproveitar o caderno anterior.
 go('/conta');ev("d.defaultView.localStorage.clear();d.defaultView.sessionStorage.clear()",False);login('Conta nova (vazia)')
 for _ in range(2):ok('A04 avançar '+str(_),click('.paNav [data-step-action=next]',False));b.pump(.35)
 ok('A04 atalho antes dos formulários',ev("return q('.paSkip button').getBoundingClientRect().top<q('#pa-task').getBoundingClientRect().top",False))
 ev("q('#pa-task [name=title]').value='Rascunho sintético'",False);click('.paSkip button',False);tick()
 ok('A04 rascunho preservado',ev("return q('#pa-task [name=title]').value==='Rascunho sintético'&&!!q('[role=alert]').textContent",False))
 ev("q('#pa-task [name=title]').value=''",False);click('.paSkip button',False);tick()
 ok('A04 conclusão explícita',ev("return !!q('#pa-paint')&&!!q('[form=pa-paint]')",False))
 finish=ev("const r=q('[form=pa-paint]').getBoundingClientRect();return [r.top,r.bottom,d.defaultView.innerHeight]",False);observed['conclusao_px']=finish
 if w<=820:ok('A04 finalizar sem varrer a página',0<=finish[0]<=finish[1]<=finish[2]+1)
 shot('passo4');click('[data-step-action=back]',False);tick();ok('A04 voltar não salva',ev("return !!q('#pa-task')",False) and sv.state.data['vazia']['snapshot'] is None)
with tempfile.TemporaryDirectory() as tmp:
 b=Browser(tmp,width=w,height=900 if w>820 else 844)
 # Instrumentação só da instância de teste; nenhum texto ou dado é enviado ao exterior.
 manager=fun(b.web,'webkit_web_view_get_user_content_manager',P,P)(b.view)
 source=b"window.eqChecks=[];window.addEventListener('error',e=>{if(e.message)eqChecks.push(e.message)});window.addEventListener('unhandledrejection',e=>eqChecks.push(String(e.reason)));const former=console.error.bind(console);console.error=(...args)=>{eqChecks.push(args.map(String).join(' '));former(...args)}"
 scr=fun(b.web,'webkit_user_script_new',P,S,ctypes.c_int,ctypes.c_int,P,P)(source,0,0,None,None)
 fun(b.web,'webkit_user_content_manager_add_script',None,P,P)(manager,scr)
 fun(b.web,'webkit_user_script_unref',None,P)(scr)
 settings=fun(b.gtk,'gtk_settings_get_default',P)()
 fun(b.gobj,'g_object_set',None,P,S,ctypes.c_int,P)(settings,b'gtk-enable-animations',0,None)
 try:
  run();messages.extend(readings() or []);print('mensagens de console:',messages,flush=True);ok('sem erros JavaScript/console nas jornadas',not messages)
  observed['movimento_reduzido_declarado']=b.js("matchMedia('(prefers-reduced-motion:reduce)').matches")
 finally:
  if D:(D/f'resultados-{w}.json').write_text(json.dumps(observed,indent=2,ensure_ascii=False))
  b.close();sv.shutdown()
