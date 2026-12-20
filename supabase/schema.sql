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

-- 리뉴얼 때 추가된 칸
--   appearance: 드림주 외모 묘사 (none = 없음·자유 이입 / described = 있음)
--   hook:       탐색 '첫 문장 블라인드 뽑기'에 보여 줄 첫 2줄 (발행할 때 자동으로 채움)
--   chars:      분량 (글자 수, 발행할 때 자동 계산) → "2,400자 · 약 4분"
alter table public.works add column if not exists appearance text not null default 'none';
alter table public.works drop constraint if exists works_appearance_check;
alter table public.works add constraint works_appearance_check check (appearance in ('none', 'described'));
alter table public.works add column if not exists hook text;
alter table public.works drop constraint if exists works_hook_check;
alter table public.works add constraint works_hook_check check (hook is null or char_length(hook) between 1 and 200);
alter table public.works add column if not exists chars integer not null default 0;
alter table public.works drop constraint if exists works_chars_check;
alter table public.works add constraint works_chars_check check (chars between 0 and 10000000);

--   links:        엔딩 화면에 보여 줄 작가 링크 최대 2개 [{ "label": "X", "url": "https://…" }] (https만)
--   comments_off: 댓글 끄기 (끄면 댓글을 쓸 수도, 볼 수도 없음. 작가 본인은 지난 댓글을 볼 수 있음)
create or replace function public.valid_links(l jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(l) = 'array' and jsonb_array_length(l) <= 2
    and not exists (
      select 1 from jsonb_array_elements(l) e
      where jsonb_typeof(e) is distinct from 'object'
         or jsonb_typeof(e -> 'label') is distinct from 'string'
         or jsonb_typeof(e -> 'url') is distinct from 'string'
         or char_length(e ->> 'label') not between 1 and 20
         or char_length(e ->> 'url') > 300
         or (e ->> 'url') !~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(/[^[:space:]<>"''`]*)?$'
         or (select count(*) from jsonb_object_keys(e)) <> 2
    );
$$;
alter table public.works add column if not exists links jsonb not null default '[]';
alter table public.works drop constraint if exists works_links_check;
alter table public.works add constraint works_links_check check (public.valid_links(links));
alter table public.works add column if not exists comments_off boolean not null default false;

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
grant insert (title, summary, category, format, genres, warnings, fandom, visibility, story, cover_path, cover_source, appearance, hook, chars, links, comments_off)
  on public.works to authenticated;
grant update (title, summary, category, format, genres, warnings, fandom, visibility, story, cover_path, cover_source, appearance, hook, chars, links, comments_off)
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
--  반응: 좋아요 · 북마크 · 리포스트(재공유) · 여운 키워드
--   - 로그인(닉네임 등록)한 사람만, 본인 이름으로만, 볼 수 있는 작품에만
--   - 누가 눌렀는지는 본인만 볼 수 있음 (북마크 목록이 남에게 보이지 않게)
--   - 숫자(몇 명)는 work_stats에 자동으로 세어 두고 누구나 봄
-- =====================================================================
alter table public.work_stats add column if not exists likes bigint not null default 0;
alter table public.work_stats add column if not exists reposts bigint not null default 0;
alter table public.work_stats add column if not exists bookmarks bigint not null default 0;

create table if not exists public.likes (
  work_id uuid not null references public.works (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (work_id, user_id)
);
create table if not exists public.bookmarks (
  work_id uuid not null references public.works (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (work_id, user_id)
);
create table if not exists public.reposts (
  work_id uuid not null references public.works (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (work_id, user_id)
);
create index if not exists bookmarks_user_idx on public.bookmarks (user_id, created_at desc);

-- 여운 키워드: 정해진 목록에서만 (js/platform/catalog.js의 AFTERGLOW_KEYWORDS와 같아야 함). 한 작품에 3개까지
create table if not exists public.afterglow_votes (
  work_id uuid not null references public.works (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  keyword text not null check (keyword in ('새벽감성', '뒤통수', '쌍방구원', '여운', '설렘', '눈물버튼', '소름', '힐링', '집착', '구원서사', '반전', '사이다')),
  created_at timestamptz not null default now(),
  primary key (work_id, user_id, keyword)
);

revoke all on public.likes, public.bookmarks, public.reposts, public.afterglow_votes from anon, authenticated;
grant select, delete on public.likes, public.bookmarks, public.reposts, public.afterglow_votes to authenticated;
grant insert (work_id) on public.likes, public.bookmarks, public.reposts to authenticated;
grant insert (work_id, keyword) on public.afterglow_votes to authenticated;

alter table public.likes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reposts enable row level security;
alter table public.afterglow_votes enable row level security;

-- 세 표 모두 같은 규칙: 내 것만 보고, 내 이름으로 '볼 수 있는 작품'에만 누르고, 내 것만 취소
-- (works 보기 규칙이 그대로 적용돼서 비공개·블라인드 작품에는 누를 수 없음)
drop policy if exists "likes: 내 것 보기" on public.likes;
create policy "likes: 내 것 보기" on public.likes for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "likes: 누르기" on public.likes;
create policy "likes: 누르기" on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.works w where w.id = work_id));
drop policy if exists "likes: 취소" on public.likes;
create policy "likes: 취소" on public.likes for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "bookmarks: 내 것 보기" on public.bookmarks;
create policy "bookmarks: 내 것 보기" on public.bookmarks for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "bookmarks: 누르기" on public.bookmarks;
create policy "bookmarks: 누르기" on public.bookmarks for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.works w where w.id = work_id));
drop policy if exists "bookmarks: 취소" on public.bookmarks;
create policy "bookmarks: 취소" on public.bookmarks for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "reposts: 내 것 보기" on public.reposts;
create policy "reposts: 내 것 보기" on public.reposts for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "reposts: 누르기" on public.reposts;
create policy "reposts: 누르기" on public.reposts for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.works w where w.id = work_id));
drop policy if exists "reposts: 취소" on public.reposts;
create policy "reposts: 취소" on public.reposts for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "afterglow: 내 것 보기" on public.afterglow_votes;
create policy "afterglow: 내 것 보기" on public.afterglow_votes for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "afterglow: 고르기" on public.afterglow_votes;
create policy "afterglow: 고르기" on public.afterglow_votes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.works w where w.id = work_id)
  );
