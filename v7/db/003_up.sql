-- Quadrinho: prerequisites 001, 002 and 002b. One transactional installation.
begin;
set local search_path = pg_catalog;
select pg_advisory_xact_lock(174349,2);
-- Same temporary membership discipline as 002b. Never remove existing membership.
create temporary table v7_temp_members(role_name name primary key) on commit drop;
do $$declare r name;begin
 foreach r in array array['eq_pilot_gate','eq_pilot_rpc'] loop
  if not pg_has_role(current_user,r,'USAGE') then
   if exists(select from pg_auth_members where roleid=r::regrole and member=current_user::regrole and grantor=current_user::regrole) then raise exception 'Unexpected membership'; end if;
   execute format('grant %I to current_user with inherit true',r);
   insert into pg_temp.v7_temp_members values(r);
  end if;
 end loop;
end $$;
create table if not exists eq_private.v7_settings (
 singleton boolean primary key check(singleton), enabled boolean not null, backup_key bytea not null check(octet_length(backup_key)=32)
);
insert into eq_private.v7_settings values(true,true,extensions.gen_random_bytes(32))
on conflict(singleton) do update set enabled=true;
revoke all on eq_private.v7_settings from public,anon,authenticated,service_role;
grant select on eq_private.v7_settings to eq_pilot_rpc;
grant usage on schema extensions to eq_pilot_rpc;
grant execute on function extensions.hmac(bytea,bytea,text) to eq_pilot_rpc;
create table if not exists eq_private.v7_accounts (
 owner uuid primary key references auth.users(id) on delete cascade, version bigint not null default 0 check(version>=0),
 paintings jsonb not null default '[]' check(jsonb_typeof(paintings)='array')
);
create table if not exists eq_private.v7_marks (
 owner uuid not null references eq_private.v7_accounts on delete cascade,kind text not null,src text not null,sub text not null,
 high bigint not null,unit text not null,retired boolean not null, primary key(owner,kind,src,sub)
);
create table if not exists eq_private.v7_ledger (
 owner uuid not null references eq_private.v7_accounts on delete cascade,id uuid not null,painting_id uuid not null,
 day date not null,at timestamptz not null,kind text not null check(kind in ('task','goal','routine')),
 source_id text not null,sub_id text,cycle text,board_id text,slot smallint not null check(slot in (1,2)),
 ordinal smallint not null check(ordinal between 1 and 16),
 primary key(owner,id),unique(owner,day,kind),unique(owner,day,slot),unique(owner,painting_id,ordinal)
);
create index if not exists v7_ledger_cursor on eq_private.v7_ledger(owner,at desc,id desc);
create table if not exists eq_private.v7_receipts (
 owner uuid not null references eq_private.v7_accounts on delete cascade,id uuid not null, action text not null,
 hash text not null,result jsonb not null, primary key(owner,id)
);
do $$declare t text;begin
 foreach t in array array['v7_accounts','v7_marks','v7_ledger','v7_receipts'] loop
  execute format('alter table eq_private.%I enable row level security',t);
  execute format('alter table eq_private.%I force row level security',t);
  execute format('drop policy if exists v7_own on eq_private.%I',t);
  execute format('create policy v7_own on eq_private.%I to eq_pilot_rpc using(owner=(select eq_private.request_uid())) with check(owner=(select eq_private.request_uid()))',t);
  execute format('revoke all on eq_private.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert on eq_private.%I to eq_pilot_rpc',t);
 end loop;
end $$;
alter table eq_private.v7_accounts add column if not exists last_import_signature text;
alter table eq_private.v7_accounts add column if not exists last_import_version bigint;
grant update(version,paintings,last_import_signature,last_import_version) on eq_private.v7_accounts to eq_pilot_rpc;
grant update(high,retired) on eq_private.v7_marks to eq_pilot_rpc;

create or replace function eq_private.v7_now() returns timestamptz
language sql volatile set search_path='' as $$select pg_catalog.clock_timestamp()$$;

