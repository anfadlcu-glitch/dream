/**
 * 내 정보 → 내가 올린 작품 → 「연재 묶기」
 * 내 작품을 다른 내 작품(첫 화)의 N화로 묶거나 풀고, 첫 화에서는 완결 표시를 켜고 꺼요.
 * 남의 작품에는 묶을 수 없어요 (서버 규칙 guard_work_series + RLS가 한 번 더 막아요).
 */
import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js';
import { toast } from '../editor/ui.js';

export const seriesReady = (work) => Object.hasOwn(work ?? {}, 'series_id');

/** 이 작품이 첫 화로 묶은 회차들 */
const childrenOf = (works, rootId) => works.filter((w) => w.series_id === rootId);

/** 목록 배지: "시설관리과 1화의 3화" / "첫 화 · 회차 3개" */
export function seriesBadge(work, works) {
  if (!seriesReady(work)) return null;
  if (work.series_id) {
    const root = works.find((w) => w.id === work.series_id);
    return `${root ? `「${root.title}」의 ` : ''}${work.series_no}화`;
  }
  const kids = childrenOf(works, work.id).length;
  return kids ? `첫 화 · 회차 ${kids + 1}개${work.series_done ? ' · 완결' : ''}` : null;
}

/** 다음 회차 번호 추천: 그 첫 화에 묶인 가장 큰 번호 + 1 */
export function suggestedNo(works, rootId, selfId = null) {
  const used = childrenOf(works, rootId).filter((w) => w.id !== selfId).map((w) => Number(w.series_no) || 1);
  return Math.min(9999, Math.max(1, ...used) + 1);
}

/** 첫 화로 고를 수 있는 내 작품: 자기 자신·다른 작품의 회차는 빼요 */
export function rootChoices(works, work) {
  return works.filter((w) => w.id !== work.id && !w.series_id);
}

export function openSeriesSheet({ api, work, works, userId, onDone }) {
  const kids = childrenOf(works, work.id);
  const error = el('p', { class: 'form-error', role: 'alert' });
  const fail = (e) => {
    error.textContent = /이미 있는 값/.test(e.message) ? '그 회차 번호는 이미 있어요. 다른 번호를 골라 주세요.' : e.message;
  };

  if (kids.length) {
    // 첫 화: 완결 표시만
    const done = el('input', { type: 'checkbox', checked: work.series_done === true });
    const save = el('button', { class: 'btn primary', type: 'button', text: '저장', onclick: async () => {
      save.disabled = true;
      try {
        const saved = await api.setSeriesDone(work.id, done.checked, userId);
        if (!saved) throw new Error('저장하지 못했어요. 새로고침 후 다시 해 주세요.');
        close();
        toast(done.checked ? '완결로 표시했어요.' : '연재 중으로 바꿨어요.');
        onDone();
      } catch (e) {
        fail(e);
        save.disabled = false;
      }
    } });
    const close = openSheet('연재 묶기', () => [
      el('strong', { text: work.title }),
      el('p', { text: `이 작품은 첫 화예요. 묶인 회차 ${kids.length}개와 함께 목록에 한 장으로 보여요.` }),
      el('ul', { class: 'series-kids' }, [...kids].sort((a, b) => a.series_no - b.series_no)
        .map((k) => el('li', { text: `${k.series_no}화 · ${k.title}` }))),
      el('label', { class: 'check-row' }, done, el('span', { text: '연재가 끝났어요 (완결 표시)' })),
      el('p', { class: 'hint', text: '회차를 빼려면 그 회차의 「연재 묶기」에서 「묶지 않기」를 골라 주세요.' }),
      error, save,
    ]);
    return close;
  }

  const roots = rootChoices(works, work);
  const select = el('select', { 'aria-label': '첫 화 고르기' },
    el('option', { value: '', text: '묶지 않기 (혼자 있는 작품)' }),
    ...roots.map((r) => el('option', { value: r.id, text: r.title, selected: r.id === work.series_id })));
  const no = el('input', { type: 'number', min: '2', max: '9999', inputmode: 'numeric', 'aria-label': '회차 번호',
    value: String(work.series_no ?? (roots[0] ? suggestedNo(works, select.value || roots[0].id, work.id) : 2)) });
  const noRow = el('label', { class: 'field' }, el('span', { class: 'field-label', text: '몇 화인가요?' }), no);
  const sync = () => {
    noRow.hidden = !select.value;
    if (select.value && select.value !== work.series_id) no.value = String(suggestedNo(works, select.value, work.id));
  };
  select.addEventListener('change', sync);
  sync();
  const save = el('button', { class: 'btn primary', type: 'button', text: '저장', onclick: async () => {
    const rootId = select.value || null;
    const n = Number(no.value);
    if (rootId && (!Number.isInteger(n) || n < 2 || n > 9999)) {
      error.textContent = '회차 번호는 2부터 9999 사이로 적어 주세요. (첫 화가 1화예요)';
      return;
    }
    save.disabled = true;
    try {
      const saved = await api.setWorkSeries(work.id, rootId, rootId ? n : null, userId);
      if (!saved) throw new Error('저장하지 못했어요. 새로고침 후 다시 해 주세요.');
      close();
      toast(rootId ? `${n}화로 묶었어요. 목록에는 첫 화 카드 한 장으로 보여요.` : '묶음을 풀었어요.');
      onDone();
    } catch (e) {
      fail(e);
      save.disabled = false;
    }
  } });
  const close = openSheet('연재 묶기', () => [
    el('strong', { text: work.title }),
    el('p', { text: '따로 올린 회차를 한 작품으로 모아요. 이 작품이 몇 화인지, 첫 화가 어느 작품인지 골라 주세요.' }),
    roots.length ? el('label', { class: 'field' }, el('span', { class: 'field-label', text: '첫 화 (1화) 작품' }), select)
      : el('p', { class: 'hint', text: '첫 화로 고를 수 있는 다른 작품이 없어요. 1화를 먼저 올려 주세요.' }),
    noRow,
    el('p', { class: 'hint', text: '내 작품끼리만 묶을 수 있어요. 주소·좋아요·댓글은 그대로 남아요.' }),
    error, roots.length || work.series_id ? save : null,
  ].filter(Boolean));
  return close;
}
