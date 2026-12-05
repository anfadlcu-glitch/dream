// @ts-check
/**
 * 자동 연출 제안 (규칙 기반, 인터넷·AI 없이)
 *
 * 그냥 쓴 글이나 다른 곳에서 붙여 넣은 글을 읽고 "이 줄은 이 연출이 어울려요"를 찾아 줘요.
 * 바로 바꾸지 않고 제안만 해요. 작가가 하나씩(또는 전부) 골라 적용해요.
 *
 *   은우: 자?  / 카톡 내보내기 형식           → @은우: 자?        (카톡)
 *   …으로 시작하는 메시지                      → [망설임] 붙이기
 *   "한참 뒤 / 연달아" 다음 메시지              → [느림] / [빠름]
 *   쪽지를 펼쳤다 + 다음 줄 "내용"             → [접힌쪽지]
 *   구겨진 종이/편지 + 다음 줄 "내용"          → [구겨진종이]
 *   투명 잉크·자외선·레몬즙 + 다음 줄 "내용"    → [비밀잉크]
 *   【알림】 내용 / [알림] 내용                 → [시스템: 알림] (위험·경고면 [경고])
 *   ||스포|| / (스포) 내용                     → [스포]
 *   1. 2. / ① ② / ▶ 로 나열한 짧은 줄 2개 이상  → ? 선택지
 *   *** / --- / ◇                              → # 장면 나누기
 */

/** @typedef {{ id: string, kind: string, label: string, reason: string, start: number, end: number, before: string[], after: string[] }} Suggestion */

