-- Optional, additive migration. Run on Supabase as the database owner.
-- No existing comment, profile or work is rewritten. Deploy the DB first.
begin;

alter table public.comments alter column user_id drop not null;
alter table public.comments add column if not exists anonymous_nickname text;
-- Existing grants permit authenticated INSERT on (work_id, body) only.
-- The nickname column is written only by the function below.

create table if not exists public.anonymous_comment_senders (
  comment_id bigint primary key references public.comments(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists anonymous_comment_sender_time_idx
  on public.anonymous_comment_senders(sender_id, created_at desc);
alter table public.anonymous_comment_senders enable row level security;
revoke all on table public.anonymous_comment_senders from public, anon, authenticated;
-- A comment with user_id NULL is public as "익명"; the sender is never in its response.
-- Existing named INSERT policy still requires user_id = auth.uid().

create or replace function public.dream_anonymous_comments_available() returns boolean
language sql stable set search_path = '' as $$ select true $$;
revoke all on function public.dream_anonymous_comments_available() from public;
grant execute on function public.dream_anonymous_comments_available() to anon, authenticated;

create or replace function public.dream_add_anonymous_comment(p_work uuid, p_body text)
returns table(id bigint, body text, created_at timestamptz, anonymous_nickname text)
language plpgsql security definer set search_path = '' as $$
declare
  sender uuid := auth.uid();
  message text := btrim(coalesce(p_body, ''));
  added public.comments%rowtype;
  adjs text[] := array['달리는','춤추는','졸고 있는','간식 찾는','산책하는','뒹구는','웃는','책 읽는','박수치는','두리번대는'];
  animals text[] := array['쿼카','수달','고양이','펭귄','다람쥐','여우','토끼','햄스터','벨루가','고슴도치'];
  display_name text;
begin
  if sender is null or not exists(select 1 from public.profiles p where p.id = sender) then
    raise exception '로그인하면 댓글을 남길 수 있어요.' using errcode = '42501';
  end if;
  if char_length(message) not between 1 and 500 then
    raise exception '댓글은 1자에서 500자까지 쓸 수 있어요.' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(sender::text, 50413));
  if (select count(*) from public.anonymous_comment_senders m
        where m.sender_id = sender and m.created_at > now() - interval '1 minute')
     + (select count(*) from public.comments c
        where c.user_id = sender and c.created_at > now() - interval '1 minute') >= 5 then
    raise exception '댓글을 너무 빨리 쓰고 있어요. 잠시 후 다시 써 주세요.' using errcode = '23514';
  end if;
  -- Lock the work during insertion so settings cannot switch concurrently.
  perform 1 from public.works w where w.id = p_work and w.visibility = 'public'
      and not w.blinded and not w.comments_off for share;
  if not found then
    raise exception '댓글을 남길 수 없는 작품이에요.' using errcode = '42501';
  end if;
  display_name := adjs[1+floor(random()*cardinality(adjs))::int] || ' ' ||
    animals[1+floor(random()*cardinality(animals))::int];
  insert into public.comments(work_id, user_id, body, anonymous_nickname)
    values (p_work, null, message, display_name) returning * into added;
  insert into public.anonymous_comment_senders(comment_id, sender_id)
    values (added.id, sender);
  return query select added.id, added.body, added.created_at, added.anonymous_nickname;
end $$;
revoke all on function public.dream_add_anonymous_comment(uuid,text) from public, anon;
grant execute on function public.dream_add_anonymous_comment(uuid,text) to authenticated;

-- Category and auth checks are inside SQL; only the writer gets their own IDs.
create or replace function public.dream_my_anonymous_comments(p_work uuid)
returns table(id bigint)
language sql stable security definer set search_path = '' as $$
  select c.id from public.comments c
  join public.anonymous_comment_senders m on m.comment_id = c.id
  where c.work_id = p_work and m.sender_id = auth.uid()
$$;
revoke all on function public.dream_my_anonymous_comments(uuid) from public, anon;
grant execute on function public.dream_my_anonymous_comments(uuid) to authenticated;

create or replace function public.dream_delete_my_anonymous_comment(p_comment bigint)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.comments c using public.anonymous_comment_senders m
    where c.id = p_comment and c.user_id is null and m.comment_id = c.id and m.sender_id = auth.uid();
  return found;
end $$;
revoke all on function public.dream_delete_my_anonymous_comment(bigint) from public, anon;
grant execute on function public.dream_delete_my_anonymous_comment(bigint) to authenticated;

commit;
