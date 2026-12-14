-- Consultas de catálogo executadas após as migrações em um cluster sintético.
-- A migração dá privacidade ao RPC e ao esquema. Uma lista vazia significa sucesso.
select n.nspname||'.'||p.proname as unexpected_public_rpc
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and left(p.proname,3)='eq_'
  and (has_function_privilege('anon',p.oid,'EXECUTE')
       or has_function_privilege('service_role',p.oid,'EXECUTE')
       or (p.proname<>'eq_pilot_request' and has_function_privilege('authenticated',p.oid,'EXECUTE')));

select c.relname as direct_table_grant from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='eq_private' and c.relkind in ('r','v','m','p')
  and exists(select 1 from (values('anon'),('authenticated'),('service_role')) as r(role_name)
    where has_any_column_privilege(role_name,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
       or has_table_privilege(role_name,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'));

select c.relname as owner_table_without_rls from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='eq_private' and c.relkind in ('r','p')
  and exists(select 1 from pg_attribute a where a.attrelid=c.oid and not a.attisdropped and a.attname in ('owner','owner_id'))
  and not (c.relrowsecurity and c.relforcerowsecurity);

select p.proname as definer_without_fixed_path from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where (n.nspname='eq_private' or n.nspname='public' and left(p.proname,3)='eq_') and p.prosecdef
  and not exists(select 1 from unnest(p.proconfig) x where split_part(x,'=',1)='search_path');

select r.rolname as definer_privileged from pg_roles r
where r.rolname in ('eq_pilot_rpc','eq_pilot_gate') and
      (r.rolcanlogin or r.rolsuper or r.rolbypassrls or r.rolcreaterole);
