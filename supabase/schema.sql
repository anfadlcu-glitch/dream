-- =====================================================================
--  인터랙티브 소설 플랫폼 — 데이터베이스 설정 (Supabase)
--
--  사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 내용을
--          전부 붙여 넣고 Run. (여러 번 실행해도 괜찮게 만들어 두었어요)
--
--  ★ 가장 중요한 것: 권한 규칙(RLS)
--    - 누구나: 공개 작품 읽기 (로그인 없이)
--    - 로그인 + 닉네임 등록(만 14세 이상 확인)한 사람만: 작품 올리기, 신고
--    - 작품 수정·삭제는 작가 본인만
--    - 비공개 작품은 작가 본인, 또는 비밀번호를 아는 사람만 (open_private_work 함수)
--    - 신고 5명 이상 → 자동 블라인드 (작가 본인만 볼 수 있음, 작가가 풀 수 없음)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. 프로필 (사이트 전용 닉네임)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null unique
    check (char_length(nickname) between 2 and 12 and nickname ~ '^[가-힣a-zA-Z0-9_]+$'),
  -- 만 14세 이상이라고 확인한 사람만 프로필을 만들 수 있음 (= 가입)
  age_confirmed boolean not null check (age_confirmed),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. 작품
-- ---------------------------------------------------------------------
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  -- 작가는 항상 '지금 로그인한 사람'. 직접 정할 수 없음 (아래 권한 참고)
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  summary text not null default '' check (char_length(summary) <= 500),
  category text not null check (category in ('original', 'fanfic', 'dream')),   -- 1차/2차/드림
  format text not null check (format in ('general', 'interactive')),            -- 일반/인터랙티브
  genres text[] not null default '{}' check (cardinality(genres) <= 5),
  warnings text[] not null default '{}' check (cardinality(warnings) <= 20),    -- 지뢰 태그
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  story jsonb not null check (octet_length(story::text) <= 1500000),
  -- 표지 이미지: 올리면 출처(직접/커미션/프리소스/AI)가 반드시 있어야 함
  cover_path text,
  cover_source text check (cover_source in ('self', 'commission', 'free', 'ai')),
  blinded boolean not null default false,  -- 신고 누적 블라인드
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cover_needs_source check ((cover_path is null) = (cover_source is null))
);
create index if not exists works_list_idx on public.works (visibility, blinded, created_at desc);
create index if not exists works_author_idx on public.works (author_id);

-- 원작 (2차 창작·드림용. 예: 작품 이름). 나중에 추가된 칸이라 따로 붙임
alter table public.works add column if not exists fandom text;
alter table public.works drop constraint if exists works_fandom_check;
alter table public.works add constraint works_fandom_check
  check (fandom is null or char_length(fandom) between 1 and 50);
create index if not exists works_fandom_idx on public.works (fandom);

-- 비공개 작품 비밀번호 (암호화해서 저장. 아무도 직접 읽을 수 없음)
create table if not exists public.work_passwords (
  work_id uuid primary key references public.works (id) on delete cascade,
  hash text not null
);

-- ---------------------------------------------------------------------
-- 3. 신고
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  work_id uuid not null references public.works (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'sexual', 'violence', 'hate', 'copyright', 'other')),
  detail text not null default '' check (char_length(detail) <= 500),
  created_at timestamptz not null default now(),
  unique (work_id, reporter_id)  -- 한 사람이 같은 작품을 두 번 신고할 수 없음
);

-- ---------------------------------------------------------------------
-- 4. 엔딩 달성률 (몇 명이 시작했고, 몇 명이 각 엔딩을 봤는지)
-- ---------------------------------------------------------------------
create table if not exists public.work_stats (
  work_id uuid primary key references public.works (id) on delete cascade,
  plays bigint not null default 0
);
create table if not exists public.ending_stats (
  work_id uuid not null references public.works (id) on delete cascade,
  ending_id text not null check (char_length(ending_id) <= 100),
  reaches bigint not null default 0,
  primary key (work_id, ending_id)
);

-- =====================================================================
--  권한: 기본으로 모두 막고(revoke), 필요한 것만 하나씩 허용(grant)
-- =====================================================================
revoke all on public.profiles, public.works, public.work_passwords, public.reports,
  public.work_stats, public.ending_stats from anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant insert (id, nickname, age_confirmed) on public.profiles to authenticated;
