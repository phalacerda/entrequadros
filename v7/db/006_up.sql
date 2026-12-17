-- Após 005. Tema obrigatório na obra, opcional na capa. Motivo só no histórico.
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
 if to_regprocedure('eq_private.v7_paint_dispatch(text,jsonb)') is null then raise exception 'Expected migration 005.'; end if;
 if to_regcollation('pg_catalog."und-x-icu"') is null then raise exception 'Expected ICU root collation (und-x-icu).'; end if;
end $$;

create or replace function eq_private.v7_paint_dispatch(action text,args jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set timezone='UTC' as $$
declare
 u uuid:=eq_private.request_uid(); s eq_private.v7_paint_settings; instant timestamptz; local_day date;
 r eq_private.v7_paint_requests; rid uuid; h text; op uuid; prior eq_private.v7_paint_receipts; v bigint;
 result jsonb; img bytea; n_used integer; subject text; kind text; target text; was_applied boolean;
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
   and args->>'prompt_version' in ('eq-pintura-v1','eq-pintura-v2')
   and jsonb_typeof(args->'choice')='object','Invalid paint request.');
  rid:=(args->>'request_id')::uuid;
  select * into r from eq_private.v7_paint_requests where owner=u and id=rid;
  -- Só uma repetição idêntica pode usar a escolha antiga. Reconstitua o motivo
  -- salvo quando um cliente v2 consultar o mesmo pedido sem esse campo.
  if r.prompt_version='eq-pintura-v1' and args->>'prompt_version'='eq-pintura-v2' then
   args:=jsonb_set(args,'{prompt_version}',to_jsonb(r.prompt_version));
   if not (args->'choice' ? 'motif') then
    args:=jsonb_set(args,'{choice,motif}',r.choice->'motif');
   end if;
  end if;
  if r.id is null or r.prompt_version<>'eq-pintura-v1' then
   perform eq_private.require(args->>'prompt_version'='eq-pintura-v2'
    and (eq_private.v7_paint_exact(args->'choice',array['palette','intensity'])
      or (eq_private.v7_paint_exact(args->'choice',array['palette','intensity','subject'])
        and jsonb_typeof(args#>'{choice,subject}')='string'))
    and args#>>'{choice,palette}' in ('musgo','argila','ardosia')
    and args#>>'{choice,intensity}' in ('suave','equilibrada','marcante'),'Invalid paint request.');
   subject:=btrim(coalesce(args#>>'{choice,subject}',''));
   perform eq_private.require(subject !~ U&'[[:cntrl:]\007F-\009F\2028\2029]'
    and ((subject='' and args->>'target_kind'='board')
      or (char_length(subject) between 1 and 80 and subject collate pg_catalog."und-x-icu" ~ '[[:alnum:]]')),
    'Invalid paint subject.');
   args:=case when subject='' then args #- '{choice,subject}'
     else jsonb_set(args,'{choice,subject}',to_jsonb(subject)) end;
  end if;
  h:=encode(sha256(convert_to(args::text,'UTF8')),'hex');
  if r.id is not null then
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
  result:=jsonb_build_object('fresh',true,'request',eq_private.v7_paint_public(r,s.stale_seconds,instant,false));
  -- Somente a reserva nova da capa recebe o nome. Não o gravamos no pedido.
  if r.target_kind='board' and not (r.choice ? 'subject') then
   result:=result || jsonb_build_object('board_name',(
    select left(btrim(b->>'name'),80)
    from eq_private.snapshots snap,
     jsonb_array_elements(case when jsonb_typeof(snap.snapshot->'boards')='array' then snap.snapshot->'boards' else '[]' end) b
    where snap.owner_id=u and b->>'id'=r.target_id and jsonb_typeof(b->'name')='string' limit 1));
  end if;
  return result;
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

grant create on schema eq_private to eq_pilot_rpc;
alter function eq_private.v7_paint_dispatch(text,jsonb) owner to eq_pilot_rpc;
revoke create on schema eq_private from eq_pilot_rpc;
revoke all on function eq_private.v7_paint_dispatch(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function eq_private.v7_paint_dispatch(text,jsonb) to eq_pilot_rpc,eq_pilot_gate;

do $$declare r name;begin for r in select role_name from pg_temp.v7p_temp_members loop
 execute format('revoke %I from current_user granted by current_user',r);end loop;end $$;
notify pgrst,'reload schema';
commit;
