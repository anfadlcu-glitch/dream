/**
 * 여권 도장 (passport): 여권이 떠올라 표지가 열리고, 비자 면에 도장이 쾅 → 비자 카드가 미끄러져 나와요.
 * (쿼카 근거노트 입국심사 연출을 소설 연출로)
 *
 * 원고:
 *   [여권 도장]
 *     표지: 대한민국 | REPUBLIC OF KOREA | 여권 | PASSPORT
 *     머리: VISA PAGE | ENTRY · 입국
 *     본문: 심사관이 여권을 한참 들여다봤다.      (> 다음 줄, {{글꾸: …}} 꾸미기)
 *     도장: GRANTED | COMMONWEALTH OF QUOKKA | SYDNEY · ARRIVAL
 *     날짜: 오늘                                   (또는 16 DEC 2026 같은 글)
 *     도장색: 초록                                 (초록·노랑·빨강·파랑·검정)
 *     비자: AUSTRALIAN VISA | 417 | WORKING HOLIDAY | 워킹홀리데이 · 1년   (비자: 없음 = 카드 없이)
 *     비자색: 초록                                 (초록·금색·와인·남색)
 *     칸: NAME | QUOKKA TRAVELLER                  (4칸까지)
 *     아래줄: P<KOR<<QUOKKA<<TRAVELLER<<<<
 *     찍기: 탭                                     (자동 = 저절로, 탭 = 독자가 눌러야 쾅)
 *     색종이: 끄기
 */

export const PASSPORT_LIMITS = Object.freeze({ short: 40, body: 600, bodyRaw: 2400, rows: 4, mrz: 90 });
export const STAMP_COLORS = ['green', 'amber', 'red', 'blue', 'black'];
export const STAMP_COLOR_NAMES = { green: '초록', amber: '노랑', red: '빨강', blue: '파랑', black: '검정' };
export const VISA_COLORS = ['green', 'gold', 'wine', 'navy'];
export const VISA_COLOR_NAMES = { green: '초록', gold: '금색', wine: '와인', navy: '남색' };

const STAMP_WORDS = { 초록: 'green', 녹색: 'green', 노랑: 'amber', 주황: 'amber', 빨강: 'red', 빨간: 'red', 파랑: 'blue', 파란: 'blue', 검정: 'black', 검은: 'black' };
const VISA_WORDS = { 초록: 'green', 녹색: 'green', 금색: 'gold', 금: 'gold', 노랑: 'gold', 와인: 'wine', 빨강: 'wine', 남색: 'navy', 파랑: 'navy' };

const s = (v, max = PASSPORT_LIMITS.short) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function defaultPassport() {
  return {
    type: 'passport',
    cover: { country: '대한민국', countryEn: 'REPUBLIC OF KOREA', title: '여권', titleEn: 'PASSPORT' },
    head: ['VISA PAGE', 'ENTRY · 입국'],
    body: '',
    stamp: { word: 'GRANTED', top: 'COMMONWEALTH OF QUOKKA', bottom: 'SYDNEY · ARRIVAL', date: '', color: 'green' },
    visa: { on: true, label: 'AUSTRALIAN VISA', code: '417', title: 'WORKING HOLIDAY', sub: '워킹홀리데이 비자 · 1년', color: 'green',
      rows: [{ k: 'NAME', v: 'QUOKKA TRAVELLER' }, { k: 'VALID', v: 'UNTIL YOU GO HOME' }] },
    mrz: 'P<KOR<<QUOKKA<<TRAVELLER<<<<<<<<<<<<',
    tap: false, confetti: true,
  };
}

/** 화면 블록 정리: 정해진 칸·값만 (글은 글자로만) */
export function normalizePassport(b) {
  const d = defaultPassport();
  const c = b.cover && typeof b.cover === 'object' ? b.cover : {};
  b.cover = { country: s(c.country), countryEn: s(c.countryEn), title: s(c.title), titleEn: s(c.titleEn) };
  b.head = (Array.isArray(b.head) ? b.head : []).slice(0, 2).map((x) => s(x));
  while (b.head.length < 2) b.head.push('');
  b.body = typeof b.body === 'string' ? b.body.slice(0, PASSPORT_LIMITS.bodyRaw) : '';
  const st = b.stamp && typeof b.stamp === 'object' ? b.stamp : {};
  b.stamp = { word: s(st.word, 16) || d.stamp.word, top: s(st.top), bottom: s(st.bottom), date: s(st.date, 24),
    color: STAMP_COLORS.includes(st.color) ? st.color : 'green' };
  const v = b.visa && typeof b.visa === 'object' ? b.visa : {};
  b.visa = { on: v.on !== false, label: s(v.label), code: s(v.code, 16), title: s(v.title), sub: s(v.sub, 60),
    color: VISA_COLORS.includes(v.color) ? v.color : 'green',
    rows: (Array.isArray(v.rows) ? v.rows : []).filter((r) => r && typeof r === 'object').slice(0, PASSPORT_LIMITS.rows)
      .map((r) => ({ k: s(r.k, 16), v: s(r.v) })) };
  b.mrz = s(b.mrz, PASSPORT_LIMITS.mrz);
  b.tap = b.tap === true;
  b.confetti = b.confetti !== false;
  return b;
}

