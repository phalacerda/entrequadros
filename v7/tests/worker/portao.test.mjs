import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCipheriv, createHmac, createHash, hkdfSync, randomBytes} from 'node:crypto';

const template = await readFile(new URL('../../worker.mjs', import.meta.url), 'utf8');
const historicalAssetCodeSha256 = 'ae312282f27f2a46627b6687913b9cc8239993d5d1496a51a60912b2f2f468e7'; // Worker 03 aprovado
const host = 'entrequadros-fixture.example.invalid';
const origin = 'https://' + host;
const project = 'entreqfixture00000000';
const upstream = 'https://' + project + '.supabase.co';
const uid = '20cb2645-909b-41ea-bd31-4950a42757b4';
const sid = '40cb2645-909b-41ea-bd31-4950a42757b4';
const env = {PILOT_HOST:host, PILOT_SECRET:randomBytes(32).toString('base64url'),
  EQ_ADMISSION_KEY:randomBytes(32).toString('base64url'), SUPABASE_PUBLISHABLE_KEY:'sb_publishable_somente_fixture_local'};
const basic = 'Basic ' + Buffer.from('piloto:'+env.PILOT_SECRET).toString('base64');
const compact = v => Buffer.from(JSON.stringify(v)).toString('base64url');
function session(claims={}) {
  const value = {sub:uid, session_id:sid, exp:Math.floor(Date.now()/1000)+300,
    iss:upstream+'/auth/v1', aud:'authenticated', role:'authenticated', is_anonymous:false, ...claims};
  return compact({alg:'HS256',typ:'JWT'})+'.'+compact(value)+'.c2ludGV0aWNh';
}
const jwt = session();
const snapshot = {format:'entrequadros',version:4,boards:[],items:[],routines:[],routineChecks:[]};
const json = (value, status=200) => Response.json(value,{status});
async function workerFor(bundle) {
  const source = template.replace('__EQ_BUNDLE__', () => JSON.stringify(bundle));
  return (await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
}
const pilot = await workerFor({kind:'pilot',assets:{}});
const canary = await workerFor({kind:'canary',assets:{'/index.html':{type:'text/plain',body:'canário local'}}});
function httpRequest({path='/api/caderno', base=origin, method='POST', headers={}, body, token=jwt}={}) {
  const h=new Headers({Authorization:basic,Origin:origin,'Content-Type':'application/json','X-EQ-Session':token});
  for (const [key,value] of Object.entries(headers)) {
    if (value === null) h.delete(key); else h.set(key,value);
  }
  return new Request(base+path,{method,headers:h,
    body:['GET','HEAD'].includes(method)?undefined:(body ?? JSON.stringify({action:'eq_head',args:{}}))});
}
function call(options={}, worker=pilot, bindings=env) { return worker.fetch(httpRequest(options),bindings); }
function mockUpstream(t, adapter) {
  const requests=[];
  t.mock.method(globalThis,'fetch',async (url,init) => {
    requests.push({url,init});
    return adapter?.(url,init,requests.length) ?? json({},503);
  });
  return requests;
}
async function checkPublic(response,status,body) {
  assert.equal(response.status,status);
  assert.match(response.headers.get('Content-Type'),/^application\/json/);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.equal(response.headers.has('WWW-Authenticate'),false);
  assert.deepEqual(await response.json(),body);
}
test('faltando qualquer binding, configuração compartilhada ou host divergente falham antes da leitura',async t=>{
  const calls=mockUpstream(t);
  for(const config of [...Object.keys(env).map(k=>({...env,[k]:undefined})),
    {...env,EQ_ADMISSION_KEY:env.PILOT_SECRET},{...env,PILOT_HOST:'outro.pages.dev'},
    {...env,EQ_ADMISSION_KEY:'curta'},{...env,SUPABASE_PUBLISHABLE_KEY:'sb_secret_fixture'}]){
    for(const path of ['/','/canario','/abcd','/api/caderno']){
      const res=await call({path,headers:{Authorization:null}},canary,config);
      assert.equal(res.status,503); assert.equal(res.headers.has('WWW-Authenticate'),false);
    }
  }
  assert.equal((await call({base:'https://outra.example'})).status,404);
  assert.equal((await call({base:'http://'+host})).status,403);
  assert.equal(calls.length,0);
});
test('Basic precede API, verificação de método, origem e canário',async t=>{
  const calls=mockUpstream(t);
  for(const [path,method] of [['/api/caderno','POST'],['/api/caderno','OPTIONS'],['/api/ignorado','HEAD'],['/quadro','GET']]){
    const res=await call({path,method,headers:{Authorization:null,Origin:'https://outra.example'}});
    assert.equal(res.status,401); assert.match(res.headers.get('WWW-Authenticate'),/^Basic /);
  }
  await checkPublic(await call({},canary),404,{code:'not_found'});
  for(const path of ['/api','/api/','/api/caderno/','/api/outra']){
    await checkPublic(await call({path}),404,{code:'not_found'});
  }
  assert.equal(calls.length,0);
});
test('somente POST same-origin, sem query, com JSON e sessão',async t=>{
  const calls=mockUpstream(t);
  for(const [opts,status,code] of [
    [{method:'GET'},405,'method'],[{method:'OPTIONS'},405,'method'],
    [{path:'/api/caderno?x=exemplo'},400,'invalid'],[{headers:{Origin:null}},403,'denied'],
    [{headers:{Origin:'http://'+host}},403,'denied'],[{headers:{Origin:'https://outra.example'}},403,'denied'],
    [{headers:{'Content-Type':'text/plain'}},415,'invalid'],[{headers:{'Content-Type':'application/json; charset="utf-8'}},415,'invalid'],
    [{headers:{'X-EQ-Session':null}},401,'expired'],[{token:'incompleto'},401,'expired'],[{token:'a'.repeat(16400)},401,'expired']]){
    await checkPublic(await call(opts),status,{code});
  }
  assert.equal(calls.length,0);
});
test('envelope, identidade, versão e tamanho são validados antes do upstream',async t=>{
  const calls=mockUpstream(t);
  const invalid=[
    'not-json',null,[],{},
    {action:'eq_head',args:{p_uid:uid}},{action:'eq_head',args:{},p_uid:uid},
    {action:'eq_read',args:[]},{action:'outra',args:{}},
    {action:'eq_write',args:{expected_version:-1,new_snapshot:snapshot}},
    {action:'eq_write',args:{expected_version:1.2,new_snapshot:snapshot}},
    {action:'eq_write',args:{expected_version:0,new_snapshot:{...snapshot,routines:{}}}},
    {action:'eq_write',args:{expected_version:0,new_snapshot:{...snapshot,version:3}}}
  ];
  for(const obj of invalid) await checkPublic(await call({body:typeof obj==='string'?obj:JSON.stringify(obj)}),400,{code:'invalid'});
  await checkPublic(await call({headers:{'Content-Length':String(9*1024*1024)}}),413,{code:'size'});
  await checkPublic(await call({body:new Uint8Array(8*1024*1024+16385)}),413,{code:'size'});
  const big={...snapshot,items:['á'.repeat(4*1024*1024)]};
  await checkPublic(await call({body:JSON.stringify({action:'eq_write',args:{expected_version:0,new_snapshot:big}})}),413,{code:'size'});
  assert.equal(calls.length,0);
});
test('usuário e claims da sessão precisam coincidir; o banco só recebe identidade validada',async t=>{
  let user={id:uid};
  const calls=mockUpstream(t,()=>json(user));
  for (const [claims,upUser,status,code] of [
    [{session_id:undefined},{id:uid},401,'expired'],[{sub:sid},{id:uid},401,'expired'],
    [{session_id:'00000000-0000-0000-0000-000000000000'},{id:uid},401,'expired'],
    [{},{id:'bad-uuid'},401,'expired'],[{exp:1},{id:uid},401,'expired'],
    [{iss:'https://invalida.example/auth/v1'},{id:uid},401,'expired'],
    [{role:'anon'},{id:uid},403,'denied'],[{aud:'other'},{id:uid},403,'denied'],
    [{is_anonymous:true},{id:uid},403,'denied'],[{},{id:uid,is_anonymous:true},403,'denied']]){
    user=upUser;
    const prev=calls.length;
    await checkPublic(await call({token:session(claims)}),status,{code});
    assert.equal(calls.length,prev+1);
    assert.equal(calls.at(-1).url,upstream+'/auth/v1/user');
  }
});
test('read, head e write usam autenticação vinculada e assinatura reproduzida por OpenSSL com bytes UTF-8',async t=>{
  const sample={...snapshot,items:[{body:'Parágrafo çã\n"☀"'}]};
  let action, args, value;
  const calls=mockUpstream(t,(url,init,n)=>{
    if (n%2) return json({id:uid,is_anonymous:false});
    return json(value);
  });
  for ([action,args,value] of [
    ['eq_head',{}, {version:0}],['eq_read',{}, {version:0,snapshot:null}],
    ['eq_write',{expected_version:0,new_snapshot:sample},{version:1}],
    ['eq_read',{}, {version:1,snapshot:sample}]]){
    const start=Math.floor(Date.now()/1000);
    await checkPublic(await call({body:JSON.stringify({action,args}),headers:{'Content-Type':'application/json; charset="UTF-8"'}}),200,value);
    const [user,rpc]=calls.slice(-2);
    assert.equal(user.url,upstream+'/auth/v1/user'); assert.equal(user.init.method,'GET');
    assert.equal(user.init.body,undefined); assert.equal(rpc.url,upstream+'/rest/v1/rpc/eq_pilot_request');
    assert.equal(rpc.init.method,'POST');
    for(const req of [user,rpc]){
      assert.equal(req.init.credentials,'omit'); assert.equal(req.init.redirect,'manual'); assert.equal(req.init.cache,undefined);
      assert.deepEqual(req.init.cf,{cacheTtlByStatus:{'100-599':-1}});
      assert.equal(new Headers(req.init.headers).get('Cache-Control'),'no-store, no-cache');
      const h=new Headers(req.init.headers);
      assert.equal(h.get('Authorization')==='Bearer '+jwt,true);
      assert.equal(h.get('apikey')===env.SUPABASE_PUBLISHABLE_KEY,true);
      assert.deepEqual([...h.keys()].sort(),req===user?['accept','apikey','authorization','cache-control','pragma']:['accept','apikey','authorization','cache-control','content-type','pragma']);
    }
    const proof=JSON.parse(rpc.init.body);
    assert.deepEqual(Object.keys(proof).sort(),['p_action','p_args','p_exp','p_session','p_sig','p_uid']);
    assert.equal(proof.p_action,action); assert.equal(proof.p_args,JSON.stringify(args)); assert.equal(proof.p_uid,uid); assert.equal(proof.p_session,sid);
    assert.ok(proof.p_exp>=start+20 && proof.p_exp<=Math.floor(Date.now()/1000)+20);
    const digest=createHash('sha256').update(JSON.stringify(args),'utf8').digest('hex');
    const msg=['eq-pilot-v2',project,uid,sid,action,proof.p_exp,digest].join('\n');
    const signature=createHmac('sha256',Buffer.from(env.EQ_ADMISSION_KEY,'utf8')).update(msg,'utf8').digest('hex');
    assert.equal(proof.p_sig===signature,true);
  }
});
test('erros de sessão, banco e rede conservam status público e descartam detalhes',async t=>{
  let userFails=false, response;
  const calls=mockUpstream(t,(url,init,n)=>{
    if(!userFails && url.endsWith('/user')) return json({id:uid});
    if(response instanceof Error) throw response;
    return response.clone();
  });
  userFails=true;
  response=json({code:'bad_jwt',message:'marcador confidencial de teste'},403);
  await checkPublic(await call(),401,{code:'expired'}); assert.equal(calls.length,1);
  userFails=false;
  for(const [status,code,expected,output] of [
    [403,'42501',403,{code:'denied'}],[500,'40001',409,{code:'40001',error:'conflict'}],
    [400,'22023',400,{code:'invalid'}],[413,'54000',413,{code:'size'}],[429,'x',429,{code:'network'}],
    [503,'x',503,{code:'network'}]]){
    response=json({code,message:'marcador confidencial de teste'},status);
    await checkPublic(await call(),expected,output);
  }
  response=Object.assign(new Error('fixture'),{status:411,code:'dado privado'});
  await checkPublic(await call(),503,{code:'network'});
});
test('somente recibos válidos e campos públicos são devolvidos aos clientes',async t=>{
  let result={};
  mockUpstream(t,(url)=>url.endsWith('/user')?json({id:uid}):json(result));
  const request=(action,args)=>call({body:JSON.stringify({action,args})});
  result={version:5,p_sig:'campo privado'};
  await checkPublic(await request('eq_head',{}),200,{version:5});
  result={version:0,snapshot:null,p_sig:'campo privado'};
  await checkPublic(await request('eq_read',{}),200,{version:0,snapshot:null});
  for(const [action,args,up] of [
    ['eq_write',{expected_version:5,new_snapshot:snapshot},{version:5}],
    ['eq_read',{}, {version:1,snapshot:null}],['eq_read',{}, {version:0,snapshot}],
    ['eq_head',{}, {version:'33'}],['eq_head',{}, {version:-1}]]){
    result=up;await checkPublic(await request(action,args),502,{code:'network'});
  }
});
test('Basic, AAD/cifra e roteamento GET/HEAD permanecem iguais à base',async t=>{
  const calls=mockUpstream(t);
  const implementation=s=>s.slice(s.indexOf('async function authorized('),s.indexOf('async function serve(request'));
  assert.equal(createHash('sha256').update(implementation(template)).digest('hex'),historicalAssetCodeSha256);
  const salt=randomBytes(16), iv=randomBytes(12), path='/index.html', body='conteúdo sintético';
  const aesKey=hkdfSync('sha256',Buffer.from(env.PILOT_SECRET),salt,Buffer.from('entrequadros/pages/pilot/v1'),32);
  const cipher=createCipheriv('aes-256-gcm',aesKey,iv);
  cipher.setAAD(Buffer.from(path));
  const encrypted=Buffer.concat([cipher.update(body,'utf8'),cipher.final(),cipher.getAuthTag()]).toString('base64');
  const worker=await workerFor({kind:'pilot',salt:salt.toString('base64'),assets:{
    [path]:{type:'text/html',iv:iv.toString('base64'),encrypted}}});
  const get=await call({path:'/quadros',method:'GET'},worker);
  assert.equal(get.status,200);assert.equal(await get.text(),body);assert.equal(get.headers.get('CDN-Cache-Control'),'no-store');
  for (const url of ['/quadrinho','/diario','/galeria/','/quadros?quadro=casa&item=meta-1','/conta','/auth/callback?code=teste']) {
    assert.equal((await call({path:url,method:'GET',headers:{Authorization:null}},worker)).status,401);
    assert.equal((await call({base:'https://preview.pages.dev',path:url,method:'GET'},worker)).status,404);
    const page=await call({path:url,method:'GET'},worker);
    assert.equal(page.status,200);assert.equal(await page.text(),body);
  }
  const head=await call({path:'/quadros',method:'HEAD'},worker);assert.equal(head.status,200);assert.equal(await head.text(),'');
  const check=await call({path:'/canario',method:'GET'},canary);
  assert.equal(check.status,200);assert.equal(await check.text(),'canário local');
  assert.equal(calls.length,0);
});

const op='ef28dea8-0340-40d8-9095-1d07d1927685';
const artId='b6d1e13f-b606-4a92-9533-e650b18c9516';
const eventId='95f620c1-9698-4e01-a9eb-bf1c361e8e6c';
const civilDay='2026-12-06';
const painting={id:artId,title:'Paisagem Imaginária de Minas',palette:'musgo',points:1,
  started_at:'2026-12-06T11:00:00.123456+00:00',completed_at:null};
const event={id:eventId,painting_id:artId,day:civilDay,at:'2026-12-06T11:02:10+00:00',
  kind:'task',source_id:'tarefa-1',sub_id:null,cycle:null,board_id:'quarto'};
const state={art_version:2,today:civilDay,today_count:1,paintings:[painting],events:[event],next_before:null};
const commitArgs={operation_id:op,expected_version:4,new_snapshot:snapshot,commands:[{kind:'task',id:'tarefa-1'}]};
const commitResult={operation_id:op,version:5,art_version:2,credited:[event]};
const restoreArgs={operation_id:op,expected_version:4,new_snapshot:snapshot};
const artArgs={operation_id:op,expected_art_version:0,kind:'start',title:painting.title,palette:'musgo'};
const backup={format:'entrequadros-pinturas',version:1,signature:'3'.repeat(64),payload:{
  owner:uid,art_version:2,paintings:[painting],events:[event],marks:[{kind:'task',src:'tarefa-1',sub:'',high:1,unit:'',retired:false}],
  receipts:[{id:op,action:'eq_v7_commit',hash:'4'.repeat(64),result:commitResult}]}};
const importArgs={operation_id:op,expected_art_version:0,backup};
const api=(action,args)=>call({body:JSON.stringify({action,args})});
function database(t,value) {
  return mockUpstream(t,(url,init)=> url.endsWith('/user')?json({id:uid}):json(value(JSON.parse(init.body))));
}

const onboard={operation_id:op,new_snapshot:{...snapshot,boards:[{id:'casa',name:'Casa'}]},painting:{title:'Jardim',palette:'musgo'}};
const reset={operation_id:op,expected_version:4,expected_art_version:2};
const started={operation_id:op,version:5,art_version:4,painting_id:artId};
const cleared={operation_id:op,version:0,art_version:3};
test('primeiro acesso aplica o limite de 8 MiB antes de consultar a sessão',async t=>{
  const calls=mockUpstream(t);
  const large={...onboard.new_snapshot,items:[{title:'á'.repeat(4*1024*1024)}]};
  await checkPublic(await api('eq_v7_onboard',{...onboard,new_snapshot:large}),413,{code:'size'});
  assert.equal(calls.length,0);
});

test('oito operações v7, consulta de relógio e cursor; firma e ACL do mesmo usuário em todas',async t=>{
  let result;
  const received=database(t,()=>result);
  for(const [action,args,wanted] of [
    ['eq_v7_state',{},state],['eq_v7_state',{before:eventId},state],['eq_v7_state',{clock:true},{art_version:2,today:civilDay}],
    ['eq_v7_art',artArgs,{art_version:1,painting_id:artId}],['eq_v7_art',{...artArgs,kind:'rename'},{art_version:1,painting_id:artId}],
    ['eq_v7_onboard',onboard,started],['eq_v7_reset',reset,cleared],
    ['eq_v7_commit',commitArgs,commitResult],
    ['eq_v7_restore',restoreArgs,{...commitResult,credited:[]}],['eq_v7_export',{},backup],['eq_v7_import',importArgs,{art_version:2}]
  ]) {
    result=wanted;
    await checkPublic(await api(action,args),200,wanted);
    const last=received.at(-1);
    assert.equal(last.url,upstream+'/rest/v1/rpc/eq_pilot_request');
    assert.equal(last.init.headers.Authorization,'Bearer '+jwt);
    const proof=JSON.parse(last.init.body);
    const argsDigest=createHash('sha256').update(proof.p_args,'utf8').digest('hex');
    const message=['eq-pilot-v3',project,uid,sid,action,proof.p_exp,argsDigest].join('\n');
    assert.equal(proof.p_sig,createHmac('sha256',env.EQ_ADMISSION_KEY).update(message).digest('hex'));
    assert.equal(proof.p_args,JSON.stringify(args));
  }
});

test('envelopes e comandos estritos; nenhum avanço ou dono fornecido pelo browser entra no RPC', async t=>{
  const recv=mockUpstream(t);
  for(const [action,args] of [
    ['eq_v7_reset',{...reset,owner:uid}],['eq_v7_reset',{...reset,expected_version:-1}],
    ['eq_v7_reset',{...reset,expected_art_version:0.5}],['eq_v7_reset',{...reset,operation_id:'x'}],
    ['eq_v7_onboard',{...onboard,new_snapshot:snapshot}],['eq_v7_onboard',{...onboard,operation_id:null}],
    ...[{title:' '},{title:'a'.repeat(121)},{palette:'azul'},{points:1}].map(x=>
      ['eq_v7_onboard',{...onboard,painting:{...onboard.painting,...x}}]),
    ['eq_v7_state',{index:false}],['eq_v7_state',{index:true,clock:true}],['eq_v7_state',{clock:false}],['eq_v7_state',{clock:true,before:eventId}],['eq_v7_state',{before:'tarefa-1'}],
    ['eq_v7_art',{...artArgs,title:'  '}],['eq_v7_art',{...artArgs,expected_art_version:3.5}],
    ['eq_v7_art',{...artArgs,today:civilDay}],['eq_v7_art',{...artArgs,palette:'inventada'}],
    ['eq_v7_commit',{...commitArgs,commands:[]}],['eq_v7_commit',{...commitArgs,commands:Array(33).fill({kind:'task',id:'t'})}],
    ['eq_v7_commit',{...commitArgs,commands:[{kind:'subtask',id:'a'}]}],
    ['eq_v7_commit',{...commitArgs,commands:[{kind:'task',id:'a\n'}]}],
    ['eq_v7_commit',{...commitArgs,commands:[{kind:'goal',id:'a',credited:true}]}],
    ['eq_v7_commit',{...commitArgs,commands:[{kind:'routine',id:'a',cycle:'2026-02-29'}]}],
    ['eq_v7_restore',{...restoreArgs,commands:[{kind:'task',id:'t'}]}],
    ['eq_v7_export',{owner:uid}],['eq_v7_import',{...importArgs,backup:{...backup,signature:'a'}}],
    ['eq_v7_import',{...importArgs,backup:{...backup,payload:{...backup.payload,extra:1}}}],
    ['eq_v7_import',{...importArgs,backup:{...backup,payload:{...backup.payload,receipts:[{id:op,action:'eq_v7_export',hash:'4'.repeat(64),result:{}}]}}}],
  ]) await checkPublic(await api(action,args),400,{code:'invalid'});
  assert.equal(recv.length,0);
});
test('somente campos públicos do diário e recibo; exportação assinada não é reescrita', async t=>{
  let v;
  const recv=database(t,()=>v);
  v={...started,internal:true};
  await checkPublic(await api('eq_v7_onboard',onboard),200,started);
  v={...cleared,internal:true};
  await checkPublic(await api('eq_v7_reset',reset),200,cleared);
  v={...state,internal:'omitido',events:[{...event,internal:'omitido'}],paintings:[{...painting,internal:'omitido'}]};
  await checkPublic(await api('eq_v7_state',{}),200,state);
  const moved={...event,origin_board_id:'quadro-origem'};
  v={...state,events:[{...moved,internal:'omitido'}]};
  await checkPublic(await api('eq_v7_state',{}),200,{...state,events:[moved]});
  v={...state,events:[{...event,origin_board_id:{unexpected:true}}]};
  await checkPublic(await api('eq_v7_state',{}),502,{code:'network'});
  v={...commitResult,internal:'omitido',credited:[{...event,internal:'omitido'}]};
  await checkPublic(await api('eq_v7_commit',commitArgs),200,commitResult);
  for (const [action,args,res] of [
    ['eq_v7_reset',reset,{...cleared,version:1}],['eq_v7_reset',reset,{...cleared,art_version:2}],
    ['eq_v7_onboard',onboard,{...started,operation_id:sid}],['eq_v7_onboard',onboard,{...started,painting_id:null}],
    ['eq_v7_restore',restoreArgs,commitResult],
    ['eq_v7_commit',commitArgs,{...commitResult,operation_id:sid}],
    ['eq_v7_commit',commitArgs,{...commitResult,version:4}],
    ['eq_v7_commit',commitArgs,{...commitResult,credited:[event,event,event]}],
    ['eq_v7_state',{}, {...state,today_count:3}],
    ['eq_v7_state',{}, {...state,paintings:[{...painting,points:17}]}],
    ['eq_v7_export',{}, {...backup,payload:{...backup.payload,marks:[{...backup.payload.marks[0],internal:'omitido'}]}}],
    ['eq_v7_export',{}, {...backup,payload:{...backup.payload,owner:sid}}]
  ]) { v=res;await checkPublic(await api(action,args),502,{code:'network'}); }
  const n=recv.length;
  await checkPublic(await api('eq_v7_import',{...importArgs,backup:{...backup,payload:{...backup.payload,owner:sid}}}),403,{code:'denied'});
  assert.equal(recv.length,n+1);
  assert.equal(recv.at(-1).url,upstream+'/auth/v1/user');
});
test('limite do backup íntegro em bytes UTF-8; erro de volume nunca retorna documento parcial', async t=>{
  const max=8*1024*1024;
  const v=structuredClone(backup);
  // Preenche o arquivo com marcas públicas curtas, como numa conta com um histórico longo.
  const marks=v.payload.marks;
  let size=Buffer.byteLength(JSON.stringify(v));
  for(let n=0; ; n++) {
    const row={kind:'goal',src:'meta-'+n,sub:'',high:1,unit:'a'.repeat(200),retired:true};
    const addition=Buffer.byteLength(JSON.stringify(row))+1;
    if(size+addition>max)break;
    marks.push(row);size+=addition;
  }
  for(let i=1;size<max;i++){
    const extra=Math.min(max-size,56);marks[i].unit+='a'.repeat(extra);size+=extra;
  }
  assert.equal(Buffer.byteLength(JSON.stringify(v)),max);
  let exported=v;
  const recv=database(t,proof=>proof.p_action==='eq_v7_import'?{art_version:2}:exported);
  await checkPublic(await api('eq_v7_import',{...importArgs,backup:v}),200,{art_version:2});
  let response=await api('eq_v7_export',{});assert.equal(response.status,200);
  assert.equal(Buffer.byteLength(await response.text()),max);
  const n=recv.length;
  v.payload.marks[1].unit+='é';
  await checkPublic(await api('eq_v7_import',{...importArgs,backup:v}),413,{code:'size'});
  assert.equal(recv.length,n);
  exported=v;
  await checkPublic(await api('eq_v7_export',{}),413,{code:'size'});
});

test('índice mínimo aceita conta vazia e cartões; campo extra em qualquer nível fecha a resposta', async t=>{
  let result;
  database(t,()=>result);
  const readIndex=()=>api('eq_v7_state',{index:true});
  result={version:0,snapshot:null};
  await checkPublic(await readIndex(),200,result);
  const board={id:'quarto',name:'Quarto'},sub={id:'s1',title:'Uma etapa',done:false};
  const task={id:'tarefa',boardId:board.id,type:'task',title:'Tarefa de teste',done:false,date:'',subtasks:[sub]};
  const goal={id:'meta',boardId:board.id,type:'goal',title:'Meta de teste',current:1,target:3};
  const change={day:civilDay,state:'active'};
  const routine={id:'r1',boardId:board.id,title:'Rotina de teste',frequency:'weekly',createdDay:civilDay,changes:[change]};
  const check={routineId:routine.id,cycle:civilDay};
  const index={boards:[board],items:[task,goal],routines:[routine],routineChecks:[check]};
  result={version:1,snapshot:index};
  await checkPublic(await readIndex(),200,result);
  for(const unexpected of [
    {...index,notes:[]}, {...index,boards:[{...board,description:'extra'}]},
    {...index,items:[{...task,body:'extra'}]}, {...index,items:[{...task,subtasks:[{...sub,links:[]}]}]},
    {...index,items:[{id:'n',type:'note',title:'Nota'}]}, {...index,items:[{...goal,unit:'extra'}]},
    {...index,routines:[{...routine,changes:[{...change,body:'extra'}]}]},
    {...index,routineChecks:[{...check,day:civilDay}]}
  ]) {
    result={version:1,snapshot:unexpected};
    await checkPublic(await readIndex(),502,{code:'network'});
  }
});
