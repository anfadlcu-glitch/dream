-- 연재 회차 묶기 켜기 (supabase/schema.sql의 같은 부분만 뽑은 파일)
-- Supabase SQL Editor에 전부 붙여 넣고 Run. 여러 번 실행해도 괜찮아요.
begin;

-- =====================================================================
--  연재 회차 묶기
--    series_id:   이 작품이 몇 화인 '첫 화' 작품의 id (첫 화 자신은 비어 있음)
--    series_no:   회차 번호 (2화부터. 첫 화는 1화)
--    series_done: 첫 화에만 의미 있음. 연재가 끝났으면 true
--  ★ 권한: 내 작품끼리만 묶을 수 있어요 (남의 첫 화에 붙이기·남의 작품 묶기 불가)
--          첫 화가 지워지면 회차들은 묶음이 풀려 각자 남아요 (같이 지워지지 않음)
-- =====================================================================
alter table public.works add column if not exists series_id uuid references public.works (id) on delete set null;
alter table public.works add column if not exists series_no integer;
alter table public.works add column if not exists series_done boolean not null default false;
alter table public.works drop constraint if exists works_series_check;
alter table public.works add constraint works_series_check check (
  (series_id is null or series_no is not null)
  and (series_no is null or series_no between 2 and 9999)
  and series_id is distinct from id);
create index if not exists works_series_idx on public.works (series_id);
create unique index if not exists works_series_no_idx on public.works (series_id, series_no) where series_id is not null;

create or replace function public.guard_work_series() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  root_author uuid;
  root_series uuid;
begin
  if new.series_id is null then
    return new;
  end if;
  select w.author_id, w.series_id into root_author, root_series from public.works w where w.id = new.series_id;
  if root_author is null or root_author <> new.author_id then
    raise exception '내 작품에만 회차를 묶을 수 있어요.' using errcode = '42501';
  end if;
  if root_series is not null then
    raise exception '첫 화로 고른 작품이 이미 다른 작품의 회차예요.' using errcode = '23514';
  end if;
  if exists (select 1 from public.works c where c.series_id = new.id) then
    raise exception '다른 회차가 묶여 있는 첫 화는 다른 작품의 회차가 될 수 없어요.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.guard_work_series() from public, anon, authenticated;
drop trigger if exists works_series_guard on public.works;
create trigger works_series_guard before insert or update of series_id, series_no on public.works
  for each row execute function public.guard_work_series();

-- 작가는 자기 작품의 묶음만 바꿔요 (위 RLS '본인 것만 고치기'가 그대로 적용)
grant update (series_id, series_no, series_done) on public.works to authenticated;

-- 목록 표에 회차 수·최근 회차 날짜 붙이기
drop view if exists public.work_list;
create view public.work_list with (security_invoker = true) as
  select w.id, w.title, w.summary, w.category, w.format, w.genres, w.warnings, w.fandom,
         w.cover_path, w.cover_source, w.visibility, w.blinded, w.created_at,
         w.appearance, w.hook, w.chars, w.comments_off,
         w.series_id, w.series_no, w.series_done,
         -- 한 작품 안의 연재 상태(ongoing / complete, 없으면 단편): 목록의 상태 딱지용
         w.story->'meta'->>'installmentMode' as installment_mode,
         -- 공개 회차 수(첫 화 제외)와 가장 최근 회차 날짜: 목록에 '7화 · UP'으로 보여 줘요
         (select count(*) from public.works e
           where e.series_id = w.id and e.visibility = 'public' and not e.blinded) as episode_count,
         greatest(w.created_at, (select max(e.created_at) from public.works e
           where e.series_id = w.id and e.visibility = 'public' and not e.blinded)) as latest_at,
         p.nickname as author_nickname,
         coalesce(s.plays, 0) as plays,
         coalesce(s.likes, 0) as likes,
         coalesce(s.reposts, 0) as reposts,
         coalesce(s.bookmarks, 0) as bookmarks,
         coalesce(s.comments, 0) as comments
  from public.works w
  join public.profiles p on p.id = w.author_id
  left join public.work_stats s on s.work_id = w.id;
revoke all on public.work_list from anon, authenticated;
grant select on public.work_list to anon, authenticated;

commit;
