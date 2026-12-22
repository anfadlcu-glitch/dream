// @ts-check
/**
 * [효과: 이름 | 옵션…] 문장   ← 날씨 입자·화면 덮개·흔들림 같은 연출을 글쓰기 에디터에서
 *   [효과: 꽃잎 | 🍁 | 많이] 단풍이 쏟아졌다.     입자: 모양(이모지)·양·색·시간
 *   [효과: 번쩍 | 파랑 | 1초]                      덮개: 색·시간
 *   [효과: 지진]                                    흔들림: 옵션 없음
 * 이름·옵션 표는 여기 하나. 파서·작품 정리·에디터·독자 화면이 같이 써요.
 */

/**
 * kind: particle(떨어지거나 떠오르는 입자) · layer(화면 위 덮개) · stage(화면 전체 움직임) · buzz(휴대폰 진동)
 * color: 색을 바꿀 수 있음 · ms: 기본 길이 (길이를 바꿀 수 있으면 숫자) · glyph: 기본 모양
 * @type {ReadonlyArray<{ id: string, words: string[], desc: string, kind: 'particle'|'layer'|'stage'|'buzz', color?: boolean, ms?: number, glyph?: string, scale?: boolean }>}
 */
export const SCREEN_FX = Object.freeze([
  { id: 'rain', words: ['비', '빗줄기'], desc: '빗줄기가 비스듬히 내려요', kind: 'particle', color: true, ms: 3600 },
  { id: 'snow', words: ['눈', '눈송이'], desc: '눈송이가 내려요', kind: 'particle', color: true, ms: 4200, glyph: '❄' },
  { id: 'petals', words: ['꽃잎', '벚꽃'], desc: '꽃잎이 흩날려요', kind: 'particle', ms: 4200, glyph: '🌸' },
  { id: 'leaves', words: ['낙엽', '나뭇잎'], desc: '나뭇잎이 흩날려요', kind: 'particle', ms: 4600, glyph: '🍂' },
  { id: 'hearts', words: ['하트'], desc: '하트가 떨어져요', kind: 'particle', color: true, ms: 3600, glyph: '♥' },
  { id: 'sparkle', words: ['반짝임', '반짝이'], desc: '별빛이 반짝여요', kind: 'particle', color: true, ms: 3000, glyph: '✦' },
  { id: 'stars', words: ['별', '별똥별'], desc: '별이 쏟아져요', kind: 'particle', color: true, ms: 3400, glyph: '★' },
  { id: 'fireflies', words: ['반딧불', '반딧불이'], desc: '작은 빛이 떠올라요', kind: 'particle', color: true, ms: 4200 },
  { id: 'confetti', words: ['꽃가루', '색종이'], desc: '축하 종이가 흩날려요', kind: 'particle', color: true, ms: 3400 },
  { id: 'drip', words: ['핏방울'], desc: '붉은 방울이 떨어져요', kind: 'particle', color: true, ms: 3600 },
  { id: 'bubbles', words: ['거품', '비눗방울'], desc: '방울이 떠올라요', kind: 'particle', color: true, ms: 4200 },
  { id: 'ash', words: ['불씨', '불티', '재'], desc: '불티가 날려요', kind: 'particle', color: true, ms: 4600 },
  { id: 'flash', words: ['번쩍', '번쩍임', '섬광'], desc: '화면이 한 번 번쩍여요', kind: 'layer', color: true, ms: 450 },
  { id: 'flash-red', words: ['붉은번쩍', '빨간번쩍'], desc: '붉게 번쩍여요', kind: 'layer', color: true, ms: 450 },
  { id: 'whiteout', words: ['하얘짐', '화이트아웃'], desc: '눈앞이 하얘졌다 돌아와요', kind: 'layer', color: true, ms: 1600 },
  { id: 'heartbeat', words: ['두근', '심장박동'], desc: '테두리가 맥박처럼 뛰어요', kind: 'layer', color: true, ms: 1700 },
  { id: 'blush', words: ['설렘', '홍조'], desc: '분홍빛 테두리가 번져요', kind: 'layer', color: true, ms: 2200 },
  { id: 'bloom', words: ['눈부심', '빛번짐'], desc: '부드러운 빛이 퍼져요', kind: 'layer', color: true, ms: 2000 },
  { id: 'spotlight', words: ['스포트라이트', '조명'], desc: '가운데만 밝고 주변이 어두워요', kind: 'layer', color: true, ms: 2600 },
  { id: 'flicker', words: ['깜빡임', '전등깜빡임'], desc: '불이 꺼졌다 켜졌다 해요', kind: 'layer', color: true, ms: 1600 },
  { id: 'ink', words: ['먹물', '어둠번짐'], desc: '가운데서 어둠이 번져요', kind: 'layer', color: true, ms: 2400 },
  { id: 'static', words: ['노이즈', '지지직'], desc: 'TV처럼 지지직거려요', kind: 'layer', ms: 1200 },
  { id: 'siren', words: ['사이렌'], desc: '빨강·파랑이 깜빡여요', kind: 'layer' },
  { id: 'crack', words: ['유리깨짐', '금감'], desc: '화면에 금이 가요', kind: 'layer', ms: 2200 },
  { id: 'meteor', words: ['운석', '운석낙하'], desc: '운석이 떨어져 글에 구멍을 뚫어요 (그 글이 끝날 때까지 남아요)', kind: 'layer', scale: true },
  { id: 'zoom', words: ['쿵', '확대'], desc: '화면이 쿵 다가와요', kind: 'stage', ms: 600 },
  { id: 'dizzy', words: ['어지러움'], desc: '흐려지고 기울어요', kind: 'stage', ms: 1600 },
  { id: 'quake', words: ['지진'], desc: '크게 흔들려요', kind: 'stage', ms: 1200 },
  { id: 'ripple', words: ['물결', '일렁임'], desc: '화면이 일렁여요', kind: 'stage', ms: 1800 },
  { id: 'rewind', words: ['되감기'], desc: '시간을 되돌리듯', kind: 'stage', ms: 1400 },
  { id: 'vibrate', words: ['진동'], desc: '휴대폰이 부르르 떨려요 (글 없이 혼자 써요)', kind: 'buzz' },
]);

const squash = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, '');
const byWord = new Map(SCREEN_FX.flatMap((fx) => fx.words.map((word) => [squash(word), fx])));
const byId = new Map(SCREEN_FX.map((fx) => [fx.id, fx]));
export const readScreenFx = (name) => byWord.get(squash(name)) ?? null;
export const screenFx = (id) => byId.get(id) ?? null;

/** 세기의 최댓값: 흔들림·일그러짐은 두 배까지, 덮개·입자는 원래 진하기(100%)까지. 0이면 세기가 없는 효과 */
export const fxStrengthMax = (fx) => (!fx || fx.kind === 'buzz' || fx.id === 'meteor' ? 0 : fx.kind === 'stage' || fx.id === 'static' ? 2 : 1);

/** 이 효과가 받는 옵션 */
export function screenFxOptions(fx) {
  if (!fx) return [];
  return /** @type {Array<'color'|'ms'|'glyph'|'amount'|'scale'|'strength'>} */ ([
    ...(fxStrengthMax(fx) ? ['strength'] : []), ...(fx.color ? ['color'] : []), ...(fx.ms ? ['ms'] : []), ...(fx.kind === 'particle' ? ['glyph', 'amount', 'scale'] : fx.scale ? ['scale'] : []),
  ]);
}
