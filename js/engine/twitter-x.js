/**
 * X 타임라인 (twitter_x): 커뮤 연출. 타임라인 여러 글 또는 트윗 하나, 눌러서 답글 스레드·인용 원글로 들어가요.
 * (실제 서비스 로고는 쓰지 않고 배치와 색만 따라요)
 *
 * 원고:
 *   [X: 추천]                                         (피드 이름, 비우면 추천)
 *     시작: 타임라인                                   (또는 단일 2 = 2번 트윗만)
 *     테마: 라이트                                     (라이트·딤·다크)
 *     [트윗 · 빨강 · 파랑인증] 한여름 | @hanyeoreum_live | 12분
 *     날짜: 오후 11:24 · 2026년 12월 16일
 *     본문: 오늘 방송 10분 늦어요.                     (> 다음 줄)
 *     숫자: 답글 482 · 리포스트 3420 · 마음 18900 · 조회 14.2만
 *     인용: 2                                          (2번 트윗을 인용 카드로)
 *     [멘션 · 분홍 · 이어짐 · 마음 842 · 리포스트 45] 새벽고양이 | @dawn_cat | 10분 | 매니저님 괜찮으신가요?!
 *   트윗 칸 옵션: 색 이름 · 파랑인증/골드인증 · 마음누름 · 리포스트누름 · 북마크누름
 *   멘션 칸 옵션: 색 이름 · 파랑인증/골드인증 · 이어짐(다음 답글과 줄로 이음) · 마음 N · 리포스트 N
 */

export const X_LIMITS = Object.freeze({ tweets: 12, mentions: 20, name: 30, handle: 30, time: 20, fullTime: 40, text: 600, textRaw: 2400, mention: 300, count: 12 });
export const X_THEMES = ['light', 'dim', 'dark'];
export const X_THEME_NAMES = { light: '라이트', dim: '딤', dark: '다크' };
export const X_COLORS = ['blue', 'red', 'black', 'amber', 'green', 'violet', 'pink', 'slate'];
export const X_COLOR_NAMES = { blue: '파랑', red: '빨강', black: '검정', amber: '노랑', green: '초록', violet: '보라', pink: '분홍', slate: '회색' };
export const X_VERIFIED = ['none', 'blue', 'gold'];
export const X_VERIFIED_NAMES = { none: '인증없음', blue: '파랑인증', gold: '골드인증' };

const COLOR_WORDS = { 파랑: 'blue', 파란: 'blue', 하늘: 'blue', 빨강: 'red', 빨간: 'red', 검정: 'black', 검은: 'black', 노랑: 'amber', 주황: 'amber', 초록: 'green', 녹색: 'green', 보라: 'violet', 분홍: 'pink', 핑크: 'pink', 회색: 'slate' };
const THEME_WORDS = { 라이트: 'light', 밝게: 'light', 기본: 'light', 딤: 'dim', 어둑: 'dim', 다크: 'dark', 어둡게: 'dark', 블랙: 'dark' };

const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const n = (v) => Math.max(0, Math.min(999999999, Math.round(Number(v) || 0)));
const L = X_LIMITS;

export function defaultTweet(id = 1) {
  return { id, name: '새 계정', handle: 'new_account', color: X_COLORS[(id - 1) % X_COLORS.length], verified: 'none', time: '방금', fullTime: '',
    text: '', repliesCount: '', retweets: 0, likes: 0, views: '', quotedId: null, liked: false, retweeted: false, bookmarked: false, mentions: [] };
}

export function defaultMention(id = 1) {
  return { id, name: '새 계정', handle: 'reply_account', color: 'slate', verified: 'none', time: '방금', text: '', likes: 0, retweets: 0, hasThreadNext: false };
}

export function defaultTwitterX() {
  return { type: 'twitter_x', startMode: 'timeline', singleTweetId: 1, theme: 'light', feedTitle: '추천', tweets: [] };
}

