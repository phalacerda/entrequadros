// Projeções de leitura do snapshot confirmado da conta.
const labels = {board:'Quadro',task:'Tarefa',subtask:'Subtarefa',goal:'Meta',routine:'Rotina',note:'Nota'};
const kinds = {board:'Quadros',task:'Tarefas',subtask:'Subtarefas',goal:'Metas',routine:'Rotinas',note:'Notas'};
const collator = new Intl.Collator('pt-BR', {sensitivity:'base',numeric:true});
const dayFormatter = new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const yearDayFormatter = new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const fold = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const textName = i => i.title || i.body?.trim().split('\n')[0] || 'Nota sem título';
const countLabel = n => n===1?'1 item':n+' itens';

export const searchHref = scope => '/quadros?visao=busca'+(scope?'&quadro='+encodeURIComponent(scope):'');
import {focusHref} from './destino.js';
export {focusHref};

export function findEntries(data, {q='',scope='',filterType=''}={}) {
  const terms=fold(q.trim()).split(/\s+/).filter(Boolean);
  if(!terms.length && !scope && !filterType)return [];
  const boards=new Map(data.boards.map(b=>[b.id,b]));
  const hits=[];
  function add(type, boardId, itemId, subId, title, detail, context) {
    if((scope && boardId!==scope) || (filterType && type!==filterType))return;
    if(!boards.has(boardId))return;
    const content=fold(title+' '+(detail||''));
    if(!terms.every(t=>content.includes(t)))return;
    hits.push({type,boardId,itemId,subId,title,context,...(type==='note'?{body:detail||''}:{})});
  }
  for(const b of data.boards)add('board',b.id,'','',b.name,b.description,'');
  for(const item of data.items){
    if(!boards.has(item.boardId) || (scope && item.boardId!==scope))continue;
    add(item.type,item.boardId,item.id,'',textName(item),item.body,boards.get(item.boardId).name);
    for(const step of item.subtasks||[])
      add('subtask',item.boardId,item.id,step.id,step.title,'',boards.get(item.boardId).name+' · '+item.title);
  }
  for(const routine of data.routines||[]){
    const b=boards.get(routine.boardId);
    if(b)add('routine',b.id,routine.id,'',routine.title,'',b.name);
  }
  return hits.sort((a,b)=>collator.compare(a.title,b.title) || collator.compare(a.context,b.context)
    || collator.compare(a.type,b.type) || a.boardId.localeCompare(b.boardId) || a.itemId.localeCompare(b.itemId) || a.subId.localeCompare(b.subId));
}

function choice(value,title,current,esc){
  return '<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(title)+'</option>';
}
export function searchBoardChoices(data,scope,esc){
  return choice('','Todos os quadros',scope,esc)+data.boards.map(b=>choice(b.id,b.name,scope,esc)).join('');
}
export function searchPage({data,view,esc,icon}){
  const scope=view.scope||'', type=view.filterType||'';
  return '<section class="bookSearch" aria-labelledby="searchHeading"><div class="heading"><h1 tabindex="-1" id="searchHeading">Buscar</h1></div>'+
    '<div class="searchTop group">'+icon('search')+'<input class="searchBox" type="search" id="query" aria-label="Buscar nos quadros" placeholder="Nome ou trecho de uma nota" value="'+esc(view.q)+'">'+
    '<button data-a="back" class="ghost" type="button">Fechar</button></div>'+
    '<div class="lookupFilters"><label>Quadro<select id="filterBoard">'+searchBoardChoices(data,scope,esc)+'</select></label>'+
    '<label>Tipo<select id="filterType">'+choice('','Todos os tipos',type,esc)+
    Object.entries(kinds).map(([id,name])=>choice(id,name,type,esc)).join('')+'</select></label></div>'+
    '<p id="lookupCount" class="lookupCount" role="status" aria-atomic="true"></p><div id="results" class="results lookupResults"></div></section>';
}

