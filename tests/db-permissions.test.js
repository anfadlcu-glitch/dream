/**
 * 데이터베이스 권한 테스트 (supabase/schema.sql)
 *
 * 내 컴퓨터에 PostgreSQL을 잠깐 켜서, Supabase처럼 꾸민 뒤(shim.sql)
 * "다른 사람이 되어" 남의 작품을 고치거나 비공개 작품을 보려고 시도해 봅니다.
 * 전부 막혀야 통과!
 *
 * PostgreSQL이 설치되어 있지 않으면 이 테스트는 건너뜁니다(skip).
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, chmodSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

function findPgBin() {
  const base = '/usr/lib/postgresql';
  if (existsSync(base)) {
    for (const v of readdirSync(base).sort().reverse()) {
      const bin = join(base, v, 'bin');
      if (existsSync(join(bin, 'initdb'))) return bin;
    }
  }
  const r = spawnSync('sh', ['-c', 'command -v initdb'], { encoding: 'utf8' });
  return r.status === 0 ? join(r.stdout.trim(), '..') : null;
}

const BIN = findPgBin();
const PSQL = spawnSync('sh', ['-c', 'command -v psql'], { encoding: 'utf8' }).stdout.trim();
const AVAILABLE = Boolean(BIN && PSQL);
const isRoot = process.getuid?.() === 0;
const PORT = 54000 + Math.floor(Math.random() * 900);
let dir = null;

// PostgreSQL은 root로 실행할 수 없어서, root면 postgres 계정으로 실행
function asPg(cmd, args) {
  return isRoot ? spawnSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { encoding: 'utf8' }) : spawnSync(cmd, args, { encoding: 'utf8' });
}

/** SQL 실행. who: 'super'(관리자) | 'anon'(로그인 안 함) | 사용자 id */
function sql(query, who = 'super') {
  let prefix = '';
  if (who !== 'super') {
    prefix = who === 'anon'
      ? "begin; set local role anon; set local request.jwt.claim.sub = '';\n"
      : `begin; set local role authenticated; set local request.jwt.claim.sub = '${who}';\n`;
  }
  const input = `${prefix}${query}\n${who !== 'super' ? 'commit;' : ''}`;
  const r = spawnSync(PSQL, ['-X', '-q', '-tA', '-v', 'ON_ERROR_STOP=1', '-h', dir, '-p', String(PORT), '-U', 'postgres', '-d', 'postgres'], { input, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.trim());
  return r.stdout.trim();
}
const fails = (fn, pattern) => assert.throws(fn, pattern);

// 등장인물
const A = '00000000-0000-0000-0000-00000000000a'; // 작가 A
const B = '00000000-0000-0000-0000-00000000000b'; // 다른 사람 B
const C = '00000000-0000-0000-0000-00000000000c'; // 로그인만 하고 닉네임(가입)은 안 함
const R = ['1', '2', '3', '4', '5'].map((n) => `00000000-0000-0000-0000-00000000010${n}`); // 신고자들
const STORY = `'{"schemaVersion":2,"endings":{"good":{},"bad":{}}}'`;

function newWork(who, { visibility = 'public', title = '작품' } = {}) {
  return sql(`insert into public.works (title, category, format, visibility, story) values ('${title}', 'dream', 'interactive', '${visibility}', ${STORY}) returning id;`, who);
}

before(() => {
  if (!AVAILABLE) return;
  dir = mkdtempSync(join(tmpdir(), 'inovel-pg-'));
  chmodSync(dir, 0o777);
  let r = asPg(join(BIN, 'initdb'), ['-D', join(dir, 'data'), '-U', 'postgres', '-A', 'trust']);
  if (r.status !== 0) throw new Error(r.stderr);
  r = asPg(join(BIN, 'pg_ctl'), ['-D', join(dir, 'data'), '-o', `-p ${PORT} -k ${dir} -c listen_addresses=''`, '-l', join(dir, 'log'), '-w', 'start']);
  if (r.status !== 0) throw new Error(r.stderr);
  sql(readFileSync(join(ROOT, 'supabase/test/shim.sql'), 'utf8'));
  sql(readFileSync(join(ROOT, 'supabase/schema.sql'), 'utf8'));
  sql(readFileSync(join(ROOT, 'supabase/schema.sql'), 'utf8')); // 두 번 실행해도 괜찮은지
  sql(readFileSync(join(ROOT, 'supabase/operations/series-enable.sql'), 'utf8')); // 연재 묶기 켜기 파일도 그대로 실행돼야 해요
  sql(`insert into auth.users (id) values ${[A, B, C, ...R].map((id) => `('${id}')`).join(',')};`);
  sql(`insert into public.profiles (id, nickname, age_confirmed) values ('${A}', '작가A', true);`, A);
  sql(`insert into public.profiles (id, nickname, age_confirmed) values ('${B}', '독자B', true);`, B);
  R.forEach((id, i) => sql(`insert into public.profiles (id, nickname, age_confirmed) values ('${id}', '신고자${i}', true);`, id));
});

after(() => {
  if (!dir) return;
  asPg(join(BIN, 'pg_ctl'), ['-D', join(dir, 'data'), '-m', 'immediate', 'stop']);
  rmSync(dir, { recursive: true, force: true });
});

const t = (name, fn) => test(name, { skip: AVAILABLE ? false : 'PostgreSQL이 없어서 건너뜀' }, fn);

// ── 가입 ──
t('만 14세 확인 없이는 가입(프로필) 불가', () => {
  fails(() => sql(`insert into public.profiles (id, nickname, age_confirmed) values ('${C}', '미성년', false);`, C), /check constraint/);
});
t('남의 아이디로 프로필을 만들 수 없음', () => {
  fails(() => sql(`insert into public.profiles (id, nickname, age_confirmed) values ('${C}', '사칭', true);`, B), /row-level security/);
});
t('남의 닉네임을 바꿀 수 없음', () => {
  assert.equal(sql(`update public.profiles set nickname = '바꿈' where id = '${A}' returning id;`, B), '');
  assert.equal(sql(`select nickname from public.profiles where id = '${A}';`), '작가A');
});

// ── 작품 올리기 ──
t('로그인 안 하면 작품을 올릴 수 없음', () => {
  fails(() => newWork('anon'), /permission denied/);
});
t('닉네임 등록(가입) 전에는 작품을 올릴 수 없음', () => {
  fails(() => newWork(C), /foreign key/);
});
t('작가를 남으로 지정해서 올릴 수 없음', () => {
  fails(() => sql(`insert into public.works (author_id, title, category, format, story) values ('${A}', '사칭', 'dream', 'general', ${STORY});`, B), /permission denied/);
});
t('올린 작품의 작가는 자동으로 본인', () => {
  const id = newWork(B, { title: 'B의 작품' });
  assert.equal(sql(`select author_id from public.works where id = '${id}';`), B);
});
t('표지 이미지를 올리면 출처가 꼭 있어야 함', () => {
  fails(() => sql(`insert into public.works (title, category, format, story, cover_path) values ('표지', 'dream', 'general', ${STORY}, '${A}/a.png');`, A), /cover_needs_source/);
  sql(`insert into public.works (title, category, format, story, cover_path, cover_source) values ('표지', 'dream', 'general', ${STORY}, '${A}/a.png', 'ai');`, A);
});

// ── 수정·삭제 ──
t('남의 작품은 고칠 수 없음', () => {
  const id = newWork(A, { title: '원래 제목' });
  assert.equal(sql(`update public.works set title = '해킹' where id = '${id}' returning id;`, B), '');
  fails(() => sql(`update public.works set title = '해킹' where id = '${id}';`, 'anon'), /permission denied/);
  assert.equal(sql(`select title from public.works where id = '${id}';`), '원래 제목');
});
t('남의 작품은 지울 수 없음', () => {
  const id = newWork(A);
  assert.equal(sql(`delete from public.works where id = '${id}' returning id;`, B), '');
  fails(() => sql(`delete from public.works where id = '${id}';`, 'anon'), /permission denied/);
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`), '1');
});
t('내 작품은 고치고 지울 수 있음', () => {
  const id = newWork(A);
  assert.equal(sql(`update public.works set title = '고침' where id = '${id}' returning title;`, A), '고침');
  assert.equal(sql(`delete from public.works where id = '${id}' returning id;`, A), id);
});
t('내 작품을 남에게 넘길 수 없음 (작가 바꾸기 불가)', () => {
  const id = newWork(A);
  fails(() => sql(`update public.works set author_id = '${B}' where id = '${id}';`, A), /permission denied/);
});

// ── 비공개 ──
t('비공개 작품은 남에게 안 보이고 목록에도 없음', () => {
  const id = newWork(A, { visibility: 'private', title: '비밀' });
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`, B), '0');
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`, 'anon'), '0');
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`, A), '1', '작가 본인은 보임');
});
t('비공개 작품: 비밀번호가 맞아야만 열림', () => {
  const id = newWork(A, { visibility: 'private' });
  sql(`select public.set_work_password('${id}', 'rain1234');`, A);
  assert.equal(sql(`select count(*) from public.open_private_work('${id}', 'wrong');`, 'anon'), '0');
  assert.equal(sql(`select count(*) from public.open_private_work('${id}', '');`, 'anon'), '0');
  assert.equal(sql(`select id from public.open_private_work('${id}', 'rain1234');`, 'anon'), id);
});
t('비밀번호는 아무도 직접 읽을 수 없고, 남이 바꿀 수도 없음', () => {
  const id = newWork(A, { visibility: 'private' });
  sql(`select public.set_work_password('${id}', 'rain1234');`, A);
  fails(() => sql('select * from public.work_passwords;', A), /permission denied/);
  fails(() => sql('select * from public.work_passwords;', 'anon'), /permission denied/);
  fails(() => sql(`select public.set_work_password('${id}', 'hacked');`, B), /본인 작품이 아니에요/);
  fails(() => sql(`select public.set_work_password('${id}', 'hacked');`, 'anon'), /permission denied/);
  assert.equal(sql(`select count(*) from public.open_private_work('${id}', 'rain1234');`, 'anon'), '1');
});
t('공개 작품은 비밀번호 함수로 열리지 않음 (비공개 전용)', () => {
  const id = newWork(A);
  assert.equal(sql(`select count(*) from public.open_private_work('${id}', 'x');`, 'anon'), '0');
});

