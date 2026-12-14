// Somente pipe da suíte. As ações de aplicativo passam por authenticated + RPC assinada real.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const readline=require('node:readline'),{spawnSync}=require('node:child_process');
const dev=process.env.EQ_DB_DEV_MODULES||'/tmp/eq-pilot-postgres-tools/node_modules';
const bins=process.env.EQ_PG_BIN||path.join(dev,'@embedded-postgres/linux-x64/native/bin');
const {Client}=require(path.join(dev,'pg'));
const root=path.resolve(__dirname,'../..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'v7-browser-pg-'));
const store=path.join(tmp,'cluster'),password=crypto.randomBytes(32).toString('hex');
let port,admin,started=false;
function run(name,args){
 const r=spawnSync(path.join(bins,name),args,{encoding:'utf8',env:{...process.env,LC_ALL:'C'}});
 if(r.status!==0)throw Error(name+' '+r.stderr.substring(0,350));
}
function client(user){return new Client({host:'127.0.0.1',database:'postgres',port,user,password,connectionTimeoutMillis:5000});}
async function setup(q){
 const srv=require('node:net').createServer();
 port=await new Promise((resolve,reject)=>{srv.once('error',reject);srv.listen(0,'127.0.0.1',()=>{const p=srv.address().port;srv.close(()=>resolve(p));})});
 const pw=path.join(tmp,'password');fs.writeFileSync(pw,password+'\n',{mode:0o600});
 run('initdb',['-D',store,'--no-locale','--encoding=UTF8','--auth-local=reject','--auth-host=scram-sha-256','--pwfile',pw,'--username=postgres']);fs.unlinkSync(pw);
 fs.appendFileSync(path.join(store,'postgresql.conf'),"\nlisten_addresses='127.0.0.1'\nunix_socket_directories=''\nport="+port+"\n");
 run('pg_ctl',['-D',store,'-l',path.join(tmp,'pg.log'),'-w','start']);started=true;
 admin=client('postgres');await admin.connect();
 await admin.query(`create schema auth;
 create table auth.users(id uuid primary key);
 create table auth.identities(user_id uuid references auth.users,provider text not null,primary key(user_id,provider));
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);
 alter table auth.identities enable row level security;alter table auth.sessions enable row level security;
 create schema extensions;create extension pgcrypto with schema extensions;
 create function auth.uid() returns uuid language sql stable set search_path=pg_catalog as $$select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
 create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
 create role qa_gateway login noinherit password '${password}';grant authenticated to qa_gateway;
 alter default privileges in schema public grant all on functions to anon,authenticated,service_role;`);
 for(const f of ['tests/base/001_up.sql','tests/base/002_up.sql','tests/base/002b_up.sql']){
   await admin.query(fs.readFileSync(path.join(root,f),'utf8'));
 }
 await admin.query('update eq_private.gate_config set secret=$1,paused=false where singleton',[q.secret]);
 await admin.query('insert into auth.users values ($1) on conflict do nothing',[q.actor]);
 await admin.query('insert into eq_private.allowlist values ($1) on conflict do nothing',[q.actor]);
 await admin.query('insert into eq_private.snapshots(owner_id,version,snapshot) values ($1,7,$2)',[q.actor,q.snapshot]);
 const migration=fs.readFileSync(path.join(root,'db/003_up.sql'),'utf8');
 if(!/commit\s*;\s*$/i.test(migration.trim()))throw Error('Migração 003 ainda em preparação');
 await admin.query(migration);
 if(process.env.EQ_QA_DB_ONLY_003!=='1')await admin.query(fs.readFileSync(path.join(root,'db/004_up.sql'),'utf8'));
 await admin.query('revoke usage on schema auth from eq_pilot_gate,eq_pilot_rpc');
 const privileges=await admin.query("select has_schema_privilege('eq_pilot_gate','auth','USAGE') as gate,has_schema_privilege('eq_pilot_rpc','auth','USAGE') as rpc");
 if(privileges.rows[0].gate||privileges.rows[0].rpc)throw Error('Privilégio residual nos papéis do ensaio');
 return (await admin.query("select current_setting('server_version') v")).rows[0].v;
}
async function command(q){
 if(q.op==='init')return setup(q);
 if(q.op==='session'){
   await admin.query('insert into auth.users values ($1) on conflict do nothing',[q.uid]);
   for(const provider of q.providers)await admin.query('insert into auth.identities values($1,$2) on conflict do nothing',[q.uid,provider]);
   await admin.query('insert into auth.sessions values ($1,$2,null) on conflict do nothing',[q.sid,q.uid]);return true;
 }
 if(q.op==='clock'){
   const dt=new Date(q.iso).toISOString();
   await admin.query("create or replace function eq_private.v7_now() returns timestamptz language sql stable set search_path=pg_catalog as $$select timestamptz '"+dt+"'$$");
   return dt;
 }
 if(q.op==='snapshot'){
   return (await admin.query('select version::integer as version,snapshot from eq_private.snapshots where owner_id=$1',[q.uid])).rows[0]||null;
 }
 if(q.op==='rpc'){
   const c=client('qa_gateway');await c.connect();
   try{
     await c.query('begin');await c.query('set local role authenticated');
     await c.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(q.claims)]);
     const b=q.params;
     const result=await c.query('select public.eq_pilot_request($1,$2,$3,$4,$5,$6) as v',[b.p_action,b.p_args,b.p_uid,b.p_session,b.p_exp,b.p_sig]);
     await c.query('commit');return result.rows[0].v;
   }finally{await c.end();}
 }
 throw Error('Operação de ensaio desconhecida');
}
async function stop(){
 if(admin)await admin.end().catch(()=>{});
 if(started)run('pg_ctl',['-D',store,'-m','fast','-w','stop']);
 fs.rmSync(tmp,{recursive:true,force:true});
}
(async()=>{
 try{
  for await(const line of readline.createInterface({input:process.stdin})){
   let op='';try{const q=JSON.parse(line);op=q.op;console.log(JSON.stringify({value:await command(q)}));}
   catch(e){console.log(JSON.stringify({error:e.code||'qa_error',diagnostic:String(e.message).replace(/[A-Za-z0-9_=-]{41,}/g,'[omitido]').slice(0,180)}));}
  }
 }finally{await stop();}
})().catch(()=>{process.exitCode=1});
