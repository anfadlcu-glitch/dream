// @ts-check
/**
 * [3D 종이] 블록 (paperboard): 안내문·포스트잇을 하나로 합친 자유 종이 보드.
 *
 *   { type: 'paperboard', name, boardBg, papers: [Paper] }
 *   Paper = { x, y, z, widthPx, minHeight, tilt, fold: { tl, tr, bl, br }, flutter, dropOnTap, pin, color, tint?(직접 고른 종이색),
 *             title, titleFont, titleSize, titleItalic, titleAlign, body, bodyFont, bodySize, bodyItalic, bodyAlign }
 *
 * 꾸미기는 아래 정해진 값만 골라요 (작가가 CSS·HTML을 넣을 수 없게). 색은 tokens.css의 변수로만 그려요.
 *
 * 원고 글 문법:
 *   [3D 종이: 자유 종이 스튜디오 | 코르크]
 *     [종이 · 바랜 · 테이프 · 위치 28,18 · 크기 300×155 · 기울기 -0.5 · 접기 0,0,0,20 · 층 1 · 팔랑임 · 떨어짐]
 *     제목(명조 · 16): 야간 자율학습 안내
 *     본문(고딕 · 13 · 기울임 · 가운데): 밤 10시 이후에는 …
 *     > 다음 줄
 */

import { readFxColor, fxColor, fxColorName } from './effect-options.js?v=fxs2';
import { TEXT_STYLE_GROUPS, INLINE_STYLE_GROUPS } from './text-style-presets.js?v=authorstyle1';

/** 보드 크기 (작가 편집기와 독자 화면이 같은 칸으로 맞춰요) */
export const PAPERBOARD_SIZE = Object.freeze({ width: 356, height: 390 });
export const PAPERBOARD_LIMITS = Object.freeze({
  papers: 12, name: 60, title: 100, body: 600, titleRaw: 400, bodyRaw: 2400,
  width: [120, 360], height: [100, 280], tilt: [-10, 10], fold: [0, 46], size: [11, 24],
  x: [-240, 356], y: [-60, 390], z: [1, 99],
});
export const PAPERBOARD_BGS = ['none', 'cork', 'chalk', 'grid', 'wall'];
export const PAPER_PINS = ['none', 'tape', 'pin-red', 'pin-silver'];
export const PAPER_COLORS = ['white', 'aged', 'yellow', 'pink', 'mint', 'sky', 'dark'];
export const PAPER_FONTS = ['gothic', 'serif', 'hand', 'round'];
export const PAPER_ALIGNS = ['left', 'center', 'right'];
export const PAPER_CORNERS = /** @type {const} */ (['tl', 'tr', 'bl', 'br']);

/** 원고에 쓰는 이름 ↔ 값 (첫 이름이 편집기가 쓰는 이름) */
export const PAPERBOARD_BG_NAMES = { none: '보드 없음', cork: '코르크', chalk: '칠판', grid: '모눈', wall: '흰 벽' };
export const PAPER_PIN_NAMES = { none: '없음', tape: '테이프', 'pin-red': '빨간 압정', 'pin-silver': '은 압정' };
export const PAPER_COLOR_NAMES = { white: '흰', aged: '바랜', yellow: '노랑', pink: '분홍', mint: '민트', sky: '하늘', dark: '검정' };
export const PAPER_FONT_NAMES = { gothic: '고딕', serif: '명조', hand: '손글씨', round: '둥근' };
export const PAPER_ALIGN_NAMES = { left: '왼쪽', center: '가운데', right: '오른쪽' };
const BG_WORDS = { 보드없음: 'none', 없음: 'none', 코르크: 'cork', 칠판: 'chalk', 모눈: 'grid', 흰벽: 'wall', 벽: 'wall' };
const PIN_WORDS = { 고정없음: 'none', 테이프: 'tape', 빨간압정: 'pin-red', 압정: 'pin-red', 은압정: 'pin-silver' };
const COLOR_WORDS = { 흰: 'white', 흰색: 'white', 하양: 'white', 바랜: 'aged', 누런: 'aged', 낡은: 'aged', 노랑: 'yellow', 분홍: 'pink', 민트: 'mint', 연두: 'mint', 하늘: 'sky', 검정: 'dark', 어두운: 'dark' };
const FONT_WORDS = { 고딕: 'gothic', 명조: 'serif', 손글씨: 'hand', 둥근: 'round' };
const ALIGN_WORDS = { 왼쪽: 'left', 좌: 'left', 가운데: 'center', 중: 'center', 오른쪽: 'right', 우: 'right' };

