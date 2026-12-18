-- Após 006. Primeiro acesso e reinício atômicos.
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
-- Preserva OIDs, donos e ACLs. Recusa definições diferentes das revisadas.
do $patch$
declare target regprocedure:='public.eq_pilot_request(text,text,uuid,uuid,bigint,text)'::regprocedure;
 d text; needle text:=$a$'eq_v7_import','eq_v7_paint_state'$a$; replacement text:=$b$'eq_v7_import','eq_v7_onboard','eq_v7_reset','eq_v7_paint_state'$b$;
begin
 if (select md5(prosrc) from pg_proc where oid='eq_private.v7_dispatch(text,jsonb)'::regprocedure)
    not in ('d7305c52e739b4307781392b3ef363bd','509683e053662dec75b989cdb28ea0ac','583c5a711c53342f6ee89b8947be4658') or
    (select md5(prosrc) from pg_proc where oid='eq_private.v7_payload(uuid)'::regprocedure)
    not in ('5e2c6000bf49e3c91c6e7fc25c4fd935','32c5bffb5ef5923ebb0aa5d0da09be4d') then
  raise exception 'Unexpected v7 definitions.';
 end if;
 select pg_get_functiondef(target) into strict d from pg_proc where oid=target and pg_get_userbyid(proowner)='eq_pilot_gate';
 if strpos(d,'eq_private.v7_paint_dispatch(')=0 or strpos(d,'eq-pilot-v3')=0 then raise exception 'Unexpected gateway.';end if;
 if strpos(d,replacement)>0 then return;end if;
 if array_length(string_to_array(d,needle),1)<>2 then raise exception 'Unexpected gateway actions.';end if;
 execute replace(d,needle,replacement);
end $patch$;
drop policy if exists v7_hide_007_receipts on eq_private.v7_receipts;
alter table eq_private.v7_accounts add column if not exists snapshot_floor bigint not null default 0 check(snapshot_floor>=0);
grant update(snapshot_floor) on eq_private.v7_accounts to eq_pilot_rpc;
grant delete on eq_private.snapshots,eq_private.v7_marks,eq_private.v7_ledger,
 eq_private.v7_receipts,eq_private.v7_paint_receipts to eq_pilot_rpc;

create or replace function eq_private.v7_payload(u uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('owner',u,'art_version',coalesce(a.version,0),'paintings',coalesce(a.paintings,'[]'),
 'events',coalesce((select jsonb_agg(eq_private.v7_event(e) order by e.at desc,e.id desc) from eq_private.v7_ledger e where e.owner=u),'[]'),
 'marks',coalesce((select jsonb_agg(to_jsonb(m)-'owner' order by m.kind collate "C",m.src collate "C",m.sub collate "C")
  from eq_private.v7_marks m where m.owner=u),'[]'),
 'receipts',coalesce((select jsonb_agg(to_jsonb(r)-'owner' order by id) from eq_private.v7_receipts r
  where r.owner=u and r.action not in ('eq_v7_import','eq_v7_onboard','eq_v7_reset')),'[]'))
 from (select 1) seed left join eq_private.v7_accounts a on a.owner=u
$$;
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
    when 'eq_v7_onboard' then array['operation_id','new_snapshot','painting']
    when 'eq_v7_reset' then array['operation_id','expected_version','expected_art_version']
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
 if action='eq_v7_onboard' then
  if actual<>0 then raise serialization_failure using message='Account already started.';end if;
  incoming:=args->'new_snapshot';
  perform eq_private.validate_snapshot(incoming);
  perform eq_private.require(jsonb_array_length(incoming->'boards')>=1,'Missing board.');
  p:=args->'painting';title:=btrim(p->>'title');
  perform eq_private.require(eq_private.has_shape(p,array['title','palette'])
    and jsonb_typeof(p->'title')='string' and char_length(title) between 1 and 120 and title ~ '[^[:space:]]'
    and p->>'palette' in ('musgo','argila','ardosia'),'Invalid painting.');
  insert into eq_private.snapshots(owner_id,version,snapshot)
   select u,greatest(1,a.snapshot_floor+1),incoming from eq_private.v7_accounts a where a.owner=u
   returning version into actual;
  -- A restauração de pinturas é independente da cópia do caderno.
  if pics='[]' or (pics->0->>'points')::int=16 then
   id:=gen_random_uuid();
   p:=jsonb_build_object('id',id,'title',title,'palette',p->>'palette','points',0,'started_at',instant,'completed_at',null);
   pics:=jsonb_build_array(p)||pics;
  else
   id:=(pics->0->>'id')::uuid;
  end if;
  update eq_private.v7_accounts set paintings=pics,version=version+1 where owner=u returning version into v;
  perform eq_private.v7_observe(u,null,incoming);
  result:=jsonb_build_object('version',actual,'art_version',v,'painting_id',id,'operation_id',op);
 elsif action='eq_v7_reset' then
  perform pg_advisory_xact_lock(hashtextextended(u::text,773005));
  perform eq_private.require(eq_private.valid_number(args->'expected_version',0)
    and eq_private.valid_number(args->'expected_art_version',0),'Invalid versions.');
  if actual<>(args->>'expected_version')::bigint or v<>(args->>'expected_art_version')::bigint then
   raise serialization_failure using message='Account changed.';
  end if;
  update eq_private.v7_accounts set snapshot_floor=greatest(snapshot_floor,actual),paintings='[]',
    last_import_signature=null,last_import_version=null,version=version+1 where owner=u returning version into v;
  delete from eq_private.snapshots where owner_id=u;
  delete from eq_private.v7_marks where owner=u;
  delete from eq_private.v7_ledger where owner=u;
  delete from eq_private.v7_receipts where owner=u;
  delete from eq_private.v7_paint_applied where owner=u;
  delete from eq_private.v7_paint_receipts where owner=u;
  update eq_private.v7_paint_accounts set version=version+1 where owner=u;
  -- Cada reserva continua contando no dia original, inclusive se a resposta chegar depois.
  update eq_private.v7_paint_requests set image=null,finished_at=coalesce(finished_at,instant),
    status=case when status='generating' then 'abandoned'
                when status in ('ready','refused','failed') then 'discarded' else status end
    where owner=u;
  result:=jsonb_build_object('version',0,'art_version',v,'operation_id',op);
 elsif action in ('eq_v7_art','eq_v7_import') then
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
  -- Um cliente anterior à 007 não pode recriar a versão 1 depois de um reinício.
  if actual=0 and exists(select from eq_private.v7_accounts where owner=u and snapshot_floor>0) then
   raise serialization_failure using message='Onboarding required.';
  end if;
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
do $$declare r name;begin for r in select role_name from pg_temp.v7p_temp_members loop
 execute format('revoke %I from current_user granted by current_user',r);end loop;end $$;
notify pgrst,'reload schema';
commit;