/** 도장 날짜: 비었거나 '오늘'이면 읽는 날 (16 DEC 2026) */
export function stampDate(date, now = new Date()) {
  if (date && !/^오늘$/.test(date.trim())) return date;
  const m = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[now.getMonth()];
  return `${String(now.getDate()).padStart(2, '0')} ${m} ${now.getFullYear()}`;
}

const split = (v) => v.split('|').map((x) => x.trim());

/**
 * [여권 도장] 아래 한 줄 → 블록에 반영. 반환: 경고 글 (없으면 '')
 * @param {any} b
 * @param {{ field: string | null, rows?: boolean }} state  본문 > 이어 쓰기 · 칸 줄을 썼는지
 */
export function readPassportLine(b, t, state) {
  const cont = t.match(/^>\s?(.*)$/);
  if (cont) {
    if (state.field !== 'body') return '"> 다음 줄"은 "본문:" 줄 아래에 써요.';
    b.body += `\n${cont[1]}`;
    return '';
  }
  const kv = t.match(/^([^:：]{1,6})\s*[:：]\s*(.*)$/);
  if (!kv) return '여권 도장 아래에는 표지: · 머리: · 본문: · 도장: · 날짜: · 도장색: · 비자: · 비자색: · 칸: · 아래줄: · 찍기: · 색종이: 줄을 써요.';
  const key = kv[1].replace(/\s/g, '');
  const value = kv[2].trim();
  state.field = null;
  if (key === '표지') {
    const [country = '', countryEn = '', title = '', titleEn = ''] = split(value);
    b.cover = { country, countryEn, title, titleEn };
  } else if (key === '머리') {
    const [a = '', z = ''] = split(value);
    b.head = [a, z];
  } else if (key === '본문') {
    b.body = kv[2];
    state.field = 'body';
  } else if (key === '도장') {
    const [word = '', top = '', bottom = ''] = split(value);
    Object.assign(b.stamp, { word, top, bottom });
  } else if (key === '날짜') b.stamp.date = value;
  else if (key === '도장색') {
    const c = STAMP_WORDS[value];
    if (!c) return `도장색은 ${Object.values(STAMP_COLOR_NAMES).join('·')} 중에서 골라 주세요.`;
    b.stamp.color = c;
  } else if (key === '비자') {
    if (/^(없음|끄기|안\s*보임)$/.test(value)) { b.visa.on = false; return ''; }
    const [label = '', code = '', title = '', sub = ''] = split(value);
    Object.assign(b.visa, { on: true, label, code, title, sub });
  } else if (key === '비자색') {
    const c = VISA_WORDS[value];
    if (!c) return `비자색은 ${Object.values(VISA_COLOR_NAMES).join('·')} 중에서 골라 주세요.`;
    b.visa.color = c;
  } else if (key === '칸') {
    if (!state.rows) { b.visa.rows = []; state.rows = true; } // 처음 칸: 줄이면 기본 칸 대신
    if (b.visa.rows.length >= PASSPORT_LIMITS.rows) return `비자 칸은 ${PASSPORT_LIMITS.rows}개까지예요.`;
    const [k = '', v = ''] = split(value);
    b.visa.rows.push({ k, v });
  } else if (key === '아래줄') b.mrz = value;
  else if (key === '찍기') {
    if (/^탭|^눌러/.test(value)) b.tap = true;
    else if (/^자동|^저절로/.test(value)) b.tap = false;
    else return '찍기는 자동 또는 탭으로 써 주세요.';
  } else if (key === '색종이') b.confetti = !/^(끄기|없음|꺼짐|아니오)$/.test(value);
  else return `여권 도장에서 모르는 줄: ${kv[1]}`;
  return '';
}

/** 블록 → 원고 (들여쓰기 indent) */
export function writePassportSource(b, indent = '  ', head = '[여권 도장]') {
  const out = [head];
  const line = (k, v) => out.push(`${indent}${k}: ${v}`);
  const c = b.cover;
  line('표지', [c.country, c.countryEn, c.title, c.titleEn].join(' | '));
  line('머리', b.head.join(' | '));
  if (b.body) {
    const [first, ...rest] = b.body.split('\n');
    line('본문', first);
    for (const r of rest) out.push(`${indent}> ${r}`);
  }
  line('도장', [b.stamp.word, b.stamp.top, b.stamp.bottom].join(' | '));
  if (b.stamp.date) line('날짜', b.stamp.date);
  line('도장색', STAMP_COLOR_NAMES[b.stamp.color]);
  if (!b.visa.on) line('비자', '없음');
  else {
    line('비자', [b.visa.label, b.visa.code, b.visa.title, b.visa.sub].join(' | '));
    line('비자색', VISA_COLOR_NAMES[b.visa.color]);
    for (const r of b.visa.rows) line('칸', `${r.k} | ${r.v}`);
  }
  if (b.mrz) line('아래줄', b.mrz);
  line('찍기', b.tap ? '탭' : '자동');
  if (!b.confetti) line('색종이', '끄기');
  return out.join('\n');
}