-- Keys for subtasks include their parent. Check identity does not depend on the check row's UUID.
create or replace function eq_private.v7_sources(s jsonb)
returns table(kind text,src text,sub text,n bigint,unit text,board text,record_day text)
language sql immutable set search_path='' as $$
 with items as materialized(select x from jsonb_array_elements(s->'items') x),
 routines as materialized(select x->>'id' id,x->>'boardId' board,x->>'frequency' freq from jsonb_array_elements(s->'routines') x)
 select x->>'type',x->>'id','',case when x->>'type'='goal' then (x->>'current')::bigint else (coalesce(x->>'done','false')::boolean)::integer end,
 case when x->>'type'='goal' then lower(btrim(x->>'unit')) else '' end,x->>'boardId',null::text from items where x->>'type' in ('goal','task')
 union all select 'subtask',x->>'id',z->>'id',(coalesce(z->>'done','false')::boolean)::integer,'',x->>'boardId',null from items cross join lateral jsonb_array_elements(x->'subtasks') z where x->>'type'='task'
 union all select 'routine',id,'',0,freq,board,null from routines
 union all select 'check',r.id,c->>'cycle',1,'',r.board,c->>'day' from jsonb_array_elements(s->'routineChecks') c join routines r on r.id=c->>'routineId'
$$;
-- Normalize only the fields that a *named typed command* may change. Everything else must match.
create or replace function eq_private.v7_mask(s jsonb,commands jsonb) returns jsonb
language sql immutable set search_path='' as $$
 with cmds as materialized(select v from jsonb_array_elements(commands) v),
 items as (select i,seq,
   array(select v->>'kind' from cmds where v->>'id'=i->>'id' and v->>'kind' in ('task','subtask','goal')) kinds
   from jsonb_array_elements(s->'items') with ordinality x(i,seq)),
 masked as (select seq,case when cardinality(kinds)=0 then i else
    (i - array['rev','updatedAt'] -
      (case when 'task'=any(kinds) then array['done'] when 'goal'=any(kinds) then array['current'] else array[]::text[] end))
    || case when 'subtask'=any(kinds) then jsonb_build_object('subtasks',(select coalesce(jsonb_agg(
       case when exists(select 1 from cmds where v->>'kind'='subtask' and v->>'id'=i->>'id' and v->>'sub_id'=st->>'id') then st-'done' else st end
       order by pos),'[]'::jsonb) from jsonb_array_elements(i->'subtasks') with ordinality ss(st,pos))) else '{}'::jsonb end end value from items)
 select (s - array['items','routineChecks']) || jsonb_build_object('items',(select coalesce(jsonb_agg(value order by seq),'[]') from masked),
  'routineChecks',(select coalesce(jsonb_agg(c order by pos),'[]') from jsonb_array_elements(s->'routineChecks') with ordinality cc(c,pos)
   where not exists(select 1 from cmds where v->>'kind'='routine' and v->>'id'=c->>'routineId' and v->>'cycle'=c->>'cycle')))
$$;

