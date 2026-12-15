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
const report={resultado:'passou',verificacoes:passed,node:process.version,editor_sha256:createHash('sha256').update(code).digest('hex'),
  bridge_sha256:createHash('sha256').update(bridge).digest('hex'),limite:'Transporte local controlado com falhas de resposta. A autoridade de crédito é testada separadamente no SQL e no navegador.'};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');
