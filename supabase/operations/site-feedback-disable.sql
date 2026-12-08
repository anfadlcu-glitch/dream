-- Optional non-destructive rollback. Do not include in automatic migrations:
-- run deliberately to stop anonymous intake without touching saved submissions.
begin;
create or replace function public.dream_feedback_available()
returns boolean language sql stable security definer set search_path = ''
as $$ select false $$;
revoke execute on function public.dream_submit_feedback(uuid, text) from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