function linkRow(row,{esc,icon,workspaceHref},excerpt='',ordinal=''){
  const href=workspaceHref(row.boardId,row.itemId,row.subId);
  const glyph=row.type==='board'?'new':row.type==='subtask'?'sub':row.type;
  const context=[labels[row.type],row.context,ordinal].filter(Boolean).join(' · ');
  return '<a class="result indexRow" href="'+esc(href)+'" target="_top" data-a="lookupOpen" data-id="'+esc(href)+'">'+
    '<span class="indexGlyph">'+icon(glyph)+'</span><span class="indexCopy"><strong>'+esc(row.title)+'</strong><small>'+esc(context)+'</small>'+(excerpt?'<span class="lookupExcerpt">'+esc(excerpt)+'</span>':'')+'</span>'+icon('right')+'</a>';
}
// O trecho pertence apenas à linha visível. Nunca participa de URLs ou estado de navegação.
function noteExcerpt(body,terms,homonym){
  if(!body || !terms.length)return '';
  let text='',at=-1;
  for(const raw of body.split(/\r?\n/u)){
    const line=raw.normalize('NFC').trim().replace(/\s+/gu,' ');
    if(!line)continue;
    if(!text && homonym)text=line;
    const folded=fold(line),term=terms.find(value=>folded.includes(value));
    if(term){text=line;at=folded.indexOf(term);break;}
  }
  if(!text)return '';
  let start=Math.max(0,at-28),end=Math.min(text.length,start+96);
  if(start && /[\uDC00-\uDFFF]/u.test(text[start]))start--;
  if(end<text.length && /[\uD800-\uDBFF]/u.test(text[end-1]))end--;
  return (start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
}
export function searchResults(options){
  const {data,view}=options;
  if(!view.q?.trim() && !view.scope && !view.filterType)
    return {count:'',html:'<p class="indexEmpty">Escreva para buscar ou escolha um quadro ou tipo.</p>'};
  const rows=findEntries(data,view),limit=view.limit||60;
  if(!rows.length)return {count:'Nenhum resultado.',html:'<p class="indexEmpty">Experimente outra palavra ou amplie os filtros.</p>'};
  const terms=fold(view.q||'').trim().split(/\s+/).filter(Boolean);
  const groups=new Map(),ordinals=new Map();
  for(const row of rows){
    if(row.type!=='note')continue;
    const groupKey=JSON.stringify([row.boardId,fold(row.title)]);
    const group=groups.get(groupKey)||[];
    group.push(row);groups.set(groupKey,group);
  }
  for(const group of groups.values()){
    if(group.length>1)group.forEach((row,i)=>ordinals.set(row,(i+1)+' de '+group.length+' com este título'));
  }
  const visible=rows.slice(0,limit).map(row=>{
    const ordinal=ordinals.get(row)||'';
    const needsContext=row.type==='note' && (ordinal || terms.some(term=>!fold(row.title).includes(term)));
    const excerpt=needsContext?noteExcerpt(row.body,terms,Boolean(ordinal)):'';
    return linkRow(row,options,excerpt,ordinal);
  });
  return {count:rows.length===1?'1 resultado':rows.length+' resultados',html:visible.join('')+
    (rows.length>limit?'<button class="ghost moreLookup" data-a="lookupMore" type="button">Mostrar mais resultados</button>':'')};
}

export function focusEntries(data,today,last){
  const boardNames=new Map(data.boards.map(b=>[b.id,b.name]));
  const groups={earlier:[],today:[],upcoming:[]};
  const order=(a,b)=>a.date.localeCompare(b.date)||collator.compare(a.context,b.context)||collator.compare(a.title,b.title)||a.itemId.localeCompare(b.itemId);
  for(const i of data.items){
    if(!i.date || !boardNames.has(i.boardId) || i.date>last)continue;
    if(i.type==='task' ? i.done : i.type!=='goal' || i.current>=i.target)continue;
    const row={boardId:i.boardId,itemId:i.id,type:i.type,title:textName(i),date:i.date,context:boardNames.get(i.boardId)};
    groups[i.date===today?'today':i.date<today?'earlier':'upcoming'].push(row);
  }
  for(const values of Object.values(groups))values.sort(order);
  return groups;
}

const dayLabel = (key,today) => (key.slice(0,4)===today.slice(0,4)?dayFormatter:yearDayFormatter).format(new Date(key+'T12:00:00Z'));
function dayGroups(rows,options){
  const days=new Map();
  for(const row of rows){if(!days.has(row.date))days.set(row.date,[]);days.get(row.date).push(row);}
  return [...days].map(([day,entries])=>'<section class="focusDay" aria-label="'+options.esc(dayLabel(day,options.today))+'">'+
    '<h2><time datetime="'+options.esc(day)+'">'+options.esc(dayLabel(day,options.today))+'</time></h2>'+
    '<div class="indexList">'+entries.map(row=>linkRow(row,options)).join('')+'</div></section>').join('');
}
export function chosenEntries(data,ids,today){
  const chosen=ids instanceof Set?ids:new Set(ids||[]),boards=new Map(data.boards.map(b=>[b.id,b.name]));
  return data.items.filter(i=>chosen.has(i.id)&&i.type==='task'&&!i.done&&boards.has(i.boardId)).map(i=>({
    type:'task',boardId:i.boardId,itemId:i.id,title:textName(i),context:boards.get(i.boardId),
    date:i.date||'',dueToday:i.date===today
  })).sort((a,b)=>collator.compare(a.context,b.context)||collator.compare(a.title,b.title)||a.itemId.localeCompare(b.itemId));
}
export function choiceProblem(state){
  return state==='clock'?'Não foi possível confirmar o dia da conta.':state==='storage'?'Não foi possível abrir ou salvar a seleção neste navegador.':'';
}
export function choiceRetry(){
  return '<button type="button" class="ghost dayChoiceRetry" data-a="dayChoiceRetry">Tentar novamente</button>';
}
export function focusContents(options){
  const {data,today,last,period,esc,icon}=options;
  const {ids=[],status='ready',busy=false,checking}=options.choice||{};
  const active=status==='ready',upcoming=period==='proximos',clockOK=options.clockOK!==false;
  const all=focusEntries(data,today,last);
  const choices=active&&clockOK?chosenEntries(data,ids,today):[];
  const chosenIds=new Set(choices.map(i=>i.itemId));
  const links=choices.map(r=>{
    const deadline=r.dueToday?'Vence hoje':r.date?'Prazo · '+dayLabel(r.date,today):'Sem prazo';
    return '<div class="dayChoiceRow" data-task-id="'+esc(r.itemId)+'">'+
      linkRow({...r,context:r.context+' · '+deadline},options)+
      '<button type="button" class="ghost dayChoiceRemove" data-a="dayChoiceRemove" data-id="'+esc(r.itemId)+'" aria-label="'+esc('Tirar '+r.title+' das escolhas de hoje')+'"'+(busy?' aria-disabled="true"':'')+'>Tirar de hoje</button></div>';
  }).join('');
  const stateMessage=choiceProblem(status);
  const chooseBody=stateMessage?'':
    !active?'<p class="dayChoiceState">Abrindo as escolhas…</p>':links?'<div class="dayChoiceList">'+links+'</div>':
    '<p class="dayChoiceEmpty">Nenhuma tarefa escolhida por enquanto.</p>';
  const available=data.items.some(t=>t.type==='task'&&!t.done&&!chosenIds.has(t.id)&&data.boards.some(b=>b.id===t.boardId));
  const chooser=checking?'<button class="secondary" type="button" aria-disabled="true" data-checking-day>'+esc(checking)+'</button>':active&&clockOK?(available?'<button class="secondary" type="button" data-a="focusChooseTask">Escolher tarefa existente</button>':!links?'<button class="secondary" type="button" data-a="focusCaptureTask">Criar e escolher para hoje</button>':''):'';
  const picked='<section class="dayChoiceSection" aria-labelledby="dayChoiceHeading"><h2 tabindex="-1" id="dayChoiceHeading">Escolhidas para hoje</h2>'+
    '<p class="dayChoiceHint">Neste navegador, você escolhe o que quer fazer hoje. A seleção recomeça a cada dia.</p>'+
    chooseBody+chooser+'<div class="dayChoiceState"><span id="dayChoiceStatus" role="status" aria-live="polite" aria-atomic="true"><span></span></span> '+
    (stateMessage?choiceRetry():'')+'</div></section>';
  if(!clockOK)return (upcoming?'':picked)+'<section class="dayDueSection"><h2>'+(upcoming?'Próximos prazos':'Vencem hoje')+'</h2>'+
    '<p class="indexEmpty">Os prazos deste período aparecem quando o dia da conta for confirmado.</p>'+(upcoming?choiceRetry():'')+'</section>';
  if(upcoming)return all.upcoming.length?dayGroups(all.upcoming,options):'<p class="indexEmpty">'+icon('calendar')+'Nenhuma tarefa ou meta com prazo nos próximos sete dias.</p>';
  const remaining=all.today.filter(i=>!chosenIds.has(i.itemId)),overlap=all.today.length-remaining.length;
  const selectedHint=overlap?'<p class="dayDueHint">'+(overlap===1?'Uma tarefa que vence hoje já aparece':'Há '+overlap+' tarefas com prazo hoje já listadas')+' em “Escolhidas para hoje”.</p>':'';
  const due='<section class="dayDueSection" aria-labelledby="dayDueHeading"><h2 id="dayDueHeading">Vencem hoje</h2>'+
    (remaining.length?'<div class="indexList">'+remaining.map(i=>linkRow(i,options)).join('')+'</div>':
      overlap?'':'<p class="indexEmpty">'+icon('calendar')+'Nenhuma tarefa ou meta com prazo para hoje.</p>')+selectedHint+'</section>';
  const earlier=all.earlier.filter(i=>!chosenIds.has(i.itemId));
  const prior=earlier.length?'<details class="focusEarlier"'+(options.view?.earlierOpen?' open':'')+'><summary id="focusEarlierSummary">Datas anteriores <span>'+countLabel(earlier.length)+'</span></summary>'+dayGroups(earlier,options)+'</details>':'';
  return picked+due+prior;
}
export function focusPage(options){
  const upcoming=options.period==='proximos',pages=[['hoje','Hoje'],['proximos','Próximos 7 dias']];
  const tabs=pages.map(([id,name])=>'<a class="focusPeriod" data-a="focusPeriod" data-id="'+id+'" target="_top" href="'+options.esc(focusHref(id))+'"'+((id==='proximos')===upcoming?' aria-current="page"':'')+'>'+name+'</a>').join('');
  return '<section class="focusIndex"><div class="heading"><h1 tabindex="-1">Foco</h1></div>'+
    '<p class="indexLead">Suas escolhas para hoje e os prazos dos seus quadros.</p>'+
    '<nav class="focusSwitcher" aria-label="Período do foco">'+tabs+'</nav>'+
    '<div id="dayFocusContent">'+focusContents(options)+'</div></section>';
}

// As opções só projetam tarefas já existentes. A chave do dia vem do relógio do caderno.
export const taskDefaults=Object.freeze({mode:'list',status:'all',due:'all',order:'updated',optionsOpen:false});
const taskModes={list:'Lista',columns:'Colunas'};
const taskStates={all:'Todas',open:'Abertas',done:'Concluídas'};
const laneNames={open:'Em aberto',done:'Concluídas'};
const taskDates={all:'Todos',today:'Hoje',next:'Próximos 7 dias',previous:'Anteriores',none:'Sem prazo'};
const taskOrders={updated:'Atualização recente',due:'Prazo',title:'Título'};
export function selectTaskOption(prefs,field,value){
  const choices={mode:taskModes,status:taskStates,due:taskDates,order:taskOrders};
  if(!Object.hasOwn(choices,field) || !Object.hasOwn(choices[field],value))return prefs;
  return {...prefs,[field]:value};
}
function taskMatches(task,{status,due},today,last){
  if((status==='done' && !task.done) || (status==='open' && task.done))return false;
  switch(due){
    case 'none': return !task.date;
    case 'today': return task.date===today;
    case 'next': return task.date>today && task.date<=last;
    case 'previous': return Boolean(task.date) && task.date<today;
    default: return true;
  }
}
export function projectTasks(tasks,prefs,today,last,requestedId){
  const order=(a,b)=>{
    if(prefs.order==='title')return collator.compare(a.title,b.title)||a.id.localeCompare(b.id);
    if(prefs.order==='due'){
      if(Boolean(a.date)!==Boolean(b.date))return a.date?-1:1;
      const delta=(a.date||'').localeCompare(b.date||'');
      if(delta)return delta;
    }
    return b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id);
  };
  const relative=['today','next','previous'].includes(prefs.due);
  const selected=(!today && relative)?[]:tasks.filter(t=>taskMatches(t,prefs,today,last)).sort(order);
  const lanes={open:[],done:[]};
  for(const task of selected)lanes[task.done?'done':'open'].push(task);
  const outside=requestedId&&!selected.some(task=>task.id===requestedId)?tasks.find(task=>task.id===requestedId):null;
  return {selected,lanes,outside};
}
const taskAmount=n=>n===1?'1 tarefa':n+' tarefas';
const taskControls=(values,selected)=>Object.entries(values).map(([key,label])=>
  '<option value="'+key+'"'+(key===selected?' selected':'')+'>'+label+'</option>').join('');
