'use strict';
// node v7/tests/review/banco.cjs --primeiro-acesso
const assert=require('node:assert/strict');
const {randomUUID:id}=require('node:crypto');
module.exports=async function({admin,gateway,uidA,uidB,step,signed,dbc,migrate,catalog}){
  const call=(action,args)=>signed(gateway,uidB,action,args);
  const readA=()=>signed(gateway,uidA,'eq_read');
  const original=await readA();
  const definitions=()=>dbc(admin,`select oid,case when proname<>'v7_payload' then prosrc end as body,proowner,proacl from pg_proc
    where proname in ('eq_pilot_request','v7_payload','v7_dispatch') order by oid`);
  for(const name of ['004','005','006'])await migrate(admin,'db/'+name+'_up.sql');
  const before=await definitions();
  for(let n=0;n<2;n++)await migrate(admin,'db/007_up.sql');
  await catalog(admin);
  step('007 reaplicável com catálogo privado e RLS.');
  const initial={format:'entrequadros',version:4,boards:[{id:'casa',name:'Casa',order:1}],items:[
    {type:'task',boardId:'casa',id:'t',title:'Listar livros',done:false,subtasks:[]},
    {type:'goal',boardId:'casa',id:'g',title:'Ler',current:0,target:5,unit:'livros'}
  ],routines:[],routineChecks:[]};
  const args={operation_id:id(),new_snapshot:initial,painting:{title:' Jardim ',palette:'musgo'}};
  const start=x=>call('eq_v7_onboard',{...args,...x});
  const reset=x=>call('eq_v7_reset',x);
  for(const bad of [{painting:{...args.painting,extra:1}},{painting:{...args.painting,title:' '}},
    {new_snapshot:{...initial,boards:[],items:[]}},{new_snapshot:{...initial,items:[{...initial.items[1],target:0}]}}])
    await assert.rejects(start(bad),{code:'22023'});
  assert.equal((await call('eq_head')).version,0);
  const first=await start();
  assert.equal(first.version,1);
  assert.equal(first.art_version,1);
  assert.deepEqual(await start(),first);
  await assert.rejects(start({operation_id:id()}),{code:'40001'});
  await assert.rejects(start({painting:{...args.painting,title:'Outra'}}),{code:'40001'});
  const pic=(await call('eq_v7_state')).paintings[0];
  assert.equal(pic.id,first.painting_id);assert.equal(pic.points,0);assert.equal(pic.title,'Jardim');
  step('Criação atômica, validação, repetição e colisões de operação.');
  const advanced=structuredClone(initial);
  advanced.items[0].done=true;advanced.items[1].current=1;
  const commit=await call('eq_v7_commit',{operation_id:id(),expected_version:1,new_snapshot:advanced,
    commands:[{kind:'task',id:'t'},{kind:'goal',id:'g'}]});
  assert.deepEqual(commit.credited.map(e=>e.kind),['task','goal']);
  const backup=await call('eq_v7_export');
  assert.deepEqual(backup.payload.receipts.map(r=>r.action),['eq_v7_commit']);
  assert.equal(backup.payload.paintings[0].points,2);
  step('Primeira tarefa e primeiro avanço de meta dão duas pinceladas. Exportação exclui a jornada.');
  await admin.query('update eq_private.v7_paint_settings set generation_enabled=true,account_day=2');
  const reserve=request_id=>call('eq_v7_paint_reserve',{request_id,target_kind:'board',target_id:'casa',
    choice:{palette:'musgo',intensity:'suave'},prompt_version:'eq-pintura-v2'});
  const r=id(),pending=id();
  assert.equal((await reserve(r)).fresh,true);
  const image={mime:'image/png',width:1024,height:576,data:Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),Buffer.alloc(4000)]).toString('base64')};
  const finish=request_id=>call('eq_v7_paint_finish',{request_id,outcome:'ready',error_code:null,image});
  assert.equal((await finish(r)).stored,true);
  await call('eq_v7_paint_apply',{operation_id:id(),expected_paint_version:0,request_id:r});
  assert.equal((await reserve(pending)).fresh,true);
  const usage=()=>dbc(admin,'select * from eq_private.v7_paint_usage order by day');
  const requests=()=>dbc(admin,'select id,day from eq_private.v7_paint_requests order by id');
  const daily=await usage(),history=await requests();
  const clear={operation_id:id(),expected_version:2,expected_art_version:2};
  await assert.rejects(reset({...clear,expected_version:1}),{code:'40001'});
  await assert.rejects(reset({...clear,expected_art_version:1}),{code:'40001'});
  assert.deepEqual((await call('eq_read')).snapshot,advanced);
  const result=await reset(clear);
  assert.deepEqual(result,{operation_id:clear.operation_id,version:0,art_version:3});
  assert.deepEqual(await reset(clear),result);
  assert.deepEqual(await call('eq_read'),{version:0,snapshot:null});
  const blank=(await call('eq_v7_export')).payload;
  for(const k of ['marks','events','paintings','receipts'])assert.deepEqual(blank[k],[]);
  for(const k of ['applied','receipts'])assert.deepEqual(await dbc(admin,'select owner from eq_private.v7_paint_'+k),[]);
  assert.deepEqual(await readA(),original);
  step('Reinício confere ambas as versões, isola contas, limpa diário, marcas, obras, capas e recibos.');
  assert.equal((await finish(pending)).stored,false);
  assert.deepEqual(await requests(),history);assert.deepEqual(await usage(),daily);
  assert.deepEqual(await dbc(admin,'select status,image from eq_private.v7_paint_requests order by status'),
    [{status:'abandoned',image:null},{status:'discarded',image:null}]);
  const state=await call('eq_v7_paint_state');
  assert.equal(state.limits.used_today,2);assert.equal(state.paint_version,2);
  await assert.rejects(call('eq_write',{expected_version:0,new_snapshot:initial}),{code:'40001'});
  const again=await start({operation_id:id()});
  assert.equal(again.version,3);assert.equal(again.art_version,4);
  assert.equal((await reserve(id())).refused,'limit');
  await assert.rejects(call('eq_write',{expected_version:1,new_snapshot:initial}),{code:'40001'});
  assert.deepEqual(await reset(clear),result);
  assert.equal((await call('eq_head')).version,3);
  step('Resposta atrasada descartada, cotas preservadas, versão crescente e sem reuso por aba antiga.');
  await reset({operation_id:id(),expected_version:3,expected_art_version:4});
  await call('eq_v7_import',{operation_id:id(),expected_art_version:5,backup});
  assert.deepEqual((await call('eq_v7_export')).payload.paintings,backup.payload.paintings);
  step('Cópia assinada segue importável em coleção vazia.');
  for(let n=0;n<2;n++)await migrate(admin,'db/007_down.sql');
  await catalog(admin);assert.deepEqual(await definitions(),before);
  assert.deepEqual(await readA(),original);assert.deepEqual(await requests(),history);
  assert.deepEqual((await call('eq_v7_export')).payload.receipts,backup.payload.receipts);
  assert.deepEqual(await dbc(admin,`select 1 where has_column_privilege('eq_pilot_rpc','eq_private.v7_accounts','snapshot_floor','UPDATE')
    or has_table_privilege('eq_pilot_rpc','eq_private.snapshots','DELETE')`),[]);
  step('007 DOWN restaura portão e despacho da 006, preservando registros e exportação compatível.');
  await migrate(admin,'db/007_up.sql');
  await catalog(admin);
  assert.equal((await reset({operation_id:id(),expected_version:0,expected_art_version:6})).art_version,7);
  assert.equal((await start({operation_id:id()})).version,4);
  step('007 DOWN/UP conserva o piso de versões mesmo sem caderno salvo.');
};
