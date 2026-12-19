/* Exercita o domínio e a ponte distribuídos, incluindo perda efetiva de resposta após a gravação. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {webcrypto,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const code=fs.readFileSync(path.join(root,'web/editor.js'),'utf8');
const bridge=fs.readFileSync(path.join(root,'web/editor-bridge.js'),'utf8');
const domain=code.slice(code.indexOf('const normal ='),code.indexOf('const $='));
const asModule=source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const {createPilotDatabase}=await asModule(bridge);
const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/base/v6.json'),'utf8'));
const copy=value=>JSON.parse(JSON.stringify(value));
const fail=(code)=>Object.assign(new Error(code),{code});
const passed=[];
function ok(label,condition){assert(condition,label);passed.push(label);console.log(label);}
const log=[],painted=[],denied=[],cache=new Map();
let user='conta-de-teste',snapshot=null,version=0,artVersion=0,losses=0,paint=false,wrongOutput=false;
const auth={
  async session(){return user?{user:{id:user}}:null;},
  async rpc(name,args,{expectedUserId}){
    if(expectedUserId!==user)throw fail('conflict');
    log.push({name,args:copy(args)});
    if(name==='eq_read')return {version,snapshot:copy(snapshot)};
    if(name==='eq_head')return {version};
    if(name==='eq_v7_state'){assert.deepEqual(copy(args),{clock:true});return {art_version:artVersion,today:'2026-12-06'};}
    const id=args.operation_id;
    const previous=id?cache.get(id):null;
    let receipt;
    if(previous){
      assert.deepEqual(copy(args),previous.args);
      receipt=previous.receipt;
    }else{
      if(version!==args.expected_version)throw fail('conflict');
      snapshot=copy(args.new_snapshot);version++;
      if(name==='eq_write')receipt={version};
      else {
        assert(['eq_v7_restore','eq_v7_commit'].includes(name));
        if(name==='eq_v7_restore')assert(!args.commands);
        const c=args.commands?.[0];
        assert(id&&/^[a-z0-9-]{36}$/i.test(id));
        const credited=c&&paint?[{id:webcrypto.randomUUID(),kind:c.kind==='subtask'?'task':c.kind,
          painting_id:webcrypto.randomUUID(),source_id:c.id,sub_id:c.sub_id??null,cycle:c.cycle??null,day:'2026-12-06'}]:[];
        receipt={version,art_version:++artVersion,operation_id:id,credited};
        cache.set(id,{args:copy(args),receipt});
      }
    }
    if(losses>0){losses--;throw fail('network');}
    if(wrongOutput&&id)return {...receipt,operation_id:webcrypto.randomUUID()};
    return receipt;
  }
};
// O recorte de domínio termina antes do estado de apresentação; cada editor tem seu próprio Map.
const context=()=>vm.createContext({auth,createPilotDatabase,crypto:webcrypto,pilotOwner:null,taskPreferences:new Map(),routineProposals:new Map(),resetHomeArt(){},pilotStatus(){},
  frameElement:{dataset:{owner:'conta-de-teste'}},pilotLocked:false,parent:{postMessage(){}},location:{origin:'https://piloto-teste.invalid'},
  pilotDenied:code=>denied.push(code),pilotPainted:events=>painted.push(copy(events))});
function editor(){return vm.runInContext(domain+'\n({store,db:pilotDB})',context());}
const a=editor(),other=editor();
const init=await a.store.load(),bid=init.boards[0].id;
ok('Novo caderno inicia com cinco quadros por gravação neutra e sem pincelada.',init.boards.length===5&&log.at(-1).name==='eq_write'&&!painted.length);
assert.equal(await a.db.clock(),'2026-12-06');
ok('O relógio das rotinas usa apenas a projeção curta de dia civil do serviço.',log.at(-1).name==='eq_v7_state');
let note=await a.store.saveItem({id:'nota',boardId:bid,type:'note',title:'Anotação',body:'Corpo fictício.'});
const mark=log.length;await a.store.saveItem({...note},note.rev);
ok('Salvar conteúdo idêntico não produz outra gravação.',log.length===mark);
let task=await a.store.saveItem({id:'tarefa',boardId:bid,type:'task',title:'Um passo',subtasks:[{id:'sub',title:'Parte',done:false}]});
ok('Criar tarefa, subtarefa e nota usa o caminho neutro.',log.at(-1).name==='eq_write'&&!painted.length);
const before=await a.store.load();
await other.store.load();
paint=true;losses=1;
const taskIntent={kind:'task',id:task.id,rowRev:task.rev,value:true};
const totalBefore=log.length;
await assert.rejects(a.store.saveItem({id:task.id,title:'Outro texto',done:true},task.rev,taskIntent),e=>e.code==='invalid');
ok('Origem tipada com uma edição de título embutida é rejeitada antes do envio, sem perder silenciosamente a edição.',log.length===totalBefore);
task=await a.store.saveItem({id:task.id,done:true},task.rev,taskIntent);
const two=log.slice(-2);
ok('Perda de resposta após commit reenvia a mesma operação, produz uma revisão e um único anúncio.',
  two.every(r=>r.name==='eq_v7_commit')&&two[0].args.operation_id===two[1].args.operation_id&&
  version===two[0].args.expected_version+1&&painted.length===1&&task.done);
assert.deepEqual(two[0].args.commands,[{kind:'task',id:task.id}]);
await assert.rejects(other.store.saveItem({id:'sem-gravar',boardId:bid,type:'task',title:'Versão antiga'}),e=>e.code==='conflict');
ok('Uma segunda janela defasada não substitui a versão confirmada nem emite aviso.',!snapshot.items.some(i=>i.id==='sem-gravar')&&painted.length===1);
paint=false;
task=await a.store.saveItem({id:task.id,done:false},task.rev,{kind:'task',id:task.id,rowRev:task.rev,value:false});
assert(log.at(-1).args.commands[0].kind==='task');
const subIntent={kind:'subtask',id:task.id,sub_id:'sub',rowRev:task.rev,value:true};
task=await a.store.saveItem({id:task.id,subtasks:[{...task.subtasks[0],done:true}]},task.rev,subIntent);
ok('Subtarefa envia o ID da tarefa e seu próprio ID, sem concluir a principal ou anunciar recibo vazio.',
  log.at(-1).args.commands[0].sub_id==='sub'&&task.subtasks[0].done&&!task.done&&painted.length===1);
let goal=await a.store.saveItem({id:'meta',boardId:bid,type:'goal',title:'Estudo',target:8,current:0,unit:'páginas'});
goal=await a.store.saveItem({id:'meta',current:1},goal.rev,{kind:'goal',id:'meta',rowRev:goal.rev,value:1});
ok('Avanço da meta produz o comando tipado com o ID confirmado.',log.at(-1).name==='eq_v7_commit'&&log.at(-1).args.commands[0].kind==='goal');
goal=await a.store.saveItem({id:'meta',title:'Outro nome',current:2},goal.rev);
ok('Edição composta de nome e valor é neutra.',log.at(-1).name==='eq_write');
const r=await a.store.saveRoutine({boardId:bid,title:'Ler',frequency:'weekly'},0,'2026-11-30');
const checked=await a.store.setRoutineCheck(r.id,'2026-11-30','2026-12-06',true,{reportMutation:true});
ok('A rotina envia ciclo civil e conserva ID, dia e revisão da realização no caderno.',
  log.at(-1).args.commands[0].cycle==='2026-11-30'&&snapshot.routineChecks.some(i=>i.id===checked.record.id&&i.day==='2026-12-06'));
const at=log.length;
assert(!(await a.store.setRoutineCheck(r.id,'2026-11-30','2026-12-06',true,{reportMutation:true})).changed);
ok('Marcar novamente o ciclo já concluído não grava nem anuncia.',log.slice(at).every(r=>['eq_v7_state','eq_head','eq_read'].includes(r.name))&&painted.length===1);
await a.store.setRoutineCheck(r.id,'2026-11-30','2026-12-06',false);
ok('Desfazer envia o mesmo tipo de gesto e respeita o recibo sem crédito.',log.at(-1).name==='eq_v7_commit'&&!snapshot.routineChecks.length);
paint=true;losses=2;
const retry={kind:'goal',id:'meta',rowRev:goal.rev,value:3},next={id:'meta',current:3};
await assert.rejects(a.store.saveItem(next,goal.rev,retry),e=>e.code==='network');
const lostId=log.at(-1).args.operation_id;
assert.equal(painted.length,1);
goal=await a.store.saveItem(next,goal.rev,retry);
ok('Retomar após duas respostas perdidas recupera o resultado original, sem outra gravação e sem dupla pincelada.',
  goal.current===3&&painted.length===2&&log.filter(r=>r.args.operation_id===lostId).length===3&&log.at(-1).name==='eq_head');
const backupBefore=await a.store.load();paint=false;
await a.store.importData(fixture,backupBefore);
ok('Restauração usa operação idempotente exclusiva sem comandos de contribuição.',log.at(-1).name==='eq_v7_restore'&&
  !Object.hasOwn(log.at(-1).args,'commands')&&painted.length===2);
await assert.rejects(a.store.importData(fixture,before),e=>e.code==='conflict');
const legacyTask=snapshot.items.find(i=>i.type==='task');
const another=snapshot.items.find(i=>i.id!==legacyTask.id);
delete another.pinned;delete legacyTask.date;delete snapshot.boards[0].description;
await a.store.load();
const changed=!legacyTask.done;
await a.store.saveItem({id:legacyTask.id,done:changed},legacyTask.rev,{kind:'task',id:legacyTask.id,rowRev:legacyTask.rev,value:changed});
ok('Uma alteração isolada mantém a representação recebida dos campos opcionais legados, inclusive em registros vizinhos.',
  !Object.hasOwn(snapshot.items.find(i=>i.id===another.id),'pinned')&&!Object.hasOwn(snapshot.items.find(i=>i.id===legacyTask.id),'date')&&!Object.hasOwn(snapshot.boards[0],'description'));
const current=snapshot.items.find(i=>i.id===legacyTask.id);
wrongOutput=true;
await assert.rejects(a.store.saveItem({id:current.id,done:!current.done},current.rev,
  {kind:'task',id:current.id,rowRev:current.rev,value:!current.done}),e=>e.code==='network');
ok('Recibo com ID divergente não confirma nem anuncia a alteração.',painted.length===2);
wrongOutput=false;await a.store.load();
user='outra-conta';
await assert.rejects(a.store.load(),e=>e.code==='expired');
ok('Após troca de identidade a instância deixa de acessar a conta anterior.',denied.at(-1)==='expired');
const count=log.length;
const mismatch=editor();
await assert.rejects(mismatch.store.load(),e=>e.code==='expired');
ok('A montagem da conta A com sessão B recusa antes de consultar ou criar caderno.',log.length===count&&denied.at(-1)==='expired');
// Relógio manual e eventos do IndexedDB controlados: nenhum sono ou dado real.
// Usa a API pública do store. A guarda da fixture serializa a posse até a promessa terminar.
{
  const source=fs.readFileSync(path.join(root,'web/escolhas-hoje.js'),'utf8')
    .replace(/^import .*?;$/m,'').replace(/^export /gm,'');
  const owner='00000000-0000-4000-8000-00000000000a',other=owner.replace(/a$/,'b');
  const day='2026-12-18',tomorrow='2026-12-19',tick=()=>new Promise(r=>setImmediate(r));
  const rowsByOwner=new Map(),timers=new Set(),win=new EventTarget();
  let epoch='primeira',who=owner,tail=Promise.resolve(),opened,signals=0;
  win.addEventListener('eq-escolhas-hoje-mudaram',()=>signals++);
  function bindSelectionSession(id){
    const generation=epoch;
    return {epoch:generation,run:work=>{
      const next=tail.then(()=>{assert.equal(who,id);assert.equal(epoch,generation);return work()});
      tail=next.catch(()=>{});return next;
    }};
  }
  const db={close(){},transaction(name,mode){
    assert.equal(name,'contas');assert.equal(mode,'readwrite');
    const get={},pending=[],effects=[],tx={get,effects,abortCalls:0,
      abort(){this.abortCalls++;if(this.abortThrows)throw Error('abort indisponível');},
      read(){get.onsuccess({target:{result:rowsByOwner.get(tx.id)}});},
      end(){for(const apply of pending.splice(0))apply();tx.oncomplete();},
      objectStore(){return {get(id){tx.id=id;return get;},
        put(row){effects.push('put');pending.push(()=>rowsByOwner.set(row.owner,row));},
        delete(id){effects.push('delete');pending.push(()=>rowsByOwner.delete(id));},
        index(){return {openKeyCursor(){effects.push('poda');return {}}};}
      };}
    };
    opened(tx);return tx;
  }};
  const api=vm.runInNewContext(source+'\n({createTodayStore,clearTodayChoices})',{
    crypto:webcrypto,TextEncoder,bindSelectionSession,window:win,document:new EventTarget(),Event,
    indexedDB:{open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}},
    IDBKeyRange:{upperBound:()=>null},
    setTimeout(fn,ms){assert.equal(ms,2500);timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn)
  });
  const store=api.createTodayStore({owner});
  async function begin(work){
    const ready=new Promise(r=>{opened=r});const status={state:'pendente'};
    work().then(v=>Object.assign(status,{state:'valor',value:v}),e=>Object.assign(status,{state:'erro',code:e.code}));
    const tx=await ready;return {tx,status};
  }
  function deadline(){assert.equal(timers.size,1);const [fn]=timers;timers.delete(fn);fn();}
  async function normal(work,expectedEffects,expected){
    const {tx,status}=await begin(work);tx.read();assert.deepEqual(tx.effects,expectedEffects);
    tx.end();await tick();assert.equal(tx.abortCalls,0);assert.deepEqual(Array.from(status.value),expected);
  }
  await normal(()=>store.read(day),['put','poda'],[]);
  await normal(()=>store.set(day,'tarefa',true),['put'],['tarefa']);
  await normal(()=>store.read(day),[],['tarefa']);
  ok('Escolhas: primeiro dia, escolha confirmada e leitura normal preservam o valor sem novo efeito.',signals===1);
  const notified=await begin(()=>store.read(day));
  notified.tx.abort=()=>{notified.tx.abortCalls++;queueMicrotask(()=>notified.tx.onabort());};
  deadline();await tick();
  assert.deepEqual(notified.status,{state:'erro',code:'selection_unavailable'});
  ok('Prazo com abort notificado também devolve indisponibilidade e não emite efeitos.',notified.tx.abortCalls===1&&!notified.tx.effects.length);
  const beforeRow=rowsByOwner.get(owner);
  const late=await begin(()=>store.read(tomorrow));deadline();await tick();
  assert.deepEqual(late.status,{state:'erro',code:'selection_unavailable'});
  assert.equal(late.tx.abortCalls,1);
  // Inverter a ordem dos terminais e inclusive entregar success depois deles não pode projetar ou podar.
  const replay=()=>{late.tx.onabort();late.tx.oncomplete();late.tx.get.onerror?.({target:late.tx.get});late.tx.read();};
  replay();await tick();
  assert.deepEqual(late.tx.effects,[]);assert.equal(rowsByOwner.get(owner),beforeRow);
  ok('Consulta passiva na virada: prazo sem terminal devolve somente indisponibilidade; eventos tardios não podam nem notificam.',signals===1);
  await normal(()=>store.read(tomorrow),['put','poda'],[]);
  const old=await begin(()=>store.read(day));old.tx.read();old.tx.onabort();await tick();
  assert.deepEqual(old.status,{state:'erro',code:'selection_expired'});
  const bStore=api.createTodayStore({owner:other});who=other;
  await normal(()=>bStore.set(tomorrow,'so-b',true),['put','poda'],['so-b']);
  epoch='segunda';who=owner;const newStore=api.createTodayStore({owner});
  await normal(()=>newStore.set(tomorrow,'nova-sessao',true),['put','poda'],['nova-sessao']);
  const signalsBefore=signals;replay();await tick();
  await normal(()=>newStore.read(tomorrow),[],['nova-sessao']);
  assert.deepEqual(Array.from(rowsByOwner.get(other).ids),['so-b']);
  ok('Entrega tardia não substitui dia, conta ou geração de sessão posteriores.',signals===signalsBefore);
  for(const how of ['ler-após-get','ler-após-put','escolher','retirar','limpar-logout','abort-lança','get-falhou','leitura-encerrada']){
    const openStore=api.createTodayStore({owner});
    const work=()=>how==='limpar-logout'?api.clearTodayChoices(owner,epoch):
      how==='escolher'||how==='retirar'?openStore.set(tomorrow,'so-b',how==='escolher'):
      openStore.read(how==='ler-após-put'?'2026-12-20':tomorrow);
    const {tx,status}=await begin(work);
    if(how.startsWith('ler-após-'))tx.read();
    if(how==='ler-após-put')assert.deepEqual(tx.effects,['put','poda']);
    if(how==='get-falhou')tx.get.onerror?.({target:tx.get});
    if(how==='leitura-encerrada')openStore.close();
    tx.abortThrows=how==='abort-lança';deadline();await tick();
    assert.equal(status.state,'pendente',how);assert.equal(tx.abortCalls,1,how);
    // O pedido de abortar não é o desfecho: um complete real ainda vence se abort lançou.
    if(how==='abort-lança'){tx.read();tx.end();await tick();assert.deepEqual(Array.from(status.value),['nova-sessao']);}
    else {tx.onabort();await tick();assert.equal(status.code,'selection_unavailable',how);}
    openStore.close();
  }
  store.close();bStore.close();newStore.close();
  ok('GET iniciado/erro, escrita possível, escolher/retirar, limpeza de logout, leitura encerrada e abort que lança aguardam evento terminal.',timers.size===0);
}
const report={resultado:'passou',verificacoes:passed,node:process.version,editor_sha256:createHash('sha256').update(code).digest('hex'),
  bridge_sha256:createHash('sha256').update(bridge).digest('hex'),limite:'Transporte local controlado com falhas de resposta. A autoridade de crédito é testada separadamente no SQL e no navegador.'};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
