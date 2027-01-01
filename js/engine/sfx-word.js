// @ts-check
/**
 * [효과글자: 쾅!! | 먹붓 | 크게 | 강하게] 문장   ← 화면에 크게 나왔다가 다음 문장에서 사라지는 효과음 글자
 * 이름·옵션 표는 여기 하나. 파서·작품 정리·에디터·독자 화면이 같이 써요.
 * 저장 모양: { type:'effect', effect:'sfxword', text, word: { font?, size?, spot?, tilt?, shake?, bend?, color?, solo? } } (기본값은 안 적음)
 */
import { fxColor, fxColorName, readFxColor } from './effect-options.js?v=fxs3';

export const SFX_WORD_MAX = 12;
/** 고를 수 있는 값. 첫 번째가 기본값 */
export const SFX_WORD_OPTIONS = Object.freeze({
  font: { serif: '명조', ink: '먹붓', gothic: '고딕', hand: '손글씨' },
  size: { normal: '보통', small: '작게', full: '크게' },
  spot: { middle: '가운데', top: '위', bottom: '아래' },
  tilt: { none: '반듯하게', on: '기울임' },
  shake: { normal: '흔들림 보통', none: '흔들림 없음', weak: '약하게', strong: '강하게' },
  bend: { none: '튕김 없음', on: '문장 튕김' },
});
const ALIASES = { 붓: ['font', 'ink'], 먹: ['font', 'ink'], 붓글씨: ['font', 'ink'], 펜: ['font', 'hand'], '화면가득': ['size', 'full'], 꽉차게: ['size', 'full'],
  약한흔들림: ['shake', 'weak'], 강한흔들림: ['shake', 'strong'], 안흔들림: ['shake', 'none'], 튕김: ['bend', 'on'], 기울이기: ['tilt', 'on'], 보통: ['size', 'normal'] };
const squash = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, '');
const words = new Map([
  ...Object.entries(SFX_WORD_OPTIONS).flatMap(([key, values]) => Object.entries(values).map(([id, label]) => /** @type {[string, string[]]} */ ([squash(label), [key, id]]))),
  ...Object.entries(ALIASES),
]);
const base = (key) => Object.keys(SFX_WORD_OPTIONS[key])[0];

/** 저장된 값 정리: 아는 값만, 기본값은 지움 */
export function cleanSfxWord(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  /** @type {Record<string, any>} */
  const out = {};
  for (const [key, values] of Object.entries(SFX_WORD_OPTIONS)) {
    if (typeof raw[key] === 'string' && Object.hasOwn(values, raw[key]) && raw[key] !== base(key)) out[key] = raw[key];
  }
  if (fxColor(raw.color)) out.color = raw.color;
  if (raw.solo === true) out.solo = true;
  return out;
}
export const sfxWordText = (text) => [...String(text ?? '').replace(/[\r\n\]|]/g, ' ').trim()].slice(0, SFX_WORD_MAX).join('');

/** 대괄호 안을 읽음: '쾅!! | 먹붓 | 크게' → 글자·꾸밈·못 알아본 것 */
export function readSfxWord(spec) {
  const [text, ...parts] = String(spec ?? '').split('|').map((part) => part.trim());
  /** @type {Record<string, any>} */
  const word = {};
  const bad = [];
  for (const part of parts.filter(Boolean)) {
    const known = words.get(squash(part));
    const color = known ? null : readFxColor(part);
    if (known) word[known[0]] = known[1];
    else if (color) word.color = color;
    else bad.push(part);
  }
  return { text: sfxWordText(text), long: [...text].length > SFX_WORD_MAX, word: cleanSfxWord(word), bad };
}

export function writeSfxWord(text, word) {
  const clean = cleanSfxWord(word);
  const parts = Object.keys(SFX_WORD_OPTIONS).filter((key) => clean[key]).map((key) => SFX_WORD_OPTIONS[key][clean[key]]);
  if (clean.color) parts.push(fxColorName(clean.color));
  return `[효과글자: ${[sfxWordText(text), ...parts].join(' | ')}]`;
}

const TAG = /\[효과글자\s*[:：]\s*([^\]\r\n]*)\][ \t]?/;
/** 원고 한 덩어리에서 태그와 앞뒤 글 (앞에는 [소리: …] 같은 다른 태그만 올 수 있어요) */
export function readSfxTag(raw) {
  const source = String(raw ?? '');
  const found = TAG.exec(source);
  if (!found || !/^\s*(?:\[[^\]\r\n]*\][ \t]*)*$/.test(source.slice(0, found.index))) return null;
  return { ...readSfxWord(found[1]), before: source.slice(0, found.index), after: source.slice(found.index + found[0].length) };
}
export function writeSfxTag(tag, text, word, after) {
  const lines = String(after ?? '').replace(/\r\n?/g, '\n').split('\n').map((line) => line.trimEnd()).filter((line) => line.trim());
  return `${tag.before}${writeSfxWord(text, word)}${lines.length ? ` ${lines.join('\n')}` : ''}`;
}
