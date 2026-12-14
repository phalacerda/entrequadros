'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function cases({admin,gateway,uidA,uidB,files,version,step,signed,scalar,dbc,migrate,catalog,connect}){
  const A=(action,args)=>signed(gateway,uidA,action,args);
  const B=(action,args)=>signed(gateway,uidB,action,args);
  const state=()=>A('eq_v7_state',{});
  const id=()=>crypto.randomUUID();
  const dump=()=>A('eq_v7_export',{});
  const getBook=()=>A('eq_read',{});
  const stamp=async iso=>{
    assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(iso));
    await admin.query("create or replace function eq_private.v7_now() returns timestamptz language sql volatile set search_path='' as $$ select timestamptz '"+iso+"' $$");
  };
  const slim=await A('eq_v7_state',{index:true});
  const expectedFields=(value,fields)=>assert.deepEqual(Object.keys(value).sort(),fields.split(' ').sort());
  expectedFields(slim,'version snapshot');
  expectedFields(slim.snapshot,'boards items routines routineChecks');
  for(const b of slim.snapshot.boards) expectedFields(b,'id name');
  for(const i of slim.snapshot.items){
    assert.ok(['task','goal'].includes(i.type));
    expectedFields(i,i.type==='task'?'id boardId type title done date subtasks':'id boardId type title current target');
    for(const s of i.subtasks||[]) expectedFields(s,'id title done');
  }
  for(const r of slim.snapshot.routines){
    expectedFields(r,'id boardId title frequency createdDay changes');
    for(const c of r.changes)expectedFields(c,'day state');
  }
  for(const c of slim.snapshot.routineChecks)expectedFields(c,'routineId cycle');
  for(const n of files[1].items.filter(i=>i.type==='note')){
    for (const value of [n.id,n.title,n.body]) assert.ok(!JSON.stringify(slim).includes(value));
  }
  assert.deepEqual(await B('eq_v7_state',{index:true}),{version:0,snapshot:null});
  step('Índice de planejamento v7 omite IDs, títulos e corpos de notas e limita campos em todos os níveis antes do transporte.');
  const init={operation_id:id(),expected_art_version:0,kind:'start',title:'Janela sintética de revisão',palette:'musgo'};
  assert.deepEqual((await state()).paintings,[]);
  await stamp('2026-12-07T02:59:59Z');
  const art=await A('eq_v7_art',init);
  assert.deepEqual(await A('eq_v7_art',init),art);
  assert.equal((await state()).paintings[0].points,0);
  assert.equal((await state()).today,'2026-12-06');
  assert.equal((await B('eq_v7_state',{})).paintings.length,0);
  const none=(await state()).events;assert.deepEqual(none,[]);
  step('Primeiro acesso com caderno prévio, nomeação idempotente e dia civil de São Paulo.');
  const base=structuredClone(files[0]);
  const restore=()=>({operation_id:id(),expected_version:version,new_snapshot:structuredClone(base)});
  const restored=await A('eq_v7_restore',restore());
  assert.deepEqual(restored.credited,[]);assert.equal(restored.version,++version);
  assert.deepEqual((await getBook()).snapshot,base);
  // O mesmo commit tipado contém três mudanças válidas. Enviar identificadores em ordem inversa.
  const next=structuredClone(base),task=next.items.find(i=>i.type==='task'),goal=next.items.find(i=>i.type==='goal');
  task.done=true;task.rev++;goal.current++;goal.rev++;
  next.routineChecks.push({id:id(),routineId:next.routines[0].id,cycle:'2026-11-30',day:'2026-12-06',rev:1});
  const commands=[{kind:'goal',id:goal.id},{kind:'routine',id:next.routines[0].id,cycle:'2026-11-30'},{kind:'task',id:task.id}];
  const unrelated=structuredClone(next);
  unrelated.items.find(i=>i.type==='note').title+=' · edição paralela';
  const beforeWork=await state();
  await assert.rejects(A('eq_v7_commit',{operation_id:id(),expected_version:version,new_snapshot:unrelated,commands}),e=>e.code==='22023');
  assert.equal((await getBook()).version,version);
  assert.deepEqual((await getBook()).snapshot,base);
  assert.deepEqual(await state(),beforeWork);
  step('Uma proposta com edição não relacionada falha após entrar na operação. Versão, caderno e arte permanecem idênticos.');
  const op={operation_id:id(),expected_version:version,new_snapshot:next,commands};
  const receipt=await A('eq_v7_commit',op);assert.equal(receipt.version,++version);
  assert.deepEqual(receipt.credited.map(e=>e.kind),['task','routine']);
  assert.deepEqual((await getBook()).snapshot,next);
  const beforeRetry=await dump();const latest=await state();
  assert.equal(latest.today_count,2);assert.equal(latest.paintings[0].points,2);
  assert.deepEqual(await A('eq_v7_commit',op),receipt);
  assert.deepEqual(await dump(),beforeRetry);
  await assert.rejects(A('eq_v7_commit',{...op,operation_id:id()}),e=>e.code==='40001');
  assert.deepEqual(await dump(),beforeRetry);
  step('Commit conserva os três avanços, credita tarefa e rotina, repete o mesmo recibo e recusa o CAS antigo.');
  // Cópias de pintura têm recibos, máximos e fontes, mas não carregam textos privados do caderno.
  const serialized=JSON.stringify(beforeRetry.payload);
  for(const row of [...base.items,...base.routines])assert.ok(!serialized.includes(row.title));
  for(const note of base.items.filter(i=>i.type==='note'))assert.ok(!serialized.includes(note.body));
  assert.equal(beforeRetry.payload.owner,uidA);assert.match(beforeRetry.signature,/^[a-f0-9]{64}$/);
  const importOf=(backup,expected_art_version)=>({operation_id:id(),expected_art_version,backup});
  const snapBefore=await getBook();
  const identical=await A('eq_v7_import',importOf(beforeRetry,latest.art_version));
  assert.equal(identical.art_version,latest.art_version);
  assert.deepEqual(await getBook(),snapBefore);
  assert.deepEqual(await dump(),beforeRetry);
  await assert.rejects(B('eq_v7_import',importOf(beforeRetry,0)),e=>e.code==='22023'||e.code==='42501');
  assert.equal((await B('eq_v7_state',{})).paintings.length,0);
  step('A exportação omite títulos/textos do caderno, a cópia idêntica é neutra e o arquivo pertence à conta A.');
  await stamp('2026-12-07T03:00:00Z');
  assert.equal((await state()).today,'2026-12-07');assert.equal((await state()).today_count,0);
  // Restaurar a cópia v4 anterior, retomar a tarefa e recuperar o máximo da meta no novo dia.
  const restore2=await A('eq_v7_restore',restore());assert.equal(restore2.version,++version);
  assert.deepEqual(restore2.credited,[]);
  const again=structuredClone(base),t=again.items.find(i=>i.id===task.id),g=again.items.find(i=>i.id===goal.id);
  t.done=true;t.rev++;g.current=goal.current;g.rev++;
  const resumed=await A('eq_v7_commit',{operation_id:id(),expected_version:version,new_snapshot:again,
    commands:[{kind:'task',id:t.id},{kind:'goal',id:g.id}]});
  assert.equal(resumed.version,++version);assert.deepEqual(resumed.credited,[]);
  const st=await state();assert.equal(st.paintings[0].points,2);assert.equal(st.today_count,0);
  step('Virada 02:59:59Z/03:00:00Z mantém diário e restauração v4 não reabre o crédito antigo de tarefa ou meta.');
  // Restauração em espaço de arte vazio após perda simulada apenas neste cluster efêmero.
  const backup=await dump();const currentBook=await getBook();
  await admin.query('begin');
  for(const table of ['v7_receipts','v7_marks','v7_ledger','v7_accounts']) {
    await admin.query('delete from eq_private.'+table+' where owner=$1',[uidA]);
  }
  await admin.query('commit');
  assert.equal((await state()).art_version,0);
  const recovered=await A('eq_v7_import',importOf(backup,0));
  assert.deepEqual((await state()).paintings,st.paintings);
  assert.deepEqual((await state()).events,st.events);assert.deepEqual(await getBook(),currentBook);
  const recoveredAgain=await A('eq_v7_import',importOf(backup,recovered.art_version));
  assert.equal(recoveredAgain.art_version,recovered.art_version);
  step('A cópia de pinturas reconstitui diário e obra no espaço vazio do mesmo dono; nova importação idêntica é neutra.');
  const previous=await dump();
  const beforeRollback=await getBook();
  await migrate(admin,'db/003_down.sql');
  await assert.rejects(A('eq_v7_state',{}),e=>e.code==='42501');
  assert.deepEqual(await getBook(),beforeRollback);
  const legacy=structuredClone(beforeRollback.snapshot),lg=legacy.items.find(i=>i.type==='goal');
  lg.current++;lg.rev++;
  assert.equal((await A('eq_write',{expected_version:version,new_snapshot:legacy})).version,++version);
  await migrate(admin,'db/003_up.sql');await catalog(admin);
  assert.deepEqual((await state()).paintings,st.paintings);
  assert.deepEqual((await state()).events,st.events);
  const after=await dump();
  assert.equal(after.payload.marks.find(m=>m.kind==='goal'&&m.src===lg.id).high,lg.current);
  assert.deepEqual((await getBook()).snapshot,legacy);
  await assert.rejects(A('eq_v7_import',importOf(previous,after.payload.art_version)),e=>e.code==='40001');
  assert.deepEqual(await dump(),after);

  const second=await connect('gateway'),same={operation_id:id(),expected_art_version:0,kind:'start',title:'Obra da conta B',palette:'ardosia'};
  const pair=await Promise.all([B('eq_v7_art',same),signed(second,uidB,'eq_v7_art',same)]);
  assert.deepEqual(pair[0],pair[1]);
  assert.equal((await B('eq_v7_state',{})).paintings.length,1);
  await admin.query('insert into eq_private.gate_denied(user_id) values($1)',[uidB]);
  for(const args of [{},{clock:true},{index:true}])await assert.rejects(B('eq_v7_state',args),e=>e.code==='42501');
  assert.deepEqual((await state()).paintings,st.paintings);
  step('Um comando simultâneo em duas conexões gera uma obra e um recibo. Revogar B interrompe o resumo e o relógio privados somente em B.');
  step('DOWN fecha as vias v7; escrita legada preserva conteúdo e máximo, UP reabre com diário intacto. Cópia divergente é recusada.');
};
