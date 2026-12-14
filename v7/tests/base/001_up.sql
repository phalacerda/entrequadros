-- Migration 001. Run once, as the private project's migration administrator.
begin;

create role eq_pilot_rpc nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant eq_pilot_rpc to current_user;
create schema eq_private;
revoke all on schema eq_private from public, anon, authenticated, service_role;
grant usage on schema eq_private, auth to eq_pilot_rpc;
grant execute on function auth.uid() to eq_pilot_rpc;

create table eq_private.allowlist (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table eq_private.snapshots (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  version bigint not null check (version between 1 and 9007199254740991),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=8388608)
);
revoke all on all tables in schema eq_private from public, anon, authenticated, service_role;
alter table eq_private.allowlist enable row level security;
alter table eq_private.allowlist force row level security;
alter table eq_private.snapshots enable row level security;
alter table eq_private.snapshots force row level security;
grant select on eq_private.allowlist to eq_pilot_rpc;
grant select, insert on eq_private.snapshots to eq_pilot_rpc;
grant update (version,snapshot) on eq_private.snapshots to eq_pilot_rpc;

-- The non-login execution role owns only the public wrappers, never the storage.
create policy eq_operator_enrollment on eq_private.allowlist for all to current_user using (true) with check (true);
create policy eq_own_enrollment on eq_private.allowlist for select to eq_pilot_rpc
using (user_id=(select auth.uid()));
create policy eq_own_snapshot on eq_private.snapshots for all to eq_pilot_rpc
using (owner_id=(select auth.uid()) and exists (select 1 from eq_private.allowlist a where a.user_id=owner_id))
with check (owner_id=(select auth.uid()) and exists (select 1 from eq_private.allowlist a where a.user_id=owner_id));

create function eq_private.require(ok boolean, msg text) returns void
language plpgsql immutable set search_path=pg_catalog as $$
begin
  if ok is not true then raise exception using errcode='22023', message=msg; end if;
end $$;