/** 이미 연출 문법인 줄 (건드리지 않음) */
const KNOWN_TAGS = /^\s*\[(시스템|경고|스포|느림|빠름|망설임|멈춤|다음 날|날짜|폰|접힌쪽지|구겨진종이|비밀잉크|선택했다면|봤다면|엔딩)\b/;
const isSyntax = (line) => /^\s*(#|@|\?|\/\/|->)/.test(line) || KNOWN_TAGS.test(line) || /^ {2,}\S/.test(line);

const QUOTES = [['"', '"'], ['“', '”'], ['「', '」'], ['『', '』'], ["'", "'"], ['‘', '’']];
/** 줄 전체가 따옴표로 감싸져 있으면 안쪽 글 */
export function unquote(line) {
  const t = line.trim();
  for (const [open, close] of QUOTES) {
    if (t.length > 2 && t.startsWith(open) && t.endsWith(close)) {
      const inner = t.slice(open.length, t.length - close.length);
      if (!inner.includes(open) && !inner.includes(close)) return inner.trim();
    }
  }
  return null;
}

const ME_NAMES = new Set(['나', 'ㅇㅇ', 'OOO', '○○', '○○○', '{이름}', '여주', '남주', '드림주']);

// 카톡 대화 줄
const KAKAO_EXPORT_PC = /^\[([^\]]{1,12})\]\s*\[(?:오전|오후)\s*\d{1,2}:\d{2}\]\s*(.+)$/; // [은우] [오후 3:12] 자?
const KAKAO_EXPORT_MOBILE = /^\d{4}\.\s*\d{1,2}\.\s*\d{1,2}\.?\s*(?:오전|오후)\s*\d{1,2}:\d{2},\s*([^:]{1,12}?)\s*:\s*(.+)$/; // 2024. 3. 2. 오후 3:12, 은우 : 자?
const KAKAO_SIMPLE = /^([^\s:：[\]"“'‘「『(0-9][^:：[\]"“「『]{0,9}?)\s*[:：]\s*(\S.*)$/; // 은우: 자?
const KAKAO_DATE = /^-{3,}\s*\d{4}년\s*(\d{1,2}월\s*\d{1,2}일)[^-]*-{3,}$/; // ------ 2024년 3월 2일 토요일 ------

/** @returns {{ name: string, text: string, strong: boolean } | null} */
function kakaoLine(line) {
  if (/^ {2,}\S/.test(line)) return null; // 선택지 아래 들여쓴 반응
  const t = line.trim();
  let m = t.match(KAKAO_EXPORT_PC) ?? t.match(KAKAO_EXPORT_MOBILE);
  if (m) return { name: m[1].trim(), text: m[2].trim(), strong: true };
  if (isSyntax(t)) return null;
  m = t.match(KAKAO_SIMPLE);
  // 이름이 두 단어를 넘거나 내용이 아주 길면 대화가 아니라 문장일 가능성이 커요
  if (m && m[1].trim().split(/\s+/).length <= 2 && m[2].length <= 200) return { name: m[1].trim(), text: m[2].trim(), strong: false };
  return null;
}

const SLOW_HINT = /(한참|뒤늦게|겨우|한참 만에|한참 뒤|한참 후)/;
const FAST_HINT = /(연달아|연속으로|쉴 새 없이|우다다|폭탄처럼|줄줄이)/;
const HESITANT = /^(\.{2,}|…)/;

// 종이 기믹
const INK_HINT = /(투명\s*잉크|비밀\s*잉크|보이지\s*않는\s*(글씨|잉크)|자외선|UV|블랙\s*라이트|레몬\s*즙|불에\s*쬐|시약)/i;
const INK_REAGENT = /(시약|약품|레몬|용액|액체|불에)/;
const CRUMPLE_HINT = /(구겨진|구깃|꾸깃|구겨\s*버린|구겨\s*진)/;
const CRUMPLE_NOUN = /(종이|편지|쪽지|메모|영수증|전단)/;
const NOTE_HINT = /(쪽지|메모지|포스트잇|접힌\s*종이|접혀\s*있던\s*종이)/;
const WRITTEN = /(적혀|쓰여|써\s*있|적힌|쓰인|이렇게)/;

// 시스템창
const SYSTEM_BRACKET = /^[【≪《<]\s*([^】≫》>]{1,30}?)\s*[】≫》>]\s*(.*)$/; // 【알림】 내용 / 【시스템: 내용】
const SYSTEM_TAG = /^\[(알림|안내|시스템 ?알림|System|SYSTEM|퀘스트|Quest|QUEST|메시지|상태창)\]\s*(.+)$/;
const DANGER = /(경고|위험|주의|WARNING|Warning|DANGER|실패|사망)/;

// 그 밖
const SPOILER = /^(?:\|\|(.+)\|\|$|\(스포\)\s*(.+)$|스포\s*[:)]\s*(.+)$)/;
const CHOICE_ITEM = /^\s*(?:\d{1,2}[.)]|[①②③④⑤⑥⑦⑧⑨]|[▶▷►])\s*(\S.{0,39})$/;
const SCENE_BREAK = /^\s*(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:=\s*){3,}|(?:ㅡ\s*){3,}|(?:[◇◆○●♡♥]\s*){1,5}|#)\s*$/;

/**
 * @param {string} text 원고 전체
 * @param {{ ignore?: Set<string> }} [options] 작가가 '무시'한 제안 id
 * @returns {Suggestion[]} 위에서부터 순서대로, 서로 겹치지 않게
 */
