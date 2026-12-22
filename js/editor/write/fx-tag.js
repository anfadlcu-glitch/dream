// @ts-check
/** 원고 속 [효과: …] · [화면: …] 태그를 읽고 다시 쓰기 (보며 고치기의 조절판이 써요) */
import { cinematicOptions, readCinematicEffect } from '../../engine/screen-effects.js?v=fxs2';
import { readScreenFx, screenFxOptions, fxStrengthMax } from '../../engine/screen-fx.js?v=fxs2';
import { readFxOptions, fxOptionsTail } from '../../engine/effect-options.js?v=fxs2';

const TAG = /\[(효과|화면)\s*[:：]\s*([^\]\r\n]*)\][ \t]?/;

/**
 * 첫 번째 [효과]·[화면] 태그. 조절할 것이 없는 효과(진동)·모르는 이름·장면 다크는 null
 * @param {string} raw
 */
export function readFxTag(raw) {
  const m = TAG.exec(String(raw ?? ''));
  // 태그는 첫 줄에, 앞에는 [소리: …] 같은 다른 태그만 있어야 해요
  if (!m || !/^\s*(?:\[[^\]\r\n]*\][ \t]*)*$/.test(raw.slice(0, m.index))) return null;
  const [name, ...parts] = m[2].split('|');
  const kind = /** @type {'효과'|'화면'} */ (m[1]);
  const fx = /** @type {any} */ (kind === '효과' ? readScreenFx(name) : readCinematicEffect(name));
  const allowed = kind === '효과' ? screenFxOptions(fx) : cinematicOptions(fx);
  if (!fx || !allowed.length) return null;
  const { options } = readFxOptions(parts, allowed);
  return { kind, id: fx.id, name: name.trim(), fx, allowed, options, max: kind === '효과' ? fxStrengthMax(fx) : 1,
    before: raw.slice(0, m.index), after: raw.slice(m.index + m[0].length) };
}

/** @param {{ kind: string, name: string, before: string }} tag @param {Record<string, any>} options @param {string} after */
export function writeFxTag(tag, options, after) {
  const lines = String(after ?? '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
  return `${tag.before}[${tag.kind}: ${tag.name}${fxOptionsTail(options)}]${lines.length ? ` ${lines.join('\n')}` : ''}`;
}
