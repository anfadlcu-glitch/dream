import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js';
import { formatDate } from '../editor/ui.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const PAGE = 25;
export const FEEDBACK_MIN = 10;
export const FEEDBACK_MAX = 1000;

export function validateFeedback(value) {
  const body = String(value ?? '').trim();
  const count = Array.from(body).length;
  if (count < FEEDBACK_MIN) return { body, count, error: '10자 이상 적어 주세요.' };
  if (count > FEEDBACK_MAX) return { body, count, error: '1,000자까지만 보낼 수 있어요.' };
  return { body, count, error: '' };
}

/** Public entry only. Explicitly do not send cookies, access tokens, or the client's signed-in session. */
async function anonymousRpc(name, payload, fetcher = fetch) {
  return fetcher(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', body: JSON.stringify(payload),
  });
}

export async function feedbackAvailable(fetcher) {
  try {
    const result = await anonymousRpc('dream_feedback_available', {}, fetcher);
    return result.ok && await result.json() === true;
  } catch { return false; }
}

export async function sendSiteFeedback(id, body, fetcher) {
  const checked = validateFeedback(body);
  if (checked.error) throw new Error(checked.error);
  const result = await anonymousRpc('dream_submit_feedback', { p_id: id, p_body: checked.body }, fetcher);
  if (!result.ok) {
    let problem = null;
    try { problem = await result.json(); } catch { /* no diagnostic on UI */ }
    throw new Error(problem?.message === 'DREAM_FEEDBACK_RATE'
      ? '접수가 잠시 몰리고 있어요. 1분 뒤에 다시 보내 주세요.'
      : '전송하지 못했어요. 작성한 내용은 남아 있으니 다시 시도해 주세요.');
  }
}

export function feedbackLink({ available = feedbackAvailable, send = sendSiteFeedback } = {}) {
  let draft = '', request = null;
  const launch = el('button', { class: 'portal-feedback', type: 'button', hidden: true, 'aria-haspopup': 'dialog',
    text: '개발자에게 피드백 주기', onclick: show });
  void available().then((ready) => { if (ready) launch.hidden = false; }).catch(() => {});
  function show() {
    const input = el('textarea', {
      class: 'dream-feedback-text', rows: 5, maxlength: FEEDBACK_MAX, 'aria-label': '피드백 내용',
      placeholder: '불편했던 점이나 바라는 점을 남겨 주세요.',
    });
    input.value = draft;
    const count = el('span', { class: 'hint', text: `${validateFeedback(draft).count} / 1,000` });
    const note = el('p', { class: 'form-error', role: 'status' });
    const submit = el('button', { type: 'submit', class: 'btn primary', text: '익명으로 보내기' });
    const done = el('div', { class: 'dream-feedback-done', role: 'status', hidden: true },
      el('strong', { text: '개발자에게 전달했어요.' }),
      el('p', { class: 'hint', text: '남겨줘서 고마워요.' }));
    const form = el('form', { class: 'dream-feedback-form' },
      el('p', { class: 'hint', text: '로그인 없이 보낼 수 있어요. 내용은 개발자만 읽고, 공개되지 않아요. 연락처나 개인정보는 적지 말아 주세요.' }),
      el('label', { class: 'field' }, el('span', { class: 'field-label', text: '남길 말' }), input),
      count, note, submit);
    input.addEventListener('input', () => {
      draft = input.value;
      count.textContent = `${validateFeedback(draft).count} / 1,000`;
      note.textContent = '';
    });
    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      const result = validateFeedback(input.value);
      if (result.error) { note.textContent = result.error; input.focus(); return; }
      if (request?.body !== result.body) request = { body: result.body, id: globalThis.crypto.randomUUID() };
      const active = request;
      busy = true;
      submit.disabled = input.disabled = true;
      submit.textContent = '보내는 중…';
      try {
        await send(active.id, active.body);
        if (request === active) {
          if (validateFeedback(draft).body === active.body) draft = '';
          request = null;
        }
        form.hidden = true;
        done.hidden = false;
      } catch (error) {
        note.textContent = error instanceof TypeError
          ? '연결을 확인하고 다시 보내 주세요. 작성한 내용은 남아 있어요.'
          : error.message;
        input.disabled = submit.disabled = false;
        submit.textContent = '익명으로 보내기';
      } finally { busy = false; }
    });
    openSheet('개발자에게 피드백 주기', (close) => {
      done.append(el('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }));
      return [form, done];
    });
  }
  return launch;
}

export function ownerFeedback(client) {
  const details = el('details', { class: 'panel developer-feedback-inbox', hidden: true },
    el('summary', { text: '개발자 피드백함' }));
  if (!client) return details;
  const status = el('p', { class: 'hint', role: 'status' });
  const list = el('ol', { class: 'developer-feedback-list', 'aria-label': '받은 익명 피드백' });
  const more = el('button', { type: 'button', class: 'btn small', text: '더 보기', hidden: true, onclick: () => load(false) });
  const retry = el('button', { type: 'button', class: 'btn small', text: '다시 불러오기', hidden: true, onclick: () => load(!loaded) });
  details.append(status, list, more, retry);
  let loaded = false, busy = false, page = 0;
  const ids = new Set();
  async function load(reset) {
    if (busy) return;
    busy = more.disabled = retry.disabled = true;
    status.textContent = '불러오는 중…';
    try {
      const { data, error } = await client.rpc('dream_list_feedback', { p_page: reset ? 0 : page });
      if (error) throw error;
      if (reset) { list.replaceChildren(); ids.clear(); page = 0; }
      for (const row of data ?? []) {
        if (!row.id || ids.has(row.id)) continue;
        ids.add(row.id);
        list.append(el('li', {},
          el('span', { class: 'hint', text: `익명 · ${formatDate(new Date(row.received_at).getTime())}` }),
          el('p', { text: row.body })));
      }
      loaded = true;
      page++;
      more.hidden = (data?.length ?? 0) < PAGE;
      retry.hidden = true;
      status.textContent = ids.size ? '' : '아직 받은 피드백이 없어요.';
    } catch {
      status.textContent = '피드백을 불러오지 못했어요.';
      retry.hidden = false;
    } finally { busy = more.disabled = retry.disabled = false; }
  }
  details.addEventListener('toggle', () => { if (details.open && !loaded) void load(true); });
  void Promise.resolve(client.rpc('dream_can_read_feedback')).then(({ data, error }) => {
    details.hidden = Boolean(error) || data !== true;
  }).catch(() => {});
  return details;
}