create or replace function eq_private.v7_verify_commands(old_s jsonb,new_s jsonb,cmds jsonb) returns void
language plpgsql set search_path='' as $$
declare c jsonb; k text; seen jsonb:='[]';
begin
 perform eq_private.require(jsonb_typeof(cmds)='array','Invalid commands.');
 perform eq_private.require(jsonb_array_length(cmds) between 1 and 32,'Invalid commands.');
 for c in select value from jsonb_array_elements(cmds) loop
  k:=c->>'kind';
  perform eq_private.require(k in ('task','subtask','goal','routine') and eq_private.valid_id(c->'id') and
   eq_private.has_shape(c,case k when 'routine' then array['kind','id','cycle'] when 'subtask' then array['kind','id','sub_id'] else array['kind','id'] end)
   and not seen @> jsonb_build_array(c),'Invalid command.');
  if k='subtask' then perform eq_private.require(eq_private.valid_id(c->'sub_id'),'Invalid subtask.'); end if;
  if k='routine' then perform eq_private.require(eq_private.valid_day(c->'cycle'),'Invalid cycle.'); end if;
  perform eq_private.require(exists(select 1 from eq_private.v7_sources(old_s) s where s.src=c->>'id' and s.kind=k
     and s.sub=case when k='subtask' then c->>'sub_id' else '' end),'Missing command source.');
  seen:=seen||jsonb_build_array(c);
 end loop;
 perform eq_private.require(eq_private.v7_mask(old_s,cmds)=eq_private.v7_mask(new_s,cmds),'Unrelated changes in typed operation.');
 perform eq_private.require(not exists(select from jsonb_array_elements(old_s->'routineChecks') a
   join jsonb_array_elements(new_s->'routineChecks') b on a->>'routineId'=b->>'routineId' and a->>'cycle'=b->>'cycle' where a<>b),'Check replacement is not a command.');
end $$;
create or replace function eq_private.v7_observe(u uuid,old_s jsonb,new_s jsonb) returns void
language plpgsql set search_path='' as $$
begin
 update eq_private.v7_marks m set retired=true from eq_private.v7_sources(old_s) o
 where m.owner=u and (m.kind,m.src,m.sub)=(o.kind,o.src,o.sub) and not m.retired and o.kind<>'check'
 and not exists(select from eq_private.v7_sources(new_s) n where (n.kind,n.src,n.sub)=(o.kind,o.src,o.sub));
 insert into eq_private.v7_marks as m(owner,kind,src,sub,high,unit,retired)
 select u,kind,src,sub,n,unit,false from eq_private.v7_sources(new_s)
 on conflict(owner,kind,src,sub) do update set
 high=case when excluded.unit=m.unit then greatest(m.high,excluded.high) else m.high end,
 retired=m.retired or (m.kind='routine' and m.unit<>excluded.unit)
 where (excluded.unit=m.unit and excluded.high>m.high) or (m.kind='routine' and m.unit<>excluded.unit and not m.retired);
end $$;
create or replace function eq_private.v7_event(e eq_private.v7_ledger) returns jsonb
language sql stable set search_path='' as $$select to_jsonb(e)-array['owner','slot','ordinal']$$;
create or replace function eq_private.v7_award(u uuid,old_s jsonb,new_s jsonb,instant timestamptz,local_day date)
returns jsonb language plpgsql set search_path='' as $$
declare p jsonb; pts integer; used integer; candidate record; e eq_private.v7_ledger; result jsonb:='[]';
begin
 select paintings->0 into p from eq_private.v7_accounts where owner=u;
 pts:=(p->>'points')::integer;
 if pts is null or pts>=16 then return result; end if;
 select count(*) into used from eq_private.v7_ledger where owner=u and day=local_day;
 if used>=2 then return result; end if;
 for candidate in
 with old as materialized(select * from eq_private.v7_sources(old_s)), new as materialized(select * from eq_private.v7_sources(new_s))
 select n.*,case n.kind when 'check' then 'routine' when 'subtask' then 'task' else n.kind end family
 from new n left join old o using(kind,src,sub)
 left join eq_private.v7_marks m on m.owner=u and (m.kind,m.src,m.sub)=(n.kind,n.src,n.sub)
 where n.n>coalesce(o.n,0) and n.n>coalesce(m.high,0) and not coalesce(m.retired,false)
 and not exists(select from eq_private.v7_marks t where t.owner=u and t.src=n.src and t.sub='' and t.retired)
 and ((n.kind in ('task','subtask','goal') and o.src is not null and n.unit=o.unit and n.unit=m.unit)
   or (n.kind='check' and n.record_day=local_day::text and o.src is null and exists(
     select from jsonb_array_elements(old_s->'routines') r where r->>'id'=n.src
      and r->'changes'->-1->>'state'='active' and r->'changes'->-1->>'day'<=local_day::text)))
 order by case n.kind when 'task' then 0 when 'subtask' then 1 when 'check' then 2 else 3 end,
 n.src collate "C", n.sub collate "C"
 loop
  exit when used>=2 or pts>=16;
  if exists(select from eq_private.v7_ledger where owner=u and day=local_day and kind=candidate.family) then continue; end if;
  used:=used+1;pts:=pts+1;
  insert into eq_private.v7_ledger values(u,gen_random_uuid(),(p->>'id')::uuid,local_day,instant,candidate.family,candidate.src,
    case when candidate.kind='subtask' then candidate.sub end,case when candidate.kind='check' then candidate.sub end,candidate.board,used,pts)
    returning * into e;
  result:=result||jsonb_build_array(eq_private.v7_event(e));
 end loop;
 if jsonb_array_length(result)>0 then
  p:=p||jsonb_build_object('points',pts,'completed_at',case when pts=16 then instant end);
  update eq_private.v7_accounts set paintings=jsonb_set(paintings,'{0}',p) where owner=u;
 end if;
 return result;