create function eq_private.valid_id(j jsonb) returns boolean
language sql immutable set search_path=pg_catalog as $$
  select jsonb_typeof(j)='string' and (j#>>'{}') collate "C" ~ '^[A-Za-z0-9_-]{1,128}$'
    and (j#>>'{}') not in ('__proto__','prototype','constructor');
$$;
create function eq_private.valid_number(j jsonb, floor_value bigint) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$
declare n numeric;
begin
  if jsonb_typeof(j) is distinct from 'number' then return false; end if;
  n:=(j#>>'{}')::numeric;
  return trunc(n)=n and n between floor_value and 9007199254740991;
end $$;
create function eq_private.valid_text(j jsonb, lim integer, nonempty boolean default false) returns boolean
language sql immutable set search_path=pg_catalog as $$
  select jsonb_typeof(j)='string' and char_length(j#>>'{}')<=lim
    and (not nonempty or (j#>>'{}') ~ '[^[:space:]]');
$$;
create function eq_private.valid_day(j jsonb) returns boolean
language plpgsql stable set search_path=pg_catalog set datestyle='ISO, YMD' as $$
declare t text:=j#>>'{}';
begin
  if jsonb_typeof(j) is distinct from 'string' or t !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or left(t,4)='0000' then return false; end if;
  return to_char(t::date,'YYYY-MM-DD')=t;
exception when invalid_datetime_format or datetime_field_overflow then return false;
end $$;
create function eq_private.valid_instant(j jsonb) returns boolean
language plpgsql stable set search_path=pg_catalog set datestyle='ISO, YMD' as $$
declare t text:=j#>>'{}';
begin
  if jsonb_typeof(j) is distinct from 'string' or t !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])$' then return false; end if;
  perform t::timestamptz;
  return true;
exception when invalid_datetime_format or datetime_field_overflow or invalid_time_zone_displacement_value then return false;
end $$;
create function eq_private.has_shape(j jsonb, keys_allowed text[]) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$
begin
  if jsonb_typeof(j) is distinct from 'object' then return false; end if;
  return (j - keys_allowed)='{}'::jsonb;
end $$;
create function eq_private.array_size(j jsonb, max_size integer) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$
begin
  if jsonb_typeof(j) is distinct from 'array' then return false; end if;
  return jsonb_array_length(j)<=max_size;
end $$;

create function eq_private.validate_snapshot(s jsonb) returns void
language plpgsql stable set search_path=pg_catalog set datestyle='ISO, YMD' as $$
declare
  record_doc jsonb; sub jsonb; ch jsonb; k text; item_kind text;
  prior_day text; prior_state text; event_day text; state text;
  item_keys text[]:=array['id','boardId','type','title','rev','pinned','date','createdAt','updatedAt','subtasks','links'];
begin
  perform eq_private.require(s is not null and octet_length(s::text)<=8388608,'Snapshot exceeds 8 MiB or is missing.');
  perform eq_private.require(eq_private.has_shape(s,array['format','version','boards','items','routines','routineChecks'])
    and s->'format'='"entrequadros"'::jsonb and s->'version'='4'::jsonb,'Expected Entrequadros backup version 4.');
  perform eq_private.require(eq_private.array_size(s->'boards',128) and eq_private.array_size(s->'items',5000)
    and eq_private.array_size(s->'routines',1000) and eq_private.array_size(s->'routineChecks',20000),'Invalid collections or pilot collection limit exceeded.');

  for record_doc in select value from jsonb_array_elements(s->'boards') loop
    perform eq_private.require(eq_private.has_shape(record_doc,array['id','name','description','rev','order'])
      and eq_private.valid_id(record_doc->'id') and eq_private.valid_text(record_doc->'name',256,true)
      and eq_private.valid_text(coalesce(record_doc->'description','""'),8192)
      and eq_private.valid_number(coalesce(record_doc->'order','0'),0) and eq_private.valid_number(coalesce(record_doc->'rev','1'),1),'Invalid board.');
  end loop;
  perform eq_private.require(not exists(
    select 1 from jsonb_array_elements(s->'boards') b
    group by lower(regexp_replace(normalize(regexp_replace(b->>'name','^[[:space:]]+|[[:space:]]+$','','g'),NFD) collate "C", U&'[\0300-\036F]', '', 'g'))
    having count(*)>1
  ),'Duplicate board name.');

  for record_doc in select value from jsonb_array_elements(s->'items') loop
    item_kind:=record_doc->>'type';
    perform eq_private.require(item_kind in ('task','note','goal') and eq_private.valid_id(record_doc->'id') and eq_private.valid_id(record_doc->'boardId')
      and eq_private.valid_text(coalesce(record_doc->'title','""'),2048,item_kind<>'note')
      and eq_private.valid_number(coalesce(record_doc->'rev','1'),1) and jsonb_typeof(coalesce(record_doc->'pinned','false'))='boolean'
      and (not (record_doc?'date') or record_doc->'date'='""' or (item_kind<>'note' and eq_private.valid_day(record_doc->'date')))
      and (not (record_doc?'createdAt') or eq_private.valid_instant(record_doc->'createdAt'))
      and (not (record_doc?'updatedAt') or eq_private.valid_instant(record_doc->'updatedAt'))
      and eq_private.array_size(coalesce(record_doc->'links','[]'),128)
      and eq_private.array_size(coalesce(record_doc->'subtasks','[]'),case when item_kind='task' then 200 else 0 end),'Invalid item.');
    if item_kind='task' then
      perform eq_private.require(eq_private.has_shape(record_doc,item_keys||array['done'])
        and jsonb_typeof(coalesce(record_doc->'done','false'))='boolean','Invalid task.');
    elsif item_kind='note' then
      perform eq_private.require(eq_private.has_shape(record_doc,item_keys||array['body'])
        and eq_private.valid_text(coalesce(record_doc->'body','""'),524288)
        and (coalesce(record_doc->>'title','') ~ '[^[:space:]]' or coalesce(record_doc->>'body','') ~ '[^[:space:]]'),'Invalid note.');
    else
      perform eq_private.require(eq_private.has_shape(record_doc,item_keys||array['current','target','unit'])
        and eq_private.valid_text(record_doc->'unit',256,true) and eq_private.valid_number(record_doc->'current',0)
        and eq_private.valid_number(record_doc->'target',1),'Invalid goal.');
      perform eq_private.require((record_doc->>'current')::numeric <= (record_doc->>'target')::numeric,'Goal exceeds its target.');
    end if;
    for sub in select value from jsonb_array_elements(record_doc->'subtasks') loop
      perform eq_private.require(eq_private.has_shape(sub,array['id','title','done']) and eq_private.valid_id(sub->'id')
        and eq_private.valid_text(sub->'title',2048,true) and jsonb_typeof(coalesce(sub->'done','false'))='boolean','Invalid subtask.');
    end loop;
    perform eq_private.require(not exists(select 1 from jsonb_array_elements(record_doc->'subtasks') x group by x->>'id' having count(*)>1),'Duplicate subtask.');
    perform eq_private.require(not exists(select 1 from jsonb_array_elements(record_doc->'links') x where eq_private.valid_id(x) is not true)
      and not exists(select 1 from jsonb_array_elements(record_doc->'links') x group by x having count(*)>1),'Invalid or duplicate link.');
  end loop;

  for record_doc in select value from jsonb_array_elements(s->'routines') loop
    perform eq_private.require(eq_private.has_shape(record_doc,array['id','boardId','title','frequency','createdDay','changes','rev'])
      and eq_private.valid_id(record_doc->'id') and eq_private.valid_id(record_doc->'boardId') and eq_private.valid_text(record_doc->'title',2048,true)
      and record_doc->>'frequency' in ('daily','weekly','monthly') and eq_private.valid_day(record_doc->'createdDay')
      and eq_private.valid_number(coalesce(record_doc->'rev','1'),1) and eq_private.array_size(record_doc->'changes',512)
      and (record_doc->'changes'->0->>'state')='active' and record_doc->'changes'->0->'day'=record_doc->'createdDay','Invalid routine.');
    prior_day:=null; prior_state:=null;
    for ch in select value from jsonb_array_elements(record_doc->'changes') loop
      state:=ch->>'state';event_day:=ch->>'day';
      perform eq_private.require(eq_private.has_shape(ch,array['day','state']) and eq_private.valid_day(ch->'day')
        and state in ('active','paused','archived') and (prior_day is null or event_day>=prior_day)
        and (prior_state is null or (state<>prior_state and (state<>'paused' or prior_state='active'))),'Invalid routine transition.');
      prior_state:=state;prior_day:=event_day;
    end loop;
  end loop;

  for record_doc in select value from jsonb_array_elements(s->'routineChecks') loop
    perform eq_private.require(eq_private.has_shape(record_doc,array['id','routineId','day','cycle','rev'])
      and eq_private.valid_id(record_doc->'id') and eq_private.valid_id(record_doc->'routineId') and eq_private.valid_day(record_doc->'day')
      and eq_private.valid_day(record_doc->'cycle') and eq_private.valid_number(coalesce(record_doc->'rev','1'),1),'Invalid routine check.');
  end loop;

  perform eq_private.require(not exists (
    select 1 from unnest(array['boards','items','routines','routineChecks']) as t(kind)
    cross join lateral jsonb_array_elements(s->t.kind) x group by x->>'id' having count(*)>1
  ),'Duplicate identifier.');
  perform eq_private.require(not exists (
    with boards as (select b->>'id' id from jsonb_array_elements(s->'boards') b),
    owned as (select i->>'boardId' bid from jsonb_array_elements(s->'items') i
              union all select r->>'boardId' from jsonb_array_elements(s->'routines') r)
    select 1 from owned left join boards on boards.id=owned.bid where boards.id is null
  ),'Missing parent board.');
  perform eq_private.require(not exists (
    with items as (select i->>'id' id,i->>'boardId' bid,i->'links' links from jsonb_array_elements(s->'items') i),
    edges as (select i.id,i.bid,p.peer from items i cross join lateral jsonb_array_elements_text(i.links) p(peer))
    select 1 from edges e left join items p on e.peer=p.id
      where p.id is null or p.id=e.id or e.bid<>p.bid or (p.links ? e.id) is not true
  ),'Links must be reciprocal within one board.');
  perform eq_private.require(not exists (
    select 1 from jsonb_array_elements(s->'routineChecks') c group by c->>'routineId',c->>'cycle' having count(*)>1
  ),'Duplicate routine cycle.');

  -- Build active date ranges from events, instead of generating each elapsed day.
  perform eq_private.require(not exists (
    with routines as (select r->>'id' id,r->>'frequency' frequency,r->'changes' changes from jsonb_array_elements(s->'routines') r),
    events as (select r.id,e.value->>'state' state,(e.value->>'day')::date AS event_date,
           lead((e.value->>'day')::date) over(partition by r.id order by e.ord) next_day
      from routines r cross join lateral jsonb_array_elements(r.changes) with ordinality e(value,ord)),
    active as (select e.id,range_agg(daterange(e.event_date,e.next_day,'[]')) spans from events e where e.state='active' group by e.id),
    checks as (select c->>'routineId' rid,(c->>'day')::date AS event_date,(c->>'cycle')::date AS cycle_day from jsonb_array_elements(s->'routineChecks') c)
    select 1 from checks c left join routines r on r.id=c.rid left join active a on a.id=c.rid
    where r.id is null or (a.spans @> c.event_date) is not true or c.cycle_day<>case r.frequency
      when 'daily' then c.event_date when 'weekly' then date_trunc('week',c.event_date::timestamp)::date else date_trunc('month',c.event_date::timestamp)::date end
  ),'Missing routine, inactive day or invalid cycle.');
end $$;

create function public.eq_read() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); doc jsonb;
begin
  if uid is null or not exists(select 1 from eq_private.allowlist a where a.user_id=uid) then
    raise exception using errcode='42501',message='Access not granted.';
  end if;
  select jsonb_build_object('version',d.version,'snapshot',d.snapshot) into doc from eq_private.snapshots d where d.owner_id=uid;
  return coalesce(doc,'{"version":0,"snapshot":null}'::jsonb);
end $$;

-- Small, owner-scoped change probe. This statement never loads the JSON document.
create function public.eq_head() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); current_version bigint;
begin
  if uid is null or not exists(select 1 from eq_private.allowlist a where a.user_id=uid) then
    raise exception using errcode='42501',message='Access not granted.';
  end if;
  select d.version into current_version from eq_private.snapshots d where d.owner_id=uid;
  return jsonb_build_object('version',coalesce(current_version,0));
end $$;

create function public.eq_write(expected_version bigint, new_snapshot jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare uid uuid:=auth.uid(); saved_version bigint;
begin
  if uid is null or not exists(select 1 from eq_private.allowlist a where a.user_id=uid) then
    raise exception using errcode='42501',message='Access not granted.';
  end if;
  perform eq_private.require(expected_version between 0 and 9007199254740990,'Invalid expected version.');
  perform eq_private.validate_snapshot(new_snapshot);
  if expected_version=0 then
    insert into eq_private.snapshots(owner_id,version,snapshot) values(uid,1,new_snapshot)
      on conflict(owner_id) do nothing returning version into saved_version;
  else
    update eq_private.snapshots set version=version+1, snapshot=new_snapshot
      where owner_id=uid and version=expected_version returning version into saved_version;
  end if;
  if saved_version is null then raise exception using errcode='40001',message='Snapshot version changed.'; end if;
  return jsonb_build_object('version',saved_version);
end $$;

revoke all on all functions in schema eq_private from public, anon, authenticated, service_role;
grant execute on all functions in schema eq_private to eq_pilot_rpc;
grant create on schema public to eq_pilot_rpc;
alter function public.eq_read() owner to eq_pilot_rpc;
alter function public.eq_head() owner to eq_pilot_rpc;
alter function public.eq_write(bigint,jsonb) owner to eq_pilot_rpc;
revoke create on schema public from eq_pilot_rpc;
revoke all on function public.eq_read(),public.eq_head(),public.eq_write(bigint,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.eq_read(),public.eq_head(),public.eq_write(bigint,jsonb) to authenticated;
revoke eq_pilot_rpc from current_user;

commit;