// ── 신고·블라인드 ──
t('로그인 안 하면 신고할 수 없고, 자기 작품도 신고 불가', () => {
  const id = newWork(A);
  fails(() => sql(`insert into public.reports (work_id, reason) values ('${id}', 'spam');`, 'anon'), /permission denied/);
  fails(() => sql(`insert into public.reports (work_id, reason) values ('${id}', 'spam');`, A), /row-level security/);
});
t('같은 사람이 두 번 신고할 수 없음, 남의 신고 내역은 안 보임', () => {
  const id = newWork(A);
  sql(`insert into public.reports (work_id, reason) values ('${id}', 'spam');`, B);
  fails(() => sql(`insert into public.reports (work_id, reason) values ('${id}', 'hate');`, B), /duplicate key/);
  assert.equal(sql(`select count(*) from public.reports where work_id = '${id}';`, A), '0');
});
t('신고 5명이면 자동 블라인드 → 독자에게 안 보이고, 작가는 풀 수 없음', () => {
  const id = newWork(A, { title: '문제작' });
  R.slice(0, 4).forEach((r) => sql(`insert into public.reports (work_id, reason) values ('${id}', 'spam');`, r));
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`, 'anon'), '1', '4명까지는 보임');
  sql(`insert into public.reports (work_id, reason) values ('${id}', 'spam');`, R[4]);
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`, 'anon'), '0');
  assert.equal(sql(`select count(*) from public.works where id = '${id}';`, B), '0');
  assert.equal(sql(`select blinded from public.works where id = '${id}';`, A), 't', '작가는 블라인드 상태를 볼 수 있음');
  fails(() => sql(`update public.works set blinded = false where id = '${id}';`, A), /permission denied/);
});