export function suggestEffects(text, options = {}) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const used = new Set();
  /** @type {Suggestion[]} */
  const out = [];
  const add = (kind, label, reason, start, end, after) => {
    for (let i = start; i <= end; i++) if (used.has(i)) return false;
    const before = lines.slice(start, end + 1);
    if (before.join('\n') === after.join('\n')) return false;
    const id = `${kind}:${before.join('\n')}`;
    if (options.ignore?.has(id)) return false;
    for (let i = start; i <= end; i++) used.add(i);
    out.push({ id, kind, label, reason, start, end, before, after });
    return true;
  };
  const nextFilled = (i, maxGap = 1) => {
    for (let j = i + 1; j < lines.length && j <= i + 1 + maxGap; j++) if (lines[j].trim()) return j;
    return -1;
  };
  const prevFilled = (i) => {
    for (let j = i - 1; j >= 0; j--) if (lines[j].trim()) return j;
    return -1;
  };
  const known = new Set([...text.matchAll(/^\s*(?:\[[^\]]*\]\s*)*@([^:：]+)[:：]/gm)].map((m) => m[1].trim()));

  // ── 1) 종이 기믹: 단서 줄 + 다음 줄의 내용 ──
  lines.forEach((line, i) => {
    if (isSyntax(line) || !line.trim()) return;
    const j = nextFilled(i);
    if (j < 0 || isSyntax(lines[j])) return;
    const quoted = unquote(lines[j]);
    const body = quoted ?? (WRITTEN.test(line) && lines[j].trim().length <= 120 && !kakaoLine(lines[j]) ? lines[j].trim() : null);
    if (!body) return;
    if (INK_HINT.test(line)) {
      const tool = INK_REAGENT.test(line) ? '시약' : 'uv';
      add('ink', '비밀 잉크로', `「${line.trim().slice(0, 20)}…」 다음에 숨은 글이 나와요. 독자가 ${tool === 'uv' ? 'UV 빛' : '시약'}으로 비춰야 보여요.`,
        j, j, [`[비밀잉크: ${tool}] 아무것도 적혀 있지 않은 종이 | ${body}`]);
    } else if (CRUMPLE_HINT.test(line) && CRUMPLE_NOUN.test(line)) {
      add('crumple', '구겨진 종이로', '구겨진 종이 이야기 다음의 글이에요. 독자가 탭해서 펴며 읽어요.', j, j, [`[구겨진종이] ${body}`]);
    } else if (NOTE_HINT.test(line)) {
      const noun = line.match(NOTE_HINT)?.[1].replace(/\s+/g, ' ') ?? '쪽지';
      add('note', '접힌 쪽지로', '쪽지 이야기 다음의 글이에요. 독자가 끌어서 펼쳐 읽어요.', j, j, [`[접힌쪽지: 오른쪽] ${noun} | ${body}`]);
    }
  });

  // ── 2) 카톡 대화 묶음 ──
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i)) continue;
    const startsWithDate = KAKAO_DATE.test(lines[i].trim()) && Boolean(kakaoLine(lines[nextFilled(i)] ?? ''));
    if (!kakaoLine(lines[i]) && !startsWithDate) continue;
    // 이어지는 대화 줄 (빈 줄·날짜 줄은 건너뜀)
    const group = [];
    let j = i;
    for (; j < lines.length && !used.has(j); j++) {
      const t = lines[j].trim();
      if (!t) {
        if (kakaoLine(lines[j + 1] ?? '')) continue;
        break;
      }
      const date = t.match(KAKAO_DATE);
      if (date) { group.push({ j, date: date[1].replace(/\s+/g, ' ') }); continue; }
      const k = kakaoLine(t);
      if (!k) break;
      group.push({ j, ...k });
    }
    const talks = group.filter((g) => 'name' in g);
    const sure = talks.length >= 2 || talks.some((t) => t.strong || known.has(t.name));
    if (!sure) continue;
    const end = group[group.length - 1].j;
    const p = prevFilled(i);
    const lead = p >= 0 && !isSyntax(lines[p]) ? lines[p] : '';
    const speed = SLOW_HINT.test(lead) ? '[느림] ' : FAST_HINT.test(lead) ? '[빠름] ' : '';
    let speedUsed = false;
    const after = [];
    for (let n = i; n <= end; n++) {
      const g = group.find((x) => x.j === n);
      if (!g) { after.push(lines[n]); continue; }
      if ('date' in g) { after.push(`[날짜: ${g.date}]`); continue; }
      const who = ME_NAMES.has(g.name) ? '나' : g.name;
      const prefix = (!speedUsed && speed) ? speed : HESITANT.test(g.text) ? '[망설임] ' : '';
      speedUsed = true;
      after.push(`${prefix}@${who}: ${g.text}`);
    }
    const names = [...new Set(talks.map((t) => (ME_NAMES.has(t.name) ? '나' : t.name)))];
    add('kakao', `카톡 대화로 (${talks.length}줄)`,
      `${names.join('·')}의 대화처럼 보여요. 말풍선으로 하나씩 떠요.${speed ? ` 앞 문장에 맞춰 ${speed.trim()}도 넣었어요.` : ''}`,
      i, end, after);
    i = end;
  }

  // ── 3) 한 줄씩 보는 것들 ──
  lines.forEach((line, i) => {
    if (used.has(i) || !line.trim()) return;
    const t = line.trim();
    const tagged = t.match(SYSTEM_TAG);
    const bracket = t.match(SYSTEM_BRACKET);
    if (tagged || bracket) {
      let title = (tagged ? tagged[1] : bracket?.[1]) ?? '';
      let body = ((tagged ? tagged[2] : bracket?.[2]) ?? '').trim();
      if (!body) { // 【체력이 10 남았습니다】처럼 괄호 안이 내용
        body = title;
        title = '';
      }
      const danger = DANGER.test(t);
      const tag = danger ? '경고' : '시스템';
      add('system', danger ? '경고창으로' : '시스템창으로', danger ? '위험을 알리는 문구예요. 붉은 경고창과 짧은 진동이 나와요.' : '게임 알림 같은 문구예요. 화면 가운데 시스템창으로 떠요.',
        i, i, [`[${tag}${title ? `: ${title}` : ''}] ${body}`]);
      return;
    }
    if (isSyntax(line)) return;
    const sp = t.match(SPOILER);
    if (sp) {
      add('spoiler', '스포 가림막으로', '스포 표시가 있어요. 독자가 눌러야 보여요.', i, i, [`[스포] ${(sp[1] ?? sp[2] ?? sp[3]).trim()}`]);
      return;
    }
    if (SCENE_BREAK.test(t)) {
      // 지금까지 장면 수 (맨 위에 # 제목이 없으면 이름 없는 첫 장면이 하나 있음) + 앞에서 제안한 나누기 + 1
      const heads = lines.slice(0, i).filter((l) => /^\s*#\s*\S/.test(l)).length;
      const topHead = /^\s*#\s*\S/.test(lines.find((l) => l.trim()) ?? '');
      const n = heads + (topHead ? 0 : 1) + out.filter((s) => s.kind === 'scene').length + 1;
      add('scene', '장면 나누기', '구분선이에요. 새 장면(회차)으로 나눠요. 이름은 바꿔 주세요.', i, i, [`# 장면 ${n}`]);
    }
  });

  // ── 4) 번호 매긴 선택지 ──
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i) || !CHOICE_ITEM.test(lines[i])) continue;
    let j = i;
    while (j + 1 < lines.length && !used.has(j + 1) && CHOICE_ITEM.test(lines[j + 1])) j++;
    if (j - i + 1 >= 2 && j - i + 1 <= 6) {
      const items = lines.slice(i, j + 1).map((l) => `? ${l.match(CHOICE_ITEM)?.[1].trim()}`);
      add('choice', `선택지로 (${items.length}개)`, '짧게 나열한 항목이에요. 독자가 고르는 선택지가 돼요. 고른 뒤 반응은 다음 줄에 2칸 들여 써요.', i, j, items);
    }
    i = j;
  }

  return out.sort((a, b) => a.start - b.start);
}

/**
 * 제안 적용 (여러 개면 아래 것부터 바꿔서 줄 번호가 밀리지 않게)
 * @param {string} text
 * @param {Suggestion[]} list
 */
export function applySuggestions(text, list) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  for (const s of [...list].sort((a, b) => b.start - a.start)) {
    // 그사이 글이 바뀌었으면 건너뜀
    if (lines.slice(s.start, s.end + 1).join('\n') !== s.before.join('\n')) continue;
    lines.splice(s.start, s.end - s.start + 1, ...s.after);
  }
  return lines.join('\n');
}
