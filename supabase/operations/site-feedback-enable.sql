-- DREAM anonymous product feedback. Run as the project database owner after
-- confirming that the existing uploader of these three DREAM works is the operator.
-- This does not change permissions on works, profiles, comments or authentication.
begin;

create schema if not exists dream_feedback_private;
revoke all on schema dream_feedback_private from public, anon, authenticated;

create table if not exists dream_feedback_private.operator (
  only_row boolean primary key default true check (only_row),
  account_id uuid not null
);
create table if not exists dream_feedback_private.entry (
  id uuid primary key,
  body text not null check (char_length(body) between 10 and 1000),
  received_at timestamptz not null default now()
);
create index if not exists dream_feedback_received_at_idx
  on dream_feedback_private.entry (received_at desc, id desc);
alter table dream_feedback_private.operator enable row level security;
alter table dream_feedback_private.entry enable row level security;
revoke all on dream_feedback_private.operator, dream_feedback_private.entry
  from public, anon, authenticated;

do $operator$
declare
  v_owner uuid;
  v_count integer;
  v_distinct integer;
begin
  select min(w.author_id::text)::uuid, count(*), count(distinct w.author_id)
    into v_owner, v_count, v_distinct
  from public.works as w
  where w.id in (
    'caaf515c-becc-4137-a68f-ec50eebf3d10', -- 밤 10시의 체육관
    '13cf4199-7ac1-41bc-af42-07d766637f1d', -- 앞사람의 메모
    'eac00d70-3cc1-42d5-948e-895ddf630d3b'  -- 신발 팝니다
  );
  if v_count <> 3 or v_distinct <> 1 or not exists
    (select 1 from public.profiles as p where p.id = v_owner and p.nickname = '개발자') then
    raise exception 'Could not confirm the existing DREAM operator. No changes applied.';
  end if;
  insert into dream_feedback_private.operator (only_row, account_id) values (true, v_owner)
    on conflict (only_row) do nothing;
  if not exists (select 1 from dream_feedback_private.operator as o where o.account_id = v_owner) then
    raise exception 'Feedback operator differs from the verified uploader. No changes applied.';
  end if;
end
$operator$;

create or replace function public.dream_feedback_available()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from dream_feedback_private.operator) $$;

create or replace function public.dream_submit_feedback(p_id uuid, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $body$
declare
  v_body text := pg_catalog.regexp_replace(coalesce(p_body, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if p_id is null or pg_catalog.char_length(v_body) not between 10 and 1000
     or pg_catalog.octet_length(coalesce(p_body, '')) > 4000 then
    raise exception using errcode = '22023', message = 'DREAM_FEEDBACK_LENGTH';
  end if;
  if not exists (select 1 from dream_feedback_private.operator) then
    raise exception using errcode = '55000', message = 'DREAM_FEEDBACK_DISABLED';
  end if;
  -- A browser retry cannot duplicate a submission; the random key is unrelated to identity.
  -- A global ceiling is a backstop, not a per-visitor identity collection scheme.
  perform pg_catalog.pg_advisory_xact_lock(481207340621);
  if exists (select 1 from dream_feedback_private.entry as e where e.id = p_id) then
    return;
  end if;
  if (select count(*) from
       (select 1 from dream_feedback_private.entry where received_at >= now() - interval '1 minute' limit 30) as recent)
       >= 30 then
    raise exception using errcode = 'P0001', message = 'DREAM_FEEDBACK_RATE';
  end if;
  insert into dream_feedback_private.entry (id, body) values (p_id, v_body);
end
$body$;

create or replace function public.dream_can_read_feedback()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from dream_feedback_private.operator as o where o.account_id = (select auth.uid())) $$;

create or replace function public.dream_list_feedback(p_page integer default 0)
returns table (id uuid, body text, received_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $body$
begin
  if not public.dream_can_read_feedback() then
    raise exception using errcode = '42501', message = 'Feedback is restricted to the DREAM operator';
  end if;
  if p_page is null or p_page not between 0 and 10000 then
    raise exception using errcode = '22023', message = 'Invalid feedback page';
  end if;
  return query select e.id, e.body, e.received_at from dream_feedback_private.entry as e
    order by e.received_at desc, e.id desc offset p_page * 25 limit 25;
end
$body$;

revoke all on function public.dream_feedback_available(), public.dream_submit_feedback(uuid, text),
  public.dream_can_read_feedback(), public.dream_list_feedback(integer) from public, anon, authenticated;
grant execute on function public.dream_feedback_available(), public.dream_submit_feedback(uuid, text) to anon, authenticated;
grant execute on function public.dream_can_read_feedback(), public.dream_list_feedback(integer) to authenticated;

notify pgrst, 'reload schema';
commit;