grant update (nickname) on public.profiles to authenticated;

grant select on public.works to anon, authenticated;
-- author_id, blinded 는 목록에 없음 → 작가를 바꾸거나 블라인드를 풀 수 없음
grant insert (title, summary, category, format, genres, warnings, fandom, visibility, story, cover_path, cover_source)
  on public.works to authenticated;
grant update (title, summary, category, format, genres, warnings, fandom, visibility, story, cover_path, cover_source)
  on public.works to authenticated;
grant delete on public.works to authenticated;

-- work_passwords: 아무 권한도 주지 않음 (아래 함수로만 다룸)

grant select, insert on public.reports to authenticated;

grant select on public.work_stats, public.ending_stats to anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS (행 단위 권한) 켜기
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.works enable row level security;
alter table public.work_passwords enable row level security;
alter table public.reports enable row level security;
alter table public.work_stats enable row level security;
alter table public.ending_stats enable row level security;

-- 프로필: 닉네임은 누구나 볼 수 있고, 자기 것만 만들고 고침
drop policy if exists "profiles: 누구나 보기" on public.profiles;
create policy "profiles: 누구나 보기" on public.profiles for select using (true);
drop policy if exists "profiles: 본인만 만들기" on public.profiles;
create policy "profiles: 본인만 만들기" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
drop policy if exists "profiles: 본인만 고치기" on public.profiles;
create policy "profiles: 본인만 고치기" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- 작품: 공개+블라인드 아님 → 누구나. 그 외는 작가 본인만
drop policy if exists "works: 보기" on public.works;
create policy "works: 보기" on public.works for select
  using ((visibility = 'public' and not blinded) or author_id = (select auth.uid()));
drop policy if exists "works: 본인 이름으로만 올리기" on public.works;
create policy "works: 본인 이름으로만 올리기" on public.works for insert to authenticated
  with check (author_id = (select auth.uid()));
drop policy if exists "works: 본인 것만 고치기" on public.works;
create policy "works: 본인 것만 고치기" on public.works for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
drop policy if exists "works: 본인 것만 지우기" on public.works;
create policy "works: 본인 것만 지우기" on public.works for delete to authenticated
  using (author_id = (select auth.uid()));

-- 신고: 본인 이름으로만, 자기 작품은 신고 불가. 자기가 한 신고만 볼 수 있음
drop policy if exists "reports: 신고하기" on public.reports;
create policy "reports: 신고하기" on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and not exists (select 1 from public.works w where w.id = work_id and w.author_id = (select auth.uid()))
  );
drop policy if exists "reports: 내 신고 보기" on public.reports;
create policy "reports: 내 신고 보기" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));

-- 통계: 누구나 보기 (고치기는 아래 함수로만)
drop policy if exists "work_stats: 누구나 보기" on public.work_stats;
create policy "work_stats: 누구나 보기" on public.work_stats for select using (true);
drop policy if exists "ending_stats: 누구나 보기" on public.ending_stats;
create policy "ending_stats: 누구나 보기" on public.ending_stats for select using (true);

-- =====================================================================
--  함수와 자동 처리(트리거)
-- =====================================================================

-- 고칠 때마다 updated_at 갱신
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists works_touch on public.works;
create trigger works_touch before update on public.works
  for each row execute function public.touch_updated_at();

-- 신고 5명 이상이면 자동 블라인드
create or replace function public.blind_if_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.works set blinded = true
  where id = new.work_id and not blinded
    and (select count(*) from public.reports r where r.work_id = new.work_id) >= 5;
  return new;
end $$;
drop trigger if exists reports_blind on public.reports;
create trigger reports_blind after insert on public.reports
  for each row execute function public.blind_if_reported();

-- 비공개 작품 비밀번호 정하기 (작가 본인만). 빈 비밀번호면 비밀번호 삭제
create or replace function public.set_work_password(p_work uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.works where id = p_work and author_id = auth.uid()) then
    raise exception '본인 작품이 아니에요' using errcode = '42501';
  end if;
  if p_password is null or p_password = '' then
    delete from public.work_passwords where work_id = p_work;
  elsif char_length(p_password) < 4 or char_length(p_password) > 50 then
    raise exception '비밀번호는 4~50자로 정해 주세요' using errcode = '22023';
  else
    insert into public.work_passwords (work_id, hash)
    values (p_work, extensions.crypt(p_password, extensions.gen_salt('bf')))
    on conflict (work_id) do update set hash = excluded.hash;
  end if;