// ── 엔딩 달성률 ──
t('달성률 기록: 함수로만 올릴 수 있고, 없는 엔딩은 무시', () => {
  const id = newWork(A);
  sql(`select public.record_play('${id}'); select public.record_play('${id}');`, 'anon');
  sql(`select public.record_ending('${id}', 'good');`, 'anon');
  sql(`select public.record_ending('${id}', 'fake');`, 'anon');
  assert.equal(sql(`select plays from public.work_stats where work_id = '${id}';`, 'anon'), '2');
  assert.equal(sql(`select ending_id || ':' || reaches from public.ending_stats where work_id = '${id}';`, 'anon'), 'good:1');
  fails(() => sql(`update public.work_stats set plays = 9999 where work_id = '${id}';`, B), /permission denied/);
  fails(() => sql(`insert into public.ending_stats (work_id, ending_id, reaches) values ('${id}', 'bad', 999);`, 'anon'), /permission denied/);
});

// ── 표지 이미지 저장소 ──
t('표지는 내 폴더에만 올리고, 남의 파일은 못 지움', () => {
  sql(`insert into storage.objects (bucket_id, name) values ('covers', '${A}/cover.png');`, A);
  fails(() => sql(`insert into storage.objects (bucket_id, name) values ('covers', '${A}/fake.png');`, B), /row-level security/);
  fails(() => sql(`insert into storage.objects (bucket_id, name) values ('covers', 'x.png');`, 'anon'), /row-level security/);
  assert.equal(sql(`delete from storage.objects where name = '${A}/cover.png' returning name;`, B), '');
  assert.equal(sql(`delete from storage.objects where name = '${A}/cover.png' returning name;`, A), `${A}/cover.png`);
});

