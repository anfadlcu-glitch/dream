/**
 * 작품 상태 딱지: 연재중 · 완결 · 단편
 * 색은 css/tokens.css의 --color-status-* 에 있어요. 글자도 함께 적어서 색이 안 보여도 구별돼요.
 */
import { el } from '../reader/dom.js';

export const STATUS_LABELS = { ongoing: '연재중', complete: '완결', short: '단편' };

/**
 * 목록 한 줄(work_list) 또는 작품의 상태
 * - 회차로 묶인 작품: series_done이면 완결, 아니면 연재중
 * - 한 작품 안의 연재: installment_mode (ongoing / complete)
 * - 그 밖: 단편
 * 서버에 연재 칸이 아직 없으면(옛 목록) 모르니까 null (딱지를 안 붙여요)
 */
export function workStatus(w) {
  if (!w) return null;
  if (Number(w.series_total) > 0) return w.series_done ? 'complete' : 'ongoing';
  if (!('installment_mode' in w)) return null;
  if (w.installment_mode === 'ongoing') return 'ongoing';
  if (w.installment_mode === 'complete') return 'complete';
  return 'short';
}

export function statusBadge(status) {
  const text = STATUS_LABELS[status];
  return text ? el('span', { class: `status-badge is-${status}`, text }) : null;
}