/** 블록 정리: 정해진 칸·값만 남겨요 */
export function normalizeTwitterX(b) {
  b.startMode = b.startMode === 'single' ? 'single' : 'timeline';
  b.theme = X_THEMES.includes(b.theme) ? b.theme : 'light';
  b.feedTitle = s(b.feedTitle, 20) || '추천';
  const tweets = (Array.isArray(b.tweets) ? b.tweets : []).filter((t) => t && typeof t === 'object').slice(0, L.tweets);
  const used = new Set();
  b.tweets = tweets.map((t, i) => {
    let id = Number.isInteger(t.id) && t.id > 0 && !used.has(t.id) ? t.id : 0;
    if (!id) { id = i + 1; while (used.has(id)) id += 1; }
    used.add(id);
    return {
      id, name: s(t.name, L.name), handle: s(t.handle, L.handle).replace(/^@+/, ''),
      color: X_COLORS.includes(t.color) ? t.color : 'blue', verified: X_VERIFIED.includes(t.verified) ? t.verified : 'none',
      time: s(t.time, L.time), fullTime: s(t.fullTime, L.fullTime),
      text: typeof t.text === 'string' ? t.text.slice(0, L.textRaw) : '',
      repliesCount: s(String(t.repliesCount ?? ''), L.count), retweets: n(t.retweets), likes: n(t.likes), views: s(String(t.views ?? ''), L.count),
      quotedId: Number.isInteger(t.quotedId) ? t.quotedId : null,
      liked: t.liked === true, retweeted: t.retweeted === true, bookmarked: t.bookmarked === true,
      mentions: (Array.isArray(t.mentions) ? t.mentions : []).filter((m) => m && typeof m === 'object').slice(0, L.mentions).map((m, j) => ({
        id: Number.isInteger(m.id) ? m.id : j + 1, name: s(m.name, L.name), handle: s(m.handle, L.handle).replace(/^@+/, ''),
        color: X_COLORS.includes(m.color) ? m.color : 'slate', verified: X_VERIFIED.includes(m.verified) ? m.verified : 'none',
        time: s(m.time, L.time), text: typeof m.text === 'string' ? m.text.slice(0, L.mention) : '',
        likes: n(m.likes), retweets: n(m.retweets), hasThreadNext: m.hasThreadNext === true,
      })),
    };
  });
  const ids = new Set(b.tweets.map((t) => t.id));
  for (const t of b.tweets) if (t.quotedId === t.id || !ids.has(t.quotedId)) t.quotedId = null;
  if (!ids.has(b.singleTweetId)) b.singleTweetId = b.tweets[0]?.id ?? 1;
  return b;
}

/** 1.2천 / 1.4만 */
export function formatXCount(v) {
  const x = Number(v) || 0;
  if (x >= 10000) return `${String(Math.round(x / 1000) / 10).replace(/\.0$/, '')}만`;
  if (x >= 1000) return `${String(Math.round(x / 100) / 10).replace(/\.0$/, '')}천`;
  return String(Math.max(0, Math.round(x)));
}

