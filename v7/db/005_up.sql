-- Pinturas por IA: pré-requisitos 001, 002, 002b, 003 (e 004). Instalação aditiva e transacional.
-- Nasce DESLIGADA: generation_enabled=false. Nenhuma tabela, função ou ACL existente é alterada,
-- exceto a lista de ações do portão eq_pilot_request, pelo mesmo patch verificado da 003.
begin;
set local search_path = pg_catalog;
select pg_advisory_xact_lock(174349,2);
create temporary table v7p_temp_members(role_name name primary key) on commit drop;
do $$declare r name;begin
 foreach r in array array['eq_pilot_gate','eq_pilot_rpc'] loop
  if not pg_has_role(current_user,r,'USAGE') then
   if exists(select from pg_auth_members where roleid=r::regrole and member=current_user::regrole and grantor=current_user::regrole) then raise exception 'Unexpected membership'; end if;
   execute format('grant %I to current_user with inherit true',r);
   insert into pg_temp.v7p_temp_members values(r);
  end if;
 end loop;
end $$;
do $$begin
 if to_regprocedure('eq_private.v7_dispatch(text,jsonb)') is null then raise exception 'Expected migration 003.'; end if;
end $$;

-- Chave de desligamento e limites técnicos de custo. Não são regras de assinatura nem a trava do Quadrinho.
create table if not exists eq_private.v7_paint_settings (
 singleton boolean primary key check(singleton),
 generation_enabled boolean not null default false,
 account_day integer not null default 3 check(account_day between 0 and 50),
 global_day integer not null default 30 check(global_day between 0 and 5000),
 stale_seconds integer not null default 180 check(stale_seconds between 30 and 3600),
 max_bytes integer not null default 4194304 check(max_bytes between 65536 and 8388608)
);
insert into eq_private.v7_paint_settings(singleton) values(true) on conflict(singleton) do nothing;