const squash = (s) => String(s ?? '').replace(/\s+/g, '');
export const paperboardBgWord = (s) => BG_WORDS[/** @type {keyof typeof BG_WORDS} */ (squash(s))];

const num = (v, [lo, hi], fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const half = (n) => Math.round(n * 2) / 2;
const int = (v, range, fallback) => Math.round(num(v, range, fallback));
const text = (v, max) => (v === undefined || v === null ? '' : String(v)).replace(/\r\n?/g, '\n').slice(0, max);
const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);

/** 새 종이 한 장의 기본값 */
export function blankPaper(i = 0) {
  return {
    x: 24 + (i % 4) * 18, y: 24 + (i % 4) * 18, z: i + 1, widthPx: 200, minHeight: 130, tilt: 0,
    fold: { tl: 0, tr: 0, bl: 0, br: 0 }, flutter: false, dropOnTap: false, pin: 'tape', color: 'white',
    title: '', titleFont: 'gothic', titleSize: 15, titleItalic: false, titleAlign: 'left',
    body: '', bodyFont: 'gothic', bodySize: 13, bodyItalic: false, bodyAlign: 'left',
  };
}

/** 종이 한 장: 정해진 칸·값만 남기고 범위 맞추기 */
export function normalizePaper(raw, i = 0) {
  const L = PAPERBOARD_LIMITS;
  const d = blankPaper(i);
  const r = raw && typeof raw === 'object' ? raw : {};
  const f = r.fold && typeof r.fold === 'object' ? r.fold : {};
  return {
    x: int(r.x, L.x, d.x), y: int(r.y, L.y, d.y), z: int(r.z, L.z, d.z),
    widthPx: int(r.widthPx, L.width, d.widthPx), minHeight: int(r.minHeight, L.height, d.minHeight),
    tilt: half(num(r.tilt, L.tilt, 0)),
    fold: Object.fromEntries(PAPER_CORNERS.map((k) => [k, int(f[k], L.fold, 0)])),
    flutter: r.flutter === true, dropOnTap: r.dropOnTap === true,
    pin: pick(r.pin, PAPER_PINS, d.pin), color: pick(r.color, PAPER_COLORS, d.color),
    ...(fxColor(r.tint) ? { tint: r.tint } : {}),
    title: text(r.title, L.titleRaw).replace(/\n+/g, ' '), titleFont: pick(r.titleFont, PAPER_FONTS, d.titleFont),
    titleSize: int(r.titleSize, L.size, d.titleSize), titleItalic: r.titleItalic === true, titleAlign: pick(r.titleAlign, PAPER_ALIGNS, 'left'),
    body: text(r.body, L.bodyRaw), bodyFont: pick(r.bodyFont, PAPER_FONTS, d.bodyFont),
    bodySize: int(r.bodySize, L.size, d.bodySize), bodyItalic: r.bodyItalic === true, bodyAlign: pick(r.bodyAlign, PAPER_ALIGNS, 'left'),
  };
}

/** 블록 전체 */
export function normalizePaperboard(b) {
  b.name = text(b.name, PAPERBOARD_LIMITS.name).replace(/\n+/g, ' ');
  b.boardBg = pick(b.boardBg, PAPERBOARD_BGS, 'cork');
  b.papers = (Array.isArray(b.papers) ? b.papers : []).slice(0, PAPERBOARD_LIMITS.papers).map((p, i) => normalizePaper(p, i));
  return b;
}

// ─────────────── 원고 글 ↔ 값 ───────────────

const NUM = '-?\\d+(?:\\.\\d+)?';
const META_HEAD = /^\[\s*종이(?:\s*[·•|]\s*([^\]]*))?\]$/;