// ── 첫 화면 목록(work_list)·원작·인기 태그 ──
t('목록 표에도 남의 비공개·블라인드 작품은 안 보이고, 본문(story)은 없음', () => {
  const pub = newWork(A, { title: '목록공개' });
  const priv = newWork(A, { title: '목록비공개', visibility: 'private' });
  const visible = (who) => sql(`select string_agg(title, ',' order by title) from public.work_list where title like '목록%';`, who);
  assert.equal(visible('anon'), '목록공개');
  assert.equal(visible(B), '목록공개');
  assert.equal(visible(A), '목록공개,목록비공개', '작가 본인은 자기 비공개 작품이 보임');
  fails(() => sql(`select story from public.work_list limit 1;`, 'anon'), /column "story" does not exist/);
  assert.equal(sql(`select author_nickname from public.work_list where id = '${pub}';`, 'anon'), '작가A');
  assert.ok(priv);
});
t('목록 표로는 작품을 고치거나 지울 수 없음', () => {
  const id = newWork(A, { title: '목록고침' });
  const blocked = /permission denied|cannot (update|delete from|insert into) view/;
  fails(() => sql(`update public.work_list set title = '해킹' where id = '${id}';`, A), blocked);
  fails(() => sql(`delete from public.work_list where id = '${id}';`, B), blocked);
  fails(() => sql(`insert into public.work_list (title) values ('x');`, 'anon'), blocked);
  assert.equal(sql(`select title from public.works where id = '${id}';`), '목록고침');
});
t('원작은 50자까지, 작가 본인이 쓸 수 있음', () => {
  const id = sql(`insert into public.works (title, category, format, story, fandom) values ('원작', 'fanfic', 'general', ${STORY}, '원작테스트') returning id;`, A);
  assert.equal(sql(`select fandom from public.work_list where id = '${id}';`, 'anon'), '원작테스트');
  fails(() => sql(`update public.works set fandom = '${'가'.repeat(51)}' where id = '${id}';`, A), /works_fandom_check/);
  assert.equal(sql(`update public.works set fandom = '바꿈' where id = '${id}' returning id;`, B), '', '남의 원작은 못 바꿈');
});
t('인기 태그는 공개 작품만 셈 (비공개 작품의 원작은 안 드러남)', () => {
  sql(`insert into public.works (title, category, format, story, fandom, visibility) values ('비밀', 'fanfic', 'general', ${STORY}, '숨은원작', 'private');`, A);
  sql(`insert into public.works (title, category, format, story, fandom) values ('인기1', 'fanfic', 'general', ${STORY}, '인기원작'), ('인기2', 'dream', 'general', ${STORY}, '인기원작');`, B);
  const tags = sql(`select kind || ':' || tag || ':' || works from public.popular_tags(50);`, 'anon').split('\n');
  assert.ok(tags.includes('fandom:인기원작:2'));
  assert.ok(!tags.some((x) => x.includes('숨은원작')));
  const asAuthor = sql(`select count(*) from public.popular_tags(50) where tag = '숨은원작';`, A);
  assert.equal(asAuthor, '0', '작가 본인에게도 공개 작품만 셈');
});
t('많이 읽힌 순: 읽은 사람 수가 목록 표에 보임', () => {
  const id = newWork(B, { title: '읽힌작품' });
  sql(`select public.record_play('${id}'); select public.record_play('${id}'); select public.record_play('${id}');`, 'anon');
  assert.equal(sql(`select plays from public.work_list where id = '${id}';`, 'anon'), '3');
});

