import './arte.js';
import './icones.js';
import {createPaintStore,openPaintDialog,paintButton,paintKey} from './pintura-ia.js';

const icon = window.qIcon;
const artwork = window.quadrinhoArt;
const phases = ['Tela em branco','Primeiras pinceladas','A forma aparece','Camadas de cor','Pintura completa'];
const thresholds = [0,1,4,9,16];
const palettes = ['musgo','argila','ardosia'];
const phaseNotes = ['A tela espera sua primeira marca.','O traço encontra o horizonte.','As serras ganham profundidade.','A paisagem recebe suas cores.','A luz atravessa a janela.'];
const names = ['Paisagem Imaginária de Minas','A Lua','A Noite Estrelada','O beijo','O jardim das delícias','Impressão, nascer do sol','As meninas'];
const kinds = {task:['Tarefa','list-todo','tarefa'],subtask:['Subtarefa','list-todo','subtarefa'],routine:['Rotina','repeat-2','rotina'],goal:['Meta','target','meta']};
const doneLabel = {task:'Tarefa concluída',subtask:'Subtarefa concluída',routine:'Rotina realizada',goal:'Progresso de meta'};
const esc = x => String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const phaseOf = points => thresholds.filter(n=>points>=n).length-1;
const btn = (title,action,symbol='',cl='b',attrs='') => '<button type="button" class="'+cl+'" data-act="'+action+'" '+attrs+'>'+(symbol?icon(symbol,16):'')+esc(title)+'</button>';
const link = (text,href,symbol='',cl='b') => '<a class="'+cl+'" href="'+esc(href)+'">'+(symbol?icon(symbol,16):'')+esc(text)+'</a>';
const label = title => '<div class="overline"><i class="dash" aria-hidden="true"></i>'+esc(title)+'</div>';
const targetURL = (board,item,sub) => '/quadros?'+new URLSearchParams({quadro:board,...(item?{item}:{}),...(item&&sub?{subtarefa:sub}:{})});
const dateFormat = (value,full=false) => {
  if(!value)return '';
  const dayOnly=/^\d{4}-\d{2}-\d{2}$/.test(value);
  const date=new Date(dayOnly?value+'T12:00:00Z':value);
  if(!Number.isFinite(date.getTime()))return '';
  return new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:full?'long':'short',...(full?{year:'numeric'}:{}),timeZone:dayOnly?'UTC':'America/Sao_Paulo'}).format(date);
};
const heading = (title,copy,more='') => '<div class="pageHead"><div><h1 id="q-title" tabindex="-1">'+esc(title)+'</h1><p>'+esc(copy)+'</p></div>'+more+'</div>';
const badge = type => '<span class="typeIcon '+kinds[type][2]+'">'+icon(kinds[type][1],18)+'</span>';
// Pintura personalizada aplicada a uma obra: a mesma imagem passa pelas cinco fases (arte.js).
let paintLookup = null;
const custom = (id,size='url') => id&&paintLookup?paintLookup(id,size)||'':'';
const art = (stage,palette,id,size='url') => '<span class="paintArt" data-paint-art="'+esc(id||'')+'" data-stage="'+stage+'" data-palette="'+esc(palette)+'" data-size="'+size+'"'+(custom(id,size)?' data-custom="true"':'')+'>'+artwork(stage,palette,custom(id,size))+'</span>';
const paintSlot = id => '<div class="paintSlot" data-paint-slot="quadrinho" data-paint-for="'+esc(id)+'"></div>';
const invalid = () => Object.assign(new Error('Resposta de dados inválida.'),{code:'invalid'});
export function mark(){return '<svg class="brandMark" viewBox="0 0 30 34" aria-hidden="true"><path d="M2 6.5 18 2l1 18L3 25z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m10 12 17-4 .8 19L11 32z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m8 10 12-3" stroke="currentColor" stroke-width=".8"/></svg>';}
export function railArt(){return '<svg class="railArt" viewBox="0 0 165 86" fill="none" stroke="#bfcca8" stroke-width="1.05" aria-hidden="true"><path d="M11 74c33-2 70-1 139-3M15 71l47-9 57 3-39 10zM18 68l44-10 55 5-37 9zM18 68v3m60 1 1 3m38-12v3M42 62l31-8 40 3-26 7zM22 75l42 3 62-8M95 50c3-2 23-2 26 0l-4 17c-5 3-14 3-18 0zM95 50c7 4 22 4 26 0m-22 3 3 12m2-11 1 13m4-12v11m5-13-2 13M101 50 87 22l2-1 16 29m-18-28-2-10 6 8-2 2m18 28-2-33 3 1 2 31m-5-31-2-9 3-6 2 6v9m4 31 9-27 2 1-8 26m5-27c-1-4 3-12 7-16 0 9-2 15-5 17M56 79c15 2 41 1 53-2M27 64l9-3"/></svg>';}
function futurePrint(){return '<svg viewBox="0 0 215 100" aria-hidden="true"><rect x="3" y="3" width="209" height="94" fill="#eeeada" stroke="#b1ad91" stroke-dasharray="4 3"/><g fill="none" stroke="#807e68" stroke-width="1.5"><path d="m93 63 7-16 20-15 3 3-18 20-12 8zM99 48l7 6M88 67q15 4 35-3"/></g></svg>'; }