/**
 * "[종이 · 바랜 · 테이프 · 위치 28,18 …]" → 종이 한 장 (모르는 낱말은 bad에 모아요). 종이 줄이 아니면 null
 * @returns {{ paper: ReturnType<typeof blankPaper>, bad: string[] } | null}
 */
export function readPaperMeta(line, i = 0) {
  const m = String(line).trim().match(META_HEAD);
  if (!m) return null;
  /** @type {ReturnType<typeof blankPaper> & { tint?: string | null }} */
  const paper = blankPaper(i);
  paper.pin = 'none';
  const bad = [];
  for (const raw of (m[1] ?? '').split(/\s*[·•|]\s*/)) {
    const tok = raw.trim();
    if (!tok) continue;
    const w = squash(tok);
    let x;
    if (Object.hasOwn(COLOR_WORDS, w)) paper.color = COLOR_WORDS[/** @type {keyof typeof COLOR_WORDS} */ (w)];
    else if (Object.hasOwn(PIN_WORDS, w)) paper.pin = PIN_WORDS[/** @type {keyof typeof PIN_WORDS} */ (w)];
    else if ((x = tok.match(/^종이색\s+(.+)$/)) && readFxColor(x[1])) paper.tint = readFxColor(x[1]);
    else if (w === '팔랑임') paper.flutter = true;
    else if (w === '떨어짐') paper.dropOnTap = true;
    else if ((x = tok.match(new RegExp(`^위치\\s*(${NUM})\\s*[,，]\\s*(${NUM})$`)))) { paper.x = Number(x[1]); paper.y = Number(x[2]); }
    else if ((x = tok.match(/^크기\s*(\d+)\s*[×xX*]\s*(\d+)$/))) { paper.widthPx = Number(x[1]); paper.minHeight = Number(x[2]); }
    else if ((x = tok.match(new RegExp(`^기울기\\s*(${NUM})\\s*°?$`)))) paper.tilt = Number(x[1]);
    else if ((x = tok.match(/^접기\s*(\d+)\s*[,，]\s*(\d+)\s*[,，]\s*(\d+)\s*[,，]\s*(\d+)$/))) paper.fold = { tl: +x[1], tr: +x[2], bl: +x[3], br: +x[4] };
    else if ((x = tok.match(/^층\s*(\d+)$/))) paper.z = Number(x[1]);
    else bad.push(tok);
  }
  return { paper: normalizePaper(paper, i), bad };
}

/** 종이 한 장 → "[종이 · …]" (기본값은 빼고) */
export function writePaperMeta(p) {
  const parts = ['종이', PAPER_COLOR_NAMES[p.color] ?? '흰'];
  if (p.tint) parts.push(`종이색 ${fxColorName(p.tint)}`);
  if (p.pin !== 'none') parts.push(PAPER_PIN_NAMES[p.pin]);
  parts.push(`위치 ${Math.round(p.x)},${Math.round(p.y)}`, `크기 ${p.widthPx}×${p.minHeight}`);
  if (p.tilt) parts.push(`기울기 ${half(p.tilt)}`);
  if (PAPER_CORNERS.some((k) => p.fold[k])) parts.push(`접기 ${PAPER_CORNERS.map((k) => p.fold[k]).join(',')}`);
  parts.push(`층 ${p.z}`);
  if (p.flutter) parts.push('팔랑임');
  if (p.dropOnTap) parts.push('떨어짐');
  return `[${parts.join(' · ')}]`;
}

/**
 * "제목(명조 · 16 · 기울임 · 가운데): 글" / "본문: 글" → { field, style, text, bad }. 아니면 null
 * @returns {{ field: 'title'|'body', font?: string, size?: number, italic: boolean, align?: string, text: string, bad: string[] } | null}
 */