// ── 반응: 좋아요·북마크·리포스트·여운 키워드 ──
const stat = (id, col) => sql(`select ${col} from public.work_list where id = '${id}';`, 'anon');

t('좋아요·리포스트·북마크: 누르면 숫자가 오르고, 취소하면 내려감', () => {
  const id = newWork(A, { title: '반응' });
  for (const table of ['likes', 'reposts', 'bookmarks']) {
    sql(`insert into public.${table} (work_id) values ('${id}');`, B);
    sql(`insert into public.${table} (work_id) values ('${id}');`, R[0]);
    assert.equal(stat(id, table), '2', table);
    sql(`delete from public.${table} where work_id = '${id}';`, B);
    assert.equal(stat(id, table), '1', `${table} 취소`);
  }
});
t('로그인 안 하면 반응을 누를 수 없고, 한 사람이 두 번 누를 수 없음', () => {
  const id = newWork(A);
  fails(() => sql(`insert into public.likes (work_id) values ('${id}');`, 'anon'), /permission denied/);
  fails(() => sql(`insert into public.likes (work_id) values ('${id}');`, C), /foreign key|row-level security/);
  sql(`insert into public.likes (work_id) values ('${id}');`, B);
  fails(() => sql(`insert into public.likes (work_id) values ('${id}');`, B), /duplicate key/);
});
t('남의 이름으로 누르거나, 남의 반응을 취소할 수 없음', () => {
  const id = newWork(A);
  fails(() => sql(`insert into public.likes (work_id, user_id) values ('${id}', '${A}');`, B), /permission denied/);
  sql(`insert into public.likes (work_id) values ('${id}');`, A);
  assert.equal(sql(`delete from public.likes where work_id = '${id}' returning user_id;`, B), '');
  assert.equal(stat(id, 'likes'), '1');
});
t('누가 북마크했는지는 본인만 봄 (숫자만 공개)', () => {
  const id = newWork(A);
  sql(`insert into public.bookmarks (work_id) values ('${id}');`, B);
  assert.equal(sql(`select count(*) from public.bookmarks where work_id = '${id}';`, A), '0', '작가도 누가 했는지 모름');
  assert.equal(sql(`select count(*) from public.bookmarks where work_id = '${id}';`, B), '1');
  fails(() => sql('select * from public.bookmarks;', 'anon'), /permission denied/);
  assert.equal(stat(id, 'bookmarks'), '1');
});
t('비공개·블라인드 작품에는 반응을 누를 수 없음 (있는지도 모름)', () => {
  const id = newWork(A, { visibility: 'private' });
  for (const table of ['likes', 'reposts', 'bookmarks']) {
    fails(() => sql(`insert into public.${table} (work_id) values ('${id}');`, B), /row-level security/);
  }
  fails(() => sql(`insert into public.afterglow_votes (work_id, keyword) values ('${id}', '여운');`, B), /row-level security/);
});
t('반응이 있어도 작가는 작품을 지울 수 있음', () => {
  const id = newWork(A);
  sql(`insert into public.likes (work_id) values ('${id}'); insert into public.bookmarks (work_id) values ('${id}');`, B);
  assert.equal(sql(`delete from public.works where id = '${id}' returning id;`, A), id);
  assert.equal(sql(`select count(*) from public.likes where work_id = '${id}';`), '0');
});
t('숫자는 직접 고칠 수 없음 (함수가 자동으로만)', () => {
  const id = newWork(A);
  fails(() => sql(`update public.work_stats set likes = 9999 where work_id = '${id}';`, A), /permission denied/);
  fails(() => sql(`select public.count_reaction();`, B), /permission denied/);
});
t('여운 키워드: 정해진 목록만, 한 작품에 3개까지, 비공개 작품은 모아 보기에서 빠짐', () => {
  const id = newWork(A, { title: '여운작품' });
  fails(() => sql(`insert into public.afterglow_votes (work_id, keyword) values ('${id}', '<script>');`, B), /check constraint/);
  for (const k of ['여운', '새벽감성', '반전']) sql(`insert into public.afterglow_votes (work_id, keyword) values ('${id}', '${k}');`, B);
  fails(() => sql(`insert into public.afterglow_votes (work_id, keyword) values ('${id}', '소름');`, B), /3개까지/);
  sql(`insert into public.afterglow_votes (work_id, keyword) values ('${id}', '여운');`, R[1]);
  assert.equal(sql(`select votes from public.afterglow_works('여운') where work_id = '${id}';`, 'anon'), '2');
  assert.equal(sql(`select count(*) from public.afterglow_votes where work_id = '${id}';`, A), '0', '누가 골랐는지는 안 보임');
  sql(`update public.works set visibility = 'private' where id = '${id}';`, A);
  assert.equal(sql(`select count(*) from public.afterglow_works('여운') where work_id = '${id}';`, 'anon'), '0');
});
t('외모 묘사·첫 문장·분량: 정해진 값만, 목록 표에 보임', () => {
  const id = sql(`insert into public.works (title, category, format, story, appearance, hook, chars) values ('밀도', 'dream', 'interactive', ${STORY}, 'described', '첫 줄', 2400) returning id;`, A);
  assert.equal(sql(`select appearance || '|' || hook || '|' || chars from public.work_list where id = '${id}';`, 'anon'), 'described|첫 줄|2400');
  fails(() => sql(`update public.works set appearance = 'x' where id = '${id}';`, A), /works_appearance_check/);
  fails(() => sql(`update public.works set hook = '${'가'.repeat(201)}' where id = '${id}';`, A), /works_hook_check/);
});
t('여운 키워드 목록이 화면 코드(catalog.js)와 같음', async () => {
  const { AFTERGLOW_KEYWORDS } = await import('../js/platform/catalog.js');
  const fromSql = readFileSync(join(ROOT, 'supabase/schema.sql'), 'utf8').match(/keyword in \(([^)]+)\)/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  assert.deepEqual(AFTERGLOW_KEYWORDS, fromSql);
});

