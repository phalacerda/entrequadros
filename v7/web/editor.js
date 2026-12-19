import {auth} from './auth.js';
import {buildBoardReview} from './revisao-projecao.js';
import {focusHref,focusPage,focusContents,choiceProblem,choiceRetry,searchHref,searchPage as lookupPage,searchBoardChoices,searchResults,projectTasks,selectTaskOption,taskDefaults,taskOrganizer,taskResults,taskCountText} from './caderno-vistas.js';
import {createTodayStore} from './escolhas-hoje.js';
import './icones.js';
import './arte.js';
import {createPilotDatabase,draftKey} from './editor-bridge.js';
import {createPaintStore,openPaintDialog,paintButton,paintKey} from './pintura-ia.js';
import {privatePath,safeDestination,editorPath,calendarMonthLength} from './destino.js';
let inWorkspace=false;
try{
  inWorkspace=parent!==window && parent.location.origin===location.origin && privatePath(parent.location.pathname)
    && frameElement?.id==='workspace' && Boolean(frameElement.dataset.owner);
}catch{}
if(!inWorkspace){
 if(parent===window)location.replace('/quadros');
 else{
   const link=document.createElement('a');
   link.href='/quadros';link.target='_top';link.textContent='Abrir o caderno';
   document.body.replaceChildren(link);document.body.hidden=false;
 }
}else{
function art(kind){
 const paths={
 bed:'M21 65V40q0-3 3-3l47-7q3 0 3 3v13M24 42l46-7v11M21 61l53-10 58 16-55 16z M21 61v7l56 17 55-16v-5M23 69v8l4 1v-8m47 15v6l4 1v-7m49-15v6l4-1v-7 M24 54q1-4 7-5l39-6q4-1 8 1l50 13q5 1 5 5v5l-56 15-56-16v-7q0-3 3-5z M23 59l54 16 55-15M77 75v7M54 60l38-8 33 9-48 13zM57 61l19 6m-11-7 18 6m-11-7 18 5 M29 51q3-2 8-2l18-4q3 0 6 2l5 4q-2 2-5 2l-21 5q-2 0-4-1z M102 44l24-4 19 5-24 6zM102 44v4l19 6 24-6v-3m-42 4v10m18-5v9m22-14v11 M123 21v21m-6 1q6-4 13-1-4 4-13 1zM114 23l5-14q5-2 10 0l6 13q-10 4-21 1zM119 10q5 2 10-1m-12 13 4-11m10 11-3-10',
 house:'M22 47l38-29 45 12 23 25-44-11-23-20-34 26z M61 24l22 23v32l-51-9V47m51 32 36-11V53m-36-6 41 10m-60-36 39 11 19 19M93 27v-9l7 2v9m-7-11 4-2 7 2-4 2m4-2v12 M39 49l13 2v13l-13-2zm6 1v13m-6-7 13 2M62 51l13 2v24l-13-2zm3 3 7 1v8l-7-1zM94 49l14 3v11l-14 4zm7 2v14 M30 71l53 10 37-12M72 81l-6 3 17 4 7-4m-24 0-7 3 18 5 7-4 M136 65q0-13 1-20 1-6 5-13m-5 19q-7-4-9-12 7 1 9 12zm2-8q0-10 8-16 0 10-8 16zm-2 17q3-9 13-13-3 9-13 13z M127 66q10-5 20 0-9 5-20 0l3 13q7 4 14 0l3-13m-16 3 2 9m1-9 1 10',
 cups:'M18 70l64-21 79 20-67 24zM18 70v3l76 23 67-24v-3m-67 24v3 M43 64q-11 8 23 13 31 2 31-6 0-3-12-7 M45 47q1 13 7 18 8 7 23 4 8-2 12-17m-1 3q7-4 10 0 3 6-11 10m3-8q6-3 5 1-1 2-6 4 M45 47c3-8 44-3 42 5-3 8-42 3-42-5z M47 49q14-7 36 2M49 54q1 7 6 11m-3-10q1 6 5 10 M106 55q-14 8 13 9 31-1 19-9 M107 43q1 12 7 15 9 4 16-3 4-5 5-14m-1 3q8-5 10-1 2 4-11 10m3-7q6-3 5-1-1 3-6 5 M107 43c0-6 26-9 28-2 1 6-28 8-28 2z M109 43q10-4 22-2m-22 5q1 7 5 10 M99 74l22-6q4-2 6 0 1 2-4 3l-23 5q-3 0-1-2z M62 36q-5-6 0-12 4-6 0-11m9 23q-3-4 1-9m48 6q-5-5 0-10 3-4 0-8',
 leaf:'M17 68l37-23q17-4 38 5 15-13 35-15l31 24-46 26q-10-4-15-3-5 1-7 4z M21 65l33-22q18-3 38 5 17-13 34-15l29 23-45 25q-8-4-14-2-5 0-7 3z M25 62l28-21q20-3 38 5l7 31q-13-9-23-5zM91 46q16-13 33-15l27 23-41 24q-5-2-12-1 M17 68v4l72 19q6-6 10-6 6-1 13 3l46-26v-3m-69 27v5M30 68l48 13m42-1 28-16 M95 55q14-10 22-30 5-10 15-18m-18 24q-10-5-9-15 9 2 9 15zm5-10q-6-8-2-16 6 5 2 16zm2-2q7 1 15-6-9-3-15 6zm-11 19q9 1 17-7-8-1-17 7z M48 51q14 1 29 6m-32-3q14 1 30 6m38-14 10-6m-7 9 12-7m-9 10 11-6',
 lamp:'M29 77c0-9 48-9 48 0s-48 9-48 0z M29 77v3q4 7 24 7t24-7v-3M45 75q2-7 8-7t8 7q-8 3-16 0zM50 68l-9-32m15 32-9-33m0-7 31-13m-29 19 32-13 M39 32a5 5 0 1 0 10 0 5 5 0 1 0-10 0M78 17a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M85 19l5 4m-8-1 4 4M88 23q12-3 17 7l6 9-26 10q-2-8-1-15 0-7 4-11z M85 49q13-12 26-10-8 8-26 10zM94 46q5 6 9-3m-16-7q0-6 4-10m-2 10q1-6 4-9 M77 74l42-18 37 11-40 20zM77 74v5l39 13 40-20v-5m-40 20v5M85 71l35 11m-26-6 21 7 M110 68l25-9 4 1-25 10-6 1zm25-9 2-1 4 1-2 1',
 new:'M25 65l41-20 32 10-42 21zM25 65v9l31 12 42-22v-9m-42 21v10 M71 60V33l41-15 26 10v29l-40 17zM71 33l27 11 40-16M98 44v30 M80 32l31-11m-23 14 8-3m-21 8 14 6m-14-1 14 6 M104 68c0-11 42-11 42 0s-42 11-42 0v8c0 11 42 11 42 0v-8'};
 return '<svg class="engraving" aria-hidden="true" viewBox="0 0 180 100" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[kind]+'"/></svg>'
}
const normal = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const defaultNames=['Quarto','Casa','Amigos','Vida pessoal','Trabalho'];
// INÍCIO RoutineTime — ciclos civis de rotinas
const RoutineTime = (() => {
  const monthNames = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const monthOffsets = [0,31,59,90,120,151,181,212,243,273,304,334];
  const leap = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const yearStart = y => 365*(y-1) + Math.floor((y-1)/4) - Math.floor((y-1)/100) + Math.floor((y-1)/400);
  const lastOrdinal = yearStart(10000)-1;
  const pad = (n,width=2) => String(n).padStart(width,'0');
  const key = (y,m,d) => pad(y,4)+'-'+pad(m)+'-'+pad(d);
  function isDay(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const [y,m,d] = day.split('-').map(Number);
    const limit = m===2 ? 28+Number(leap(y)) : [4,6,9,11].includes(m) ? 30 : 31;
    return y>=1 && m>=1 && m<=12 && d>=1 && d<=limit;
  }
  function ordinal(day) {
    if (!isDay(day)) throw new RangeError('Data civil inválida.');
    const [y,m,d] = day.split('-').map(Number);
    return yearStart(y)+monthOffsets[m-1]+(m>2 && leap(y) ? 1 : 0)+d-1;
  }
  function fromOrdinal(n) {
    if (!Number.isSafeInteger(n) || n<0 || n>lastOrdinal) return null;
    let lo=1, hi=10000;
    while (hi-lo>1) {
      const mid=Math.floor((lo+hi)/2);
      if (yearStart(mid)<=n) lo=mid; else hi=mid;
    }
    const inYear=n-yearStart(lo);
    let month=12;
    while (monthOffsets[month-1]+(month>2 && leap(lo) ? 1 : 0)>inYear) month--;
    return key(lo,month,inYear-monthOffsets[month-1]-(month>2 && leap(lo) ? 1 : 0)+1);
  }
  // 1 de janeiro do ano 1 é segunda-feira no calendário gregoriano proléptico.
  function index(frequency,day) {
    const n=ordinal(day);
    if (frequency==='daily') return n;
    if (frequency==='weekly') return Math.floor(n/7);
    if (frequency==='monthly') return (Number(day.slice(0,4))-1)*12+Number(day.slice(5,7))-1;
    throw new RangeError('Frequência de rotina inválida.');
  }
  function startAt(frequency,n) {
    if (!Number.isSafeInteger(n) || n<0) return null;
    if (frequency==='monthly') return n<9999*12 ? key(1+Math.floor(n/12),n%12+1,1) : null;
    return fromOrdinal(frequency==='weekly' ? n*7 : n);
  }
  const cycleStart = (frequency,day) => startAt(frequency,index(frequency,day));
  function shiftCycle(frequency,day,count) {
    if (!Number.isSafeInteger(count)) throw new RangeError('Deslocamento de ciclo inválido.');
    return startAt(frequency,index(frequency,day)+count);
  }
  const nextCycle = (frequency,day) => shiftCycle(frequency,day,1);
  function endAt(frequency,n) {
    const next=startAt(frequency,n+1);
    return next ? fromOrdinal(ordinal(next)-1) : '9999-12-31';
  }
  function label(frequency,day) {
    const n=index(frequency,day), first=startAt(frequency,n), last=endAt(frequency,n);
    const [y,m,d]=first.split('-').map(Number), [ey,em,ed]=last.split('-').map(Number);
    const monthYear=monthNames[m-1]+' de '+y, full=d+' de '+monthYear;
    if (frequency==='monthly') return monthYear;
    if (frequency==='daily') return full;
    const left= y!==ey ? full : m!==em ? d+' de '+monthNames[m-1] : String(d);
    return left+' a '+ed+' de '+monthNames[em-1]+' de '+ey;
  }

  let clock = null, observed = null, alarm;
  function today() {
    const value=clock ? clock() : new Date();
    const day=typeof value==='string' ? value : key(value.getFullYear(),value.getMonth()+1,value.getDate());
    if (!isDay(day)) throw new RangeError('O relógio precisa fornecer uma data civil válida.');
    return day;
  }
  function observe() {
    const day=today(), previous=observed;
    observed=day;
    if (typeof window==='undefined') return;
    window.clearTimeout(alarm);
    if (!clock) {
      const now=new Date(), midnight=new Date(now);
      midnight.setHours(24,0,0,0);
      alarm=window.setTimeout(observe, Math.max(20,midnight.getTime()-now.getTime()+10));
    }
    if (previous!==null && day!==previous) window.dispatchEvent(new CustomEvent('routine-day-change',{detail:{day,previous}}));
  }
  function setClock(fn) {
    if (typeof fn!=='function') throw new TypeError('Forneça uma função para o relógio.');
    const previousClock=clock;
    clock=fn;
    try { observe() } catch (error) { clock=previousClock; throw error }
  }
  function resetClock() { clock=null; observe() }
  if (typeof window!=='undefined') {
    observe();
    window.addEventListener('focus',observe);
    window.addEventListener('pageshow',observe);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) observe()});
  }

  // Limites binários preservam a ordem de gravação entre eventos da mesma data.
  function changeBound(changes,day,includeDay) {
    let lo=0,hi=changes.length;
    while (lo<hi) {
      const mid=Math.floor((lo+hi)/2), date=changes[mid].day;
      if (date<day || (includeDay && date===day)) lo=mid+1; else hi=mid;
    }
    return lo;
  }
  function stateOn(routine,day) {
    ordinal(day);
    if (day<routine.createdDay) return null;
    const changes=routine.changes||[];
    return changes[changeBound(changes,day,true)-1]?.state || 'active';
  }
  function activeOn(routine,day) {
    ordinal(day);
    if (day<routine.createdDay) return false;
    const changes=routine.changes||[], first=changeBound(changes,day,false);
    if ((changes[first-1]?.state || 'active')==='active') return true;
    for (let n=first;n<changes.length && changes[n].day===day;n++) if (changes[n].state==='active') return true;
    return false;
  }
  // Projetar intervalos ativos em ciclos e unir sobreposições evita contar
  // duas vezes uma semana pausada e retomada e percorrer anos de lacunas.
  function rangesFor(routine,asOf) {
    const spans=[], {frequency,createdDay}=routine;
    if (asOf<createdDay) return spans;
    let since=createdDay;
    function add(a,b) {
      const start=index(frequency,a),end=index(frequency,b),last=spans[spans.length-1];
      if (last && start<=last[1]+1) last[1]=Math.max(last[1],end);
      else spans.push([start,end]);
    }
    for (const change of routine.changes||[]) {
      if (change.day>asOf) break;
      if (change.state==='active') {
        if (!since) since=change.day;
      } else if (since) {
        add(since,change.day);
        since=null;
      }
    }
    if (since) add(since,asOf);
    return spans;
  }
  function contains(spans,n) {
    let lo=0,hi=spans.length;
    while (lo<hi) {
      const mid=Math.floor((lo+hi)/2);
      if (spans[mid][1]<n) lo=mid+1; else hi=mid;
    }
    return lo<spans.length && spans[lo][0]<=n;
  }
  function applicable(routine,start,asOf=today()) {
    ordinal(asOf);
    return contains(rangesFor(routine,asOf),index(routine.frequency,start));
  }
  function history(routine,doneCycleStarts=[],{asOf=today(),limit=7,offset=0}={}) {
    if (!Number.isSafeInteger(limit) || limit<1 || !Number.isSafeInteger(offset) || offset<0) throw new RangeError('Página do histórico inválida.');
    const frequency=routine.frequency, first=index(frequency,routine.createdDay), last=index(frequency,asOf);
    const totalCycles=asOf<routine.createdDay ? 0 : last-first+1;
    const count=Math.min(limit,Math.max(0,totalCycles-offset)), spans=rangesFor(routine,asOf);
    const doneSet=doneCycleStarts instanceof Set ? doneCycleStarts : new Set(doneCycleStarts), cycles=[];
    for (let k=0;k<count;k++) {
      const n=last-offset-k, start=startAt(frequency,n), active=contains(spans,n), done=active && doneSet.has(start), current=n===last;
      cycles.push({start,end:endAt(frequency,n),current,applicable:active,done,status:done ? 'done' : !active ? 'suspended' : current ? 'open' : 'missed'});
    }
    return {cycles,totalCycles,hasMore:offset+count<totalCycles};
  }
  function summary(routine,doneCycleStarts=[],asOf=today()) {
    const n=index(routine.frequency,asOf), spans=rangesFor(routine,asOf);
    const applicable=spans.reduce((sum,[a,b])=>sum+b-a+1,0);
    let done=0;
    for (const start of new Set(doneCycleStarts)) {
      if (isDay(start) && start===cycleStart(routine.frequency,start) && contains(spans,index(routine.frequency,start))) done++;
    }
    return {done,applicable,includesCurrent:contains(spans,n)};
  }
  const currentWindow=(routine,doneCycleStarts=[],asOf=today()) => history(routine,doneCycleStarts,{asOf,limit:1}).cycles[0] || null;
  return Object.freeze({today,setClock,resetClock,isDay,weekday:day=>(ordinal(day)+1)%7,cycleStart,shiftCycle,nextCycle,label,stateOn,activeOn,applicable,history,summary,currentWindow});
})();
// FIM RoutineTime
const store = (() => {
  const tableNames = ['boards', 'items', 'routines', 'routineChecks'];
  const fail = (code, message, current) => Object.assign(new Error(message), {code, current});
  function invalid(message) { throw fail('invalid', message); }
  function check(row, rev) {
    if ((row?.rev ?? 0) !== rev) throw fail('conflict', 'O registro mudou em outra sessão.', row);
  }
  const read=value=>Promise.resolve(value);
  const run=(tables,mode,fn,intent)=>pilotDB.run(tables,mode,fn,intent);
  function object(value, label) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Registro inválido: ' + label + '.');
    return value;
  }
  function id(value) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value) || ['__proto__','prototype','constructor'].includes(value)) invalid('Identificador de registro inválido.');
    return value;
  }
  function text(value, label) {
    if (typeof value !== 'string') invalid('Texto inválido: ' + label + '.');
    return value;
  }
  function required(value, label) {
    const trimmed = text(value, label).trim();
    if (!trimmed) invalid('Preencha o campo ' + label + '.');
    return trimmed;
  }
  function flag(value) {
    if (typeof value !== 'boolean') invalid('Valor de seleção inválido.');
    return value;
  }
  function integer(value, min) {
    if (!Number.isSafeInteger(value) || value < min) invalid('Valor numérico inválido.');
    return value;
  }
  function list(value, label) {
    if (!Array.isArray(value)) invalid('Lista inválida: ' + label + '.');
    return value;
  }
  function unique(values, label) {
    if (new Set(values).size !== values.length) invalid('Registro repetido: ' + label + '.');
  }
  function date(value) {
    if (!value && (value === '' || value == null)) return '';
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid('Data inválida.');
    const stamp = new Date(value + 'T00:00:00.000Z');
    if (!Number.isFinite(stamp.getTime()) || stamp.toISOString().slice(0, 10) !== value) invalid('Data inválida.');
    return value;
  }
  function instant(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(Date.parse(value))) invalid('Data de gravação inválida.');
    return new Date(value).toISOString();
  }
  function boardRow(row, defaultOrder = 0) {
    object(row, 'quadro');
    return {id:id(row.id), name:required(row.name, 'nome'), description:text(row.description ?? '', 'descrição'), order:integer(row.order ?? defaultOrder, 0), rev:integer(row.rev ?? 1, 1)};
  }
  function itemRow(row, stamp = '1970-01-01T00:00:00.000Z') {
    object(row, 'item');
    if (!['task','goal','note'].includes(row.type)) invalid('Tipo de item inválido.');
    const subtasks = list(row.subtasks ?? [], 'subtarefas').map(task => {
      object(task, 'subtarefa');
      if (task.subtasks != null) invalid('As subtarefas têm apenas um nível.');
      return {id:id(task.id), title:required(task.title, 'subtarefa'), done:flag(task.done ?? false)};
    });
    unique(subtasks.map(task => task.id), 'subtarefa');
    if (row.type !== 'task' && subtasks.length) invalid('Somente tarefas admitem subtarefas.');
    if (row.type === 'note' && row.date) invalid('Somente tarefas e metas admitem data.');
    const links = list(row.links ?? [], 'vínculos').map(id);
    unique(links, 'vínculo');
    const result = {
      id:id(row.id), boardId:id(row.boardId), type:row.type, title:text(row.title ?? '', 'título').trim(),
      rev:integer(row.rev ?? 1, 1), createdAt:instant(row.createdAt ?? stamp), updatedAt:instant(row.updatedAt ?? row.createdAt ?? stamp),
      pinned:flag(row.pinned ?? false), date:date(row.date), subtasks, links
    };
    if (row.type === 'task') result.done = flag(row.done ?? false);
    if (row.type === 'note') result.body = text(row.body ?? '', 'texto');
    if (!result.title && !result.body?.trim()) invalid('Escreva um título ou texto para salvar.');
    if (row.type === 'goal') {
      result.current = integer(row.current, 0);
      result.target = integer(row.target, 1);
      result.unit = required(row.unit, 'unidade');
      if (result.current > result.target) invalid('O progresso precisa estar entre zero e o alvo.');
    }
    return result;
  }
  async function snapshot(tx) {
    const [boards, items, routines, routineChecks] = await Promise.all(tableNames.map(key => read(tx.objectStore(key).getAll())));
    return {boards:boards.map(board => boardRow(board)).sort((a,b) => a.order - b.order || a.id.localeCompare(b.id)), items:items.map(item => itemRow(item)), routines, routineChecks};
  }
  const seenVersions=new WeakMap();
  async function load(){const rows=await run(tableNames,'readonly',snapshot);seenVersions.set(rows,pilotDB.version);return rows}
  async function saveBoard(obj, rev = 0, intent) {
    return run(['boards'], 'readwrite', async tx => {
      const table = tx.objectStore('boards');
      const boards = await read(table.getAll());
      const old = boards.find(board => board.id === obj.id);
      check(old, rev);
      if(intent?.recovery && !sameBoardBase(old,intent.base))
        throw fail('conflict','O quadro mudou desde a edição. O texto da conta foi preservado.');
      const order = old?.order ?? boards.reduce((max, board) => Math.max(max, board.order), defaultNames.length - 1) + 1;
      const row = boardRow({...old, ...obj, id:obj.id ?? crypto.randomUUID(), rev:rev + 1, order});
      const duplicate = boards.find(board => board.id !== row.id && normal(board.name) === normal(row.name));
      if (duplicate) throw fail('duplicate', 'Já existe um quadro com esse nome.', duplicate);
      await read(table.put(row));
      return row;
    },intent);
  }
  async function saveItem(obj, rev = 0, intent, expectedVersion) {
    return run(tableNames, 'readwrite', async tx => {
      const table = tx.objectStore('items');
      if(expectedVersion !== undefined && pilotDB.version !== expectedVersion) throw fail('conflict','O caderno mudou desde a revisão.');
      const itemId = id(obj.id ?? crypto.randomUUID());
      const old = await read(table.get(itemId));
      check(old, rev);
      if(intent?.kind==='saveNote'&&old&&(old.type!=='note'||old.boardId!==intent.boardId))throw fail('conflict','A nota foi movida. A versão da conta foi preservada.');
      const stamp = new Date().toISOString();
      const row = itemRow({...old, ...obj, id:itemId, createdAt:old?.createdAt ?? stamp, updatedAt:stamp, rev:rev + 1});
      if (old && (old.type !== row.type || old.boardId !== row.boardId)) invalid('O vínculo deste item mudou.');
      if (!await read(tx.objectStore('boards').get(row.boardId))) invalid('Selecione um quadro válido.');
      const links = old?.links ?? [];
      if (row.links.length !== links.length || row.links.some(key => !links.includes(key))) invalid('Altere os vínculos pelo comando de relacionar itens.');
      if(old&&Object.keys(row).every(k=>k==='updatedAt'||k==='rev'||JSON.stringify(row[k])===JSON.stringify(old[k])))return old;
      await read(table.put(row));
      return row;
    },intent);
  }
  function changed(row, links) {
    return itemRow({...row, links, rev:row.rev + 1, updatedAt:new Date().toISOString()});
  }
  async function setLink(firstId, otherId, linked, expectedRev, peerRev, boardId) {
    if (id(firstId) === id(otherId)) invalid('Escolha dois itens diferentes.');
    flag(linked);
    return run(['items'], 'readwrite', async tx => {
      const table = tx.objectStore('items');
      const [first, second] = await Promise.all([firstId, otherId].map(key => read(table.get(key))));
      check(first, expectedRev);
      if(peerRev!==undefined)check(second, peerRev);
      if (!first || !second || (boardId!==undefined && first.boardId!==boardId) || first.boardId !== second.boardId) invalid('Escolha dois itens do mesmo quadro.');
      const rows = [first, second];
      await Promise.all(rows.map(async (row, index) => {
        const key = rows[1 - index].id;
        const links = row.links ?? [];
        if (links.includes(key) === linked) return;
        const updated = changed(row, linked ? [...links, key] : links.filter(value => value !== key));
        rows[index] = updated;
        await read(table.put(updated));
      }));
      return rows.map(row => itemRow(row));
    });
  }
  const moveConfirmations = new WeakMap();
  function moveConflict() {
    return fail('conflict', 'A tarefa, os quadros ou os vínculos mudaram. Confira novamente antes de mover.');
  }
  function describeMove(rows, boards, taskId, destinationId) {
    const task = rows.find(row => row.id === taskId);
    if (!task) throw moveConflict();
    if (task.type !== 'task' || task.boardId === destinationId) invalid('Escolha uma tarefa e outro quadro.');
    const source = boards.find(board => board.id === task.boardId);
    const destination = boards.find(board => board.id === destinationId);
    if (!source || !destination) throw moveConflict();
    const outbound = new Set(task.links);
    const peers = rows.filter(row => row.links.includes(taskId));
    if (peers.length !== outbound.size || peers.some(row => row.id === taskId || row.boardId !== source.id || !outbound.has(row.id))) {
      invalid('Os vínculos desta tarefa estão inconsistentes. Releia o caderno.');
    }
    peers.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const boardInfo = ({id,name,rev}) => ({id,name,rev});
    return {task, peers, preview:{
      task:{id:task.id,title:task.title,rev:task.rev}, source:boardInfo(source), destination:boardInfo(destination),
      links:peers.map(({id,type,title,rev}) => ({id,type,title,rev}))
    }};
  }
  async function readMove(tx, taskId, destinationId) {
    const [rows,boards] = await Promise.all(['items','boards'].map(name => read(tx.objectStore(name).getAll())));
    return describeMove(rows, boards, taskId, destinationId);
  }
  async function previewMoveTask(taskId, destinationId) {
    id(taskId); id(destinationId);
    let version;
    const preview = await run(['boards','items'], 'readonly', async tx => {
      version = pilotDB.version;
      return (await readMove(tx, taskId, destinationId)).preview;
    });
    moveConfirmations.set(preview, {version,description:JSON.stringify(preview)});
    return preview;
  }
  async function moveTask(preview) {
    const confirmed = moveConfirmations.get(preview);
    if (!confirmed || confirmed.description !== JSON.stringify(preview)) throw moveConflict();
    const taskId = id(preview.task?.id), destinationId = id(preview.destination?.id);
    return run(['boards','items'], 'readwrite', async tx => {
      if (confirmed.version !== pilotDB.version) throw moveConflict();
      const {task,peers,preview:current} = await readMove(tx, taskId, destinationId);
      if (JSON.stringify(current) !== confirmed.description) throw moveConflict();
      const stamp = new Date().toISOString(), table = tx.objectStore('items');
      const moved = {...task,boardId:destinationId,links:[],updatedAt:stamp,rev:integer(task.rev + 1,1)};
      const updatedPeers = peers.map(row => ({
        ...row,links:row.links.filter(key => key !== taskId),updatedAt:stamp,rev:integer(row.rev + 1,1)
      }));
      await Promise.all([moved,...updatedPeers].map(row => read(table.put(row))));
      return {task:moved,peers:updatedPeers};
    }, {kind:'moveTask',id:taskId});
  }
  async function removeItem(itemId, rev) {
    return run(['items'], 'readwrite', async tx => {
      const table = tx.objectStore('items');
      const rows = await read(table.getAll());
      const old = rows.find(row => row.id === itemId);
      check(old, rev);
      if (!old) invalid('O item já foi removido.');
      const linked = rows.filter(row => row.links?.includes(itemId));
      await Promise.all([read(table.delete(itemId)), ...linked.map(row => read(table.put(changed(row, row.links.filter(key => key !== itemId)))))]);
      return itemRow(old);
    });
  }
  function sameRevisions(current, expected) {
    if (!Array.isArray(expected) || current.length !== expected.length) return false;
    const revisions = new Map(expected.map(row => [row.id, row.rev]));
    return revisions.size === current.length && current.every(row => revisions.get(row.id) === row.rev);
  }
  function civil(value) {
    if (!RoutineTime.isDay(value)) invalid('A rotina precisa de uma data civil válida.');
    return value;
  }
  function transition(from, to) {
    return from !== to && (to === 'active' || to === 'archived' || (to === 'paused' && from === 'active'));
  }
  function routineRow(row) {
    object(row, 'rotina');
    const createdDay = civil(row.createdDay);
    if (!['daily','weekly','monthly'].includes(row.frequency)) invalid('Frequência de rotina inválida.');
    const changes = list(row.changes, 'mudanças de estado').map(change => {
      object(change, 'mudança de estado');
      if (!['active','paused','archived'].includes(change.state)) invalid('Estado de rotina inválido.');
      return {day:civil(change.day), state:change.state};
    });
    if (changes[0]?.day !== createdDay || changes[0]?.state !== 'active') invalid('O histórico deve começar com a criação da rotina ativa.');
    for (let n = 1; n < changes.length; n++) {
      if (changes[n].day < changes[n-1].day || !transition(changes[n-1].state, changes[n].state)) invalid('O histórico da rotina contém uma transição inválida.');
    }
    return {id:id(row.id), boardId:id(row.boardId), title:required(row.title,'título'), frequency:row.frequency, createdDay, changes, rev:integer(row.rev ?? 1,1)};
  }
  function checkRow(row, routine) {
    object(row, 'realização');
    if (!routine || row.routineId !== routine.id) invalid('A realização precisa de uma rotina válida.');
    const day = civil(row.day), cycle = civil(row.cycle);
    if (cycle !== RoutineTime.cycleStart(routine.frequency, day)) invalid('O início do ciclo não corresponde ao dia da realização.');
    if (!RoutineTime.activeOn(routine, day)) invalid('A realização está fora do período de atividade da rotina.');
    return {id:id(row.id), routineId:routine.id, cycle, day, rev:integer(row.rev ?? 1,1)};
  }
  async function saveRoutine(obj, expectedRev = 0, day = RoutineTime.today(), bookVersion) {
    return run(['boards','routines'], 'readwrite', async tx => {
      const table = tx.objectStore('routines');
      const key = id(obj.id ?? crypto.randomUUID());
      if(bookVersion!==undefined && bookVersion!==pilotDB.version) throw fail('conflict','O caderno mudou. Confira os dados antes de salvar.');
      const old = await read(table.get(key));
      check(old, expectedRev);
      if (old && ((obj.boardId != null && old.boardId !== obj.boardId) || (obj.frequency != null && old.frequency !== obj.frequency))) invalid('Quadro e frequência são definidos na criação da rotina.');
      const row = old
        ? routineRow({...old, title:obj.title ?? old.title, rev:expectedRev + 1})
        : routineRow({id:key, boardId:obj.boardId, title:obj.title, frequency:obj.frequency, createdDay:day, changes:[{day,state:'active'}], rev:1});
      if (!await read(tx.objectStore('boards').get(row.boardId))) invalid('Selecione um quadro válido.');
      await read(table.put(row));
      return row;
    });
  }
  async function setRoutineState(key, state, expectedRev, day = RoutineTime.today()) {
    civil(day);
    return run(['routines','routineChecks'], 'readwrite', async tx => {
      const table = tx.objectStore('routines');
      const old = await read(table.get(id(key)));
      check(old, expectedRev);
      if (!old) invalid('A rotina foi removida.');
      const last = old.changes[old.changes.length - 1];
      if (day < last.day) invalid('O dia da mudança antecede o último estado registrado.');
      if (state === last.state) return old;
      const checks = await read(tx.objectStore('routineChecks').index('routine').getAll(key));
      if (checks.some(record => record.day > day)) invalid('Há uma realização posterior à data desta mudança.');
      const row = routineRow({...old, changes:[...old.changes,{day,state}], rev:expectedRev+1});
      await read(table.put(row));
      return row;
    });
  }
  async function setRoutineCheck(key, cycle, day, done, options) {
    id(key); civil(cycle); civil(day); flag(done);
    const outcome = await run(['routines','routineChecks'], 'readwrite', async tx => {
      const table = tx.objectStore('routineChecks');
      const [routine, existing] = await Promise.all([
        read(tx.objectStore('routines').get(key)),
        read(table.index('routineCycle').get([key,cycle]))
      ]);
      if (!routine) invalid('A rotina foi removida.');
      if(options?.version!==undefined && (pilotDB.version!==options.version || routine.rev!==options.routineRev ||
          routine.boardId!==options.board || (existing?.id||null)!==options.checkId)) throw fail('conflict','O ciclo mudou. Confira o registro atual.');
      const last = routine.changes[routine.changes.length - 1];
      if (last.state !== 'active' || day < last.day) invalid('A rotina precisa estar ativa neste dia.');
      if (cycle !== RoutineTime.cycleStart(routine.frequency, day)) invalid('O ciclo mudou. Reabra a rotina e tente novamente.');
      if (!done) {
        if (existing) await read(table.delete(existing.id));
        return {record:null, changed:!!existing};
      }
      if (existing) return {record:existing, changed:false};
      const row = checkRow({id:crypto.randomUUID(), routineId:key, cycle, day, rev:1},routine);
      await read(table.add(row));
      return {record:row, changed:true};
    },{kind:'routine',id:key,cycle,value:done});
    return options?.reportMutation ? outcome : outcome.record;
  }
  async function removeBoard(boardId, expectedRev, expectedItems, expectedRoutines = [], expectedChecks = []) {
    return run(tableNames, 'readwrite', async tx => {
      const before = await snapshot(tx);
      const board = before.boards.find(row => row.id === boardId);
      check(board, expectedRev);
      if (!board) invalid('O quadro já foi removido.');
      const contents = before.items.filter(item => item.boardId === boardId);
      const routines = before.routines.filter(row => row.boardId === boardId);
      const routineIds = new Set(routines.map(row => row.id));
      const checks = before.routineChecks.filter(row => routineIds.has(row.routineId));
      if (!sameRevisions(contents, expectedItems) || !sameRevisions(routines, expectedRoutines) || !sameRevisions(checks, expectedChecks)) throw fail('conflict', 'O conteúdo do quadro mudou. Confira antes de excluir.');
      const dependents = [['items',contents],['routines',routines],['routineChecks',checks]];
      await Promise.all([read(tx.objectStore('boards').delete(boardId)), ...dependents.flatMap(([name,rows]) => rows.map(row => read(tx.objectStore(name).delete(row.id))))]);
      return board;
    });
  }
  async function exportData() { return {format:'entrequadros', version:4, ...await load()}; }
  function validateBackup(payload) {
    object(payload, 'backup');
    if (payload.format !== 'entrequadros' || ![1,2,4].includes(payload.version)) invalid('Formato ou versão de backup incompatível.');
    const boards = list(payload.boards, 'quadros').map((row, index) => boardRow(row, index));
    const items = list(payload.items, 'itens').map(row => itemRow(row));
    const withRoutines = payload.version === 4;
    if (!withRoutines && ('routines' in payload || 'routineChecks' in payload)) invalid('O arquivo usa campos de rotinas incompatíveis com sua versão.');
    const routines = withRoutines ? list(payload.routines,'rotinas').map(routineRow) : [];
    const byRoutine = new Map(routines.map(row => [row.id,row]));
    const routineChecks = withRoutines ? list(payload.routineChecks,'realizações').map(row => checkRow(row, byRoutine.get(row?.routineId))) : [];
    unique([...boards, ...items, ...routines, ...routineChecks].map(row => row.id), 'identificador');
    unique(routineChecks.map(row => row.routineId + ':' + row.cycle), 'ciclo da rotina');
    unique(boards.map(board => normal(board.name)), 'nome de quadro');
    const boardIds = new Set(boards.map(board => board.id));
    const byId = new Map(items.map(item => [item.id,item]));
    for (const item of items) {
      if (!boardIds.has(item.boardId)) invalid('O backup contém um item sem quadro.');
      for (const key of item.links) {
        const peer = byId.get(key);
        if (!peer || key === item.id || peer.boardId !== item.boardId || !peer.links.includes(item.id)) invalid('O backup contém um vínculo inválido.');
      }
    }
    if (routines.some(routine => !boardIds.has(routine.boardId))) invalid('A rotina precisa pertencer a um quadro existente.');
    return {boards,items,routines,routineChecks};
  }
  async function importData(payload, expectedSnapshot) {
    const proposed = validateBackup(payload);
    return run(tableNames, 'readwrite', async tx => {
      const current = await snapshot(tx);
      if (seenVersions.get(expectedSnapshot)!==pilotDB.version || tableNames.some(key => !sameRevisions(current[key], expectedSnapshot?.[key]))) throw fail('conflict', 'Os dados mudaram depois da confirmação. Confira o backup novamente.');
      for (const key of tableNames) {
        const table = tx.objectStore(key);
        const existing = new Map(current[key].map(row => [row.id, row.rev]));
        await read(table.clear());
        await Promise.all(proposed[key].map(row => {
          const oldRev = existing.get(row.id);
          if (oldRev !== undefined) row.rev = integer(Math.max(oldRev, row.rev) + 1, 1);
          return read(table.add(row));
        }));
      }
      return snapshot(tx);
    },{kind:'restore'});
  }
  return {load, loadedVersion:rows=>seenVersions.get(rows), saveBoard, saveItem, removeItem, setLink, previewMoveTask, moveTask, removeBoard, saveRoutine, setRoutineState, setRoutineCheck, exportData, validateBackup, importData};
})();

// Um envio recusado pode ser consultado nesta aba enquanto a mesma conta estiver aberta.
const entryReceipts=new Map();
const homeArt={marker:null,version:null,painting:null,state:'loading',read:null};
function resetHomeArt(){
  Object.assign(homeArt,{marker:null,version:null,painting:null,state:'loading',read:null});
}
const pilotDB=createPilotDatabase({auth,validate:store.validateBackup,defaultNames,expectedOwner:frameElement.dataset.owner,
  onSaved:(version,artVersion)=>{
    if(pilotLocked)return;
    // O recibo pode chegar antes do próximo relógio compacto ou durante o retorno à home.
    if(Number.isSafeInteger(artVersion) && artVersion>(homeArt.marker??-1)){
      homeArt.marker=artVersion;homeArt.state='loading';homeArt.painting=null;
      if(typeof repaintHomeArt==='function'){repaintHomeArt();void readHomeArt();}
    }
    parent.postMessage({type:'eq-notebook-updated',owner:pilotOwner,version},location.origin);
  },
  onOwner:id=>{if(pilotOwner!==id){taskPreferences.clear();entryReceipts.clear();routineProposals.clear();resetHomeArt();if(typeof paintStore!=='undefined')paintStore.reset();}pilotOwner=id},onStatus:pilotStatus,onDenied:pilotDenied,onPainted:pilotPainted});
const $=s=>document.querySelector(s), page=$('#page'),modal=$('#modal');
// Capas e obra personalizadas. Nada muda sozinho: só o painel aplica, descarta ou restaura.
const paintStore=createPaintStore({rpc:(name,args)=>pilotDB.paintCall(name,args),onChange:()=>paintRefresh()});
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyph={logo:'M4 6l8-3 8 3v13l-8 3-8-3zm8-3v19M4 6l8 3 8-3',home:'M3 4h7v7H3zm11 0h7v7h-7zM3 15h7v6H3zm11 0h7v6h-7z',bed:'M3 18V6m0 9h18v5m-18-2h18M6 13V9h5v4m2 0V9h5q3 0 3 4v2',house:'m3 11 9-8 9 8M5 9v12h14V9m-9 12v-7h4v7',cups:'M3 9h10v6q0 4-5 4t-5-4zm10 1h2q4 0 1 4l-3 1m3-9h4v5m-15-5 1-2m4 2 1-2',leaf:'M19 3Q4 4 4 13q0 6 6 6 10 0 9-16zM4 21l10-12',lamp:'M3 20h18M6 18l-2-7 8-6 4 3m-3-3 3-2 5 5-7 5-3-5z',new:'M3 5h8l2 3h8v12H3z',side:'M3 5h18v14H3zm6 0v14',search:'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',plus:'M12 5v14M5 12h14',right:'m9 5 7 7-7 7',back:'m14 5-7 7 7 7',write:'M4 20l4-1L21 6l-4-4L4 15zm11-16 4 4M4 22h17',note:'M5 3h11l3 3v15H5zm3 5h6m-6 4h8m-8 4h6',task:'M3 5h17v15H3zm3 7 3 3 7-7',goal:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20zm0 5a5 5 0 1 1 0 10 5 5 0 1 1 0-10z',lock:'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3',trash:'M4 6h16M7 6l1 15h8l1-15M9 6V3h6v3',check:'m4 12 5 5L20 6'};
Object.assign(glyph,{calendar:'M3 6h18v15H3zm0 5h18M7 3v5m10-5v5',pin:'m8 3 10 4-3 3-1 5-3-1-4 7 2-8-4-2 4-3z',link:'M10 14l4-4m-7 2-2 2a4 4 0 0 0 6 6l3-3m-4-10 3-3a4 4 0 0 1 6 6l-2 2',sub:'M4 4v13h5m2-10h9m-9 10h9',backup:'M4 15v5h16v-5m-8 1V3m-5 5 5-5 5 5'});
const sharedSymbols={routine:'repeat-2',task:'list-todo',goal:'target',note:'scroll-text',write:'pen-line',
 calendar:'calendar-days',home:'layout-grid',plus:'plus',right:'chevron-right',back:'chevron-left',check:'check',
 routineManageGlyph:'settings-2'};
const icon=k=>sharedSymbols[k]?window.qIcon(sharedSymbols[k]).replace('class="q-icon"','class="q-icon icon"'):'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph[k]+'"/></svg>';
const kinds=['bed','house','cups','leaf','lamp'], kind=b=>kinds[b.order]||'new';
const btn=(a,label,cls='secondary',id='',g='')=>'<button type="button" class="'+cls+'" data-a="'+a+'" data-id="'+esc(id)+'">'+(g?icon(g):'')+esc(label)+'</button>';
const ib=(a,label,id,g)=>'<button type="button" class="ib" data-a="'+a+'" data-id="'+esc(id)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon(g)+'</button>';
function workspaceHref(boardId,itemId,subId){
 const params=new URLSearchParams();
 if(boardId)params.set('quadro',boardId);
 if(boardId&&itemId)params.set('item',itemId);
 if(boardId&&itemId&&subId)params.set('subtarefa',subId);
 return '/quadros'+(params.size?'?'+params:'');
}
function navAnchor(href,action,id,classes,content,attributes=''){
 return '<a href="'+esc(href)+'" target="_top" data-a="'+action+'" data-id="'+esc(id)+'" class="'+classes+'" '+attributes+'>'+content+'</a>';
}
const labels={task:'Tarefa',goal:'Meta',routine:'Rotina',note:'Nota',board:'Quadro'};
const nameOf=i=>i.title||i.body?.trim().split('\n')[0]||'Nova nota';
let data={boards:[],items:[]},view={type:'home'},draft=null,timer,pending=null,opener,ready=false,dialogSubmit;
const board=id=>data.boards.find(b=>b.id===id), item=id=>data.items.find(b=>b.id===id);
const itemsOf=(bid,type)=>data.items.filter(i=>i.boardId===bid&&(!type||i.type===type));
const latest=xs=>[...xs].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
const notice=(msg,tone='')=>{const node=$('#notice');if(!node)return;node.classList.toggle('routineSuccessNotice',tone==='success');node.textContent=msg||'';};
const displayError=e=>e.code?e.message:'Não foi possível concluir a operação na conta. Tente novamente.';
function record(saved){indexedLinkItems=null;const i=data.items.findIndex(v=>v.id===saved.id);if(i===-1)data.items.push(saved);else data.items[i]=saved}
function setStatic(){for(const [sel,markup] of Object.entries({'#calendarNav':icon('calendar')+'Calendário','#brandIcon':icon('logo'),'#homeNav':icon('home')+'Visão geral','#newBoardSide':icon('plus'),'#local':icon('lock')+'Minha conta','#historyBack':icon('back'),'#toggle':icon('side'),'#searchBtn':icon('search')+'<span class="wordcmd">Buscar</span>','#newMenu':icon('plus')+'Novo'}))$(sel).innerHTML=markup}
function renderNav(){$('#calendarNav').setAttribute('aria-current',view.type==='calendar'?'page':'false');$('#historyBack').hidden=['home','search','note'].includes(view.type);const selected=view.boardId;$('#homeNav').setAttribute('aria-current',view.type==='home'?'page':'false');$('#nav').innerHTML=data.boards.map(b=>'<button class="navbtn" data-a="board" data-id="'+b.id+'" aria-current="'+(b.id===selected?'page':'false')+'">'+icon(kind(b))+'<span class="truncate">'+esc(b.name)+'</span></button>').join('');$('#crumb').textContent=view.type==='home'?'Caderno pessoal':view.type==='calendar'?'Calendário':view.type==='search'?'Busca':view.type==='note'?'Quadros  /  '+board(selected).name:'Meus quadros';}
function headline(title,extra=''){return '<div class="heading"><h1 tabindex="-1" class="wrap">'+esc(title)+'</h1>'+extra+'</div>'}
// O conteúdo já apresenta o resultado confirmado quando um efeito começa.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let localInteractionEpoch=0;
window.addEventListener('blur',()=>{localInteractionEpoch++});
document.addEventListener('visibilitychange',()=>{if(document.hidden)localInteractionEpoch++});
const localMotions = new Map();
function stopLocalMotion(event) {
  if (!event.matches) return;
  modal.firstElementChild?.classList.remove('motionSheetEntry');
  for (const effect of localMotions.values()) effect.cancel();
  localMotions.clear();
}
if (motionPreference.addEventListener) motionPreference.addEventListener('change',stopLocalMotion);
else motionPreference.addListener(stopLocalMotion);
function playLocalMotion(element, keyframes, options) {
  if (!element?.isConnected || motionPreference.matches || typeof element.animate !== 'function') return null;
  localMotions.get(element)?.cancel();
  let effect;
  try {
    effect = element.animate(keyframes,options);
  } catch {
    return null;
  }
  localMotions.set(element,effect);
  const settle=()=>{if(localMotions.get(element)===effect)localMotions.delete(element)};
  effect.finished.then(settle,settle);
  return effect;
}
function progress(i){return '<div class="progress" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="'+i.target+'" aria-valuenow="'+i.current+'" aria-valuetext="'+esc(i.current+' de '+i.target+' '+i.unit)+'"><span style="transform:scaleX('+(i.current/i.target)+')"></span></div>'}
function noteExcerpt(note) {
  const source = (note.body || '').slice(0, 2048).trim();
  if (!source) return '';
  // mdRead escapa o conteúdo da nota. Ler o texto da prévia mantém a fonte intacta.
  const template = document.createElement('template');
  template.innerHTML = mdRead(source);
  const parts = template.content.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li');
  const title = normal(note.title || '');
  let usesOpeningLineAsTitle = !title;
  for (const part of parts) {
    part.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    for (const line of part.textContent.split('\n')) {
      const text = line.trim();
      if (!text) continue;
      if (usesOpeningLineAsTitle) { usesOpeningLineAsTitle = false; continue; }
      if (normal(text) !== title) return text;
    }
  }
  return '';
}
function plateSummary(b) {
  const list = itemsOf(b.id);
  const open = list.filter(i => i.type === 'task' && !i.done).sort((x,y) => (x.date||'9999').localeCompare(y.date||'9999') || x.createdAt.localeCompare(y.createdAt));
  if (!open.length) return '<span class="plateCount">Nenhuma tarefa em aberto</span>'+sample(b);
  const goal = latest(list.filter(i => i.type === 'goal' && i.current < i.target));
  const lines = open.slice(0,2).map(t => '<span class="plateTask">'+icon('task')+'<span><span class="plateTaskName">'+esc(nameOf(t))+'</span>'+(t.date?'<small>'+esc(t.date.split('-').reverse().join('/'))+'</small>':'')+'</span></span>').join('');
  return '<span class="plateCount">'+open.length+(open.length===1?' tarefa em aberto':' tarefas em aberto')+'</span><span class="plateTasks">'+lines+'</span>'+
    (goal?'<span class="sample tileActivity">'+icon('goal')+'<span>'+esc(goal.title)+'</span></span><span class="tileMeasure">'+progress(goal)+'<span>'+esc(goal.current+' de '+goal.target+' '+goal.unit)+'</span></span>':'');
}
function sample(b) {
  const list = itemsOf(b.id);
  const goal = latest(list.filter(i => i.type === 'goal' && i.current < i.target));
  if (goal) return '<span class="sample tileActivity">'+icon('goal')+'<span>'+esc(goal.title)+'</span></span><span class="tileMeasure">'+progress(goal)+'<span>'+esc(goal.current+' de '+goal.target+' '+goal.unit)+'</span></span>';
  const task = list.filter(i => i.type === 'task' && !i.done).sort((a,b) => a.createdAt.localeCompare(b.createdAt))[0];
  const note = latest(list.filter(i => i.type === 'note'));
  const entry = task || note;
  if (entry) return '<span class="sample tileActivity">'+icon(entry.type)+'<span>'+esc(nameOf(entry))+'</span></span>';
  if (b.description || list.length) return '<span class="sample">'+esc(b.description || 'Ver conteúdo')+'</span>';
  return '';
}
// A RPC existente envia também o primeiro recorte do diário. Somente a pintura atual e sua revisão
// atravessam a ponte. O editor nunca segue o cursor, consulta o índice ou guarda dados de outras telas.

function visibleHome(){
  return ready && !pilotLocked && initialRouteApplied && view.type==='home' && !document.hidden &&
    frameElement?.dataset.owner===pilotOwner && Boolean(frameElement.getClientRects().length);
}
function boardCover(b){
  const url=paintStore.imageFor('board',b.id);
  return url?'<img class="paintCover" alt="" src="'+url+'" decoding="async">':art(kind(b));
}
function paintSlot(target,id){
  return '<span class="paintSlot" data-paint-slot="'+target+'" data-paint-for="'+esc(id)+'">'+paintButton(paintStore,target,id)+'</span>';
}
// Atualiza só capas e botões no lugar, sem renderizar a página nem mover o foco.
function paintRefresh(){
  if(pilotLocked||!ready)return;
  document.querySelectorAll('[data-paint-cover]').forEach(el=>{
    const b=board(el.dataset.paintCover);if(!b)return;
    const key=paintStore.imageFor('board',b.id)?paintStore.appliedId('board',b.id):'';
    if((el.dataset.paintKey||'')===key)return;
    el.dataset.paintKey=key;el.innerHTML=boardCover(b);
  });
  document.querySelectorAll('[data-paint-slot]').forEach(el=>{
    const key=paintKey(paintStore,el.dataset.paintSlot,el.dataset.paintFor);
    if(el.dataset.paintKey===key)return;
    const had=el.contains(document.activeElement);
    el.dataset.paintKey=key;el.innerHTML=paintButton(paintStore,el.dataset.paintSlot,el.dataset.paintFor);
    if(had)el.querySelector('button')?.focus({preventScroll:true});
  });
  if(homeArt.painting?.id){
    const key=paintStore.imageFor('quadrinho',homeArt.painting.id,'thumb')?paintStore.appliedId('quadrinho',homeArt.painting.id):'';
    const thumb=page.querySelector('#homeArtwork .homeArtThumb');
    if(thumb&&(thumb.dataset.paintKey||'')!==key){thumb.dataset.paintKey=key;repaintHomeArt();}
  }
}
document.addEventListener('click',event=>{
  const opener=event.target.closest('[data-paint-open]');
  if(!opener||pilotLocked||!ready||!paintStore.enabled)return;
  const b=board(opener.dataset.paintId);
  if(opener.dataset.paintOpen!=='board'||!b)return;
  const k=kind(b);
  openPaintDialog({store:paintStore,host:document.body,kind:'board',id:b.id,place:'Capa do quadro',applyLabel:'Aplicar ao quadro',
    current:url=>'<span class="pic '+k+'" style="width:100%;height:100%">'+(url?'<img class="paintCover" alt="Capa personalizada atual" src="'+url+'">':art(k))+'</span>',
    preview:url=>'<img alt="Prévia da nova capa" src="'+url+'">',
    defaults:{palette:'musgo',intensity:'equilibrada'},opener});
});
function homeArtwork(){
  const p=homeArt.painting, phase=p?[0,1,4,9,16].filter(n=>p.points>=n).length-1:0;
  const title=p?p.title:homeArt.state==='empty'?'Comece sua primeira pintura':homeArt.state==='error'?'Pintura indisponível':'Abrindo a pintura…';
  const progress=p?'<p class="homeArtProgress">'+p.points+' de 16 pinceladas · '+(p.points===16?'Pintura completa':'Fase '+(phase+1)+' de 5')+'</p>':'';
  const custom=p?.id?paintStore.imageFor('quadrinho',p.id,'thumb'):null;
  const image=p?'<div class="homeArtThumb" aria-hidden="true" data-palette="'+p.palette+'" data-stage="'+phase+'"'+(custom?' data-custom="true"':'')+'>'+window.quadrinhoArt(phase,p.palette,custom||'')+'</div>':
    homeArt.state==='empty'?'<div class="homeArtThumb" aria-hidden="true" data-palette="musgo" data-stage="0">'+window.quadrinhoArt(0,'musgo')+'</div>':'<div class="homeArtThumb homeArtFrame" aria-hidden="true"></div>';
  const steps=p?'<span class="homeArtSteps" aria-hidden="true">'+[0,1,2,3,4].map(n=>'<i'+(n<=phase?' class="on"':'')+'></i>').join('')+'</span>':'';
  const retry=homeArt.state==='error'?btn('homeArtRetry','Tentar novamente','ghost'):'';
  return '<section id="homeArtwork" class="homeArtwork" data-state="'+homeArt.state+'" aria-label="Pintura do Ateliê">'+image+
    '<div class="homeArtCopy"><span class="cap">Ateliê</span><h2 class="homeArtTitle">'+esc(title)+'</h2>'+steps+progress+
    '<div class="homeArtActions">'+navAnchor('/quadrinho','quadrinho','','homeArtOpen','Abrir Ateliê '+icon('right'))+retry+'</div></div></section>';
}
function repaintHomeArt(){
  const old=page.querySelector('#homeArtwork');
  if(!visibleHome()||!old)return;
  const active=old.contains(document.activeElement)?document.activeElement.dataset.a:null;
  old.outerHTML=homeArtwork();
  if(active)(page.querySelector('#homeArtwork [data-a="'+active+'"]')||page.querySelector('.homeArtOpen'))?.focus({preventScroll:true});
}
function invalidateHomeArt(marker){
  if(homeArt.marker===marker || (marker!==null && homeArt.marker!==null && marker<homeArt.marker))return;
  homeArt.marker=marker;
  if(homeArt.version===marker&&homeArt.state!=='error'&&marker!==null)return;
  homeArt.painting=null;homeArt.state='loading';
  repaintHomeArt();
}
async function readHomeArt(retry=false){
  if(!visibleHome()||homeArt.read||(!retry && homeArt.state!=='loading'))return;
  const token={}, owner=pilotOwner,requested=homeArt.marker;
  homeArt.read=token;
  if(retry){homeArt.state='loading';homeArt.painting=null;repaintHomeArt();}
  const current=()=>homeArt.read===token&&!pilotLocked&&pilotOwner===owner&&frameElement?.dataset.owner===owner;
  try{
    const result=await pilotDB.artworkSummary();
    if(!current())return;
    if(homeArt.marker!==null && result.version<homeArt.marker){
      // O marcador chegou depois da leitura. Deixe a versão nova disparar sua própria consulta.
      if(homeArt.marker===requested)throw new Error('O serviço ainda não confirmou a versão da pintura.');
      homeArt.state='loading';homeArt.read=null;void readHomeArt();return;
    }
    homeArt.version=result.version;homeArt.marker=result.version;homeArt.painting=result.painting;
    homeArt.state=result.painting?(result.painting.points===16?'complete':'current'):'empty';
  }catch{
    if(!current())return;
    homeArt.state='error';homeArt.painting=null;
  }finally{
    if(current()){homeArt.read=null;repaintHomeArt();}
  }
}
function home() {
  const n = latest(data.items.filter(i => i.type === 'note'));
  const title = n ? nameOf(n) : 'Uma página em branco';
  const summary = n ? [board(n.boardId).name,noteExcerpt(n)].filter(Boolean).join(' · ') : 'Escolha um quadro e comece a escrever.';
  const feature = '<section class="feature"><div class="featureCopy"><span class="cap">'+(n?'Continuar escrevendo':'Escrita')+'</span><h2>'+esc(title)+'</h2><p>'+esc(summary)+'</p>'+(n?navAnchor(workspaceHref(n.boardId,n.id),'openNote',n.id,'',icon('write')+'Retomar nota'):btn('newNote','Escrever uma nota','','','write'))+'</div><div class="featureArt">'+art('leaf')+'</div></section>';
  const tiles = data.boards.map(b => navAnchor(workspaceHref(b.id),'board',b.id,'tile','<span class="pic '+kind(b)+'" data-paint-cover="'+esc(b.id)+'">'+boardCover(b)+'</span><span class="tileContent"><span class="tileTitle"><span class="boardname">'+esc(b.name)+'</span>'+icon('right')+'</span>'+plateSummary(b)+'</span>')).join('');
  const actions = '<div class="overviewActions">'+
    navAnchor(focusHref('hoje'),'focus-view','','secondary',icon('calendar')+'Hoje e próximos')+
    btn('captureTask','Capturar tarefa','primary','','plus')+'</div>';
  return headline('Visão geral',actions)+'<div class="overview"><div class="sectionHead"><h2>Meus quadros</h2><span class="overline">'+data.boards.length+(data.boards.length===1?' quadro':' quadros')+'</span></div><div class="shelf">'+tiles+'<div class="newBoardActions"><button type="button" class="addtile" data-a="newBoard"><span class="addcircle">'+icon('plus')+'</span>Novo quadro</button><button type="button" class="ghost templateEntry" data-a="templatesOpen">Escolher um modelo</button></div></div>'+homeArtwork()+'<div class="homeLead">'+feature+routineOverview()+'</div></div>';
}
function dateBadge(i){
 if(!i.date)return '';
 const parts=i.date.split('-');
 return '<time class="dateLabel" datetime="'+esc(i.date)+'">'+icon('calendar')+esc(parts[2]+'/'+parts[1]+'/'+parts[0])+'</time>'
}

// PROGRESSO EM LINHA V3
// A edição rápida pertence a esta sessão do editor. O cartão é apenas sua apresentação.
const goalProgressByKey = new Map();
let goalProgressDraft = null;
function goalProgressKey(goal) {
  return JSON.stringify([pilotOwner, goal.boardId, goal.id]);
}
function hasGoalProposal(state) {
  return state.busy || state.uncertain || state.conflict || state.value !== String(state.initial);
}
function forgetGoalProgress(state) {
  if (goalProgressByKey.get(state.key) !== state) return;
  pilotDB.discardGoalIntent(state.intent);
  goalProgressByKey.delete(state.key);
  if (goalProgressDraft === state) goalProgressDraft = null;
}
function parkGoalProgress() {
  const state = goalProgressDraft;
  if (state && !hasGoalProposal(state)) forgetGoalProgress(state);
  goalProgressDraft = null;
}
function pruneGoalProgress() {
  for (const state of goalProgressByKey.values()) {
    if (state.owner !== pilotOwner) {forgetGoalProgress(state);continue;}
    const row = item(state.id);
    if (row?.type === 'goal' && row.boardId === state.boardId) continue;
    if (hasGoalProposal(state) && board(state.boardId)) {
      const key=crypto.randomUUID();
      entryReceipts.set(key,{key,owner:pilotOwner,retry:false,
        proposal:{id:state.id,boardId:state.boardId,type:'goal',title:state.title,current:state.value,target:state.target,unit:state.unit},
        message:'A meta foi removida deste quadro. Esta proposta está disponível apenas para consulta nesta aba.'});
    }
    forgetGoalProgress(state);
    notice('O destino desta proposta de progresso deixou de existir.');
  }
}
function goalProgressControls(goal) {
  const state = goalProgressDraft;
  if (state?.key !== goalProgressKey(goal)) {
    const parked=goalProgressByKey.has(goalProgressKey(goal));
    return '<div class="goalProgressControls">' + btn('progressOpen', parked ? 'Retomar progresso' : 'Atualizar progresso', 'secondary goalProgressOpen', goal.id) +
      '<span class="goalProgressStatus" role="status">' + (parked?'Proposta nesta aba até recarregar ou sair.':'') + '</span></div>';
  }
  const id = esc(goal.id), disabled = state.busy ? ' disabled' : '';
  const cannotSave = state.busy || state.conflict;
  const locked = state.conflict || state.uncertain ? ' readonly' : '';
  const label = state.conflict ? 'Sua proposta nesta aba' : 'Progresso atual';
  const limit = 'de ' + state.target + ' ' + state.unit;
  return '<div class="goalProgressControls"><form class="goalProgressForm" novalidate data-id="' + id + '" aria-label="' +
    esc('Atualizar progresso de ' + nameOf(goal)) + '"><label for="goalCurrent">' + label + '</label><div class="goalProgressEntry">' +
    '<input autocomplete="off" id="goalCurrent" name="goalCurrent" type="text" inputmode="decimal" required value="' + esc(state.value) + '"'+locked+' aria-describedby="goalProgressUnit goalProgressError"' + disabled + '>' +
    '<span class="goalProgressUnit" id="goalProgressUnit">' + esc(limit) + '</span>' +
    '<button type="button" class="secondary" data-a="progressAdd" data-id="' + id + '" aria-label="Somar uma unidade"' +
    (state.busy || state.conflict || state.uncertain || !validGoalProgress(state.value,state.target) || Number(state.value) >= state.target ? ' disabled' : '') +
    '>+1</button></div><div class="goalProgressError" id="goalProgressError" role="alert">' + esc(state.error) +
    '</div><div class="goalProgressActions"><button type="submit" class="primary"' + (cannotSave ? ' disabled' : '') +
    '>'+(state.uncertain?'Conferir e reenviar':'Salvar')+'</button><button type="button" class="ghost" data-a="progressCancel" data-id="' + id + '"' + disabled + '>'+(state.uncertain || state.conflict ? 'Descartar proposta' : 'Cancelar')+'</button>' +
    (state.conflict ? btn('progressReload','Carregar valor atual','secondary',goal.id) : '') + '</div></form></div>';
}
// O documento v4 e a marca histórica da pintura aceitam somente inteiros.
function goalInteger(value) {
  const text=String(value).trim();
  if(!/^[0-9]+$/.test(text))return NaN;
  const n=Number(text);
  return Number.isSafeInteger(n)?n:NaN;
}
function validGoalProgress(value,target) {
  const number=goalInteger(value);
  return number>=0 && number<=target;
}
function startGoalProgress(goal) {
  const key = goalProgressKey(goal);
  const state = goalProgressByKey.get(key) || {key, owner:pilotOwner, boardId:goal.boardId, id:goal.id, title:nameOf(goal), rev:goal.rev, initial:goal.current, value:String(goal.current), target:goal.target, unit:goal.unit, busy:false, conflict:false, error:''};
  goalProgressByKey.set(key,state);
  goalProgressDraft = state;
  render();
  const input = page.querySelector('[name="goalCurrent"]');
  if (state.conflict) {
    page.querySelector('.goalProgressForm [data-a="progressReload"]')?.focus();
  } else {
    input?.focus();
    input?.select();
  }
}
function updateGoalProgress(form) {
  const state = goalProgressDraft;
  if (!state || state.id !== form.dataset.id || state.busy || state.conflict || state.uncertain) return;
  const input = form.elements.goalCurrent;
  state.value = input.value;
  state.error = '';
  input.removeAttribute('aria-invalid');
  form.querySelector('.goalProgressError').textContent = '';
  form.querySelector('[data-a="progressAdd"]').disabled = state.uncertain || !validGoalProgress(state.value,state.target) || Number(state.value) >= state.target;
}
async function goalProgressAction(action,id,element) {
  if (goalProgressDraft?.busy) return;
  if (action === 'progressOpen') {
    const goal = item(id);
    if (goal?.type !== 'goal') return;
    parkGoalProgress();
    startGoalProgress(goal);
    return;
  }
  const form = element.closest('.goalProgressForm'), state = goalProgressDraft;
  if (!form || state?.id !== id) return;
  if (action === 'progressAdd') {
    const input = form.elements.goalCurrent;
    if (state.conflict || state.uncertain || !validGoalProgress(input.value,state.target) || Number(input.value) >= state.target) return;
    const now = performance.now();
    if (state.lastIncrement !== undefined && now - state.lastIncrement < 350) return;
    state.lastIncrement = now;
    input.value = goalInteger(input.value) + 1;
    updateGoalProgress(form);
    if (element.disabled) input.focus();
  } else if (action === 'progressCancel') {
    forgetGoalProgress(state);
    render();
    matchFocus('progressOpen',id)?.focus({preventScroll:true});
    if(state.uncertain)notice('Proposta descartada nesta aba. Uma alteração já recebida pela conta pode ter sido salva.');
  } else if (action === 'progressReload') {
    const refreshed = await store.load();
    if (goalProgressDraft !== state || !form.isConnected) return;
    data = refreshed;
    const goal = item(id);
    forgetGoalProgress(state);
    if (goal && goal.type==='goal' && goal.boardId===state.boardId) startGoalProgress(goal);
    else {render();focusView();notice('A meta foi removida em outra janela.')}
  }
}
page.addEventListener('input', event => {
  if (event.target.name === 'goalCurrent') updateGoalProgress(event.target.form);
});
page.addEventListener('keydown', event => {
  const form = event.target.closest('.goalProgressForm');
  if (event.key === 'Escape' && form) {
    event.preventDefault();
    event.stopPropagation();
    if (goalProgressDraft?.busy) return;
    const id = form.dataset.id;
    parkGoalProgress();
    render();
    matchFocus('progressOpen',id)?.focus({preventScroll:true});
  }
});
page.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('.goalProgressForm')) return;
  event.preventDefault();
  const state = goalProgressDraft;
  if (!state || state.id !== form.dataset.id || state.busy || state.conflict) return;
  updateGoalProgress(form);
  const input = form.elements.goalCurrent;
  if (input.validity.badInput || !validGoalProgress(input.value,state.target)) {
    state.error = 'Use um número inteiro entre 0 e ' + state.target + ', sem vírgula ou ponto.';
    form.querySelector('.goalProgressError').textContent = state.error;
    input.setAttribute('aria-invalid','true');
    input.focus();
    return;
  }
  const previous=item(state.id), origin=view, epoch=localInteractionEpoch;
  const stillAtControl=()=>view===origin && form.isConnected && !modal.open && !document.hidden &&
    document.hasFocus() && epoch===localInteractionEpoch;
  state.busy = true;
  for (const control of form.elements) control.disabled = true;
  try {
    const current=goalInteger(state.value);
    if(!state.uncertain)state.intent={kind:'goal',id:state.id,rowRev:state.rev,value:current};
    const saved = await store.saveItem({id:state.id,current},state.rev,state.intent);
    const atSource=previous && stillAtControl() && view.type==='board' && view.boardId===saved.boardId &&
      goalProgressDraft===state && previous.rev===state.rev && item(state.id)===previous;
    if(pilotLocked || !frameElement?.isConnected || frameElement.dataset.owner!==pilotOwner)return;
    if (goalProgressByKey.get(state.key) !== state) return;
    if (item(saved.id)?.rev <= saved.rev) record(saved);
    forgetGoalProgress(state);
    if(!atSource){refreshGoalMeasure(saved.id);return;}
    render();
    const open = matchFocus('progressOpen',saved.id);
    if (open) {
      open.focus({preventScroll:true});
      open.parentElement.querySelector('.goalProgressStatus').textContent = 'Progresso salvo: ' + saved.current + ' de ' + saved.target + ' ' + saved.unit + '.';
      if (previous.current!==saved.current && previous.target===saved.target &&
          previous.unit===saved.unit && previous.boardId===saved.boardId && previous.id===saved.id &&
          saved.rev===previous.rev+1) {
        const fill=open.closest('.boardGoal')?.querySelector('[role="progressbar"] > span');
        playLocalMotion(fill,[
          {transform:'scaleX('+(previous.current/previous.target)+')'},
          {transform:'scaleX('+(saved.current/saved.target)+')'}
        ],{duration:250,easing:'cubic-bezier(0.2,0.65,0.3,1)'});
      }
    }
  } catch (err) {
    if (pilotLocked || frameElement?.dataset.owner!==pilotOwner || goalProgressByKey.get(state.key)!==state) return;
    state.busy = false;
    state.uncertain = err.code==='network';
    state.conflict = err.code === 'conflict';
    state.error = state.conflict ? 'A meta mudou em outra janela. Carregar valor atual substitui esta proposta pelo progresso salvo na conta.' : state.uncertain?'O progresso ainda não foi confirmado. Você pode retomá-lo nesta aba até recarregar ou sair. Descartar encerra a tentativa local. A conta pode já ter recebido o valor.':displayError(err);
    if(!stillAtControl()){refreshGoalMeasure(state.id);return;}
    render();
    const currentForm = page.querySelector('.goalProgressForm');
    currentForm?.querySelector(state.conflict ? '[data-a="progressReload"]' : '[name="goalCurrent"]')?.focus();
  }
});

function goalMeasure(i){
    const editing=goalProgressDraft?.id===i.id;
    const count='<span class="goalValue"><strong>'+esc(i.current)+'</strong> de '+esc(i.target)+' '+esc(i.unit)+(i.current===i.target?' · Concluída':'')+'</span>';
    return '<div class="boardGoalMeasure'+(editing?' editingProgress':'')+'">'+count+goalProgressControls(i)+progress(i)+'</div>';
}
function refreshGoalMeasure(id){
  const current=item(id);
  const region=page.querySelector('.boardGoal[data-board-item="'+CSS.escape(id)+'"] .boardGoalMeasure');
  if(current && region)region.outerHTML=goalMeasure(current);
}
function boardItemActions(i){
  const controls='<div class="boardItemActions">'+(i.type==='task'?btn('moveTask','Mover tarefa','ghost moveTaskAction',i.id,'right'):'')+btn('detailLinks','Vincular item','ghost boardLinkAction',i.id,'link')+itemTools(i)+'</div>';
  if(i.type!=='task')return controls;
  return '<details class="taskActionsMenu eqDisclosure"><summary aria-label="'+esc('Mais ações para '+nameOf(i))+'">Mais ações</summary>'+controls+'</details>';
}
function row(i){
  const title=esc(nameOf(i)),id=esc(i.id);
  const openTitle=(action,inside)=>navAnchor(workspaceHref(i.boardId,i.id),action,i.id,'grow'+(i.done?' done':''),inside);
  const name='<span class="itemName">'+title+'</span>';
  const relations=linksFor(i,false);
  if(i.type==='goal'){
    return '<article class="goalCard boardGoal" data-board-item="'+id+'"><div class="recordHeader">'+openTitle('editItem',name)+dateBadge(i)+ib('editItem','Editar meta',i.id,'write')+'</div>'+
      goalMeasure(i)+
      '<div class="boardGoalFooter">'+relations+boardItemActions(i)+'</div></article>';
  }
  const task=i.type==='task';
  const start=task?'<span class="boardCheck'+(longTaskName(nameOf(i))?' longTaskTitle':'')+'"><input type="checkbox" data-a="toggleTask" data-id="'+id+'" aria-label="'+esc((i.done?'Reabrir ':'Concluir ')+nameOf(i))+'" '+(i.done?'checked':'')+'></span>':'<span class="boardNoteGlyph">'+icon('note')+'</span>';
  const excerpt=task?'':noteExcerpt(i);
  const meta=task?'<div class="itemMeta boardTaskMeta">'+dateBadge(i)+subSummary(i)+dayButtonMarkup(i)+'</div>':'';
  return '<article class="itemCard boardRecord '+(task?'boardTask':'boardNote')+'" data-board-item="'+id+'"><div class="recordHeader itemHead">'+start+openTitle(task?'editItem':'openNote',name+(excerpt?'<small>'+esc(excerpt)+'</small>':''))+'</div>'+
    meta+boardItemActions(i)+(relations?'<div class="boardRecordRelations">'+relations+'</div>':'')+'</article>';
}
page.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const disclosure=event.target.closest('details.eqDisclosure[open]');
  if(!disclosure)return;
  event.preventDefault();event.stopPropagation();disclosure.open=false;disclosure.querySelector('summary').focus();
});
const taskPreferences=new Map();
const optionsFor=id=>taskPreferences.get(id)||taskDefaults;
let lastTaskChange=null,taskChangeSequence=0,taskFilterSequence=0;
function currentTaskReceipt(change){
  const task=change&&item(change.id);
  return !!task && routineOwned(change.owner) && task.boardId===change.origin.boardId && task.type==='task' &&
    task.rev===change.rev && task.done===change.done && nameOf(task)===change.title &&
    JSON.stringify(task.subtasks)===change.steps;
}
function taskReceiptTarget(anchor,lane){
  const group=lane&&page.querySelector('.taskLane[data-status="'+CSS.escape(lane)+'"]');
  const next=anchor&&matchFocus('toggleTask',anchor,group||page);
  if(next)return next;
  // Outra sessão pode ter removido também a vizinha. Use uma caixa já à vista antes do título.
  const viewport=$('#scroll').getBoundingClientRect();
  let nearest=null,distance=Infinity;
  for(const box of group?.querySelectorAll('input[data-a="toggleTask"]')||[]){
    const r=box.getBoundingClientRect(),gap=Math.max(0,viewport.top-r.top,r.bottom-viewport.bottom);
    if(r.height>0&&gap<distance){nearest=box;distance=gap;if(!gap)break;}
  }
  return nearest||group?.querySelector('h3')||$('#taskPanelHeading');
}
function focusReceiptNeighbor(anchor,lane){
  const target=taskReceiptTarget(anchor,lane);
  target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function clearTaskReceipt(){
  lastTaskChange=null;
  const receipt=page.querySelector('.taskChangeFeedback');
  if(!receipt)return;
  receipt.querySelector('[role="status"]').textContent='';
  receipt.querySelector('button').hidden=true;
  const link=receipt.querySelector('a');link.hidden=true;link.removeAttribute('href');link.textContent='';
}
// O recibo substitui no fluxo uma ficha que saiu; não flutua sobre a caixa vizinha.
function positionTaskReceipt(receipt,results){
  const change=lastTaskChange;
  if(!change||!receipt)return;
  const lane=change.lane&&results.querySelector('.taskLane[data-status="'+CSS.escape(change.lane)+'"]');
  const anchor=change.anchor&&lane?.querySelector('[data-board-item="'+CSS.escape(change.anchor)+'"]');
  if(anchor)anchor.before(receipt);
  else if(lane)lane.querySelector('.taskLaneHead').after(receipt);
}
const longTaskName=name=>name.length>128;
function receiptName(name){
  if(!longTaskName(name))return name+'.';
  // A ficha e a folha mantêm os nomes integrais; o anúncio não lê páginas de um título.
  let preview='',count=0;
  const parts=typeof Intl.Segmenter==='function'?new Intl.Segmenter('pt-BR').segment(name):name;
  for(const part of parts){
    if(++count>64)break;
    preview+=part.segment??part;
  }
  return preview.length===name.length?name+'.':preview.trimEnd()+'…';
}
function showTaskReceipt(receipt,change,steps){
  const link=receipt.querySelector('a');
  let message=(change.done?'Concluída: ':'Reaberta: ')+receiptName(change.title);
  if(steps.length){
    const one=steps.length===1;
    message+=one?' Subtarefa em aberto: '+receiptName(steps[0].title):' '+steps.length+' subtarefas em aberto.';
    link.href=workspaceHref(change.origin.boardId,change.id,steps[0].id);
    link.textContent=one?'Ver subtarefa':'Ver primeira em aberto';link.hidden=false;
  }
  receipt.querySelector('button').hidden=false;
  receipt.querySelector('[role="status"]').textContent=message;
}
function taskPresentation(tasks){
  const prefs=optionsFor(view.boardId),today=routineAccountDay();
  const waitingForDay=!today && ['today','next','previous'].includes(prefs.due);
  const projection=projectTasks(tasks,prefs,today,today?(RoutineTime.shiftCycle('daily',today,7)||'9999-12-31'):null,view.revealTask);
  return {prefs,projection,waitingForDay,keepLane:lastTaskChange?.origin===view?lastTaskChange.lane:null,filtered:prefs.status!=='all'||prefs.due!=='all',total:tasks.length};
}
function taskSection(tasks){
  // A reconstrução integral do painel encerra este recibo efêmero, sem reanunciá-lo.
  lastTaskChange=null;
  view.taskDay=routineAccountDay();
  const head='<div class="sectionHead"><h2 id="taskPanelHeading" tabindex="-1">'+icon('task')+'Tarefas</h2>'+btn('newItem','Nova tarefa','primary','task','plus')+'</div>';
  const p=taskPresentation(tasks);
  return '<section aria-labelledby="taskPanelHeading" class="panel boardPanel'+(tasks.length?'':' emptyPanel')+'" data-type="task">'+head+moveReceipt()+'<div data-task-receipts>'+entryReceiptButtons(view.boardId)+'</div>'+
    (tasks.length?taskOrganizer(p.prefs,p.filtered,p.waitingForDay?null:p.projection.selected.length,p.total):'')+
    '<div id="dayBoardProblem" class="dayChoiceState"><span id="dayChoiceStatus" role="status" aria-live="polite" aria-atomic="true"><span></span></span> '+(choiceProblem(dayChoices.phase)?choiceRetry():'')+'</div>'+
    (tasks.length?'<div class="taskChangeFeedback"><span role="status" aria-atomic="true" id="taskChangeStatus"></span><a data-a="openTaskStep" target="_top" hidden></a><button type="button" class="ghost" data-a="locateTaskChange" hidden>Localizar tarefa</button></div><div class="taskResults">'+taskResults({...p,row})+'</div>':
     '<p class="taskFirstEmpty">Adicione a primeira tarefa deste quadro.</p>')+'</section>';
}
// Uma gravação pode terminar quando o teclado já estiver em outra ficha. Identifique
// o controle relativo à ficha (o summary não tem data-a); nunca procure no quadro inteiro.
function captureTaskInteraction(results,active){
  const openRows=[...results.querySelectorAll('.boardTask .taskActionsMenu[open]')]
    .map(menu=>menu.closest('.boardTask').dataset.boardItem);
  if(!results.contains(active))return {openRows};
  const card=active.closest('.boardTask'),selection=active.closest('.taskActionsMenu');
  return {openRows,rowId:card?.dataset.boardItem,lane:active.closest('.taskLane')?.dataset.status,
    inMenu:!!selection,summary:active.matches('summary'),laneTitle:active.matches('.taskLaneHead h3'),
    tag:active.tagName,action:active.dataset.a,actionId:active.dataset.id};
}
function restoreTaskInteraction(results,state){
  const rowById=id=>id&&results.querySelector('.boardTask[data-board-item="'+CSS.escape(id)+'"]');
  for(const id of state.openRows){
    const menu=rowById(id)?.querySelector('.taskActionsMenu');if(menu)menu.open=true;
  }
  const row=rowById(state.rowId),scope=state.inMenu?row?.querySelector('.taskActionsMenu'):row;
  if(state.laneTitle&&state.lane)return results.querySelector('.taskLane[data-status="'+CSS.escape(state.lane)+'"] h3');
  if(!scope)return null;
  if(state.summary)return scope.querySelector('summary');
  return [...scope.querySelectorAll('[data-a]')].find(node=>node.tagName===state.tag&&node.dataset.a===state.action&&node.dataset.id===state.actionId)||
    (state.inMenu?scope.querySelector('summary'):row.querySelector('[data-a="toggleTask"]'));
}
// Atualiza somente as linhas. Controles nativos, posição do teclado e formulários vizinhos permanecem montados.
function refreshTaskProjection(){
  if(view.type!=='board')return;
  const panel=page.querySelector('[data-type="task"]'),results=panel?.querySelector('.taskResults');
  if(!results)return;
  const p=taskPresentation(itemsOf(view.boardId,'task'));
  view.taskDay=routineAccountDay();
  const receipt=panel.querySelector('.taskChangeFeedback');
  if(receipt&&results.contains(receipt))results.before(receipt);
  results.innerHTML=taskResults({...p,row});
  positionTaskReceipt(receipt,results);
  for(const button of panel.querySelectorAll('[data-a="taskView"]'))button.setAttribute('aria-pressed',String(button.dataset.id===p.prefs.mode));
  panel.querySelector('#taskCount').textContent=taskCountText(p.filtered,p.waitingForDay?null:p.projection.selected.length,p.total,p.prefs);
  panel.querySelector('[data-a="taskClear"]').hidden=!p.filtered;
  panel.querySelector('#taskStatus').value=p.prefs.status;
  panel.querySelector('#taskDue').value=p.prefs.due;
  panel.querySelector('#taskOrder').value=p.prefs.order;
  placeChoiceFeedback();
}
function applyTaskOption(field,value){
  if(view.type!=='board')return;
  const prefs=optionsFor(view.boardId);
  const next=field==='clear'?{...prefs,status:'all',due:'all'}:selectTaskOption(prefs,field,value);
  if(next===prefs)return;
  taskFilterSequence++;clearTaskReceipt();
  if(field==='status'||field==='due'||field==='clear')delete view.revealTask;
  taskPreferences.set(view.boardId,next);
  refreshTaskProjection();
  if(field==='clear')$('#taskOptionsSummary')?.focus({preventScroll:true});
}
page.addEventListener('change',event=>{
  const field={taskStatus:'status',taskDue:'due',taskOrder:'order'}[event.target.id];
  if(field)applyTaskOption(field,event.target.value);
});
page.addEventListener('toggle',event=>{
  if(view.type==='board' && event.target.matches('.taskOptions') && event.target.isConnected){
    taskPreferences.set(view.boardId,{...optionsFor(view.boardId),optionsOpen:event.target.open});
  }
},true);
// Revisão é uma leitura contextual. As ações de trabalho continuam nos registros do quadro.
const reviewHref=boardId=>'/quadros?'+new URLSearchParams({visao:'revisao',quadro:boardId});
const reviewDateFormat=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const reviewCivil=day=>new Date(day+'T12:00:00Z');
const reviewDate=day=>reviewDateFormat.format(reviewCivil(day));
function reviewRange(left,right){
  return typeof reviewDateFormat.formatRange==='function'?reviewDateFormat.formatRange(reviewCivil(left),reviewCivil(right)):
    reviewDate(left)+' a '+reviewDate(right);
}
function reviewProjection(){
  return buildBoardReview({snapshot:data,boardId:view.boardId,today:routineAccountDay(),routineTime:RoutineTime});
}
function reviewLink(entry,type,meta,extra=''){
  const href=workspaceHref(entry.boardId,entry.id);
  const title=type==='note'?reviewNoteTitle(entry):nameOf(entry);
  return navAnchor(href,'reviewOpen',entry.id,'reviewRow',icon(type)+'<span class="reviewRowCopy"><strong>'+esc(title)+
    '</strong>'+(meta?'<small class="reviewMeta">'+esc(meta)+'</small>':'')+extra+'</span>'+icon('right'));
}
function reviewRows(rows,format,key,empty,limit=4){
  if(!rows.length)return '<p class="reviewEmpty">'+esc(empty)+'</p>';
  const list=entries=>'<ul class="reviewList">'+entries.map(format).join('')+'</ul>';
  if(rows.length<=limit)return list(rows);
  const count=rows.length-limit,open=view.openBlocks?.includes(key);
  return list(rows.slice(0,limit))+'<details class="reviewMore" data-review-disclosure="'+key+'"'+(open?' open':'')+'>'+
    '<summary><span class="reviewWhenClosed">Mostrar mais '+count+'</span><span class="reviewWhenOpen">Mostrar menos</span></summary>'+list(rows.slice(limit))+'</details>';
}
function reviewTaskLine(i,p){
  const date=!i.date?'Sem prazo':i.done||!p.today?'Prazo · '+reviewDate(i.date):i.date<p.today?'Prazo anterior · '+reviewDate(i.date):
    i.date===p.today?'Vence hoje · '+reviewDate(i.date):'Prazo · '+reviewDate(i.date);
  const steps=i.subtasks||[],meta=[date];
  if(steps.length)meta.push(steps.filter(s=>s.done).length+' de '+steps.length+' subtarefas');
  return '<li>'+reviewLink(i,'task',meta.join(' · '))+'</li>';
}
function reviewTasks(p){
  const {next,overdue,later,unclassified,undated,done}=p.tasks,others=[...overdue,...later,...unclassified,...undated],open=next.length+others.length;
  const format=i=>reviewTaskLine(i,p);
  return '<section class="reviewSection reviewTasks" data-review-section="tasks" aria-labelledby="reviewTasksTitle">'+
    '<div class="reviewSectionHead"><h2 id="reviewTasksTitle" tabindex="-1">Tarefas</h2><span class="reviewCount">'+open+(open===1?' aberta':' abertas')+'</span></div>'+
    (open||done.length?'<div class="reviewGroup" data-review-group="next"><h3>Hoje e próximos seis dias</h3>'+
      reviewRows(next,format,'next',p.today?'Nenhuma tarefa aberta com prazo nesse período.':'Os prazos serão agrupados quando o dia da conta for confirmado.')+'</div>'+
      '<div class="reviewGroup" data-review-group="other"><h3>'+(p.today?'Outras tarefas abertas':'Tarefas abertas no quadro')+'</h3>'+
      reviewRows(others,format,'other','Nenhuma outra tarefa aberta.')+'</div>'+
      '<details class="reviewCompleted" data-review-group="done" data-review-disclosure="done"'+(view.openBlocks?.includes('done')?' open':'')+'>'+
      '<summary>Concluídas no quadro <span>'+done.length+'</span></summary>'+
      (done.length?'<p class="reviewCompletedHint">Tarefas que estão concluídas agora.</p>':'')+
      reviewRows(done,format,'doneMore','Nenhuma tarefa concluída neste quadro.')+'</details>':'<p class="reviewEmpty">Nenhuma tarefa neste quadro.</p>')+'</section>';
}
function reviewRoutines(p){
  const states={active:'Ativa',paused:'Pausada',archived:'Arquivada',future:'Início em outra data',unknown:'Dia da conta indisponível'};
  return '<section class="reviewSection reviewRoutines" data-review-section="routines" aria-labelledby="reviewRoutinesTitle">'+
    '<div class="reviewSectionHead"><h2 id="reviewRoutinesTitle" tabindex="-1">Rotinas</h2><span class="reviewCount">'+p.routines.length+'</span></div>'+
    reviewRows(p.routines,({routine:r,state,cycle,check,lastCheck})=>{
      const info=[routineFreq[r.frequency],states[state]];
      if(state==='active'&&cycle?.applicable)info.push(check?'Feita neste ciclo':'Ciclo em aberto');
      else if(check)info.push('Feita neste ciclo');
      const last=lastCheck?'Última realização em '+reviewDate(lastCheck.day):p.today?'Sem realização registrada até este dia.':'';
      const period=cycle?RoutineTime.label(r.frequency,cycle.start):'';
      const extra=(period?'<small class="reviewCycle">'+esc('Período · '+period)+'</small>':'')+
        (last?'<small class="reviewLastCheck">'+esc(last)+'</small>':'');
      return '<li class="reviewRoutine">'+reviewLink(r,'routine',info.join(' · '),extra)+
        ('<button type="button" class="ghost reviewHistory" data-a="reviewHistory" data-id="'+esc(r.id)+'" aria-label="'+esc('Histórico de '+r.title)+'">Histórico</button>')+'</li>';
    },'routines','Nenhuma rotina neste quadro.')+'</section>';
}
function reviewGoals(p){
  return '<section class="reviewSection reviewGoals" data-review-section="goals" aria-labelledby="reviewGoalsTitle">'+
    '<div class="reviewSectionHead"><h2 id="reviewGoalsTitle" tabindex="-1">Metas</h2><span class="reviewCount">'+p.goals.length+'</span></div>'+
    reviewRows(p.goals,({item:i,complete,progress})=>'<li class="reviewGoal">'+reviewLink(i,'goal',
      complete?'Meta alcançada':'Em andamento','<span class="reviewProgress">'+esc(progress)+'</span>')+'</li>',
    'goals','Nenhuma meta neste quadro.')+'</section>';
}
const reviewEditedDate=new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Sao_Paulo'});
const reviewNoteTitle=note=>note.title.trim()||'Nota sem título';
function reviewNotes(boardId){
  const notes=itemsOf(boardId).filter(i=>i.type==='note').sort((a,b)=>
    Number(b.pinned)-Number(a.pinned)||b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
  const groups=new Map(),contexts=new Map();
  for(const note of notes){
    const key=normal(reviewNoteTitle(note)).replace(/\s+/gu,' ');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(note);
  }
  for(const group of groups.values()){
    if(group.length<2)continue;
    // A posição entre homônimas não muda quando se fixa ou edita uma das notas.
    group.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    group.forEach((note,index)=>{
      const ordinal=(index+1)+' de '+group.length+' com este título';
      const edited=note.updatedAt==='1970-01-01T00:00:00.000Z'?'':'Editada em '+reviewEditedDate.format(new Date(note.updatedAt))+' · ';
      contexts.set(note.id,edited+ordinal);
    });
  }
  return '<div class="reviewNotes"><h3 id="reviewNotesTitle" tabindex="-1">Notas do quadro</h3>'+
    reviewRows(notes,n=>'<li>'+reviewLink(n,'note',[n.pinned?'Fixada':'',contexts.get(n.id)].filter(Boolean).join(' · '))+'</li>','notes','Nenhuma nota neste quadro.',2)+'</div>';
}
function boardReviewPage(){
  const p=reviewProjection(),b=p.board;
  if(!b)return headline('Quadro indisponível');
  view.reviewDay=p.today;
  const period=p.today?'Janela de prazos · <time datetime="'+esc(p.today)+'">'+esc(reviewRange(p.today,p.through))+'</time>':'O dia da conta ainda não foi confirmado. '+
    '<button class="ghost" type="button" data-a="reviewClockRetry">Tentar novamente</button>';
  return '<section class="boardReview" data-review-board="'+esc(b.id)+'" aria-labelledby="reviewHeading"><header class="reviewMast">'+
    navAnchor(workspaceHref(b.id),'reviewBack',b.id,'reviewBack',icon('back')+'Voltar ao quadro')+
    '<a class="reviewReflectionJump" href="#reviewReflection" data-a="reviewReflectionJump">Ir para a reflexão</a>'+
    '<div class="reviewMastBody"><span class="reviewSeal '+kind(b)+'">'+art(kind(b))+'</span><div class="reviewMastCopy">'+
    '<p class="reviewBoardName">'+esc(b.name)+'</p><h1 id="reviewHeading" tabindex="-1">Revisão do quadro</h1>'+
    '<p class="reviewWindow">'+period+'</p></div></div></header>'+reviewTasks(p)+reviewRoutines(p)+reviewGoals(p)+
    '<section id="reviewReflection" class="reviewSection reviewReflection" data-review-section="reflection" aria-labelledby="reviewReflectionTitle">'+
    '<div class="reviewSectionHead"><h2 id="reviewReflectionTitle" tabindex="-1">Reflexão</h2></div><p>'+(!itemsOf(b.id).length&&!routinesIn(b.id).length?'Seu quadro ainda está vazio. Você pode começar registrando o que quer cuidar nele. ':'')+'O que você escrever ficará em Notas do quadro '+esc(b.name)+', e não no Diário da pintura.</p>'+
    btn('writeReflection','Escrever reflexão','secondary',b.id,'write')+reviewNotes(b.id)+'</section></section>';
}
function captureReviewBlocks(){
  const surface=page.querySelector('.boardReview');
  if(view.type==='review' && surface?.dataset.reviewBoard===view.boardId){
    view.openBlocks=[...surface.querySelectorAll('details[open][data-review-disclosure]')].map(el=>el.dataset.reviewDisclosure);
  }
}
page.addEventListener('toggle',event=>{if(event.target.isConnected&&event.target.matches('details[data-review-disclosure]'))captureReviewBlocks()},true);
// O nó anterior ainda identifica o quadro, a seção e o grupo a que o controle pertencia.
function reviewFocusTarget(former){
  const oldSurface=former.closest('.boardReview');
  const surface=page.querySelector('.boardReview');
  if(!surface||surface.dataset.reviewBoard!==oldSurface?.dataset.reviewBoard)return null;
  const section=former.closest('[data-review-section]')?.dataset.reviewSection;
  const scope=section?surface.querySelector('[data-review-section="'+CSS.escape(section)+'"]'):surface;
  if(!scope)return null;
  const disclosure=former.parentElement?.dataset.reviewDisclosure;
  let target=null;
  if(former.matches('summary') && disclosure)
    target=scope.querySelector('[data-review-disclosure="'+CSS.escape(disclosure)+'"] > summary');
  else if(former.id)target=scope.querySelector('#'+CSS.escape(former.id));
  else if(former.dataset.a)target=matchFocus(former.dataset.a,former.dataset.id,scope);
  if(target?.getClientRects().length && !target.closest('details:not([open]) > :not(summary)'))return target;
  if(former.closest('.reviewNotes'))return scope.querySelector('#reviewNotesTitle');
  return scope.querySelector('h2')||surface.querySelector('#reviewHeading');
}
function restoreReviewFocus(former){
  const target=reviewFocusTarget(former);
  if(!target)return;
  target.focus({preventScroll:true});
  if(target.matches('h1,h2,h3') && former.id!==target.id){
    const bounds=$('#scroll').getBoundingClientRect(), rect=target.getBoundingClientRect();
    if(rect.bottom<=bounds.top || rect.top>=bounds.bottom)target.scrollIntoView({block:'nearest'});
  }
}
function refreshReviewProjection(){
  const surface=page.querySelector('.boardReview');
  if(!surface||surface.dataset.reviewBoard!==view.boardId)return;
  const focus=document.activeElement, scroll=$('#scroll').scrollTop;
  const inside=document.hasFocus()&&surface.contains(focus);
  const returnToReview=modal.open&&opener&&surface.contains(opener);
  captureReviewBlocks();
  surface.outerHTML=boardReviewPage();
  $('#scroll').scrollTop=scroll;
  if(returnToReview)opener=reviewFocusTarget(opener);
  if(inside)restoreReviewFocus(focus);
}
function refreshReviewDay(){
  if(!ready||pilotLocked||view.type!=='review'||modal.open||view.reviewDay===routineAccountDay())return;
  refreshReviewProjection();
}
modal.addEventListener('close',refreshReviewDay);

function boardPage(){
 const b=board(view.boardId),list=itemsOf(b.id);
 const jump='<details class="boardJump eqDisclosure"><summary>Ir para seção</summary><nav aria-label="Seções deste quadro">'+
   [['task','Tarefas'],['goal','Metas'],['routine','Rotinas'],['note','Notas']].map(([key,label])=>btn('boardSection',label,'ghost',key,key)).join('')+'</nav></details>';
 const header='<div class="boardHero boardMast '+kind(b)+'"><div class="boardIdentity"><div class="boardSeal" data-paint-cover="'+esc(b.id)+'">'+boardCover(b)+'</div><div class="boardHeadCopy"><h1 tabindex="-1" class="wrap">'+esc(b.name)+'</h1>'+(b.description?'<p>'+esc(b.description)+'</p>':'')+'</div></div><div class="heroActions">'+jump+navAnchor(reviewHref(b.id),'boardReview',b.id,'ghost reviewEntry',icon('note')+'Revisar quadro')+ '<details class="boardAdmin eqDisclosure"><summary>Opções do quadro</summary><div class="boardAdminBody">'+navAnchor(searchHref(b.id),'searchBoard',b.id,'ghost',icon('search')+'Buscar neste quadro')+btn('routineJump','Rotinas','ghost',b.id,'routine')+btn('rename','Editar quadro','ghost',b.id,'write')+ib('removeBoard','Excluir quadro',b.id,'trash')+'</div></details>'+paintSlot('board',b.id)+'</div></div>';
 const group={goal:'Metas',note:'Notas'};
 const side=Object.keys(group).map(t=>{
  const items=list.filter(i=>i.type===t).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),rows=items.map(row).join('');
  return (t==='note'?routineSection(b.id):'')+'<section class="panel boardPanel'+(items.length?'':' emptyPanel')+'" data-type="'+t+'" aria-labelledby="'+t+'PanelHeading"><div class="sectionHead"><h2 id="'+t+'PanelHeading" tabindex="-1">'+icon(t)+group[t]+'</h2>'+btn(t==='note'?'newNote':'newItem','Nova '+labels[t].toLowerCase(),'ghost',t,'plus')+'</div>'+(t==='goal'?'<div data-goal-receipts>'+entryReceiptButtons(b.id,t)+'</div>':'')+rows+'</section>'
 }).join('');
 const sections='<div class="boardColumns"><div class="boardMain">'+taskSection(list.filter(i=>i.type==='task'))+'</div><div class="boardSide">'+side+'</div></div>';
 return header+(list.length||routinesIn(b.id).length?'':'<p class="empty boardEmptyGuide">Escolha abaixo o que guardar em '+esc(b.name)+'.</p>')+fixedSection(b.id)+sections
}

// Rotinas são apresentadas à parte dos itens com prazo.
const routineFreq = {daily:'Diária', weekly:'Semanal', monthly:'Mensal'};
const routineHint = {daily:'Uma vez por dia.', weekly:'Uma vez entre segunda e domingo.', monthly:'Uma vez entre o primeiro e o último dia do mês.'};
const routinePeriod = {daily:'Hoje',weekly:'Esta semana',monthly:'Este mês'};
const routineDone = {daily:'Feita hoje',weekly:'Feita nesta semana',monthly:'Feita neste mês'};
const routineStatus = {done:'Feita', open:'Atual', missed:'Sem registro', suspended:'Em pausa'};
const routineMarks = {done:'✓', open:'○', missed:'—', suspended:'Ⅱ'};
const routinePath = 'M18 8a7 7 0 0 0-12-1L3 10m0-5v5h5m-2 6a7 7 0 0 0 12 1l3-3m0 5v-5h-5';
glyph.routine = routinePath;
const routinesIn = id => (data.routines || []).filter(r => r.boardId === id);
const routineBy = id => (data.routines || []).find(r => r.id === id);
const routineState = r => r.changes[r.changes.length-1].state;
// Os cálculos dos ciclos usam exclusivamente a data confirmada da conta.
const routineDayMaxAgeMs=60000;
function routineAccountDay(){
  return dayChoices.verified && performance.now()-checkedClock<routineDayMaxAgeMs ? dayChoices.day : null;
}
function routineRecords(id){return (data.routineChecks||[]).filter(c=>c.routineId===id);}
function recordedCycles(id,day){return new Set(routineRecords(id).filter(c=>c.day<=day).map(c=>c.cycle));}
function routineClockWarning(){
  return '<div class="homeRoutineClock"><p role="status">Data da conta indisponível. Aguarde para consultar os ciclos.</p>'+
    btn('routineClockRetry','Tentar confirmar a data','ghost')+'</div>';
}
function routineDayLabel(day, options={day:'numeric',month:'short'}) {
  return new Intl.DateTimeFormat('pt-BR',{...options,timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
}
function routineWindowLabel(r,window) {
  return RoutineTime.label(r.frequency,window.start);
}
function routineButton(action,label,r,style,glyphName,cycle) {
  return '<button type="button" class="'+style+'" data-a="'+action+'" data-id="'+esc(r.id)+'" data-version="'+(routineReadVersions.get(r)??pilotDB.version)+'"'+(cycle?' data-cycle="'+esc(cycle)+'"':'')+'>'+(glyphName?icon(glyphName):'')+esc(label)+'</button>';
}
function routineCurrent(r, day=routineAccountDay()) {
  return day ? RoutineTime.currentWindow(r,recordedCycles(r.id,day),day) : null;
}
function routineStrip(r,cycles) {
  return '<ol class="routineStrip" aria-label="Últimos ciclos">'+[...cycles].reverse().map(w=>{
    const date=routineDayLabel(w.start,r.frequency==='monthly'?{month:'short',year:'2-digit'}:{day:'2-digit',month:'2-digit'});
    const label=routineWindowLabel(r,w)+' · '+routineStatus[w.status]+(w.current&&w.status!=='open'?' · Ciclo atual':'');
    return '<li data-status="'+w.status+'" data-cycle="'+esc(w.start)+'" data-current="'+w.current+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"><span aria-hidden="true"><span class="routineCycleGlyph">'+routineMarks[w.status]+'</span></span><small aria-hidden="true">'+esc(date)+'</small></li>';
  }).join('')+'</ol><div class="routineLegend">'+Array.from(new Set(cycles.map(w=>w.status))).map(s=>'<span>'+routineMarks[s]+' '+routineStatus[s]+'</span>').join('')+(cycles.some(w=>w.current&&w.status!=='open')?'<span>Contorno · ciclo atual</span>':'')+'</div>';
}
function routineCard(r,day=routineAccountDay()) {
  const state=day?RoutineTime.stateOn(r,day):null;
  const heading='<article class="routineCard" data-routine-id="'+esc(r.id)+'" data-clock="'+(day?'confirmed':'unavailable')+'" data-state="'+(day?(state||'future'):'unknown')+'"><header><span class="routineFrequency">'+icon('routine')+routineFreq[r.frequency]+'</span>'+ib('routineManage','Gerenciar rotina '+r.title,r.id,'routineManageGlyph')+'</header><h3 tabindex="-1">'+esc(r.title)+'</h3>';
  if(!day)return heading+'<div class="routineTraceHead"><span>Data da conta indisponível</span>'+btn('routineHistory','Histórico','ghost',r.id,'right')+'</div></article>';
  const done=recordedCycles(r.id,day);
  const recent=RoutineTime.history(r,done,{asOf:day,limit:7,offset:0}).cycles;
  const summary=RoutineTime.summary(r,done,day), w=recent[0];
  const future=day<r.createdDay;
  const label=future?'Disponível a partir de '+routineDayLabel(r.createdDay,{day:'numeric',month:'short',year:'numeric'}):state==='paused'?'Pausada':state==='archived'?'Arquivada':w?.done?routineDone[r.frequency]:routinePeriod[r.frequency];
  const next=RoutineTime.nextCycle(r.frequency,day);
  const action=state!=='active'||!w||[...routineProposals.values()].some(p=>p.owner===pilotOwner&&p.kind==='check'&&p.id===r.id)?'':routineButton(w.done?'routineUndo':'routineMark',w.done?'Desfazer':'Marcar como feita',r,w.done?'secondary':'primary',w.done?'':'check',w.start);
  const nextLabel=future||!next||state!=='active'?'':(w?.done?'Próximo ciclo · ':'Novo ciclo em ')+routineDayLabel(next,{day:'numeric',month:'short',...(r.frequency==='weekly'?{weekday:'short'}:{})});
  const count=summary.done+' de '+summary.applicable+' '+(summary.applicable===1?'ciclo realizado':'ciclos realizados');
  return heading+'<div class="routineCycle"><span class="routineIndicator '+(w?.done?'isDone':'')+'">'+(w?.done?icon('check'):'')+esc(label)+'</span>'+(w?'<span>'+esc(routineWindowLabel(r,w))+'</span>':'')+'</div>'+
    (action||nextLabel?'<div class="routinePerform">'+action+'<small>'+esc(nextLabel)+'</small></div>':'')+
    '<div class="routineTrace"><div class="routineTraceHead"><strong>Últimos ciclos</strong>'+btn('routineHistory','Histórico','ghost',r.id,'right')+'</div>'+routineStrip(r,recent)+'<p class="routineMetric"><strong>Desde a criação</strong> · '+esc(count)+' nos períodos aplicáveis <span>· '+(summary.includesCurrent?'inclui o ciclo atual':'sem o ciclo atual')+'</span></p></div></article>';
}
glyph.routineManageGlyph = 'M4 7h8m3 0h5M4 17h3m3 0h10M12 4v6m-5 4v6';
function routineSection(boardId) {
  const rows=routinesIn(boardId),day=routineAccountDay();
  const state=r=>day?RoutineTime.stateOn(r,day):null;
  const live=rows.filter(r=>!state(r)||state(r)==='active'), paused=rows.filter(r=>state(r)==='paused'), archived=rows.filter(r=>state(r)==='archived');
  const cards=items=>items.map(r=>routineCard(r,day)).join('');
  const group=(header,items,archive=false)=>!items.length?'':'<details class="'+(archive?'routineArchiveGroup':'routinePauseGroup')+'"'+(archive?'':' open')+'><summary>'+header+' ('+items.length+')</summary><div class="routineCards">'+cards(items)+'</div></details>';
  const example=board(boardId)?.name==='Quarto'?'Limpar o quarto uma vez por semana.':'Reservar um tempo para ler uma vez por semana.';
  return '<section class="routineSection panel boardPanel" data-type="routine" aria-labelledby="routineHeading"><div class="sectionHead"><h2 id="routineHeading" tabindex="-1">'+icon('routine')+'Rotinas</h2>'+btn('routineNew','Nova rotina','ghost',boardId,'plus')+'</div>'+
    routineProposalList(boardId)+(rows.length?'':'<div class="routineEmpty"><span>'+icon('routine')+'</span><p>Algo que você quer repetir?<small>Exemplo: '+esc(example)+'</small></p></div>')+
    (rows.length&&!day?routineClockWarning():'')+(live.length?'<div class="routineCards">'+cards(live)+'</div>':'')+group('Pausadas',paused)+group('Arquivadas',archived,true)+'</section>';
}
function routineOverview() {
  const day=routineAccountDay(), mode=day?'confirmed':'unavailable';
  const rows=(data.routines||[]).filter(r=>board(r.boardId)&&(!day||RoutineTime.stateOn(r,day)==='active'));
  if(!rows.length)return '<div id="routineOverviewSlot" data-clock="'+mode+'"></div>';
  const currentCycle=new Set();
  if(day)for(const c of data.routineChecks||[]){
    if(c.day<=day)currentCycle.add(c.routineId+'|'+c.cycle);
  }
  const entry=r=>{
    const done=day && currentCycle.has(r.id+'|'+RoutineTime.cycleStart(r.frequency,day));
    const status=day?(done?routineDone[r.frequency]:routinePeriod[r.frequency]):routineFreq[r.frequency];
    return navAnchor(workspaceHref(r.boardId,r.id),'routineOpen',r.id,'routinePeek','<span class="routinePeekGlyph">'+icon(done?'check':'routine')+'</span><span><strong>'+esc(r.title)+'</strong><small>'+esc(board(r.boardId).name)+' · '+esc(status)+'</small></span>'+icon('right'));
  };
  const problem=day?'':'<div class="homeRoutineClock"><p role="status">O dia da conta está indisponível. Os ciclos poderão ser consultados quando a data for confirmada.</p>'+btn('homeClockRetry','Tentar confirmar a data','ghost')+'</div>';
  return '<section id="routineOverviewSlot" data-clock="'+mode+'" class="routineOverview" aria-label="Rotinas"><div class="sectionHead"><h2>Rotinas</h2></div>'+problem+'<div class="routinePeekList">'+rows.slice(0,4).map(entry).join('')+'</div>'+(rows.length>4?'<details class="routineOverviewMore"><summary>Outras rotinas ('+(rows.length-4)+')</summary><div class="routinePeekList">'+rows.slice(4).map(entry).join('')+'</div></details>':'')+'</section>';
}


let routinePointer = null;
document.addEventListener('click', event=>{
  const control=event.target.closest?.('[data-a="routineMark"],[data-a="routineUndo"]');
  if(!control||event.detail===0)return;
  const stamp=performance.now(), id=control.dataset.id;
  const repeated=routinePointer&&routinePointer.id===id&&stamp-routinePointer.stamp<500&&Math.abs(event.clientX-routinePointer.x)<5&&Math.abs(event.clientY-routinePointer.y)<5;
  if(repeated){event.preventDefault();event.stopImmediatePropagation();return;}
  routinePointer={id,x:event.clientX,y:event.clientY,stamp};
},true);
const routinePending = new Set();
let routineHistoryPage = null;
let routineReadGeneration = 0;
function routineFocus(id, action) {
  const card = Array.from(page.querySelectorAll('.routineCard')).find(node=>node.dataset.routineId===id);
  if(!card)return;
  const group=card.closest('details');
  if(group)group.open=true;
  const target=action?card.querySelector('[data-a="'+action+'"]'):card.querySelector('h3');
  if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});}
}
function refreshRoutineParts() {
  if(view.type==='board') {
    const section=page.querySelector('.routineSection');if(!section)return;
    if(routinesIn(view.boardId).length)page.querySelector('.boardEmptyGuide')?.remove();
    const active=document.activeElement, activeInside=Boolean(frameElement.getClientRects().length)&&section.contains(active);
    const focusId=activeInside?active.closest('.routineCard')?.dataset.routineId:null;
    const keepArchive=section.querySelector('.routineArchiveGroup')?.open, keepPause=section.querySelector('.routinePauseGroup')?.open;
    const html=routineSection(view.boardId);
    const wrapper=document.createElement('div');wrapper.innerHTML=html;
    const replacement=wrapper.firstElementChild;
    if(keepArchive&&replacement.querySelector('.routineArchiveGroup'))replacement.querySelector('.routineArchiveGroup').open=true;
    if(keepPause===false&&replacement.querySelector('.routinePauseGroup'))replacement.querySelector('.routinePauseGroup').open=false;
    section.replaceWith(replacement);
    if(activeInside){
      const next=active.dataset?.a && matchFocus(active.dataset.a,active.dataset.id);
      if(next)next.focus({preventScroll:true});
      else if(focusId)routineFocus(focusId);
      else replacement.querySelector('h2')?.focus({preventScroll:true});
    }
  }else if(view.type==='home'){
    const slot=page.querySelector('#routineOverviewSlot');if(!slot)return;
    const active=document.activeElement, inside=slot.contains(active);
    const expanded=slot.querySelector('details')?.open;
    slot.outerHTML=routineOverview();
    const details=page.querySelector('#routineOverviewSlot details');
    if(details&&expanded)details.open=true;
    if(inside)(matchFocus(active.dataset?.a,active.dataset?.id)||details?.querySelector('summary')||page.querySelector('h1'))?.focus({preventScroll:true});
  }
}
async function reloadRoutineData() {
  const owner=pilotOwner,token=++routineReadGeneration,snap=await store.load();
  if(token!==routineReadGeneration||!routineOwned(owner))return;
  data.routines=snap.routines;
  data.routineChecks=snap.routineChecks;
}
// As propostas vivem apenas neste frame e nesta sessão. Conferir é sempre uma leitura.
const routineProposals=new Map();
const routineReadVersions=new WeakMap();
const routineOwned=owner=>Boolean(owner && !pilotLocked && pilotOwner===owner && frameElement?.isConnected && frameElement.dataset.owner===owner);
function routineScope(node=modal.firstElementChild){
  const owner=pilotOwner,source=view;
  return {owner,live:()=>routineOwned(owner) && view===source && modal.open && modal.firstElementChild===node &&
      Boolean(frameElement.getClientRects().length)};
}
function routineProposalList(boardId){
  const rows=[...routineProposals.values()].filter(p=>p.boardId===boardId&&p.owner===pilotOwner&&p.state!=='sending');
  return rows.map(p=>btn('routineReviewSend',(p.state==='draft'?'Retomar rascunho':'Conferir envio')+' · '+(p.title||'Rotina sem título'),'ghost routineReceipt',p.key)).join('');
}
async function afterRoutineWrite(row,scope,message){
  if(!routineOwned(scope.owner))return;
  const id=row.id;
  // Uma falha na releitura não invalida um recibo já confirmado.
  try{await reloadRoutineData()}catch(error){
    if(!routineOwned(scope.owner))return;
    const at=data.routines.findIndex(r=>r.id===id);
    if(at<0)data.routines.push(row);
    else if(data.routines[at].rev<=row.rev)data.routines[at]=row;
    message+=' Não foi possível atualizar os outros registros.';
  }
  if(!routineOwned(scope.owner))return;
  const live=scope.live();
  if(live)closeSheet();
  refreshRoutineParts();
  if(live){routineFocus(id);notice(message,'success')}
}
function routineReviewSend(p, message=''){
  if(!p||!routineOwned(p.owner)||routineProposals.get(p.key)!==p||p.state==='sending')return;
  if(p.state==='draft'){routineEditor(p.boardId,p.original,p);return}
  const check=p.kind==='check', verb=check?(p.done?'Marcar como feita':'Desfazer realização'):(p.original?'Renomear rotina':'Criar rotina');
  const detail=check?RoutineTime.label(p.frequency,p.cycle):routineFreq[p.frequency];
  const actions=(p.state==='editable'?btn('routineResumeDraft','Rever e editar','primary',p.key):
     btn('routineInspect','Conferir na conta','primary',p.key))+
     btn('routineForget','Descartar proposta local','ghost',p.key)+btn('close','Fechar','ghost');
  openSheet('<div class="sheet routineReviewSheet">'+formContext('routine',[board(p.boardId)?.name||'Quadro'])+
    '<h2 id="sheetTitle" class="sheetTitle">Conferir envio</h2><p class="wrap"><strong>'+esc(p.title)+'</strong></p><p>'+esc(verb)+' · '+esc(detail)+'</p>'+
    '<p role="status" class="wrap">'+esc(message||p.message||'O envio ainda não foi confirmado.')+'</p>'+
    '<p class="routineHelp">A proposta fica nesta aba até sair da conta ou recarregar. Descartá-la mantém qualquer alteração já recebida pela conta.</p><div class="actions">'+actions+'</div></div>',null,'button');
}
async function inspectRoutineProposal(p){
  const scope=routineScope();
  try{
    const current=await pilotDB.readRoutineBook();
    if(!scope.live()||routineProposals.get(p.key)!==p)return;
    ++routineReadGeneration;
    data.routines=current.routines;data.routineChecks=current.routineChecks;
    for(const row of current.routines)routineReadVersions.set(row,current.version);
    const row=routineBy(p.id);
    if(p.kind==='check'){
      const recorded=current.routineChecks.some(c=>c.routineId===p.id&&c.cycle===p.cycle);
      const day=await pilotSyncDay(true).catch(()=>null);
      if(!scope.live()||routineProposals.get(p.key)!==p)return;
      const changed=current.version!==p.version?'O caderno mudou desde o envio. ':'';
      const message=!row||row.boardId!==p.boardId?'A rotina foi removida.':
        !day?'Data da conta indisponível. Consulte o histórico e confira de novo ao reconectar.':
        RoutineTime.cycleStart(row.frequency,day)!==p.cycle?'O ciclo mudou. Confira o histórico do período anterior.':
        RoutineTime.stateOn(row,day)!=='active'?'A rotina está pausada ou arquivada. Seu histórico foi preservado.':
        (recorded?'O ciclo está marcado.':'O ciclo está sem registro.')+' Você pode decidir pelo cartão atualizado.';
      if(!day&&row){routineReviewSend(p,message);return}
      routineProposals.delete(p.key);closeSheet();refreshRoutineParts();
      routineFocus(p.id);notice(changed+message+' Esta conferência não enviou alterações.');return;
    }
    if(row?.boardId===p.boardId&&row.title===p.title&&row.frequency===p.frequency){
      routineProposals.delete(p.key);closeSheet();refreshRoutineParts();routineFocus(p.id);
      notice('O nome e a frequência já constam na conta.');return;
    }
    const unchanged=current.version===p.version && (p.original?row?.boardId===p.boardId&&row.rev===p.original.rev:!row);
    p.state=unchanged?'editable':'uncertain';
    p.message=unchanged?'A proposta ainda não consta na conta. Você pode rever os campos e salvar.':
      'O caderno mudou. Seu texto continua acima para consulta. Confira o registro atual antes de iniciar outra edição.';
    routineReviewSend(p);
  }catch(error){if(scope.live())routineReviewSend(p,'A conferência ficou pendente. '+displayError(error))}
}
function routineEditor(boardId,r,previous) {
  const p=previous||{key:crypto.randomUUID(),id:r?.id||crypto.randomUUID(),original:r,owner:pilotOwner,boardId,kind:'entry',title:r?.title||'',frequency:r?.frequency||'weekly',state:'draft'};
  const old=Boolean(r);
  const frequency=p.frequency;
  const options=Object.keys(routineFreq).map(key=>'<option value="'+key+'"'+(key===frequency?' selected':'')+'>'+routineFreq[key]+'</option>').join('');
  const selector=old?'<p class="routineFixedFrequency">'+icon('routine')+routineFreq[frequency]+' · '+routineHint[frequency]+'</p>':
    '<label class="field">Frequência<select name="frequency" aria-describedby="routineFrequencyHelp">'+options+'</select></label><p id="routineFrequencyHelp" class="routineHelp">'+routineHint[frequency]+'</p>';
  const html='<form class="entryForm routineForm" novalidate>'+formContext('routine',[board(boardId).name])+'<h2 class="sheetTitle" id="sheetTitle">'+(old?'Renomear rotina':'Nova rotina')+'</h2>'+field('Título','title',p.title,'text','autocomplete="off" placeholder="Ex.: Limpar o quarto"')+selector+
    '<div role="alert" id="formError" class="alert"></div><div class="actions">'+btn('close','Cancelar','ghost')+'<button type="submit" class="primary">'+(old?'Salvar alterações':'Criar rotina')+'</button></div></form>';
  openSheet(html,async v=>{
    const title=v.title.trim();if(!title)entryError('title','Dê um título à rotina.');
    const scope=routineScope(),form=modal.firstElementChild;
    Object.assign(p,{title,frequency:v.frequency||frequency,state:'sending',version:p.version??pilotDB.version});
    routineProposals.set(p.key,p);
    form.dataset.routineSending='true';form.elements.title.readOnly=true;
    const discard=form.querySelector('[data-a=routineForget]');if(discard)discard.hidden=true;
    if(form.elements.frequency)form.elements.frequency.disabled=true;
    form.querySelector('[data-a=close]').textContent='Fechar e manter envio';
    form.querySelector('#formError').textContent='Salvando na conta…';
    let saved;
    try{
      const day=old?null:await pilotSyncDay(true);
      if(!routineOwned(p.owner))return;
      saved=await store.saveRoutine({id:p.id,boardId,title,frequency:p.frequency},r?.rev||0,day,p.version);
    }catch(error){
      if(!routineOwned(p.owner))return;
      p.state='uncertain';p.message='Confira se a conta recebeu esta proposta. '+displayError(error);
      if(scope.live())routineReviewSend(p);
      refreshRoutineParts();return;
    }
    routineProposals.delete(p.key);
    await afterRoutineWrite(saved,scope,old?'Nome da rotina atualizado.':'Rotina criada.');
  },'#first',!old);
  const form=modal.firstElementChild;
  function remember(){
    if(p.state==='sending')return;
    p.title=form.elements.title.value;p.frequency=form.elements.frequency?.value||frequency;
    p.state='draft';routineProposals.set(p.key,p);
    form.querySelector('[data-a=close]').textContent='Guardar na aba e fechar';
    if(!form.querySelector('.routineDraftHelp'))form.querySelector('.actions').insertAdjacentHTML('beforebegin','<p class="routineHelp routineDraftHelp">Este rascunho fica nesta aba até você recarregar ou sair da conta.</p>');
    if(!form.querySelector('[data-a=routineForget]'))form.querySelector('.actions').insertAdjacentHTML('afterbegin',btn('routineForget','Descartar rascunho','ghost',p.key));
  }
  form.addEventListener('input',remember);form.addEventListener('change',remember);
  if(previous)remember();
}
modal.addEventListener('change', e=>{
  if(e.target.matches('.routineForm [name=frequency]'))modal.querySelector('#routineFrequencyHelp').textContent=routineHint[e.target.value];
});
function routineManage(r,focus='button') {
  const day=routineAccountDay(),state=day?RoutineTime.stateOn(r,day):null;
  const choice=(a,label)=>btn(a,label,'result',r.id);
  const options=choice('routineRename','Renomear rotina')+(!state?'':state==='archived'?choice('routineRestore','Reativar rotina'):(state==='active'?choice('routinePause','Pausar rotina'):choice('routineResume','Retomar rotina'))+choice('routineArchive','Arquivar rotina'));
  openSheet('<div class="sheet routineManageSheet" data-routine-id="'+esc(r.id)+'">'+formContext('routine',[board(r.boardId).name,r.title])+'<h2 class="sheetTitle" id="sheetTitle">Gerenciar rotina</h2><div class="results">'+options+'</div>'+(!day?routineClockWarning():'')+'<div class="alert" id="formError" role="alert"></div><div class="actions">'+btn('close','Fechar','ghost')+'</div></div>',null,focus);
}
function routineConfirmArchive(r) {
  formSheet('Arquivar rotina','<p class="wrap">Arquivar “'+esc(r.title)+'”? Você poderá consultar o histórico e reativar a rotina em '+esc(board(r.boardId).name)+'.</p>','Arquivar rotina',async()=>{
    const scope=routineScope(),day=await pilotSyncDay(true);
    if(!routineOwned(scope.owner))return;
    const saved=await store.setRoutineState(r.id,'archived',r.rev,day);
    await afterRoutineWrite(saved,scope,'Rotina arquivada.');
  });
}
function routineHistory(r,offset=0,focus='#routinePageLabel') {
  const size=8,day=routineAccountDay();
  // Sem referência civil, paginar somente as datas explicitamente gravadas.
  const records=routineRecords(r.id).sort((a,b)=>b.day.localeCompare(a.day));
  const h=day?RoutineTime.history(r,recordedCycles(r.id,day),{asOf:day,limit:size,offset}):null;
  const total=h?h.totalCycles:records.length;
  if(offset>0&&offset>=total)return routineHistory(r,0,focus);
  const rows=h?h.cycles.map(w=>{
    const label=routineStatus[w.status]+(w.current&&w.status!=='open'?' · Ciclo atual':'');
    const check=w.done&&records.find(c=>c.cycle===w.start&&c.day<=day);
    return '<li data-status="'+w.status+'"><span class="historyStamp" aria-hidden="true">'+routineMarks[w.status]+'</span><span class="historyPeriod"><strong>'+esc(routineWindowLabel(r,w))+'</strong><small>'+esc(label)+'</small></span>'+(check?'<span class="routineRecorded">Realizada em '+esc(routineDayLabel(check.day,{day:'2-digit',month:'2-digit',year:'numeric'}))+'</span>':'')+'</li>';
  }).join(''):records.slice(offset,offset+size).map(c=>'<li><span class="historyStamp" aria-hidden="true">✓</span><span class="historyPeriod">Realizada em <time datetime="'+esc(c.day)+'">'+esc(routineDayLabel(c.day,{day:'2-digit',month:'2-digit',year:'numeric'}))+'</time></span></li>').join('');
  const buttons=(offset>0?btn('routineNewer','Mais recentes','ghost',r.id,'back'):'')+(offset+size<total?btn('routineOlder','Mais antigos','ghost',r.id,'right'):'');
  const pageLabel=total?(day?'Ciclos ':'Registros ')+(offset+1)+'–'+Math.min(offset+size,total)+' de '+total:(day?'Sem ciclos neste período':'Nenhuma realização registrada.');
  const html='<div class="sheet routineHistorySheet" data-routine-history-clock="'+(day?'confirmed':'unavailable')+'">'+formContext('routine',[board(r.boardId).name,r.title])+'<h2 id="sheetTitle" class="sheetTitle">Histórico</h2>'+(!day?routineClockWarning():'')+'<p class="routineHelp" tabindex="-1" id="routinePageLabel" role="status">'+pageLabel+'</p><ol class="routineHistoryList">'+rows+'</ol><div class="routineHistoryNav">'+buttons+'</div><div class="actions">'+btn('close','Fechar','primary')+'</div></div>';
  openSheet(html,null,focus,true);
  routineHistoryPage={id:r.id,offset,size,day};
}
function refreshRoutineClockViews(){
  if(!ready||pilotLocked)return;
  const openerAction=opener?.dataset.a,openerId=opener?.dataset.id;
  const history=modal.open&&modal.querySelector('.routineHistorySheet')&&routineHistoryPage;
  const management=modal.open&&modal.querySelector('.routineManageSheet')?.dataset.routineId;
  const action=document.activeElement?.dataset.a;
  refreshCalendarClock();
  refreshDatedTasks();
  refreshRoutineParts();
  if(view.type==='review'){
    if(modal.open){
      const summary=page.querySelector('.reviewRoutines');
      if(summary)summary.outerHTML=reviewRoutines(reviewProjection());
    }else refreshReviewDay();
  }
  if(history||management){
    const r=routineBy(history?history.id:management);
    if(!r){closeSheet();(page.querySelector('#routineHeading,#reviewRoutinesTitle')||page.querySelector('h1'))?.focus({preventScroll:true});return;}
    const keep=action&&action!=='routineClockRetry'?'[data-a="'+CSS.escape(action)+'"]':null;
    if(history)routineHistory(r,history.day===routineAccountDay()?history.offset:0,keep||'#routinePageLabel');
    else routineManage(r,keep||'button');
    if(openerAction)opener=matchFocus(openerAction,openerId,page)||opener;
  }
}
function refreshDatedTasks(){
  if(view.type==='board' && view.taskDay!==routineAccountDay() && ['today','next','previous'].includes(optionsFor(view.boardId).due)){
    const active=document.activeElement,area=page.querySelector('.taskResults');
    const restore=area?.contains(active);
    refreshTaskProjection();
    if(restore)(matchFocus(active.dataset.a,active.dataset.id)||$('#taskPanelHeading'))?.focus({preventScroll:true});
  }
}
function routineBackgroundRefresh(){
  if(!pilotIdle())return;
  refreshDatedTasks();
  refreshRoutineParts();
}
window.addEventListener('routine-day-change',({detail})=>{
 if(view.type==='focus' && ready && !pilotLocked){
   const active=choiceFocusHere()?document.activeElement:null,check=visitPickerCheck();
   if(check&&!modal.open&&detail?.day===dayChoices.day&&detail.day>detail.previous&&
     active?.matches('#dayFocusContent .dayDueSection a[data-a="lookupOpen"]')){
     // Só a posição do item realmente focado atravessa a leitura. A linha deixa
     // de ser um link do dia anterior; todos os prazos são reprojetados já.
     check.due={node:active,id:active.dataset.id};
     active.tabIndex=0;active.setAttribute('role','link');active.setAttribute('aria-disabled','true');
     for(const attr of ['href','target','data-a','data-id'])active.removeAttribute(attr);
     active.textContent='Atualizando prazo…';
     for(const other of [...active.parentElement.children])if(other!==active)other.remove();
   }
   render();
   if(active&&!active.isConnected){
     const target=(active.id&&document.getElementById(active.id))||matchFocus(active.dataset.a,active.dataset.id);
     target?.focus({preventScroll:true});
   }
 }else routineBackgroundRefresh();
});
window.addEventListener('focus',routineBackgroundRefresh);
document.addEventListener('visibilitychange',routineBackgroundRefresh);
modal.addEventListener('close',()=>{
  if(modal.open)return;
  const history=routineHistoryPage;
  routineHistoryPage=null;
  routineBackgroundRefresh();
  // Escape pode fechar a folha depois de o cartão original ter sido substituído.
  if(history && routineBy(history.id)?.boardId===view.boardId){
    const action=view.type==='review'?'reviewHistory':'routineHistory';
    matchFocus(action,history.id,page)?.focus({preventScroll:true});
  }
});
// A confirmação pertence à interação que a iniciou. Voltar à aba ou reconstruir
// o cartão enquanto a escrita está pendente não reapresenta o efeito.
async function performRoutineCheck(r,el,done,day) {
  const origin=view, epoch=localInteractionEpoch, cycle=el.dataset.cycle;
  if(!el.isConnected || origin.type!=='board' || origin.boardId!==r.boardId)return;
  if(cycle!==RoutineTime.cycleStart(r.frequency,day)){
    await reloadRoutineData();refreshRoutineParts();
    if(view===origin && !modal.open){routineFocus(r.id);notice('O período mudou. Confira o ciclo atual antes de marcar.')}
    return;
  }
  const owner=pilotOwner,version=Number(el.dataset.version);
  const checkId=routineRecords(r.id).find(c=>c.cycle===cycle)?.id||null;
  let result;
  try{
    result=await store.setRoutineCheck(r.id,cycle,day,done,{reportMutation:true,version,board:r.boardId,routineRev:r.rev,checkId});
  }catch(error){
    if(!routineOwned(owner))return;
    if(error.code!=='network'&&error.code!=='conflict')throw error;
    const key=crypto.randomUUID();
    routineProposals.set(key,{key,owner,id:r.id,boardId:r.boardId,title:r.title,frequency:r.frequency,kind:'check',cycle,done,version,state:'uncertain',
      message:'Confira o que está salvo neste ciclo. A marcação não será reenviada ao reconectar.'});
    refreshRoutineParts();
    if(view===origin&&!modal.open)notice('Confira o envio na seção Rotinas. Nenhuma nova tentativa será feita automaticamente.');
    return;
  }
  if(!routineOwned(owner))return;
  await reloadRoutineData();
  const sameAction=view===origin && el.isConnected && !modal.open && !document.hidden && document.hasFocus() && epoch===localInteractionEpoch;
  refreshRoutineParts();
  if(!sameAction)return;
  const updated=routineBy(r.id), current=updated && routineCurrent(updated);
  if(!current || current.start!==cycle || current.done!==done || routineState(updated)!=='active')return;
  routineFocus(r.id,done?'routineUndo':'routineMark');
  const message=done?(result.changed?'Realização registrada.':'Este ciclo já estava marcado.'):(result.changed?'Realização desfeita.':'Este ciclo já estava sem registro.');
  notice(message,'success');
  if(!done || !result.changed || !data.routineChecks.some(check=>check.id===result.record.id))return;
  const card=page.querySelector('.routineCard[data-routine-id="'+CSS.escape(r.id)+'"]');
  const glyph=card?.querySelector('li[data-current="true"][data-status="done"][data-cycle="'+cycle+'"] .routineCycleGlyph');
  if(glyph && typeof playLocalMotion==='function'){
    playLocalMotion(glyph,[{transform:'scale(.86)'},{transform:'scale(1.16)',offset:.55},{transform:'scale(1)'}],{duration:160,easing:'ease-out'});
  }
}
async function routineAction(a,id,el) {
  if(['routineReviewSend','routineInspect','routineForget','routineResumeDraft'].includes(a)){
    const p=routineProposals.get(id);
    if(!p||!routineOwned(p.owner)||p.state==='sending')return;
    if(a==='routineForget'){routineProposals.delete(id);closeSheet();refreshRoutineParts();notice('Proposta local descartada. O que já foi salvo permanece na conta.');return}
    if(a==='routineInspect'){el.disabled=true;await inspectRoutineProposal(p);return}
    if(a==='routineResumeDraft'&&p.state==='editable'){p.state='draft';routineEditor(p.boardId,p.original,p);return}
    routineReviewSend(p);return;
  }
  if(a==='routineClockRetry'){
    el.disabled=true;
    try{await pilotSyncDay(true);}
    catch{
      const status=el.closest('.homeRoutineClock')?.querySelector('[role=status]');
      if(status)status.textContent='Data da conta indisponível. Tente novamente em instantes.';
    }
    finally{if(el.isConnected){el.disabled=false;el.focus({preventScroll:true});}}
    return;
  }
  if(a==='routineJump'){const h=page.querySelector('#routineHeading');h?.focus();return;}
  if(a==='routineNew'){if(board(id))routineEditor(id);return;}
  const r=routineBy(id);if(!r)return;
  if(a==='routineOpen'){await visitEditor(workspaceHref(r.boardId,id),'push');return;}
  if(a==='routineHistory'){routineHistory(r);return;}
  if(a==='routineOlder'||a==='routineNewer'){
    const p=routineHistoryPage;
    if(p?.id===id)routineHistory(r,Math.max(0,p.offset+(a==='routineOlder'?p.size:-p.size)));
    return;
  }
  if(a==='routineManage'){routineManage(r);return;}
  if(a==='routineRename'){routineEditor(r.boardId,r);return;}
  if(a==='routineArchive'){routineConfirmArchive(r);return;}
  if(routinePending.has(id))return;
  const scope=routineScope(),origin=view;
  routinePending.add(id);el.disabled=true;
  try {
    const d=await pilotSyncDay(true);if(!routineOwned(scope.owner))return;let message,saved;
    if(a==='routineMark'||a==='routineUndo'){
      await performRoutineCheck(r,el,a==='routineMark',d);
      return;
    }else{
      const state={routinePause:'paused',routineResume:'active',routineRestore:'active'}[a];
      if(!state)return;
      saved=await store.setRoutineState(id,state,r.rev,d);
      message=state==='paused'?'Rotina pausada.':'Rotina ativa.';
    }
    await afterRoutineWrite(saved,scope,message);
  } catch(error) {
    if(!routineOwned(scope.owner))return;
    if(scope.live()){
      const box=modal.querySelector('#formError');if(box)box.textContent=displayError(error);
    }else if(!modal.open&&view===origin)notice(displayError(error));
    if(error.code==='conflict'){await reloadRoutineData();if(routineOwned(scope.owner))refreshRoutineParts()}
  } finally {routinePending.delete(id);if(el.isConnected)el.disabled=false;}
}

function editorExtras(){const i=item(draft?.id);return i?.type==='note'&&i.boardId===draft?.boardId&&!draft?.conflict?linksFor(i)+itemTools(i):''}
const mdLabels={bold:'Negrito',italic:'Itálico',heading:'Seção',list:'Lista',checklist:'Checklist'};
const mdPaths={
  heading:'M3 4v12 M12 4v12 M3 10h9 M15 9h2v7 M15.5 16h3',
  list:'M7.5 5h10 M7.5 10h10 M7.5 15h10 M3 5h.2 M3 10h.2 M3 15h.2',
  checklist:'M2 3.5h4v4H2z M2 12h4v4H2z M9 5.5h8 M9 14h8'
};
function mdToolbar(){
  return Object.entries(mdLabels).map(([key,label],index)=>{
    const glyph=mdPaths[key]?'<svg class="mdMini" aria-hidden="true" viewBox="0 0 20 20"><path d="'+mdPaths[key]+'"/></svg>':'<span class="mdGlyph '+(key==='italic'?'i':'')+'" aria-hidden="true">'+(key==='bold'?'B':'I')+'</span>';
    return '<button type="button" data-md-format="'+key+'" title="'+label+'" aria-label="'+label+'" tabindex="'+(index?-1:0)+'">'+glyph+'</button>';
  }).join('');
}
// O parser emite somente tags constantes; cada trecho do documento passa por esc().
function mdInline(source){
  const out=[], stack=[];
  for(const token of source.matchAll(/\*+|[^*]+/g)){
    const part=token[0];
    if(part[0]!=='*'){out.push(esc(part));continue}
    const prev=source[token.index-1], next=source[token.index+part.length];
    let count=part.length;
    if(count>3){out.push(part);continue}
    if(prev&&!/\s/.test(prev)){
      while(stack.length&&count>=stack[stack.length-1].size){
        const top=stack.pop();
        out[top.pos]='<'+top.tag+'>';
        out.push('</'+top.tag+'>');count-=top.size;
      }
    }
    if(count&&next&&!/\s/.test(next)){
      for(const size of [2,1]){
        if(count>=size&&!stack.some(open=>open.size===size)){
          stack.push({size,tag:size===2?'strong':'em',pos:out.length});
          out.push('*'.repeat(size));count-=size;
        }
      }
    }
    if(count)out.push('*'.repeat(count));
  }
  return out.join('');
}
function mdRead(source,headingOffset=0){
  if(!source.trim())return '<p class="mdBlank">O texto da nota aparece aqui quando você começar a escrever.</p>';
  const out=[];let block='';
  function close(){if(block)out.push(block==='p'?'</p>':'</ul>');block=''}
  function start(kind){
    if(kind===block)return false;
    close();block=kind;
    out.push(kind==='p'?'<p>':kind==='checks'?'<ul class="mdChecks">':'<ul>');return true;
  }
  for(const line of source.split(/\r\n?|\n/)){
    if(!line.trim()){close();continue}
    const heading=/^(#{1,6})\s+(.*)$/.exec(line);
    if(heading){close();const tag='h'+Math.min(6,heading[1].length+headingOffset);out.push('<'+tag+'>'+mdInline(heading[2])+'</'+tag+'>');continue}
    const task=/^[-*] \[([ xX])\](?:\s+(.*)|$)/.exec(line);
    if(task){
      start('checks');const done=task[1].toLowerCase()==='x';
      out.push('<li data-checked="'+done+'"><span class="mdCheck" role="img" aria-label="'+(done?'Concluído':'Pendente')+'">'+(done?'☑':'☐')+'</span><span>'+mdInline(task[2]||'')+'</span></li>');continue;
    }
    const list=/^[-*]\s+(.*)$/.exec(line);
    if(list){start('list');out.push('<li>'+mdInline(list[1])+'</li>');continue}
    if(!start('p'))out.push('<br>');
    out.push(mdInline(line));
  }
  close();return out.join('');
}
function editPage(){
  const reading=draft.mdMode==='preview';
  const tab=(key,label)=>{
    const preview=key==='preview',selected=preview===reading,id=preview?'Preview':'Write';
    return '<button type="button" id="md'+id+'Tab" role="tab" aria-controls="md'+id+'Panel" aria-selected="'+selected+'" tabindex="'+(selected?0:-1)+'" data-md-mode="'+key+'">'+label+'</button>';
  };
  const state=draft.conflict||draft.mdSaveError||draft.awaitingTextSave?'Alterações pendentes':draft.dirty?'Salvando…':draft.rev?'Salvo na conta':'Nota em branco';
  return '<div class="editor"><h1 id="noteEditorHeading" class="sr" tabindex="-1" '+(reading?'hidden':'')+'>Editor de nota · '+esc(board(draft.boardId).name)+'</h1><div class="meta">'+btn('back','Voltar','ghost','','back')+'<span class="truncate">'+esc(board(draft.boardId).name)+'</span><span class="status" id="status" role="status" aria-atomic="true" data-tone="'+noteTone(state)+'">'+state+'</span></div>'+
    '<div class="alert" id="saveError" role="alert">'+(draft.mdSaveError?mdErrorMarkup(draft.mdSaveError):draft.awaitingTextSave?pinTextChoice(draft.id):'')+'</div>'+
    '<label class="sr" for="nt" '+(reading?'hidden':'')+'>Título da nota</label><input id="nt" class="noteTitle" placeholder="Título da nota" '+(reading?'readonly hidden ':'')+'value="'+esc(draft.title)+'">'+
    '<h1 id="noteReadingTitle" class="noteTitle" tabindex="-1" '+(reading?'':'hidden')+'>'+esc(reviewNoteTitle(draft))+'</h1><hr>'+
    '<div class="mdStrip"><div class="mdModes" role="tablist" aria-label="Modo da nota">'+tab('write','Escrever')+tab('preview','Visualizar')+'</div>'+
    '<div id="mdTools" class="mdTools" role="toolbar" aria-label="Formatação Markdown" '+(reading?'hidden':'')+'>'+mdToolbar()+'</div></div>'+
    '<div role="tabpanel" id="mdWritePanel" aria-labelledby="mdWriteTab" '+(reading?'hidden':'')+'><label class="sr" for="nb">Texto da nota</label><textarea id="nb" placeholder="Comece a escrever…">\n'+esc(draft.body)+'</textarea></div>'+
    '<div role="tabpanel" id="mdPreviewPanel" aria-labelledby="mdPreviewTab" tabindex="0" '+(reading?'':'hidden')+'><article id="mdPreview" class="mdPreview" aria-label="Nota formatada">'+(reading?mdRead(draft.body,1):'')+'</article></div>'+
    '<div id="editorExtras" class="editorExtras">'+editorExtras()+'</div></div>';
}
function pinTextChoice(id){return 'Fixação conferida. '+btn('retry','Salvar texto','ghost',id)}
function mdErrorMarkup(error){
  const pending=error.code==='unconfirmed',conflicted=['conflict','unresolved'].includes(error.code);
  const compared=error.observedNote;
  const comparison=conflicted && compared?'<details class="noteConflict"><summary>Conferir versão da conta</summary>'+
    (compared.note?'<p>'+esc(compared.board)+' · revisão '+compared.note.rev+'</p><strong>'+esc(nameOf(compared.note))+'</strong><pre>'+
      esc(compared.note.body)+'</pre>':'<p>Esta nota não estava disponível na última conferência.</p>')+'</details>':'';
  return esc(displayError(error))+(pending||error.code==='unsent'?' Seu texto permanece nesta aba.':'')+comparison+' '+
    (conflicted?btn('copyDraft','Salvar minha versão como nova nota','ghost'):
      btn('retry',pending?'Conferir gravação':'Tentar novamente','ghost'));
}
function mdRange(area){
  return {start:area.selectionStart,end:area.selectionEnd,dir:area.selectionDirection,scroll:area.scrollTop,hscroll:area.scrollLeft};
}
function mdMode(mode,keyboard=false){
  const area=$('#nb'), preview=mode==='preview', prior=draft.mdMode==='preview';
  if(preview&&!prior)draft.mdRange=mdRange(area);
  draft.mdMode=mode;
  $('#mdWritePanel').hidden=preview;$('#mdPreviewPanel').hidden=!preview;$('#mdTools').hidden=preview;
  const title=$('#nt'),readingTitle=$('#noteReadingTitle');
  title.hidden=preview;title.readOnly=preview;title.labels[0].hidden=preview;
  $('#noteEditorHeading').hidden=preview;readingTitle.hidden=!preview;
  if(preview)readingTitle.textContent=title.value.trim()||'Nota sem título';
  syncNoteCopyControls();
  for(const b of page.querySelectorAll('[data-md-mode]')){
    const selected=b.dataset.mdMode===mode;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;
  }
  if(preview)$('#mdPreview').innerHTML=mdRead(area.value,1);
  if(!preview&&draft.mdRange){
    const r=draft.mdRange;area.setSelectionRange(r.start,r.end,r.dir);area.scrollTop=r.scroll;area.scrollLeft=r.hscroll;
  }
  if(keyboard||preview)$(preview?'#mdPreviewTab':'#mdWriteTab').focus({preventScroll:true});
  else area.focus({preventScroll:true});
}
function mdLines(text,start,end){
  const first=start===0?0:text.lastIndexOf('\n',start-1)+1;
  const lastChar=end>start?end-1:end;
  const next=text.indexOf('\n',lastChar);
  const last=next===-1?text.length:next;
  let pos=first;
  return text.slice(first,last).split('\n').map(line=>{
    const row={pos,line};pos+=line.length+1;return row;
  });
}
function mdEdit(area,edits,start,end,dir){
  if(!edits.length)return;
  edits.sort((a,b)=>a.at-b.at);
  const text=area.value, from=edits[0].at, last=edits[edits.length-1], to=last.at+last.remove;
  let cursor=from;const parts=[];
  for(const edit of edits){
    parts.push(text.slice(cursor,edit.at),edit.insert);cursor=edit.at+edit.remove;
  }
  parts.push(text.slice(cursor,to));const result=parts.join(''),scroll=area.scrollTop;
  // Mantém a formatação no histórico de desfazer quando o navegador oferece suporte.
  area.focus({preventScroll:true});area.setSelectionRange(from,to);
  let inserted=false;
  try{inserted=document.execCommand('insertText',false,result)}catch{}
  if(!inserted){area.setRangeText(result,from,to,'end');area.dispatchEvent(new Event('input',{bubbles:true}))}
  area.setSelectionRange(start,end,dir);area.scrollTop=scroll;
}
function mdFormat(kind){
  const area=$('#nb');if(!area||area.readOnly||$('#mdWritePanel').hidden)return;
  const value=area.value,r=mdRange(area),{start,end}=r, edits=[];
  const rows=mdLines(value,start,end);
  const remove=(at,size)=>({at,remove:size,insert:''});
  function map(pos,inside){
    let delta=0;
    for(const edit of edits){
      if(pos<edit.at)break;
      if(pos===edit.at){
        if(!edit.remove){if(edit.inside===inside||edit.block)delta+=edit.insert.length;continue}
        return edit.at+delta+(edit.block?edit.insert.length:0);
      }
      if(pos<edit.at+edit.remove)return edit.at+delta+edit.insert.length;
      delta+=edit.insert.length-edit.remove;
    }
    return pos+delta;
  }
  if(kind==='bold'||kind==='italic'){
    const mark=kind==='bold'?'**':'*', n=mark.length;
    if(start===end){
      if(start>=n&&value.slice(start-n,start)===mark&&value.slice(start,start+n)===mark){
        mdEdit(area,[remove(start-n,2*n)],start-n,start-n,r.dir);return;
      }
      mdEdit(area,[{at:start,remove:0,insert:mark+mark}],start+n,start+n,r.dir);return;
    }
    const ranges=[];
    for(const {pos,line} of rows){
      let lo=Math.max(start,pos),hi=Math.min(end,pos+line.length);
      // Espaços externos ficam fora dos delimitadores, inclusive na seleção de um parágrafo.
      while(lo<hi&&/\s/.test(value[lo]))lo++;
      while(hi>lo&&/\s/.test(value[hi-1]))hi--;
      if(lo===hi)continue;
      function runSize(at,step){
        let length=0;
        while(length<4&&at>=pos&&at<pos+line.length&&value[at]==='*'){length++;at+=step}
        return length;
      }
      const matches=count=>count===n||count===3;
      const left=matches(runSize(lo-1,-1))?lo-n:matches(runSize(lo,1))?lo:-1;
      const right=matches(runSize(hi,1))?hi:matches(runSize(hi-1,-1))?hi-n:-1;
      ranges.push({lo,hi,left,right,wrapped:left>=0&&right>=left+n});
    }
    const unwrap=ranges.length&&ranges.every(row=>row.wrapped);
    for(const row of ranges){
      if(unwrap){edits.push(remove(row.left,n),remove(row.right,n))}
      else if(!row.wrapped){edits.push({at:row.lo,remove:0,insert:mark,inside:true},{at:row.hi,remove:0,insert:mark,inside:false})}
    }
  }else{
    const prefixes={heading:'## ',list:'- ',checklist:'- [ ] '};
    const prefix=prefixes[kind];if(!prefix)return;
    const targets=rows.filter(row=>row.line.trim()||rows.length===1);
    const old=targets.map(({line})=>/^(#{1,6} |[-*] \[[ xX]\] |[-*] )/.exec(line)?.[0]||'');
    const type=part=>part.startsWith('#')?'heading':part.includes('[')?'checklist':part?'list':'';
    const clear=targets.length&&old.every(p=>type(p)===kind);
    targets.forEach(({pos},i)=>{
      if(clear||type(old[i])!==kind)edits.push({at:pos,remove:old[i].length,insert:clear?'':prefix,block:true});
    });
  }
  edits.sort((a,b)=>a.at-b.at);
  const newStart=map(start,true);
  mdEdit(area,edits,newStart,start===end?newStart:map(end,true),r.dir);
}
document.addEventListener('click',event=>{
  if(!draft||view.type!=='note'||modal.open)return;
  const control=event.target.closest('[data-md-mode],[data-md-format]');
  if(!control)return;
  if(control.dataset.mdMode)mdMode(control.dataset.mdMode);
  else mdFormat(control.dataset.mdFormat);
});
document.addEventListener('keydown',event=>{
  if(!draft||view.type!=='note'||modal.open||event.isComposing)return;
  if(event.target.id==='nb'&&(event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey){
    const kind={b:'bold',i:'italic'}[event.key.toLowerCase()];
    if(kind){event.preventDefault();mdFormat(kind);return}
  }
  const mode=event.target.closest('[data-md-mode]'), tool=event.target.closest('[data-md-format]');
  if(!(mode||tool)||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  const controls=[...page.querySelectorAll(mode?'[data-md-mode]':'[data-md-format]')],idx=controls.indexOf(mode||tool);
  const index=event.key==='Home'?0:event.key==='End'?controls.length-1:(idx+(event.key==='ArrowLeft'?-1:1)+controls.length)%controls.length;
  if(mode)mdMode(controls[index].dataset.mdMode,true);
  else{controls.forEach((node,i)=>node.tabIndex=i===index?0:-1);controls[index].focus()}
});

function indexOptions(){return {data,view,esc,icon,workspaceHref}}
let renderedSearchVisit=null,renderedBoardChoices=null;
const composingQueries=new WeakSet();
document.addEventListener('compositionstart',event=>{
 if(event.target.id==='query')composingQueries.add(event.target);
});
document.addEventListener('compositionend',event=>{
 if(event.target.id!=='query')return;
 composingQueries.delete(event.target);
 if(event.target===page.querySelector('#query')){
   view.q=event.target.value;view.limit=60;results();
 }
});
function results(){
 const values=searchResults(indexOptions());
 const list=$('#results'),count=$('#lookupCount');
 const focused=list.contains(document.activeElement)?document.activeElement:null;
 list.innerHTML=values.html;
 if(count.textContent!==values.count)count.textContent=values.count;
 if(focused)(matchFocus(focused.dataset.a,focused.dataset.id,list)||$('#query')).focus({preventScroll:true});
}
page.addEventListener('toggle',event=>{
 if(view.type==='focus' && event.target.matches('.focusEarlier') && event.target.isConnected)view.earlierOpen=event.target.open;
},true);
// Estado transitório da seleção local. O snapshot do caderno continua soberano sobre os itens.
const dayChoices={store:null,owner:null,day:null,verified:false,ids:new Set(),phase:'loading',generation:0,
  reading:null,writing:null,invalidated:false,feedback:null};
// Posição temporária na visita ao Foco, sem a tarefa nem a ação que veio da folha.
let pickerCheck=null;
function visitPickerCheck(){
  if(pickerCheck&&(pickerCheck.view!==view||pickerCheck.visit!==choiceVisit||
    pickerCheck.owner!==pilotOwner||pilotLocked))pickerCheck=null;
  return pickerCheck;
}
function resetDayChoices(close=false){
  if(close)pickerCheck=null;
  dayChoices.generation++;
  dayChoices.ids=new Set();dayChoices.reading=null;dayChoices.writing=null;
  dayChoices.invalidated=false;dayChoices.feedback=null;
  if(close&&$('#notice [data-captured-choice]'))notice('');
  if(close){dayChoices.store?.close();dayChoices.store=null;dayChoices.owner=null;}
}
function choiceContext(){
  return {status:dayChoices.phase,ids:dayChoices.ids,busy:Boolean(dayChoices.writing),checking:visitPickerCheck()?.label};
}
// O mesmo controle fica na ficha. Na incerteza deixa de ser um toggle:
// seu único gesto é consultar; não oferece nem sugere uma segunda gravação.
function boardChoiceControl(task){
  const active=dayChoices.phase==='ready';
  const chosen=active&&dayChoices.ids.has(task.id);
  const inspect=dayChoices.phase==='storage'&&dayChoices.feedback?.view===view&&dayChoices.feedback.unconfirmed===task.id;
  const label=inspect?'Escolha sem confirmação · Consultar':active?(chosen?'Escolhida para hoje':'Escolher para hoje'):
    dayChoices.phase==='loading'?'Consultando escolha…':'Escolha indisponível';
  return {label,name:label+' · '+nameOf(task),glyph:inspect?'search':active?(chosen?'check':'plus'):null,
    action:inspect?'dayChoiceInspect':'dayChoicePick',pressed:active?String(chosen):null,
    disabled:!inspect&&(!active||!!dayChoices.writing)};
}
const choiceButtonContent=c=>(c.glyph?icon(c.glyph):'')+'<span>'+c.label+'</span>';
function dayButtonMarkup(i){
  if(i.done)return '';
  const c=boardChoiceControl(i);
  return '<button type="button" class="ghost dayChoiceButton" data-a="'+c.action+'" data-id="'+esc(i.id)+'"'+
    (c.pressed===null?'':' aria-pressed="'+c.pressed+'"')+' aria-label="'+esc(c.name)+'"'+
    (c.disabled?' aria-disabled="true"':'')+'>'+choiceButtonContent(c)+'</button>';
}
// Verifique o dono no instante em que o controle sai, não no início da consulta.
function choiceFocusHere(){
  return document.hasFocus()&&parent.document.activeElement===frameElement&&frameElement.getClientRects().length;
}
// Só o prazo que ainda detém o foco pode aproximar a borda do painel.
function revealFocusedDue(target){
  if(target!==document.activeElement||!choiceFocusHere()||!target.getClientRects().length)return;
  const panel=$('#scroll'),bounds=panel.getBoundingClientRect(),rect=target.getBoundingClientRect();
  const css=getComputedStyle(target),ring=Math.max(0,parseFloat(css.outlineWidth)+parseFloat(css.outlineOffset));
  const above=rect.top-ring-Math.max(0,bounds.top),below=rect.bottom+ring-Math.min(innerHeight,bounds.bottom);
  // Se o controle já cabe (ou se é mais alto e cobre a janela), não mover.
  const dy=above<0&&below<0?Math.floor(Math.max(above,below)) : above>0&&below>0?Math.ceil(Math.min(above,below)):0;
  if(dy)panel.scrollBy({top:dy,behavior:'instant'});
}
// A leitura não produz recibo. A região continua presente na árvore acessível mesmo vazia.
function updateChoiceStatus(){
  const text=$('#dayChoiceStatus')?.firstElementChild;
  if(!text)return;
  const message=(dayChoices.feedback?.view===view?dayChoices.feedback.text:null) ??
    (dayChoices.phase==='storage'?'Não foi possível consultar as escolhas neste navegador.':choiceProblem(dayChoices.phase));
  if(text.textContent!==message)text.textContent=message;
}

// Substitui a projeção ao redor do status, sem retirar da árvore o status nem seus ancestrais.
// Uma visita diferente ganha uma região vazia própria; nenhum texto de confirmação vem do template.
function renderChoiceSurface(root,html,preserve){
  const live=preserve&&root.querySelector('#dayChoiceStatus');
  if(!live){root.innerHTML=html;return;}
  const template=document.createElement('template');template.innerHTML=html;
  let next=template.content.querySelector('#dayChoiceStatus'),node=live;
  if(!next){root.replaceChildren(template.content);return;}
  while(node!==root){
    // O acionador neutro fica imediatamente antes do bloco do status. Nas duas
    // bordas substituímos a projeção, nunca desconectamos o nó que detém o foco.
    const keep=pickerCheck?.node&&node.previousSibling===pickerCheck.node&&next.previousSibling?.matches?.('[data-checking-day]');
    const left=keep?node.previousSibling:node,modelLeft=keep?next.previousSibling:next;
    // Ao lado das escolhas, mantenha só a posição neutra; inclusive a lista
    // de Vencem hoje e o grupo recolhido já passam a mostrar o novo dia.
    const slot=pickerCheck?.due?.node.parentElement,deadline=slot?.parentElement;
    const keepDue=deadline&&node.nextSibling===deadline&&next.nextSibling?.matches?.('.dayDueSection');
    const right=keepDue?deadline:node,modelRight=keepDue?next.nextSibling:next;
    if(keepDue){
      for(const child of [...deadline.children])if(child!==slot)child.remove();
      deadline.prepend(...modelRight.childNodes);
    }
    while(left.previousSibling)left.previousSibling.remove();
    while(right.nextSibling)right.nextSibling.remove();
    while(modelLeft.previousSibling)left.before(modelLeft.parentNode.firstChild);
    while(modelRight.nextSibling)right.after(modelRight.parentNode.lastChild);
    node=node.parentNode;next=next.parentNode;
    // O painel de tarefas pode passar de vazio a preenchido na mesma visita.
    if(node!==root && node.className!==next.className)node.className=next.className;
  }
}
function placeChoiceFeedback(){
  const home=$('#dayBoardProblem');
  if(!home)return;
  const feedback=dayChoices.feedback?.view===view?dayChoices.feedback:null;
  const control=feedback?.id&&page.querySelector('.dayChoiceButton[data-id="'+CSS.escape(feedback.id)+'"]');
  const holder=control?.parentElement||home;
  updateChoiceStatus();
  let link=$('#dayChoiceOpen');
  if(feedback?.showToday && dayChoices.phase==='ready' && dayChoices.ids.has(feedback.id) && item(feedback.id)?.done===false){
    if(!link){
      link=document.createElement('a');link.id='dayChoiceOpen';link.className='dayChoiceOpen';
      link.href=focusHref('hoje');link.target='_top';link.dataset.a='focus-view';link.textContent='Abrir Hoje';
    }
    if(link.parentElement!==holder)holder.append(link);
  }else if(link){
    const previous=link.parentElement.querySelector('.dayChoiceButton'),focused=choiceFocusHere()&&link===document.activeElement;
    link.remove();
    if(focused)(previous||control||$('#taskPanelHeading'))?.focus({preventScroll:true});
  }
}
function refreshChoicesUI(){
  if(!ready||pilotLocked)return;
  if(view.type==='board'){
    for(const button of page.querySelectorAll('.dayChoiceButton')){
      const task=item(button.dataset.id);if(!task)continue;
      const c=boardChoiceControl(task);
      button.dataset.a=c.action;
      if(c.pressed===null)button.removeAttribute('aria-pressed');else button.setAttribute('aria-pressed',c.pressed);
      if(c.disabled)button.setAttribute('aria-disabled','true');else button.removeAttribute('aria-disabled');
      button.setAttribute('aria-label',c.name);
      if(button.lastElementChild.textContent!==c.label)button.innerHTML=choiceButtonContent(c);
    }
    const problem=$('#dayBoardProblem');
    const retry=problem?.querySelector('[data-a=dayChoiceRetry]');
    if(problem&&choiceProblem(dayChoices.phase)){if(!retry)problem.insertAdjacentHTML('beforeend',choiceRetry());}
    else if(retry){
      const focused=choiceFocusHere()&&document.activeElement===retry;
      retry.remove();
      if(focused)$('#taskPanelHeading')?.focus({preventScroll:true});
    }
    placeChoiceFeedback();
    return;
  }
  const container=$('#dayFocusContent');
  if(view.type!=='focus'||!container)return;
  const before=document.activeElement,inside=choiceFocusHere()&&container.contains(before);
  const check=visitPickerCheck();
  // O relógio e a lista podem terminar em ordens diferentes. Não usar a
  // geração da escrita como comprovante de posse do foco na visita.
  const terminal=check?.settled&&dayChoices.phase!=='loading';
  const leaving=terminal&&inside&&before===check.node&&!modal.open;
  const handoff=leaving&&check.owns;
  const due=terminal&&inside&&!modal.open&&before===check.due?.node?check.due:null;
  if(terminal)pickerCheck=null;
  renderChoiceSurface(container,focusContents(focusOptions()),true);updateChoiceStatus();
  if(modal.open)modal.querySelector('.focusTaskPicker')?.dispatchEvent(new Event('choicesupdated'));
  if(leaving){
    // O conteúdo e o aviso já estão projetados. Quem saiu e retornou à
    // posição por Tab segue a um controle atual, não recebe o salto ao título.
    const target=handoff?$('#dayChoiceHeading'):container.querySelector('.dayChoiceSection :is(button,a[href])');
    target?.focus({preventScroll:true});
  }else if(due){
    const row=container.querySelector('a[data-a="lookupOpen"][data-id="'+CSS.escape(due.id)+'"]');
    const folded=row?.closest('.focusEarlier:not([open])');
    const target=folded?folded.querySelector('#focusEarlierSummary'):row;
    if(target?.getClientRects().length){
      target.focus({preventScroll:true});
      revealFocusedDue(target);
    }
  }else if(inside&&!modal.open&&!before.isConnected){
    const restored=(before.id&&document.getElementById(before.id))||matchFocus(before.dataset.a,before.dataset.id,container)
      ||$('#dayChoiceHeading')||page.querySelector('h1');
    restored?.focus({preventScroll:true});
  }
}
function acceptChoiceDay(day){
  if(pilotLocked || !pilotOwner)return;
  if(dayChoices.verified&&dayChoices.day===day)return;
  if(dayChoices.day!==day&&$('#notice [data-captured-choice]'))notice('');
  resetDayChoices();dayChoices.verified=true;dayChoices.day=day;dayChoices.phase='loading';
  queueMicrotask(()=>{refreshChoicesUI();readDayChoices();refreshReviewDay()});
}
function rejectChoiceDay(){
  if(pilotLocked)return;
  resetDayChoices();dayChoices.verified=false;dayChoices.phase='clock';
  refreshChoicesUI();refreshReviewDay();
}
function selectionInUse(){return ready&&!pilotLocked&&frameElement?.dataset.owner===pilotOwner &&
  (view.type==='board'||view.type==='focus')&&dayChoices.verified;}
function choiceStore(){
  if(dayChoices.store&&dayChoices.owner===pilotOwner)return dayChoices.store;
  dayChoices.store?.close();
  dayChoices.store=createTodayStore({owner:pilotOwner});dayChoices.owner=pilotOwner;
  dayChoices.store.subscribe(()=>{
    if(pilotLocked||dayChoices.owner!==pilotOwner)return;
    dayChoices.invalidated=true;
    if(selectionInUse() && !dayChoices.writing && !dayChoices.reading)
      void pilotSyncDay().then(()=>readDayChoices(true)).catch(()=>{});
  });
  return dayChoices.store;
}
async function readDayChoices(force=false){
  if(!selectionInUse()||dayChoices.reading||dayChoices.writing)return;
  if(!force && !dayChoices.invalidated && dayChoices.phase!=='loading')return;
  dayChoices.invalidated=false;
  const generation=dayChoices.generation,day=dayChoices.day,token={};
  const source=view,visit=choiceVisit;
  const sameVisit=()=>source===view&&visit===choiceVisit&&frameElement.getClientRects().length;
  let repaint=false;
  dayChoices.reading=token;
  try{
    const ids=await choiceStore().read(day);
    if(dayChoices.reading!==token||dayChoices.generation!==generation||pilotLocked||dayChoices.owner!==pilotOwner)return;
    if(!sameVisit()){dayChoices.invalidated=true;return;}
    repaint=dayChoices.phase!=='ready'||ids.length!==dayChoices.ids.size||ids.some(id=>!dayChoices.ids.has(id));
    if(repaint&&!dayChoices.feedback?.changedDay)dayChoices.feedback=null;
    dayChoices.ids=new Set(ids);dayChoices.phase='ready';
  }catch(error){
    if(dayChoices.reading!==token||dayChoices.generation!==generation||pilotLocked)return;
    if(!sameVisit()){dayChoices.invalidated=true;return;}
    const message=error.code==='selection_expired'?error.message:null;
    const unconfirmed=!message&&dayChoices.feedback?.view===view&&dayChoices.feedback.unconfirmed;
    repaint=dayChoices.phase!=='storage'||(dayChoices.feedback?.text??null)!==message;
    dayChoices.feedback=message?{view,text:message}:unconfirmed?{view,id:unconfirmed,unconfirmed}:null;
    dayChoices.ids=new Set();dayChoices.phase='storage';
  }finally{
    if(dayChoices.reading===token){
      dayChoices.reading=null;if(repaint)refreshChoicesUI();
      if(dayChoices.invalidated&&frameElement.getClientRects().length)void readDayChoices(true);
    }
  }
}
async function editDayChoice(action,id,el,captured=false){
  if(!ready||pilotLocked||dayChoices.writing)return;
  const source=view,visit=choiceVisit;
  const here=()=>view===source&&choiceVisit===visit&&!pilotLocked&&frameElement.getClientRects().length;
  if(action==='dayChoiceRetry'){
    try{await pilotSyncDay(true);if(here())await readDayChoices(true)}catch{}
    return;
  }
  const task=item(id),remove=action==='dayChoiceRemove',fromPicker=action==='dayChoiceAdd';
  if(!task||task.type!=='task'||task.done||dayChoices.phase!=='ready' || !selectionInUse())return;
  if(remove||fromPicker){if(view.type!=='focus'||view.period==='proximos')return;}else if(view.type!=='board'||task.boardId!==view.boardId)return;
  const generation=dayChoices.generation,owner=pilotOwner,day=dayChoices.day,token={};
  const desired=remove?false:fromPicker||el.getAttribute('aria-pressed')!=='true';
  const current=()=>!pilotLocked&&pilotOwner===owner&&dayChoices.generation===generation&&dayChoices.verified;
  dayChoices.reading=null;dayChoices.writing=token;
  const check=fromPicker&&!captured?visitPickerCheck():null;
  const pendingText=desired?'Guardando a escolha neste navegador…':'Retirando a escolha neste navegador…';
  dayChoices.feedback={view,id,pending:token,text:check?'':pendingText};refreshChoicesUI();
  try{
    if(await pilotSyncDay(true)!==day){
      if(!captured&&here()&&pilotOwner===owner){
        dayChoices.feedback={view,id,changedDay:true,text:'O dia mudou. Confira suas escolhas para hoje.'};
        updateChoiceStatus();
      }
      return;
    }
    if(!current()||!here()||item(id)?.type!=='task'||item(id).done)return;
    if(check&&visitPickerCheck()===check){
      check.node.textContent=check.label='Aguardando confirmação…';
      dayChoices.feedback={view,id,pending:token,text:pendingText};updateChoiceStatus();
    }
    const confirmed=await choiceStore().set(day,id,desired);
    if(!current())return;
    if(confirmed.includes(id)!==desired)throw new Error('selection_unconfirmed');
    dayChoices.ids=new Set(confirmed);dayChoices.phase='ready';
    if(here()&&$('#notice [data-captured-choice]')?.dataset.capturedChoice===id)notice('');
    if(here())dayChoices.feedback={view,id,showToday:desired,text:desired?'Tarefa escolhida para hoje neste navegador.':'Escolha retirada neste navegador.'};
    return true;
  }catch(error){
    if(!current())return;
    dayChoices.ids=new Set();
    if(!here()){dayChoices.phase='loading';dayChoices.invalidated=true;return;}
    dayChoices.phase='storage';
    dayChoices.feedback={view,id,unconfirmed:error.code==='selection_expired'?null:id,text:
      error.code==='selection_expired'?error.message:captured?'':desired?
        'Não foi possível confirmar se a escolha foi salva.':'Não foi possível confirmar se a escolha foi retirada.'};
  }finally{
    if(dayChoices.writing===token){
      dayChoices.writing=null;
      if(dayChoices.feedback?.pending===token)dayChoices.feedback=null;
      refreshChoicesUI();if(dayChoices.invalidated)void readDayChoices(true);
    }
  }
}
// A consulta só pertence a esta folha, inclusive ao suspender a página no histórico do navegador.
function discardFocusTaskPicker(){
  if(!modal.querySelector('.focusTaskPicker'))return;
  if(modal.open)closeSheet(false);
  modal.replaceChildren();dialogSubmit=null;
}
function openFocusTaskPicker(trigger){
  if(view.type!=='focus'||view.period==='proximos'||dayChoices.phase!=='ready'||modal.open)return;
  const generation=dayChoices.generation, origin=view;
  function availableRows(){
    const boards=new Map(data.boards.map(b=>[b.id,b.name]));
    return data.items.filter(t=>t.type==='task'&&!t.done&&!dayChoices.ids.has(t.id)&&boards.has(t.boardId))
      .map(t=>{const title=nameOf(t),context=boards.get(t.boardId);
        return {id:t.id,title,context,key:normal(title+' · '+context)};})
      .sort((a,b)=>a.context.localeCompare(b.context,'pt-BR')||a.title.localeCompare(b.title,'pt-BR'));
  }
  let rows=availableRows();
  if(!rows.length){refreshChoicesUI();return}
  // No caderno curto o seletor nativo continua sendo o primeiro controle focado.
  const short=rows.length<=9;
  trigger.focus({preventScroll:true});
  formSheet('Escolher tarefa existente',
    '<label class="field">Buscar por tarefa ou quadro<input '+(!short?'id="first" ':'')+'data-choice-query type="text" autocomplete="off" spellcheck="false" enterkeyhint="search"></label>'+
    '<p class="choiceCount" role="status" aria-atomic="true"></p><button type="button" class="ghost choiceClear" hidden>Limpar busca</button>'+
    '<label class="field">Quadro e tarefa<select '+(short?'id="first" ':'')+'name="taskId"></select></label>'+
    '<p class="choicePreview wrap"></p><p class="choiceHint">Isso não altera o prazo nem conclui a tarefa.</p>',
    'Escolher para hoje',async({taskId})=>{
      if(!modal.open||!form.isConnected||origin!==view||generation!==dayChoices.generation||
        !select.value||select.value!==taskId||dayChoices.ids.has(taskId))return;
      const node=page.querySelector('[data-a=focusChooseTask]');
      if(!node||pickerCheck)return;
      const check=pickerCheck={node,view,visit:choiceVisit,owner:pilotOwner,
        owns:sheetOwned,settled:false,label:'Conferindo o dia…'};
      // Neutralizar antes de fechar: nem a restauração nativa do dialog nem
      // Enter/Espaço/clique podem reabrir a folha ou repetir sua escolha.
      node.removeAttribute('data-a');node.setAttribute('data-checking-day','');
      node.setAttribute('aria-disabled','true');node.textContent=check.label;
      opener=null;discardFocusTaskPicker();
      if(check.owns)node.focus({preventScroll:true});
      node.addEventListener('blur',()=>{check.owns=false},{once:true});
      try{await editDayChoice('dayChoiceAdd',taskId,null)}
      finally{
        if(visitPickerCheck()===check){
          check.settled=true;refreshChoicesUI();
          // O aviso e a lista já ocupam seu espaço. Se a leitura ainda não
          // terminou, aproxime apenas o prazo que manteve o foco nesta visita.
          if(visitPickerCheck()===check&&dayChoices.phase==='loading'&&!modal.open&&check.due?.node.isConnected)
            revealFocusedDue(check.due.node);
        }
      }
    });
  const form=modal.querySelector('form'),query=form.querySelector('[data-choice-query]'),select=form.elements.taskId;
  const clear=form.querySelector('.choiceClear'),count=form.querySelector('.choiceCount'),preview=form.querySelector('.choicePreview');
  form.classList.add('focusTaskPicker');
  // Capturar antes de o handler comum desabilitar o submit que pode ter foco.
  let sheetOwned=false;
  form.addEventListener('submit',()=>{sheetOwned=choiceFocusHere()&&form.contains(document.activeElement)});
  const describe=()=>{preview.textContent=select.selectedOptions[0]?.textContent||'';preview.hidden=!select.value;};
  function filter(){
    const needle=normal(query.value.trim()),previous=select.value;
    const focused=document.activeElement,matches=rows.filter(r=>r.key.includes(needle));
    select.replaceChildren(...matches.map(r=>new Option(r.context+' · '+r.title,r.id,false,r.id===previous)));
    select.disabled=!matches.length;form.querySelector('[type=submit]').disabled=select.disabled;
    const summary=!matches.length?'Nenhuma tarefa encontrada.':matches.length===1?'1 tarefa disponível.':matches.length+' tarefas disponíveis.';
    if(count.textContent!==summary)count.textContent=summary;
    clear.hidden=Boolean(matches.length)||!query.value;
    if(form.contains(focused)&&(focused.hidden||focused.disabled))query.focus({preventScroll:true});
    describe();
  }
  form.addEventListener('choicesupdated',()=>{
    const nextTrigger=page.querySelector('[data-a=focusChooseTask]');
    opener=nextTrigger||$('#dayChoiceHeading');
    if(dayChoices.phase!=='ready'||generation!==dayChoices.generation||origin!==view||!nextTrigger){closeSheet();return}
    rows=availableRows();filter();
  });
  query.addEventListener('input',filter);
  query.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!select.disabled)select.focus();}
  });
  clear.addEventListener('click',()=>{query.value='';query.focus();filter();});
  select.addEventListener('change',describe);
  filter();
}
function focusOptions(){
 const today=RoutineTime.today();
 return {...indexOptions(),today,last:RoutineTime.shiftCycle('daily',today,7)||'9999-12-31',period:view.period,
   clockOK:dayChoices.verified,choice:choiceContext()};
}
function currentFocus(){return focusPage(focusOptions())}

// IDs de tarefas são únicos entre itens, mas uma rotina legada pode reutilizar o ID.
function movedTaskBoard(requested,taskId,subId){
 if(!requested||!taskId)return null;
 const task=item(taskId);
 if(task?.type!=='task'||task.boardId===requested||!board(task.boardId))return null;
 if(routineBy(taskId) && !(subId&&task.subtasks?.some(step=>step.id===subId)))return null;
 return task.boardId;
}
let choiceView=null,choiceVisit=0;
function render(mode='replace'){
 indexedLinkItems=null;
 pruneGoalProgress();
 captureReviewBlocks();
 if(view.type==='board'){
   const actual=movedTaskBoard(view.boardId,view.itemId,view.subId);
   if(actual){view={type:'board',boardId:actual,itemId:view.itemId,subId:view.subId,revealTask:view.itemId};mode='replace'}
 }
 if(view.type==='search' && view.scope && !board(view.scope)){
   view={type:'search',q:''};
   notice('Esse quadro não está mais disponível.');
 }
 if(view.boardId&&!board(view.boardId)&&!draft){if(view.type==='review')notice('Este quadro não está mais disponível para revisão.');view={type:'home'};cleanTrail()}
 if(view.type==='board' && view.itemId && ![item(view.itemId),routineBy(view.itemId)].some(row=>row?.boardId===view.boardId)){
   view={type:'board',boardId:view.boardId};
 }
 renderNav();
 if(view.type==='search'){
   view.searchVisit??=crypto.randomUUID();
   if(view.searchVisit===renderedSearchVisit && $('#query')){
     // O campo conectado conserva a composição do IME, seleção e histórico de desfazer nativos.
     const boards=$('#filterBoard'),choices=searchBoardChoices(data,view.scope||'',esc);
     if(renderedBoardChoices!==choices){boards.innerHTML=choices;renderedBoardChoices=choices}
     boards.value=view.scope||'';$('#filterType').value=view.filterType||'';
     results();publishEditorState(mode);return;
   }
 }
 lastSearchFocus=null;
 renderedSearchVisit=view.type==='search'?view.searchVisit:null;
 renderedBoardChoices=null;
 const choiceSurface=view.type==='board'||(view.type==='focus'&&view.period!=='proximos');
 if(choiceView!==view&&dayChoices.feedback?.view!==view){
   dayChoices.feedback=null;
   if(dayChoices.phase==='storage')dayChoices.phase='loading';
 }
 const html=view.type==='home'?home():view.type==='board'?boardPage():view.type==='review'?boardReviewPage():view.type==='note'?editPage():view.type==='calendar'?calendarPage():view.type==='focus'?currentFocus():lookupPage(indexOptions());
 if(choiceSurface)renderChoiceSurface(page,html,choiceView===view);
 else page.innerHTML=html;
 choiceView=choiceSurface?view:null;
 if(view.type==='focus')updateChoiceStatus();
 if(view.type==='note')syncNoteCopyControls();
 if(view.type==='home')queueMicrotask(presentHome);
 else if(homeMarkerView)homeMarkerView=null;
 if(view.type==='search')results();
 if(view.type==='board')placeChoiceFeedback();
 if(selectionInUse())queueMicrotask(()=>readDayChoices());
 publishEditorState(mode);
}

function matchFocus(a,id,scope=document){return [...scope.querySelectorAll('[data-a]')].find(e=>e.dataset.a===a&&(!id||e.dataset.id===id)&&e.getClientRects().length)}
function drawerClose(){document.body.classList.remove('drawer');$('.shell').inert=false;$('#toggle').setAttribute('aria-expanded','false')}
function drawerOpen(){document.body.classList.add('drawer');$('.shell').inert=true;$('#toggle').setAttribute('aria-expanded','true');$('.drawerClose').focus()}
function focusView(){if(view.type==='note')$('#nb').focus();else if(view.type==='search')$('#query').focus();else page.querySelector('h1')?.focus({preventScroll:true})}
const viewPositions=new Map();
const searchPositions=new Map();
let lastSearchFocus=null;
page.addEventListener('focusin',event=>{
 if(view.type==='search')lastSearchFocus={visit:view.searchVisit,control:event.target};
});
let deferredPosition=null;
function rememberPosition(){
 if(!initialRouteApplied||!ready||pilotLocked||!frameElement.getClientRects().length)return;
 captureReviewBlocks();
 let f=document.activeElement;
 if(view.type==='search' && !page.contains(f) && lastSearchFocus?.visit===view.searchVisit && lastSearchFocus.control.isConnected)
   f=lastSearchFocus.control;
 const href=editorHref(), entry={ 
   view:{...view},scroll:$('#scroll').scrollTop,action:f?.dataset.a,id:f?.dataset.id,element:f?.id,
   owner:f?.closest('[data-board-item]')?.dataset.boardItem,earlierOpen:view.type==='focus' && page.querySelector('.focusEarlier')?.open
 };
 if(view.type==='note'){
   entry.preview=draft?.mdMode==='preview';
   const text=$('#nb');
   if(text)entry.selection=mdRange(text);
 }
 // O recibo é efêmero. O histórico guarda só a ficha estável da origem, nunca seu texto.
 if(f?.closest('.taskChangeFeedback') && lastTaskChange?.origin===view){
   entry.receiptAnchor={id:lastTaskChange.anchor,lane:lastTaskChange.lane};
 }
 if(f?.id==='dayChoiceOpen' && dayChoices.feedback?.id){
   entry.element=null;entry.action='dayChoicePick';entry.id=dayChoices.feedback.id;
 }
 if(view.type==='search'){
   if(f?.id==='query')entry.range=[f.selectionStart,f.selectionEnd,f.selectionDirection];
   searchPositions.set(view.searchVisit,{...entry,account:pilotOwner,href});
   return;
 }
 viewPositions.delete(href);viewPositions.set(href,entry);
 if(viewPositions.size>48)viewPositions.delete(viewPositions.keys().next().value);
}
function restorePosition(entry){
 if(!entry)return;
 if(!frameElement.getClientRects().length){deferredPosition=entry;return}
 if(view.type==='focus'&&entry.earlierOpen){const earlier=page.querySelector('.focusEarlier');if(earlier)earlier.open=true}
 if(view.type==='note'&&entry.preview)mdMode('preview',false);
 const target=(entry.element&&document.getElementById(entry.element))||
   (entry.action&&matchFocus(entry.action,entry.id,entry.owner?page.querySelector('[data-board-item="'+CSS.escape(entry.owner)+'"]')||page:page));
 if(target?.getClientRects().length)target.focus({preventScroll:true});
 if(target?.id==='query' && entry.range)target.setSelectionRange(...entry.range);
 if(view.type==='note'&&entry.selection){
   const text=$('#nb'),r=entry.selection;
   text.setSelectionRange(r.start,r.end,r.dir);text.scrollTop=r.scroll;text.scrollLeft=r.hscroll;
 }
 $('#scroll').scrollTop=entry.scroll;
 if(entry.receiptAnchor && view.type==='board' && view.boardId===entry.view.boardId){
   focusReceiptNeighbor(entry.receiptAnchor.id,entry.receiptAnchor.lane);
 }
}
async function navigate(next,mode='push'){
 const openingNote=next.type==='note' && item(next.id);
 if(next.type==='note'&&!draft&&noteDrafts.length){
   const saved=item(next.id);
   const versions=noteDrafts.filter(entry=>entry.id===next.id&&entry.boardId===next.boardId&&entry.owner===pilotOwner);
   const parked=versions.some(entry=>!entry.copy&&!entry.explicitCopy&&
     (!saved||entry.title.trim()!==saved.title||entry.body!==saved.body));
   if(parked){recoverSheet(versions);return false}
   if(!saved){recoverSheet();return false}
 }
 if(!await flush())return false;
 if(openingNote && !item(next.id)){notice('Esta nota foi excluída.');return false}
 rememberPosition();deferredPosition=null;
 if(next.type==='search'&&!next.origin)next.origin=workspaceHref(view.boardId);
 drawerClose();notice('');parkGoalProgress();view=next;draft=null;
 if(next.type==='note')draft=editableNote(item(next.id)||{id:next.id,boardId:next.boardId,type:'note',title:'',body:'',rev:0});
 render(mode);$('#scroll').scrollTop=0;focusView();return true
}
async function back(){
 if(!await window.pilotCanLeave())return;
 const fallback=view.type==='search'?(view.origin||'/quadros'):view.type==='note'||view.type==='review'||view.itemId?workspaceHref(view.boardId):'/quadros';
 parent.postMessage({type:'eq-editor-back',owner:pilotOwner,fallback},location.origin);
}
function noteTone(message) {
  return message === 'Salvo na conta' ? 'saved' : message === 'Alterações pendentes' ? 'error' : 'idle';
}
function status(message) {
  const node = $('#status');
  if (node) { node.dataset.tone = noteTone(message); node.textContent = message; }
}
function failDraft(e){if(!draft||pilotLocked)return;draft.mdSaveError=e;status('Alterações pendentes');const box=$('#saveError');if(!box)return;box.innerHTML=mdErrorMarkup(e);if(['conflict','unresolved'].includes(e.code)){draft.conflict=true;$('#editorExtras')?.replaceChildren()}}
// A referência é a última nota confirmada para este editor, mesmo com texto local em digitação.
function editableNote(note,mdMode){
 return {...note,savedNote:note,dirty:false,mdMode};
}
async function flush(){
 clearTimeout(timer);if(!draft)return true;if(pending){if(!await pending)return false;return flush()}if(!draft.dirty)return true;
 if(draft.awaitingTextSave)return false;
 if(draft.pinOperation){
   if(draft.checkingPin)return false;
   const editing=draft;await editing.pinOperation;
   return draft===editing&&!pilotLocked&&flush();
 }
 if(pinChecks.has(draft.id)){status('Confira a fixação para continuar salvando esta nota.');return false}
 if(draft.linkOperation){
   const editing=draft;
   await editing.linkOperation;
   return draft===editing && !pilotLocked && flush();
 }
 if(draft.conflict||draft.noteNeedsSpace||frozenNoteSource(draft))return false;
 const here=draft;
 if(!here.saveAttempt&&!here.rev&&!here.title.trim()&&!here.body.trim()){here.dirty=false;clearEditorDraft(here);status('Nota em branco');return true}
 // Reconciliar exatamente o primeiro envio antes de gravar texto digitado
 // depois, sem usar a nova digitação como prova do que a conta recebeu.
 const attempt=here.saveAttempt||{intent:{kind:'saveNote',id:here.id,boardId:here.boardId},title:here.title,body:here.body,rev:here.rev};
 here.saveAttempt=attempt;
 status('Salvando…');pending=(async()=>{
   try{
     const saved=await store.saveItem({type:'note',id:here.id,boardId:here.boardId,title:attempt.title,body:attempt.body},attempt.rev,attempt.intent);
     if(draft!==here||pilotLocked)return false;
     data=pilotDB.confirmedRows()||data;record(saved);here.rev=saved.rev;here.savedNote=saved;here.saveAttempt=null;here.mdSaveError=null;
     const extras=$('#editorExtras');if(extras&&!extras.childElementCount)extras.innerHTML=editorExtras();
     here.dirty=here.title!==attempt.title||here.body!==attempt.body;
     $('#saveError').textContent='';status(here.dirty?'Salvando…':'Salvo na conta');
     if(here.dirty)pilotRemember(here);else{clearEditorDraft(here);publishEditorState('replace')}
     return true;
   }catch(e){
     if(draft!==here||pilotLocked)return false;
     if(e.code!=='unconfirmed')here.saveAttempt=null;
     if(['conflict','unresolved'].includes(e.code)){
       const observed=pilotDB.confirmedRows(),note=observed?.items.find(i=>i.id===here.id&&i.type==='note');
       if(observed)e.observedNote={note,board:observed.boards.find(b=>b.id===note?.boardId)?.name||'Quadro indisponível'};
     }
     failDraft(e);return false;
   }
 })();
 const ok=await pending;pending=null;return ok&&here.dirty?flush():ok
}
function openSheet(html,onSubmit,focus='#first',enter=false){
 modal.setAttribute('aria-labelledby','sheetTitle');
 const opening=!modal.open;
 if(opening){localInteractionEpoch++;opener=document.activeElement;}
 dialogSubmit=onSubmit;
 modal.innerHTML=html;
 modal.showModal();
 (modal.querySelector(focus)||modal.querySelector('button'))?.focus();
 const content=modal.firstElementChild;
 if(enter && opening && content && typeof content.animate==='function' && !motionPreference.matches) {
   content.classList.add('motionSheetEntry');
 }
}
modal.addEventListener('animationend',event=>{
 if(event.animationName==='sheet-enter')event.target.classList.remove('motionSheetEntry');
});
function closeSheet(restore=true){
 if(modal.open)modal.close();
 endStepStatus();
 if(restore&&opener?.isConnected)opener.focus()
}
function field(label,name,value='',type='text',attrs=''){return '<label class="field">'+esc(label)+'<input '+(name==='name'||name==='title'?'id="first" ':'')+'name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+' required></label>'}
function formSheet(title,fields,submit,onSubmit,destructive=false){openSheet('<form><h2 class="sheetTitle" id="sheetTitle">'+esc(title)+'</h2>'+fields+'<div class="alert" id="formError" role="alert"></div><div class="actions">'+btn('close','Cancelar','ghost')+'<button type="submit" class="primary'+(destructive?' destructive':'')+'">'+esc(submit)+'</button></div></form>',onSubmit)}
function simpleSheet(title,content){openSheet('<div class="sheet"><h2 class="sheetTitle" id="sheetTitle">'+esc(title)+'</h2>'+content+'</div>',null,'button')}
// Sugestões editoriais locais. Somente o conteúdo marcado na revisão chega à ponte de dados.
const boardTemplates=[
  {id:'espaco',name:'Organizar um espaço',art:'house',example:'Estante da sala',summary:'Escolha um canto e dê um lugar ao que fica.',tasks:[
    ['Escolher um ponto de partida',['Observar o que dificulta o uso','Escolher um canto para começar']],
    ['Dar lugar ao que fica',['Separar o que pertence ao espaço','Guardar cada coisa no lugar escolhido']]]},
  {id:'encontro',name:'Preparar um encontro',art:'cups',example:'Encontro de sábado',summary:'Combine o essencial e cuide da chegada.',tasks:[
    ['Combinar o essencial',['Escolher o lugar','Combinar o horário']],
    ['Preparar a chegada',['Conferir o que levar','Deixar o espaço pronto para receber']]]},
  {id:'projeto',name:'Começar um projeto',art:'lamp',example:'Meu primeiro ensaio',summary:'Defina um resultado e experimente o primeiro passo.',tasks:[
    ['Definir o primeiro resultado',['Escrever o que precisa ficar pronto','Identificar como reconhecer a conclusão']],
    ['Experimentar um primeiro passo',['Separar o material necessário','Fazer uma primeira tentativa']]]}
];
function newTemplateDraft(model){
  const choice=title=>({id:crypto.randomUUID(),title,selected:true});
  return {boardId:null,name:'',dirty:false,tasks:model.tasks.map(([title,steps])=>({...choice(title),subtasks:steps.map(choice)}))};
}
function selectedTemplate(draft){
  return {board:{id:draft.boardId,name:draft.name.trim()},tasks:draft.tasks.filter(t=>t.selected).map(task=>({
    id:task.id,title:task.title.trim(),subtasks:task.subtasks.filter(s=>s.selected).map(s=>({id:s.id,title:s.title.trim()}))
  }))};
}
function templateCount(tasks,steps){
  return tasks+(tasks===1?' tarefa':' tarefas')+' e '+steps+(steps===1?' subtarefa':' subtarefas');
}
function templateDialog(){
  const initialOwner=pilotOwner,drafts=new Map();
  let activeReview=null;
  function leaveReview(){
    if(activeReview)pilotDB.endTemplateReview(activeReview);
    activeReview=null;
  }
  modal.addEventListener('close',function finish(){
    if(modal.open)return;
    leaveReview();modal.removeEventListener('close',finish);
  });
  const live=node=>modal.open&&node.isConnected&&ready&&!pilotLocked&&pilotOwner===initialOwner;
  function picker(last=''){
    leaveReview();
    const entries=boardTemplates.map(model=>{
      const count=templateCount(model.tasks.length,model.tasks.reduce((n,task)=>n+task[1].length,0));
      return '<button type="button" class="templateOption" data-model="'+model.id+'"><span class="templateArt '+model.art+'">'+art(model.art)+'</span>'+
        '<span class="templateCopy"><strong>'+esc(model.name)+'</strong><span class="templateDescription">'+esc(model.summary)+'</span>'+
        '<small class="templateCount">'+count+'</small></span>'+icon('right')+'</button>';
    }).join('');
    const dirty=[...drafts.values()].some(d=>d.dirty);
    openSheet('<form class="sheet templatePicker"'+(dirty?' data-edited="true"':'')+'>'+formContext('new',['Novo quadro'])+
      '<h2 id="sheetTitle" class="sheetTitle">Modelos de quadro</h2><p class="templateIntro">Escolha um ponto de partida. Você pode ajustar as sugestões antes de criar o quadro.</p>'+
      '<div class="templateOptions">'+entries+'</div><div class="actions templateActions"><button type="button" class="ghost" data-template="cancel">Cancelar</button></div></form>',
      null,last?'[data-model="'+last+'"]':'.templateOption',true);
    const panel=modal.querySelector('.templatePicker');
    panel.addEventListener('submit',event=>{event.preventDefault();event.stopPropagation()});
    panel.addEventListener('click',event=>{
      const trigger=event.target.closest('button');
      if(!trigger||!live(panel))return;
      if(trigger.dataset.template==='cancel'){closeSheet();return}
      const model=boardTemplates.find(m=>m.id===trigger.dataset.model);
      if(model)review(model);
    });
  }
  function review(model){
    if(!drafts.has(model.id))drafts.set(model.id,newTemplateDraft(model));
    const draft=drafts.get(model.id);
    draft.boardId=pilotDB.beginTemplateReview();activeReview=draft.boardId;
    const field=(choice,label)=>'<input type="checkbox" data-field="selected" aria-label="'+esc('Incluir '+label)+'"'+(choice.selected?' checked':'')+'>'+
      '<textarea rows="1" data-field="title" aria-label="'+esc('Título da '+label)+'" autocomplete="off">'+esc(choice.title)+'</textarea>';
    const tasks=draft.tasks.map((task,t)=>'<div class="templateTask" data-task-index="'+t+'"><div class="templateTaskLine">'+field(task,'tarefa '+(t+1))+'</div>'+
      '<div class="templateSteps">'+task.subtasks.map((step,s)=>'<div class="templateStep" data-step-index="'+s+'">'+
      field(step,'subtarefa '+(s+1)+' da tarefa '+(t+1))+'</div>').join('')+'</div></div>').join('');
    openSheet('<form class="entryForm templateReview" novalidate'+(draft.dirty?' data-edited="true"':'')+'>'+formContext('new',['Novo quadro'])+
      '<h2 id="sheetTitle" class="sheetTitle">'+esc(model.name)+'</h2>'+
      '<label class="field templateNameField">Nome do novo quadro<input type="text" name="name" id="templateName" required autocomplete="off" placeholder="'+esc('Ex.: '+model.example)+'" value="'+esc(draft.name)+'"></label>'+
      '<fieldset class="templateTasks"><legend>O que levar para o quadro</legend><p class="templateHelp">Marque o que quer incluir. Você pode editar os títulos.</p>'+tasks+'</fieldset>'+
      '<p id="templateCount" class="templateSummary" role="status" aria-live="polite" aria-atomic="true"></p>'+
      '<div class="templateEmpty" hidden><p>Escolha pelo menos uma tarefa ou comece com um quadro vazio.</p><button class="ghost" type="button" data-template="blank">Criar um quadro vazio</button></div>'+
      '<div class="alert" id="formError" role="alert"></div><div class="actions templateActions">'+
      '<button class="ghost" type="button" data-template="back">Voltar</button><button class="ghost" type="button" data-template="cancel">Cancelar</button>'+
      '<button class="primary" type="submit">Criar quadro</button></div></form>',null,'#templateName',true);
    const form=modal.querySelector('.templateReview'),name=form.elements.name,err=form.querySelector('#formError');
    const submit=form.querySelector('[type=submit]'),back=form.querySelector('[data-template=back]'),cancel=form.querySelector('[data-template=cancel]');
    const taskRows=[...form.querySelectorAll('.templateTask')];
    let busy=false,uncertain=null,inspectBoards=false;
    function sync(){
      const frozen=busy||Boolean(uncertain)||inspectBoards;
      name.disabled=frozen;
      taskRows.forEach((node,t)=>{
        const task=draft.tasks[t],line=node.querySelector('.templateTaskLine');
        node.dataset.included=String(task.selected);
        line.querySelector('[data-field=selected]').disabled=frozen;
        line.querySelector('[data-field=title]').disabled=frozen||!task.selected;
        node.querySelectorAll('.templateStep').forEach((step,s)=>{
          const included=task.selected&&task.subtasks[s].selected;
          step.dataset.included=String(included);
          step.querySelector('[data-field=selected]').checked=included;
          step.querySelector('[data-field=selected]').disabled=frozen||!task.selected;
          step.querySelector('[data-field=title]').disabled=frozen||!included;
        });
      });
      const list=selectedTemplate(draft).tasks;
      const count=form.querySelector('#templateCount'),summary='No novo quadro · '+templateCount(list.length,list.reduce((n,t)=>n+t.subtasks.length,0))+'.';
      if(count.textContent!==summary)count.textContent=summary;
      form.querySelector('.templateEmpty').hidden=list.length>0;
      submit.disabled=busy||inspectBoards||list.length===0;
      submit.textContent=busy?'Confirmando…':uncertain?'Verificar criação':'Criar quadro';
      back.disabled=frozen;cancel.disabled=busy;cancel.textContent=inspectBoards?'Ver quadros':uncertain?'Fechar':'Cancelar';
      if(busy)form.dataset.writing='true';else delete form.dataset.writing;
    }
    function errorAt(input,message){
      err.textContent=message;input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby','formError');input.focus();
    }
    function valid(){
      const check=(input,label,max)=>{
        const value=input.value.trim();
        if(!value){errorAt(input,label==='quadro'?'Dê um nome ao novo quadro.':'Escreva o título da '+label+' ou desmarque a sugestão.');return false}
        if([...value].length>max || /[\u0000\ud800-\udfff]/u.test(value)){errorAt(input,'Revise o texto para '+label+' (até '+max+' caracteres).');return false}
        return true;
      };
      if(!check(name,'quadro',256))return false;
      for(const node of taskRows){
        if(node.dataset.included!=='true')continue;
        if(!check(node.querySelector('.templateTaskLine [data-field=title]'),'tarefa',2048))return false;
        for(const step of node.querySelectorAll('.templateStep[data-included=true]'))
          if(!check(step.querySelector('[data-field=title]'),'subtarefa',2048))return false;
      }
      return true;
    }
    function update(event){
      if(busy||uncertain||inspectBoards)return;
      const input=event.target;
      if(input===name){
        if(draft.name===name.value)return;
        draft.name=name.value;
      }else{
        const node=input.closest('.templateTask');
        if(!node||!input.dataset.field)return;
        const task=draft.tasks[Number(node.dataset.taskIndex)],step=input.closest('.templateStep');
        const choice=step?task.subtasks[Number(step.dataset.stepIndex)]:task;
        if(input.dataset.field==='selected'){
          if(choice.selected===input.checked)return;
          choice.selected=input.checked;
        }else{
          if(/[\r\n]/.test(input.value))input.value=input.value.replace(/[\r\n]+/g,' ');
          if(choice.title===input.value)return;
          choice.title=input.value;
        }
      }
      draft.dirty=true;form.dataset.edited='true';
      for(const old of form.querySelectorAll('[aria-invalid=true]')){old.removeAttribute('aria-invalid');old.removeAttribute('aria-describedby')}
      err.textContent='';sync();
    }
    form.addEventListener('input',update);
    form.addEventListener('change',update);
    form.addEventListener('keydown',event=>{
      if(event.target.dataset.field==='title' && event.key==='Enter' && !event.isComposing){
        event.preventDefault();if(!submit.disabled)form.requestSubmit(submit);
      }
    });
    form.addEventListener('click',event=>{
      const action=event.target.closest('button')?.dataset.template;
      if(!action||busy||!live(form))return;
      if(action==='cancel'){closeSheet();return}
      if(uncertain||inspectBoards)return;
      if(action==='back'){picker(model.id);return}
      if(action==='blank'){
        leaveReview();boardForm(null);
        const blank=modal.querySelector('input[name=name]');
        if(draft.name.trim()){blank.value=draft.name.trim();blank.form.dataset.edited='true'}
      }
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();event.stopPropagation();
      if(!live(form)||busy||inspectBoards||submit.disabled)return;
      if(!uncertain){
        draft.name=name.value;
        if(!valid())return;
      }
      const wasUncertain=Boolean(uncertain),plan=uncertain||selectedTemplate(draft);
      busy=true;err.textContent='';sync();
      try{
        const saved=await pilotDB.createBoardFromTemplate(plan);
        if(!live(form))return;
        const index=data.boards.findIndex(b=>b.id===saved.board.id);
        if(index===-1)data.boards.push(saved.board);else data.boards[index]=saved.board;
        data.boards.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
        for(const row of saved.items)record(row);
        leaveReview();closeSheet();
        if(await navigate({type:'board',boardId:saved.board.id}))
          notice('Quadro criado com '+templateCount(saved.items.length,saved.items.reduce((n,t)=>n+t.subtasks.length,0))+'.','success');
      }catch(error){
        if(!live(form))return;
        if(error.code==='network'){
          uncertain=plan;err.textContent='Não foi possível confirmar a criação. Verifique o mesmo pedido antes de iniciar outro.';
        }else if(error.code==='duplicate'){
          uncertain=null;err.textContent='Já existe um quadro com esse nome. Escolha outro nome para criar um novo quadro.';
        }else if(error.code==='conflict'){
          uncertain=null;inspectBoards=wasUncertain;
          err.textContent=wasUncertain?'O caderno mudou desde o pedido. Confira os quadros antes de iniciar uma nova criação.':
            'O caderno mudou em outra sessão. Confira as sugestões e confirme novamente.';
        }else {err.textContent=displayError(error)}
        busy=false;sync();
        if(error.code==='duplicate')errorAt(name,err.textContent);
        else if(inspectBoards)cancel.focus();else submit.focus();
      }finally{
        notebookReadGeneration++;
        if(!modal.open)void pilotRefresh(true);
      }
    });
    sync();
  }
  picker();
}

const boardExitGuards=new WeakMap();
// Só a aba e o titular autenticado detêm estes rascunhos. Nada vai para a conta
// até Salvar. A marca de envio é durável ANTES do POST; reentrar nunca o repete.
const boardDraftPrefix='eq:board-drafts:v1:';
const boardLocalFailure='Esta aba não conseguiu guardar seu rascunho atual. Copie o nome e a descrição antes de sair. Para salvar, permita o armazenamento temporário ou libere espaço e tente novamente.';
let boardDrafts=[],boardDraftsReadable=true;
function sameBoardBase(a,b){
 return !a||!b ? !a&&!b : ['id','rev','order','name','description'].every(k=>a[k]===b[k]);
}
function boardDraftCount(){
 const control=document.getElementById('pilotBoardRecover');
 if(control){control.hidden=!boardDrafts.length;control.textContent=boardDrafts.length>1?'Rascunhos de quadros ('+boardDrafts.length+')':'Revisar rascunho de quadro'}
}
function loadBoardDrafts(){
 try{
  const raw=sessionStorage.getItem(boardDraftPrefix+pilotOwner);
  const rows=raw===null?[]:JSON.parse(raw);
  if(!Array.isArray(rows)||rows.some(r=>!r||r.owner!==pilotOwner||typeof r.key!=='string'||typeof r.id!=='string'||
    typeof r.name!=='string'||typeof r.description!=='string'||typeof r.sent!=='boolean'||
    (r.base!==null&&(!r.base||r.base.id!==r.id||!Number.isSafeInteger(r.base.rev)))))throw Error();
  boardDrafts=rows;
 }catch{boardDraftsReadable=false;document.getElementById('pilotDraftWarning').textContent='Não foi possível ler os rascunhos de quadros nesta aba.'}
 boardDraftCount();
}
function putBoardDraft(r,remove=false){
 if(!routineOwned(r.owner)||!boardDraftsReadable)throw Error(boardLocalFailure);
 const next=boardDrafts.filter(d=>d.key!==r.key);if(!remove)next.push(r);
 try{
  const key=boardDraftPrefix+r.owner;
  if(next.length)sessionStorage.setItem(key,JSON.stringify(next));else sessionStorage.removeItem(key);
 }catch{throw Error(boardLocalFailure)}
 boardDrafts=next;boardDraftCount();
}
function reviewBoardDraft(r,trigger){
 if(!r||!routineOwned(r.owner))return;
 const current=board(r.id),matches=r.sent&&current&&current.rev===(r.base?.rev||0)+1&&current.order===r.order&&
   current.name===r.name.trim()&&current.description===r.description;
 const canResume=!r.sent&&sameBoardBase(r.base,current);
 const explanation=matches?'O nome e a descrição desta proposta já constam na conta. Não é necessário salvar de novo.':
  r.sent?'Um envio pode ter chegado à conta. Confira o que está guardado. Este rascunho não será reenviado.':
  !canResume?'O quadro mudou ou foi removido. Seu texto continua aqui para copiar; a versão da conta não será substituída.':
  'Seu texto ficou nesta aba. Nada será gravado até você retomar a edição e escolher '+(r.base?'Salvar.':'Criar.');
 const values=(label,n,d)=>'<fieldset><legend>'+label+'</legend><label class="field">Nome<input readonly value="'+esc(n)+'"></label>'+
  '<label class="field">Descrição<textarea readonly>\n'+esc(d)+'</textarea></label></fieldset>';
 openSheet('<div class="sheet boardReviewDraft"><h2 class="sheetTitle" id="sheetTitle">Revisar rascunho de quadro</h2><p>'+explanation+'</p>'+
   values('Seu rascunho',r.name,r.description)+(current?values('Na conta',current.name,current.description):'<p>Este quadro não está na conta.</p>')+
   '<p role="alert"></p><div class="actions">'+btn('close','Fechar','ghost')+btn('dropBoardDraft','Descartar rascunho','ghost')+
   (canResume?btn('resumeBoardDraft','Retomar edição','primary'):'')+'</div></div>',null,'[data-a=close]');
 const panel=modal.firstElementChild;
 const finish=()=>{
  closeSheet(false);
  const targets=[trigger,document.getElementById('pilotBoardRecover'),document.getElementById('searchBtn'),document.querySelector('.boardAdmin summary')];
  targets.find(el=>{if(!el?.isConnected||!el.getClientRects().length)return false;const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})?.focus({preventScroll:true});
 };
 panel.addEventListener('click',e=>{
  const a=e.target.closest('[data-a]')?.dataset.a;if(!a||!routineOwned(r.owner))return;
  e.stopPropagation();if(a==='close')finish();
  if(a==='dropBoardDraft'){try{putBoardDraft(r,true);finish()}catch{panel.querySelector('[role=alert]').textContent='Não foi possível descartar o rascunho desta aba.'}}
  if(a==='resumeBoardDraft'&&canResume)boardForm(current,trigger,r);
 });
}
function chooseBoardDraft(trigger){
 if(!routineOwned(pilotOwner)||!boardDrafts.length)return;
 if(boardDrafts.length===1){reviewBoardDraft(boardDrafts[0],trigger);return}
 openSheet('<div class="sheet"><h2 id="sheetTitle">Rascunhos de quadros</h2>'+boardDrafts.map(r=>btn('selectBoardDraft',r.name||'Quadro sem nome','ghost',r.key)).join('')+btn('close','Fechar','ghost')+'</div>');
 modal.firstElementChild.addEventListener('click',e=>{
  const k=e.target.closest('[data-a=selectBoardDraft]')?.dataset.id;if(!k)return;
  e.stopPropagation();reviewBoardDraft(boardDrafts.find(r=>r.key===k),trigger);
 });
}
function boardForm(b,trigger=document.activeElement,recovery=null){
 const owner=pilotOwner,key=recovery?.id||b?.id||crypto.randomUUID(),baseRev=b?.rev||0;
 const previous=!recovery&&boardDrafts.find(r=>r.id===key);
 if(previous){reviewBoardDraft(previous,trigger);return}
 let local=recovery||{key:crypto.randomUUID(),owner,id:key,base:b?{id:b.id,rev:b.rev,order:b.order,name:b.name,description:b.description}:null,
   name:b?.name||'',description:b?.description||'',sent:false};
 const markup='<form class="boardSheet"><h2 class="sheetTitle" id="sheetTitle">'+(b?'Editar quadro':'Novo quadro')+'</h2>'+
   field('Nome do quadro','name',local.name)+'<label class="field">Descrição (opcional)<textarea name="description" rows="3">\n'+esc(local.description)+'</textarea></label>'+
   '<p class="boardSaveStatus" role="status" aria-atomic="true"></p><div class="alert" id="formError" role="alert"></div>'+
   '<div class="actions">'+btn('close','Cancelar','ghost')+'<button type="submit" class="primary">'+(b?'Salvar':'Criar')+'</button></div></form>';
 openSheet(markup,null);
 const form=modal.firstElementChild,name=form.elements.name,desc=form.elements.description,
   send=form.querySelector('[type=submit]'),cancel=form.querySelector('[data-a=close]'),message=form.querySelector('[role=status]'),error=form.querySelector('#formError');
 const live=()=>form.isConnected&&modal.open&&routineOwned(owner);
 const dirty=()=>name.value!==(b?.name||'')||desc.value!==(b?.description||'');
 const visible=el=>el&&el!==document.body&&el.isConnected&&el.getClientRects().length&&
   !el.closest('[inert],details:not([open]) :not(summary)')&&
   !(el.closest('.sidebar')&&matchMedia('(max-width:760px)').matches&&!document.body.classList.contains('drawer'));
 const returnFocus=()=>{
   const candidates=[trigger,b&&matchFocus('rename',b.id),document.querySelector('.boardAdmin summary'),
     document.querySelector('.addtile'),document.querySelector('#toggle'),page.querySelector('h1')];
   candidates.find(visible)?.focus({preventScroll:true});
 };
 let proposal=null,busy=false,lastField=name,conflict=false;
 const close=()=>{closeSheet(false);returnFocus()};
 function checkpoint(sent=local.sent,order=local.order){
   const next={...local,name:name.value,description:desc.value,sent,order};
   putBoardDraft(next);local=next;
 }
 form.addEventListener('input',()=>{
   if(!live()||busy)return;
   try{
     if(dirty()||recovery)checkpoint();else if(boardDrafts.some(r=>r.key===local.key))putBoardDraft(local,true);
     if(error.textContent===boardLocalFailure)error.textContent='';
   }catch{error.textContent=boardLocalFailure}
 });
 function cancelBoard(){
   if(!recovery&&!proposal&&!conflict&&boardDrafts.some(r=>r.key===local.key)){
     try{putBoardDraft(local,true)}catch{error.textContent='Não foi possível descartar o rascunho desta aba.';return}
   }
   close();if(proposal||conflict){notebookReadGeneration++;void pilotRefresh(true)}
 }
 function controls(){
   const fixed=busy||Boolean(proposal)||conflict;
   name.readOnly=desc.readOnly=fixed;cancel.disabled=busy;send.disabled=busy||conflict;
   cancel.textContent=proposal||conflict||recovery?'Fechar':'Cancelar';
   send.textContent=busy?'Salvando…':proposal?'Conferir gravação':b?'Salvar':'Criar';
   form.dataset.writing=String(busy);
 }
 controls();
 form.addEventListener('focusin',e=>{
   if(!busy&&(e.target===name||e.target===desc))lastField=e.target;
 });
 form.addEventListener('click',e=>{
   if(e.target.closest('[data-a=close]')!==cancel)return;
   e.stopPropagation();if(!busy)cancelBoard();
 });
 function focusInSheet(el){
   el.focus({preventScroll:true});
   const box=modal.getBoundingClientRect(),rect=el.getBoundingClientRect();
   const top=box.top+modal.clientTop+4,bottom=box.top+modal.clientTop+modal.clientHeight-4;
   if(rect.bottom>bottom)modal.scrollTop+=Math.ceil(rect.bottom-bottom);
   else if(rect.top<top)modal.scrollTop-=Math.ceil(top-rect.top);
 }
 const guard=e=>{
   if(!live())return;
   e.preventDefault();
   if(busy)return;
   if(dirty()&&!proposal&&!conflict){
     error.textContent=recovery?'Para voltar sem enviar, escolha Fechar. O rascunho ficará nesta aba.':'Para sair sem salvar, escolha Cancelar. Para manter suas alterações, continue editando.';
     focusInSheet(cancel);return;
   }
   if(proposal||conflict){focusInSheet(cancel);return}
   cancelBoard();
 };
 boardExitGuards.set(form,guard);
 form.addEventListener('submit',async e=>{
   e.preventDefault();e.stopPropagation();if(!live()||busy||conflict)return;
   // O evento select pode chegar depois da resposta. Ler o intervalo
   // nativo aqui, antes de tornar os campos somente leitura; não mutá-lo
   // em focusin/select durante a gravação ou na recuperação do foco.
   const active=document.activeElement;
   const field=active===name||active===desc?active:lastField;
   const caret=proposal?.caret||{field,range:[field.selectionStart,field.selectionEnd,field.selectionDirection]};
   // Uma falha local precisa ser visível antes de iniciar a leitura de sessão:
   // o portão pode remover o formulário de maneira síncrona.
   try{checkpoint()}catch{error.textContent=boardLocalFailure;return}
   proposal??={intent:{kind:'saveBoard',id:key,recovery:Boolean(recovery),base:local.base,
     beforeBoardWrite:row=>{try{checkpoint(true,row.order)}catch{throw Object.assign(new Error(boardLocalFailure),{code:'local-draft'})}}},
     fields:{id:key,name:name.value,description:desc.value},caret};
   busy=true;error.replaceChildren();controls();message.textContent='Salvando quadro… Aguarde a confirmação.';
   try{
     const saved=await store.saveBoard(proposal.fields,baseRev,proposal.intent);
     if(!live())return;
     const rows=pilotDB.confirmedRows();if(rows)data=rows;
     try{putBoardDraft(local,true)}catch{document.getElementById('pilotDraftWarning').textContent='Quadro salvo. O rascunho local não pôde ser apagado.'}
     closeSheet(false);
     if(b){render();returnFocus()}else await navigate({type:'board',boardId:saved.id});
   }catch(err){
     if(!live())return;
     const uncertain=['unconfirmed','unresolved'].includes(err.code);
     if(!uncertain)proposal=null;
     conflict=['conflict','unresolved'].includes(err.code);
     busy=false;message.textContent=uncertain?'O envio pode ter sido recebido. Confira aqui antes de alterar ou criar outro quadro.':'';
     error.textContent=displayError(err);
     if(err.code==='duplicate'&&err.current)error.insertAdjacentHTML('beforeend',btn('openDuplicate','Abrir quadro existente','ghost',err.current.id));
     controls();
     if(conflict)focusInSheet(cancel);
     else if(uncertain)focusInSheet(send);
     else{focusInSheet(caret.field);caret.field.setSelectionRange(...caret.range)}
   }
 });
}
function formContext(symbol, path) {
  return '<div class="entryContext">'+icon(symbol)+'<span>'+path.map(esc).join('<span class="entrySep" aria-hidden="true">/</span>')+'</span></div>';
}
function entryError(name, message) {
  const input = modal.querySelector('[name="'+name+'"]');
  if (input) {
    input.setAttribute('aria-invalid','true');
    input.setAttribute('aria-describedby','formError');
    input.focus();
  }
  throw Object.assign(new Error(message),{code:'invalid'});
}
function syncDateAction(input) {
  const section = input.closest('.entryDate');
  if (!section) return;
  const entering = section.dataset.editing === 'true';
  const filled = Boolean(input.value) || !input.validity.valid;
  input.hidden = !filled && !entering;
  section.querySelector('.noDeadline').hidden = !input.hidden;
  section.querySelector('.dateCommand').innerHTML = filled ? btn('clearDate','Remover data','ghost') :
    input.hidden ? btn('addDate','Adicionar prazo','secondary') : '';
}
function entryInputUpdated(event) {
  const input = event.target;
  if (!input.matches('.entryForm input, .subEntry input')) return;
  if (input.name === 'date') syncDateAction(input);
  if (input.hasAttribute('aria-invalid')) {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
    const error = modal.querySelector('#formError');
    if (error) error.textContent = '';
  }
}
modal.addEventListener('input',entryInputUpdated);
modal.addEventListener('change',entryInputUpdated);
const goalFieldLabels={title:'Título',unit:'Unidade',current:'Progresso',target:'Alvo',date:'Prazo'};
function proposedGoalFields(entry){
  return Object.keys(goalFieldLabels).filter(k=>!entry.old || entry.proposal[k]!==entry.old[k]);
}
function goalChangeSummary(entry){
  return proposedGoalFields(entry).map(k=>goalFieldLabels[k]+' · '+(entry.proposal[k] === ''?'Sem prazo':entry.proposal[k])).join(' / ');
}
// Ler item e revisão juntos permite decidir sem atribuir um commit a quem perdeu a resposta.
function reconcileGoal(entry,observed,approval,requireChoice=false){
  const current=observed.item, proposed=entry.proposal;
  const conflict=message=>Object.assign(new Error(message),{code:'goalConflict'});
  if(!current){
    if(entry.old)throw conflict('A meta foi removida. A proposta continua disponível para consulta.');
    return null;
  }
  if(current.type!=='goal'||current.boardId!==proposed.boardId)throw conflict('O destino da meta mudou. A proposta foi preservada.');
  const fields=proposedGoalFields(entry);
  if(!entry.old || fields.every(k=>current[k]===proposed[k]))return {saved:current};
  const original=!entry.mustReview && !requireChoice && observed.version===entry.version && current.rev===entry.old.rev;
  const approved=approval && observed.version===approval.version && current.rev===approval.itemRev;
  if(!original && !approved)return {decision:observed};
  const patch={id:current.id,type:'goal',boardId:current.boardId};
  for(const k of fields)patch[k]=proposed[k];
  return {patch,rev:current.rev,version:observed.version};
}
function showGoalComparison(form,entry,observed,again,onApply){
  const current=observed.item, proposed=entry.proposal, fields=proposedGoalFields(entry);
  const display=value=>esc(value===''?'Sem prazo':String(value));
  const pairs=fields.map(k=>'<div><strong>'+goalFieldLabels[k]+'</strong><dl><dt>No quadro</dt><dd>'+display(current[k])+
    '</dd><dt>Sua proposta</dt><dd>'+display(proposed[k])+'</dd></dl></div>').join('');
  const invalid=(fields.includes('current')?proposed.current:current.current)>(fields.includes('target')?proposed.target:current.target);
  form.classList.add('choosingGoal');
  form.querySelector('.sheetTitle').textContent='Conferir proposta';
  form.querySelector('[data-goal-comparison]')?.remove();
  const group=document.createElement('section');
  group.dataset.goalComparison='';
  group.innerHTML='<p tabindex="-1" class="decisionIntro">'+(again?'O caderno mudou novamente. Confira os valores atualizados.':
    'O caderno mudou desde o envio. Escolha o que guardar nesta meta.')+'</p><div class="goalPairs">'+pairs+'</div>'+
    (fields.some(k=>['current','target','unit'].includes(k))?'<p>Medida no quadro: '+display(current.current)+' de '+display(current.target)+' '+display(current.unit)+'.</p>':'')+
    (invalid?'<p>Com a medida atual, o progresso ultrapassaria o alvo. Confira a meta pelo lápis antes de propor outra medida.</p>':'');
  form.querySelector('.taskSendState').before(group);
  const keep=form.querySelector('[data-a=discardTaskReceipt]');
  keep.textContent='Manter o que está salvo';
  const submit=form.querySelector('[type=submit]');
  submit.hidden=true;
  form.querySelector('[data-goal-reapply]')?.remove();
  if(!invalid){
    const apply=document.createElement('button');
    apply.type='button';apply.className='primary';apply.dataset.goalReapply='';apply.textContent='Reaplicar proposta';
    apply.addEventListener('click',()=>onApply({version:observed.version,itemRev:current.rev}));
    submit.before(apply);
  }
  group.querySelector('.decisionIntro').focus();
}
function resetGoalComparison(form){
  if(!form.classList.contains('choosingGoal'))return;
  form.classList.remove('choosingGoal');
  form.querySelector('[data-goal-comparison]')?.remove();
  form.querySelector('[data-goal-reapply]')?.remove();
  form.querySelector('.sheetTitle').textContent='Editar meta';
  form.querySelector('[data-a=discardTaskReceipt]').textContent='Descartar esta proposta';
  form.querySelector('[type=submit]').hidden=false;
}
function entryReceiptButtons(bid,type='task'){
  return [...entryReceipts.values()].filter(entry=>entry.owner===pilotOwner && entry.proposal.boardId===bid && entry.proposal.type===type)
    .map(entry=>{
      const label='Rever envio de “'+entry.proposal.title+'”';
      if(entry.checking)return '<button type="button" data-id="'+esc(entry.key)+'" disabled>Conferindo envio…</button>';
      const detail=type==='goal' && entry.old?proposedGoalFields(entry).filter(k=>k!=='title').map(k=>goalFieldLabels[k]+' · '+entry.proposal[k]).join(', '):'';
      return btn('taskReceipt',label+(detail?' · '+detail:''),'ghost',entry.key||entry.proposal.id);
    }).join('');
}
function refreshEntryReceipts(){
  if(view.type!=='board')return;
  for(const type of ['task','goal']){
    const place=page.querySelector('[data-'+type+'-receipts]');
    if(!place)continue;
    const desired=document.createElement('template');
    desired.innerHTML=entryReceiptButtons(view.boardId,type);
    const remaining=new Map([...place.children].map(button=>[button.dataset.id,button]));
    for(const button of [...desired.content.children]){
      const previous=remaining.get(button.dataset.id);
      remaining.delete(button.dataset.id);
      if(!previous)place.append(button);
      else if(!previous.isEqualNode(button))previous.replaceWith(button);
    }
    for(const button of remaining.values())button.remove();
  }
}
function openEntryReceipt(id){
  const entry=entryReceipts.get(id);
  if(!entry || entry.checking || entry.owner!==pilotOwner || entry.proposal.boardId!==view.boardId)return;
  if(entry.retry){itemForm(entry.proposal.type,entry.proposal.boardId,entry.old,entry);return}
  const measure=entry.proposal.type==='goal'?'<p>'+esc(entry.proposal.current+' de '+entry.proposal.target+' '+entry.proposal.unit)+'</p>':'';
  simpleSheet('Rascunho do envio','<p>'+esc(entry.message)+'</p><p>'+esc(entry.proposal.title)+'</p>'+measure+'<p>'+
    esc(entry.proposal.date?'Prazo: '+entry.proposal.date:'Sem prazo')+'</p><div class="actions">'+
    btn('close','Fechar','ghost')+btn('discardTaskReceipt','Descartar este rascunho','ghost',id)+'</div>');
}
function itemForm(t,bid,old,recovery) {
  if(old && !recovery && !item(old.id))return;
  const goal = t === 'goal';
  const entryId = recovery?.proposal.id || old?.id || crypto.randomUUID();
  const subject = goal?'meta':'tarefa';
  let shown=recovery?.proposal || old;
  if(goal && recovery?.old){
    const current=item(entryId);
    if(current?.boardId===bid && current.type==='goal'){
      shown={...current};
      for(const field of proposedGoalFields(recovery))shown[field]=recovery.proposal[field];
    }
  }
  const entryRevision=old?.rev || 0;
  const origin=view, owner=pilotOwner;
  let attempt=recovery, choiceToSubmit=null;
  const title = old ? (goal?'Editar meta':'Editar tarefa') : (goal?'Nova meta':'Nova tarefa');
  const saveLabel = old ? 'Salvar alterações' : (goal?'Criar meta':'Criar tarefa');
  const progressFields = goal ? '<fieldset class="entryMeasure"><legend>Como medir</legend><div class="entryNumbers">'+
    field('Progresso atual','current',shown?.current??0,'text','inputmode="decimal"')+
    field('Alvo','target',shown?.target??'','text','inputmode="decimal" placeholder="5"')+'</div>'+
    field('Unidade','unit',shown?.unit??'','text','placeholder="Ex.: prateleiras"')+'</fieldset>' : '';
  const fields = '<form class="entryForm"'+(old?' data-existing-item="'+esc(old.id)+'"':'')+(goal?' data-goal-entry':'')+' novalidate>'+formContext(t,[board(bid).name])+
    '<h2 class="sheetTitle" id="sheetTitle">'+title+'</h2>'+
    field('Título','title',shown?.title??'','text','autocomplete="off"')+progressFields+
    '<div class="entryDate"><label class="field">Prazo <span class="optional">opcional</span><input name="date" type="date"></label><span class="noDeadline">Sem prazo</span><div class="dateCommand"></div></div>'+
    '<p class="taskSendState" role="status"></p>'+
    '<div class="alert" id="formError" role="alert"></div><div class="actions">'+btn('close','Cancelar','ghost')+'<button type="submit" class="primary">'+saveLabel+'</button></div></form>';
  openSheet(fields, async v => {
    const form = modal.querySelector('.entryForm');
    const approval=choiceToSubmit;
    choiceToSubmit=null;
    if(goal && attempt)v=attempt.proposal;
    for (const input of form.querySelectorAll('[aria-invalid]')) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
    const title = v.title.trim();
    if (!title) entryError('title',goal?'Dê um título à meta.':'Dê um título à tarefa.');
    const obj = {id:old?.id,boardId:bid,type:t,title,date:v.date||''};
    if (goal) {
      const current=goalInteger(v.current),target=goalInteger(v.target);
      if (v.current===''||!Number.isSafeInteger(current)||current<0) entryError('current','Use um progresso inteiro a partir de zero, sem vírgula ou ponto.');
      if (v.target===''||!Number.isSafeInteger(target)||target<1) entryError('target','Use um alvo inteiro maior que zero, sem vírgula ou ponto.');
      if (current>target) entryError('current','O progresso atual precisa ser igual ou menor que o alvo.');
      if (!v.unit.trim()) entryError('unit','Informe a unidade da meta, como páginas ou prateleiras.');
      Object.assign(obj,{current,target,unit:v.unit.trim()});
    } else obj.done = old?.done ?? false;
    if (!form.elements.date.validity.valid) entryError('date','Complete a data ou deixe o prazo em branco.');
    const onlyProgress=goal&&old&&old.current!==obj.current&&old.target===obj.target&&old.unit===obj.unit&&
      old.title===obj.title&&(old.date||'')===obj.date;
    const intent=onlyProgress?{kind:'goal',id:old.id,rowRev:old.rev,value:obj.current}:undefined;
    let saved;
    obj.id=entryId;
    const owned=()=>!pilotLocked && pilotOwner===owner && frameElement?.isConnected && frameElement.dataset.owner===owner;
    if(!owned() || form.dataset.taskSending || (form.querySelector('[type=submit]').hidden && !approval))return;
    const submit=attempt || {owner,key:goal?crypto.randomUUID():entryId,proposal:Object.freeze({...obj}),version:pilotDB.version,old,intent};
    const proposal=submit.proposal;
    let reconciled=false;
    let checking=Boolean(attempt);
    if(goal && attempt)entryReceipts.set(submit.key,{...attempt,checking:true});
    else if(!goal)entryReceipts.delete(entryId);
    refreshEntryReceipts();
    const live=()=>owned() && view===origin && modal.open && form.isConnected;
    const dismiss=form.querySelector('[data-a=close]');
    const controls=[...form.querySelectorAll('input,.dateCommand button')];
    const discard=form.querySelector('[data-a=discardTaskReceipt]');
    if(discard)controls.push(discard);
    const apply=form.querySelector('[data-goal-reapply]');
    if(apply)controls.push(apply);
    controls.forEach(control=>control.disabled=true);
    form.dataset.taskSending='true';
    dismiss.textContent='Fechar';
    const feedback=form.querySelector('#formError');
    feedback.textContent='';
    const sending=form.querySelector('.taskSendState');
    sending.textContent='Enviando '+subject+'. Fechar a folha mantém o envio.';
    const offerDecision=(observed,again)=>{
      notebookReadGeneration++;
      attempt={...submit,retry:true,mustReview:true};
      entryReceipts.set(submit.key,attempt);refreshEntryReceipts();
      if(!live()){
        notice('A proposta precisa de uma decisão. Use Rever envio no quadro.');
        if(!modal.open)void pilotRefresh(true);
        return;
      }
      showGoalComparison(form,submit,observed,again,choice=>{
        if(!live() || form.dataset.taskSending)return;
        choiceToSubmit=choice;
        form.requestSubmit(form.querySelector('[type=submit]'));
      });
    };
    try{
      let payload=proposal,revision=entryRevision,version=submit.version,intentToSave=submit.intent;
      if(attempt){
        const observed=await pilotDB.readSubmittedTask(entryId,{withVersion:goal});
        if(!owned())return;
        checking=false;
        const existing=goal?observed.item:observed;
        if(goal){
          const plan=reconcileGoal(submit,observed,approval);
          if(plan?.decision){offerDecision(observed,Boolean(approval));return}
          if(plan?.saved){saved=plan.saved;reconciled=true;}
          if(plan?.patch){
            payload=plan.patch;revision=plan.rev;version=plan.version;
            if(intentToSave && (approval || intentToSave.rowRev!==revision)){
              pilotDB.discardGoalIntent(intentToSave);
              submit.intent=intentToSave={...intentToSave,rowRev:revision};
            }
          }
        }else if(existing && existing.rev>entryRevision){
          const fields=['type','boardId','title','done','date'];
          if(!fields.every(k=>existing[k]===proposal[k])){
            throw Object.assign(new Error('A '+subject+' mudou na conta. Feche a folha e abra a versão guardada antes de editar.'),{code:'conflict'});
          }
          saved=existing;
          reconciled=true;
        }
      }
      if(!saved && owned()){
        try{saved=await store.saveItem(payload,revision,intentToSave,version);}
        catch(error){
          if(error.code!=='conflict'||!goal||!attempt||!submit.old||!owned())throw error;
          // O CAS recusou. Esta releitura só oferece outra decisão; nunca tenta outra escrita.
          checking=true;
          const latest=await pilotDB.readSubmittedTask(entryId,{withVersion:true});
          if(!owned())return;
          checking=false;
          const plan=reconcileGoal(submit,latest,null,true);
          if(plan.saved){saved=plan.saved;reconciled=true;}
          else{offerDecision(latest,true);return}
        }
      }
      if(!owned())return;
      if(goal){
        entryReceipts.delete(submit.key);
        refreshEntryReceipts();
      }
      if(reconciled)notice((goal?'Meta conferida no quadro: ':'Tarefa já salva: ')+nameOf(saved)+'.','success');
      if(!live()){
        notebookReadGeneration++;
        if(!reconciled)notice((goal?'Meta salva: ':'Tarefa salva: ')+nameOf(saved)+'.','success');
        if(!modal.open)void pilotRefresh();
        return;
      }
    }catch(error){
      if(!owned() || error.code==='discarded')return;
      const uncertain=checking || error.code==='network' || (error.code==='invalid' && error.message==='Não foi possível confirmar a revisão salva.');
      const msg=uncertain?'O envio ainda não foi confirmado. Confira o mesmo envio antes de editar a '+subject+'.'+(goal?' Descartar encerra as tentativas nesta aba. Uma alteração já recebida pela conta pode ter sido salva. O rascunho fica nesta aba até recarregar ou sair.':''):
        error.code==='goalConflict'?error.message:
        error.code==='conflict'?(goal?'O caderno mudou. Confira a versão atual da meta. A proposta continua disponível.':'O caderno mudou. Esta tentativa não gravou alterações. Confira a tarefa no quadro antes de editar.'):displayError(error);
      attempt=uncertain?{...submit,retry:true,message:msg}:null;
      entryReceipts.set(submit.key,attempt || {...submit,retry:false,message:msg});
      refreshEntryReceipts();
      if(!live()){
        notebookReadGeneration++;
        notice('Envio de “'+title+'”: '+(uncertain?'sem confirmação. Use Rever envio no quadro.':msg));
        if(!modal.open)void pilotRefresh();
        return;
      }
      if(goal)resetGoalComparison(form);
      feedback.textContent=msg;
      if(approval){feedback.tabIndex=-1;feedback.focus();}
      if(goal && !form.querySelector('[data-a=discardTaskReceipt]')){
        feedback.insertAdjacentHTML('afterend',btn('discardTaskReceipt','Descartar esta proposta','ghost',submit.key));
      }
      if(error.code==='conflict' || (goal && !uncertain)){
        form.querySelector('[type=submit]').hidden=true;
        dismiss.textContent='Fechar';
      }
      return;
    }finally{
      if(form.isConnected){
        sending.textContent='';
        delete form.dataset.taskSending;
        controls.forEach(control=>control.disabled=false);
        if(attempt || (goal && form.querySelector('[type=submit]').hidden))lockEntryProposal(form);
        if(!form.querySelector('[type=submit]').hidden)dismiss.textContent=goal && attempt?'Fechar':'Cancelar';
      }
    }
    record(saved);
    closeSheet();
    if(view.type==='board'){
      render();
      (matchFocus('editItem',saved.id)||matchFocus('newItem',t))?.focus();
    }else await navigate({type:'board',boardId:bid});
  },'#first',!old);
  const dateInput=modal.querySelector('[name=date]');
  dateInput.value=shown?.date??'';
  syncDateAction(dateInput);
  if(recovery){
    lockEntryProposal(modal.querySelector('form'));
    const message=modal.querySelector('#formError');
    if(goal && recovery.old)modal.querySelector('.taskSendState').textContent='Campos desta proposta: '+goalChangeSummary(recovery)+'.';
    else message.textContent=recovery.message;
    if(goal)modal.querySelector('[data-a=close]').textContent='Fechar';
    if(goal)message.insertAdjacentHTML('afterend',btn('discardTaskReceipt','Descartar esta proposta','ghost',recovery.key));
  }
}
function lockEntryProposal(form){
  for(const input of form.querySelectorAll('input'))input.readOnly=true;
  form.querySelectorAll('.dateCommand button').forEach(button=>button.disabled=true);
  form.querySelector('[type=submit]').textContent=form.querySelector('.entryMeasure')?'Conferir envio':'Conferir e reenviar';
}


// Uma reflexão começa como rascunho desta aba e só se torna nota por confirmação.
const reflectionDrafts=new Map();
const reflectionKey=(owner,boardId)=>'eq:review-reflection:v1:'+owner+':'+boardId;
function getReflection(owner,boardId) {
  const key=reflectionKey(owner,boardId);
  if(reflectionDrafts.has(key))return reflectionDrafts.get(key);
  let entry;
  try{
    const raw=sessionStorage.getItem(key);
    if(raw && raw.length<=512000){
      const obj=JSON.parse(raw);
      if(obj.owner===owner && obj.boardId===boardId && typeof obj.id==='string' &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(obj.id) && typeof obj.title==='string' && typeof obj.body==='string' &&
        (obj.attempt===null || Number.isSafeInteger(obj.attempt)&&obj.attempt>=1)) entry=obj;
    }
  }catch{}
  entry=entry||{owner,boardId,id:crypto.randomUUID(),title:'',body:'',attempt:null};
  entry.volatile=false;
  reflectionDrafts.set(key,entry);
  return entry;
}
function keepReflection(entry) {
  const {owner,boardId,id,title,body,attempt}=entry;
  const key=reflectionKey(owner,boardId);
  try{
    if(!title&&!body&&attempt===null)sessionStorage.removeItem(key);
    else{
      const raw=JSON.stringify({owner,boardId,id,title,body,attempt});
      if(raw.length>512000)throw new Error();
      sessionStorage.setItem(key,raw);
    }
    entry.volatile=false;
  }catch{
    entry.volatile=Boolean(title||body||attempt!==null);
    // Uma cópia anterior poderia reabrir como editável depois de um envio sem resposta.
    try{sessionStorage.removeItem(key);}catch{}
  }
}
function removeReflection(entry) {
  const key=reflectionKey(entry.owner,entry.boardId);
  try{sessionStorage.removeItem(key);}catch{}
  reflectionDrafts.delete(key);
}
function reflectionForm(boardId) {
  const destination=board(boardId),owner=pilotOwner;
  if(!owner||pilotLocked||view.type!=='review'||view.boardId!==boardId||!destination)return;
  notice('');
  const entry=getReflection(owner,boardId);
  let shownName=destination.name;
  const markup='<form class="entryForm reflectionForm" novalidate data-board-id="'+esc(boardId)+'">'+
    formContext('write',['Revisão do quadro'])+'<h2 id="sheetTitle" class="sheetTitle">Escrever reflexão</h2>'+
    '<p class="reflectionDestination">Guardar no quadro <strong></strong></p>'+
    '<label class="field"><span>Título <span class="optional">(opcional)</span></span><input name="title" autocomplete="off"></label>'+
    '<label class="field">Sua reflexão<textarea id="reflectionBody" name="body" rows="6" required aria-describedby="reflectionDraftStatus"></textarea></label>'+
    '<p id="reflectionDraftStatus" class="reflectionDraftStatus" role="status"></p>'+
    '<div id="formError" class="alert" role="alert"></div>'+
    '<button type="button" class="secondary" data-reflection-new hidden>Preparar nova nota com este texto</button>'+
    '<div class="actions"><button type="button" class="ghost" data-a="close">Fechar</button>'+
    '<button type="submit" class="primary">Salvar nota</button></div></form>';
  openSheet(markup,submit,'[name=body]',true);
  const form=modal.querySelector('.reflectionForm'),body=form.elements.body,title=form.elements.title;
  const submitButton=form.querySelector('[type=submit]'),fresh=form.querySelector('[data-reflection-new]');
  const error=form.querySelector('#formError'),status=form.querySelector('.reflectionDraftStatus');
  const live=()=>ready&&!pilotLocked&&pilotOwner===owner&&frameElement?.dataset.owner===owner&&modal.open&&form.isConnected;
  const displayDestination=()=>{form.querySelector('.reflectionDestination strong').textContent=shownName};
  displayDestination();body.value=entry.body;title.value=entry.title;
  function syncControls(){
    const checking=entry.attempt!==null;
    title.readOnly=body.readOnly=checking;
    submitButton.textContent=checking?'Conferir gravação':'Salvar nota';
    status.textContent=entry.volatile?(checking?'A confirmação está só nesta página. Confira a gravação agora. Se recarregar, procure a nota no quadro antes de escrever novamente.':'O rascunho está só nesta página. Você pode salvar a nota. Copie o texto antes de recarregar ou fechar a aba.'): 
      checking?'A confirmação está pendente. Confira a gravação antes de continuar.':
      entry.title||entry.body?'Rascunho guardado nesta aba. Fechar conserva o texto.':'A nota só será criada quando você escolher Salvar nota.';
  }
  syncControls();
  form.addEventListener('input',()=>{
    if(!live()||entry.attempt!==null)return;
    entry.title=title.value;entry.body=body.value;keepReflection(entry);syncControls();
    error.replaceChildren();body.removeAttribute('aria-invalid');body.setAttribute('aria-describedby','reflectionDraftStatus');
  });
  fresh.addEventListener('click',()=>{
    if(!live()||fresh.hidden||form.dataset.writing)return;
    entry.id=crypto.randomUUID();entry.attempt=null;keepReflection(entry);
    fresh.hidden=true;error.replaceChildren();syncControls();body.focus();
  });
  function finished(saved){
    removeReflection(entry);record(saved);closeSheet();render();
    const dest=board(boardId);
    notice('Nota salva em '+(dest?.name||shownName)+'. ','success');
    const a=document.createElement('a');a.href=workspaceHref(boardId,saved.id);a.target='_top';
    a.dataset.a='reflectionSaved';a.dataset.id=saved.id;a.textContent='Abrir nota';$('#notice').append(a);a.focus();
  }
  async function verify(){
    const snapshot=await store.load();
    if(!live())return;
    data=snapshot;
    const current=item(entry.id),dest=board(boardId);
    if(!dest){error.textContent='O quadro foi removido. Copie o texto para guardá-lo em outro lugar.';return}
    shownName=dest.name;displayDestination();
    if(current?.type==='note' && current.boardId===boardId && current.body===entry.body && current.title===entry.title.trim()){
      finished(current);return;
    }
    if(!current && pilotDB.version===entry.attempt){
      entry.attempt=null;keepReflection(entry);syncControls();
      error.textContent='A nota ainda não foi gravada. Confira o texto e escolha Salvar nota para tentar novamente.';
      return;
    }
    error.textContent=current?'A nota deste pedido mudou em outra sessão. O texto do rascunho foi preservado.':
      'O caderno mudou e a nota não foi encontrada. Ela pode ter sido excluída. O texto do rascunho foi preservado.';
    fresh.hidden=false;
  }
  async function submit(values){
    if(!live()||form.dataset.writing)return;
    error.replaceChildren();fresh.hidden=true;
    if(entry.attempt===null && !values.body?.trim()){
      error.textContent='Escreva sua reflexão antes de salvar.';body.setAttribute('aria-invalid','true');
      body.setAttribute('aria-describedby','formError');body.focus();return;
    }
    const checking=entry.attempt!==null;
    form.dataset.writing='true';form.querySelector('[data-a=close]').disabled=true;
    title.readOnly=body.readOnly=true;
    try{
      if(checking){await verify();return}
      const dest=board(boardId);
      if(!dest){error.textContent='O quadro foi removido. Copie o texto antes de sair.';return}
      if(dest.name!==shownName){
        shownName=dest.name;displayDestination();
        error.textContent='O quadro mudou de nome. Confira o destino e salve novamente.';return;
      }
      entry.title=values.title;entry.body=values.body;entry.attempt=pilotDB.version;
      keepReflection(entry);
      const saved=await store.saveItem({id:entry.id,type:'note',boardId,title:entry.title,body:entry.body},0,
        {kind:'addReflection',id:entry.id},entry.attempt);
      if(live())finished(saved);
    }catch(e){
      if(!live())return;
      if(!checking && e.code==='conflict'){
        // Este CAS foi recusado. Releia o destino antes de permitir um novo gesto.
        try{
          const snapshot=await store.load();if(!live())return;data=snapshot;
          const existing=item(entry.id),dest=board(boardId);
          if(existing||!dest){error.textContent='O destino ou a nota mudou em outra sessão. Confira a gravação.';return}
          entry.attempt=null;keepReflection(entry);shownName=dest.name;displayDestination();
          error.textContent='O caderno mudou em outra sessão. Confira o destino e escolha Salvar nota novamente.';
        }catch{if(live())error.textContent='Não foi possível conferir o destino. O rascunho foi preservado.';}
      }else if(live()){
        error.textContent=entry.attempt!==null?'Não foi possível confirmar a gravação. Seu texto está aqui. Escolha Conferir gravação.':displayError(e);
      }
    }finally{
      if(live()){delete form.dataset.writing;form.querySelector('[data-a=close]').disabled=false;syncControls();}
    }
  }
}

// Recibo da tarefa já persistida. A repetição nunca volta a chamar saveItem.
async function chooseCapturedTask(id,source,intendedDay){
  const visit=choiceVisit,same=()=>view===source&&visit===choiceVisit&&view.type==='focus'&&view.period!=='proximos'&&!pilotLocked&&frameElement.getClientRects().length;
  if(!same())return;
  const saved=item(id),dest=saved&&board(saved.boardId);
  if(!dest||saved.type!=='task'||saved.done)return;
  const prefix='Tarefa guardada em '+dest.name+'. ';
  let selected=false;
  try {
    if(dayChoices.phase!=='ready')await editDayChoice('dayChoiceRetry');
    if(same()&&dayChoices.day===intendedDay)selected=await editDayChoice('dayChoiceAdd',id,null,true);
  }catch{/* A tarefa já foi confirmada, ainda que o navegador não possa salvar a escolha. */}
  if(!same())return;
  const previous=document.activeElement;
  const returnFocus=choiceFocusHere()&&!modal.open&&(previous===document.body||previous.matches('#dayChoiceHeading,[data-a=focusCaptureTask],[data-captured-choice]'));
  if(selected){
    notice(prefix.trimEnd(),'success');
    if(returnFocus)$('#dayChoiceHeading')?.focus({preventScroll:true});
  }else{
    notice(prefix+(intendedDay&&dayChoices.verified&&intendedDay!==dayChoices.day?'O dia mudou. ':'')+'A escolha para hoje não foi confirmada. ');
    const retry=document.createElement('button');retry.type='button';retry.className='ghost';
    retry.dataset.capturedChoice=id;retry.textContent='Escolher esta tarefa para hoje';
    retry.addEventListener('click',async()=>{
      if(retry.disabled||!same())return;
      retry.disabled=true;
      // O clique é uma nova intenção para o dia atual, não uma repetição da criação.
      try{await pilotSyncDay(true)}catch{}
      await chooseCapturedTask(id,source,dayChoices.day);
      retry.disabled=false;
    });
    $('#notice').append(retry);if(returnFocus)retry.focus({preventScroll:true});
  }
}
function captureTaskForm(forToday=false) {
  const source=view,intendedDay=dayChoices.day;
  const sheetName=forToday?'Criar e escolher para hoje':'Capturar tarefa';
  if (!data.boards.length) {
    simpleSheet(sheetName,'<p>Crie seu primeiro quadro para guardar uma tarefa nele.</p>'+
      '<div class="actions">'+btn('close','Cancelar','ghost')+btn('newBoard','Criar quadro','primary')+'</div>');
    return;
  }
  const boardOptions=()=>'<option value="">Escolha um quadro</option>'+data.boards.map(b=>
    '<option value="'+esc(b.id)+'">'+esc(b.name)+'</option>').join('');
  const fields='<form class="entryForm captureForm" novalidate>'+formContext('task',['Meus quadros'])+
    '<h2 class="sheetTitle" id="sheetTitle">'+sheetName+'</h2>'+(forToday?'<p>Guarde no quadro e inclua na seleção de hoje deste navegador. O prazo é independente.</p>':'')+
    field('O que você quer fazer?','title','','text','autocomplete="off"')+
    '<label class="field captureDestination">Guardar no quadro<select name="boardId" required>'+
    boardOptions()+'</select></label>'+
    '<div class="entryDate"><label class="field">Prazo <span class="optional">opcional</span><input name="date" type="date"></label>'+
    '<span class="noDeadline">Sem prazo</span><div class="dateCommand"></div></div>'+
    '<label class="capturePin"><input name="pinned" type="checkbox"> Fixar no quadro</label>'+
    '<div class="alert" id="formError" role="alert"></div><div class="actions">'+btn('close','Cancelar','ghost')+
    '<button type="submit" class="primary">'+(forToday?'Guardar e escolher para hoje':'Guardar tarefa')+'</button></div></form>';
  // A mesma folha conserva o ID numa nova tentativa após perda da confirmação da rede.
  const captureId=crypto.randomUUID();
  openSheet(fields,async values=>{
    const form=modal.querySelector('.captureForm');
    for (const control of form.querySelectorAll('[aria-invalid]')) {
      control.removeAttribute('aria-invalid');
      control.removeAttribute('aria-describedby');
    }
    const title=values.title.trim();
    if(!title)entryError('title','Dê um título à tarefa.');
    if(!board(values.boardId))entryError('boardId','Escolha o quadro em que a tarefa ficará guardada.');
    if(!form.elements.date.validity.valid)entryError('date','Complete a data ou deixe o prazo em branco.');
    const controls=[...form.querySelectorAll('input,select,button:not([type="submit"])')];
    controls.forEach(control=>control.disabled=true);
    try {
      const proposed={id:captureId,type:'task',title,boardId:values.boardId,
        date:values.date||'',pinned:values.pinned==='on',done:false};
      let saved;
      try {
        saved=await store.saveItem(proposed);
      } catch(error) {
        if(error.code!=='conflict')throw error;
        data=await store.load();
        if(pilotLocked)return;
        const existing=item(captureId);
        if(existing && Object.keys(proposed).every(key=>existing[key]===proposed[key])) {
          saved=existing;
        } else {
          form.elements.boardId.innerHTML=boardOptions();
          form.elements.boardId.value=board(values.boardId)?values.boardId:'';
          const message=existing?'A tarefa já foi guardada e mudou em outra sessão. Abra o quadro para conferir.':
            'Os quadros foram atualizados. Confira o destino e guarde novamente.';
          entryError('boardId',message);
        }
      }
      if(pilotLocked)return;
      record(saved);
      closeSheet();
      render();
      if(forToday){await chooseCapturedTask(saved.id,source,intendedDay);return;}
      notice('Tarefa guardada em '+board(saved.boardId).name+'. ','success');
      const link=document.createElement('a');
      link.href=workspaceHref(saved.boardId,saved.id);
      link.target='_top';link.dataset.a='capturedTask';link.textContent='Abrir tarefa';
      $('#notice').append(link);
      link.focus();
    } finally {
      controls.forEach(control=>control.disabled=false);
      if(modal.open)form.querySelector('[aria-invalid="true"]')?.focus();
    }
  },'#first',true);
  syncDateAction(modal.querySelector('[name=date]'));
}

async function createIn(t,bid){if(!await flush())return;if(!data.boards.length){boardForm(null);return}if(!bid){formSheet('Escolher quadro','<label class="field">Guardar em<select id="first" name="boardId">'+data.boards.map(b=>'<option value="'+b.id+'">'+esc(b.name)+'</option>').join('')+'</select></label>','Continuar',async v=>{closeSheet();await createIn(t,v.boardId)});return}if(t==='note')await navigate({type:'note',boardId:bid,id:crypto.randomUUID()});else if(t==='routine')routineEditor(bid);else itemForm(t,bid)}
function cleanTrail(){
 for(const id of taskPreferences.keys())if(!board(id))taskPreferences.delete(id);
 for(const [url,{view:v}] of viewPositions)if((v.boardId&&!board(v.boardId))||(v.type==='note'&&!item(v.id)))viewPositions.delete(url);
}
// O domínio guarda a versão da prévia. A confirmação devolve o mesmo objeto ao CAS.
let notebookReadGeneration=0,notebookAppliedGeneration=0;
function moveReceipt(){
  const r=view.moveReceipt;
  if(!r||view.type!=='board'||view.boardId!==r.from)return '';
  const current=item(r.id);
  const open=current?.type==='task'?navAnchor(workspaceHref(current.boardId,r.id),'movedTask',r.id,'moveReceiptLink','Abrir tarefa'):'';
  return '<div class="moveReceipt" role="status"><span>'+esc('“'+r.title+'” foi movida para '+r.toName+'.')+'</span>'+open+'</div>';
}
function moveTaskSheet(source){
  if(!source || source.type!=='task' || source.boardId!==view.boardId || view.type!=='board')return;
  const from=board(source.boardId),identity=pilotOwner;
  const destinations=rows=>rows.filter(b=>b.id!==from.id);
  const choices=rows=>'<option value="">Escolha outro quadro</option>'+destinations(rows).map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name)+'</option>').join('');
  if(!destinations(data.boards).length){
    simpleSheet('Mover tarefa','<p>Crie outro quadro para poder mover esta tarefa.</p><div class="actions">'+btn('close','Fechar','secondary')+'</div>');
    return;
  }
  const fields='<form class="entryForm moveTaskForm" novalidate>'+formContext('task',['Tarefa'])+
    '<h2 id="sheetTitle" class="sheetTitle">Mover tarefa</h2><p class="moveTaskIdentity"><strong>'+esc(nameOf(source))+'</strong><span>Quadro de origem · '+esc(from.name)+'</span></p>'+
    '<label class="field">Quadro de destino<select name="destination" id="moveDestination" required>'+choices(data.boards)+'</select></label>'+
    '<div id="moveImpact" class="moveImpact" aria-live="polite" aria-busy="false"><p>Escolha o destino para conferir a mudança.</p></div>'+
    '<div id="formError" class="alert" role="alert"></div>'+
    '<div class="actions">'+btn('close','Cancelar','ghost')+'<button type="submit" class="primary" disabled>Mover tarefa</button></div></form>';
  openSheet(fields,null,'#moveDestination',true);
  const form=modal.querySelector('.moveTaskForm'),select=form.elements.destination,submit=form.querySelector('[type=submit]'),
    cancel=form.querySelector('[data-a=close]'),impact=form.querySelector('#moveImpact'),error=form.querySelector('#formError');
  let preview=null,generation=0;
  const live=()=>!pilotLocked&&pilotOwner===identity&&modal.open&&form.isConnected;
  function failure(e,checking){
    preview=null;submit.disabled=true;
    impact.setAttribute('aria-busy','false');
    impact.innerHTML='<p>Confira uma prévia atual antes de mover.</p>';
    error.textContent=e?.code==='conflict'||e?.code==='invalid'?'A tarefa, um vínculo ou um dos quadros mudou. Atualize a prévia para conferir.':
      checking?'Não foi possível consultar os vínculos. Tente atualizar a prévia.':'Não foi possível confirmar a transferência. Confira a situação atual antes de tentar novamente.';
    const retry=document.createElement('button');retry.className='ghost moveRetry';retry.type='button';retry.textContent='Atualizar prévia';
    error.append(retry);retry.addEventListener('click',()=>void inspect(true));
  }
  async function inspect(reload=false){
    const ticket=++generation,id=select.value;
    preview=null;submit.disabled=true;error.textContent='';
    if(!id&&!reload){impact.innerHTML='<p>Escolha o destino para conferir a mudança.</p>';impact.setAttribute('aria-busy','false');return}
    impact.textContent='Conferindo a tarefa e os vínculos…';impact.setAttribute('aria-busy','true');
    try{
      if(reload){
        const fresh=await store.load();
        if(!live()||ticket!==generation)return;
        const latest=fresh.items.find(i=>i.id===source.id&&i.type==='task');
        select.innerHTML=choices(fresh.boards);select.value=id;
        if(!latest||latest.boardId!==from.id){
          impact.textContent=latest?'A tarefa já está em outro quadro. Feche a folha para atualizar a origem.':'A tarefa já foi removida. Feche a folha para atualizar a origem.';
          impact.setAttribute('aria-busy','false');select.disabled=true;cancel.focus();return;
        }
        if(!select.value){impact.textContent='O destino anterior não está disponível. Escolha outro quadro.';impact.setAttribute('aria-busy','false');select.focus();return}
      }
      const proposal=await store.previewMoveTask(source.id,id);
      if(!live()||ticket!==generation||select.value!==id)return;
      if(proposal.source.id!==from.id)throw {code:'conflict'};
      preview=proposal;
      select.selectedOptions[0].textContent=proposal.destination.name;
      form.querySelector('.moveTaskIdentity strong').textContent=proposal.task.title;
      form.querySelector('.moveTaskIdentity span').textContent='Quadro de origem · '+proposal.source.name;
      const links=proposal.links,n=links.length;
      const summary=n===1?'1 vínculo será desfeito. A ligação será retirada dos dois itens.':n>1?n+' vínculos serão desfeitos. A ligação será retirada da tarefa e de cada item abaixo.':'Esta tarefa não tem vínculos para desfazer.';
      const list=n?'<ul class="movePeers" tabindex="0" aria-label="Vínculos que serão removidos">'+links.map(peer=>
          '<li><span class="movePeerType">'+esc(labels[peer.type])+'</span><strong>'+esc(peer.title||'Nota sem título')+'</strong></li>').join('')+'</ul>':'';
      impact.innerHTML='<h3>Ao mover para '+esc(proposal.destination.name)+'</h3><p>'+esc(summary)+'</p>'+list+
        '<p class="movePreserved">A tarefa leva suas subtarefas, prazo, conclusão e fixação. Os demais itens ficam neste quadro.</p>';
      impact.setAttribute('aria-busy','false');submit.disabled=false;
      if(reload)submit.focus();
    }catch(e){if(live()&&ticket===generation)failure(e,true)}
    finally{notebookReadGeneration++;if(!modal.open)void pilotRefresh(true)}
  }
  select.addEventListener('change',()=>void inspect());
  form.addEventListener('submit',async event=>{
    event.preventDefault();event.stopPropagation();
    const acknowledged=preview;
    if(!live()||!acknowledged||submit.disabled||acknowledged.destination.id!==select.value)return;
    form.dataset.writing='true';submit.disabled=true;select.disabled=true;cancel.disabled=true;error.textContent='';
    try{
      const moved=await store.moveTask(acknowledged);
      if(!live())return;
      record(moved.task);for(const peer of moved.peers)record(peer);
      closeSheet();
      if(view.itemId===source.id)view={type:'board',boardId:from.id};
      view.moveReceipt={id:source.id,from:from.id,title:moved.task.title,toName:acknowledged.destination.name};
      render('replace');(matchFocus('movedTask',source.id)||$('#taskPanelHeading'))?.focus();
    }catch(e){
      if(live()){failure(e,false);error.querySelector('button')?.focus()}
    }finally{
      notebookReadGeneration++;delete form.dataset.writing;cancel.disabled=false;select.disabled=false;
      if(!modal.open)void pilotRefresh(true);
    }
  });
}
function sheetCommitPending(){
  if(!modal.open)return false;
  const submit=modal.querySelector('[type=submit]:disabled');
  return Boolean(submit && !submit.form?.matches('.focusTaskPicker') && (!submit.form?.matches('.moveTaskForm,.templateReview')||submit.form.dataset.writing==='true'));
}

function removeForm(i){
 if(!i)return;
 const label=labels[i.type].toLowerCase(),sub=i.subtasks?.length||0,count=i.links?.length||0;
 const impact=[sub?sub+' subtarefa(s) também serão excluídas.':'',count?count+' vínculo(s) serão removidos. Os itens relacionados serão preservados.':''].filter(Boolean).join(' ');
 formSheet('Excluir '+label,'<p class="wrap">Excluir '+label+' “'+esc(nameOf(i))+'” de '+esc(board(i.boardId).name)+'?</p>'+(i.type==='note'&&i.body?'<p class="confirmImpact wrap">Início da nota: '+esc(Array.from(i.body.trim()).slice(0,90).join(''))+'</p>':'')+(impact?'<p class="confirmImpact">'+esc(impact)+'</p>':''),'Excluir',async()=>{
  await store.removeItem(i.id,i.rev);data=await store.load();closeSheet();cleanTrail();
  if(view.type==='note'&&draft?.id===i.id){draft=null;clearTimeout(timer);view={type:'board',boardId:i.boardId}}
  render();const target=i.type==='note'?matchFocus('newNote'):matchFocus('newItem',i.type);target?.focus()
 },true);modal.querySelector('[data-a="close"]').focus()
}
function removeBoardForm(b){
 if(!b)return;const contents=itemsOf(b.id),counts=['goal','task','note'].map((t,idx)=>{const n=contents.filter(i=>i.type===t).length;return n+' '+[['meta','metas'],['tarefa','tarefas'],['nota','notas']][idx][Number(n!==1)]}).join(', ');
 const routines=data.routines.filter(r=>r.boardId===b.id),keys=new Set(routines.map(r=>r.id)),checks=data.routineChecks.filter(c=>keys.has(c.routineId));
 const routineCount=routines.length+(routines.length===1?' rotina':' rotinas'),checkCount=checks.length+(checks.length===1?' realização':' realizações');
 formSheet('Excluir quadro','<p class="wrap">Excluir o quadro “'+esc(b.name)+'”?</p><p class="confirmImpact">'+counts+', '+routineCount+' e '+checkCount+'. Todo o conteúdo deste quadro será excluído, incluindo subtarefas, vínculos e o histórico das rotinas. Os outros quadros serão preservados.</p>','Excluir quadro',async()=>{
  await store.removeBoard(b.id,b.rev,contents,routines,checks);data=await store.load();closeSheet();draft=null;cleanTrail();view={type:'home'};render();$('#scroll').scrollTop=0;focusView()
 },true);modal.querySelector('[data-a="close"]').focus()
}
modal.addEventListener('submit',async e=>{e.preventDefault();const form=e.target,submit=form.querySelector('[type=submit]');if(submit.disabled)return;submit.disabled=true;try{await dialogSubmit(Object.fromEntries(new FormData(form)))}catch(err){const box=modal.open && form.isConnected && form.querySelector('#formError');if(box){box.textContent=displayError(err);if(err.code==='duplicate')box.insertAdjacentHTML('beforeend',btn('openDuplicate','Abrir quadro existente','ghost',err.current.id));if(err.code==='conflict')box.insertAdjacentHTML('beforeend',btn('refresh','Recarregar registros','ghost'))}}finally{submit.disabled=false}});
modal.addEventListener('cancel',e=>{
  const boardGuard=boardExitGuards.get(modal.firstElementChild);
  if(boardGuard){boardGuard(e);return}
  const form=modal.querySelector('form[data-goal-entry][data-edited]');
  if(form && !form.dataset.taskSending && form.querySelector('[data-a=close]')?.textContent==='Cancelar'){
    e.preventDefault();
    form.querySelector('#formError').textContent='Para abandonar estas alterações, escolha Cancelar. Para mantê-las, continue editando.';
    form.querySelector('[data-a=close]').focus();
    return;
  }
  if(sheetCommitPending() && !modal.querySelector('[data-task-sending],[data-routine-sending]'))e.preventDefault()});
modal.addEventListener('close',()=>{
  if(!modal.open)discardFocusTaskPicker();
  if(!modal.open && document.activeElement===document.body && opener?.isConnected &&
     (detailSheetState?.mode!=='subs' || !focusOutsideEditor()))opener.focus();
  if(!modal.open&&notebookReadGeneration!==notebookAppliedGeneration)void pilotRefresh(true)
});
async function act(a,id,el){if(!ready&&a!=='init'&&a!=='info'&&a!=='close')return;if(a==='close'){checkReceiptReturn();closeSheet();return}if(a==='sidebar'){if(matchMedia('(max-width:760px)').matches)drawerOpen();else document.body.classList.toggle('side-hidden');return}if(a==='drawerClose'){drawerClose();$('#toggle').focus();return}
 if(el?.closest('#editorExtras') && (!draft?.rev || draft.conflict || view.id!==draft.id ||
    item(draft.id)?.boardId!==view.boardId || (a!=='detailOpen'&&id!==draft.id)))return;
 if(a==='taskReceipt'){openEntryReceipt(id);return}
 if(a==='discardTaskReceipt'){
   const receipt=entryReceipts.get(id);
   if(!receipt || receipt.owner!==pilotOwner || receipt.checking || sheetCommitPending())return;
   if(receipt.proposal.type==='goal')pilotDB.discardGoalIntent(receipt.intent);
   entryReceipts.delete(id);closeSheet();refreshEntryReceipts();matchFocus('newItem',receipt.proposal.type)?.focus();
   if(receipt.proposal.type==='goal')notice('Proposta descartada nesta aba. Uma alteração já recebida pela conta pode ter sido salva.');
   return;
 }
 if(a==='writeReflection'){reflectionForm(id);return}
 if(a==='reflectionSaved'){await visitEditor(el.getAttribute('href'),'push');return}
 if(a.startsWith('progress')){await goalProgressAction(a,id,el);return}
 if(a==='addDate'){
  const input=modal.querySelector('input[name=date]');
  if(input){input.closest('.entryDate').dataset.editing='true';syncDateAction(input);input.focus()}
  return
 }
 if(a==='clearDate'){
  const input=modal.querySelector('input[name=date]');if(input){
   const empty=document.createElement('input');empty.type='date';empty.name='date';input.closest('.entryDate').dataset.editing='false';input.replaceWith(empty);syncDateAction(empty);modal.querySelector('[data-a=addDate]')?.focus()
  }return
 }
 if(a==='homeArtRetry'){await readHomeArt(true);return}
 if(a==='homeClockRetry'){el.disabled=true;try{await pilotSyncDay(true)}catch{}finally{el.disabled=false;}return}
 if(a==='init'){await init();return}
 if(a==='quadrinho'){parent.postMessage({type:'eq-quadrinho'},location.origin);return}
 if(a==='info'){parent.postMessage({type:'eq-account'},location.origin);return}
 if(a==='pilotDiscardStored'){
   const source=noteRecoveryForms.get(el.closest('form'));
   if(!source || !noteDrafts.includes(source))return;
   if(pendingNoteCopies.has(source)){
     modal.querySelector('[data-copy-status]').textContent='Um pedido já está em andamento. Você pode fechar esta folha e conferir depois.';
     return;
   }
   const same=draft?.noteRecord===source||frozenNoteSource(draft)===source;
   if(!forgetNoteDraft(source)){
     el.closest('form').querySelector('#formError').textContent=document.getElementById('pilotDraftWarning').textContent;
     return;
   }
   closeSheet();if(same){clearTimeout(timer);draft=null;view={type:'home'};cleanTrail();render();focusView()}return}
 if(a==='retry'){
   if(draft?.awaitingTextSave){
     if(id!==draft.id || !el?.isConnected || !routineOwned(pilotOwner) || draft.conflict || pinChecks.has(id))return;
     draft.awaitingTextSave=false;
   }
   await flush();return
 }
 if(a==='reviewNoteDraft'){
   if(view.type==='note'&&draft&&routineOwned(pilotOwner)){
     recoverSheet(noteDrafts.filter(entry=>entry.owner===pilotOwner&&entry.boardId===draft.boardId&&entry.id===draft.id));
   }
   return;
 }
 if(a==='newNoteDraft'){beginSeparateNoteDraft();return}
 if(a==='copyDraft'){
   if(!draft || view.id!==draft.id || !draft.conflict || frozenNoteSource(draft))return;
   // A decisão é sobre uma nova nota, mesmo que a original tenha ou já tivesse este texto.
   const source=pilotRemember(draft,true);
   syncNoteCopyControls();
   if(!modal.open && !el.isConnected)$('#saveError [data-a=reviewNoteDraft]')?.focus({preventScroll:true});
   if(!source)return;
   openNoteRecovery(source);
   if(!source.copy && board(source.boardId))modal.querySelector('form[data-note-recovery]')?.requestSubmit();
   return;
 }
 if(a==='back'){await back();return}
 if(a==='home'||a==='board'||a==='search'){if(a==='search'&&view.type==='search'){$('#query').focus();return}await navigate(a==='home'?{type:'home'}:a==='board'?{type:'board',boardId:id}:{type:'search',q:''});return}
 if(a==='focusChooseTask'){openFocusTaskPicker(el);return}
 if(a==='dayChoiceInspect'){await editDayChoice('dayChoiceRetry');return}
 if(['dayChoicePick','dayChoiceRemove','dayChoiceRetry'].includes(a)){await editDayChoice(a,id,el);return}
 if(a==='templatesOpen'){if(view.type==='home'){el.focus({preventScroll:true});templateDialog()}return}
 if(a==='moveTask'){el.focus({preventScroll:true});moveTaskSheet(item(id));return}
 if(a==='movedTask'){
   const current=item(id);
   if(current?.type==='task')await visitEditor(workspaceHref(current.boardId,id),'push');
   else notice('Esta tarefa não está mais disponível.');
   return;
 }
 if(a==='boardReview'||a==='reviewOpen'){
   el.focus({preventScroll:true});
   if(!await visitEditor(el.getAttribute('href'),'push') && goalProgressDraft)notice('Conclua ou cancele a edição da meta antes de sair.');
   return;
 }
 if(a==='reviewBack'){
   el.focus({preventScroll:true});
   const target=workspaceHref(id),previous=parent.history.state?.eqPrevious;
   if(previous&&safeDestination(previous)===previous){
     const prior=new URL(previous,location.origin);
     if(prior.pathname==='/quadros' && !prior.searchParams.has('visao') && prior.searchParams.get('quadro')===id){await back();return}
   }
   if(await visitEditor(target,'replace'))matchFocus('boardReview',id)?.focus();
   return;
 }
 if(a==='reviewHistory'){
   const r=routineBy(id);
   if(view.type==='review'&&r?.boardId===view.boardId){el.focus({preventScroll:true});routineHistory(r)}
   return;
 }
 if(a==='reviewReflectionJump'){
   const title=$('#reviewReflectionTitle');
   if(view.type==='review'&&title){title.focus({preventScroll:true});title.scrollIntoView({block:'start'})}
   return;
 }
 if(a==='reviewClockRetry'){
   el.disabled=true;try{await pilotSyncDay(true)}catch{}finally{el.disabled=false;refreshReviewDay()}
   return;
 }
 if(a==='openTaskStep'){
   const change=lastTaskChange;
   if(!el.isConnected||el.hidden||change?.origin!==view||!currentTaskReceipt(change)||modal.open)return;
   if(!await window.pilotCanLeave() || lastTaskChange!==change || !el.isConnected || !currentTaskReceipt(change))return;
   const task=item(change.id),step=task.subtasks.find(s=>!s.done);
   if(!step||el.getAttribute('href')!==workspaceHref(task.boardId,task.id,step.id))return;
   // A mesma rota profunda e a mesma folha, sem desmontar o acionador que Escape reencontra.
   el.focus({preventScroll:true});rememberPosition();view={...view,itemId:task.id,subId:step.id};
   publishEditorState('push');detailBegin('subs',task,step.id);
   detailSheetState.receiptReturn={change,trigger:el,epoch:localInteractionEpoch};
   return;
 }
 if(a==='locateTaskChange'){
   if(lastTaskChange?.origin!==view||!currentTaskReceipt(lastTaskChange))return;
   const changed=item(lastTaskChange.id);
   if(changed?.boardId!==view.boardId||changed.type!=='task')return;
   view.revealTask=changed.id;refreshTaskProjection();
   const box=matchFocus('toggleTask',changed.id);
   box?.focus({preventScroll:true});box?.scrollIntoView({block:'nearest',inline:'nearest'});return;
 }
 if(a==='dismissTaskReveal'){
   if(view.type!=='board'||!view.revealTask||!el.closest('.taskOutsideFilter'))return;
   delete view.revealTask;refreshTaskProjection();
   const target=matchFocus('locateTaskChange',null,page)||$('#taskOptionsSummary');
   target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',inline:'nearest'});return;
 }
 if(a==='boardSection'){
   const key=el.dataset.id;
   if(view.type!=='board'||!['task','goal','routine','note'].includes(key))return;
   const heading=page.querySelector('[data-type="'+key+'"] .sectionHead h2');
   if(!heading)return;
   el.closest('details').open=false;
   heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',inline:'nearest'});return;
 }
 if(a==='taskView'){applyTaskOption('mode',id);return}
 if(a==='taskClear'){applyTaskOption('clear');return}
 if(a==='focus-view'||a==='focus'||a==='focusPeriod'){
   const target=focusHref(a==='focusPeriod'?id:'hoje');
   await visitEditor(target,'push');
   if(a==='focusPeriod')matchFocus('focusPeriod',id)?.focus({preventScroll:true});
   return;
 }
 if(a==='searchBoard'){await visitEditor(searchHref(id),'push');return}
 if(a==='lookupOpen'){
   await visitEditor(el.getAttribute('href'),'push');
   return;
 }
 if(a==='lookupMore'){
   const limit=view.limit||60;view.limit=limit+60;results();
   $('#results').querySelectorAll('a')[limit]?.focus();
   return;
 }
 if(a==='openDuplicate'){closeSheet();await navigate({type:'board',boardId:id});return}
 if(a==='refresh'){data=await store.load();closeSheet();render();return}
 if(a==='detailPin'||a==='detailPinCheck'){await handlePin(el,id,a==='detailPinCheck');return}
 if(!await flush())return;
 if(a==='focusCaptureTask'){
   if(view.type==='focus'&&view.period!=='proximos'&&dayChoices.phase==='ready')captureTaskForm(true);
   return;
 }
 if(a==='captureTask'){captureTaskForm();return}
 if(a==='capturedTask'){await visitEditor(el.getAttribute('href'),'push');return}
 if(a==='calendar'){await navigate({type:'calendar'});return}
 if(a.startsWith('routine')){await routineAction(a,id,el);return}
 if(a.startsWith('detail')){await detailAction(a,id,el);return}
 if(a.startsWith('cal')||a.startsWith('backup')){await ancillaryAction(a,id,el);return}
 if(a==='removeBoard'){removeBoardForm(board(id));return}
 if(a==='newBoard'||a==='rename'){drawerClose();boardForm(a==='rename'?board(id):null,el);return}
 if(a==='new'){simpleSheet('Novo','<div class="results">'+['task','goal','routine','note','board'].map(t=>btn('choose',t==='board'?'Novo quadro':'Nova '+labels[t].toLowerCase(),'result',t,t==='board'?'new':t)).join('')+'</div><div class="actions">'+btn('close','Cancelar','ghost')+'</div>');return}
 if(a==='choose'){closeSheet();if(id==='board')boardForm(null);else await createIn(id,view.boardId);return}
 if(a==='newNote'||a==='newItem'){await createIn(a==='newNote'?'note':id,view.boardId);return}
 if(a==='openNote'){const i=item(id);if(!i)return;await navigate({type:'note',boardId:i.boardId,id});return}
 if(a==='editItem'){const i=item(id);if(i && await visitEditor(workspaceHref(i.boardId,id),'push'))itemForm(i.type,i.boardId,i);return}
 if(a==='toggleTask'){
   const i=item(id),origin=view;
   if(!i||i.type!=='task'||view.type!=='board')return;
   const owner=pilotOwner,sequence=++taskChangeSequence,filters=taskFilterSequence;
   const panel=el.closest('[data-type="task"]'),lane=el.closest('.taskLane')?.dataset.status;
   clearTaskReceipt();
   const controls=[...(el.closest('.taskLane')||el.closest('.taskOutsideFilter')||page).querySelectorAll('[data-a="toggleTask"]')],position=controls.indexOf(el);
   const neighborIds=[...controls.slice(position+1),...controls.slice(0,position).reverse()].map(node=>node.dataset.id);
   const checked=el.checked;
   el.disabled=true;
   try{
     const saved=await store.saveItem({...i,done:checked},i.rev,{kind:'task',id:i.id,rowRev:i.rev,value:checked});
     const current=item(id);
     if(!routineOwned(owner)||saved.boardId!==i.boardId||saved.id!==id||saved.done!==checked||
        saved.rev!==i.rev+1||current?.boardId!==i.boardId||current.rev>saved.rev||
        (current.rev===saved.rev && (current.done!==checked||JSON.stringify(current.subtasks)!==JSON.stringify(saved.subtasks))))return;
     record(saved);
     if(view===origin){
       if(view.revealTask===id)delete view.revealTask;
       const scroller=$('#scroll'),offset=scroller.scrollTop;
       // Não roubar o foco se a pessoa já saiu da lista enquanto a gravação estava pendente.
       const results=page.querySelector('.taskResults'),active=document.activeElement;
       if(!results)return;
       const editorFocused=document.hasFocus()&&parent.document.activeElement===frameElement;
       const wasHere=editorFocused&&(active===el||active===document.body);
       const interaction=captureTaskInteraction(results,active);
       const sameScope=filters===taskFilterSequence;
       const change={origin,owner,id,version:pilotDB.version,lane:sameScope?lane:null,anchor:neighborIds[0],title:nameOf(saved),
         done:checked,rev:saved.rev,steps:JSON.stringify(saved.subtasks)};
       const latest=sequence===taskChangeSequence && panel?.isConnected && !document.hidden && frameElement.getClientRects().length;
       if(latest)lastTaskChange=change;
       refreshTaskProjection();
       const receipt=page.querySelector('.taskChangeFeedback');
       if(latest&&receipt)showTaskReceipt(receipt,change,sameScope&&checked?saved.subtasks.filter(s=>!s.done):[]);
       const retained=restoreTaskInteraction(results,interaction);
       if(!wasHere||!latest||!sameScope){
         if(editorFocused&&!active.isConnected&&retained){
           retained.focus({preventScroll:true});retained.scrollIntoView({block:'nearest',inline:'nearest'});
         }
         return;
       }
       const group=lane&&results.querySelector('.taskLane[data-status="'+lane+'"]');
       const neighbors=new Map([...(group?.querySelectorAll('[data-a="toggleTask"]')||[])].map(node=>[node.dataset.id,node]));
       const next=neighbors.get(neighborIds.find(key=>neighbors.has(key)))||group?.querySelector('h3')||$('#taskPanelHeading');
       scroller.scrollTop=offset;
       next?.focus({preventScroll:true});
       next?.scrollIntoView({block:'nearest',inline:'nearest'});
       // Ajustar apenas o necessário nas bordas, sem recentrar a lista.
       if(next&&receipt){
         const r=receipt.getBoundingClientRect(),n=next.getBoundingClientRect(),v=scroller.getBoundingClientRect();
         const top=Math.min(r.top,n.top),bottom=Math.max(r.bottom,n.bottom);
         if(bottom-top<=v.height)scroller.scrollTop+=Math.max(0,bottom-v.bottom)+Math.min(0,top-v.top);
       }
     }
   }catch(e){el.checked=i.done;throw e}finally{el.disabled=false}
   return;
 }
 if(a==='remove'){removeForm(item(id));return}
 if(a==='result'){
  const i=item(id);
  if(await visitEditor(workspaceHref(i?.boardId||id,i?.id),'push') && i && i.type!=='note')itemForm(i.type,i.boardId,i);
 }
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-a]');
 if(!el)return;
 if(el.matches('a[href]')){
   if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   e.preventDefault();
 }
 try{await act(el.dataset.a,el.dataset.id,el)}catch(err){notice(displayError(err))}
});
document.addEventListener('change',e=>{
 if(view.type!=='search')return;
 if(e.target.id==='filterBoard'){
   rememberPosition();
   view={...view,scope:e.target.value,limit:60,searchVisit:crypto.randomUUID()};
   render('push');$('#filterBoard')?.focus({preventScroll:true});
 }else if(e.target.id==='filterType'){
   view.filterType=e.target.value;view.limit=60;results();
 }
});
document.addEventListener('input',event=>{
  const field=event.target;
  if(field.id==='query'){view.q=field.value;view.limit=60;results();return}
  if(!draft||!['nt','nb'].includes(field.id))return;
  if(draft.noteNeedsSpace||frozenNoteSource(draft)){field.value=field.id==='nt'?draft.title:draft.body;return}
  const title=$('#nt').value,body=$('#nb').value;
  const sibling=noteDrafts.some(other=>other!==draft.noteRecord&&other.id===draft.id&&other.boardId===draft.boardId);
  if(sibling){
    try{storeSeparateNote(draft,title,body,draft.noteRecord)}
    catch(error){
      field.value=field.id==='nt'?draft.title:draft.body;
      clearTimeout(timer);draft.noteNeedsSpace=true;noteWarning(error);syncNoteCopyControls();return;
    }
  }
  draft.title=title;draft.body=body;draft.dirty=true;pilotAbandoned=false;
  if(!sibling)pilotRemember();else showNoteRecovery();
  if(!draft.conflict&&!draft.awaitingTextSave){status('Salvando…');clearTimeout(timer);timer=setTimeout(flush,250)}
});
document.addEventListener('keydown',e=>{
 if(modal.open || e.isComposing || composingQueries.has(e.target) || e.keyCode===229)return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f'&&view.type!=='note'){e.preventDefault();act('search');return}
 if(e.key==='Escape'){
   if(document.body.classList.contains('drawer'))act('drawerClose');
   else if(view.type==='search'){
     // Fechar pelo teclado preserva o termo da visita, inclusive em input type=search.
     if(e.target.id==='query')e.preventDefault();
     back();
   }
   return;
 }
 if(e.key==='Tab'&&document.body.classList.contains('drawer')){const els=[...$('#side').querySelectorAll('button')].filter(el=>el.getClientRects().length);if(e.shiftKey&&document.activeElement===els[0]){e.preventDefault();els.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===els.at(-1)){e.preventDefault();els[0].focus()}return}
 if((e.key==='ArrowDown'||e.key==='ArrowUp')&&(e.target.closest('.navlist,.results')||e.target.id==='query')){const list=[...document.querySelectorAll(e.target.closest('.navlist')?'.navlist button':'.results [data-a]')];if(list.length){e.preventDefault();const idx=list.indexOf(e.target);list[(idx+(e.key==='ArrowDown'?1:-1)+list.length)%list.length].focus()}}
 if(e.key==='Enter'&&e.target.id==='query'){e.preventDefault();$('#results a')?.click()}
});

document.addEventListener('visibilitychange',()=>{if(document.hidden&&draft?.dirty)flush()});
matchMedia('(max-width:760px)').addEventListener('change',()=>drawerClose());


// CONTEXTOS V2
// Controles de contexto dos itens de um quadro.
Object.assign(glyph, {
  pin: 'm9 3 9 0-2 3v4l3 3v2H6v-2l3-3V6zM12 15v7',
  link: 'm9 15 6-6m-4-2 2-2a4 4 0 0 1 6 6l-3 3m-3 3-2 2a4 4 0 0 1-6-6l3-3',
  steps: 'M4 6h3v3H4zm7 2h9M4 15h3v3H4zm7 2h9'
});

function fixedSection(boardId) {
  const pinned = data.items.filter(i => i.boardId === boardId && i.pinned);
  if (!pinned.length) return '';
  return '<details class="fixedSection eqDisclosure"><summary>'+icon('pin')+'Fixados <span>('+pinned.length+')</span></summary><div class="detailChips">'+pinned.map(row=>relatedChip(row,true)).join('')+'</div></details>';
}

// A data e o ordinal pertencem ao quadro. O corpo de uma nota nunca forma um rótulo de vínculo.
const linkTitle=row=>row.title.trim() || (row.type==='note'?'Nota sem título':labels[row.type]);
const linkIndexes=new Map();
let indexedLinkItems=null;
const pinDate=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeZone:'America/Sao_Paulo'});
function linkContexts(boardId,compact=false){
  const cacheKey=(compact?'pin:':'link:')+boardId;
  if(indexedLinkItems!==data.items){linkIndexes.clear();indexedLinkItems=data.items;}
  if(linkIndexes.has(cacheKey))return linkIndexes.get(cacheKey);
  const groups=new Map(), result=new Map();
  for(const row of itemsOf(boardId)){
    const key=row.type+'|'+normal(linkTitle(row)).replace(/\s+/gu,' ');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  for(const group of groups.values()){
    if(group.length<2)continue;
    group.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    group.forEach((row,index)=>{
      let detail='';
      if(row.type==='task')detail=row.done?'Concluída':row.date?'Prazo · '+reviewDate(row.date):'Sem prazo';
      if(row.type==='goal')detail=row.current.toLocaleString('pt-BR')+' de '+row.target.toLocaleString('pt-BR')+' '+row.unit;
      if(row.type==='note' && row.updatedAt!=='1970-01-01T00:00:00.000Z')detail=compact?pinDate.format(new Date(row.updatedAt)):'Editada em '+reviewEditedDate.format(new Date(row.updatedAt));
      result.set(row.id,[detail,(index+1)+' de '+group.length+(compact?'':' com este título')].filter(Boolean).join(' · '));
    });
  }
  linkIndexes.set(cacheKey,result);return result;
}
function relatedChip(row,compact=false){
  const title=linkTitle(row),detail=linkContexts(row.boardId,compact).get(row.id);
  const desc=[labels[row.type],board(row.boardId).name,title,detail].filter(Boolean).join(' · ');
  return navAnchor(workspaceHref(row.boardId,row.id),'detailOpen',row.id,'detailChip relatedChip',
    icon(row.type)+'<span>'+esc(title)+(detail?'<small>'+esc(detail)+'</small>':'')+'</span>',
    'aria-label="'+esc('Abrir '+desc)+'"');
}

// Nesta aba só ficam IDs de pares a conferir. Estes marcadores nunca são comandos de escrita.
const linkChecks=new Map();
let loadedLinkOwner=null;
const linkStorage=owner=>'eq:link-check:v1:'+owner;
const pairKey=(boardId,a,b)=>JSON.stringify([boardId,...[a,b].sort()]);
function loadLinkChecks(owner){
  if(loadedLinkOwner===owner)return;
  loadedLinkOwner=owner;linkChecks.clear();
  try{
    const saved=JSON.parse(sessionStorage.getItem(linkStorage(owner))||'[]');
    if(Array.isArray(saved))for(const pair of saved){
      if(!Array.isArray(pair)||pair.length!==3||!pair.every(x=>typeof x==='string'&&x.length>0&&x.length<=256)||pair[1]===pair[2])continue;
      linkChecks.set(pairKey(...pair),pair);
    }
  }catch{}
}
function saveLinkChecks(){
  try{
    if(linkChecks.size)sessionStorage.setItem(linkStorage(pilotOwner),JSON.stringify([...linkChecks.values()]));
    else sessionStorage.removeItem(linkStorage(pilotOwner));
    return true;
  }catch{return false}
}
function linkOptions(state){
  const source=item(state.source);
  if(!source||source.boardId!==state.boardId)return '<p class="empty">A origem já não está neste quadro.</p>';
  const contexts=linkContexts(source.boardId),choices=itemsOf(source.boardId).filter(row=>row.id!==source.id);
  choices.sort((a,b)=>linkTitle(a).localeCompare(linkTitle(b),'pt-BR')||(a.id<b.id?-1:1));
  const pendingPeers=new Set();
  for(const [bid,a,b] of linkChecks.values()){
    if(bid===state.boardId && (a===source.id||b===source.id))pendingPeers.add(a===source.id?b:a);
  }
  function option(id,type,title,context,unknown){
    const linked=source.links.includes(id);
    const label=unknown?'Confirmação pendente · Conferir vínculo':context;
    return '<button type="button" class="detailChoice" data-a="'+(unknown?'detailLinkCheck':'detailLinkToggle')+
      '" data-id="'+esc(id)+'" '+(unknown?'':'aria-pressed="'+linked+'"')+'>'+icon(type)+
      '<span><strong>'+esc(title)+'</strong><small>'+esc(unknown?[context,label].filter(Boolean).join(' · '):label)+'</small></span>'+
      '<span class="detailMark">'+icon(unknown?'right':linked?'check':'plus')+'</span></button>';
  }
  const rows=choices.map(row=>option(row.id,row.type,linkTitle(row),[labels[row.type],contexts.get(row.id)].filter(Boolean).join(' · '),pendingPeers.delete(row.id)));
  for(const id of pendingPeers)rows.push(option(id,'link','Item indisponível neste quadro','',true));
  return rows.length?'<div class="detailChoices">'+rows.join('')+'</div>':'<p class="empty">Crie outra tarefa, meta ou nota neste quadro para fazer um vínculo.</p>';
}
function linkOrigin(source){
  return [board(source.boardId).name,labels[source.type]+' · '+linkTitle(source),linkContexts(source.boardId).get(source.id)].filter(Boolean).join(' · ');
}
function linkSheet(state){
  const source=item(state.source);
  const pending=[...linkChecks.values()].some(([bid,a,b])=>bid===state.boardId && (a===source.id||b===source.id));
  return '<div class="sheet linkSheet"><h2 class="sheetTitle" id="sheetTitle" tabindex="-1">Vincular item</h2>'+
    '<p class="detailContext">'+esc(linkOrigin(source))+'</p>'+
    '<p class="linkHint">Cada escolha vincula ou desvincula o item e salva na hora.</p>'+
    '<div class="linkOptions">'+linkOptions(state)+'</div><p class="linkStatus" role="status" aria-live="polite" aria-atomic="true">'+(pending?'Conferir vínculo apenas consulta a conta.':'')+'</p>'+
    '<div class="actions">'+btn('close','Fechar','primary')+'</div></div>';
}
function linkSheetLive(state){
  return !pilotLocked && frameElement?.isConnected && frameElement.dataset.owner===state.owner && pilotOwner===state.owner && modal.open && detailSheetState===state && modal.firstElementChild===state.sheet;
}
function refreshLinkOptions(state,message){
  const box=modal.querySelector('.linkOptions'),active=document.activeElement,ownFocus=document.hasFocus() && box.contains(active);
  const focusId=ownFocus?active.closest('[data-id]')?.dataset.id:null;
  const scroll=box.firstElementChild?.scrollTop||0;
  box.innerHTML=linkOptions(state);
  if(box.firstElementChild)box.firstElementChild.scrollTop=scroll;
  modal.querySelector('.linkStatus').textContent=message;
  if(ownFocus){
    const next=focusId&&box.querySelector('[data-id="'+CSS.escape(focusId)+'"]');
    (next||modal.querySelector('#sheetTitle')).focus({preventScroll:Boolean(next)});
    next?.scrollIntoView({block:'nearest'});
  }
}
function reconcileLinkNote(state,note){
  if(view.type!=='note' || draft?.id!==state.source || draft.boardId!==state.boardId || draft.conflict)return;
  const base=draft.savedNote;
  if(!note || note.type!=='note' || note.id!==base.id || note.boardId!==base.boardId ||
      note.createdAt!==base.createdAt || note.rev<draft.rev || note.title!==base.title || note.body!==base.body){
    failDraft(Object.assign(new Error('A nota mudou na conta. Seu texto continua no editor.'),{code:'conflict'}));
    return;
  }
  // Só os metadados avançam. Os campos, a seleção e qualquer rascunho continuam locais.
  draft.rev=note.rev;
  draft.links=note.links;
  draft.pinned=note.pinned;
  draft.savedNote=note;
}
async function changeLink(state,id,checking,editing){
  if(!linkSheetLive(state)||state.busy)return;
  const source=item(state.source),peer=item(id),key=pairKey(state.boardId,state.source,id);
  if(checking!==linkChecks.has(key))return;
  if(!checking && (!source||!peer||source.boardId!==state.boardId||peer.boardId!==state.boardId||source.id===id))return;
  const sameSession=()=>!pilotLocked && pilotOwner===state.owner && frameElement?.isConnected && frameElement.dataset.owner===state.owner;
  const linked=source?.links.includes(id);
  state.busy=true;
  const pair=checking?linkChecks.get(key):[state.boardId,state.source,id];
  linkChecks.set(key,pair);
  const stored=saveLinkChecks();
  const finish=()=>{if(linkSheetLive(state) && linkChecks.get(key)===pair){linkChecks.delete(key);saveLinkChecks();}};
  const status=modal.querySelector('.linkStatus');
  status.textContent=checking?'Conferindo na conta…':'Salvando vínculo…';
  modal.querySelector('.linkOptions').setAttribute('aria-busy','true');
  for(const button of modal.querySelectorAll('.detailChoice'))button.setAttribute('aria-disabled','true');
  let message='';
  async function observe(){
    const {book}=await pilotDB.readConfirmedBook();
    if(!sameSession())return;
    const first=book.items.find(row=>row.id===state.source),second=book.items.find(row=>row.id===id);
    const eligible=first?.boardId===state.boardId && second?.boardId===state.boardId;
    if(eligible && first.links.includes(id)!==second.links.includes(first.id))throw new Error();
    message=!eligible?'O item já não está neste quadro.':first.links.includes(id)?'Conferido na conta: os itens estão vinculados.':'Conferido na conta: os itens estão sem vínculo.';
    if(linkSheetLive(state))data=book;
    if(editing && draft===editing)reconcileLinkNote(state,first);
    finish();
  }
  try{
    if(checking)await observe();
    else{
      const rows=await store.setLink(source.id,id,!linked,source.rev,peer.rev,state.boardId);
      if(!sameSession())return;
      if(linkSheetLive(state))rows.forEach(record);
      if(editing && draft===editing)reconcileLinkNote(state,rows[0]);
      finish();
      message=linked?'Vínculo removido.':'Vínculo salvo.';
    }
  }catch(error){
    if(!sameSession())return;
    if(!checking && error?.code==='conflict'){
      try{await observe();message='O quadro mudou. '+message;}catch{}
    }
    if(!message)message='Ainda não foi possível confirmar este vínculo. Escolha Conferir vínculo para consultar a conta.'+
      (stored?'':' A conferência fica disponível nesta aba até recarregar.');
  }finally{
    state.busy=false;
    if(sameSession()){
      notebookReadGeneration++;
      if(linkSheetLive(state)){
        if(view.type==='board' && board(state.boardId)){
          render();opener=matchFocus('detailLinks',state.source,page)||opener;
        }else if(view.type==='note' && draft?.id===state.source && item(state.source)){
          const extras=$('#editorExtras');if(extras){extras.innerHTML=editorExtras();opener=matchFocus('detailLinks',state.source,extras)||$('#nb')||opener;}
        }
        const current=item(state.source);
        if(current?.boardId===state.boardId)modal.querySelector('.detailContext').textContent=linkOrigin(current);
        modal.querySelector('.linkOptions').removeAttribute('aria-busy');
        refreshLinkOptions(state,message);
      }else if(!modal.open)void pilotRefresh(true);
    }
  }
}

function linksFor(i, offerAction=true) {
  if (!i?.rev) return '';
  const related = (i.links || []).map(item).filter(Boolean);
  if(!offerAction&&!related.length)return '';
  return '<div class="linkGroup" role="group" aria-label="Vínculos de '+esc(linkTitle(i))+'"><div class="detailChips">'+related.map(row=>relatedChip(row)).join('')+(offerAction?btn('detailLinks','Vincular item','ghost',i.id,'link'):'')+'</div></div>';
}

// A conferência guarda apenas a identidade do registro. Nenhuma entrada é uma fila de envio.
const pinChecks=new Map(),pinBusy=new Set();
const pinKey=()=> 'eq:pin-check:v1:'+pilotOwner;
function loadPinChecks(){
  pinChecks.clear();
  try{
    const pairs=JSON.parse(sessionStorage.getItem(pinKey())||'[]');
    if(Array.isArray(pairs))for(const pair of pairs){
      if(Array.isArray(pair)&&pair.length===2&&pair.every(id=>typeof id==='string'&&id.length>0&&id.length<=256)){
        if(item(pair[0]))pinChecks.set(pair[0],pair[1]);
      }
    }
    if(Array.isArray(pairs)&&pinChecks.size!==pairs.length)persistPinChecks();
  }catch{}
}
function persistPinChecks(){
  try{
    if(pinChecks.size)sessionStorage.setItem(pinKey(),JSON.stringify([...pinChecks]));
    else sessionStorage.removeItem(pinKey());
    return true;
  }catch{return false}
}
function pinLabel(i){return pinChecks.has(i.id)?'Conferir fixação':(i.pinned?'Desafixar item':'Fixar item')}
function itemTools(i) {
  if (!i?.rev) return '';
  const check=pinChecks.has(i.id),label=pinLabel(i);
  const action=check?'detailPinCheck':'detailPin';
  return '<div class="itemTools" role="group" aria-label="'+esc('Ações de '+nameOf(i))+'"><button type="button" class="ib pinButton" data-a="'+action+'" data-id="'+esc(i.id)+'" '+(check?'':'aria-pressed="'+i.pinned+'" ')+(pinBusy.has(i.id)?'aria-disabled="true" ':'')+'aria-label="'+label+'" title="'+label+'">'+icon('pin')+'<span>'+(check?label:'')+'</span></button>'+ib('remove','Excluir '+labels[i.type].toLowerCase(),i.id,'trash')+'<small class="pinFeedback" role="status">'+(check?'Confirmação pendente.':'')+'</small></div>';
}
function paintPin(id,message){
  for(const button of page.querySelectorAll('.pinButton[data-id="'+CSS.escape(id)+'"]')){
    const current=item(id);
    if(!current)continue;
    const check=pinChecks.has(id),label=pinLabel(current);
    button.dataset.a=check?'detailPinCheck':'detailPin';
    button.title=label;button.setAttribute('aria-label',label);
    button.querySelector('span').textContent=check?label:'';
    if(check)button.removeAttribute('aria-pressed');else button.setAttribute('aria-pressed',String(current.pinned));
    if(pinBusy.has(id))button.setAttribute('aria-disabled','true');else button.removeAttribute('aria-disabled');
    button.parentElement.querySelector('.pinFeedback').textContent=message;
  }
}
function refreshPinStrip(){
  if(view.type!=='board')return;
  const former=page.querySelector('.fixedSection'),markup=fixedSection(view.boardId);
  const focused=former?.contains(document.activeElement)?document.activeElement.dataset.id:null;
  const expanded=former?.open,wasSummary=former?.querySelector('summary')===document.activeElement;
  if(former)former.outerHTML=markup;
  else if(markup)page.querySelector('.boardMast')?.insertAdjacentHTML('afterend',markup);
  const next=page.querySelector('.fixedSection');if(next&&expanded)next.open=true;
  if(wasSummary)(next?.querySelector('summary')||page.querySelector('.boardMast h1'))?.focus({preventScroll:true});
  if(focused){
    const chip=page.querySelector('.fixedSection [data-id="'+CSS.escape(focused)+'"]');
    (chip||page.querySelector('.pinButton[data-id="'+CSS.escape(focused)+'"]'))?.focus({preventScroll:true});
  }
}
// A conta confirmou a ausência. Retirar todos os destinos locais desse ID sem remontar a edição vizinha.
function removeConfirmedPinItem(source){
  const id=source.id, selector='[data-id="'+CSS.escape(id)+'"]', focused=document.activeElement;
  data.items=data.items.filter(row=>row.id!==id);
  cleanTrail();
  // As listas já abertas derivam da mesma remoção local, mesmo se a consulta começou no quadro.
  if(view.type==='search')results();
  else if(view.type==='review'&&page.querySelector('.reviewRow'+selector))refreshReviewProjection();
  const form=modal.open && modal.querySelector('form[data-existing-item="'+CSS.escape(id)+'"]');
  if(form){
    form.querySelector('[type=submit]').disabled=true;
    form.querySelector('#formError').textContent='Este item foi excluído da conta. Você pode copiar o texto desta folha antes de fechá-la.';
  }
  if(view.type==='note' && draft?.id===id){
    if(draft.dirty || draft.conflict || draft.noteRecord){
      clearTimeout(timer);
      failDraft(Object.assign(new Error('Esta nota foi excluída da conta. Seu texto continua no editor.'),{code:'conflict'}));
      syncNoteCopyControls();
    }else{
      draft=null;view={type:'board',boardId:source.boardId};render('replace');
    }
  }
  if(view.type==='board'){
    page.querySelector('[data-board-item="'+CSS.escape(id)+'"]')?.remove();
    if(source.type==='task' && view.boardId===source.boardId && !focused?.closest('.taskResults'))refreshTaskProjection();
    refreshPinStrip();
  }
  for(const link of page.querySelectorAll('a'+selector+'[data-a="detailOpen"]'))link.remove();
  if(view.type==='board' && view.boardId===source.boardId && !modal.open)notice('Este item foi excluído.');
  if(focused && !focused.isConnected && document.activeElement===document.body && !modal.open){
    (page.querySelector('#saveError button')||page.querySelector('.fixedSection a')||page.querySelector('h1'))?.focus({preventScroll:true});
  }
}
async function handlePin(el,id,check){
  const owner=pilotOwner,source=item(id),editing=view.type==='note'&&draft?.id===id?draft:null;
  if(!source||!routineOwned(owner)||modal.open||!el?.isConnected||pinBusy.has(id)||check!==pinChecks.has(id))return;
  // O primeiro salvamento de conteúdo que já saiu termina antes de escolher a revisão do pin.
  const earlier=pending,originBoard=pinChecks.get(id)||source.boardId;
  pinBusy.add(id);
  const operation=(async()=>{
    let message='',strip=false,stored=true;
    try{
      if(earlier&&!await earlier)return;
      if(!routineOwned(owner))return;
      const row=item(id);
      if(!row||row.boardId!==source.boardId||row.createdAt!==source.createdAt||editing?.conflict)return;
      paintPin(id,check?'Consultando a conta…':'Salvando fixação…');
      pinChecks.set(id,originBoard);stored=persistPinChecks();
      let saved;
      if(check){
        const {book,version}=await pilotDB.readConfirmedBook({minimumVersion:pilotDB.version});
        if(!routineOwned(owner))return;
        if(version!==pilotDB.version)throw Object.assign(new Error('O caderno mudou durante a conferência.'),{code:'conflict'});
        saved=book.items.find(entry=>entry.id===id);
        // Uma leitura pode incluir alterações vizinhas. Reaplicar o caderno quando for seguro.
        notebookReadGeneration++;
        if(!saved){
          pinChecks.delete(id);persistPinChecks();
          removeConfirmedPinItem(source);
          return;
        }
        message=saved.boardId!==originBoard?'Este item mudou de quadro.':saved.pinned?'Conferido: item fixado.':'Conferido: item sem fixação.';
      }else{
        saved=await store.saveItem({id,pinned:!row.pinned},row.rev);
        if(!routineOwned(owner))return;
        message=saved.pinned?'Item fixado.':'Fixação removida.';
      }
      if(editing&&draft===editing)reconcileLinkNote({source:id,boardId:source.boardId},saved);
      // Se a leitura mudou o cartão inteiro, manter a base anterior para o refresh
      // poder reconhecer a diferença e reconciliar seções, vínculos e contagens.
      const changedCard=check && view.type==='board' && Object.keys(source).some(field=>
        !['pinned','updatedAt','rev'].includes(field) && JSON.stringify(source[field])!==JSON.stringify(saved[field]));
      if(!changedCard){
        record(saved);
      }else if(saved.boardId===source.boardId && saved.createdAt===source.createdAt){
        // Refletir a fixação já conferida. A revisão antiga protege a edição de conteúdo até a releitura completa.
        const local=item(id);
        if(local && local.boardId===saved.boardId && local.createdAt===saved.createdAt)record({...local,pinned:saved.pinned});
      }else if(!modal.open && el===document.activeElement && saved.boardId!==view.boardId){
        notice(message);
      }
      pinChecks.delete(id);persistPinChecks();strip=true;
      if(check&&editing===draft&&editing?.dirty&&!editing.conflict){
        clearTimeout(timer);
        editing.awaitingTextSave=true;
        editing.mdSaveError=null;
        status('Alterações pendentes');
        const box=$('#saveError');
        if(box)box.innerHTML=pinTextChoice(editing.id);
      }
    }catch(error){
      if(!routineOwned(owner))return;
      message=(error.code==='conflict'?'O quadro mudou. ':'')+'Ainda não foi possível confirmar a fixação. Conferir apenas consulta a conta.'+
        (stored?'':' A conferência fica nesta aba até recarregar.');
    }finally{
      pinBusy.delete(id);
      if(routineOwned(owner)){
        paintPin(id,message);
        if(strip)refreshPinStrip();
        if(check&&view.type==='board'&&!modal.open&&!page.contains(document.activeElement?.closest('input,textarea,[contenteditable=true]')))void pilotRefresh(true);
      }
    }
  })();
  if(editing){editing.pinOperation=operation;editing.checkingPin=check;}
  try{await operation}finally{
    if(editing?.pinOperation===operation){delete editing.pinOperation;delete editing.checkingPin;}
  }
}

function subSummary(i) {
  if (i?.type !== 'task' || !i.rev) return '';
  const steps = i.subtasks || [];
  const caption = steps.length
    ? steps.filter(s => s.done).length+' de '+steps.length+' subtarefas'
    : 'Subtarefas';
  return btn('detailSubs',caption,'ghost subSummary',i.id,'steps');
}

// Uma folha permanece aberta durante as alterações da lista.
let detailSheetState = null;
let detailWriting = false;
// Uma leitura não aplicada conserva somente o titular e o maior marcador já observado.
let staleSteps=null;
const openEditStatus='Há alterações em outra sessão. Sua edição continua aberta.';
const unconfirmedSteps='Não foi possível confirmar as subtarefas. Feche e tente novamente.';
function pendingStepRead(){
  // Uma gravação explícita também pode já ter relido e aplicado o caderno inteiro.
  if(staleSteps && store.loadedVersion(data)>=staleSteps.minimum)staleSteps=null;
  return staleSteps;
}
function focusOutsideEditor(){
  const target=parent.document.activeElement;
  return target && target!==frameElement && target!==parent.document.body;
}
function waitingSteps(){return modal.open&&modal.querySelector('[data-step-read]')}
function endStepStatus(leaving=false){
  if(staleSteps && (leaving||!modal.open) && !draft?.dirty && !draft?.conflict && !pending &&
     $('#pilotStatus')?.textContent===openEditStatus)pilotStatus('Há alterações em outra sessão.');
}

function detailSheetMarkup(state,initial) {
  const source = item(state.source);
  if(state.mode==='links')return linkSheet(state);
  const steps = source.subtasks || [];
  const edit = steps.find(s => s.id === state.editing);
  const consult = Boolean(state.routeView && !edit);
  const title = edit ? 'Editar subtarefa' : consult ? 'Subtarefas' : 'Nova subtarefa';
  const rows = steps.map(s => '<div class="subRow"><button type="button" class="subToggle" role="checkbox" '+(initial && consult && s.id===state.routeView.subId?'autofocus ':'')+'aria-checked="'+s.done+'" data-a="detailSubToggle" data-id="'+esc(s.id)+'" aria-label="'+esc(s.title)+'"><span class="subCheck">'+(s.done?icon('check'):'')+'</span><span class="'+(s.done?'done':'')+'">'+esc(s.title)+'</span></button>'+ib('detailSubEdit','Editar subtarefa '+s.title,s.id,'write')+ib('detailSubDelete','Excluir subtarefa '+s.title,s.id,'trash')+'</div>').join('');
  const entry = '<form class="subEntry" novalidate>'+field(consult?'Título da nova subtarefa':'Título','title',edit?.title||'','text','autocomplete="off"')+'<div class="alert" id="formError" role="alert"></div><div class="actions subActions">'+(edit?btn('detailSubCancel','Cancelar edição','ghost',source.id):'')+'<button type="submit" class="'+(consult?'secondary':'primary')+'">'+(edit?'Salvar subtarefa':'Adicionar subtarefa')+'</button></div></form>';
  const list = rows ? '<section class="subList">'+(consult?'':'<h3>Subtarefas</h3>')+'<div class="detailChoices">'+rows+'</div></section>' : '';
  const close = '<div class="actions">'+btn('close','Fechar','ghost')+'</div>';
  const path=[board(source.boardId).name,nameOf(source)];
  const context=consult?'<div class="entryContext">'+icon('steps')+'<span class="subBoardName">'+esc(path[0])+'</span> / <span class="subTaskName">'+esc(path[1])+'</span></div>':formContext('steps',path);
  return '<div class="sheet subtaskSheet'+(consult?' subtaskConsult':'')+'">'+context+'<h2 class="sheetTitle" id="sheetTitle">'+title+'</h2>'+
    (consult?'<div class="subConsultBody">'+list+entry+close+'</div>':entry+list+close)+'</div>';
}

function detailPaint(focusSelector, initial=false, waiting=null) {
  const state = detailSheetState;
  if (!state || !item(state.source)) return;
  const markup = detailSheetMarkup(state,initial);
  const submit = state.mode === 'subs' ? async values => {
    const title = String(values.title || '').trim();
    if (!title) entryError('title','Dê um título à subtarefa.');
    const current = item(state.source);
    const steps = [...(current.subtasks || [])];
    const key = state.editing || crypto.randomUUID();
    const next = state.editing ? steps.map(s => s.id === key ? {...s,title} : s) : [...steps,{id:key,title,done:false}];
    await writeDetail(current, () => store.saveItem({...current,subtasks:next},current.rev), {selector:state.editing?'[data-a="detailSubEdit"][data-id="'+key+'"]':'#first', clearEdit:true});
  } : null;
  if (initial) {
    openSheet(markup, submit, focusSelector,state.mode==='subs');
  } else if (modal.open) {
    dialogSubmit = submit;
    if(waiting){
      // Só no retorno da espera: manter o botão focado conectado, junto ao título.
      // Preencher o restante da folha sem empurrar o teclado para o fim de uma lista longa.
      const sheet=modal.firstElementChild,template=document.createElement('template');
      template.innerHTML=markup;
      const next=template.content.firstElementChild;
      sheet.className=next.className;
      sheet.querySelector('#sheetTitle').replaceWith(next.querySelector('#sheetTitle'));
      waiting.remove();sheet.querySelector('[data-a=close]').removeAttribute('aria-describedby');
      next.querySelector('[data-a=close]').parentElement.remove();
      if(next.classList.contains('subtaskConsult'))sheet.prepend(next.querySelector('.entryContext'));
      sheet.append(...next.children);
      state.restoredSteps=true;return;
    }
    modal.innerHTML = markup;
    (modal.querySelector(focusSelector)||modal.querySelector('button'))?.focus();
  }
}

// Uma segunda ativação do mesmo toque não deve inverter o par recém-confirmado.
modal.addEventListener('click',event=>{
  const button=event.target.closest('.detailChoice'),state=detailSheetState;
  if(!button||state?.mode!=='links'||!event.detail)return;
  const now=performance.now(),id=button.dataset.id;
  if(state.lastTap?.id===id && now-state.lastTap.time<500){
    event.preventDefault();event.stopImmediatePropagation();return;
  }
  state.lastTap={id,time:now};
},true);
modal.addEventListener('keydown',event=>{
  if(event.repeat && ['Enter',' '].includes(event.key) && event.target.closest('.linkSheet .detailChoice'))event.preventDefault();
},true);
function detailBegin(mode, source, subId=null) {
  if (modal.open) return;
  if(mode==='links')loadLinkChecks(pilotOwner);
  detailSheetState = {mode, source:source.id, boardId:source.boardId, owner:pilotOwner, editing:null, action:mode==='links'?'detailLinks':'detailSubs',
    routeView:subId && view.subId===subId && view.itemId===source.id ? view : null};
  if(mode==='subs' && pendingStepRead() && routineOwned(staleSteps.owner)){
    // Nunca montar os controles da projeção vencida, nem bloquear Fechar durante a leitura.
    openSheet('<div class="sheet"><h2 class="sheetTitle" id="sheetTitle">Subtarefas</h2>'+
      '<p id="stepReadStatus" data-step-read role="status">'+(navigator.onLine===false?unconfirmedSteps:'Atualizando subtarefas…')+
      '</p><div class="actions"><button type="button" class="ghost stepReadClose" data-a="close" aria-describedby="stepReadStatus">Fechar</button></div></div>',null,'button');
    if($('#pilotStatus')?.textContent===openEditStatus)pilotStatus('Há alterações em outra sessão.');
    void pilotRefresh();return;
  }
  detailPaint(subId?'[data-a="detailSubToggle"][data-id="'+CSS.escape(subId)+'"]':mode==='links'?'.detailChoice':'#first',true);
  // O diálogo é reutilizado. O evento close anterior pode chegar depois da próxima abertura.
  if(mode==='links')detailSheetState.sheet=modal.firstElementChild;
}

function detailSyncDraft(rows) {
  if (!draft) return;
  const saved = rows.find(row => row?.id === draft.id);
  if (saved && saved.rev === draft.rev + 1) {
    draft.rev = saved.rev;
    draft.pinned = saved.pinned;
    draft.links = saved.links;
    draft.subtasks = saved.subtasks;
  }
}

async function writeDetail(source, save, options) {
  if (detailWriting) return;
  detailWriting = true;
  const state = modal.open ? detailSheetState : null;
  let failed=false;
  const sheetControls = state ? [...modal.querySelectorAll('button,input')].filter(el=>!el.disabled) : [];
  sheetControls.forEach(el => { el.disabled = true; });
  try {
    const result = await save();
    const rows = Array.isArray(result) ? result : [result];
    rows.forEach(record);
    detailSyncDraft(rows);
    data = await store.load();
    render();
    if (state && modal.open && detailSheetState === state) {
      opener = matchFocus(state.action,source.id) || opener;
      if (options.clearEdit) state.editing = null;
      detailPaint(options.selector);
    } else {
      matchFocus(options.action || 'detailPin',source.id)?.focus({preventScroll:true});
    }
  } catch (error) {
    failed=true;
    const box = modal.open && modal.querySelector('#formError');
    if (box) {
      box.textContent = displayError(error);
      if (error.code==='conflict') box.insertAdjacentHTML('beforeend', btn('refresh','Recarregar registros','ghost'));
    } else throw error;
  } finally {
    sheetControls.forEach(el => { if(el.isConnected) el.disabled = false; });
    detailWriting = false;
    if(failed && options.returnOnError?.isConnected && modal.open && detailSheetState===state){
      options.returnOnError.focus();
    }
  }
}

modal.addEventListener('cancel', e => {
  if(detailWriting && detailSheetState){e.preventDefault();return;}
  const cancel=modal.querySelector('.subRemoval button');
  if(cancel){e.preventDefault();cancel.click();return;}
  checkReceiptReturn();
  if(!e.defaultPrevented)endStepStatus(true);
});
function expireSheetReceipt(ret){
  if(ret.expired)return;
  const {origin,owner,anchor,lane}=ret.change;
  if(lastTaskChange===ret.change)clearTaskReceipt();
  // Só a posição do teclado sobrevive; descartar nomes, passos e referência ao acionador.
  Object.assign(ret,{expired:true,change:{origin,owner,anchor,lane},trigger:null,probe:null});
}
function checkReceiptReturn(){
  const ret=detailSheetState?.receiptReturn;
  if(ret&&!ret.expired&&(ret.probe||ret.epoch!==localInteractionEpoch||pilotDB.version!==ret.change.version||!currentTaskReceipt(ret.change))){
    expireSheetReceipt(ret);
  }
}
function finishSubtaskRoute(report=true){
  if(!detailSheetState?.routeView || detailSheetState.routeView!==view)return;
  const ret=detailSheetState.receiptReturn;
  if(ret){
    checkReceiptReturn();
    view=ret.change.origin;
    if(report && routineOwned(ret.change.owner)){
      publishEditorState('replace');
      if(focusOutsideEditor())return;
      if(!ret.expired&&lastTaskChange===ret.change&&ret.trigger.isConnected&&currentTaskReceipt(ret.change)){
        ret.trigger.focus({preventScroll:true});ret.trigger.scrollIntoView({block:'nearest',inline:'nearest'});
      }else{
        focusReceiptNeighbor(ret.change.anchor,ret.change.lane);
      }
    }
    return;
  }
  view={type:'board',boardId:view.boardId,itemId:view.itemId};
  if(report){
    publishEditorState('replace');
    if(!pilotLocked && !focusOutsideEditor() && frameElement?.getClientRects().length)matchFocus('detailSubs',view.itemId)?.focus({preventScroll:true});
  }
}
modal.addEventListener('close', () => {
  if(modal.open)return;
  const state=detailSheetState;
  finishSubtaskRoute();
  if(state?.restoredSteps && !state.routeView && state.boardId===view.boardId && routineOwned(state.owner) &&
     !focusOutsideEditor() && (document.activeElement===document.body || modal.contains(document.activeElement)))
    matchFocus('detailSubs',state.source,page)?.focus({preventScroll:true});
  endStepStatus();
  detailSheetState=null;
});

function confirmSubtaskRemoval(source,sub,state,trigger){
  const sheet=modal.querySelector('.subtaskSheet');
  if(!sheet || modal.querySelector('.subRemoval'))return;
  const input=sheet.querySelector('[name=title]'), typed=input.value, edited=input.form.dataset.edited;
  const panel=document.createElement('div');
  panel.className='sheet subRemoval';
  panel.innerHTML=formContext('steps',[board(source.boardId).name,nameOf(source)])+
    '<h2 id="subRemovalTitle" class="sheetTitle">Excluir subtarefa?</h2><p class="wrap">Excluir “'+esc(sub.title)+'”? A tarefa e as outras subtarefas serão preservadas.</p>'+
    '<div class="actions"><button type="button" class="ghost">Cancelar</button><button type="button" class="primary destructive">Excluir subtarefa</button></div>';
  const [cancel,confirm]=panel.querySelectorAll('button');
  sheet.hidden=true;
  modal.append(panel);
  modal.setAttribute('aria-labelledby','subRemovalTitle');
  function restore(){
    panel.remove();sheet.hidden=false;modal.setAttribute('aria-labelledby','sheetTitle');
    trigger.focus();
  }
  cancel.addEventListener('click',restore);
  confirm.addEventListener('click',async()=>{
    restore();
    const clearEdit=state.editing===sub.id;
    await writeDetail(source,()=>store.saveItem({...source,subtasks:source.subtasks.filter(s=>s.id!==sub.id)},source.rev),
      {selector:'#first',clearEdit,returnOnError:trigger});
    if(!clearEdit && modal.open && detailSheetState===state){
      const field=modal.querySelector('.subEntry [name=title]');
      if(field){field.value=typed;if(edited==='true')field.form.dataset.edited='true';}
    }
  },{once:true});
  cancel.focus();
}

async function detailAction(action, id, el) {
  const state = modal.open ? detailSheetState : null;
  if(state?.mode==='links' && (action==='detailLinkCheck'||action==='detailLinkToggle')){
    if(!el?.isConnected || state.busy)return;
    const editing=draft?.id===state.source && view.type==='note' ? draft : null;
    const operation=changeLink(state,id,action==='detailLinkCheck',editing);
    if(editing)editing.linkOperation=operation;
    try{await operation}finally{
      if(editing?.linkOperation===operation)delete editing.linkOperation;
    }
    return;
  }
  if (detailWriting || !await flush()) return;
  if (state && state.mode === 'subs' && action.startsWith('detailSub')) {
    const source = item(state.source), steps = source?.subtasks || [];
    if(action==='detailSubDelete'){
      const sub=steps.find(s=>s.id===id);
      if(sub)confirmSubtaskRemoval(source,sub,state,el);
      return;
    }
    if (action === 'detailSubEdit' || action === 'detailSubCancel') {
      const cancelTo=state.routeView && action==='detailSubCancel' && state.editing;
      state.editing = action === 'detailSubEdit' ? id : null;
      detailPaint(cancelTo?'[data-a="detailSubEdit"][data-id="'+CSS.escape(cancelTo)+'"]':'#first');
      return;
    }
    if (!steps.some(s => s.id === id)) return;
    if (action === 'detailSubToggle') {
      const next = steps.map(s => s.id === id ? {...s,done:!s.done} : s);
      const input = modal.querySelector('#first'), typed = input?.value, edited = input?.form?.dataset.edited;
      const range=input && [input.selectionStart,input.selectionEnd,input.selectionDirection];
      const intent={kind:'subtask',id:source.id,sub_id:id,rowRev:source.rev,value:next.find(step=>step.id===id).done};
      await writeDetail(source, () => store.saveItem({...source,subtasks:next},source.rev,intent), {selector:'[data-a="detailSubToggle"][data-id="'+id+'"]'});
      if (typed !== undefined && modal.open && detailSheetState === state){
        const entry=modal.querySelector('#first');
        entry.value=typed;entry.setSelectionRange(...range);
        if(edited==='true')entry.form.dataset.edited='true';
      }
    }
    return;
  }
  if (modal.open) return;
  const source = item(id);
  if (!source) return;
  if (action === 'detailLinks') { detailBegin('links',source); return; }
  if (action === 'detailSubs' && source.type === 'task') { detailBegin('subs',source); return; }
  if (action === 'detailOpen') {
    if(await visitEditor(workspaceHref(source.boardId,source.id),'push') && source.type!=='note')itemForm(source.type,source.boardId,source);
  }
}

// CALENDARIO V2
// Interface do calendário e da cópia local. Incorporado no HTML autônomo.

const calWeek=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
const calAbbr=['dom','seg','ter','qua','qui','sex','sáb'];
const calCap=s=>s.charAt(0).toLocaleUpperCase('pt-BR')+s.slice(1);
const calKey=(y,m,d)=>String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
function calShiftMonth(day,offset){
  const [y,m,d]=day.split('-').map(Number),index=(y-1)*12+m-1+offset;
  if(index<0 || index>=9999*12)return null;
  const year=Math.floor(index/12)+1,month=index%12+1;
  return calKey(year,month,Math.min(d,calendarMonthLength(year,month)));
}
function calendarLayout(){
  const today=routineAccountDay(),chosen=view.calDay||today;
  // Sem seleção nem relógio confirmado, apenas o mês serve de referência para navegar.
  if(chosen)view.calReference=chosen.slice(0,7)+'-01';
  else if(!view.calReference){
    const device=new Date();
    view.calReference=calKey(device.getFullYear(),device.getMonth()+1,1);
  }
  const start=view.calReference, [year,month]=start.split('-').map(Number);
  const byDay=new Map();
  for(const entry of data.items){if(!entry.date)continue;const list=byDay.get(entry.date)||[];list.push(entry);byDay.set(entry.date,list)}
  const cells=Array(RoutineTime.weekday(start)).fill('<td></td>');
  const monthLabel=calCap(RoutineTime.label('monthly',start));
  for(let n=1;n<=calendarMonthLength(year,month);n++){
    const day=calKey(year,month,n),entries=byDay.get(day)||[],isChosen=day===chosen;
    const marks=['task','goal'].filter(type=>entries.some(e=>e.type===type)).map(icon).join('');
    const label=calWeek[RoutineTime.weekday(day)]+', '+RoutineTime.label('daily',day)+', '+entries.length+(entries.length===1?' item':' itens');
    cells.push('<td role="gridcell" aria-selected="'+isChosen+'"><button class="cal-day" type="button" data-a="calDay" data-id="'+day+'" aria-label="'+esc(label)+'" tabindex="'+(day===(chosen||start)?'0':'-1')+'"'+(day===today?' aria-current="date"':'')+'>'+n+'<span class="cal-marks" aria-hidden="true">'+marks+'</span></button></td>');
  }
  while(cells.length%7)cells.push('<td></td>');
  let gridRows='';
  for(let n=0;n<cells.length;n+=7)gridRows+='<tr>'+cells.slice(n,n+7).join('')+'</tr>';
  const controls=(start==='0001-01-01'?'':ib('calPrev','Mês anterior','','back'))+
    '<button type="button" class="ghost" data-a="calToday"'+(today?'':' disabled aria-describedby="calClockStatus"')+'>Hoje</button>'+
    (start==='9999-12-01'?'':ib('calNext','Próximo mês','','right'));
  const warning=today?'':'<div class="cal-clock"><p id="calClockStatus" role="status">Hoje depende da data da conta. '+(chosen?'Você pode consultar o dia escolhido.':'Escolha um dia no mês de referência.')+'</p>'+btn('calRetry','Tentar confirmar a data','ghost')+'</div>';
  const list=byDay.get(chosen)||[];
  const agenda=[...list].sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'pt-BR')||a.id.localeCompare(b.id)).map(e=>{
    const state=e.type==='task'&&e.done?' · Concluída':'';
    return navAnchor(workspaceHref(e.boardId,e.id),'detailOpen',e.id,'result',icon(e.type)+'<span><strong>'+esc(nameOf(e))+'</strong><small>'+esc(labels[e.type]+state+' · '+(board(e.boardId)?.name||''))+'</small></span>');
  }).join('');
  const heading=chosen?calCap(calWeek[RoutineTime.weekday(chosen)])+', '+RoutineTime.label('daily',chosen).split(' de ').slice(0,2).join(' de '):'Agenda do dia';
  return '<div class="cal-layout" data-clock="'+(today||'')+'"><section class="cal-paper" aria-labelledby="calMonth"><div class="cal-bar"><h2 id="calMonth" aria-live="polite">'+esc(monthLabel)+'</h2><div class="cal-controls">'+controls+'</div></div>'+warning+'<table class="cal-grid" role="grid" aria-labelledby="calMonth"><thead><tr>'+calWeek.map((d,i)=>'<th scope="col" abbr="'+d+'">'+calAbbr[i]+'</th>').join('')+'</tr></thead><tbody>'+gridRows+'</tbody></table>'+(chosen?btn('calAgendaJump','Ver agenda do dia ('+list.length+')','ghost'):'')+'</section><section class="cal-agenda" aria-labelledby="calAgenda"><h2 id="calAgenda" tabindex="-1">'+esc(heading)+'</h2><p class="calDayCount">'+(chosen?(list.length===1?'1 item':list.length+' itens'):'')+'</p>'+(agenda||'<p class="cal-empty">'+(chosen?'Nenhum item com data neste dia.':'Selecione uma data para consultar os prazos.')+'</p>')+(chosen?btn('calGridJump','Voltar à data selecionada','ghost'):'')+'</section></div>';
}
function calendarPage(){return headline('Calendário')+calendarLayout()}
function refreshCalendarClock(force=false){
  if(view.type!=='calendar')return;
  const layout=page.querySelector('.cal-layout');
  if(!layout || (!force && layout.dataset.clock===(routineAccountDay()||'')))return;
  const active=document.activeElement;
  const restore=document.hasFocus() && !document.hidden && layout.contains(active);
  const scroll=$('#scroll'),offset=scroll.scrollTop;
  layout.outerHTML=calendarLayout();
  if(restore){
    const followDay=active.dataset.a==='calDay' && !view.calDay;
    const target=followDay?page.querySelector('.cal-day[tabindex="0"]'):matchFocus(active.dataset.a,active.dataset.id,page);
    const fallback=active.dataset.a==='calToday'?page.querySelector('[data-a="calRetry"]'):null;
    (target&&!target.disabled?target:fallback||page.querySelector('.cal-day[tabindex="0"]'))?.focus({preventScroll:true});
  }
  scroll.scrollTop=offset;
}
function calSelect(day,focusAction='calDay'){
  if(!RoutineTime.isDay(day))return;
  view.calRequest=null;
  view.calDay=day;
  render('replace');
  const selector=focusAction==='calDay'?'.cal-day[tabindex="0"]':'[data-a="'+focusAction+'"]';
  (page.querySelector(selector)||page.querySelector('.cal-day[tabindex="0"]'))?.focus({preventScroll:true});
}
document.addEventListener('keydown',event=>{
  if(modal.open||view.type!=='calendar'||event.altKey||event.ctrlKey||event.metaKey)return;
  const cell=event.target.closest?.('[data-a="calDay"]');
  if(!cell)return;
  const day=cell.dataset.id,weekday=RoutineTime.weekday(day);
  const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-weekday,End:6-weekday};
  let next;
  if(Object.hasOwn(offsets,event.key))next=RoutineTime.shiftCycle('daily',day,offsets[event.key]);
  else if(event.key==='PageUp'||event.key==='PageDown')next=calShiftMonth(day,(event.key==='PageUp'?-1:1)*(event.shiftKey?12:1));
  else return;
  event.preventDefault();
  if(next)calSelect(next);
});
async function ancillaryAction(action,id,element){
  if(action==='calendar'){await navigate({type:'calendar'});return true}
  if(view.type!=='calendar')return false;
  if(action==='calRetry'||action==='calToday'){
    const origin=view,request=Symbol();
    origin.calRequest=request;
    try{
      const day=await pilotSyncDay(true);
      if(view===origin && view.calRequest===request && !pilotLocked && !modal.open && day && action==='calToday'){
        view.calDay=null;view.calRequest=null;
        refreshCalendarClock(true);
        publishEditorState('replace');
      }
    }catch{
      if(view===origin && view.calRequest===request){
        const message=page.querySelector('#calClockStatus');
        if(message)message.textContent='A data da conta continua indisponível. Escolha um dia ou tente novamente.';
      }
    }
    return true;
  }
  if(action==='calAgendaJump'){$('#calAgenda')?.focus();return true}
  if(action==='calGridJump'){page.querySelector('.cal-day[tabindex="0"]')?.focus();return true}
  if(action==='calDay'){if(RoutineTime.isDay(id))calSelect(id);return true}
  if(action==='calPrev'||action==='calNext'){
    const next=calShiftMonth(view.calDay||routineAccountDay()||view.calReference,action==='calNext'?1:-1);
    if(next)calSelect(next,action);
    return true;
  }
  return false;
}

// Interface exclusiva do editor hospedado. Conteúdo confirmado e estado de navegação ficam em memória.
let pilotOwner=null, pilotLocked=false, pilotAbandoned=false, refreshWork=null;
let serverDay=null,clockTask=null,clockEpoch=0,routineExpiry,checkedClock=-Infinity,paintTimer,initializing=false;
let initialRouteApplied=false,lastReportedHref='',lastSummary='',focusAfterReveal=false;
let homeMarkerView=null;
async function pilotSyncDay(force=false){
  if(!force&&dayChoices.verified&&serverDay&&performance.now()-checkedClock<45000)return serverDay;
  if(!clockTask){
    const owner=pilotOwner,epoch=clockEpoch,started=performance.now();
    const read=pilotDB.clockMarker().then(({today:day,version})=>{
      if(pilotLocked||pilotOwner!==owner||frameElement?.dataset.owner!==owner)throw Object.assign(new Error('A sessão mudou.'),{code:'expired'});
      if(!RoutineTime.isDay(day))throw Object.assign(new Error('Data da conta inválida.'),{code:'invalid'});
      if(clockEpoch!==epoch||performance.now()-started>=routineDayMaxAgeMs)throw Object.assign(new Error('A data da conta precisa ser confirmada novamente.'),{code:'network'});
      const changed=routineAccountDay()!==day;
      serverDay=day;checkedClock=started;acceptChoiceDay(day);RoutineTime.setClock(()=>serverDay);
      clearTimeout(routineExpiry);
      routineExpiry=setTimeout(()=>{
        if(pilotLocked||epoch!==clockEpoch)return;
        checkedClock=-Infinity;
        refreshRoutineClockViews();
        if(!document.hidden&&frameElement?.getClientRects().length)void pilotSyncDay().catch(()=>{});
      },Math.max(1,routineDayMaxAgeMs-(performance.now()-started)));
      invalidateHomeArt(version);
      if(changed)refreshRoutineClockViews();
      void readHomeArt();
      return day;
    }).catch(error=>{
      if(!pilotLocked&&pilotOwner===owner&&epoch===clockEpoch){loseRoutineClock();void readHomeArt();}
      throw error;
    }).finally(()=>{if(clockTask===read)clockTask=null;});
    clockTask=read;
  }
  return clockTask;
}
function loseRoutineClock(){
  const changed=dayChoices.verified;
  checkedClock=-Infinity;clearTimeout(routineExpiry);rejectChoiceDay();
  if(changed){invalidateHomeArt(null);refreshRoutineClockViews();}
}
function pilotPainted(){
  if(pilotLocked)return;
  parent.postMessage({type:'eq-paint-updated'},location.origin);
  const region=document.getElementById('paintFeedback');
  if(!region||document.hidden)return;
  clearTimeout(paintTimer);
  region.replaceChildren(document.createTextNode('Uma pincelada no seu Quadrinho. '));
  const link=document.createElement('button');
  link.type='button';link.dataset.a='quadrinho';link.textContent='Ver pintura';region.append(link);
  paintTimer=setTimeout(()=>{if(!region.contains(document.activeElement))region.replaceChildren()},8500);
}
function editorHref(){
 if(view.type==='search')return searchHref(view.scope);
 if(view.type==='focus')return focusHref(view.period);
 if(view.type==='review')return reviewHref(view.boardId);
 if(view.type==='calendar')return '/quadros?visao=calendario'+(view.calDay?'&dia='+view.calDay:'');
 if(view.type==='note')return workspaceHref(view.boardId,view.id);
 return workspaceHref(view.boardId,view.itemId,view.subId);
}
function editorLocation(){
 if(!initialRouteApplied || !ready || pilotLocked || !pilotOwner)return null;
 const href=editorHref();
 const title=view.type==='note'?(draft.title.trim()||'Nota sem título'):
   view.type==='calendar'?'Calendário':view.type==='review'?'Revisão do quadro':view.type==='focus'?'Foco':view.type==='search'?(view.scope?'Buscar em '+(board(view.scope)?.name||'quadro'):'Buscar'):
   view.type==='board'?([item(view.itemId),routineBy(view.itemId)].find(row=>row?.boardId===view.boardId)?.title||board(view.boardId)?.name||'Quadro'):'Visão geral';
 return {href,title,searchVisit:view.type==='search'?view.searchVisit:null};
}
window.pilotLocation=editorLocation;
function publishEditorState(mode='sync'){
 const current=editorLocation();
 if(!current)return;
 const {href,title,searchVisit}=current;
 const boards=data.boards.map(({id,name})=>({id,name}));
 const summary=JSON.stringify([href,title,boards,searchVisit]);
 if(summary===lastSummary)return;
 const method=href===lastReportedHref?'sync':mode;
 lastSummary=summary;lastReportedHref=href;
 parent.postMessage({type:'eq-editor-state',owner:pilotOwner,href,title,boards,searchVisit,mode:method},location.origin);
}
async function visitEditor(href,mode,historyTraversal=false,searchVisit=null){
 if(!ready||pilotLocked || typeof href!=='string')return false;
 const requested=new URL(href,location.origin);
 if(requested.origin!==location.origin||requested.username||requested.password||!editorPath(requested.pathname.replace(/\/+$/,'')))return false;
 const destination=safeDestination(href);
 const url=new URL(destination,location.origin);
 if(!await window.pilotCanLeave())return false;
 const params=url.searchParams, requestedBoard=params.get('quadro'),itemId=params.get('item'),subId=params.get('subtarefa');
 const movedTo=movedTaskBoard(requestedBoard,itemId,subId),boardId=movedTo||requestedBoard;
 // Uma navegação repetida não remonta a nota nem desfaz seleção, modo de leitura ou rolagem.
 const sameSheet=!subId || (modal.open && detailSheetState?.routeView===view);
 const isSearch=params.get('visao')==='busca';
 const savedSearch=historyTraversal && isSearch?searchPositions.get(searchVisit):null;
 const position=isSearch?(savedSearch?.account===pilotOwner && savedSearch.href===destination?savedSearch:null):
   historyTraversal&&!movedTo?viewPositions.get(destination):null;
 const sameVisit=!isSearch || (historyTraversal?searchVisit===view.searchVisit:frameElement.getClientRects().length>0);
 if(initialRouteApplied && !movedTo && editorHref()===destination && sameSheet && sameVisit){
   if(itemId && view.type==='board' && item(itemId)?.type==='task' && !page.querySelector('[data-board-item="'+CSS.escape(itemId)+'"]')){
     view.revealTask=itemId;refreshTaskProjection();
     matchFocus('toggleTask',itemId)?.focus();
   }
   if(!frameElement.getClientRects().length){
     focusAfterReveal=true;
     if(choiceView===view){
       choiceVisit++;dayChoices.feedback=null;
       if(dayChoices.phase==='storage')dayChoices.phase='loading';
       if($('#notice [data-captured-choice]'))notice('');
       refreshChoicesUI();void readDayChoices(true);
     }
   }
   if(isSearch && position)restorePosition(position);
   if(modal.open&&!view.subId)closeSheet();
   return true;
 }
 if(modal.open){
   // A shell já tem o próximo destino. Fechar a origem não deve substituir essa entrada.
   finishSubtaskRoute(false);
   closeSheet();
 }
 initialRouteApplied=true;
 const section=params.get('visao');
 let next={type:'home'}, message='', entry=null,routine=null;
 if(section==='calendario')next={type:'calendar',calDay:params.get('dia')};
 else if(url.pathname==='/foco')next={type:'focus',period:params.get('periodo')==='proximos'?'proximos':'hoje'};
 else if(section==='revisao'){
   if(board(boardId))next={type:'review',boardId};else message='Este quadro não está mais disponível para revisão.';
 }
 else if(section==='busca'){
   if(boardId && !board(boardId))message='Esse quadro não está mais disponível.';
   next={type:'search',q:'',scope:board(boardId)?boardId:''};
 }
 else if(boardId){
   if(!board(boardId))message='Esse quadro não está mais disponível.';
   else{
     next={type:'board',boardId};
     if(itemId){
       entry=item(itemId);routine=routineBy(itemId);
       if(entry?.boardId===boardId && routine?.boardId===boardId && !subId)message='Há dois itens com este endereço. Abra o item desejado no quadro.';
       else if(entry?.boardId===boardId){
         if(subId && (entry.type!=='task' || !entry.subtasks?.some(s=>s.id===subId)))message='Essa subtarefa não está mais disponível.';
         else if(entry.type==='note')next={type:'note',boardId,id:itemId};
         else next={...next,itemId,subId,revealTask:entry.type==='task'?itemId:null};
       }else if(routine?.boardId===boardId && !subId)next={...next,itemId};
       else message='Esse item não está mais disponível neste quadro.';
     }
   }
 }
 if(position && !message){
   if(next.type==='search'){next.searchVisit=position.view.searchVisit;next.q=position.view.q;next.origin=position.view.origin;next.filterType=position.view.filterType;next.limit=position.view.limit}
   if(next.type==='review')next.openBlocks=position.view.openBlocks||[];
   if(next.type==='board' && next.boardId===position.view.boardId && position.view.moveReceipt)next.moveReceipt=position.view.moveReceipt;
   if(next.type==='board'&&entry?.type==='task')next.revealTask=position.view.revealTask;
 }
 if(!await navigate(next,message?'replace':mode))return false;
 focusAfterReveal=!frameElement.getClientRects().length;
 if(message){notice(message);return true}
 if(next.type==='board' && itemId){
   if(subId){
     detailBegin('subs',entry,subId);
   }else if(routine?.boardId===boardId)routineFocus(itemId);
   else {
     const card=page.querySelector('[data-board-item="'+CSS.escape(itemId)+'"]');
     const control=card?.querySelector(entry.type==='task'?'[data-a="toggleTask"]':'[data-a="progressOpen"]');
     control?.focus({preventScroll:true});control?.scrollIntoView({block:'nearest'});
   }
 }
 if(position&&!subId)restorePosition(position);
 return true;
}
function presentHome(){
 if(!visibleHome())return;
 if(!homeMarkerView && homeArt.version!==null){
   homeMarkerView=view;void pilotSyncDay(true).catch(()=>{});return;
 }
 homeMarkerView=view;void readHomeArt();
}
window.pilotPresented=()=>{
 presentHome();
 if(!focusAfterReveal || !ready || pilotLocked || !frameElement?.getClientRects().length)return;
 focusAfterReveal=false;
 if(deferredPosition){const position=deferredPosition;deferredPosition=null;restorePosition(position);return}
 if(view.type==='board' && view.itemId){
   if(view.subId && modal.open){
     modal.querySelector('[data-a="detailSubToggle"][data-id="'+CSS.escape(view.subId)+'"]')?.focus();
     return;
   }
   if(routineBy(view.itemId)?.boardId===view.boardId&&!view.subId){routineFocus(view.itemId);return}
   const card=page.querySelector('[data-board-item="'+CSS.escape(view.itemId)+'"]');
   const control=card?.querySelector(item(view.itemId)?.type==='task'?'[data-a="toggleTask"]':'[data-a="progressOpen"]');
   if(control){control.focus({preventScroll:true});control.scrollIntoView({block:'nearest'});return}
 }
 if(view.type==='note' && draft?.mdMode==='preview')document.getElementById('mdPreviewPanel')?.focus({preventScroll:true});
 else focusView();
};
window.pilotNavigate=async (href,options={})=>{
 // Cada retorno conserva o DOM quando o CAS continua na mesma versão.
 if(initialRouteApplied){
   if(!frameElement?.getClientRects().length)checkedClock=-Infinity;
   await pilotRefresh(true);
 }
 return visitEditor(href,'sync',options.historyTraversal===true,options.searchVisit);
};
function pilotStatus(text){const bar=document.getElementById('pilotStatus');const label=text==='Salvo na conta.'?'Caderno salvo na conta.':text;if(bar&&bar.textContent!==label)bar.textContent=label}
// A primeira entrada conserva o formato da v17. As demais pertencem à mesma aba e titular.
let noteDrafts=[],noteStorageReadable=true;
const noteRecoveryForms=new WeakMap(),pendingNoteCopies=new WeakSet();
const unsentCopyIds=new WeakMap();
const noteCopyError=message=>Object.assign(new Error(message),{code:'note-copy'});
function writeNoteDrafts(rows){
  if(!noteStorageReadable)throw noteCopyError('A aba não conseguiu ler os rascunhos anteriores. Copie o texto antes de recarregar.');
  const [first,...additional]=rows,key=draftKey(pilotOwner);
  if(rows.some(entry=>JSON.stringify(entry).length>512000))throw noteCopyError('Este rascunho excede o espaço reservado. Copie o texto antes de sair.');
  try{
    if(first)sessionStorage.setItem(key,JSON.stringify(additional.length?{...first,additional}:first));
    else sessionStorage.removeItem(key);
  }catch{throw noteCopyError('Não foi possível guardar a alteração nesta aba. Copie o texto antes de recarregar ou sair.')}
  document.getElementById('pilotDraftWarning').textContent='';
}
function noteWarning(error){
  document.getElementById('pilotDraftWarning').textContent=frozenNoteSource(draft)
    ? 'Não foi possível guardar a alteração nesta aba. Copie o texto da proposta em Recuperar rascunho antes de recarregar ou sair.'
    : error.message;
}
function showNoteRecovery(){
  const button=document.getElementById('pilotRecover');
  const count=noteDrafts.filter(entry=>entry!==draft?.noteRecord || entry.copy || entry.explicitCopy).length;
  if(button){button.hidden=count===0;button.textContent=noteDrafts.length>1?'Recuperar rascunhos ('+noteDrafts.length+')':'Recuperar rascunho'}
}
// Depois de escolher uma cópia, o editor só volta a escrever em uma entrada diferente.
function frozenNoteSource(current){
  if(!current)return null;
  if(current.noteRecord)return current.noteRecord.explicitCopy?current.noteRecord:null;
  return noteDrafts.find(entry=>entry.explicitCopy&&!entry.copy&&entry.id===current.id&&entry.boardId===current.boardId);
}
function syncNoteCopyControls(){
  const source=frozenNoteSource(draft),area=$('#nb');
  if(view.type!=='note'||!area||!(source||draft?.noteNeedsSpace))return;
  area.readOnly=true;$('#nt').readOnly=true;$('#mdTools').hidden=true;
  const box=$('#saveError');
  if(!box.querySelector('[data-a=newNoteDraft]')){
    const review=btn('reviewNoteDraft','Recuperar rascunho','ghost');
    if(draft.noteNeedsSpace){
      box.innerHTML='A última alteração não coube nesta aba. O texto anterior foi conservado. Abra a recuperação para consultá-lo ou libere espaço para continuar. '+review+' '+
        btn('newNoteDraft','Retomar edição','ghost');return;
    }
    box.innerHTML='Há uma proposta para esta nota. Abra a recuperação para ler, copiar ou salvar o texto escolhido. '+review+' '+
      btn('newNoteDraft','Iniciar outra edição','ghost');
  }
}
function storeSeparateNote(current,title,body,previous){
  const next={owner:pilotOwner,id:current.id,boardId:current.boardId,title,body,rev:current.rev};
  const rows=previous?noteDrafts.map(entry=>entry===previous?next:entry):[...noteDrafts,next];
  writeNoteDrafts(rows);
  if(previous)Object.assign(previous,next);
  else{noteDrafts=rows;current.noteRecord=next}
}
function beginSeparateNoteDraft(){
  const source=frozenNoteSource(draft);
  if(!draft||!(source||draft.noteNeedsSpace)||!routineOwned(pilotOwner)||pendingNoteCopies.has(source))return;
  try{storeSeparateNote(draft,draft.title,draft.body,source?null:draft.noteRecord)}
  catch(error){noteWarning(error);return}
  draft.noteNeedsSpace=false;clearTimeout(timer);
  render();showNoteRecovery();$('#nb').focus();
}
function pilotRemember(current=draft,explicitCopy=false){
  if(!pilotOwner||!current?.dirty||pilotAbandoned||pilotLocked)return null;
  const frozen=frozenNoteSource(current);
  if(frozen){
    try{writeNoteDrafts(noteDrafts);return frozen}catch(error){noteWarning(error);return null}
  }
  let entry=current.noteRecord;
  if(!entry || entry.copy || !noteDrafts.includes(entry)){
    entry={owner:pilotOwner,id:current.id,boardId:current.boardId};
    current.noteRecord=entry;noteDrafts.push(entry);
  }
  Object.assign(entry,{title:current.title,body:current.body,rev:current.rev});
  if(explicitCopy)entry.explicitCopy=true;
  showNoteRecovery();
  try{writeNoteDrafts(noteDrafts);return entry}
  catch(error){noteWarning(error);return null}
}
function forgetNoteDraft(entry){
  if(!entry||!noteDrafts.includes(entry))return true;
  const remaining=noteDrafts.filter(other=>other!==entry);
  try{writeNoteDrafts(remaining)}
  catch(error){noteWarning(error);return false}
  noteDrafts=remaining;showNoteRecovery();return true;
}
function clearEditorDraft(current){
  if(current?.noteRecord&&!current.noteRecord.copy&&!current.noteRecord.explicitCopy)forgetNoteDraft(current.noteRecord);
}
function pilotRecovery(){
  try{
    const raw=sessionStorage.getItem(draftKey(pilotOwner));if(!raw)return;
    const {additional=[],...first}=JSON.parse(raw);
    const rows=[first,...additional];
    if(!rows.every(entry=>entry?.owner===pilotOwner && ['id','boardId','title','body'].every(k=>typeof entry[k]==='string')))throw Error();
    noteDrafts=rows;
    // A última gravação local pode conter apenas o texto, se o marcador não coube.
    // Só a confirmação do próprio pedido ou um descarte autoriza retirar essa entrada.
  }catch{noteStorageReadable=false;noteWarning(noteCopyError('A aba não conseguiu ler os rascunhos anteriores. Copie o texto antes de recarregar.'))}
  showNoteRecovery();
}
function preserveCopyReceipt(source,copy){
  writeNoteDrafts(noteDrafts.map(entry=>entry===source?{...entry,copy}:entry));
  source.copy=copy;showNoteRecovery();
}
function recoverSheet(entries=noteDrafts){
  if(!entries.length||pilotLocked)return;
  if(entries.length===1){openNoteRecovery(entries[0]);return}
  const choices=entries.slice();
  const buttons=choices.map((entry,n)=>'<button type="button" class="result" data-note-choice="'+n+'"><span><strong>'+
    esc(entry.title||'Nota sem título')+'</strong><small>'+esc([board(entry.copy?.boardId||entry.boardId)?.name,
      entry.copy?'Cópia a conferir':entry.explicitCopy?'Cópia por enviar':'Edição preservada',entry.body.trim().slice(0,72)].filter(Boolean).join(' · '))+'</small></span></button>').join('');
  openSheet('<div class="sheet"><h2 id="sheetTitle" class="sheetTitle">Rascunhos desta aba</h2><p>Escolha o texto que deseja conferir.</p><div class="results">'+buttons+'</div><div class="actions">'+btn('close','Voltar','ghost')+'</div></div>',null,'[data-note-choice]');
  modal.querySelectorAll('[data-note-choice]').forEach(button=>button.addEventListener('click',()=>openNoteRecovery(choices[Number(button.dataset.noteChoice)])));
}
function openNoteRecovery(source){
  if(pilotLocked||source.owner!==pilotOwner||!noteDrafts.includes(source))return;
  const owner=pilotOwner;
  const {title,body}=source;
  const options=data.boards.map(b=>'<option value="'+esc(b.id)+'" '+(b.id===(source.copy?.boardId||source.boardId)?'selected':'')+'>'+esc(b.name)+'</option>').join('');
  const formHtml='<form data-note-recovery><h2 id="sheetTitle" class="sheetTitle">Recuperar rascunho</h2><p>'+esc(title||'Nota sem título')+'</p>'+
    '<label class="field">Texto da proposta<textarea id="first" readonly rows="5">\n'+esc(body)+'</textarea></label>'+
    (source.copy?'<p>Quadro da cópia: '+esc(board(source.copy.boardId)?.name||'Quadro indisponível')+'</p>':options?'<label class="field">Guardar uma nova nota em<select name="boardId">'+options+'</select></label>':'<p>Copie o texto ou crie um quadro para guardar a nota.</p>')+
    '<p class="confirmImpact">Você pode selecionar e copiar o texto acima. Salvar cria uma nota com este título e texto. Os vínculos e a fixação ficam na original.</p>'+
    '<p data-copy-status role="status"></p><div id="formError" role="alert"></div><div class="actions">'+btn('close','Voltar','ghost')+
    btn('pilotDiscardStored',source.copy?'Descartar proposta local':'Descartar rascunho','ghost')+
    (source.copy||options?'<button class="primary" type="submit">'+(source.copy?'Conferir cópia':'Salvar como nova nota')+'</button>':'')+'</div></form>';
  let action=source.copy?'inspect':'save',reviewedRevision=null;
  openSheet(formHtml,submit);
  const form=modal.querySelector('[data-note-recovery]'),button=form.querySelector('[type=submit]'),feedback=form.querySelector('[data-copy-status]');
  noteRecoveryForms.set(form,source);
  const owned=()=>routineOwned(owner)&&noteDrafts.includes(source);
  const visible=()=>owned()&&modal.open&&form.isConnected&&frameElement.getClientRects().length;
  const help='Descartar remove a proposta desta aba. Uma gravação já recebida pela conta continua salva.';
  if(source.copy)feedback.textContent=help;
  function offer(next,label){action=next;button.textContent=label}
  async function submit(values){
    if(!visible())return;
    if(source.title!==title||source.body!==body){
      openNoteRecovery(source);
      modal.querySelector('[data-copy-status]').textContent='O rascunho mudou. Confira o texto atualizado antes de continuar.';
      return;
    }
    if(pendingNoteCopies.has(source)){feedback.textContent='Já há um pedido em andamento. Confira quando terminar.';return}
    pendingNoteCopies.add(source);
    const mayWrite=action==='save';
    if(!source.copy&&!mayWrite){
      offer('save','Salvar esta cópia');
      feedback.textContent='O pedido não chegou a ser enviado. Para criar a cópia, escolha Salvar esta cópia.';
      form.querySelector('#formError').textContent='';
      pendingNoteCopies.delete(source);return;
    }
    try{
      if(draft?.dirty && pending)throw noteCopyError('Aguarde a confirmação da edição aberta e confira novamente.');
      if(draft?.dirty && draft.noteRecord!==source){
        if(!pilotRemember(draft))throw noteCopyError(document.getElementById('pilotDraftWarning').textContent);
      }
      if(!source.copy){
        source.explicitCopy=true;syncNoteCopyControls();showNoteRecovery();
        writeNoteDrafts(noteDrafts);
        if(!board(values.boardId))throw noteCopyError('Escolha um quadro disponível.');
        let id=unsentCopyIds.get(source);
        if(!id){id=crypto.randomUUID();unsentCopyIds.set(source,id)}
        preserveCopyReceipt(source,{id,boardId:values.boardId,version:null});
      }
      const plan=source.copy;
      if(!plan || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(plan.id)||plan.id===source.id||typeof plan.boardId!=='string'||
        (plan.version!==null&&(!Number.isSafeInteger(plan.version)||plan.version<1)))
        throw noteCopyError('Identificação da cópia indisponível. Conserve o texto antes de descartar a proposta.');
      // Ao separar o rascunho da original, retire também os controles ligados ao ID dela.
      if(draft?.dirty){
        const parkedBoard=draft.boardId;clearTimeout(timer);draft=null;view={type:'board',boardId:parkedBoard};render('push');
        opener=document.getElementById('pilotRecover');
      }
      const destination=form.querySelector('select');if(destination)destination.disabled=true;
      form.querySelector('[data-a=close]').textContent='Fechar e manter pedido';
      form.querySelector('[data-a=pilotDiscardStored]').disabled=true;
      form.querySelector('[data-a=pilotDiscardStored]').textContent='Descartar proposta local';
      feedback.textContent='Conferindo a cópia na conta…';form.querySelector('#formError').textContent='';
      const observed=await pilotDB.readNoteRecovery();
      if(!owned())return;
      if(!observed.book.boards.some(b=>b.id===plan.boardId))
        throw noteCopyError('O quadro da cópia foi removido. Conserve o texto antes de descartar a proposta.');
      let saved=observed.book.items.find(row=>row.id===plan.id);
      if(saved && (saved.type!=='note'||saved.boardId!==plan.boardId))throw noteCopyError('O destino desta identificação mudou. A proposta ficou preservada.');
      if(saved && (saved.title!==title.trim()||saved.body!==body) && saved.rev!==reviewedRevision){
        if(visible()){
          reviewedRevision=saved.rev;offer('open','Abrir versão salva e encerrar recuperação');
          feedback.textContent='A cópia já existe e foi editada. O texto preservado está acima. Copie-o se quiser mantê-lo antes de abrir a versão salva.';
        }
        return;
      }
      if(!saved){
        if(plan.version!==null && observed.version!==plan.version)
          throw noteCopyError('O caderno mudou e a cópia não está disponível. Para evitar recriar uma nota removida, conserve o texto ou descarte a proposta.');
        if(!mayWrite){
          if(visible()){offer('save','Salvar esta cópia');feedback.textContent='A cópia ainda não aparece. Escolha Salvar esta cópia para enviar ao mesmo quadro.'}
          return;
        }
        preserveCopyReceipt(source,{...plan,version:observed.version});
        // Reutiliza a criação neutra de uma nota, que conserva o restante do snapshot.
        saved=await store.saveItem({type:'note',id:plan.id,boardId:plan.boardId,title,body},0,
          {kind:'addReflection',id:plan.id},observed.version);
      }
      if(!owned())return;
      if(!visible())return; // A próxima conferência poderá abrir a nota, sem regravar.
      data=observed.book;record(saved);forgetNoteDraft(source);closeSheet();
      rememberPosition();view={type:'note',id:saved.id,boardId:saved.boardId};draft=editableNote(saved);
      render('push');$('#scroll').scrollTop=0;focusView();
      if(saved.title!==title.trim()||saved.body!==body)notice('A cópia foi editada depois de salva. Você está vendo a versão atual.');
    }catch(error){
      if(visible()){
        offer('inspect','Conferir cópia');
        form.querySelector('#formError').textContent=displayError(error)+' O texto permanece disponível nesta aba.';
        feedback.textContent=source.copy?help:'O pedido de cópia ainda não foi enviado. O texto pode ser selecionado e copiado aqui.';
      }
    }finally{
      pendingNoteCopies.delete(source);
      if(visible()){
        form.querySelector('[data-a=close]').textContent='Voltar';
        form.querySelector('[data-a=pilotDiscardStored]').disabled=false;
      }
    }
  }
}
function pilotCanLeaveNow(){
  if(pilotAbandoned||pilotLocked)return true;
  return !pilotDB.busy&&!pending&&!draft?.dirty&&!document.querySelector('dialog[open] form[data-edited]')&&!sheetCommitPending();
}
window.pilotCanLeave=async()=>{
  if(pilotLocked)return !draft?.dirty;
  if(draft?.dirty && !draft.conflict && !await flush())return false;
  const ok=pilotCanLeaveNow();
  if(ok){pickerCheck=null;discardFocusTaskPicker();rememberPosition();}
  return ok;
};
window.pilotDiscardDraft=()=>{pilotAbandoned=true;clearTimeout(timer);clearEditorDraft(draft);if(draft)draft.dirty=false};
function pilotDenied(code) {
 lastTaskChange=null;staleSteps=null;paintStore.reset();
  if(pilotLocked)return;
  if(pilotOwner){linkChecks.clear();saveLinkChecks();pinChecks.clear();persistPinChecks();}
  pilotDB.endGoalSession();
  ++clockEpoch;clearTimeout(routineExpiry);resetHomeArt();
  pilotRemember();boardDrafts=[];routineProposals.clear();reflectionDrafts.clear();entryReceipts.clear();pilotLocked=true;ready=false;clearTimeout(timer);resetDayChoices(true);dayChoices.verified=false;
  const message=code==='forbidden'?'Acesso à conta indisponível.':'Sua sessão terminou. Entre novamente para continuar.';
  discardFocusTaskPicker();
  if(modal.open)modal.close();
  document.body.replaceChildren(Object.assign(document.createElement('p'),{textContent:message}));
  document.body.hidden=false;
  data={boards:[],items:[],routines:[],routineChecks:[]};draft=null;goalProgressDraft=null;goalProgressByKey.clear();taskPreferences.clear();viewPositions.clear();searchPositions.clear();lastSearchFocus=null;deferredPosition=null;noteDrafts=[];
  parent.postMessage({type:'eq-session-expired',reason:code},location.origin);
}
function pilotIdle(){
  const reading=!draft || (draft.mdMode==='preview'&&!draft.dirty&&!draft.conflict&&!pending);
  return ready&&!pilotLocked&&!document.hidden&&Boolean(frameElement?.getClientRects().length)&&!pilotDB.busy&&reading&&!modal.open&&!routinePending.size&&!detailWriting&&!pinBusy.size;
}
async function pilotRefresh(resuming=false){
  if(!ready||pilotLocked||document.hidden||(resuming!==true&&!frameElement?.getClientRects().length))return;
  const owner=pilotOwner,receiptRead=modal.open&&detailSheetState?.receiptReturn, readEpoch=localInteractionEpoch;
  // Uma leitura antiga não confirma um aviso mais novo recebido durante o mesmo voo.
  const probe=receiptRead&&(receiptRead.probe=Symbol());
  // Os callbacks do DOM recebem um Event, só a chamada explícita de navegação pode reconciliar uma nota limpa.
  const cleanOnReturn=()=>resuming===true && !draft?.dirty&&!draft?.conflict&&!pending&&!pilotDB.busy&&
    !modal.open&&!routinePending.size&&!detailWriting&&!pinBusy.size;
  if(refreshWork){
    await refreshWork;
    if(resuming!==true||pilotLocked)return;
  }
  const work=(async()=>{
    try{
      await pilotSyncDay().catch(e=>{if(pilotLocked)throw e;});
      // O histórico é uma folha de leitura. Pode receber uma revisão do caderno sem salvar nada.
      const readingHistory=()=>modal.open&&Boolean(modal.querySelector('.routineHistorySheet'))&&!pending&&!routinePending.size;
      const canApply=()=>routineOwned(owner)&&(pilotIdle()||cleanOnReturn()||readingHistory()||
        (waitingSteps() && !document.hidden && frameElement.getClientRects().length && !draft?.dirty&&!draft?.conflict&&!pending&&!pilotDB.busy&&!detailWriting&&!routinePending.size&&!pinBusy.size));

      const apply=next=>{
        const former=document.activeElement, oldScroll=$('#scroll').scrollTop;
        const focused=document.hasFocus()&&(!staleSteps || parent.document.activeElement===frameElement);
        const receipt=focused&&parent.document.activeElement===frameElement&&former.closest('.taskChangeFeedback')&&
          lastTaskChange?.origin===view?lastTaskChange:null;
        const textField=former?.tagName==='TEXTAREA' || former?.name==='goalCurrent';
        const range=textField?[former.selectionStart,former.selectionEnd,former.selectionDirection]:null;
        const waiting=waitingSteps(),state=detailSheetState;
        if(staleSteps?.owner===owner && pilotDB.version<staleSteps.minimum)throw new Error(unconfirmedSteps);
        data=next;
        if(staleSteps?.owner===owner && pilotDB.version>=staleSteps.minimum)staleSteps=null;
        if(draft){
          const updated=item(draft.id);
          if(updated?.boardId===draft.boardId && updated.type==='note')draft=editableNote(updated,draft.mdMode);
          else if(draft.rev || !board(draft.boardId)){view=board(draft.boardId)?{type:'board',boardId:draft.boardId}:{type:'home'};draft=null}
        }
        cleanTrail();render();$('#scroll').scrollTop=oldScroll;
        if(waiting && waiting.isConnected && !staleSteps){
          const task=item(state.source),present=task?.type==='task'&&task.boardId===state.boardId&&board(task.boardId);
          if(present && state.routeView && !task.subtasks.some(s=>s.id===state.routeView.subId)){
            waiting.textContent='Essa subtarefa não está mais disponível.';
          }else if(present){
            opener=matchFocus('detailSubs',task.id)||opener;
            detailPaint(null,false,waiting);
          }else waiting.textContent='A tarefa não está mais disponível neste quadro.';
          pilotStatus('Atualizado com a conta.');return;
        }
        if(readingHistory()){
          refreshRoutineClockViews();
          pilotStatus('Atualizado com a conta.');
          return;
        }
        if(receipt && view===receipt.origin && routineOwned(receipt.owner) && frameElement.getClientRects().length){
          focusReceiptNeighbor(receipt.anchor,receipt.lane);
        }else if(former.closest('.boardReview')){
          if(focused && frameElement?.getClientRects().length)restoreReviewFocus(former);
        }else{
          const target=former.id?document.getElementById(former.id):former.dataset.a?matchFocus(former.dataset.a,former.dataset.id):null;
          if(focused && frameElement?.getClientRects().length)target?.focus({preventScroll:true});
          if(range&&typeof target?.setSelectionRange==='function')target.setSelectionRange(...range);
        }
        pilotStatus('Atualizado com a conta.');
      };
      if(pendingStepRead()?.owner===owner && canApply()){
        // A mesma leitura confirmada já usada pelo editor, sem inicialização nem replay de escrita.
        const generation=notebookReadGeneration,known=staleSteps;
        const {book}=await pilotDB.readConfirmedBook({minimumVersion:known.minimum});
        if(staleSteps===known && canApply()){notebookAppliedGeneration=generation;apply(book)}
      }else if(notebookReadGeneration!==notebookAppliedGeneration && canApply()){
        const generation=notebookReadGeneration,next=await store.load();
        if(canApply()){
          notebookAppliedGeneration=generation;
          if(JSON.stringify(data)!==JSON.stringify(next))apply(next);
        }
      }else await pilotDB.poll((marker,version)=>{
        const allowed=canApply(),ret=detailSheetState?.receiptReturn;
        if(routineOwned(owner)){
          const minimum=Math.max(marker,staleSteps?.minimum??0);
          staleSteps={owner,minimum};
          if(version!==undefined && version<minimum)
            throw Object.assign(new Error('Não foi possível confirmar a revisão mais recente.'),{code:'unconfirmed'});
        }
        // poll só chega aqui se o marcador remoto mudou. A edição aberta não é remontada.
        if(!allowed && modal.open && ret && detailSheetState.routeView===view)expireSheetReceipt(ret);
        return allowed;
      },apply);
      if(receiptRead&&!receiptRead.expired&&receiptRead.probe===probe&&detailSheetState?.receiptReturn===receiptRead&&readEpoch===localInteractionEpoch){
        receiptRead.probe=null;receiptRead.epoch=readEpoch;
      }
    }catch(e){if(routineOwned(owner)){
      const waiting=waitingSteps();
      if(waiting && waiting.textContent!==unconfirmedSteps)waiting.textContent=unconfirmedSteps;
      pilotStatus(displayError(e));
    }}
  })();
  refreshWork=work;
  try{await work}finally{if(refreshWork===work)refreshWork=null}
}
async function init(){
  if(pilotLocked||initializing)return;
  initializing=true;
  try{
    const loaded=await store.load();
    if(pilotLocked||pilotOwner!==frameElement?.dataset.owner)return;
    data=loaded;loadPinChecks();
    try{await pilotSyncDay(true)}catch(e){if(pilotLocked)throw e;}
    if(pilotLocked||pilotOwner!==frameElement?.dataset.owner)return;
    ready=true;notice('');pilotRecovery();loadBoardDrafts();render();
    void paintStore.load().catch(()=>{});
  }catch(e){
    if(!pilotLocked){
      ready=false;pilotStatus('');
      page.innerHTML=headline('Não foi possível abrir os quadros')+'<p class="empty">'+esc(displayError(e))+'</p>'+btn('init','Tentar novamente','primary');
      parent.postMessage({type:'eq-editor-error',owner:frameElement.dataset.owner},location.origin);
    }
  }finally{initializing=false;document.body.hidden=false}
  if(ready&&!pilotLocked)parent.postMessage({type:'eq-editor-ready',owner:pilotOwner},location.origin);
}
document.addEventListener('input',event=>{
  if(event.target.form && !event.target.form.matches('.reflectionForm,.focusTaskPicker') && modal.contains(event.target))event.target.form.dataset.edited='true';
});
document.addEventListener('change',event=>{if(event.target.form && !event.target.form.matches('.reflectionForm,.focusTaskPicker') && modal.contains(event.target))event.target.form.dataset.edited='true'});
window.addEventListener('beforeunload',e=>{if(!pilotCanLeaveNow() || [...goalProgressByKey.values()].some(hasGoalProposal) || [...reflectionDrafts.values()].some(x=>x.owner===pilotOwner&&x.volatile)){pilotRemember();e.preventDefault();e.returnValue=''}});
window.addEventListener('pagehide',()=>{discardFocusTaskPicker();++clockEpoch;clockTask=null;checkedClock=-Infinity;clearTimeout(routineExpiry);pilotRemember();resetDayChoices(true);dayChoices.verified=false;dayChoices.phase='loading'});
window.addEventListener('focus',pilotRefresh);
// Outra aba pode ter aplicado ou restaurado uma pintura. Relê só o estado das pinturas.
// Desligado ({enabled:false}), não relê a cada foco: o fluxo atual não ganha requisições.
window.addEventListener('focus',()=>{if(ready&&!pilotLocked&&paintStore.enabled)void paintStore.load().catch(()=>{})});
window.addEventListener('pageshow',pilotRefresh);
window.addEventListener('offline',()=>{
 if(!ready||pilotLocked)return;
 const waiting=waitingSteps();if(waiting && waiting.textContent!==unconfirmedSteps)waiting.textContent=unconfirmedSteps;
 ++clockEpoch;clockTask=null;loseRoutineClock();
});
window.addEventListener('online',()=>{
 checkedClock=-Infinity;
 if(homeArt.state==='error'){homeArt.state='loading';repaintHomeArt();void readHomeArt();}
 void pilotRefresh();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void pilotRefresh()});
window.addEventListener('storage',()=>void pilotRefresh());
window.addEventListener('eq-session-expired',()=>pilotDenied('expired'));
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent)return;
 if(e.data?.type==='eq-refresh')void pilotRefresh();
 if(e.data?.type==='eq-theme' && ['light','dark','system'].includes(e.data.theme))applyTheme(e.data.theme);
});
function applyTheme(theme){
 if(theme==='light'||theme==='dark')document.documentElement.dataset.theme=theme;
 else delete document.documentElement.dataset.theme;
}
applyTheme(parent.document.documentElement.dataset.theme);
setInterval(pilotRefresh,15000);
document.getElementById('pilotRecover').addEventListener('click',()=>recoverSheet());
document.getElementById('pilotBoardRecover').addEventListener('click',e=>chooseBoardDraft(e.currentTarget));
setStatic();init();

}