create table if not exists eq_private.v7_paint_accounts (
 owner uuid primary key references auth.users(id) on delete cascade,
 version bigint not null default 0 check(version>=0)
);
create table if not exists eq_private.v7_paint_requests (
 owner uuid not null references eq_private.v7_paint_accounts on delete cascade,
 id uuid not null,
 target_kind text not null check(target_kind in ('board','quadrinho')),
 target_id text not null check(target_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 choice jsonb not null check(jsonb_typeof(choice)='object'),
 prompt_version text not null check(prompt_version ~ '^eq-pintura-v[0-9]{1,4}$'),
 args_hash text not null check(args_hash ~ '^[0-9a-f]{64}$'),
 status text not null check(status in ('generating','ready','refused','failed','discarded','abandoned')),
 error_code text check(error_code in ('refused','no_image','invalid_image','network','unavailable','limit','config','timeout')),
 created_at timestamptz not null,
 day date not null,
 finished_at timestamptz,
 mime text check(mime in ('image/png','image/jpeg','image/webp')),
 width integer check(width between 256 and 4096),
 height integer check(height between 256 and 4096),
 sha256 text check(sha256 ~ '^[0-9a-f]{64}$'),
 image bytea,
 primary key(owner,id),
 check((status='ready')=(image is not null))
);
create index if not exists v7_paint_requests_recent on eq_private.v7_paint_requests(owner,created_at desc);
create index if not exists v7_paint_requests_day on eq_private.v7_paint_requests(owner,day);
create table if not exists eq_private.v7_paint_applied (
 owner uuid not null references eq_private.v7_paint_accounts on delete cascade,
 target_kind text not null check(target_kind in ('board','quadrinho')),
 target_id text not null,
 request_id uuid not null,
 applied_at timestamptz not null,
 primary key(owner,target_kind,target_id),
 unique(owner,request_id),
 foreign key(owner,request_id) references eq_private.v7_paint_requests(owner,id)
);
create table if not exists eq_private.v7_paint_receipts (
 owner uuid not null references eq_private.v7_paint_accounts on delete cascade,
 id uuid not null, action text not null, hash text not null, result jsonb not null,
 primary key(owner,id)
);
-- Contador global diário: não guarda identidade nem conteúdo.
create table if not exists eq_private.v7_paint_usage (
 day date primary key, used integer not null check(used>=0)
);
do $$declare t text;begin
 foreach t in array array['v7_paint_accounts','v7_paint_requests','v7_paint_applied','v7_paint_receipts'] loop
  execute format('alter table eq_private.%I enable row level security',t);
  execute format('alter table eq_private.%I force row level security',t);
  execute format('drop policy if exists v7p_own on eq_private.%I',t);
  execute format('create policy v7p_own on eq_private.%I to eq_pilot_rpc using(owner=(select eq_private.request_uid())) with check(owner=(select eq_private.request_uid()))',t);
  execute format('revoke all on eq_private.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert on eq_private.%I to eq_pilot_rpc',t);
 end loop;
 foreach t in array array['v7_paint_settings','v7_paint_usage'] loop
  execute format('alter table eq_private.%I enable row level security',t);
  execute format('alter table eq_private.%I force row level security',t);
  execute format('drop policy if exists v7p_shared on eq_private.%I',t);
  execute format('create policy v7p_shared on eq_private.%I to eq_pilot_rpc using(true) with check(true)',t);
  execute format('revoke all on eq_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;
grant select on eq_private.v7_paint_settings to eq_pilot_rpc;
grant select,insert,update(used) on eq_private.v7_paint_usage to eq_pilot_rpc;
grant update(version) on eq_private.v7_paint_accounts to eq_pilot_rpc;
grant update(status,error_code,finished_at,mime,width,height,sha256,image) on eq_private.v7_paint_requests to eq_pilot_rpc;
grant update(request_id,applied_at),delete on eq_private.v7_paint_applied to eq_pilot_rpc;

-- Projeção pública de um pedido: nunca devolve bytes, hash de argumentos nem dono.
create or replace function eq_private.v7_paint_public(r eq_private.v7_paint_requests,stale integer,instant timestamptz,applied boolean)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'target_kind',r.target_kind,'target_id',r.target_id,'choice',r.choice,
  'status',case when r.status='generating' and r.created_at<instant-make_interval(secs=>stale) then 'uncertain' else r.status end,
  'error_code',r.error_code,'created_at',r.created_at,'finished_at',r.finished_at,
  'mime',r.mime,'width',r.width,'height',r.height,'applied',applied)
$$;
create or replace function eq_private.v7_paint_target_ok(u uuid,kind text,target text) returns boolean
language sql stable set search_path='' as $$
 select case kind
  when 'board' then exists(select from eq_private.snapshots s, jsonb_array_elements(case when jsonb_typeof(s.snapshot->'boards')='array' then s.snapshot->'boards' else '[]' end) b
                            where s.owner_id=u and b->>'id'=target)
  when 'quadrinho' then exists(select from eq_private.v7_accounts a where a.owner=u and a.paintings->0->>'id'=target)
  else false end
$$;
create or replace function eq_private.v7_paint_exact(args jsonb,k text[]) returns boolean
language sql immutable set search_path='' as $$
 select jsonb_typeof(args)='object' and args ?& k and (args - k)='{}'::jsonb
$$;
create or replace function eq_private.v7_paint_state(u uuid,s eq_private.v7_paint_settings,instant timestamptz,local_day date)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
  'generation_enabled',s.generation_enabled,
  'paint_version',(select version from eq_private.v7_paint_accounts where owner=u),
  'limits',jsonb_build_object('account_day',s.account_day,
     'used_today',(select count(*) from eq_private.v7_paint_requests where owner=u and day=local_day)),
  'requests',coalesce((select jsonb_agg(eq_private.v7_paint_public(r,s.stale_seconds,instant,
       exists(select from eq_private.v7_paint_applied a where a.owner=u and a.request_id=r.id)) order by r.created_at desc,r.id)
     from (select * from eq_private.v7_paint_requests r where r.owner=u and
           (r.status in ('generating','ready','refused','failed')) order by r.created_at desc,r.id limit 12) r),'[]'),
  'applied',coalesce((select jsonb_agg(jsonb_build_object('target_kind',a.target_kind,'target_id',a.target_id,'request_id',a.request_id)
     order by a.target_kind,a.target_id) from eq_private.v7_paint_applied a where a.owner=u),'[]'))
