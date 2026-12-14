const normal = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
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
  return Object.freeze({today,setClock,resetClock,isDay,cycleStart,shiftCycle,nextCycle,label,stateOn,activeOn,applicable,history,summary,currentWindow});
})();

const invalid=message=>{throw Object.assign(new Error(message),{code:'invalid'})};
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

export {validateBackup};
