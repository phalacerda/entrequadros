// Adapta as operações locais da v6 a uma unidade de trabalho em memória e CAS por conta.
export const draftKey = id => 'eq:note-draft:v1:'+id;
const names=['boards','items','routines','routineChecks'];
const clone=value=>value===undefined ? undefined : JSON.parse(JSON.stringify(value));
const error=(code,message)=>Object.assign(new Error(message),{code});
function stableJSON(value){
  if(Array.isArray(value))return '['+value.map(stableJSON).join(',')+']';
  if(value && typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stableJSON(value[key])).join(',')+'}';
  return JSON.stringify(value);
}
const envelope=rows=>({format:'entrequadros',version:4,...rows});

function templatePlan(input) {
  const invalid=()=>{throw error('invalid','Revise o nome do quadro e as tarefas escolhidas.');};
  const ids=new Set();
  function shape(row,keys) {
    if (!row || typeof row!=='object' || Array.isArray(row) ||
        Object.keys(row).length!==keys.length || !keys.every(key=>Object.hasOwn(row,key))) invalid();
  }
  function id(value) {
    if (typeof value!=='string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value) ||
        ['constructor','__proto__','prototype'].includes(value) || ids.has(value)) invalid();
    ids.add(value);
    return value;
  }
  function title(value,max) {
    if (typeof value!=='string') invalid();
    const clean=value.trim();
    if (!clean || [...clean].length>max || /[\u0000\ud800-\udfff]/u.test(clean)) invalid();
    return clean;
  }
  shape(input,['board','tasks']);
  shape(input.board,['id','name']);
  const board={id:id(input.board.id),name:title(input.board.name,256)};
  if (!Array.isArray(input.tasks) || input.tasks.length<1 || input.tasks.length>3) invalid();
  const tasks=Array.from(input.tasks,task=>{
    shape(task,['id','title','subtasks']);
    if (!Array.isArray(task.subtasks) || task.subtasks.length>3) invalid();
    return {id:id(task.id),title:title(task.title,2048),subtasks:Array.from(task.subtasks,sub=>{
      shape(sub,['id','title']);
      return {id:id(sub.id),title:title(sub.title,2048)};
    })};
  });
  return {board,tasks};
}

function templateRows(plan,base,defaultCount) {
  const normalize=name=>name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  if (base.boards.some(b=>normalize(b.name)===normalize(plan.board.name))) {
    throw error('duplicate','Já existe um quadro com esse nome.');
  }
  const ids=new Set([plan.board.id,...plan.tasks.flatMap(t=>[t.id,...t.subtasks.map(s=>s.id)])]);
  if (names.some(table=>base[table].some(r=>ids.has(r.id))) ||
      base.items.some(r=>r.subtasks?.some(sub=>ids.has(sub.id)))) {
    throw error('conflict','Uma referência do modelo já existe. Abra uma nova revisão.');
  }
  if (base.boards.length>=128 || base.items.length+plan.tasks.length>5000) {
    throw error('invalid','Este modelo ultrapassa a capacidade do caderno.');
  }
  const order=base.boards.reduce((last,b,i)=>Math.max(last,b.order??i),defaultCount-1)+1;
  if (!Number.isSafeInteger(order)) throw error('invalid','A ordem dos quadros atingiu o limite do caderno.');
  const board={...plan.board,description:'',order,rev:1};
  const stamp=new Date().toISOString();
  const items=plan.tasks.map(task=>({
    id:task.id,boardId:board.id,type:'task',title:task.title,done:false,pinned:false,date:'',links:[],
    subtasks:task.subtasks.map(s=>({...s,done:false})),rev:1,createdAt:stamp,updatedAt:stamp
  }));
  return {board,items};
}