$$;
create or replace function eq_private.v7_paint_image_ok(img bytea,mime text) returns boolean
language sql immutable set search_path='' as $$
 select case mime
  when 'image/png' then substring(img from 1 for 8)='\x89504e470d0a1a0a'::bytea
  when 'image/jpeg' then substring(img from 1 for 3)='\xffd8ff'::bytea
  when 'image/webp' then substring(img from 1 for 4)='RIFF'::bytea and substring(img from 9 for 4)='WEBP'::bytea
  else false end
$$;

create or replace function eq_private.v7_paint_dispatch(action text,args jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set timezone='UTC' as $$
declare
 u uuid:=eq_private.request_uid(); s eq_private.v7_paint_settings; instant timestamptz; local_day date;
 r eq_private.v7_paint_requests; rid uuid; h text; op uuid; prior eq_private.v7_paint_receipts; v bigint;
 result jsonb; img bytea; n_used integer; choice jsonb; kind text; target text; was_applied boolean;
begin
 if u is null or not exists(select from eq_private.allowlist where user_id=u) then raise insufficient_privilege using message='Access not granted.';end if;
 if not exists(select from eq_private.v7_settings where singleton and enabled) then raise insufficient_privilege using message='Access not granted.';end if;
 select * into strict s from eq_private.v7_paint_settings where singleton;
 perform pg_advisory_xact_lock(hashtextextended(u::text,773005));
 instant:=eq_private.v7_now();local_day:=(instant at time zone 'America/Sao_Paulo')::date;
 insert into eq_private.v7_paint_accounts(owner) values(u) on conflict do nothing;

 if action='eq_v7_paint_state' then
  perform eq_private.require(args='{}','Invalid state.');
  return eq_private.v7_paint_state(u,s,instant,local_day);
 end if;

 if action='eq_v7_paint_reserve' then
  perform eq_private.require(eq_private.v7_paint_exact(args,array['request_id','target_kind','target_id','choice','prompt_version'])
   and pg_input_is_valid(args->>'request_id','uuid') and args->>'target_kind' in ('board','quadrinho')
   and jsonb_typeof(args->'target_id')='string' and args->>'target_id' ~ '^[A-Za-z0-9_-]{1,128}$'
   and jsonb_typeof(args->'prompt_version')='string' and args->>'prompt_version' ~ '^eq-pintura-v[0-9]{1,4}$'
   and eq_private.v7_paint_exact(args->'choice',array['motif','palette','intensity'])
   and args->'choice'->>'motif' in ('botanico','paisagem','formas')
   and args->'choice'->>'palette' in ('musgo','argila','ardosia')
   and args->'choice'->>'intensity' in ('suave','equilibrada','marcante'),'Invalid paint request.');
  rid:=(args->>'request_id')::uuid;h:=encode(sha256(convert_to(args::text,'UTF8')),'hex');
  select * into r from eq_private.v7_paint_requests where owner=u and id=rid;
  if found then
   if r.args_hash<>h then raise serialization_failure using message='Operation changed.';end if;
   return jsonb_build_object('fresh',false,'request',eq_private.v7_paint_public(r,s.stale_seconds,instant,
     exists(select from eq_private.v7_paint_applied a where a.owner=u and a.request_id=r.id)));
  end if;
  if not s.generation_enabled then return jsonb_build_object('fresh',false,'refused','disabled');end if;
  if not eq_private.v7_paint_target_ok(u,args->>'target_kind',args->>'target_id') then
   return jsonb_build_object('fresh',false,'refused','target');end if;
  if exists(select from eq_private.v7_paint_requests where owner=u and status='generating'
            and created_at<instant-make_interval(secs=>s.stale_seconds)) then
   return jsonb_build_object('fresh',false,'refused','uncertain');end if;
  if exists(select from eq_private.v7_paint_requests where owner=u and status='generating') then
   return jsonb_build_object('fresh',false,'refused','busy');end if;
  if (select count(*) from eq_private.v7_paint_requests where owner=u and day=local_day)>=s.account_day then
   return jsonb_build_object('fresh',false,'refused','limit');end if;
  insert into eq_private.v7_paint_usage as g(day,used) values(local_day,1)
   on conflict(day) do update set used=g.used+1 where g.used<s.global_day returning g.used into n_used;
  if n_used is null or n_used>s.global_day then return jsonb_build_object('fresh',false,'refused','limit');end if;
  insert into eq_private.v7_paint_requests(owner,id,target_kind,target_id,choice,prompt_version,args_hash,status,created_at,day)
   values(u,rid,args->>'target_kind',args->>'target_id',args->'choice',args->>'prompt_version',h,'generating',instant,local_day)
   returning * into r;
  return jsonb_build_object('fresh',true,'request',eq_private.v7_paint_public(r,s.stale_seconds,instant,false));
 end if;

 if action='eq_v7_paint_finish' then
  perform eq_private.require(eq_private.v7_paint_exact(args,array['request_id','outcome','error_code','image'])
   and pg_input_is_valid(args->>'request_id','uuid') and args->>'outcome' in ('ready','refused','failed'),'Invalid finish.');
  rid:=(args->>'request_id')::uuid;
  select * into r from eq_private.v7_paint_requests where owner=u and id=rid for update;
  perform eq_private.require(found,'Unknown request.');
  if r.status<>'generating' then
   return jsonb_build_object('stored',false,'request',eq_private.v7_paint_public(r,s.stale_seconds,instant,false));
  end if;
  if args->>'outcome'='ready' then
   perform eq_private.require(jsonb_typeof(args->'error_code')='null'
    and eq_private.v7_paint_exact(args->'image',array['mime','width','height','data'])
    and args->'image'->>'mime' in ('image/png','image/jpeg','image/webp')
    and eq_private.valid_number(args->'image'->'width',256) and eq_private.valid_number(args->'image'->'height',256)
    and (args->'image'->>'width')::int<=4096 and (args->'image'->>'height')::int<=4096
    and jsonb_typeof(args->'image'->'data')='string' and args->'image'->>'data' ~ '^[A-Za-z0-9+/]+={0,2}$','Invalid image.');
   img:=decode(args->'image'->>'data','base64');
   perform eq_private.require(octet_length(img) between 1024 and s.max_bytes
     and eq_private.v7_paint_image_ok(img,args->'image'->>'mime'),'Invalid image.');
   update eq_private.v7_paint_requests set status='ready',error_code=null,finished_at=instant,mime=args->'image'->>'mime',
     width=(args->'image'->>'width')::int,height=(args->'image'->>'height')::int,
     sha256=encode(sha256(img),'hex'),image=img where owner=u and id=rid returning * into r;
  else
   perform eq_private.require(jsonb_typeof(args->'image')='null' and args->>'error_code' in
     ('refused','no_image','invalid_image','network','unavailable','limit','config','timeout'),'Invalid finish.');
   update eq_private.v7_paint_requests set status=args->>'outcome',error_code=args->>'error_code',finished_at=instant
     where owner=u and id=rid returning * into r;
  end if;
  return jsonb_build_object('stored',true,'request',eq_private.v7_paint_public(r,s.stale_seconds,instant,false));
 end if;

 if action='eq_v7_paint_image' then
  perform eq_private.require(eq_private.v7_paint_exact(args,array['request_id']) and pg_input_is_valid(args->>'request_id','uuid'),'Invalid image request.');
  select * into r from eq_private.v7_paint_requests where owner=u and id=(args->>'request_id')::uuid and status='ready';
  perform eq_private.require(found,'Image unavailable.');
  return jsonb_build_object('request_id',r.id,'mime',r.mime,'width',r.width,'height',r.height,
    'data',translate(encode(r.image,'base64'),E'\n',''));
 end if;

 if action='eq_v7_paint_discard' then
  perform eq_private.require(eq_private.v7_paint_exact(args,array['request_id']) and pg_input_is_valid(args->>'request_id','uuid'),'Invalid discard.');
  select * into r from eq_private.v7_paint_requests where owner=u and id=(args->>'request_id')::uuid for update;
  perform eq_private.require(found,'Unknown request.');
  perform eq_private.require(not exists(select from eq_private.v7_paint_applied a where a.owner=u and a.request_id=r.id),'Request applied.');
  if r.status='generating' then
   if r.created_at>=instant-make_interval(secs=>s.stale_seconds) then raise serialization_failure using message='Still generating.';end if;
   update eq_private.v7_paint_requests set status='abandoned',finished_at=instant where owner=u and id=r.id returning * into r;
  elsif r.status in ('ready','refused','failed') then
   update eq_private.v7_paint_requests set status='discarded',image=null,finished_at=coalesce(finished_at,instant)
     where owner=u and id=r.id returning * into r;
  end if;
  return jsonb_build_object('request',eq_private.v7_paint_public(r,s.stale_seconds,instant,false));
 end if;

 if action in ('eq_v7_paint_apply','eq_v7_paint_restore') then
  perform eq_private.require(case action when 'eq_v7_paint_apply'
     then eq_private.v7_paint_exact(args,array['operation_id','request_id','expected_paint_version']) and pg_input_is_valid(args->>'request_id','uuid')
     else eq_private.v7_paint_exact(args,array['operation_id','target_kind','target_id','expected_paint_version'])
       and args->>'target_kind' in ('board','quadrinho') and jsonb_typeof(args->'target_id')='string' and args->>'target_id' ~ '^[A-Za-z0-9_-]{1,128}$' end
   and pg_input_is_valid(args->>'operation_id','uuid') and eq_private.valid_number(args->'expected_paint_version',0),'Invalid operation.');
  op:=(args->>'operation_id')::uuid;h:=encode(sha256(convert_to(args::text,'UTF8')),'hex');
  select * into prior from eq_private.v7_paint_receipts p where p.owner=u and p.id=op;
  if found then
   if prior.hash<>h or prior.action<>action then raise serialization_failure using message='Operation changed.';end if;
   return prior.result;
  end if;
  select version into strict v from eq_private.v7_paint_accounts where owner=u for update;
  if v<>(args->>'expected_paint_version')::bigint then raise serialization_failure using message='Paint version changed.';end if;
  if action='eq_v7_paint_apply' then
   select * into r from eq_private.v7_paint_requests where owner=u and id=(args->>'request_id')::uuid and status='ready' for update;
   perform eq_private.require(found and eq_private.v7_paint_target_ok(u,r.target_kind,r.target_id),'Preview unavailable.');
   kind:=r.target_kind;target:=r.target_id;
   -- A imagem substituída deixa de ter uso e é apagada; "restaurar" sempre volta à pintura original do produto.
   update eq_private.v7_paint_requests q set status='discarded',image=null
     from eq_private.v7_paint_applied a where a.owner=u and a.target_kind=kind and a.target_id=target
     and q.owner=u and q.id=a.request_id and q.id<>r.id;
   insert into eq_private.v7_paint_applied as a(owner,target_kind,target_id,request_id,applied_at) values(u,kind,target,r.id,instant)
     on conflict(owner,target_kind,target_id) do update set request_id=excluded.request_id,applied_at=excluded.applied_at;
  else
   kind:=args->>'target_kind';target:=args->>'target_id';
   delete from eq_private.v7_paint_applied a where a.owner=u and a.target_kind=kind and a.target_id=target returning request_id into rid;
   was_applied:=rid is not null;
   if was_applied then
    update eq_private.v7_paint_requests set status='discarded',image=null where owner=u and id=rid;
   end if;
  end if;
  update eq_private.v7_paint_accounts set version=version+1 where owner=u returning version into v;
  result:=jsonb_build_object('paint_version',v,'target_kind',kind,'target_id',target,
    'request_id',case when action='eq_v7_paint_apply' then to_jsonb(r.id) else 'null'::jsonb end);
  insert into eq_private.v7_paint_receipts(owner,id,action,hash,result) values(u,op,action,h,result);
  return result;
 end if;
 raise invalid_parameter_value using message='Invalid operation.';
end $$;

-- Manutenção administrativa (não exposta): apaga bytes de prévias não aplicadas antigas e encerra tentativas incertas.
create or replace function eq_private.v7_paint_purge(older_than interval default interval '30 days') returns integer
language plpgsql set search_path='' as $$
declare n integer;
begin
 update eq_private.v7_paint_requests q set status='discarded',image=null,finished_at=coalesce(finished_at,clock_timestamp())
  where q.status='ready' and q.created_at<clock_timestamp()-older_than
  and not exists(select from eq_private.v7_paint_applied a where a.owner=q.owner and a.request_id=q.id);
 get diagnostics n=row_count;
 update eq_private.v7_paint_requests set status='abandoned',finished_at=clock_timestamp()
  where status='generating' and created_at<clock_timestamp()-interval '1 day';
 return n;
end $$;
revoke all on function eq_private.v7_paint_purge(interval) from public,anon,authenticated,service_role;

grant create on schema eq_private to eq_pilot_rpc;
alter function eq_private.v7_paint_dispatch(text,jsonb) owner to eq_pilot_rpc;
revoke create on schema eq_private from eq_pilot_rpc;
do $$declare x regprocedure;begin
 for x in select oid::regprocedure from pg_proc where pronamespace='eq_private'::regnamespace
   and left(proname,9)='v7_paint_' and proname<>'v7_paint_purge' loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',x);
  execute format('grant execute on function %s to eq_pilot_rpc',x);
 end loop;
end $$;
grant execute on function eq_private.v7_paint_dispatch(text,jsonb) to eq_pilot_gate;

-- Estender o portão instalado pela 003, preservando OID, dono e ACL. Aborta em divergência.
do $patch$
declare target regprocedure:='public.eq_pilot_request(text,text,uuid,uuid,bigint,text)'::regprocedure;
 d text;find text;to_text text; owner_name text;
begin
 select pg_get_functiondef(target),pg_get_userbyid(proowner) into d,owner_name from pg_proc where oid=target;
 if owner_name<>'eq_pilot_gate' or strpos(d,'eq_private.v7_dispatch(')=0 or strpos(d,'eq-pilot-v3')=0 then
  raise exception 'Expected migration 003 gateway.'; end if;
 if strpos(d,'eq_private.v7_paint_dispatch(')>0 then return; end if;
 for find,to_text in values
  ($a$'eq_v7_export','eq_v7_import')$a$,
   $b$'eq_v7_export','eq_v7_import','eq_v7_paint_state','eq_v7_paint_reserve','eq_v7_paint_finish','eq_v7_paint_image','eq_v7_paint_apply','eq_v7_paint_restore','eq_v7_paint_discard')$b$),
  ($a$return eq_private.v7_dispatch(p_action,p_args::jsonb);$a$,
   $b$if left(p_action,12)='eq_v7_paint_' then return eq_private.v7_paint_dispatch(p_action,p_args::jsonb);end if;
      return eq_private.v7_dispatch(p_action,p_args::jsonb);$b$)
 loop
  if array_length(string_to_array(d,find),1)<>2 then raise exception 'Unexpected gateway definition.';end if;
  d:=replace(d,find,to_text);
 end loop;
 execute d;
end $patch$;
do $$declare r name;begin for r in select role_name from pg_temp.v7p_temp_members loop
 execute format('revoke %I from current_user granted by current_user',r);end loop;end $$;
notify pgrst,'reload schema';
commit;
