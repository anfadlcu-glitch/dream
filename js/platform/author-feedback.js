import { el, confirmButton } from '../reader/dom.js';
import { formatDate } from '../editor/ui.js';

const TABS = [
  { id: 'cheers', label: '응원 보관함', detail: '독자가 엔딩에서 보낸 익명 쪽지예요. 작가인 나만 읽을 수 있어요.', empty: '아직 받은 응원 쪽지가 없어요.' },
  { id: 'comments', label: '댓글 모아보기', detail: '내 작품에 달린 댓글만 최신순으로 보여요. 댓글의 공개 범위는 기존과 같아요.', empty: '아직 이 작품에 달린 댓글이 없어요.' },
];

export function authorFeedback(api, worksRequest) {
  const status = el('p', { class: 'hint feedback-status', role: 'status' });
  const label = el('label', { class: 'feedback-filter', hidden: true },
    el('span', { class: 'field-label', text: '작품' }));
  const filter = el('select', { 'aria-label': '받은 반응을 볼 작품' }, el('option', { value: '', text: '전체 작품' }));
  label.append(filter);
  const detail = el('p', { class: 'hint feedback-detail' });
  const list = el('ul', { class: 'note-list' });
  const more = el('button', { class: 'btn small', type: 'button', hidden: true, text: '더 보기' });
  const panel = el('div', { class: 'feedback-results', id: 'feedback-results', hidden: true }, detail, label, status, list, more);
  const buttons = new Map();
  const titles = new Map();
  const seen = new Set();
  let active = null;
  let page = 0;
  let epoch = 0;

  const setStatus = (text, isError = false) => {
    status.textContent = text;
    status.className = isError ? 'form-error feedback-status' : 'hint feedback-status';
    status.hidden = !text;
  };
  const empty = () => active.id === 'comments' && !filter.value ? '아직 내 작품에 달린 댓글이 없어요.' : active.empty;

  function makeRow(row, work, section) {
    const ownerOnly = section === 'cheers';
    const link = work.visibility === 'public' && !work.blinded;
    const when = formatDate(new Date(row.created_at).getTime());
    const title = el('span', { class: 'feedback-work', text: work.title });
    const meta = el('p', { class: 'note-meta' },
      ownerOnly ? '익명 응원' : row.author === null ? (row.anonymous_nickname || '익명') : (row.author?.nickname ?? '알 수 없는 독자'), when ? ` · ${when}` : '');
    const item = el('li', { class: 'note feedback-row' }, title, meta,
      el('p', { class: 'note-body', text: row.body }));
    if (!ownerOnly && link) {
      item.append(el('a', { class: 'feedback-open', href: `work.html?id=${encodeURIComponent(work.id)}#comments`, text: '작품 댓글 열기' }));
    }
    if (ownerOnly) item.append(confirmButton({
      label: '지우기', confirmLabel: '다시 눌러 지우기', className: 'btn small ghost', onConfirm: async () => {
        try {
          await api.deleteCheer(row.id);
          if (!item.isConnected) return;
          item.remove();
          if (!list.children.length && active?.id === 'cheers') {
            if (more.hidden) setStatus(empty());
          }
        } catch {
          if (item.isConnected) setStatus('쪽지를 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.', true);
        }
      },
    }));
    return item;
  }

  async function load(which) {
    if (!active) return;
    const request = ++epoch;
    const section = active.id;
    const fetchPage = section === 'cheers' ? api.cheerInbox : api.listReceivedComments;
    more.hidden = true;
    filter.disabled = !titles.size;
    setStatus('불러오는 중…');
    try {
      const works = await worksRequest;
      if (request !== epoch || !panel.isConnected) return;
      if (!titles.size && works.length) {
        for (const work of works) {
          titles.set(work.id, work);
          filter.append(el('option', { value: work.id, text: work.title }));
        }
      }
      label.hidden = works.length < 2;
      filter.disabled = false;
      if (!works.length) {
        setStatus('작품을 발행하면 여기에서 받은 반응을 확인할 수 있어요.');
        return;
      }
      const chosen = filter.value;
      const rows = await fetchPage({ workId: chosen || undefined, page: which });
      if (request !== epoch || !panel.isConnected) return;
      for (const row of rows.slice(0, api.AUTHOR_FEEDBACK_PAGE)) {
        const work = titles.get(row.work_id);
        if (!work || (chosen && chosen !== row.work_id) || seen.has(row.id)) continue;
        seen.add(row.id);
        list.append(makeRow(row, work, section));
      }
      page = which + 1;
      more.hidden = rows.length <= api.AUTHOR_FEEDBACK_PAGE;
      more.textContent = '더 보기';
      setStatus(list.children.length ? '' : empty());
    } catch {
      if (request !== epoch || !panel.isConnected) return;
      filter.disabled = false;
      setStatus('받은 반응을 불러오지 못했어요. 다시 시도해 주세요.', true);
      page = which;
      more.textContent = '다시 시도';
      more.hidden = false;
    }
  }

  function clear() {
    page = 0;
    seen.clear();
    list.replaceChildren();
  }
  function select(tab) {
    const close = active === tab;
    active = close ? null : tab;
    for (const [id, button] of buttons) button.setAttribute('aria-expanded', String(active?.id === id));
    panel.hidden = close;
    if (close) { epoch++; list.replaceChildren(); return; }
    detail.textContent = tab.detail;
    clear();
    load(0);
  }
  filter.addEventListener('change', () => { clear(); load(0); });
  more.addEventListener('click', () => load(page));

  for (const tab of TABS) buttons.set(tab.id, el('button', {
    class: 'feedback-choice', type: 'button', text: tab.label,
    'aria-expanded': 'false', 'aria-controls': panel.id, onclick: () => select(tab),
  }));
  return el('section', { class: 'author-feedback', 'aria-labelledby': 'author-feedback-title' },
    el('div', { class: 'feedback-head' },
      el('h2', { class: 'section-title', id: 'author-feedback-title', text: '내 작품에 온 반응' }),
      el('span', { class: 'feedback-kicker', text: '작가 전용' })),
    el('div', { class: 'feedback-choices' }, ...buttons.values()), panel);
}
