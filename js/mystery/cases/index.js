// @ts-check
/**
 * 사건 목록. 새 사건을 만들면 여기에 한 줄 추가해요.
 *   mystery.html?case=043 → cases/043.js
 */
export const CASES = {
  '043': () => import('./043.js?v=case043-qa1'),
};
export const DEFAULT_CASE = '043';