function memoryTransaction(base) {
  const maps=new Map(names.map(name=>[name,new Map(base[name].map(row=>[row.id,clone(row)]))]));
  const touched=[];
  function objectStore(name){
    const map=maps.get(name);
    if(!map)throw new Error('Coleção inválida.');
    return {
      get:key=>map.get(key),getAll:()=>Array.from(map.values()),
      put(row){map.set(row.id,row);touched.push([name,row.id])},
      add(row){if(map.has(row.id))throw error('conflict','Este registro já existe.');map.set(row.id,row);touched.push([name,row.id])},
      delete(key){if(map.delete(key))touched.push([name,key])},
      clear(){if(map.size){map.clear();touched.push([name,null])}},
      index(index){
        if(name!=='routineChecks'||!['routine','routineCycle'].includes(index))throw new Error('Índice inválido.');
        return {get:([id,cycle])=>Array.from(map.values()).find(row=>row.routineId===id&&row.cycle===cycle),
          getAll:id=>Array.from(map.values()).filter(row=>row.routineId===id)};
      }
    };
  }
  return {objectStore,touched,get changed(){return touched.length>0},
    snapshot:()=>Object.fromEntries(names.map(name=>[name,Array.from(maps.get(name).values())]))};
}

export function createPilotDatabase({auth,validate,defaultNames,expectedOwner,onStatus,onDenied,onOwner,onPainted,onSaved}) {
  let owner=null,head=null,rev=-1,queue=Promise.resolve(),waiting=0,denied=false;
  let unsettled=null,wireHead=null;
  // Só o gesto explícito que abriu esta proposta pode consultar seu envio incerto.
  // Ausente = novo, registro = reenviável pela mesma intenção, null = descartado.
  const goalAttempts=new WeakMap();
  let goalSessionClosed=false;
  function checkGoalIntent(intent){
    if(intent?.kind!=='goal')return;
    if(denied || goalSessionClosed)throw error('expired','A sessão desta proposta terminou.');
    if(goalAttempts.get(intent)===null){
      head=null;
      throw error('discarded','Proposta local descartada.');
    }
  }
  function clearPending(write){
    if(write.goalIntent)goalAttempts.delete(write.goalIntent);
    else unsettled=null;
  }
  let templateReview=null;
  function schedule(fn,writing=false){
    if(writing)waiting++;
    const work=queue.then(fn);
    queue=work.catch(()=>{});
    return work.finally(()=>{if(writing)waiting--});
  }
  async function identify(){
    if(denied)throw error('expired','Entre de novo para continuar.');
    if(owner)return owner;
    const session=await auth.session();
    const id=session?.user?.id;
    if(!id || (expectedOwner && expectedOwner!==id) || (owner && owner!==id))throw error('expired','Sua sessão mudou. Entre de novo para continuar.');
    if(!owner){owner=id;onOwner?.(owner)}
    return id;
  }
  function problem(e){
    if(e?.code==='expired'||e?.code==='forbidden'){
      denied=true;head=null;wireHead=null;rev=-1;unsettled=null;templateReview=null;onDenied?.(e.code);
    }else if(e?.code==='network')onStatus?.('Sem conexão com a conta. Tente novamente.');
    else if(e?.code==='conflict')onStatus?.('A conta mudou em outra sessão. Releia os dados antes de salvar.');
    return e;
  }
  async function call(name,args,goalIntent){
    await identify();
    checkGoalIntent(goalIntent);
    try{return await auth.rpc(name,args,{expectedUserId:owner})}
    catch(e){
      if(e?.code==='conflict'){
        try{
          const check=await auth.session();
          if(check?.user?.id!==owner)throw error('expired','A conta mudou. Entre novamente.');
        }catch(checkError){if(checkError.code==='conflict')throw error('expired','A sessão mudou. Entre novamente.');throw checkError}
      }
      throw e;
    }
  }
  function take(result){
    if(!Number.isSafeInteger(result?.version)||result.version<1||result.snapshot?.version!==4)throw error('invalid','A conta devolveu dados inesperados.');
    const next=validate(result.snapshot);
    head=next;wireHead=result.snapshot;rev=result.version;
  }
  function emptyNotebook(){return envelope({boards:defaultNames.map((name,order)=>({id:crypto.randomUUID(),name,description:'',order,rev:1})),items:[],routines:[],routineChecks:[]});}
  async function readRemote(){
    let value=await call('eq_read',{});
    if(value?.version===0&&value.snapshot===null){
      const seed=emptyNotebook();
      try{
        const receipt=await call('eq_write',{expected_version:0,new_snapshot:seed});
        value={version:receipt.version,snapshot:seed};
      }catch(e){
        if(e.code!=='conflict')throw e;
        value=await call('eq_read',{});
      }
    }
    take(value);onStatus?.('Sincronizado com a conta.');
  }
  function typedCommand(intent, proposed, touched){
    const {kind,id,value}=intent;
    const [collection,touchedId]=touched[0]||[];
    if(touched.length!==1||collection!==(kind==='routine'?'routineChecks':'items')||
        (kind!=='routine'&&touchedId!==id))throw error('invalid','O gesto precisa alterar somente o registro selecionado.');
    const row=head.items.find(i=>i.id===id);
    const next=proposed.items.find(i=>i.id===id);
    if(kind==='routine'){
      const r=head.routines.find(item=>item.id===id);
      const marked=rows=>rows.routineChecks.some(c=>c.routineId===id&&c.cycle===intent.cycle);
      if(!r||marked(head)===value||marked(proposed)!==value)throw error('invalid','A realização não corresponde à rotina indicada.');
      return {kind,id,cycle:intent.cycle};
    }
    if(!row||!next||next.rev!==row.rev+1||row.rev!==intent.rowRev)throw error('conflict','A versão deste item mudou.');
    const expected={...row,updatedAt:next.updatedAt,rev:next.rev};
    if(kind==='task')expected.done=next.done;
    if(kind==='goal')expected.current=next.current;
    if(kind==='subtask')expected.subtasks=row.subtasks.map(s=>s.id===intent.sub_id?{...s,done:value}:s);
    if(stableJSON(expected)!==stableJSON(next))throw error('invalid','O gesto inclui outras mudanças no item.');
    if(kind==='task'&&row.type==='task'&&row.done!==next.done&&next.done===value)return {kind,id};
    if(kind==='goal'&&row.type==='goal'&&row.current!==next.current&&next.current===value)return {kind,id};
    if(kind==='subtask'&&row.type==='task'){
      const before=row.subtasks.find(s=>s.id===intent.sub_id),after=next.subtasks.find(s=>s.id===intent.sub_id);
      if(before&&after&&before.done!==after.done&&after.done===value)return {kind,id,sub_id:intent.sub_id};
    }
    throw error('invalid','A alteração não corresponde ao gesto informado.');
  }
  // Preserva os campos e a ordem do envelope recebido, inclusive defaults ausentes em dados antigos.
  function gestureSnapshot(command,proposed) {
    if(command.kind==='routine'){
      const match=c=>c.routineId===command.id&&c.cycle===command.cycle;
      const marked=proposed.routineChecks.find(match);
      const checks=wireHead.routineChecks.filter(c=>!match(c));
      if(marked)checks.push(marked);
      return {...wireHead,routineChecks:checks};
    }
    const next=proposed.items.find(i=>i.id===command.id);
    const items=wireHead.items.map(row=>{
      if(row.id!==command.id)return row;
      const updated={...row,rev:next.rev,updatedAt:next.updatedAt};
      if(command.kind==='task')updated.done=next.done;
      else if(command.kind==='goal')updated.current=next.current;
      else {
        const value=next.subtasks.find(s=>s.id===command.sub_id).done;
        updated.subtasks=row.subtasks.map(s=>s.id===command.sub_id?{...s,done:value}:s);
      }
      return updated;
    });
    return {...wireHead,items};
  }
  // Mantém a representação original dos campos fora do movimento, inclusive defaults omitidos.
  function moveSnapshot(taskId, proposed, touched) {
    const updated = new Map(proposed.items.map(row => [row.id,row]));
    const changedIds = new Set(touched.map(([table,id]) => {
      if (table !== 'items' || !updated.has(id)) throw error('invalid','Alteração de movimento inesperada.');
      return id;
    }));
    if (!changedIds.has(taskId)) throw error('invalid','A tarefa não foi movida.');
    const items = wireHead.items.map(row => {
      if (!changedIds.has(row.id)) return row;
      const next = updated.get(row.id);
      const result = {...row,rev:next.rev,updatedAt:next.updatedAt};
      if (row.id === taskId) result.boardId = next.boardId;
      if (row.links !== undefined || next.links.length) result.links = next.links;
      return result;
    });
    return {...wireHead,items};
  }
  function assertReceipt(write,receipt){
    if(!Number.isSafeInteger(receipt?.version)||receipt.version!==write.args.expected_version+1||
        receipt.operation_id!==write.args.operation_id||!Number.isSafeInteger(receipt.art_version)||
        receipt.art_version<0||!Array.isArray(receipt.credited)||receipt.credited.length>(write.args.commands?.length||0)){
      throw error('network','Não foi possível confirmar esta alteração.');
    }
    if(receipt.credited.some(e=>!e||typeof e.id!=='string'||!e.id||
        !write.args.commands.some(c=>e.source_id===c.id&&e.kind===(c.kind==='subtask'?'task':c.kind)&&
          (c.kind!=='subtask'||e.sub_id===c.sub_id)&&(c.kind!=='routine'||e.cycle===c.cycle)))){
      throw error('network','O recibo não corresponde à alteração enviada.');
    }
  }
  async function confirmTyped(write,attempts){
    for(let attempt=0;attempt<attempts;attempt++){
      try{
        const receipt=await call(write.name,write.args,write.goalIntent);
        checkGoalIntent(write.goalIntent);
        assertReceipt(write,receipt);
        if(rev<=receipt.version)take({version:receipt.version,snapshot:write.args.new_snapshot});
        clearPending(write);
        onSaved?.(rev,receipt.art_version);
        onStatus?.('Salvo na conta.');
        if(receipt.credited.length)onPainted?.(receipt.credited);
        return receipt;
      }catch(e){
        checkGoalIntent(write.goalIntent);
        if(e.code!=='network'){clearPending(write);throw e;}
        if(attempt+1===attempts){
          if(write.goalIntent){
            goalAttempts.set(write.goalIntent,write);
            // Uma escrita independente vai reler o estado, mesmo se a resposta se perdeu após o commit.
            head=null;
          }else if(write.routine){
            // A próxima operação pode atualizar outro objeto. Apenas releia a base.
            head=null;
          }else unsettled=write;
          throw e;
        }
      }
    }
  }
  async function writeNeutral(expected,proposed,exact=false){
    let receipt;
    try{receipt=await call('eq_write',{expected_version:expected,new_snapshot:proposed});}
    catch(e){
      if(e.code!=='network')throw e;
      let observed;
      try{observed=await call('eq_read',{});}catch(second){throw second.code==='expired'||second.code==='forbidden'?second:e;}
      if(observed.version!==expected+1||!observed.snapshot)throw e;
      const compare=exact?value=>value:validate;
      if(stableJSON(compare(observed.snapshot))!==stableJSON(compare(proposed)))throw e;
      receipt=observed;
    }
    if(receipt?.version!==expected+1)throw error('invalid','Não foi possível confirmar a revisão salva.');
    take({version:receipt.version,snapshot:proposed});
    onSaved?.(rev);
    onStatus?.('Salvo na conta.');
  }
  function beginTemplateReview() {
    if (denied) throw error('expired','Entre de novo para continuar.');
    templateReview={id:crypto.randomUUID(),attempt:null};
    return templateReview.id;
  }
  function endTemplateReview(id) {
    if (templateReview?.id===id) templateReview=null;
  }
  function requireReview(review) {
    if (denied) throw error('expired','Entre de novo para continuar.');
    if (!review || templateReview!==review) throw error('conflict','Abra uma nova revisão do modelo.');
  }
  async function applyTemplate(plan,review) {
    requireReview(review);
    if (unsettled) await confirmTyped(unsettled,1);
    const current=await call('eq_read',{});
    requireReview(review);
    const empty=current?.version===0 && current.snapshot===null;
    if (!empty && (!Number.isSafeInteger(current?.version) || current.version<1 || current.snapshot?.version!==4)) {
      throw error('invalid','A conta devolveu dados inesperados.');
    }
    const base=empty?emptyNotebook():current.snapshot;
    validate(base);
    const key=plan.board.id, signature=stableJSON(plan);
    let attempt=review.attempt;
    if (attempt) {
      if (attempt.signature!==signature) throw error('conflict','A revisão deste modelo mudou. Abra uma nova revisão.');
      const {board,items}=attempt.result;
      const present=new Map(base.items.map(item=>[item.id,item]));
      if (current.version>attempt.expected && stableJSON(base.boards.find(b=>b.id===key))===stableJSON(board) &&
          items.every(item=>stableJSON(present.get(item.id))===stableJSON(item))) {
        take(current);
        onSaved?.(rev);
        onStatus?.('Salvo na conta.');
        return clone(attempt.result);
      }
      // Uma versão mais nova pode já ter criado e depois editado ou excluído o quadro.
      // Somente a mesma revisão original admite repetir o CAS sem risco de ressuscitá-lo.
      if (current.version!==attempt.expected || attempt.confirmed) {
        throw error('conflict','O caderno mudou. Confira os quadros antes de aplicar outro modelo.');
      }
    } else {
      attempt={signature,expected:current.version,result:templateRows(plan,base,defaultNames.length),confirmed:false};
    }
    const {board,items}=attempt.result;
    const proposed={...base,boards:[...base.boards,board],items:[...base.items,...items]};
    validate(proposed);
    const wasPending=Boolean(review.attempt);
    review.attempt=attempt;
    onStatus?.('Salvando na conta…');
    try {
      await writeNeutral(attempt.expected,proposed,true);
    } catch(e) {
      // CAS recusado na primeira tentativa é definitivo. Uma tentativa anterior sem resposta
      // continua protegida até a leitura identificar os objetos criados ou uma divergência.
      if (!wasPending && (e.code==='conflict' || (e.code==='invalid' && e.status))) review.attempt=null;
      throw e;
    }
    attempt.confirmed=true;
    return clone(attempt.result);
  }
  async function createBoardFromTemplate(input) {
    const plan=templatePlan(input), review=templateReview;
    requireReview(review);
    if (review.id!==plan.board.id) throw error('conflict','Esta revisão do modelo terminou. Abra uma nova revisão.');
    return schedule(()=>applyTemplate(plan,review).catch(e=>{throw problem(e);}),true);
  }
  // CAS neutro de um único registro. A chave é a intenção da folha/edição,
  // nunca o texto. O recibo local só existe nesta instância autenticada.
  const rowAttempts=new WeakMap();
  async function writeTrackedRow(operation,intent){
    const table=intent.kind==='saveBoard'?'boards':'items';
    const unknown=()=>error('unconfirmed','Não foi possível confirmar a gravação. Confira quando a conexão voltar.');
    const compare=(a,b)=>stableJSON(a)===stableJSON(b);
    let attempt=rowAttempts.get(intent);
    const observed=async()=>{
      let result;
      try{result=await call('eq_read',{});}
      catch(e){if(e.code==='network')throw attempt?unknown():error('unsent','A gravação não foi enviada. Tente novamente quando a conexão voltar.');throw e;}
      if(result?.version<rev || attempt && result?.version<attempt.version)throw unknown();
      take(result);
      return wireHead[table].find(r=>r.id===intent.id);
    };
    function confirm(){
      rowAttempts.delete(intent);onSaved?.(rev);onStatus?.('Salvo na conta.');
      return clone(attempt.result);
    }
    function classify(row){
      if(attempt.owner!==owner || denied)throw error('expired','A sessão desta edição terminou.');
      if(rev>attempt.version && compare(row,attempt.after))return 'saved';
      // Mesmo título/corpo em outra nota, ou uma revisão posterior, não é recibo.
      if(rev===attempt.version && compare(row,attempt.before))return 'unchanged';
      if(rev>attempt.version && !row && !attempt.before)
        throw error('unresolved','O caderno mudou e o registro não está disponível. Não vamos recriá-lo sem sua decisão.');
      if(rev>attempt.version && attempt.before && compare(row,attempt.before))return 'unchanged';
      throw error('conflict','Este registro mudou ou foi removido. A versão da conta foi preservada.');
    }
    const actual=await observed();
    if(attempt){
      if(classify(actual)==='saved')return confirm();
      // Um CAS sem resposta pode ter sido recusado. Reavaliar o comando
      // sobre a base recém-lida, sem repetir o snapshot de irmãos antigos.
    }
    const tx=memoryTransaction(head), result=await operation(tx);
    if(!tx.changed)return clone(result);
    if(tx.touched.length!==1 || tx.touched[0][0]!==table || tx.touched[0][1]!==intent.id ||
       result.id!==intent.id || (table==='items'&&(result.type!=='note'||result.boardId!==intent.boardId)))
        throw error('invalid','A gravação deve alterar somente o registro editado.');
    // Se a tentativa continua aplicável, repetir exatamente o registro já
    // proposto (incluindo updatedAt). Para registros existentes, a operação
    // acima verificou também a revisão; criação não é repetida após exclusão.
    const after=attempt?.after || {...actual,...result};
    const rows=actual?wireHead[table].map(row=>row.id===intent.id?after:row):[...wireHead[table],after];
    const proposed={...wireHead,[table]:rows},expected=rev;
    validate(proposed);
    attempt={owner,version:expected,before:actual,after,result:attempt?.result||result};
    if(table==='boards')intent.beforeBoardWrite?.(after);
    rowAttempts.set(intent,attempt);onStatus?.('Salvando na conta…');
    try{
      const receipt=await call('eq_write',{expected_version:expected,new_snapshot:proposed});
      if(receipt?.version!==expected+1)throw unknown();
      take({version:receipt.version,snapshot:proposed});
    }catch(e){
      if(!['network','conflict','unconfirmed'].includes(e.code)){rowAttempts.delete(intent);throw e;}
      const row=await observed();
      if(classify(row)==='saved')return confirm();
      // A leitura anterior a uma gravação ainda em voo não prova que ela
      // falhou. Manter o mesmo recibo e CAS na próxima conferência.
      throw unknown();
    }
    return confirm();
  }
  async function work(mode,operation,intent){
    try{
      checkGoalIntent(intent);
      for(const prior of [unsettled,goalAttempts.get(intent)]){
        if(!prior)continue;
        const ack=await confirmTyped(prior,1);
        if(intent && intent.kind!=='restore' && stableJSON(intent)===prior.gesture){
          const latest=await call('eq_head',{});
          if(latest?.version!==ack.version)throw error('conflict','O caderno mudou depois desta alteração. Reabra o quadro.');
          return clone(prior.result);
        }
      }
      if(intent?.kind==='saveBoard'||intent?.kind==='saveNote'){
        if(mode!=='readwrite')throw error('invalid','Operação de edição inválida.');
        return await writeTrackedRow(operation,intent);
      }
      if(intent?.kind==='routine')take(await call('eq_read',{}));
      else if(mode==='readonly'||!head)await readRemote();
      else await identify();
      const tx=memoryTransaction(head),result=await operation(tx);
      if(mode==='readonly'||!tx.changed)return clone(result);
      const proposed=envelope(validate(envelope(tx.snapshot()))),expected=rev;
      onStatus?.('Salvando na conta…');
      if(intent?.kind==='moveTask'){
        await writeNeutral(expected,moveSnapshot(intent.id,proposed,tx.touched),true);
      }else if(intent?.kind==='addReflection'){
        // Uma reflexão é um acréscimo neutro ao documento original: nem mesmo campos
        // opcionais omitidos em registros de versões antigas são materializados.
        const note=proposed.items.find(row=>row.id===intent.id);
        if(!note||note.type!=='note'||wireHead.items.some(row=>row.id===note.id)||
          tx.touched.length!==1||tx.touched[0][0]!=='items'||tx.touched[0][1]!==note.id)
          throw error('invalid','A reflexão deve criar somente uma nota nova.');
        await writeNeutral(expected,{...wireHead,items:[...wireHead.items,note]},true);
      }else if(intent){
        const restore=intent.kind==='restore';
        const args={operation_id:crypto.randomUUID(),expected_version:expected,new_snapshot:proposed};
        if(!restore){
          const command=typedCommand(intent,proposed,tx.touched);
          args.commands=[command];
          args.new_snapshot=gestureSnapshot(command,proposed);
        }
        const write={routine:intent.kind==='routine',goalIntent:intent.kind==='goal'?intent:null,name:restore?'eq_v7_restore':'eq_v7_commit',args,gesture:stableJSON(intent),result:clone(result)};
        await confirmTyped(write,write.routine?1:2);
      }else await writeNeutral(expected,proposed);
      return clone(result);
    }catch(e){throw problem(e);}
  }
  async function clockMarker(){
    try{
      const s=await call('eq_v7_state',{clock:true});
      if(typeof s?.today!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s.today)||
          !Number.isSafeInteger(s.art_version)||s.art_version<0)throw error('invalid','O serviço devolveu um marcador inesperado.');
      return {today:s.today,version:s.art_version};
    }catch(e){throw problem(e);}
  }
  // Conferência de vínculos e de cópias de notas: uma leitura, sem inicialização nem replay.
  function readConfirmedBook({minimumVersion}={}){
    return schedule(async()=>{
      try{
        const current=await call('eq_read',{});
        if(minimumVersion!==undefined && current?.version<Math.max(minimumVersion,rev))
          throw error('conflict','Há uma revisão mais recente do caderno. Confira novamente.');
        take(current);
        return {version:rev,book:clone(head)};
      }catch(e){throw problem(e);}
    });
  }
  // Pinturas por IA: o mesmo canal autenticado, com a mesma conferência de identidade.
  async function paintCall(name,args){
    if(!/^eq_v7_paint_(state|generate|image|apply|restore|discard)$/.test(name))throw error('invalid','Operação inválida.');
    try{return await call(name,args)}catch(e){throw problem(e)}
  }
  return {paintCall,beginTemplateReview,endTemplateReview,createBoardFromTemplate,run:(_names,mode,fn,intent)=>schedule(()=>work(mode,fn,intent),mode==='readwrite'),
    endGoalSession(){goalSessionClosed=true;},
    discardGoalIntent(intent){
      if(intent?.kind==='goal')goalAttempts.set(intent,null);
    },
    clockMarker,
    async clock(){return (await clockMarker()).today;},
    // Reconciliar uma tarefa nunca inicializa um caderno ausente nem repete outros gestos.
    readSubmittedTask(id, {withVersion=false}={}){
      return schedule(async()=>{
        try{
          const current=await call('eq_read',{});
          take(current);
          const item=clone(head.items.find(item=>item.id===id));
          return withVersion?{item,version:rev}:item;
        }catch(e){throw problem(e)}
      });
    },
    confirmedRows:()=>head&&!denied?clone(head):null,
    readConfirmedBook,
    readNoteRecovery:readConfirmedBook,
    readRoutineBook(){
      return schedule(async()=>{
        try{
          const current=await call('eq_read',{});
          if(!Number.isSafeInteger(current?.version)||current.version<1||current.snapshot?.version!==4)throw error('invalid','A conta devolveu dados inesperados.');
          const book=validate(current.snapshot);
          return {version:current.version,routines:book.routines,routineChecks:book.routineChecks};
        }catch(e){throw problem(e)}
      });
    },
    async artworkSummary(){
      try{
        const state=await call('eq_v7_state',{});
        if (!Number.isSafeInteger(state?.art_version) || state.art_version<0 || !Array.isArray(state.paintings)) {
          throw error('invalid','O serviço devolveu uma pintura inesperada.');
        }
        const p=state.paintings[0];
        if (p===undefined) return {version:state.art_version,painting:null};
        if (!p || typeof p.title!=='string' || !p.title.trim() || !['musgo','argila','ardosia'].includes(p.palette) ||
            !Number.isInteger(p.points) || p.points<0 || p.points>16) throw error('invalid','A pintura não pôde ser lida.');
        return {version:state.art_version,painting:{id:typeof p.id==='string'?p.id:null,title:p.title,palette:p.palette,points:p.points}};
      }catch(e){
        if(e.code==='expired'||e.code==='forbidden')throw problem(e);
        throw e;
      }
    },
    poll:(canApply,apply)=>schedule(async()=>{
      try{
        const marker=await call('eq_head',{});
        if(!Number.isSafeInteger(marker?.version)||marker.version<0)throw error('invalid','A conta devolveu uma revisão inesperada.');
        if(marker.version===rev)return;
        // O editor distingue o marcador observado da versão da resposta, antes de adotá-la.
        if(!canApply(marker.version)){onStatus?.('Há alterações em outra sessão. Sua edição continua aberta.');return}
        const next=await call('eq_read',{});
        if(canApply(marker.version,next.version) && next.version!==rev){take(next);apply(clone(head));onStatus?.('Atualizado com a conta.')}
      }catch(e){throw problem(e)}
    }),
    get owner(){return owner},get version(){return rev},get busy(){return waiting>0},get denied(){return denied}};
}