-- 한 작품에 3개까지 (규칙 안에서 같은 표를 세면 무한 반복이 돼서, 넣기 직전에 따로 검사)
create or replace function public.limit_afterglow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.afterglow_votes where work_id = new.work_id and user_id = new.user_id) >= 3 then
    raise exception '여운 키워드는 한 작품에 3개까지 고를 수 있어요' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.limit_afterglow() from public, anon, authenticated;
drop trigger if exists afterglow_limit on public.afterglow_votes;
create trigger afterglow_limit before insert on public.afterglow_votes for each row execute function public.limit_afterglow();
drop policy if exists "afterglow: 취소" on public.afterglow_votes;
create policy "afterglow: 취소" on public.afterglow_votes for delete to authenticated using (user_id = (select auth.uid()));

-- 누르고 취소할 때마다 숫자를 자동으로 세어 둠 (목록에서 매번 세지 않아도 되게 → 서버 부담↓)
create or replace function public.count_reaction() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  w uuid;
  d int;
begin
  if tg_op = 'INSERT' then w := new.work_id; d := 1; else w := old.work_id; d := -1; end if;
  -- 작품 자체가 지워지는 중이면 셀 필요 없음
  if not exists (select 1 from public.works where id = w) then return null; end if;
  insert into public.work_stats (work_id) values (w) on conflict (work_id) do nothing;
  if tg_table_name = 'likes' then
    update public.work_stats set likes = greatest(likes + d, 0) where work_id = w;
  elsif tg_table_name = 'reposts' then
    update public.work_stats set reposts = greatest(reposts + d, 0) where work_id = w;
  elsif tg_table_name = 'bookmarks' then
    update public.work_stats set bookmarks = greatest(bookmarks + d, 0) where work_id = w;
  end if;
  return null;
