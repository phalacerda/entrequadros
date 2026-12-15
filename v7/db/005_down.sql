-- Pinturas por IA: rollback PRESERVATIVO. Fecha as ações no portão e desliga a geração.
-- Conserva tabelas, pedidos, imagens e capas aplicadas para uma reativação futura.
-- Apagar dados é uma operação separada e destrutiva, fora deste arquivo.
begin;
set local search_path = pg_catalog;
select pg_advisory_xact_lock(174349,2);
create temporary table v7p_temp_members(role_name name primary key) on commit drop;
do $$declare r name;begin
 foreach r in array array['eq_pilot_gate'] loop
  if not pg_has_role(current_user,r,'USAGE') then
   if exists(select from pg_auth_members where roleid=r::regrole and member=current_user::regrole and grantor=current_user::regrole) then raise exception 'Unexpected membership'; end if;
   execute format('grant %I to current_user with inherit true',r);
   insert into pg_temp.v7p_temp_members values(r);
  end if;
 end loop;
end $$;
update eq_private.v7_paint_settings set generation_enabled=false where singleton;
do $patch$
declare target regprocedure:='public.eq_pilot_request(text,text,uuid,uuid,bigint,text)'::regprocedure;
 d text;find text;to_text text;
begin
 select pg_get_functiondef(target) into d from pg_proc where oid=target;
 if strpos(d,'eq_private.v7_paint_dispatch(')=0 then return; end if;
 for find,to_text in values
  ($a$'eq_v7_export','eq_v7_import','eq_v7_paint_state','eq_v7_paint_reserve','eq_v7_paint_finish','eq_v7_paint_image','eq_v7_paint_apply','eq_v7_paint_restore','eq_v7_paint_discard')$a$,
   $b$'eq_v7_export','eq_v7_import')$b$),
  ($a$if left(p_action,12)='eq_v7_paint_' then return eq_private.v7_paint_dispatch(p_action,p_args::jsonb);end if;
      return eq_private.v7_dispatch(p_action,p_args::jsonb);$a$,
   $b$return eq_private.v7_dispatch(p_action,p_args::jsonb);$b$)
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
