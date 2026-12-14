-- Ajusta somente a projeção de leitura da função existente; nenhum registro, ACL ou chave muda.
begin;
do $v10$
declare
  f regprocedure := 'eq_private.v7_state(uuid,jsonb,date)'::regprocedure;
  original text; definition text;
  needle constant text := $from$jsonb_build_object('board_id',board,'origin_board_id',(e).board_id)$from$;
  replacement constant text := $to$jsonb_build_object('board_id',board)$to$;
begin
  select prosrc, pg_get_functiondef(oid) into strict original,definition from pg_proc where oid=f;
  if md5(original)='e33f4c5b6c1d1a6fc369c28f796788e0' then return; end if;
  if md5(original)<>'a46ec7b35266b32e41ed6d539f840da1' or array_length(string_to_array(definition,needle),1)<>2 then
    raise exception 'Unexpected v7_state definition. Stop and review.';
  end if;
  execute replace(definition,needle,replacement);
  if (select md5(prosrc) from pg_proc where oid=f)<>'e33f4c5b6c1d1a6fc369c28f796788e0' then
    raise exception 'Unexpected v7_state after change.';
  end if;
end $v10$;
commit;