// ── 댓글 · 응원 쪽지 · 막힘 제보 · 작가 링크 ──
t('댓글: 로그인한 사람만 본인 이름으로, 누구나 읽음, 숫자가 셈', () => {
  const id = newWork(A, { title: '댓글작품' });
  fails(() => sql(`insert into public.comments (work_id, body) values ('${id}', '안녕');`, 'anon'), /permission denied/);
  fails(() => sql(`insert into public.comments (work_id, body, user_id) values ('${id}', '사칭', '${A}');`, B), /permission denied/);
  sql(`insert into public.comments (work_id, body) values ('${id}', '재밌어요');`, B);
  assert.equal(sql(`select user_id from public.comments where work_id = '${id}';`, B), B);
  assert.equal(sql(`select body from public.comments where work_id = '${id}';`, 'anon'), '재밌어요');
  assert.equal(stat(id, 'comments'), '1');
  fails(() => sql(`insert into public.comments (work_id, body) values ('${id}', '   ');`, B), /check constraint/);
});
t('댓글: 고칠 수 없고, 남의 댓글은 못 지움. 작가는 자기 작품 댓글을 지울 수 있음', () => {
  const id = newWork(A);
  const c1 = sql(`insert into public.comments (work_id, body) values ('${id}', 'B의 댓글') returning id;`, B);
  const c2 = sql(`insert into public.comments (work_id, body) values ('${id}', 'R의 댓글') returning id;`, R[2]);
  fails(() => sql(`update public.comments set body = '바꿈' where id = ${c1};`, B), /permission denied/);
  assert.equal(sql(`delete from public.comments where id = ${c1} returning id;`, R[2]), '', '남의 댓글');
  assert.equal(sql(`delete from public.comments where id = ${c1} returning id;`, A), c1, '작가가 정리');
  assert.equal(sql(`delete from public.comments where id = ${c2} returning id;`, R[2]), c2, '본인');
  assert.equal(stat(id, 'comments'), '0');
});
t('댓글 끄기: 끄면 아무도 못 쓰고 못 봄 (작가 본인은 지난 댓글을 봄)', () => {
  const id = newWork(A);
  sql(`insert into public.comments (work_id, body) values ('${id}', '켜져 있을 때');`, B);
  sql(`update public.works set comments_off = true where id = '${id}';`, A);
  fails(() => sql(`insert into public.comments (work_id, body) values ('${id}', '꺼진 뒤');`, B), /row-level security/);
  assert.equal(sql(`select count(*) from public.comments where work_id = '${id}';`, 'anon'), '0');
  assert.equal(sql(`select count(*) from public.comments where work_id = '${id}';`, B), '0');
  assert.equal(sql(`select count(*) from public.comments where work_id = '${id}';`, A), '1');
  assert.equal(sql(`update public.works set comments_off = false where id = '${id}' returning id;`, B), '', '남이 다시 켤 수 없음');
  assert.equal(sql(`select comments_off from public.works where id = '${id}';`), 't');
});
t('비공개 작품의 댓글은 보이지 않고, 쓸 수도 없음', () => {
  const id = newWork(A, { visibility: 'private' });
  sql(`insert into public.comments (work_id, body) values ('${id}', '작가 메모');`, A);
  assert.equal(sql(`select count(*) from public.comments where work_id = '${id}';`, 'anon'), '0');
  assert.equal(sql(`select count(*) from public.comments where work_id = '${id}';`, B), '0');
  fails(() => sql(`insert into public.comments (work_id, body) values ('${id}', '몰래');`, B), /row-level security/);
});
t('댓글 도배 방지: 1분에 5개까지', () => {
  const id = newWork(A);
  for (let i = 0; i < 5; i++) sql(`insert into public.comments (work_id, body) values ('${id}', '${i}');`, R[3]);
  fails(() => sql(`insert into public.comments (work_id, body) values ('${id}', '여섯');`, R[3]), /너무 빨리/);
});
t('응원 쪽지: 작가만 읽고, 보낸 사람은 작가도 알 수 없음', () => {
  const id = newWork(A, { title: '응원작품' });
  fails(() => sql(`insert into public.cheer_notes (work_id, body) values ('${id}', '응원');`, 'anon'), /permission denied/);
  sql(`insert into public.cheer_notes (work_id, body, ending_id) values ('${id}', '최고예요', 'good');`, B);
  assert.equal(sql(`select body from public.cheer_notes where work_id = '${id}';`, A), '최고예요');
  fails(() => sql(`select sender_id from public.cheer_notes where work_id = '${id}';`, A), /permission denied/);
  assert.equal(sql(`select count(*) from public.cheer_notes where work_id = '${id}';`, B), '0', '보낸 사람도 다시 못 봄');
  assert.equal(sql(`select count(*) from public.cheer_notes where work_id = '${id}';`, R[0]), '0', '다른 사람');
  fails(() => sql('select body from public.cheer_notes;', 'anon'), /permission denied/);
  fails(() => sql(`insert into public.cheer_notes (work_id, body, sender_id) values ('${id}', '사칭', '${R[0]}');`, B), /permission denied/);
  assert.equal(sql(`delete from public.cheer_notes where work_id = '${id}' returning id;`, B), '', '보낸 사람이 지울 수 없음');
  assert.notEqual(sql(`delete from public.cheer_notes where work_id = '${id}' returning id;`, A), '', '작가는 정리 가능');
});
t('응원 쪽지: 한 작품에 하루 3번까지, 비공개 작품에는 보낼 수 없음', () => {
  const id = newWork(A);
  for (let i = 0; i < 3; i++) sql(`insert into public.cheer_notes (work_id, body) values ('${id}', '응원${i}');`, R[4]);
  fails(() => sql(`insert into public.cheer_notes (work_id, body) values ('${id}', '넷');`, R[4]), /하루 3번/);
  const hidden = newWork(A, { visibility: 'private' });
  fails(() => sql(`insert into public.cheer_notes (work_id, body) values ('${hidden}', '몰래');`, B), /row-level security/);
});
t('막힘 제보: 로그인 없이 보낼 수 있고, 있는 장면만, 작가만 봄', () => {
  const id = sql(`insert into public.works (title, category, format, story) values ('막힘', 'dream', 'interactive', '{"scenes":{"s1":{},"s2":{}},"endings":{}}') returning id;`, A);
  sql(`select public.report_stuck('${id}', 's2', 3); select public.report_stuck('${id}', 's2', 3);`, 'anon');
  sql(`select public.report_stuck('${id}', 'nope', 0);`, B);
  sql(`select public.report_stuck('${id}', 's1', -5);`, B);
  assert.equal(sql(`select scene_id || ':' || block_index || ':' || reports from public.stuck_reports where work_id = '${id}';`, A), 's2:3:2');
  assert.equal(sql(`select count(*) from public.stuck_reports where work_id = '${id}';`, B), '0');
  fails(() => sql('select * from public.stuck_reports;', 'anon'), /permission denied/);
  fails(() => sql(`insert into public.stuck_reports (work_id, scene_id, block_index) values ('${id}', 's1', 0);`, B), /permission denied/);
  fails(() => sql(`update public.stuck_reports set reports = 0 where work_id = '${id}';`, A), /permission denied/);
});
t('작가 링크: https만, 2개까지, 이름 20자까지', () => {
  const id = newWork(A);
  const set = (json) => sql(`update public.works set links = '${json}' where id = '${id}' returning id;`, A);
  assert.equal(set('[{"label":"X","url":"https://x.com/me"},{"label":"포스타입","url":"https://posty.pe/abc?x=1"}]'), id);
  for (const bad of [
    '[{"label":"악성","url":"javascript:alert(1)"}]',
    '[{"label":"http","url":"http://x.com"}]',
    '[{"label":"따옴표","url":"https://x.com/\\"onmouseover"}]',
    '[{"label":"","url":"https://x.com"}]',
    `[{"label":"${'가'.repeat(21)}","url":"https://x.com"}]`,
    '[{"label":"a","url":"https://a.com"},{"label":"b","url":"https://b.com"},{"label":"c","url":"https://c.com"}]',
    '[{"label":"a","url":"https://a.com","extra":1}]',
    '{"label":"a"}',
  ]) fails(() => set(bad), /works_links_check/, bad);
  assert.equal(sql(`update public.works set links = '[]' where id = '${id}' returning id;`, B), '', '남의 작품 링크는 못 바꿈');
});
t('연재 묶기: 내 작품끼리만, 남의 첫 화·남의 작품은 불가', () => {
  const root = newWork(A, { title: '연재 1화' });
  const ep2 = newWork(A, { title: '연재 2화' });
  const hidden = newWork(A, { title: '연재 3화', visibility: 'private' });
  const other = newWork(B, { title: '남의 작품' });
  const link = (id, to, no, who) => sql(`update public.works set series_id = '${to}', series_no = ${no} where id = '${id}' returning id;`, who);
  assert.equal(link(ep2, root, 2, A), ep2);
  assert.equal(link(hidden, root, 3, A), hidden);
  // B가 자기 작품을 A의 연재에 끼워 넣기 → 막힘
  fails(() => link(other, root, 4, B), /내 작품에만/);
  // B가 A의 회차를 자기 쪽으로 옮기거나 풀기 → 0줄 (RLS)
  assert.equal(link(ep2, other, 2, B), '');
  assert.equal(sql(`update public.works set series_id = null, series_no = null where id = '${ep2}' returning id;`, B), '');
  assert.equal(sql(`update public.works set series_done = true where id = '${root}' returning id;`, B), '', '남의 연재 완결 표시 불가');
  assert.equal(sql(`update public.works set series_done = true where id = '${root}' returning id;`, A), root);
  // 이어 묶기·같은 번호·자기 자신 → 막힘
  const ep4 = newWork(A, { title: '연재 4화' });
  fails(() => link(ep4, ep2, 2, A), /이미 다른 작품의 회차/);
  fails(() => link(ep4, root, 2, A), /duplicate key/);
  fails(() => link(root, root, 2, A), /works_series_check|다른 회차가 묶여/);
  fails(() => link(root, ep4, 2, A), /다른 회차가 묶여/);
  // 목록: 비공개 회차는 세지 않고, 로그인 안 한 사람에게도 비공개 회차는 안 보임
  assert.equal(sql(`select episode_count from public.work_list where id = '${root}';`, 'anon'), '1');
  assert.equal(sql(`select count(*) from public.works where series_id = '${root}';`, 'anon'), '1');
  // 첫 화를 지우면 회차는 남고 묶음만 풀림
  sql(`delete from public.works where id = '${root}';`, A);
  assert.equal(sql(`select coalesce(series_id::text, 'none') from public.works where id = '${ep2}';`, A), 'none');
});
