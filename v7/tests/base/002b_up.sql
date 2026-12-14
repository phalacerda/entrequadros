-- 002b UP: usar o sub da sessão PostgREST.
-- Executar integralmente como o administrador da 001/002.
begin;
set local search_path = pg_catalog;
select pg_advisory_xact_lock(174349,2);

create function eq_private.request_uid() returns uuid
language sql stable security invoker set search_path = '' as $$
  select case when claims->>'role' = 'authenticated'
                    and pg_catalog.pg_input_is_valid(claims->>'sub', 'pg_catalog.uuid')
              then (claims->>'sub')::pg_catalog.uuid end
    from (select nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::pg_catalog.jsonb as claims) s;
$$;
revoke all on function eq_private.request_uid() from public, anon, authenticated, service_role;
grant execute on function eq_private.request_uid() to eq_pilot_gate, eq_pilot_rpc;

-- Trabalhar apenas nas quatro RPCs conhecidas. Preservar OID, proprietário, ACL
-- e o código vigente de HMAC, sessão, CAS e validação; abortar em caso de divergência.
do $patch$
declare
  target regprocedure;
  owner_name name;
  definition text;
  temporary_membership boolean;
begin
  foreach target in array array[
    'public.eq_pilot_request(text,text,uuid,uuid,bigint,text)'::regprocedure,
    'public.eq_head()'::regprocedure, 'public.eq_read()'::regprocedure,
    'public.eq_write(bigint,jsonb)'::regprocedure
  ] loop
    select r.rolname, pg_get_functiondef(p.oid) into strict owner_name, definition
      from pg_proc p join pg_roles r on r.oid=p.proowner where p.oid=target and p.prosecdef;
    if owner_name <> (case when target='public.eq_pilot_request(text,text,uuid,uuid,bigint,text)'::regprocedure
                          then 'eq_pilot_gate'::name else 'eq_pilot_rpc'::name end)
       or array_length(string_to_array(definition, 'auth.uid()'),1) <> 2
       or strpos(definition, 'eq_private.request_uid()') <> 0 then
      raise exception 'Definição inesperada em %. Transação cancelada.', target;
    end if;
    temporary_membership := not pg_has_role(current_user,owner_name,'USAGE');
    if temporary_membership then
      if exists(select from pg_auth_members where roleid=owner_name::regrole
                  and member=current_user::regrole and grantor=current_user::regrole) then
        raise exception 'Filiação preexistente sem herança em %. Transação cancelada.', owner_name;
      end if;
      execute format('grant %I to current_user with inherit true',owner_name);
    end if;
    execute replace(definition, 'auth.uid()', 'eq_private.request_uid()');
    if temporary_membership then
      execute format('revoke %I from current_user granted by current_user',owner_name);
    end if;
  end loop;
end $patch$;

alter policy eq_own_enrollment on eq_private.allowlist using (user_id=(select eq_private.request_uid()));
alter policy eq_gate_own_enrollment on eq_private.allowlist using (user_id=(select eq_private.request_uid()));
alter policy eq_gate_add_self on eq_private.allowlist with check (user_id=(select eq_private.request_uid()));
alter policy eq_own_snapshot on eq_private.snapshots
  using (owner_id=(select eq_private.request_uid()) and exists(select 1 from eq_private.allowlist a where a.user_id=owner_id))
  with check (owner_id=(select eq_private.request_uid()) and exists(select 1 from eq_private.allowlist a where a.user_id=owner_id));

-- As duas views conservam o proprietário, as ACLs e a barreira da 002.
create or replace view eq_private.gate_google with (security_barrier=true) as
select count(*) filter(where i.provider='google')=1 and
       count(*) filter(where i.provider is null or i.provider not in ('google','email'))=0 as confirmed
  from auth.identities i where i.user_id=(select eq_private.request_uid());
create or replace view eq_private.gate_sessions with (security_barrier=true) as
select s.id,s.not_after from auth.sessions s where s.user_id=(select eq_private.request_uid());

commit;