function cycleStart(day, frequency) {
  if(frequency==='daily')return day;
  if(frequency==='monthly')return day.slice(0,8)+'01';
  if(frequency!=='weekly')return '';
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10);
}
// Retain only the fields used to navigate and display actions. Note text stays outside this view.
function notebook(raw) {
  if(!raw||!Number.isSafeInteger(raw.version)||!Object.hasOwn(raw,'snapshot'))throw invalid();
  const s=raw.snapshot;
  if(s!==null&&(!s||![s.boards,s.items,s.routines,s.routineChecks].every(Array.isArray)))throw invalid();
  const boards=new Map((s?.boards||[]).map(b=>[b.id,{id:b.id,name:b.name}]));
  const items=new Map((s?.items||[]).filter(i=>['goal','task'].includes(i.type)&&boards.has(i.boardId)).map(i=>[i.id,{
    id:i.id,boardId:i.boardId,type:i.type,title:i.title,date:i.date||'',done:i.done===true,
    current:i.current,target:i.target,subtasks:(i.subtasks||[]).map(t=>({id:t.id,title:t.title,done:t.done===true}))
  }]));
  const routines=new Map((s?.routines||[]).filter(r=>boards.has(r.boardId)).map(r=>[r.id,{
    id:r.id,boardId:r.boardId,title:r.title,frequency:r.frequency,createdDay:r.createdDay,changes:r.changes
  }]));
  const checked=new Set((s?.routineChecks||[]).map(c=>c.routineId+'/'+c.cycle));
  return {version:raw.version,boards,items,routines,checked};
}
function verifyState(s) {
  if(!s||!Number.isSafeInteger(s.art_version)||!/^\d{4}-\d{2}-\d{2}$/.test(s.today)||
      !Number.isInteger(s.today_count)||s.today_count<0||s.today_count>2||!Array.isArray(s.paintings)||!Array.isArray(s.events))throw invalid();
  for(const o of s.paintings)if(typeof o.id!=='string'||typeof o.title!=='string'||!palettes.includes(o.palette)||
      !Number.isInteger(o.points)||o.points<0||o.points>16)throw invalid();
  for(const e of s.events)if(!e||!['task','goal','routine'].includes(e.kind)||typeof e.id!=='string'||
      !/^\d{4}-\d{2}-\d{2}$/.test(e.day))throw invalid();
  if(s.next_before!=null&&typeof s.next_before!=='string')throw invalid();
  return s;
}
function nextSteps(book,day) {
  const tasks=[...book.items.values()].filter(i=>i.type==='task'&&!i.done).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
  const goals=[...book.items.values()].filter(i=>i.type==='goal'&&i.current<i.target);
  const routines=[...book.routines.values()].filter(r=>{
    const last=r.changes.at(-1);
    const cycle=cycleStart(day,r.frequency);
    return r.createdDay<=day&&last?.day<=day&&last.state==='active'&&cycle&&!book.checked.has(r.id+'/'+cycle);
  }).map(r=>({...r,type:'routine'}));
  const selected=[];
  for(const bucket of [tasks,routines,goals]) {
    const pick=bucket.find(i=>!selected.some(x=>x.boardId===i.boardId))||bucket[0];
    if(pick)selected.push(pick);
  }
  for(const item of [...tasks,...routines,...goals]) {
    if(selected.length>=3)break;
    if(!selected.includes(item))selected.push(item);
  }
  return selected;
}
function source(e,book) {
  const kind=e.kind==='task'&&e.sub_id?'subtask':e.kind;
  const i=e.kind==='routine'?book.routines.get(e.source_id):book.items.get(e.source_id);
  const sub=e.sub_id?i?.subtasks?.find(t=>t.id===e.sub_id):null;
  const board=book.boards.get(e.board_id);
  const ok=!!(board&&i&&i.boardId===board.id&&(e.kind==='routine'||i.type===e.kind)&&(!e.sub_id||sub));
  // board_id é a localização resolvida para uma fonte ainda válida; nulo também pode indicar ID aposentado.
  const originId=e.origin_board_id||null;
  return {kind,ok,board,originId,origin:originId?book.boards.get(originId):null,
    title:ok?(sub?.title||i.title):doneLabel[kind],item:e.source_id};
}
function wall(stage,palette,id='',expandLabel='Ver pintura ampliada',details='') {
  const galleryDetails=details?' data-gallery-details="'+esc(details)+'"':'';
  return '<div class="galleryWall"><div class="artFrame">'+art(stage,palette,id)+'</div>'+
    (id?btn('','ampliar','expand','wallExpand','aria-label="'+esc(expandLabel)+'" data-id="'+esc(id)+'"'+galleryDetails):'')+'</div>';
}
function paintCard(o) {
  const phase=phaseOf(o.points);
  return '<figure class="painting">'+wall(phase,o.palette,o.id)+'<figcaption class="caption"><div class="captionTop">'+
    label(phase===4?'Obra concluída':'Obra em andamento')+'<span class="pigments" aria-hidden="true"><i></i><i></i><i></i></span></div>'+
    '<div class="captionTitle"><h2>'+esc(o.title)+'</h2>'+btn('Renomear','renomear','pen-line','plain captionRename')+'</div><p>Fase '+(phase+1)+' de 5 · '+phases[phase]+
    (o.completed_at?' · '+esc(dateFormat(o.completed_at)):'')+'</p><div class="progressBox"><progress class="qMeter" aria-label="Pinceladas na pintura" max="16" value="'+o.points+'"></progress><span>'+o.points+
    ' de 16 pinceladas</span></div>'+paintSlot(o.id)+(phase===4?'<div class="completion actionrow">'+btn('Começar nova pintura','nova','plus')+link('Ir aos quadros','/quadros','','plain')+'</div>':'')+'</figcaption></figure>';
}
function timeline(o) {
  const now=phaseOf(o.points);
  return '<section class="panel phasePanel"><div class="sectionHead"><h2>As cinco fases</h2>'+btn('Como funciona','regras','','plain','data-focus="phase-rules"')+'</div><div class="timeline">'+phases.map((name,i)=>
    '<button type="button" data-act="fase" data-id="'+esc(o.id)+'" data-i="'+i+'" class="phaseBtn '+(i===now?'current':i<now?'earlier':'')+'" '+(i===now?'aria-current="step"':'')+' aria-label="Fase '+(i+1)+': '+name+(i===now?', fase atual':'')+'"><span class="miniArt" aria-hidden="true">'+
    (i>now?futurePrint():art(i,o.palette,o.id,'thumb'))+'</span><small class="phaseTop">'+(i===now?'Fase atual':i>now?'Por revelar':'Fase '+(i+1))+'</small><b>'+name+'</b></button>'
  ).join('')+'</div></section>';
}
function targetAnchor(b,i,content,cl,eventId='',sub='') {
  return '<a class="'+cl+'" href="'+esc(targetURL(b,i,sub))+'" data-board="'+esc(b)+'" data-item="'+esc(i||'')+'"'+(eventId?' data-event="'+esc(eventId)+'"':'')+(sub?' data-sub="'+esc(sub)+'"':'')+'>'+content+'</a>';
}
function stepsPanel(book,day) {
  const choices=nextSteps(book,day);
  return '<section class="panel sidePanel todoPanel"><h2>Hoje nos seus quadros</h2><p>Escolha por onde continuar.</p><div class="tasks">'+
    (choices.length?choices.map(i=>targetAnchor(i.boardId,i.id,badge(i.type)+'<span class="stepText"><strong>'+esc(i.title)+'</strong><small>'+kinds[i.type][0]+' · '+esc(book.boards.get(i.boardId).name)+'</small></span>'+icon('chevron-right',14),'stepLink')).join(''):
    '<p class="empty">'+(book.boards.size?'Tudo em dia por aqui. Seus quadros continuam à mão.':'Abra os quadros para começar seu caderno.')+'</p>')+'</div><div class="sideFoot">'+link(book.boards.size?'Ver todos os quadros':'Abrir Quadros','/quadros','layout-grid','plain')+'</div></section>';
}
function entry(e,book,inDiary=false) {
  const s=source(e,book);
  const origin=s.originId && (s.originId!==s.board?.id || !s.ok)
    ? '<span class="eventOrigin">'+(s.origin?'Quadro da conclusão: '+esc(s.origin.name):'Quadro de origem removido')+'</span> · ' : '';
  const place=s.ok ? '<span class="eventCurrent">'+(origin?'Agora: ':s.originId?'':'Local atual: ')+esc(s.board.name)+'</span>' : 'Item removido';
  const body=badge(s.kind)+'<span class="rowMain"><strong>'+esc(s.title)+'</strong><small>'+esc(doneLabel[s.kind])+' · '+origin+place+'</small></span>';
  return s.ok?targetAnchor(s.board.id,s.item,body+icon('arrow-up-right',15),'rowLine',e.id,e.sub_id):'<div class="rowLine"'+(inDiary?' data-event="'+esc(e.id)+'" tabindex="-1"':'')+'>'+body+'</div>';
}
function dashboard(state,book) {
  const o=state.paintings[0];
  return heading('Meu Quadrinho','Uma pintura que ganha forma com o que você faz nos seus quadros.',link('Diário da pintura','/diario','book-open','b headJournal'))+
    '<div class="columns"><div class="column">'+paintCard(o)+timeline(o)+'</div><div class="column">'+stepsPanel(book,state.today)+
    '<section class="panel infoPanel">'+icon('pen-line',22)+'<h3>De onde vêm as pinceladas</h3><p>Concluir uma tarefa, realizar uma rotina ou avançar em uma meta pode acrescentar uma pincelada.</p><strong class="small">Hoje · '+state.today_count+' de 2 pinceladas</strong><div>'+btn('Entender a regra','regras','arrow-right','plain','data-focus="credit-rules"')+'</div></section>'+
    '<section class="panel recentPanel"><div class="sectionHead"><h2>Últimas pinceladas</h2></div>'+
    (state.events.length?state.events.slice(0,2).map(e=>entry(e,book)).join(''):'<p class="empty">As contribuições aparecem aqui quando você retoma seus quadros.</p>')+
    link('Abrir diário','/diario','arrow-right','plain')+'</section></div></div>';
}
function welcome(f) {
  const isNext=f.mode==='next';
  return heading(isNext?'Uma nova pintura':'Comece seu Quadrinho',isNext?'A pintura concluída ficará guardada na Galeria.':'Dê um nome à pintura que vai acompanhar seus quadros.')+
    '<div class="welcome"><figure class="painting">'+wall(0,f.palette)+'<figcaption class="caption">'+label('Fase 1 de 5')+'<h2>Tela em branco</h2><p>A primeira pincelada virá de uma ação nos seus quadros.</p></figcaption></figure>'+
    '<form id="nameform" class="panel"><h2>Nome da pintura</h2><label class="formLabel">Como ela vai se chamar?<input required maxlength="240" name="title" id="paintName" value="'+esc(f.title)+'" autocomplete="off" placeholder="Por exemplo, Minha janela"></label>'+
    '<p class="small">Se quiser, comece com o título de uma obra.</p><div class="choices">'+names.map((name,i)=>btn(name,'sugestao','','miniBtn','data-i="'+i+'"')).join('')+'</div>'+
    (isNext?'<fieldset class="qPalette"><legend>Paleta da próxima pintura</legend>'+['argila','ardosia'].map(p=>'<label><input type="radio" name="palette" value="'+p+'" '+(f.palette===p?'checked':'')+'>'+ (p==='argila'?'Argila':'Ardósia')+'</label>').join('')+'</fieldset>':'')+
    '<p class="formErr" role="alert"></p><div class="actionrow"><button class="b primary" type="submit">'+(isNext?'Começar nova pintura':'Começar meu Quadrinho')+'</button>'+(isNext?btn('Cancelar','cancelar-nova','','plain'):link('Ir a Quadros','/quadros','','plain'))+'</div></form></div>';
}
function diaryRows(events,book,previous='') {
  return events.map(e=>{
    const day=e.day===previous?'':'<h3 class="dayLabel">'+esc(dateFormat(e.day,true))+'</h3>';
    previous=e.day;
    return day+entry(e,book,true);
  }).join('');
}
function diary(events,book,more) {
  return heading('Diário da pintura','Cada registro mostra qual ação deixou uma marca na sua pintura.',btn('Como funciona','regras','info'))+
    '<section class="panel wide"><h2>De onde vêm as pinceladas</h2>'+(events.length?diaryRows(events,book):'<p class="empty">O diário está em branco. A primeira ação que contar aparecerá aqui.</p>'+link('Ir aos quadros','/quadros','arrow-right','plain'))+
    (more?'<div class="qPager">'+btn('Ver registros anteriores','mais','chevron-down')+'</div>':'')+'</section>';
}
function gallery(state) {
  const paintings=state.paintings.filter(o=>o.points===16);
  const intro=heading('Galeria','As pinturas que você terminou ficam guardadas aqui.');
  const active=state.paintings.find(o=>o.points<16);
  const progress=active?'<section class="galleryProgress panel" aria-labelledby="galleryActive"><div aria-hidden="true">'+art(phaseOf(active.points),active.palette,active.id)+'</div><div>'+label(active.points?'Em andamento':'Tela em branco')+'<h2 id="galleryActive">'+esc(active.title)+'</h2><p>Fase '+(phaseOf(active.points)+1)+' de 5 · '+active.points+' de 16 pinceladas</p>'+link('Acompanhar no Quadrinho','/quadrinho','arrow-right','plain')+'</div></section>':'';
  if(!paintings.length)return intro+progress+'<section class="panel slim">'+icon('images',28)+'<h2>Sua primeira obra vem aí</h2><p class="empty">Ao receber 16 pinceladas, uma pintura ganha seu lugar nesta galeria.</p>'+(!active?link('Começar meu Quadrinho','/quadrinho','arrow-right','plain'):'')+'</section>';
  const groups=new Map();
  const cards=paintings.map(painting=>{
    const date=dateFormat(painting.completed_at,true);
    const titleKey=painting.title.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
    const key=JSON.stringify([titleKey,date]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(painting.id);
    return {painting,date};
  });
  // The label for a tie follows identity, even if the collection is read in another order.
  const tieLabels=new Map();
  for(const ids of groups.values()){
    if(ids.length<2)continue;
    ids.sort().forEach((id,i)=>tieLabels.set(id,'Obra '+(i+1)+' de '+ids.length));
  }
  return intro+progress+'<h2>Obras concluídas</h2><div class="tileGrid">'+cards.map(({painting,date})=>{
    const tie=tieLabels.get(painting.id);
    const details=[date,tie].filter(Boolean);
    const expandLabel=['Ampliar '+painting.title,...details].join(' · ');
    return '<article class="collectionItem">'+wall(4,painting.palette,painting.id,expandLabel,details.join(' · '))+
      '<div class="caption">'+label('Pintura completa')+'<h2>'+esc(painting.title)+'</h2><p>'+
      esc([...details,'16 pinceladas'].join(' · '))+'</p></div></article>';
  }).join('')+'</div>';
}

const rules='<p>As marcas vêm do que acontece nos seus quadros. A pintura guarda cada uma delas, inclusive quando você passa um tempo fora.</p><ul class="rules"><li><strong>Até duas por dia</strong>Uma por tipo de contribuição, no dia civil de São Paulo. O limite vale mesmo se você começar outra pintura.</li><li><strong>Tarefas e subtarefas</strong>Concluir pela primeira vez. As duas compartilham o mesmo tipo.</li><li><strong>Rotinas</strong>Marcar um ciclo válido como feito.</li><li><strong>Metas</strong>Ultrapassar o maior progresso já registrado.</li><li><strong>O que fica só no caderno</strong>Escrever notas, renomear, reabrir e restaurar uma cópia. Desfazer e refazer a mesma ação não acrescenta outra marca.</li></ul>';
const closeButton = () => '<div class="footer">'+btn('Fechar','fechar')+'</div>';

export async function mountQuadrinho(context) {
  const {root,signal,rpc,go,openBoard,page}=context;
  if(signal.aborted)return;
  const app=document.createElement('div');
  app.className=page==='galeria'?'artPage galleryPage':'artPage';
  root.replaceChildren(app);
  app.innerHTML='<div class="qStatus status" role="status" aria-atomic="true"></div><div class="qContent"></div><dialog id="sheet" aria-labelledby="sheetTitle"></dialog>';
  const find=s=>app.querySelector(s), content=find('.qContent'), dlg=find('#sheet'), status=find('.qStatus');
  const live=()=>!signal.aborted&&root.contains(app);
  let state=null,book=null,events=[],cursor=null,editing=null,lastOp=null;
  let epoch=0,busy=false,refreshing=false,paging=false,needsRefresh=false,opener=null,loadFailed=false;
  let paintStateFailed=false;
  const paint=createPaintStore({rpc,onChange:()=>paintRefresh()});
  paintLookup=(id,size)=>paint.imageFor('quadrinho',id,size);
  // Atualiza só as pinturas e o botão no lugar: nada é renderizado de novo e o foco fica onde está.
  function paintRefresh(){
    if(!live())return;
    if(page==='galeria'&&dlg.open)refreshEnlargement();
    app.querySelectorAll('[data-paint-art]').forEach(el=>{
      const id=el.dataset.paintArt;if(!id)return;
      const url=custom(id,el.dataset.size);
      if((el.dataset.custom==='true')===!!url&&el.dataset.url===(url?url.length+':'+url.slice(-24):''))return;
      el.dataset.custom=String(!!url);el.dataset.url=url?url.length+':'+url.slice(-24):'';
      el.innerHTML=artwork(Number(el.dataset.stage),el.dataset.palette,url);
    });
    app.querySelectorAll('[data-paint-slot]').forEach(el=>{
      const show=page==='quadrinho'&&state?.paintings[0]?.id===el.dataset.paintFor;
      const key=show?paintKey(paint,'quadrinho',el.dataset.paintFor):'none';
      if(el.dataset.paintKey===key)return;
      const had=el.contains(document.activeElement);
      el.dataset.paintKey=key;el.innerHTML=show?paintButton(paint,'quadrinho',el.dataset.paintFor):'';
      if(had)el.querySelector('button')?.focus({preventScroll:true});
    });
  }
  // Consulta somente o par obra/aplicação da folha ainda aberta. A imagem vem do
  // mesmo cache que a placa; nenhuma promessa de uma abertura anterior toca no DOM.
  function refreshEnlargement(){
    const frame=dlg.querySelector('.galleryMount');
    if(!frame)return;
    const request=paint.appliedId('quadrinho',frame.dataset.id);
    const image=request&&paint.image(request);
    const mode=request?(image?.url?'ready':image?.error?'error':'loading'):
      paint.state?'catalog':paintStateFailed?'unknown':'loading';
    if(frame.dataset.mode===mode&&frame.dataset.request===(request||''))return;
    const wasLoading=frame.dataset.mode==='loading';
    frame.dataset.mode=mode;frame.dataset.request=request||'';
    const picture=frame.querySelector('.galleryPicture'), status=frame.querySelector('[role=status]');
    const retry=frame.querySelector('[data-act=retry-image]');
    if(document.activeElement===retry&&mode!=='error')dlg.querySelector('[data-act=fechar]').focus({preventScroll:true});
    retry.hidden=mode!=='error';
    picture.innerHTML=mode==='ready'||mode==='catalog'?artwork(4,frame.dataset.palette,image?.url):'';
    status.textContent=mode==='loading'?'Carregando a pintura…':
      mode==='error'?'Não foi possível carregar esta pintura.':
      mode==='unknown'?'Não foi possível consultar esta pintura.':
      mode==='ready'&&wasLoading?'Pintura carregada.':'';
  }
  // Quebrar normalmente quando couber; só oferecer a leitura por extenso
  // quando o nome realmente exceder a altura reservada (inclusive com zoom).
  function syncTitleDisclosure(){
    const title=dlg.querySelector('#sheetTitle'),full=dlg.querySelector('.galleryFullTitle');
    if(!full||!dlg.open)return;
    full.hidden=!full.open&&title.scrollHeight<=title.clientHeight+1;
  }
  const titleObserver=page==='galeria'?new ResizeObserver(syncTitleDisclosure):null;
  function openGalleryPainting(o,button){
    const details=button.dataset.galleryDetails||'';
    sheet(o.title,'<p id="galleryIdentity">'+esc(details)+'</p>'+
      '<div class="artLarge galleryMount" data-id="'+esc(o.id)+'" data-palette="'+esc(o.palette)+'">'+
      '<div class="galleryPicture"></div><div class="galleryFeedback"><span role="status" aria-atomic="true"></span>'+
      btn('Tentar carregar novamente','retry-image','','b','hidden')+'</div></div>'+
      '<details class="galleryFullTitle" hidden><summary>Ler nome completo</summary><p>'+esc(o.title)+'</p></details>'+
      '<p>'+phases[4]+' · '+o.points+' de 16 pinceladas</p>',true,button);
    titleObserver.disconnect();titleObserver.observe(dlg.querySelector('#sheetTitle'));
    syncTitleDisclosure();refreshEnlargement();
  }
  function openPaint(el){
    const o=state?.paintings[0];
    if(!o||o.id!==el.dataset.paintId||!paint.enabled||dlg.open)return;
    const phase=phaseOf(o.points);
    openPaintDialog({store:paint,host:app,kind:'quadrinho',id:o.id,place:'Obra atual · fase '+(phase+1)+' de 5',applyLabel:'Aplicar à obra',
      current:url=>artwork(phase,o.palette,url||''),
      preview:(url,r)=>artwork(phase===0?1:phase,r?.choice?.palette||o.palette,url),
      previewPhase:'Fase '+(phase+1)+' de 5',titleInput:{get value(){return state.paintings[0]?.title||o.title;}},
      onApply:title=>renameApplied(o,title),onDone:()=>{if(needsRefresh)void refresh();},
      defaults:{palette:o.palette,intensity:'equilibrada'},opener:el});
  }
  // A imagem já está aplicada. A escrita do nome tem versão própria e nunca desfaz a imagem.
  async function renameApplied(o,title){
    if(!live()||!title)return;
    const warning='Pintura aplicada. Não foi possível confirmar o novo nome. Confira o título e use Renomear se precisar.';
    if(state.paintings[0]?.id!==o.id)return warning;
    if(state.paintings[0].title===title)return;
    const token=++epoch;
    busy=true;
    try{
      try{
        await rpc('eq_v7_art',{operation_id:crypto.randomUUID(),expected_art_version:state.art_version,kind:'rename',title,palette:o.palette});
      }catch(err){
        if(authFailure(err))return warning;
        // Mesmo sem resposta, o nome pode ter sido salvo. Confira antes de avisar.
      }
      const [next,nextBook]=await readData();
      if(!live()||token!==epoch)return;
      applyData(next,nextBook);render();
      if(next.paintings[0]?.id!==o.id||next.paintings[0].title!==title){
        return 'Pintura aplicada. O nome mudou ou não foi salvo. Confira a obra e use Renomear.';
      }
      return 'Pintura aplicada e nome salvo. As pinceladas e a fase continuam as mesmas.';
    }catch(err){
      if(!authFailure(err))needsRefresh=true;
      return warning;
    }finally{busy=false;}
  }
  const clockInterval=60000;
  let lastVerifiedAt=0,clockTimer=0, refreshGeneration=0, refreshAgain=false, lastReading=false, connectionNotice=false;
  let renameAtEntry=new URL(location.href).searchParams.get('renomear')==='1'&&page==='quadrinho';
  const notice=(text,connection=false)=>{
    if(!live())return;
    connectionNotice=connection;
    status.textContent=text;
  };
  function showReading(stale){
    if(page!=='quadrinho'||!state)return;
    lastReading=stale;
    const count=find('.infoPanel .small'),steps=find('.todoPanel h2');
    const prefix=stale?'Última leitura · '+dateFormat(state.today):'Hoje';
    if(count)count.textContent=prefix+' · '+state.today_count+' de 2 pinceladas';
    if(steps)steps.textContent=stale?'Seus quadros na última leitura':'Hoje nos seus quadros';
  }
  function confirmReading(){
    lastVerifiedAt=Date.now();
    if(connectionNotice)notice('');
    if(lastReading){showReading(false);chrome();}
  }
  function uncertainReading(){
    if(page==='quadrinho'&&!lastReading){showReading(true);chrome();}
    notice('Não foi possível atualizar o ateliê. A última leitura continua visível.',true);
  }
  function armClock(){
    clearTimeout(clockTimer);
    if(page!=='quadrinho'||!live()||document.hidden||!state?.paintings.length)return;
    clockTimer=setTimeout(()=>{
      if(find('.qMeter')){
        if(Date.now()-lastVerifiedAt>clockInterval+5000&&!lastReading){showReading(true);chrome();}
        void refresh(true);
      }
      else armClock();
    },clockInterval);
  }
  function authFailure(err) {
    if(!live())return true;
    if(['expired','forbidden','pilot_password'].includes(err?.code)){
      if(context.onAuthError?.(err))return true;
      if(dlg.open)dlg.close();
      app.replaceChildren();
      const message=document.createElement('p');message.textContent='O acesso ao caderno precisa ser confirmado novamente.';app.append(message);
      return true;
    }
    return false;
  }
  function chrome(){
    context.onFrame({boards:book?[...book.boards.values()]:null,today:state?((lastReading?'Última leitura · ':'')+dateFormat(state.today,true)):'',
      canRename:!!state?.paintings.length&&editing?.mode!=='next'});
  }
  const visit=context.diaryVisit;
  let outgoingDiaryRow=null;
  function rememberDiary(row){
    if(!visit||!state||!content.querySelector('.panel'))return;
    row=row||document.activeElement?.closest('[data-event]')||
      [...content.querySelectorAll('[data-event]')].find(el=>el.getBoundingClientRect().bottom>0);
    visit.count=events.length;
    visit.scroll=window.scrollY;
    visit.anchor=row?.dataset.event||null;
    visit.top=row?.getBoundingClientRect().top||0;
  }
  context.guard(()=>{rememberDiary(outgoingDiaryRow);return !busy&&(!editing?.dirty||window.confirm('Sair sem guardar o nome da pintura?'));});
  function formState(mode) {
    const o=state.paintings[0];
    return {mode,version:state.art_version,base:o?.id||null,title:mode==='rename'?o.title:'',
      palette:mode==='start'?'musgo':mode==='rename'?o.palette:o.palette==='argila'?'ardosia':'argila',dirty:false,conflict:false};
  }
  function render(focus=false) {
    if(!live())return;
    chrome();
    if(!state){
      const title=page==='diario'?'Diário da pintura':page==='galeria'?'Galeria':'Meu Quadrinho';
      content.innerHTML=heading(title,'Consultando a pintura e seus quadros.');
      return;
    }
    if(page==='diario')content.innerHTML=diary(events,book,cursor);
    else if(page==='galeria')content.innerHTML=gallery(state);
    else {
      if(!state.paintings.length&&!editing)editing=formState('start');
      content.innerHTML=editing&&editing.mode!=='rename'?welcome(editing):dashboard(state,book);
    }
    if(lastReading)showReading(true);
    document.title=(find('#q-title')?.textContent||'Quadrinho')+' · Entrequadros';
    if(focus)find('#q-title')?.focus({preventScroll:true});
    paintRefresh();
  }
  function sheet(title,body,wide=false,galleryButton=null) {
    if(dlg.open)return;
    opener=galleryButton||document.activeElement;
    if(galleryButton?.dataset.galleryDetails)dlg.setAttribute('aria-describedby','galleryIdentity');
    else dlg.removeAttribute('aria-describedby');
    dlg.classList.toggle('wideSheet',wide);
    dlg.innerHTML='<div class="sectionHead"><h2 id="sheetTitle" tabindex="-1">'+esc(title)+'</h2>'+(galleryButton?btn('Fechar','fechar','','b'):btn('','fechar','x','iconbtn','aria-label="Fechar"'))+'</div>'+body;
    dlg.showModal();
    (dlg.querySelector('input')||dlg.querySelector('#sheetTitle')).focus({preventScroll:true});
  }
  function closeSheet() {
    if(busy||!dlg.open)return;
    dlg.close();
  }
  // O Tab nativo pode passar do último botão à barra do navegador.
  if(page==='galeria')dlg.addEventListener('keydown',e=>{
    if((e.key!=='Tab'&&!(e.key==='Unidentified'&&e.code==='Tab'))||!dlg.open||!dlg.querySelector('.galleryMount'))return;
    const controls=dlg.querySelectorAll('button:not([hidden]):not(:disabled),details:not([hidden])>summary');
    const first=controls[0],last=controls[controls.length-1];
    if((e.shiftKey&&(e.target===first||e.target.id==='sheetTitle'))||(!e.shiftKey&&e.target===last)){
      e.preventDefault();(e.shiftKey?last:first).focus();
    }
  },{signal});
  dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();},{signal});
  dlg.addEventListener('close',()=>{
    if(!live()||dlg.open)return;
    titleObserver?.disconnect();
    if(editing?.mode==='rename'){editing=null;lastOp=null;}
    if(opener?.isConnected)opener.focus({preventScroll:true});else find('#q-title')?.focus({preventScroll:true});
    opener=null;
    if(needsRefresh)void refresh();
  },{signal});
  function rename(){
    if(!state?.paintings?.length||busy||dlg.open||editing?.mode==='next')return;
    editing=formState('rename');
    sheet('Renomear pintura','<form id="sheetForm"><label class="formLabel">Nome da pintura<input name="title" id="fieldVal" required maxlength="240" autocomplete="off" value="'+esc(editing.title)+'"></label><p class="formErr" role="alert"></p><div class="footer">'+btn('Cancelar','fechar')+'<button type="submit" class="b primary">Salvar nome</button></div></form>');
  }
  function failPage(focus=true) {
    chrome();
    content.innerHTML=heading('Não foi possível abrir o ateliê','Confira a conexão e tente novamente.')+'<div class="actionrow">'+btn('Tentar novamente','tentar','repeat-2','b primary')+link('Ir a Quadros','/quadros','layout-grid','plain')+'</div>';
    if(focus)find('#q-title')?.focus({preventScroll:true});
  }
  async function readData(reuse=false) {
    const [art,sourceBook]=await Promise.all([rpc('eq_v7_state',{}),reuse&&book?rpc('eq_head',{}):rpc('eq_v7_state',{index:true})]);
    const next=verifyState(art);
    const nextBook=reuse&&book?(sourceBook?.version===book.version?book:notebook(await rpc('eq_v7_state',{index:true}))):notebook(sourceBook);
    return [next,nextBook];
  }
  function applyData(next,nextBook) {
    const changed=!state||state.art_version!==next.art_version||book?.version!==nextBook.version;
    if(changed||!events.length){events=next.events.slice();cursor=next.next_before;}
    state=next;book=nextBook;loadFailed=false;needsRefresh=false;confirmReading();armClock();
    // Desligado, o servidor responde só {enabled:false}; não há nova leitura a cada atualização.
    if(page!=='diario'&&(!paint.state||paint.enabled)){
      paintStateFailed=false;
      void paint.load().catch(()=>{
        if(page==='galeria'&&live()&&!paint.state){paintStateFailed=true;if(dlg.open)refreshEnlargement();}
      });
    }
  }
  async function readDiaryWindow(next,count,anchor,current) {
    if(!count)return;
    const seen=new Set(next.events.map(e=>e.id)), cursors=new Set();
    // The previous window can shift when a new event arrives. Look one page beyond it for the anchor.
    while(next.next_before&&!cursors.has(next.next_before)&&
      (next.events.length<count||(anchor&&!seen.has(anchor)&&next.events.length<count+32))){
      cursors.add(next.next_before);
      const tail=verifyState(await rpc('eq_v7_state',{before:next.next_before}));
      if(!current())return;
      if(tail.art_version!==next.art_version)throw invalid();
      for(const e of tail.events)if(!seen.has(e.id)){seen.add(e.id);next.events.push(e);}
      next.next_before=tail.next_before;
    }
  }
  async function initial(retryButton=null) {
    const token=++epoch, origin=document.activeElement;
    const current=()=>live()&&token===epoch&&(!visit||context.diaryCurrent());
    const ownsFocus=()=>!(visit&&origin?.matches('[data-act=tema]'))&&
      (document.activeElement===origin||(visit&&document.activeElement===document.body&&!origin?.isConnected));
    try{
      const [next,nextBook]=await readData();
      if(!current())return;
      if(visit)await readDiaryWindow(next,visit.count,visit.anchor,current);
      if(!current())return;
      const focus=retryButton?document.activeElement===retryButton:
        context.focusOnEntry&&(!visit||ownsFocus());
      applyData(next,nextBook);
      render(focus&&!(visit?.count));
      if(visit?.count&&ownsFocus()){
        const row=visit.anchor&&find('[data-event="'+CSS.escape(visit.anchor)+'"]');
        if(focus)(row||find('#q-title'))?.focus({preventScroll:true});
        if(row)window.scrollBy(0,row.getBoundingClientRect().top-visit.top);
        else window.scrollTo(0,visit.scroll);
      }
      if(renameAtEntry){renameAtEntry=false;if(next.paintings.length)rename();context.consumeRename();}
    }catch(err){
      if(!current()||authFailure(err))return;
      if(visit&&retryButton?.isConnected)notice('Ainda não foi possível abrir o Diário. Tente novamente.');
      else failPage(!visit||ownsFocus());
    }
  }
  async function refresh(clockOnly=false) {
    if(!state||!live()||document.hidden||loadFailed)return;
    if(busy||paging){armClock();return;}
    if(refreshing){if(clockOnly!==true)refreshAgain=true;return;}
    const token=epoch,generation=refreshGeneration;
    const current=()=>live()&&token===epoch&&generation===refreshGeneration;
    const protectedView=()=>dlg.open||Boolean(app.querySelector('.paintDialog[open]'))||editing?.dirty||editing?.mode==='next';
    refreshing=true;
    try {
      if(page==='quadrinho'&&(clockOnly===true||protectedView())){
        // This marker uses the account's civil day. Neither the device clock nor a timer assigns credit.
        const marker=await rpc('eq_v7_state',{clock:true});
        if(!current())return;
        if(!/^\d{4}-\d{2}-\d{2}$/.test(marker?.today)||!Number.isSafeInteger(marker.art_version))throw invalid();
        if(marker.today!==state.today&&!lastReading){showReading(true);chrome();}
        if(protectedView()){
          needsRefresh=true;
          return;
        }
        if(!lastReading&&marker.today===state.today&&marker.art_version===state.art_version){
          lastVerifiedAt=Date.now();
          return;
        }
      }else if(protectedView()){
        needsRefresh=true;
        const head=await rpc('eq_head',{});
        if(!Number.isSafeInteger(head?.version))throw invalid();
        return;
      }
      const [next,nextBook]=await readData(true);
      if(!current())return;
      if(protectedView()||busy){
        needsRefresh=true;
        if(next.today!==state.today){showReading(true);chrome();}
        return;
      }
      if(next.art_version===state.art_version&&next.today===state.today&&book.version===nextBook.version){
        confirmReading();
        return;
      }
      if(visit){
        await readDiaryWindow(next,events.length,document.activeElement?.dataset.event,current);
        if(!current()||!context.diaryCurrent()||paging||dlg.open)return;
      }
      const focused=document.activeElement,restore=content.contains(focused);
      const anchorTop=visit&&focused.dataset.event?focused.getBoundingClientRect().top:null;
      if(editing?.mode==='start')editing=null;
      applyData(next,nextBook);render();
      if(restore&&!focused.isConnected&&document.activeElement===document.body){
        const keys=['data-act','data-i','data-id','data-focus','data-event','href'];
        const replacement=(visit&&focused.dataset.event&&find('[data-event="'+CSS.escape(focused.dataset.event)+'"]'))||
          [...content.querySelectorAll('a,button')].find(el=>
          el.tagName===focused.tagName&&el.classList[0]===focused.classList[0]&&
          keys.every(key=>el.getAttribute(key)===focused.getAttribute(key)));
        (replacement||find('#q-title'))?.focus({preventScroll:true});
        if(replacement&&anchorTop!==null)window.scrollBy(0,replacement.getBoundingClientRect().top-anchorTop);
      }
    }catch(err){if(current()&&!authFailure(err))uncertainReading();}
    finally{
      refreshing=false;
      armClock();
      if(refreshAgain){refreshAgain=false;if(live()&&!document.hidden)void refresh();}
    }
  }
  function formControls(form,locked) {
    for(const el of form.querySelectorAll('button,input'))el.disabled=locked;
    if(dlg.open)dlg.querySelector('.sectionHead button').disabled=locked;
  }
  function formError(form,msg,review=false){
    const alert=form.querySelector('.formErr');
    if(!alert)return;
    alert.textContent=msg;
    if(review){const box=document.createElement('div');box.className='qNextActions';box.innerHTML=btn('Conferir versão atual','revisar','','b');alert.append(box);}
  }
  async function review(form) {
    if(!editing||busy)return;
    const draft=editing,token=++epoch;busy=true;formControls(form,true);
    try {
      const [next,nextBook]=await readData();
      if(!live()||epoch!==token)return;
      const now=next.paintings[0];
      applyData(next,nextBook);lastOp=null;
      if((now?.id||null)!==draft.base){
        editing=null;busy=false;closeSheet();render(true);notice('A pintura ativa mudou em outra sessão. Confira a obra atual antes de continuar.');return;
      }
      editing.version=next.art_version;editing.conflict=false;
      formError(form,now?'Nome atual na conta: '+now.title+'. Confira sua edição antes de salvar.':'A conta continua sem pintura. Confira o nome antes de começar.');
      formControls(form,false);form.elements.title.focus();
    }catch(err){if(!authFailure(err))formError(form,'Não foi possível conferir a conta. Sua edição permanece aqui.',true);}
    finally{busy=false;if(live()&&form.isConnected)formControls(form,false);}
  }
  async function save(form) {
    if(busy||!editing)return;
    if(editing.conflict){await review(form);return;}
    const title=form.elements.title.value.trim();
    if(!title){formError(form,'Dê um nome à pintura para continuar.');form.elements.title.focus();return;}
    if([...title].length>120){formError(form,'Use até 120 caracteres no nome da pintura.');form.elements.title.focus();return;}
    const f=editing;
    const fields={expected_art_version:f.version,kind:f.mode==='rename'?'rename':'start',title,palette:f.palette};
    const key=JSON.stringify(fields);
    if(lastOp?.key!==key)lastOp={key,payload:{operation_id:crypto.randomUUID(),...fields}};
    const token=++epoch;busy=true;
    formControls(form,true);formError(form,'Salvando a pintura…');
    let saved=false;
    try {
      const result=await rpc('eq_v7_art',lastOp.payload);
      if(!live()||epoch!==token)return;
      if(!result||!Number.isSafeInteger(result.art_version)||typeof result.painting_id!=='string')throw invalid();
      saved=true;lastOp=null;
      const [next,nextBook]=await readData();
      if(!live()||epoch!==token)return;
      busy=false;editing=null;applyData(next,nextBook);closeSheet();render(true);
      notice(f.mode==='rename'?'Nome da pintura salvo.':'Sua pintura começou.');
    }catch(err){
      if(!live()||epoch!==token||authFailure(err))return;
      if(saved){
        busy=false;editing=null;closeSheet();loadFailed=true;failPage();
        notice('A pintura foi salva. Tente novamente para atualizar a tela.');return;
      }
      if(err?.code==='conflict'||err?.code==='40001'){
        f.conflict=true;lastOp=null;formError(form,'A pintura mudou em outra sessão. Sua edição foi preservada.',true);
      }else formError(form,err?.code==='invalid'?'Confira o nome da pintura. Sua edição permanece aqui.':'Não foi possível confirmar o salvamento. Tente salvar novamente com o mesmo nome.');
    }finally{busy=false;if(live()&&form.isConnected)formControls(form,false);}
  }
  async function more(el) {
    if(!cursor||paging)return;
    const before=cursor,version=state.art_version,token=epoch;paging=true;el.setAttribute('aria-disabled','true');
    try {
      const next=verifyState(await rpc('eq_v7_state',{before}));
      if(!live()||token!==epoch)return;
      if(next.art_version!==version){paging=false;await refresh();notice('O diário mudou em outra sessão. Confira os registros mais recentes.');return;}
      const seen=new Set(events.map(e=>e.id));
      const added=next.events.filter(e=>!seen.has(e.id)), pager=el.parentElement;
      const ownsFocus=document.activeElement===el;
      pager.insertAdjacentHTML('beforebegin',diaryRows(added,book,events.at(-1)?.day));
      events=events.concat(added);cursor=next.next_before;
      if(!cursor)pager.remove();
      if(ownsFocus){
        const id=added[0]?.id||events.at(-1)?.id;
        (id&&find('[data-event="'+CSS.escape(id)+'"]')||find('#q-title'))?.focus({preventScroll:true});
      }
      notice(added.length+' registros anteriores carregados.');
    }catch(err){if(!authFailure(err))notice('Não foi possível carregar os registros anteriores. Tente novamente.');}
    finally{paging=false;el.removeAttribute('aria-disabled');}
  }
  async function openTarget(el) {
    if(busy)return;
    const b=el.dataset.board,i=el.dataset.item,eid=el.dataset.event,token=epoch;
    try{
      const head=await rpc('eq_head',{});
      if(!live()||token!==epoch)return;
      if(!head||!Number.isSafeInteger(head.version))throw invalid();
      if(head.version!==book.version){
        const [next,nextBook]=await readData();
        if(!live()||token!==epoch)return;
        applyData(next,nextBook);
        if(eid){render(true);notice('O caderno mudou. Confira o registro atualizado antes de abrir.');return;}
      }
      if(!live()||token!==epoch)return;
      const target=book.items.get(i)||book.routines.get(i),event=eid?events.find(e=>e.id===eid):null;
      if(!book.boards.has(b)||(i&&target?.boardId!==b)||(eid&&(!event||!source(event,book).ok))){
        render(true);notice('Este destino já não está disponível no quadro.');return;
      }
      if(visit)outgoingDiaryRow=el;
      try{await openBoard(b,i||null,el.dataset.sub||null);}
      finally{outgoingDiaryRow=null;}
    }catch(err){if(!authFailure(err))notice('Não foi possível conferir o quadro agora. Tente novamente.');}
  }
  function activate(el) {
    const action=el.dataset.act,i=Number(el.dataset.i),o=state?.paintings[0];
    if(action==='tentar'){notice('');void initial(page==='galeria'||visit?el:null);return;}
    if(action==='fechar'){closeSheet();return;}
    if(action==='regras'){sheet('De onde vêm as pinceladas',rules+closeButton());return;}
    if(action==='revisar'){void review(el.closest('form'));return;}
    if(!state||busy)return;
    if(action==='mais'){void more(el);return;}
    if(action==='sugestao'&&editing&&names[i]){
      editing.title=names[i];editing.dirty=true;find('#paintName').value=names[i];find('#paintName').focus();return;
    }
    if(action==='nova'&&o?.points===16){editing=formState('next');lastOp=null;render(true);find('#paintName')?.focus();return;}
    if(action==='cancelar-nova'){editing=null;lastOp=null;render(true);void refresh();return;}
    if(action==='renomear'){rename();return;}
    if(action==='retry-image'&&page==='galeria'&&dlg.open){
      const frame=el.closest('.galleryMount');
      const request=frame&&paint.appliedId('quadrinho',frame.dataset.id);
      if(request&&request===frame.dataset.request&&paint.image(request)?.error){
        paint.ensureImage(request);
        refreshEnlargement();
      }
      return;
    }
    if(action==='ampliar'){
      const art=state.paintings.find(v=>v.id===el.dataset.id);
      if(art&&page==='galeria'&&!dlg.open){openGalleryPainting(art,el);return;}
      if(art)sheet(art.title,'<div class="artLarge">'+artwork(phaseOf(art.points),art.palette,custom(art.id))+'</div><p>'+phases[phaseOf(art.points)]+' · '+art.points+' de 16 pinceladas</p>'+closeButton(),true);
      return;
    }
    if(action==='fase'&&o&&Number.isInteger(i)&&phases[i]){
      const future=i>phaseOf(o.points);
      sheet(phases[i],'<div class="artLarge">'+(future?futurePrint():artwork(i,o.palette,custom(o.id)))+'</div><p>Fase '+(i+1)+' de 5 · '+thresholds[i]+(thresholds[i]===1?' pincelada. ':' pinceladas. ')+(future?'Esta parte da gravura será revelada quando a pintura chegar a essa fase.':phaseNotes[i])+'</p>'+closeButton());
    }
  }
  app.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(a&&!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&e.button===0){
      e.preventDefault();
      if(busy)return;
      if(a.dataset.board){void openTarget(a);return;}
      go(a.getAttribute('href'));return;
    }
    const paintEl=e.target.closest('[data-paint-open]');if(paintEl){if(!busy)openPaint(paintEl);return;}
    const ctl=e.target.closest('button[data-act]');if(ctl&&!ctl.disabled)activate(ctl);
  },{signal});
  app.addEventListener('input',e=>{
    if(editing&&e.target.name==='title'){editing.title=e.target.value;editing.dirty=true;}
  },{signal});
  app.addEventListener('change',e=>{
    if(editing?.mode==='next'&&e.target.name==='palette'&&['argila','ardosia'].includes(e.target.value)){
      editing.palette=e.target.value;editing.dirty=true;const frame=find('.welcome .artFrame');
      if(frame)frame.innerHTML=artwork(0,editing.palette);
    }
  },{signal});
  app.addEventListener('submit',e=>{
    if(e.target.id==='nameform'||e.target.id==='sheetForm'){e.preventDefault();void save(e.target);}
  },{signal});
  function wake(event){
    if(page==='quadrinho'&&state&&!lastReading&&(event?.persisted||Date.now()-lastVerifiedAt>=clockInterval)){
      showReading(true);chrome();
    }
    refreshGeneration++;
    if(!document.hidden)void refresh();
  }
  window.addEventListener('focus',wake,{signal});
  if(page==='quadrinho'){
    window.addEventListener('online',wake,{signal});
    window.addEventListener('pageshow',wake,{signal});
    window.addEventListener('offline',()=>{
      refreshGeneration++;
      if(state&&!loadFailed)uncertainReading();
    },{signal});
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){refreshGeneration++;clearTimeout(clockTimer);}
    else wake();
  },{signal});
  signal.addEventListener('abort',()=>{titleObserver?.disconnect();paint.reset();paintLookup=null;app.querySelector('.paintDialog')?.close();epoch++;clearTimeout(clockTimer);if(dlg.open)dlg.close();app.remove();},{once:true});
  render();await initial();
}