/** 본문 → [{ text, accent }] (@아이디 · #해시태그는 파란 글씨) */
export function xTextParts(text) {
  return String(text ?? '').split(/(@[A-Za-z0-9_]+|#[가-힣A-Za-z0-9_]+)/g).filter(Boolean)
    .map((p) => ({ text: p, accent: /^[@#]./.test(p) }));
}

/** 트윗 지우기: 인용하던 글은 인용 없음으로 */
export function removeTweet(b, id) {
  if (b.tweets.length <= 1) return false;
  b.tweets = b.tweets.filter((t) => t.id !== id);
  for (const t of b.tweets) if (t.quotedId === id) t.quotedId = null;
  if (b.singleTweetId === id) b.singleTweetId = b.tweets[0].id;
  return true;
}

const split = (v) => v.split('|').map((x) => x.trim());
const opts = (inner) => inner.split(/[·,]/).map((x) => x.trim()).filter(Boolean);

function readVerified(word) {
  if (/^파랑\s*인증|^블루\s*인증|^인증$/.test(word)) return 'blue';
  if (/^(골드|금색|노랑)\s*인증/.test(word)) return 'gold';
  if (/^인증\s*없음/.test(word)) return 'none';
  return '';
}

/**
 * [X] 아래 한 줄 → 블록에 반영. 반환: 경고 글 (없으면 '')
 * @param {any} b
 * @param {string} t
 * @param {{ field: string | null, tweet: any }} state
 */
export function readTwitterXLine(b, t, state) {
  const cont = t.match(/^>\s?(.*)$/);
  if (cont) {
    if (state.field !== 'text' || !state.tweet) return '"> 다음 줄"은 "본문:" 줄 아래에 써요.';
    state.tweet.text += `\n${cont[1]}`;
    return '';
  }
  const head = t.match(/^\[(트윗|멘션|답글)((?:\s*[·,][^\]]*)?)\]\s*(.*)$/);
  if (head) {
    state.field = null;
    const warns = [];
    const [name = '', handle = '', time = '', ...rest] = split(head[3]);
    if (head[1] === '트윗') {
      if (b.tweets.length >= L.tweets) return `트윗은 ${L.tweets}개까지예요.`;
      const id = b.tweets.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      const tw = Object.assign(defaultTweet(id), { name, handle: handle.replace(/^@+/, ''), time });
      for (const o of opts(head[2])) {
        const v = readVerified(o);
        if (v) tw.verified = v;
        else if (COLOR_WORDS[o]) tw.color = COLOR_WORDS[o];
        else if (/^마음\s*누름$/.test(o)) tw.liked = true;
        else if (/^리포스트\s*누름$/.test(o)) tw.retweeted = true;
        else if (/^북마크\s*누름$/.test(o)) tw.bookmarked = true;
        else warns.push(`트윗 칸에서 모르는 말: ${o}`);
      }
      b.tweets.push(tw);
      state.tweet = tw;
    } else {
      const tw = state.tweet;
      if (!tw) return '멘션은 [트윗 …] 줄 아래에 써요.';
      if (tw.mentions.length >= L.mentions) return `멘션은 트윗 하나에 ${L.mentions}개까지예요.`;
      const m = Object.assign(defaultMention(tw.mentions.length + 1), { name, handle: handle.replace(/^@+/, ''), time, text: rest.join(' | ') });
      for (const o of opts(head[2])) {
        const v = readVerified(o);
        const num = o.match(/^(마음|리포스트)\s*(\d+)$/);
        if (v) m.verified = v;
        else if (COLOR_WORDS[o]) m.color = COLOR_WORDS[o];
        else if (/^이어짐$|^스레드$/.test(o)) m.hasThreadNext = true;
        else if (num) m[num[1] === '마음' ? 'likes' : 'retweets'] = Number(num[2]);
        else warns.push(`멘션 칸에서 모르는 말: ${o}`);
      }
      tw.mentions.push(m);
    }
    return warns.join(' ');
  }
  const kv = t.match(/^([^:：]{1,6})\s*[:：]\s*(.*)$/);
  if (!kv) return 'X 아래에는 시작: · 테마: · [트윗 …] · 날짜: · 본문: · 숫자: · 인용: · [멘션 …] 줄을 써요.';
  const key = kv[1].replace(/\s/g, '');
  const value = kv[2].trim();
  state.field = null;
  if (key === '시작') {
    const one = value.match(/^(단일|하나|한\s*개)\s*(\d+)?/);
    if (one) { b.startMode = 'single'; b.singleTweetId = Number(one[2] ?? 1); }
    else if (/^타임라인|^여러/.test(value)) b.startMode = 'timeline';
    else return '시작은 타임라인 또는 단일 2처럼 써 주세요.';
    return '';
  }
  if (key === '테마' || key === '화면') {
    const th = THEME_WORDS[value];
    if (!th) return `테마는 ${Object.values(X_THEME_NAMES).join('·')} 중에서 골라 주세요.`;
    b.theme = th;
    return '';
  }
  const tw = state.tweet;
  if (!tw) return `${kv[1]}: 줄은 [트윗 …] 줄 아래에 써요.`;
  if (key === '날짜' || key === '시각') tw.fullTime = value;
  else if (key === '본문') { tw.text = kv[2]; state.field = 'text'; }
  else if (key === '숫자') {
    for (const part of opts(value)) {
      const m = part.match(/^(답글|리포스트|마음|조회)\s*(.+)$/);
      if (!m) return `숫자는 답글 482 · 리포스트 3420 · 마음 18900 · 조회 14.2만 처럼 써요.`;
      if (m[1] === '답글') tw.repliesCount = m[2].trim();
      else if (m[1] === '조회') tw.views = m[2].trim();
      else tw[m[1] === '마음' ? 'likes' : 'retweets'] = n(m[2].replace(/,/g, ''));
    }
  } else if (key === '인용') {
    if (/^없음$/.test(value)) tw.quotedId = null;
    else if (/^\d+$/.test(value)) tw.quotedId = Number(value);
    else return '인용은 트윗 번호로 써요. (예: 인용: 2)';
  } else return `X에서 모르는 줄: ${kv[1]}`;
  return '';
}

/** 블록 → 원고. 트윗 번호는 순서대로 다시 매겨요 */
export function writeTwitterXSource(b, indent = '  ', head = '') {
  const num = new Map(b.tweets.map((t, i) => [t.id, i + 1]));
  const out = [head || `[X: ${b.feedTitle || '추천'}]`];
  const line = (v) => out.push(`${indent}${v}`);
  if (b.startMode === 'single') line(`시작: 단일 ${num.get(b.singleTweetId) ?? 1}`);
  if (b.theme !== 'light') line(`테마: ${X_THEME_NAMES[b.theme]}`);
  for (const t of b.tweets) {
    const o = [X_COLOR_NAMES[t.color]];
    if (t.verified !== 'none') o.push(X_VERIFIED_NAMES[t.verified]);
    if (t.liked) o.push('마음누름');
    if (t.retweeted) o.push('리포스트누름');
    if (t.bookmarked) o.push('북마크누름');
    line(`[트윗 · ${o.join(' · ')}] ${t.name} | @${t.handle} | ${t.time}`);
    if (t.fullTime) line(`날짜: ${t.fullTime}`);
    if (t.text) {
      const [first, ...rest] = t.text.split('\n');
      line(`본문: ${first}`);
      for (const r of rest) line(`> ${r}`);
    }
    const c = [];
    if (t.repliesCount) c.push(`답글 ${t.repliesCount}`);
    if (t.retweets) c.push(`리포스트 ${t.retweets}`);
    if (t.likes) c.push(`마음 ${t.likes}`);
    if (t.views) c.push(`조회 ${t.views}`);
    if (c.length) line(`숫자: ${c.join(' · ')}`);
    if (t.quotedId != null && num.has(t.quotedId)) line(`인용: ${num.get(t.quotedId)}`);
    for (const m of t.mentions) {
      const mo = [X_COLOR_NAMES[m.color]];
      if (m.verified !== 'none') mo.push(X_VERIFIED_NAMES[m.verified]);
      if (m.hasThreadNext) mo.push('이어짐');
      if (m.likes) mo.push(`마음 ${m.likes}`);
      if (m.retweets) mo.push(`리포스트 ${m.retweets}`);
      line(`[멘션 · ${mo.join(' · ')}] ${m.name} | @${m.handle} | ${m.time} | ${m.text.replace(/\n/g, ' ')}`);
    }
  }
  return out.join('\n');
}