end $$;
revoke execute on function public.count_reaction() from public, anon, authenticated;
drop trigger if exists likes_count on public.likes;
create trigger likes_count after insert or delete on public.likes for each row execute function public.count_reaction();
drop trigger if exists reposts_count on public.reposts;
create trigger reposts_count after insert or delete on public.reposts for each row execute function public.count_reaction();
drop trigger if exists bookmarks_count on public.bookmarks;
create trigger bookmarks_count after insert or delete on public.bookmarks for each row execute function public.count_reaction();

-- 여운 키워드 모아 보기 (공개 작품만, 누가 골랐는지는 안 나옴)
create or replace function public.afterglow_keywords() returns table (keyword text, votes bigint)
language sql stable security definer set search_path = '' as $$
  select v.keyword, count(*) from public.afterglow_votes v
  join public.works w on w.id = v.work_id
  where w.visibility = 'public' and not w.blinded
  group by v.keyword order by count(*) desc, v.keyword;
$$;
create or replace function public.afterglow_works(p_keyword text, p_limit int default 30)
returns table (work_id uuid, votes bigint)
language sql stable security definer set search_path = '' as $$
  select v.work_id, count(*) from public.afterglow_votes v
  join public.works w on w.id = v.work_id
  where v.keyword = p_keyword and w.visibility = 'public' and not w.blinded
  group by v.work_id order by count(*) desc, v.work_id
  limit least(greatest(coalesce(p_limit, 30), 1), 60);
$$;
grant execute on function public.afterglow_keywords() to anon, authenticated;
grant execute on function public.afterglow_works(text, int) to anon, authenticated;

-- =====================================================================
--  댓글 · 응원 쪽지 · 막힘 제보
-- =====================================================================
alter table public.work_stats add column if not exists comments bigint not null default 0;

