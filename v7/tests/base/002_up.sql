-- Prerequisite: 001 and extensions.hmac(bytea,bytea,text). No key in migration.
begin;
select pg_advisory_xact_lock(174349,2);
create role eq_pilot_gate nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant eq_pilot_rpc, eq_pilot_gate to current_user;
revoke all on function public.eq_head(),public.eq_read(),public.eq_write(bigint,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.eq_head(),public.eq_read(),public.eq_write(bigint,jsonb) to eq_pilot_gate;
grant usage on schema auth,eq_private,extensions to eq_pilot_gate;
grant execute on function auth.uid(),extensions.hmac(bytea,bytea,text) to eq_pilot_gate;

-- Kept through a 002 downgrade. Fresh installs remain closed until configured.
create table if not exists eq_private.gate_config(
  singleton boolean primary key check(singleton), paused boolean not null default true,
  secret text check(secret collate "C" ~ '^[A-Za-z0-9_-]{43}$' and length(secret)=43)
);
insert into eq_private.gate_config(singleton) values(true) on conflict do nothing;
create table if not exists eq_private.gate_denied(user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists eq_private.gate_automatic(user_id uuid primary key references auth.users(id) on delete cascade);
revoke all on eq_private.gate_config,eq_private.gate_denied,eq_private.gate_automatic from public,anon,authenticated,service_role;
grant select on eq_private.gate_config,eq_private.gate_denied,eq_private.allowlist to eq_pilot_gate;
grant insert(user_id) on eq_private.gate_automatic,eq_private.allowlist to eq_pilot_gate;
create policy eq_gate_own_enrollment on eq_private.allowlist for select to eq_pilot_gate using (user_id=(select auth.uid()));
create policy eq_gate_add_self on eq_private.allowlist for insert to eq_pilot_gate with check (user_id=(select auth.uid()));

-- The views expose only this subject's provider predicate and active-session metadata.
-- Their owner must be able to see managed auth records. The RPC owns neither view and
-- receives no grants on auth.users, auth.identities, auth.sessions or any token columns.
create view eq_private.gate_google with (security_barrier=true) as
select count(*) filter(where i.provider='google')=1 and
       count(*) filter(where i.provider is null or i.provider not in ('google','email'))=0 as confirmed
from auth.identities i where i.user_id=(select auth.uid());
create view eq_private.gate_sessions with (security_barrier=true) as
select s.id,s.not_after from auth.sessions s where s.user_id=(select auth.uid());
revoke all on eq_private.gate_google,eq_private.gate_sessions from public,anon,authenticated,service_role;
grant select on eq_private.gate_google,eq_private.gate_sessions to eq_pilot_gate;

-- A committed pause/revocation/key change is visible to the next gateway call.
create function eq_private.gate_control_lock() returns trigger
language plpgsql set search_path='' as $$
begin perform pg_catalog.pg_advisory_xact_lock(174349,2); return null; end $$;
revoke all on function eq_private.gate_control_lock() from public,anon,authenticated,service_role;
create trigger eq_gate_control before insert or update or delete or truncate on eq_private.gate_config
  for each statement execute function eq_private.gate_control_lock();
create trigger eq_gate_deny before insert or update or delete or truncate on eq_private.gate_denied
  for each statement execute function eq_private.gate_control_lock();

create function public.eq_pilot_request(p_action text,p_args text,p_uid uuid,p_session uuid,p_exp bigint,p_sig text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  claims jsonb;
  now_s bigint;
  key_text text;
  paused_new boolean;
  enrolled uuid;
  message text;
  expected_mac bytea;
  args jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock_shared(174349,2);
  now_s:=floor(extract(epoch from clock_timestamp()));
  claims:=nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  if (p_uid=auth.uid() and claims->>'role'='authenticated' and claims->>'sub'=p_uid::text and
      claims->>'session_id'=p_session::text and jsonb_typeof(claims->'exp')='number' and
      (claims->>'exp') ~ '^[0-9]{1,12}$' and (claims->>'exp')::numeric>now_s and
      p_action in ('eq_read','eq_head','eq_write') and p_exp>now_s and p_exp<=now_s+30 and
      p_sig collate "C" ~ '^[0-9a-f]{64}$' and length(p_sig)=64 and
      p_args is not null and octet_length(p_args)<=12582912 and
      (p_action='eq_write' or p_args='{}') and jsonb_typeof(claims->'amr')='array') is not true then
    raise insufficient_privilege using message='Access not granted.';
  end if;
  if not exists(select 1 from jsonb_array_elements(claims->'amr') m where m->>'method'='oauth')
     or exists(select 1 from jsonb_array_elements(claims->'amr') m
         where (m->>'method' in ('oauth','totp','webauthn','mfa/totp','mfa/webauthn')) is not true)
     or not exists(select 1 from eq_private.gate_google where confirmed)
     or not exists(select 1 from eq_private.gate_sessions s where s.id=p_session and (s.not_after is null or s.not_after>clock_timestamp()))
     or exists(select 1 from eq_private.gate_denied d where d.user_id=p_uid) then
    raise insufficient_privilege using message='Access not granted.';
  end if;
  select c.secret,c.paused into key_text,paused_new from eq_private.gate_config c where singleton;
  if key_text is null then raise insufficient_privilege using message='Access not granted.'; end if;
  message:=concat_ws(chr(10),'eq-pilot-v2','entreqfixture00000000',p_uid::text,p_session::text,
    p_action,p_exp::text,encode(sha256(convert_to(p_args,'UTF8')),'hex'));
  expected_mac:=extensions.hmac(convert_to(message,'UTF8'),convert_to(key_text,'UTF8'),'sha256');
  -- Compare blinded digests, not a prefix of the supplied MAC.
  if sha256(expected_mac)<>sha256(decode(p_sig,'hex')) then
    raise insufficient_privilege using message='Access not granted.';
  end if;
  if p_action='eq_write' then
    if p_args is not json object with unique keys then raise invalid_parameter_value using message='Invalid request.'; end if;
    args:=p_args::jsonb;
    if (args ?& array['expected_version','new_snapshot'] and args - array['expected_version','new_snapshot']='{}'::jsonb
        and jsonb_typeof(args->'expected_version')='number' and (args->>'expected_version') ~ '^(0|[1-9][0-9]{0,15})$') is not true then
      raise invalid_parameter_value using message='Invalid request.';
    end if;
  end if;
  if not exists(select 1 from eq_private.allowlist a where a.user_id=p_uid) then
    if paused_new then raise insufficient_privilege using message='Access not granted.'; end if;
    insert into eq_private.allowlist(user_id) values(p_uid) on conflict do nothing returning user_id into enrolled;
    if enrolled is not null then
      insert into eq_private.gate_automatic(user_id) values(enrolled) on conflict do nothing;
    end if;
  end if;
  case p_action
    when 'eq_head' then return public.eq_head();
    when 'eq_read' then return public.eq_read();
    when 'eq_write' then return public.eq_write((args->>'expected_version')::bigint,args->'new_snapshot');
  end case;
end $$;
grant create on schema public to eq_pilot_gate;
alter function public.eq_pilot_request(text,text,uuid,uuid,bigint,text) owner to eq_pilot_gate;
revoke create on schema public from eq_pilot_gate;
revoke all on function public.eq_pilot_request(text,text,uuid,uuid,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.eq_pilot_request(text,text,uuid,uuid,bigint,text) to authenticated;
revoke eq_pilot_rpc,eq_pilot_gate from current_user;
notify pgrst,'reload schema';
commit;