end $$;

create or replace function eq_private.v7_payload(u uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('owner',u,'art_version',coalesce(a.version,0),'paintings',coalesce(a.paintings,'[]'),
 'events',coalesce((select jsonb_agg(eq_private.v7_event(e) order by e.at desc,e.id desc) from eq_private.v7_ledger e where e.owner=u),'[]'),
 'marks',coalesce((select jsonb_agg(to_jsonb(m)-'owner' order by m.kind collate "C",m.src collate "C",m.sub collate "C")
  from eq_private.v7_marks m where m.owner=u),'[]'),
 'receipts',coalesce((select jsonb_agg(to_jsonb(r)-'owner' order by id) from eq_private.v7_receipts r
  where r.owner=u and r.action<>'eq_v7_import'),'[]'))
 from (select 1) seed left join eq_private.v7_accounts a on a.owner=u
$$;
create or replace function eq_private.v7_backup_mac(payload jsonb) returns text language sql stable set search_path='' as $$
 select encode(extensions.hmac(convert_to('entrequadros/art-backup/1'||chr(10)||payload::text,'UTF8'),backup_key,'sha256'),'hex')
 from eq_private.v7_settings where singleton
$$;
create or replace function eq_private.v7_restore_art(u uuid,b jsonb,s jsonb) returns bigint language plpgsql set search_path='' as $$
declare p jsonb:=b->'payload'; v bigint; pic jsonb;
begin
 if octet_length(b::text)>8388608 then raise program_limit_exceeded using message='Backup exceeds 8 MiB.';end if;
 perform eq_private.require(eq_private.has_shape(b,array['format','version','payload','signature']) and b->>'format'='entrequadros-pinturas'
  and b->'version'='1' and p->>'owner'=u::text and length(b->>'signature')=64 and
  sha256(convert_to(b->>'signature','UTF8'))=sha256(convert_to(eq_private.v7_backup_mac(p),'UTF8')),'Incompatible painting backup.');
 select version,paintings into v,pic from eq_private.v7_accounts where owner=u;
 if p=eq_private.v7_payload(u) or exists(select from eq_private.v7_accounts a where a.owner=u
   and a.last_import_signature=b->>'signature' and a.last_import_version=v) then return v;end if;
 if pic<>'[]' or exists(select from eq_private.v7_marks where owner=u) or exists(select from eq_private.v7_ledger where owner=u)
 then raise serialization_failure using message='Painting collection already exists.';end if;
 -- A valid envelope is produced solely by v7_payload with a distinct DB key. Validate relational
 -- invariants again while restoring. Never replace an existing receipt for another operation.
 perform eq_private.require(jsonb_typeof(p->'paintings')='array' and jsonb_typeof(p->'events')='array'
  and jsonb_typeof(p->'marks')='array' and jsonb_typeof(p->'receipts')='array'
  and eq_private.valid_number(p->'art_version',0),'Incompatible painting backup.');
 if exists(select from jsonb_array_elements(p->'receipts') r join eq_private.v7_receipts x on x.owner=u and x.id=(r->>'id')::uuid
    where x.hash<>r->>'hash' or x.action<>r->>'action' or x.result<>r->'result') then
  raise serialization_failure using message='Conflicting operation history.';
 end if;
 insert into eq_private.v7_marks select u,r.kind,r.src,r.sub,r.high,r.unit,r.retired from jsonb_to_recordset(p->'marks') r(kind text,src text,sub text,high bigint,unit text,retired boolean);
 insert into eq_private.v7_ledger
 select u,e.id,e.painting_id,e.day,e.at,e.kind,e.source_id,e.sub_id,e.cycle,e.board_id,
 row_number() over(partition by day order by at,id),row_number() over(partition by painting_id order by at,id)
 from jsonb_to_recordset(p->'events') e(id uuid,painting_id uuid,day date,at timestamptz,kind text,source_id text,sub_id text,cycle text,board_id text);
 perform eq_private.require(not exists(select from eq_private.v7_ledger e where e.owner=u and not exists(
  select from jsonb_array_elements(p->'paintings') x where x->>'id'=e.painting_id::text)) and
  not exists(select from jsonb_array_elements(p->'paintings') x where (x->>'points')::int<>(select count(*) from eq_private.v7_ledger e where e.owner=u and e.painting_id::text=x->>'id')),'Inconsistent painting history.');
 insert into eq_private.v7_receipts select u,r.id,r.action,r.hash,r.result from jsonb_to_recordset(p->'receipts') r(id uuid,action text,hash text,result jsonb)
 on conflict(owner,id) do nothing;
 update eq_private.v7_accounts set paintings=p->'paintings',version=greatest(version+1,(p->>'art_version')::bigint) where owner=u returning version into v;
 if p->'paintings'<>'[]' then
  update eq_private.v7_marks m set retired=true where m.owner=u and m.kind<>'check' and not m.retired and not exists(
    select from eq_private.v7_sources(s) n where (n.kind,n.src,n.sub)=(m.kind,m.src,m.sub));
  perform eq_private.v7_observe(u,null,s);
 end if;
 update eq_private.v7_accounts set last_import_signature=b->>'signature',last_import_version=v where owner=u;
 return v;
end $$;

-- Private planning index. Build every level explicitly; note rows never enter the result.
create or replace function eq_private.v7_index(s jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select case when s is null then null else jsonb_build_object(
 'boards',(select coalesce(jsonb_agg(jsonb_build_object('id',b->'id','name',b->'name') order by n),'[]')
   from jsonb_array_elements(s->'boards') with ordinality q(b,n)),
 'items',(select coalesce(jsonb_agg(jsonb_build_object('id',i->'id','type',i->'type','boardId',i->'boardId','title',i->'title') ||
   case when i->>'type'='goal' then jsonb_build_object('current',i->'current','target',i->'target') else
   jsonb_build_object('date',coalesce(i->>'date',''),'done',coalesce(i->'done','false'),'subtasks',(select coalesce(jsonb_agg(jsonb_build_object('id',st->'id','title',st->'title','done',coalesce(st->'done','false')) order by m),'[]')
    from jsonb_array_elements(i->'subtasks') with ordinality z(st,m))) end order by n),'[]')
   from jsonb_array_elements(s->'items') with ordinality q(i,n) where i->>'type' in ('task','goal')),
 'routines',(select coalesce(jsonb_agg(jsonb_build_object('id',r->'id','boardId',r->'boardId','title',r->'title','frequency',r->'frequency','createdDay',r->'createdDay',
   'changes',(select coalesce(jsonb_agg(jsonb_build_object('day',e->'day','state',e->'state') order by m),'[]')
    from jsonb_array_elements(r->'changes') with ordinality x(e,m))) order by n),'[]')
   from jsonb_array_elements(s->'routines') with ordinality q(r,n)),
 'routineChecks',(select coalesce(jsonb_agg(jsonb_build_object('routineId',c->'routineId','cycle',c->'cycle') order by n),'[]')
   from jsonb_array_elements(s->'routineChecks') with ordinality q(c,n))) end
$$;
create or replace function eq_private.v7_state(u uuid,args jsonb,local_day date) returns jsonb language plpgsql set search_path='' as $$
declare v bigint; pics jsonb; s jsonb; cursor_id uuid; cursor_at timestamptz; items jsonb; next_id uuid; used integer;
begin
 select version,paintings into v,pics from eq_private.v7_accounts where owner=u;
 if args='{"index":true}'::jsonb then
  select snapshot,version into s,v from eq_private.snapshots where owner_id=u;
  return jsonb_build_object('version',coalesce(v,0),'snapshot',eq_private.v7_index(s));
 end if;
 if args='{"clock":true}'::jsonb then return jsonb_build_object('art_version',coalesce(v,0),'today',local_day);end if;
 perform eq_private.require(eq_private.has_shape(args,array['before']),'Invalid pagination.');
 if args?'before' then
  perform eq_private.require(pg_input_is_valid(args->>'before','uuid'),'Invalid cursor.');
  cursor_id:=(args->>'before')::uuid;
  select at into cursor_at from eq_private.v7_ledger where owner=u and id=cursor_id;
  perform eq_private.require(cursor_at is not null,'Invalid cursor.');
 end if;
 select count(*) into used from eq_private.v7_ledger where owner=u and day=local_day;
 if coalesce(pics,'[]')<>'[]' then
  select snapshot into s from eq_private.snapshots where owner_id=u;
 end if;
 with page as materialized(select e from eq_private.v7_ledger e where e.owner=u and
   (cursor_id is null or (e.at,e.id)<(cursor_at,cursor_id)) order by e.at desc,e.id desc limit 33),
 ranked as(select e,row_number() over(order by (e).at desc,(e).id desc) n from page),
 source as materialized(select * from eq_private.v7_sources(s)),
 resolved as(select r.e,r.n,ss.board from ranked r left join source ss on ss.src=(r.e).source_id
  and ss.kind=case when (r.e).sub_id is not null then 'subtask' else (r.e).kind end and ss.sub=coalesce((r.e).sub_id,'')
  and not exists(select from eq_private.v7_marks m where m.owner=u and m.src=ss.src and m.retired and (m.sub='' or (m.kind=ss.kind and m.sub=ss.sub))))
 select coalesce(jsonb_agg(eq_private.v7_event(e)||jsonb_build_object('board_id',board) order by n) filter(where n<=32),'[]'),
  case when count(*)>32 then (array_agg((e).id order by n))[32] end into items,next_id from resolved;
 return jsonb_build_object('art_version',coalesce(v,0),'today',local_day,'paintings',coalesce(pics,'[]'),
   'events',items,'today_count',used,'next_before',next_id);
end $$;
create or replace function eq_private.v7_dispatch(action text,args jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set timezone='UTC' as $$
declare
 u uuid:=eq_private.request_uid(); instant timestamptz; local_day date; v bigint; pics jsonb; p jsonb; op uuid;
 prior eq_private.v7_receipts; sig text; snap jsonb; incoming jsonb; expected bigint; actual bigint; result jsonb;
 credited jsonb:='[]'; title text; id uuid; allowed text[]; changed boolean;
begin
 if u is null or not exists(select from eq_private.allowlist where user_id=u) then raise insufficient_privilege using message='Access not granted.';end if;
 if action<>'eq_write' and not exists(select from eq_private.v7_settings where singleton and enabled) then
  raise insufficient_privilege using message='Access not granted.';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,773003));
 instant:=eq_private.v7_now();local_day:=(instant at time zone 'America/Sao_Paulo')::date;
 if action='eq_v7_state' then return eq_private.v7_state(u,args,local_day);end if;
 if action='eq_v7_export' then
  perform eq_private.require(args='{}','Invalid export.');p:=eq_private.v7_payload(u);
  result:=jsonb_build_object('format','entrequadros-pinturas','version',1,'payload',p,'signature',eq_private.v7_backup_mac(p));
  if octet_length(result::text)>8388608 then raise program_limit_exceeded using message='Backup exceeds 8 MiB.';end if;
  return result;
 end if;
 if action='eq_write' then
  select version,paintings into v,pics from eq_private.v7_accounts where owner=u;
 else
  allowed:=case action when 'eq_v7_art' then array['operation_id','expected_art_version','kind','title','palette']
    when 'eq_v7_commit' then array['operation_id','expected_version','commands','new_snapshot']
    when 'eq_v7_restore' then array['operation_id','expected_version','new_snapshot']
    when 'eq_v7_import' then array['operation_id','expected_art_version','backup'] end;
  perform eq_private.require(allowed is not null and eq_private.has_shape(args,allowed) and args ?& allowed
    and pg_input_is_valid(args->>'operation_id','uuid'),'Invalid operation.');
  op:=(args->>'operation_id')::uuid;sig:=encode(sha256(convert_to(args::text,'UTF8')),'hex');
  select * into prior from eq_private.v7_receipts r where r.owner=u and r.id=op;
  if found then
   if prior.hash<>sig or prior.action<>action then raise serialization_failure using message='Operation changed.';end if;
   return prior.result;
  end if;
  insert into eq_private.v7_accounts(owner) values(u) on conflict do nothing;
  select version,paintings into strict v,pics from eq_private.v7_accounts where owner=u;
 end if;
 select version,snapshot into actual,snap from eq_private.snapshots where owner_id=u;actual:=coalesce(actual,0);
 if action in ('eq_v7_art','eq_v7_import') then
  perform eq_private.require(eq_private.valid_number(args->'expected_art_version',0),'Invalid expected art version.');
  if v<>(args->>'expected_art_version')::bigint then raise serialization_failure using message='Painting version changed.';end if;
  if action='eq_v7_import' then
   v:=eq_private.v7_restore_art(u,args->'backup',snap);result:=jsonb_build_object('art_version',v);
  else
   title:=btrim(args->>'title');
   perform eq_private.require(jsonb_typeof(args->'title')='string' and char_length(title) between 1 and 120
     and title ~ '[^[:space:]]' and args->>'kind' in ('start','rename') and args->>'palette' in ('musgo','argila','ardosia'),'Invalid painting.');
   if args->>'kind'='start' then
    if pics<>'[]' and (pics->0->>'points')::int<>16 then raise serialization_failure using message='Painting already in progress.'; end if;
    if pics='[]' then perform eq_private.v7_observe(u,null,snap); end if;
    id:=gen_random_uuid();p:=jsonb_build_object('id',id,'title',title,'palette',args->>'palette','points',0,'started_at',instant,'completed_at',null);
    pics:=jsonb_build_array(p)||pics;
   else
    p:=pics->0;
    perform eq_private.require(p is not null and args->>'palette'=p->>'palette','Invalid painting.');
    id:=(p->>'id')::uuid;pics:=jsonb_set(pics,'{0}',p||jsonb_build_object('title',title));
   end if;
   update eq_private.v7_accounts set paintings=pics,version=version+1 where owner=u returning version into v;
   result:=jsonb_build_object('art_version',v,'painting_id',id);
  end if;
 else
  perform eq_private.require(eq_private.valid_number(args->'expected_version',0),'Invalid expected version.');
  expected:=(args->>'expected_version')::bigint;
  if expected<>actual then raise serialization_failure using message='Snapshot version changed.';end if;
  incoming:=args->'new_snapshot';
  -- put performs the mature 001 validator and CAS. A later rejection rolls it back.
  result:=public.eq_write(expected,incoming);
  if action='eq_v7_commit' then
   perform eq_private.v7_verify_commands(snap,incoming,args->'commands');
   if pics<>'[]' then credited:=eq_private.v7_award(u,snap,incoming,instant,local_day);end if;
  end if;
  if pics<>'[]' then
   perform eq_private.v7_observe(u,snap,incoming);
   update eq_private.v7_accounts set version=version+1 where owner=u returning version into v;
  end if;
  if action='eq_write' then return result;end if;
  result:=result||jsonb_build_object('art_version',coalesce(v,0),'credited',credited,'operation_id',op);
 end if;
 insert into eq_private.v7_receipts(owner,id,action,hash,result) values(u,op,action,sig,result);
 return result;
end $$;
grant create on schema eq_private to eq_pilot_rpc;
alter function eq_private.v7_dispatch(text,jsonb) owner to eq_pilot_rpc;
revoke create on schema eq_private from eq_pilot_rpc;
do $$declare x regprocedure;begin
 for x in select oid::regprocedure from pg_proc where pronamespace='eq_private'::regnamespace
   and left(proname,3)='v7_' loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',x);
  execute format('grant execute on function %s to eq_pilot_rpc',x);
 end loop;
end $$;
grant execute on function eq_private.v7_dispatch(text,jsonb) to eq_pilot_gate;
-- Extend the exact installed 002b verifier and preserve OID, owner and existing ACL.
-- Abort on unknown paths or migration drift. No browser-visible second admission function.
do $patch$
declare target regprocedure:='public.eq_pilot_request(text,text,uuid,uuid,bigint,text)'::regprocedure;
 d text;find text;to_text text; owner_name text;
begin
 select pg_get_functiondef(target),pg_get_userbyid(proowner) into d,owner_name from pg_proc where oid=target;
 if owner_name<>'eq_pilot_gate' or strpos(d,'eq_private.request_uid()')=0 then raise exception 'Expected migration 002b.'; end if;
 if strpos(d,'eq_private.v7_dispatch(')>0 then
  if strpos(d,'eq-pilot-v3')=0 then raise exception 'Unexpected gateway definition.';end if;
  return;
 end if;
 for find,to_text in values
  ($a$p_action in ('eq_read','eq_head','eq_write')$a$,$b$p_action in ('eq_read','eq_head','eq_write','eq_v7_state','eq_v7_art','eq_v7_commit','eq_v7_restore','eq_v7_export','eq_v7_import')$b$),
  ($a$(p_action='eq_write' or p_args='{}')$a$,$b$(p_action not in ('eq_head','eq_read') or p_args='{}')$b$),
  ($a$chr(10),'eq-pilot-v2','entreqfixture00000000'$a$,$b$chr(10),case when left(p_action,6)='eq_v7_' then 'eq-pilot-v3' else 'eq-pilot-v2' end,'entreqfixture00000000'$b$),
  ($a$when 'eq_write' then return public.eq_write((args->>'expected_version')::bigint,args->'new_snapshot');$a$,
   $b$when 'eq_write' then return eq_private.v7_dispatch(p_action,args);
    else
      if p_args is not json object with unique keys then raise invalid_parameter_value using message='Invalid request.';end if;
      return eq_private.v7_dispatch(p_action,p_args::jsonb);$b$)
 loop
  if array_length(string_to_array(d,find),1)<>2 then raise exception 'Unexpected gateway definition.';end if;
  d:=replace(d,find,to_text);
 end loop;
 execute d;
end $patch$;
do $$declare r name;begin for r in select role_name from pg_temp.v7_temp_members loop
 execute format('revoke %I from current_user granted by current_user',r);end loop;end $$;
notify pgrst,'reload schema';
commit;
