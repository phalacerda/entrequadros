// Leitura do snapshot já validado da conta. O chamador fornece o dia civil confirmado pelo serviço.
const titles = new Intl.Collator('pt-BR', {sensitivity:'base',numeric:true});
const quantities = new Intl.NumberFormat('pt-BR');

function byTitle(a,b) {
  return titles.compare(a.title,b.title) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function taskGroup(item,today,through) {
  if (item.done) return 'done';
  if (!item.date) return 'undated';
  if (!today) return 'unclassified';
  if (item.date < today) return 'overdue';
  return item.date <= through ? 'next' : 'later';
}

function reviewRoutines(rows,checks,today,time) {
  const entries = new Map();
  for (const routine of rows) {
    // Sempre forneça asOf. O calendário do editor usa o relógio do dispositivo como default.
    const state = today ? time.stateOn(routine,today) ?? 'future' : 'unknown';
    const cycle = today ? time.currentWindow(routine,[],today) : null;
    entries.set(routine.id,{routine,state,cycle,check:null,lastCheck:null});
  }
  if (today) {
    for (const check of checks) {
      const entry = entries.get(check.routineId);
      if (!entry || check.day > today) continue;
      if (!entry.lastCheck || check.day > entry.lastCheck.day) entry.lastCheck = check;
      if (entry.cycle?.applicable && check.cycle === entry.cycle.start) {
        entry.check = check;
        entry.cycle = {...entry.cycle,done:true,status:'done'};
      }
    }
  }
  return [...entries.values()].sort((a,b)=>byTitle(a.routine,b.routine));
}

export function buildBoardReview({snapshot,boardId,today,routineTime}) {
  const day = routineTime.isDay(today) ? today : null;
  const through = day ? routineTime.shiftCycle('daily',day,6) ?? '9999-12-31' : null;
  const board = snapshot.boards.find(b=>b.id===boardId) ?? null;
  const tasks = {overdue:[],next:[],later:[],undated:[],unclassified:[],done:[]};
  const goals = [];
  if (!board) return {board,today:day,through,tasks,goals,routines:[]};

  for (const item of snapshot.items) {
    if (item.boardId !== board.id) continue;
    if (item.type === 'task') {
      tasks[taskGroup(item,day,through)].push(item);
    } else if (item.type === 'goal') {
      const progress = quantities.format(item.current)+' de '+quantities.format(item.target)+' '+item.unit;
      goals.push({item,complete:item.current>=item.target,progress});
    }
  }
  for (const [group,rows] of Object.entries(tasks)) {
    if (group==='done' || group==='undated') rows.sort(byTitle);
    else rows.sort((a,b)=>a.date.localeCompare(b.date)||byTitle(a,b));
  }
  goals.sort((a,b)=>byTitle(a.item,b.item));
  const routines = reviewRoutines((snapshot.routines||[]).filter(r=>r.boardId===board.id),
    snapshot.routineChecks||[],day,routineTime);
  return {board,today:day,through,tasks,goals,routines};
}
