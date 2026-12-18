'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const dep=process.env.EQ_DB_DEV_MODULES||'/tmp/eq-pilot-postgres-tools/node_modules';
const bin=process.env.EQ_PG_BIN||path.join(dep,'@embedded-postgres/linux-x64/native/bin');
const {Client}=require(path.join(dep,'pg'));
const root=path.resolve(__dirname,'../..');
const file=name=>fs.readFileSync(path.join(root,name),'utf8');
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
const dbc=async(db,query,args=[])=> (await db.query(query,args)).rows;
const scalar=async(db,query,args=[])=>Object.values((await dbc(db,query,args))[0])[0];
const assertions=[];
const step=(s)=>{assertions.push(s);console.log('OK',s);};
const digest={};
const uidA=crypto.randomUUID(),uidB=crypto.randomUUID();
const sessions=new Map([[uidA,crypto.randomUUID()],[uidB,crypto.randomUUID()]]);
const key=crypto.randomBytes(32).toString('base64url');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'eq7-rev-'));
const data=path.join(scratch,'pg');
const connections=[];
const password=crypto.randomBytes(32).toString('hex');
let running=false,port;
function ctl(prog,args){return execFileSync(path.join(bin,prog),args,{stdio:'pipe',env:{...process.env,LC_ALL:'C'}});}
async function connect(user){
  const db=new Client({database:'postgres',user,host:'127.0.0.1',port,password});
  await db.connect();connections.push(db);return db;
}
async function migrate(admin,name){
  const sql=file(name);
  await admin.query('set role migrator');
  try{await admin.query(sql);}
  catch(e){await admin.query('rollback');throw e;}
  finally{await admin.query('reset role');}
  digest[path.basename(name)]=sha(sql);
}
async function catalog(admin){
  const statements=file('tests/review/catalogo.sql').split(';').filter(v=>v.trim());
  for(const sql of statements)assert.deepEqual(await dbc(admin,sql),[]);
}
async function signed(db,user,action,args={}){
  const sid=sessions.get(user),text=JSON.stringify(args),now=Math.floor(Date.now()/1000),exp=now+20;
  const claims={role:'authenticated',sub:user,session_id:sid,amr:[{method:'oauth'}],exp:now+3600};
  const domain=action.startsWith('eq_v7_')?'eq-pilot-v3':'eq-pilot-v2';
  const message=[domain,'entreqfixture00000000',user,sid,action,exp,sha(text)].join('\n');
  const sig=crypto.createHmac('sha256',key).update(message).digest('hex');
  await db.query('begin');
  try{
    await db.query('set local role authenticated');
    await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims)]);
    const res=await scalar(db,'select public.eq_pilot_request($1,$2,$3,$4,$5,$6)',[action,text,user,sid,exp,sig]);
    await db.query('commit');return res;
  } catch(err){await db.query('rollback');throw err;}
}
async function bootstrap(){
  const server=require('node:net').createServer();
  await new Promise(res=>server.listen(0,'127.0.0.1',res));port=server.address().port;
  await new Promise(res=>server.close(res));
  const pw=path.join(scratch,'password');fs.writeFileSync(pw,password+'\n',{mode:0o600});
  ctl('initdb',['-D',data,'--username=postgres','--no-locale','--encoding=UTF8','--auth-local=reject','--auth-host=scram-sha-256','--pwfile',pw]);
  fs.unlinkSync(pw);
  fs.appendFileSync(path.join(data,'postgresql.conf'),"\nlisten_addresses='127.0.0.1'\nunix_socket_directories=''\nport="+port+"\n");
  try {ctl('pg_ctl',['-D',data,'-l',path.join(scratch,'local.log'),'-w','start']);}
  catch(err){console.error(fs.readFileSync(path.join(scratch,'local.log'),'utf8').slice(-1500));throw err;}
  running=true;
  const admin=await connect('postgres');
  await admin.query(`
    create schema auth; create schema extensions; create extension pgcrypto with schema extensions;
    create table auth.users(id uuid primary key);
    create table auth.identities(user_id uuid references auth.users, provider text not null);
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);
    alter table auth.sessions enable row level security; alter table auth.identities enable row level security;
    create function auth.uid() returns uuid language sql stable as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
    create role anon; create role authenticated; create role service_role bypassrls;
    create role gateway login noinherit password '${password}';grant authenticated to gateway;
    create role migrator nologin createrole nosuperuser nobypassrls;
    grant create on database postgres to migrator;
    grant usage,create on schema public to migrator with grant option;
    grant usage on schema extensions to migrator with grant option;
    grant execute on function extensions.hmac(bytea,bytea,text),auth.uid() to migrator with grant option;
    grant usage on schema auth to migrator; grant references on auth.users to migrator;
    grant select(user_id,provider) on auth.identities to migrator with grant option;
    grant select(id,user_id,not_after) on auth.sessions to migrator with grant option;
    create policy admin_session on auth.sessions for select to migrator using(true);
    create policy admin_identity on auth.identities for select to migrator using(true);
    alter default privileges for role migrator in schema public grant execute on functions to anon,authenticated,service_role;
  `);
  return admin;
}
async function run(){
  const admin=await bootstrap(),gateway=await connect('gateway');
  for(const migration of ['001_up','002_up','002b_up'])await migrate(admin,'tests/base/'+migration+'.sql');
  await catalog(admin);step('Catálogo após 001/002/002b e migrações como papel sem SUPERUSER e sem BYPASSRLS.');
  for(const uid of [uidA,uidB]){
    await admin.query('insert into auth.users values($1)',[uid]);
    await admin.query('insert into eq_private.allowlist values($1)',[uid]);
    await admin.query("insert into auth.identities values($1,'google')",[uid]);
    await admin.query('insert into auth.sessions values($1,$2,null)',[sessions.get(uid),uid]);
  }
  await admin.query('update eq_private.gate_config set secret=$1',[key]);
  const files=['v4','v6'].map(v=>JSON.parse(file('tests/review/fixtures/caderno-'+v+'.json')));
  let version=0;
  for (const fixture of files) {
    const r=await signed(gateway,uidA,'eq_write',{expected_version:version,new_snapshot:fixture});
    assert.equal(r.version,++version);
    assert.deepEqual((await signed(gateway,uidA,'eq_read')).snapshot,fixture);
    assert.deepEqual(await signed(gateway,uidB,'eq_read'),{version:0,snapshot:null});
  }
  step('Pré-migração, as exportações v4 e v6 sobrevivem a leitura após escrita. A conta B permanece vazia.');
  if(process.argv.includes('--base'))return;
  await migrate(admin,'db/003_up.sql');
  await catalog(admin);step('Catálogo v7, RLS forçada em tabelas de proprietário, acesso privado e sem EXECUTE direto no navegador.');
  assert.deepEqual((await signed(gateway,uidA,'eq_read')).snapshot,files[1]);
  assert.deepEqual(await signed(gateway,uidB,'eq_read'),{version:0,snapshot:null});
  step('Após 003, o caderno legado existente continua idêntico em A e isolado de B.');
  const v10=process.argv.includes('--diario-v10'),pinturas=process.argv.includes('--pinturas');
  const acesso=process.argv.includes('--primeiro-acesso');
  const suite=require(acesso?'./primeiro-acesso.cjs':v10?'./diario-v10.cjs':pinturas?'./pinturas-ia.cjs':'./casos-v7.cjs');
  await suite({admin,gateway,uidA,uidB,files,version,step,signed,scalar,dbc,migrate,catalog,connect});
  const result={postgres:await scalar(admin,'show server_version'),migracoes:digest,verificacoes:assertions};
  if(process.argv.includes('--gravar'))fs.writeFileSync(path.join(__dirname,acesso?'primeiro-acesso-resultado.json':v10?'diario-v10-resultado.json':pinturas?'pinturas-ia-resultado.json':'banco-resultado.json'),JSON.stringify(result,null,2)+'\n');
}
run().catch(e=>{console.error('Falha ('+(e.code||e.name)+'): '+e.message);process.exitCode=1;})
.finally(async()=>{
  for(const db of connections.reverse())await db.end().catch(()=>{});
  if(running)ctl('pg_ctl',['-D',data,'-m','immediate','-w','stop']);
  fs.rmSync(scratch,{recursive:true,force:true});
});
