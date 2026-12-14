-- Preservative rollback. The stable gate still accepts the old three actions.
-- All new routes are closed and legacy edits keep high-water marks/tombstones current.
begin;
select pg_catalog.pg_advisory_xact_lock(174349,2);
update eq_private.v7_settings set enabled=false where singleton;
notify pgrst,'reload schema';
commit;