-- 댓글: 로그인한 사람이 본인 이름으로. 볼 수 있는 작품에만, 작가가 댓글을 끄지 않았을 때만.
--   지우기: 쓴 사람 본인, 또는 그 작품의 작가 (작가가 자기 작품 댓글을 정리할 수 있게). 고치기는 없음
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  work_id uuid not null references public.works (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_work_idx on public.comments (work_id, created_at desc);

-- 응원 쪽지: 엔딩을 본 독자가 작가에게만 보내는 비공개 쪽지
--   보낸 사람 칸(sender_id)은 작가도 읽을 수 없음 → 작가에게는 익명. (장난 방지용으로만 저장)
create table if not exists public.cheer_notes (
  id bigint generated always as identity primary key,
  work_id uuid not null references public.works (id) on delete cascade,
  sender_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  ending_id text check (ending_id is null or char_length(ending_id) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists cheer_notes_work_idx on public.cheer_notes (work_id, created_at desc);

-- 막힘 제보: "여기서 안 넘어가요" 1초 제보. 장면·블록 위치마다 횟수만 셈 (내용·보낸 사람 없음)
create table if not exists public.stuck_reports (
  work_id uuid not null references public.works (id) on delete cascade,
  scene_id text not null check (char_length(scene_id) between 1 and 100),
  block_index integer not null check (block_index between 0 and 100000),
  reports bigint not null default 1,
  last_at timestamptz not null default now(),
  primary key (work_id, scene_id, block_index)
);

revoke all on public.comments, public.cheer_notes, public.stuck_reports from anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (work_id, body) on public.comments to authenticated;
grant delete on public.comments to authenticated;
-- sender_id는 읽기 목록에 없음 = 아무도 못 읽음
grant select (id, work_id, body, ending_id, created_at) on public.cheer_notes to authenticated;
grant insert (work_id, body, ending_id) on public.cheer_notes to authenticated;
grant delete on public.cheer_notes to authenticated;
grant select, delete on public.stuck_reports to authenticated;

alter table public.comments enable row level security;
alter table public.cheer_notes enable row level security;
alter table public.stuck_reports enable row level security;

drop policy if exists "comments: 보기" on public.comments;
create policy "comments: 보기" on public.comments for select
  using (exists (select 1 from public.works w where w.id = work_id and (not w.comments_off or w.author_id = (select auth.uid()))));
drop policy if exists "comments: 쓰기" on public.comments;
create policy "comments: 쓰기" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.works w where w.id = work_id and not w.comments_off));
drop policy if exists "comments: 지우기" on public.comments;
create policy "comments: 지우기" on public.comments for delete to authenticated
  using (user_id = (select auth.uid())
    or exists (select 1 from public.works w where w.id = work_id and w.author_id = (select auth.uid())));

drop policy if exists "cheer: 보내기" on public.cheer_notes;
create policy "cheer: 보내기" on public.cheer_notes for insert to authenticated
  with check (sender_id = (select auth.uid()) and exists (select 1 from public.works w where w.id = work_id));
drop policy if exists "cheer: 작가만 읽기" on public.cheer_notes;
create policy "cheer: 작가만 읽기" on public.cheer_notes for select to authenticated
  using (exists (select 1 from public.works w where w.id = work_id and w.author_id = (select auth.uid())));
drop policy if exists "cheer: 작가만 지우기" on public.cheer_notes;
create policy "cheer: 작가만 지우기" on public.cheer_notes for delete to authenticated
  using (exists (select 1 from public.works w where w.id = work_id and w.author_id = (select auth.uid())));

drop policy if exists "stuck: 작가만 보기" on public.stuck_reports;
create policy "stuck: 작가만 보기" on public.stuck_reports for select to authenticated
  using (exists (select 1 from public.works w where w.id = work_id and w.author_id = (select auth.uid())));
drop policy if exists "stuck: 작가만 지우기" on public.stuck_reports;
create policy "stuck: 작가만 지우기" on public.stuck_reports for delete to authenticated
  using (exists (select 1 from public.works w where w.id = work_id and w.author_id = (select auth.uid())));

-- 너무 많이 쓰지 못하게 (도배 방지): 댓글 1분에 5개, 응원 쪽지 한 작품에 하루 3개
create or replace function public.limit_writes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'comments' then
    if (select count(*) from public.comments where user_id = new.user_id and created_at > now() - interval '1 minute') >= 5 then
      raise exception '댓글을 너무 빨리 쓰고 있어요. 잠시 후 다시 써 주세요' using errcode = '23514';
    end if;
  elsif tg_table_name = 'cheer_notes' then
    if (select count(*) from public.cheer_notes where sender_id = new.sender_id and work_id = new.work_id and created_at > now() - interval '1 day') >= 3 then
      raise exception '응원 쪽지는 한 작품에 하루 3번까지 보낼 수 있어요' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.limit_writes() from public, anon, authenticated;
drop trigger if exists comments_limit on public.comments;
create trigger comments_limit before insert on public.comments for each row execute function public.limit_writes();
drop trigger if exists cheer_limit on public.cheer_notes;
create trigger cheer_limit before insert on public.cheer_notes for each row execute function public.limit_writes();

-- 댓글 수 자동 세기
create or replace function public.count_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  w uuid := case when tg_op = 'INSERT' then new.work_id else old.work_id end;
begin
  if not exists (select 1 from public.works where id = w) then return null; end if;
  insert into public.work_stats (work_id) values (w) on conflict (work_id) do nothing;
  update public.work_stats set comments = greatest(comments + (case when tg_op = 'INSERT' then 1 else -1 end), 0) where work_id = w;
  return null;
end $$;
revoke execute on function public.count_comment() from public, anon, authenticated;
drop trigger if exists comments_count on public.comments;
create trigger comments_count after insert or delete on public.comments for each row execute function public.count_comment();

-- 막힘 제보 보내기 (로그인 없이도). 작품에 실제로 있는 장면만, 블라인드 작품 제외
create or replace function public.report_stuck(p_work uuid, p_scene text, p_block int) returns void
language sql security definer set search_path = '' as $$
  insert into public.stuck_reports (work_id, scene_id, block_index)
  select id, p_scene, p_block from public.works
  where id = p_work and not blinded and (story -> 'scenes') ? p_scene and p_block between 0 and 100000
  on conflict (work_id, scene_id, block_index)
  do update set reports = public.stuck_reports.reports + 1, last_at = now();
$$;
grant execute on function public.report_stuck(uuid, text, int) to anon, authenticated;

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