end $$;

-- 비공개 작품 열기: 비밀번호가 맞으면 작품을 돌려줌 (블라인드 작품은 제외)
create or replace function public.open_private_work(p_work uuid, p_password text) returns setof public.works
language sql stable security definer set search_path = '' as $$
  select w.* from public.works w
  join public.work_passwords p on p.work_id = w.id
  where w.id = p_work and w.visibility = 'private' and not w.blinded
    and p.hash = extensions.crypt(coalesce(p_password, ''), p.hash);
$$;

-- 독자가 작품을 시작함 (+1)
create or replace function public.record_play(p_work uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.work_stats (work_id, plays)
  select id, 1 from public.works where id = p_work and not blinded
  on conflict (work_id) do update set plays = public.work_stats.plays + 1;
$$;

-- 독자가 엔딩에 도착함 (+1). 작품에 실제로 있는 엔딩만
create or replace function public.record_ending(p_work uuid, p_ending text) returns void
language sql security definer set search_path = '' as $$
  insert into public.ending_stats (work_id, ending_id, reaches)
  select id, p_ending, 1 from public.works
  where id = p_work and not blinded and (story -> 'endings') ? p_ending
  on conflict (work_id, ending_id) do update set reaches = public.ending_stats.reaches + 1;
$$;

revoke execute on function public.set_work_password(uuid, text) from public, anon;
grant execute on function public.set_work_password(uuid, text) to authenticated;
grant execute on function public.open_private_work(uuid, text) to anon, authenticated;
grant execute on function public.record_play(uuid) to anon, authenticated;
grant execute on function public.record_ending(uuid, text) to anon, authenticated;
revoke execute on function public.blind_if_reported() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- =====================================================================
--  표지 이미지 저장소 (Storage)
--   - 누구나 볼 수 있음(공개 버킷), 2MB 이하 JPG/PNG/WebP만
--   - 올리기·지우기는 '내 폴더(내 아이디)' 안에서만
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "covers: 내 폴더에 올리기" on storage.objects;
create policy "covers: 내 폴더에 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "covers: 내 파일 보기" on storage.objects;
create policy "covers: 내 파일 보기" on storage.objects for select to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "covers: 내 파일 지우기" on storage.objects;
create policy "covers: 내 파일 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- =====================================================================
--  첫 화면용: 작품 목록 표(view) + 인기 태그
-- =====================================================================

-- 목록 보기 전용 표. 작가 닉네임과 읽은 사람 수를 붙여서 "많이 읽힌 순" 정렬이 되게 함
-- security_invoker = 보는 사람의 권한으로 읽음 → 위의 works 권한 규칙(비공개·블라인드 숨김)이 그대로 적용
-- 작품 본문(story)은 넣지 않음 (목록에는 필요 없고 무거움)
drop view if exists public.work_list;
create view public.work_list with (security_invoker = true) as
  select w.id, w.title, w.summary, w.category, w.format, w.genres, w.warnings, w.fandom,
         w.cover_path, w.cover_source, w.visibility, w.blinded, w.created_at,
         p.nickname as author_nickname,
         coalesce(s.plays, 0) as plays
  from public.works w
  join public.profiles p on p.id = w.author_id
  left join public.work_stats s on s.work_id = w.id;
revoke all on public.work_list from anon, authenticated;
grant select on public.work_list to anon, authenticated;

-- 인기 태그: 공개 작품에서 많이 쓰인 원작·장르
create or replace function public.popular_tags(p_limit int default 12)
returns table (kind text, tag text, works bigint)
language sql stable security invoker set search_path = '' as $$
  select t.kind, t.tag, count(*) as works
  from (
    select 'fandom'::text as kind, w.fandom as tag
      from public.works w
      where w.visibility = 'public' and not w.blinded and w.fandom is not null
    union all
    select 'genre'::text, g
      from public.works w, unnest(w.genres) as g
      where w.visibility = 'public' and not w.blinded
  ) t
  group by t.kind, t.tag
  order by works desc, t.tag
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;
grant execute on function public.popular_tags(int) to anon, authenticated;

