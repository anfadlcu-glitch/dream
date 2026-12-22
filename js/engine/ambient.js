// @ts-check
/**
 * 작품 전체 흩날림 (meta.ambient): 작품 처음부터 끝까지 화면에 입자가 계속 날려요.
 *   { kind: 'petals', size: 1, amount: 1 }
 *   kind   날리는 효과 12종 중 하나 (screen-fx.js의 particle)
 *   size   입자 크기 배율 (작게 0.6 · 보통 1 · 크게 1.5 · 아주 크게 2)
 *   amount 밀도 배율 (조금 0.5 · 보통 1 · 많이 1.7 · 아주 많이 2.4 — [효과]의 '양'과 같은 이름)
 * 작품 정보 탭에서 켜고 끄며, 독자가 '연출 효과 끄기'를 켜면 나오지 않아요.
 */
import { SCREEN_FX } from './screen-fx.js?v=fxs2';
import { FX_AMOUNTS } from './effect-options.js?v=fxs2';

export const AMBIENT_KINDS = Object.freeze(SCREEN_FX.filter(({ kind }) => kind === 'particle').map(({ id, words }) => ({ id, label: words[0] })));
export const AMBIENT_SIZES = Object.freeze({ 작게: 0.6, 보통: 1, 크게: 1.5, '아주 크게': 2 });
export const AMBIENT_AMOUNTS = FX_AMOUNTS;

const clamp = (n, lo, hi, fallback) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : fallback);

/** 저장된 값을 확인해서 쓸 수 있는 모양으로. 쓸 수 없으면 null */
export function cleanAmbient(value) {
  if (!value || typeof value !== 'object') return null;
  const kind = AMBIENT_KINDS.find(({ id }) => id === value.kind)?.id;
  if (!kind) return null;
  return { kind, size: clamp(value.size, 0.5, 2, 1), amount: clamp(value.amount, 0.3, 3, 1) };
}