export function readPaperText(line) {
  const m = String(line).trim().match(/^(제목|본문)\s*(?:\(([^)]*)\))?\s*[:：]\s?(.*)$/);
  if (!m) return null;
  /** @type {{ field: 'title'|'body', font?: string, size?: number, italic: boolean, align?: string, text: string, bad: string[] }} */
  const out = { field: m[1] === '제목' ? 'title' : 'body', italic: false, text: m[3] ?? '', bad: [] };
  for (const raw of (m[2] ?? '').split(/\s*[·•,，]\s*/)) {
    const tok = raw.trim();
    if (!tok) continue;
    const w = squash(tok);
    if (Object.hasOwn(FONT_WORDS, w)) out.font = FONT_WORDS[/** @type {keyof typeof FONT_WORDS} */ (w)];
    else if (Object.hasOwn(ALIGN_WORDS, w)) out.align = ALIGN_WORDS[/** @type {keyof typeof ALIGN_WORDS} */ (w)];
    else if (w === '기울임' || w === '이탤릭') out.italic = true;
    else if (/^\d+(?:px)?$/.test(w)) out.size = parseInt(w, 10);
    else out.bad.push(tok);
  }
  return out;
}

/** 종이의 제목/본문 → "제목(명조 · 16): 글" 줄들 (본문 여러 줄은 "> " 줄로 이어요) */
export function writePaperText(p, field, pad = '') {
  const def = blankPaper();
  const style = [PAPER_FONT_NAMES[p[`${field}Font`]]];
  style.push(String(p[`${field}Size`]));
  if (p[`${field}Italic`]) style.push('기울임');
  if (p[`${field}Align`] !== 'left') style.push(PAPER_ALIGN_NAMES[p[`${field}Align`]]);
  const plain = p[`${field}Font`] === def[`${field}Font`] && p[`${field}Size`] === def[`${field}Size`] && style.length === 2;
  const head = `${field === 'title' ? '제목' : '본문'}${plain ? '' : `(${style.join(' · ')})`}: `;
  const [first = '', ...rest] = String(p[field] ?? '').split('\n');
  return [`${pad}${head}${first}`.replace(/\s+$/, ''), ...rest.map((l) => `${pad}> ${l}`.replace(/\s+$/, ''))];
}

/**
 * 종이 글 속 숨김: [[스포: 글]] 누르면 보임 / [[검열: 글]] 문질러 긁으면 보임 (기존 [스포]·검열 긁기와 같은 이름)
 * @returns {Array<{ text: string, hide?: 'tap'|'rub' }>}
 */
export function paperTextParts(s) {
  const out = [];
  let at = 0;
  for (const m of String(s ?? '').matchAll(/\[\[(스포|검열)\s*[:：]\s*(.*?)\]\]/g)) {
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    if (m[2]) out.push({ text: m[2], hide: m[1] === '스포' ? 'tap' : 'rub' });
    at = m.index + m[0].length;
  }
  if (at < String(s ?? '').length) out.push({ text: s.slice(at) });
  return out;
}

/** 모서리 접기 → clip-path (종이 본체에만, 선택 테두리는 바깥 래퍼에) */
export const paperClip = (f) => `polygon(${f.tl}px 0, calc(100% - ${f.tr}px) 0, 100% ${f.tr}px, 100% calc(100% - ${f.br}px), calc(100% - ${f.br}px) 100%, ${f.bl}px 100%, 0 calc(100% - ${f.bl}px), 0 ${f.tl}px)`;

// ─────────────── 종이 글 꾸미기 (드래그해서 고른 글에만) ───────────────
// 원고 문법은 본문과 같아요: {{글꾸: 떨림, 빨강}}글{{/글꾸}}. 종이에서는 등장 연출(타자·떨림·빛남…)도 글 일부에 쓸 수 있어요.

const MOTION_GROUP = TEXT_STYLE_GROUPS.find((g) => g.options.some((o) => o.key === 'anim'));
/** 종이 글에 쓸 수 있는 꾸미기 묶음 (글꼴·독백은 종이 글꼴과 겹쳐서 빼요) */
export const PAPER_STYLE_GROUPS = [MOTION_GROUP, ...INLINE_STYLE_GROUPS.filter((g) => !g.options.some((o) => o.key === 'face' || o.key === 'delivery'))]
  .filter(Boolean).map((g) => ({ label: g.label, options: g.options }));
const PAPER_STYLE_OPTIONS = PAPER_STYLE_GROUPS.flatMap((g) => g.options);
const PAPER_STYLE_KEYS = [...new Set(PAPER_STYLE_OPTIONS.map((o) => o.key))];
const STYLED = /\{\{글꾸:[ \t]*([^{}\n]{1,160})\}\}([^\n]*?)\{\{\/글꾸\}\}/g;