export function taskOrganizer(prefs,filtered,count,total){
  const switcher=Object.entries(taskModes).map(([id,title])=>'<button type="button" data-a="taskView" data-id="'+id+'" aria-pressed="'+(prefs.mode===id)+'">'+title+'</button>').join('');
  return '<div class="taskOrganizer"><div class="taskViewSwitch" role="group" aria-label="Apresentação">'+switcher+'</div>'+
    '<details class="taskOptions"'+(prefs.optionsOpen?' open':'')+'><summary id="taskOptionsSummary">Filtrar e ordenar</summary>'+
    '<div class="taskSelects"><label>Situação<select id="taskStatus">'+taskControls(taskStates,prefs.status)+'</select></label>'+
    '<label>Prazo<select id="taskDue">'+taskControls(taskDates,prefs.due)+'</select></label>'+
    '<label>Ordenar por<select id="taskOrder">'+taskControls(taskOrders,prefs.order)+'</select></label></div></details></div>'+
    '<div class="taskOverviewLine"><span id="taskCount" role="status" aria-atomic="true">'+taskCountText(filtered,count,total,prefs)+'</span>'+
    '<button type="button" class="ghost" data-a="taskClear"'+(filtered?'':' hidden')+'>Limpar filtros</button></div>';
}
export function taskCountText(filtered,count,total,prefs){
  const parts=[count===null?'Aguardando a data da conta':filtered?count+' de '+taskAmount(total):taskAmount(total)];
  if(prefs.status!=='all')parts.push(laneNames[prefs.status]);
  if(prefs.due!=='all')parts.push(taskDates[prefs.due]);
  if(prefs.order!=='updated')parts.push(prefs.order==='due'?'Por prazo':'Por título');
  return parts.join(' · ');
}
export function taskResults({projection,prefs,row,waitingForDay=false,keepLane=null}){
  const {lanes,outside,selected}=projection;
  function lane(status){
    const entries=lanes[status];
    if(prefs.status!=='all' && prefs.status!==status)return '';
    if(prefs.mode==='list' && !entries.length && keepLane!==status)return '';
    const firstUndated=prefs.order==='due'?entries.findIndex(task=>!task.date):-1;
    const rows=firstUndated<0?entries.map(row).join(''):
      entries.slice(0,firstUndated).map(row).join('')+'<div class="noDeadlineGroup"><h4>Sem prazo</h4>'+entries.slice(firstUndated).map(row).join('')+'</div>';
    return '<section class="taskLane" aria-label="'+laneNames[status]+'" data-status="'+status+'">'+
      '<header class="taskLaneHead"><h3 tabindex="-1">'+laneNames[status]+'</h3><span>'+entries.length+'</span></header>'+
      '<div class="taskRecords">'+(rows||'<p class="taskLaneEmpty">'+(status==='open'?'Nenhuma tarefa aberta.':'Nenhuma tarefa concluída.')+'</p>')+'</div></section>';
  }
  const result=waitingForDay?'<p class="taskFilterEmpty">Confirme a data da conta para consultar este prazo. Você também pode escolher Todos ou Sem prazo.</p>':(selected.length||keepLane)?'<div class="taskLanes" data-layout="'+prefs.mode+'">'+lane('open')+lane('done')+'</div>':
    '<p class="taskFilterEmpty">Nenhuma tarefa corresponde a estes filtros.</p>';
  return (outside?'<section class="taskOutsideFilter" aria-labelledby="taskOutsideTitle"><h3 id="taskOutsideTitle">Tarefa fora dos filtros</h3><p>'+
    (waitingForDay?'O prazo deste item ainda não foi avaliado.':'Este item está fora dos filtros atuais.') +
    '</p>'+row(outside)+'<button type="button" class="ghost" data-a="dismissTaskReveal">Voltar aos resultados</button></section>':'')+result;
}
