'use strict';
// Suíte das migrações 005 e 006 (pinturas por IA) em cluster PostgreSQL descartável.
// Rode: node v7/tests/review/banco.cjs --pinturas  (como usuário sem privilégios; veja docs/pinturas-ia/TESTES.md)
const assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function cases({admin,gateway,uidA,uidB,files,version,step,signed,migrate,catalog,connect}){
  const A=(action,args={})=>signed(gateway,uidA,action,args);
  const B=(action,args={})=>signed(gateway,uidB,action,args);
  const id=()=>crypto.randomUUID();
  const code=c=>e=>e.code===c;
  const boardA=files[1].boards[0].id, boardA2=files[1].boards[1].id;
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),crypto.randomBytes(4000)]);
  const image={mime:'image/png',width:1024,height:576,data:png.toString('base64')};
  const choice={motif:'botanico',palette:'musgo',intensity:'equilibrada'};
  const reserve=(who,request_id,target_kind,target_id,c=choice)=>who('eq_v7_paint_reserve',{request_id,target_kind,target_id,choice:c,prompt_version:'eq-pintura-v1'});
  const finish=(who,request_id,outcome='ready',error_code=null,img=image)=>who('eq_v7_paint_finish',{request_id,outcome,error_code,image:outcome==='ready'?img:null});
  const settings=sql=>admin.query('update eq_private.v7_paint_settings set '+sql+' where singleton');

  await migrate(admin,'db/004_up.sql');
  await migrate(admin,'db/005_up.sql');
  await migrate(admin,'db/005_up.sql');
  await catalog(admin);
  step('005 instala sobre 003/004, é reaplicável e mantém o catálogo privado (RLS forçada, sem EXECUTE no navegador).');

  const art0=await A('eq_v7_art',{operation_id:id(),expected_art_version:0,kind:'start',title:'Janela sintética',palette:'musgo'});
  const artBefore=await A('eq_v7_state',{});
  const bookBefore=await A('eq_read',{});
  const s0=await A('eq_v7_paint_state');
  assert.equal(s0.generation_enabled,false);assert.equal(s0.paint_version,0);assert.deepEqual(s0.requests,[]);
  assert.deepEqual(await reserve(A,id(),'board',boardA),{fresh:false,refused:'disabled'});
  step('Nasce desligada: estado legível, nenhuma reserva enquanto generation_enabled=false.');

  await settings('generation_enabled=true,account_day=3,global_day=4,stale_seconds=30');
  const r1=id();
  const first=await reserve(A,r1,'board',boardA);
  assert.equal(first.fresh,true);assert.equal(first.request.status,'generating');
  const again=await reserve(A,r1,'board',boardA);
  assert.equal(again.fresh,false);assert.equal(again.request.id,r1);
  await assert.rejects(reserve(A,r1,'board',boardA,{...choice,palette:'argila'}),code('40001'));
  assert.deepEqual(await reserve(A,id(),'board',boardA2),{fresh:false,refused:'busy'});
  step('Reserva atômica e idempotente: repetir o pedido não gera de novo; mudar o conteúdo é conflito; um pedido por vez.');

  assert.deepEqual(await reserve(B,id(),'board',boardA),{fresh:false,refused:'target'});
  assert.deepEqual(await reserve(B,id(),'quadrinho',art0.painting_id),{fresh:false,refused:'target'});
  await assert.rejects(finish(B,r1),code('22023'));
  await assert.rejects(B('eq_v7_paint_image',{request_id:r1}),code('22023'));
  await assert.rejects(B('eq_v7_paint_discard',{request_id:r1}),code('22023'));
  assert.deepEqual((await B('eq_v7_paint_state')).requests,[]);
  step('Conta B não reserva destino de A, não grava nem lê imagem de A e não vê pedidos de A.');

  for (const bad of [{...image,mime:'image/gif'},{...image,data:Buffer.from('GIF89a'+'x'.repeat(2000)).toString('base64')},
    {...image,width:100},{...image,data:Buffer.from('89504e470d0a1a0a','hex').toString('base64')}])
    await assert.rejects(finish(A,r1,'ready',null,bad),code('22023'));
  const done=await finish(A,r1);
  assert.equal(done.stored,true);assert.equal(done.request.status,'ready');
  assert.equal((await finish(A,r1,'failed','network')).stored,false);
  const img=await A('eq_v7_paint_image',{request_id:r1});
  assert.equal(Buffer.from(img.data,'base64').equals(png),true);assert.equal(img.mime,'image/png');
  const listed=(await A('eq_v7_paint_state')).requests[0];
  assert.ok(!('image' in listed) && !('args_hash' in listed) && !('owner' in listed));
  step('Resultado validado (tipo, assinatura de bytes, dimensões, tamanho) é gravado uma única vez; a listagem não carrega bytes.');

  await assert.rejects(A('eq_v7_paint_apply',{operation_id:id(),request_id:r1,expected_paint_version:7}),code('40001'));
  const op={operation_id:id(),request_id:r1,expected_paint_version:0};
  const applied=await A('eq_v7_paint_apply',op);
  assert.deepEqual(applied,{paint_version:1,target_kind:'board',target_id:boardA,request_id:r1});
  assert.deepEqual(await A('eq_v7_paint_apply',op),applied);
  await assert.rejects(A('eq_v7_paint_apply',{...op,expected_paint_version:1}),code('40001'));
  await assert.rejects(A('eq_v7_paint_discard',{request_id:r1}),code('22023'));
  assert.deepEqual((await A('eq_v7_paint_state')).applied,[{target_kind:'board',target_id:boardA,request_id:r1}]);
  step('Aplicar usa o destino gravado no pedido, compara a versão, repete o recibo e impede descartar a capa em uso.');

  const r2=id();
  assert.equal((await reserve(A,r2,'quadrinho',art0.painting_id,{motif:'paisagem',palette:'ardosia',intensity:'suave'})).fresh,true);
  await finish(A,r2,'ready',null,{...image,width:1344});
  await A('eq_v7_paint_apply',{operation_id:id(),request_id:r2,expected_paint_version:1});
  assert.deepEqual(await A('eq_v7_state',{}),artBefore);
  assert.deepEqual(await A('eq_read',{}),bookBefore);
  step('Aplicar a obra do Quadrinho não muda pontos, fase, Diário, trava diária, versão de arte nem o caderno.');

  const r3=id();
  assert.equal((await reserve(A,r3,'board',boardA2)).fresh,true);
  assert.deepEqual(await reserve(A,id(),'board',boardA2),{fresh:false,refused:'busy'});
  await admin.query("update eq_private.v7_paint_requests set created_at=created_at-interval '5 minutes' where id=$1",[r3]);
  assert.equal((await A('eq_v7_paint_state')).requests.find(r=>r.id===r3).status,'uncertain');
  assert.deepEqual(await reserve(A,id(),'board',boardA2),{fresh:false,refused:'uncertain'});
  const late=await finish(A,r3);
  assert.equal(late.stored,true);
  assert.equal((await A('eq_v7_paint_discard',{request_id:r3})).request.status,'discarded');
  step('Tentativa sem resposta vira incerta e bloqueia nova geração; uma resposta tardia ainda é guardada para "Conferir estado".');

  assert.deepEqual(await reserve(A,id(),'board',boardA2),{fresh:false,refused:'limit'});
  await settings('account_day=10');
  const r4=id();
  assert.equal((await reserve(A,r4,'board',boardA2)).fresh,true);
  await admin.query("update eq_private.v7_paint_requests set created_at=created_at-interval '5 minutes' where id=$1",[r4]);
  assert.equal((await A('eq_v7_paint_discard',{request_id:r4})).request.status,'abandoned');
  assert.equal((await finish(A,r4)).stored,false);
  assert.deepEqual(await reserve(A,id(),'board',boardA2),{fresh:false,refused:'limit'});
  step('Limites por conta e global contam toda reserva; tentativa abandonada não aceita resultado tardio.');

  await settings('global_day=20');
  const second=await connect('gateway');
  const ids=[id(),id()];
  const pair=await Promise.all([reserve(A,ids[0],'board',boardA2),signed(second,uidA,'eq_v7_paint_reserve',
    {request_id:ids[1],target_kind:'board',target_id:boardA2,choice,prompt_version:'eq-pintura-v1'})]);
  assert.equal(pair.filter(r=>r.fresh).length,1);assert.equal(pair.filter(r=>r.refused==='busy').length,1);
  const fresh=ids[pair.findIndex(r=>r.fresh)];
  await assert.rejects(A('eq_v7_paint_discard',{request_id:fresh}),code('40001'));
  await finish(A,fresh,'refused','refused');
  assert.equal((await A('eq_v7_paint_state')).requests.find(r=>r.id===fresh).error_code,'refused');
  step('Duas abas ao mesmo tempo: exatamente uma reserva nasce; recusa do provedor fica registrada sem imagem.');

  await settings('generation_enabled=false');
  assert.deepEqual(await reserve(A,id(),'board',boardA2),{fresh:false,refused:'disabled'});
  const v=(await A('eq_v7_paint_state')).paint_version;
  const restored=await A('eq_v7_paint_restore',{operation_id:id(),target_kind:'board',target_id:boardA,expected_paint_version:v});
  assert.deepEqual(restored,{paint_version:v+1,target_kind:'board',target_id:boardA,request_id:null});
  assert.deepEqual((await A('eq_v7_paint_state')).applied.map(a=>a.target_kind),['quadrinho']);
  await assert.rejects(A('eq_v7_paint_image',{request_id:r1}),code('22023'));
  step('Com a geração desligada, restaurar continua: a capa volta à original e a imagem sem uso é apagada.');

  const dispatch=async()=> (await admin.query("select pg_get_functiondef(oid) as def,proowner,proacl from pg_proc where oid='eq_private.v7_paint_dispatch(text,jsonb)'::regprocedure")).rows[0];
  const original=await dispatch();
  await migrate(admin,'db/006_up.sql');
  await migrate(admin,'db/006_up.sql');
  await catalog(admin);
  const updated=await dispatch();
  assert.deepEqual(updated.proacl,original.proacl);
  assert.equal(updated.proowner,original.proowner);
  const options={palette:choice.palette,intensity:choice.intensity};
  const v2=(request_id,subject,target_kind='board',target_id=boardA,who=A,opts=options)=>who('eq_v7_paint_reserve',
    {request_id,target_kind,target_id,choice:{...opts,subject},prompt_version:'eq-pintura-v2'});
  assert.deepEqual(await v2(id(),'folhas'),{fresh:false,refused:'disabled'});
  await settings('generation_enabled=true');
  assert.equal((await v2(r1,undefined)).fresh,false,'pedido v1 repetido pelo Worker v2');
  assert.equal((await reserve(A,r1,'board',boardA)).fresh,false);
  assert.deepEqual((await v2(r1,undefined,'board',boardA,A,choice)).request.choice,choice);
  await assert.rejects(v2(id(),undefined,'board',boardA,A,choice),code('22023'));
  await assert.rejects(v2(id(),'folhas','quadrinho',art0.painting_id,A,choice),code('22023'));
  await assert.rejects(v2(r1,'folhas'),code('40001'));
  for(const bad of [null,4,{},'...','🌿','²','½','a'.repeat(81),'a\tb','a\nb','a\u0085b','a\u2028b','a\u2029b']) {
    await assert.rejects(v2(id(),bad),code('22023'));
    await assert.rejects(v2(id(),bad,'quadrinho',art0.painting_id),code('22023'));
  }
  for(const bad of [undefined,'','   '])
    await assert.rejects(v2(id(),bad,'quadrinho',art0.painting_id),code('22023'));
  const cover=id(),subject='á'.repeat(80);
  const reserved=await v2(cover," "+subject+" ");
  assert.deepEqual(Object.keys(reserved).sort(),['fresh','request']);
  assert.deepEqual(reserved.request.choice,{...options,subject});
  assert.deepEqual(await v2(cover,subject),{fresh:false,request:reserved.request});
  assert.deepEqual(await v2(id(),undefined,'board',boardA,B),{fresh:false,refused:'target'});
  await finish(A,cover);
  await A('eq_v7_paint_apply',{operation_id:id(),request_id:cover,expected_paint_version:v+1});
  const qid=id(),q=await v2(qid,'  árvores  ','quadrinho',art0.painting_id);
  assert.equal(q.fresh,true);assert.ok(!('board_name' in q));
  assert.equal(q.request.choice.subject,'árvores');
  await finish(A,qid,'refused','refused');
  const empty=id();
  const fallback=await v2(empty,'  ');
  assert.equal(fallback.board_name,files[1].boards[0].name);
  assert.deepEqual(fallback.request.choice,options);
  assert.ok(!('board_name' in await v2(empty,undefined)));
  assert.equal((await v2(empty,undefined)).fresh,false);
  await finish(A,empty,'refused','refused');
  step('006 reaplicável: ACL, isolamento, tema obrigatório na obra, repetição v1/v2 e nome só na capa sem tema.');
  const beforeDown=await A('eq_v7_paint_state');
  assert.ok(beforeDown.requests.some(r=>'motif' in r.choice));
  assert.ok(beforeDown.requests.some(r=>!('motif' in r.choice)));
  await migrate(admin,'db/006_down.sql');
  assert.deepEqual(await dispatch(),original);
  assert.deepEqual(await A('eq_v7_paint_state'),beforeDown);
  assert.deepEqual(await A('eq_v7_paint_image',{request_id:cover}),{request_id:cover,...image});
  await assert.rejects(v2(id(),'folhas'),code('22023'));
  await catalog(admin);
  step('006 DOWN restaura a definição e ACL da 005, preserva estado, aplicações e bytes.');
  await A('eq_v7_paint_restore',{operation_id:id(),target_kind:'board',target_id:boardA,expected_paint_version:beforeDown.paint_version});
  await migrate(admin,'db/005_down.sql');
  await assert.rejects(A('eq_v7_paint_state'),code('42501'));
  assert.deepEqual(await A('eq_v7_state',{}),artBefore);
  await migrate(admin,'db/005_up.sql');
  assert.deepEqual((await A('eq_v7_paint_state')).applied.map(a=>a.target_kind),['quadrinho']);
  await catalog(admin);
  step('DOWN fecha as ações sem apagar dados nem afetar o Quadrinho; UP reabre com a obra aplicada preservada.');
};