/** "떨림, 빨강" → { anim: 'tremble', tone: 'red' } (모르는 이름은 unknown) */
export function paperStyleLabels(labels) {
  const format = {};
  const unknown = [];
  for (const raw of String(labels).split(/[,，|]/)) {
    const label = raw.trim().replace(/\s+/g, ' ');
    if (!label) continue;
    const o = PAPER_STYLE_OPTIONS.find((x) => x.label === label);
    if (o) format[o.key] = o.value;
    else unknown.push(label);
  }
  return { format, unknown };
}
const labelsOf = (format) => PAPER_STYLE_OPTIONS.filter((o) => format?.[o.key] === o.value).map((o) => o.label);
const sameFormat = (a, b) => PAPER_STYLE_KEYS.every((k) => (a?.[k] ?? null) === (b?.[k] ?? null));

/**
 * 원고 글 → 꾸미기 없는 글 + 꾸민 구간들 (모르는 이름이 든 꾸미기는 글자 그대로 둬요)
 * @returns {{ text: string, spans: Array<{ start: number, end: number, format: Record<string, any> }>, unknown: string[] }}
 */
export function decodePaperStyles(source) {
  const src = String(source ?? '');
  const spans = [];
  const unknown = [];
  let text = '';
  let at = 0;
  for (const m of src.matchAll(STYLED)) {
    const { format, unknown: bad } = paperStyleLabels(m[1]);
    if (bad.length || !Object.keys(format).length) { unknown.push(...bad); continue; }
    text += src.slice(at, m.index);
    if (m[2]) spans.push({ start: text.length, end: text.length + m[2].length, format });
    text += m[2];
    at = m.index + m[0].length;
  }
  text += src.slice(at);
  return { text, spans, unknown };
}

/** 글 + 구간 → 원고 글 */
export function encodePaperStyles(text, spans) {
  return paperStyleChunks(text, spans).map(({ text: t, format }) => {
    const labels = labelsOf(format);
    return labels.length ? t.split('\n').map((line) => (line ? `{{글꾸: ${labels.join(', ')}}}${line}{{/글꾸}}` : line)).join('\n') : t;
  }).join('');
}

/** 글을 꾸미기가 같은 조각으로 나눠요 */
export function paperStyleChunks(text, spans) {
  const per = Array.from({ length: text.length }, () => ({}));
  for (const s of spans ?? []) for (let i = Math.max(0, s.start); i < Math.min(text.length, s.end); i++) Object.assign(per[i], s.format);
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const last = out.at(-1);
    if (last && sameFormat(last.format, per[i])) last.text += text[i];
    else out.push({ text: text[i], format: per[i] });
  }
  return out.map((c) => ({ text: c.text, format: Object.fromEntries(Object.entries(c.format).filter(([, v]) => v !== undefined && v !== null)) }));
}

/** 고른 구간 [start,end)에 꾸미기 하나 켜기/끄기 (value가 null이면 끄기). 새 구간 목록을 돌려줘요 */
export function setPaperStyle(text, spans, start, end, key, value) {
  const per = Array.from({ length: text.length }, () => ({}));
  for (const s of spans ?? []) for (let i = Math.max(0, s.start); i < Math.min(text.length, s.end); i++) Object.assign(per[i], s.format);
  for (let i = Math.max(0, start); i < Math.min(text.length, end); i++) {
    if (key === null) per[i] = {};
    else if (value === null) delete per[i][key];
    else per[i][key] = value;
  }
  const out = [];
  per.forEach((f, i) => {
    if (!Object.keys(f).length || text[i] === '\n') return;
    const last = out.at(-1);
    if (last && last.end === i && sameFormat(last.format, f)) last.end = i + 1;
    else out.push({ start: i, end: i + 1, format: { ...f } });
  });
  return out;
}

/** 구간 전체가 이 꾸미기인지 */
export function hasPaperStyle(spans, start, end, key, value) {
  if (end <= start) return false;
  for (let i = start; i < end; i++) if (!(spans ?? []).some((s) => s.start <= i && s.end > i && s.format[key] === value)) return false;
  return true;
}
