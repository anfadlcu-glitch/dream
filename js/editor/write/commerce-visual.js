/**
 * 배달·중고거래 '보며 고치기'
 *
 * 독자 화면과 같은 모양을 그대로 그리고, 글자를 누르면 그 자리에서 고쳐요 (아래에 따로 입력칸을 두지 않아요).
 * 원고 글이 언제나 원본이라, 고치지 않은 줄은 한 글자도 바뀌지 않아요.
 *
 *   readCommerceSource(raw)    원고 → 편집용 모델
 *   writeCommerceSource(m)     편집용 모델 → 원고
 *   commerceVisualFields(raw)  화면 { node, value() }
 */
import { SCREEN_LIMITS } from '../../engine/story.js?v=stg17';
import { el } from '../../reader/dom.js';
import { editable } from './choice-visual.js?v=ppr1';
import { drawDelivery, drawMarket } from '../../reader/blocks/screens.js?v=stg17';
import { parseStory } from '../parser.js?v=stg17';

const HEAD = /^([\t ]*(?:\[(?:소리|화면)\s*[:：][^\]]*\][\t ]*)*)\[(중고거래|배달)(?:\s*:\s*([^\]]*))?\][\t ]*$/;
const CHAT = /^@\s*([^:：]{1,20})[:：]\s?(.*)$/;
const PHOTO = /^\[사진(?:\s*:\s*([^\]]*))?\]$/;
const STATUS = ['판매중', '예약중', '거래완료'];
const MARKET = { 물건: 'item', 상태: 'status', 매너: 'manner', 약속: 'meet' };
const DELIVERY = { 가게: 'store', 메뉴: 'menu', 배달팁: 'fee', 요청: 'request', 라이더: 'rider', 도착: 'eta' };
const clean = value => value.replace(/[\r\n]+/g, ' ').trim();
const money = s => Number(s.replace(/[^0-9]/g, '')) || 0;

export function readCommerceSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const [header, ...lines] = raw.split(/\r\n|\n|\r/);
  const head = header.match(HEAD);
  if (!head) return null;
  const [, pad, word, app = ''] = head;
  const keys = word === '중고거래' ? MARKET : DELIVERY;
  const baseApp = app.trim();
  const rows = lines.map(raw => {
    const text = raw.trim();
    const at = word === '중고거래' && text.match(CHAT);
    if (at) {
      const photo = at[2].match(PHOTO);
      return { kind: 'chat', values: [at[1].trim(), photo ? (photo[1] ?? '').trim() : at[2], photo ? 'photo' : 'text'], raw };
    }
    const pair = text.match(/^([^:：]{1,24})[:：]\s?(.*)$/);
    const label = pair?.[1].trim();
    if (!label || !Object.hasOwn(keys, label)) return { kind: 'raw', values: [], raw };
    const kind = keys[label], value = pair[2].trim();
    const [a = '', b = '', c = ''] = value.split('|').map(s => s.trim());
    const values = kind === 'item' ? [a,b,c] : kind === 'menu' ? [a,String(Math.max(1,money(b))),String(money(c))]
      : kind === 'fee' ? [String(money(value))] : kind === 'status' ? [value.replace(/\s/g, '')] : [value];
    return { kind, label, values, raw };
  });
  return { header, word, app: baseApp, baseApp, pad, nl, indent: lines.find(line => line.trim())?.match(/^[\t ]*/)?.[0] ?? pad.match(/^[	 ]*/)[0] + '  ', rows };
}

export function writeCommerceSource(m) {
  const app = clean(m.app);
  if (app.includes(']')) return null;
  const lines = [m.app === m.baseApp ? m.header : `${m.pad}[${m.word}${app ? ': ' + app : ''}]`];
  for (const r of m.rows) {
    if (!r.dirty || r.kind === 'raw') { lines.push(r.raw); continue; }
    const [a, b, c] = r.values.map(clean);
    let value = a;
    if (r.kind === 'chat') {
      if (!a || /[:：]/.test(a) || a.length > 20 || (c === 'photo' && b.includes(']')) || (c === 'text' && PHOTO.test(b))) return null;
      lines.push(`${m.indent}@${a}: ${c === 'photo' ? (b ? '[사진: ' + b + ']' : '[사진]') : b}`);
      continue;
    }
    if (r.kind === 'item' || r.kind === 'menu') {
      if ([a,b,c].some(v => v.includes('|'))) return null;
      if (r.kind === 'menu' && (![b,c].every(v => /^\d{1,9}$/.test(v)) || +b < 1)) return null;
      value = [a,b,c].join(' | ');
    }
    if (r.kind === 'fee' && !/^\d{0,9}$/.test(a)) return null;
    if (!value && !['item', 'menu'].includes(r.kind)) continue; // 비운 칸은 줄째로 빼요
    lines.push(`${m.indent}${r.label}: ${value}`);
  }
  return lines.join(m.nl);
}

function parsePreview(raw, type) {
  const { story } = parseStory(raw);
  const block = Object.values(story.scenes).flatMap(scene => scene.blocks).find(b => b.type === type);
  return { block, character: id => story.characters[id] ?? { name: id } };
}

const ME = ['나', 'me', '{이름}'];
const won = (n) => `${n.toLocaleString('ko-KR')}원`;
/** 칸을 나누는 기호는 모양이 같은 글자로 바꿔서, 글이 깨지지 않게 해요 */
const safe = (v) => v.replace(/\|/g, '｜');

export function commerceVisualFields(raw) {
  const m = readCommerceSource(raw);
  if (!m) return null;
  const market = m.word === '중고거래';
  const listKind = market ? 'chat' : 'menu';
  const keys = market ? MARKET : DELIVERY;
  const max = market ? SCREEN_LIMITS.messages : SCREEN_LIMITS.items;
  const root = el('div', { class: 'cmv' });
  const stage = el('div', { class: 'cmv-stage' });
  const hint = el('p', { class: 'cmv-hint' });
  let playing = false;
  let picked = null;
  /** 상대 말이 아직 없을 때 쓸 이름 */
  let otherName = '상대';

  const btn = (text, onclick, cls = 'chv-chip', label = '') => el('button', { type: 'button', class: `chv-btn ${cls}`, text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const rows = () => m.rows.filter((r) => r.kind === listKind);
  /** 한 번만 쓰는 줄. 없으면 처음 고칠 때 원고에 더해요 */
  const single = (label, values = ['']) => m.rows.findLast((r) => r.kind === keys[label]) ?? { kind: keys[label], label, values };
  const set = (r, i, v) => {
    if (!m.rows.includes(r)) m.rows.push(r);
    r.values[i] = v;
    r.dirty = true;
  };
  const text = (r, i, label, cls = '', size = 100) => editable('span', r.values[i], label, (v) => set(r, i, safe(v).slice(0, size)), { cls, max: size });
  /** 숫자만 남는 칸. 다 쓰면 1,200처럼 정리해요 */
  const number = (r, i, label, [low, high], after) => {
    const read = (v) => Math.min(high, Math.max(low, money(v)));
    const node = editable('span', read(r.values[i]).toLocaleString('ko-KR'), label, (v) => { set(r, i, String(read(v))); after(); }, { cls: 'cmv-num', max: 12 });
    node.setAttribute('inputmode', 'numeric');
    node.addEventListener('blur', () => { node.textContent = read(r.values[i]).toLocaleString('ko-KR'); });
    return node;
  };
  /** 비워 두면 독자 화면에 안 나오는 칸 */
  const optional = (tag, cls, ...kids) => el(tag, { class: `${cls} cmv-opt` }, ...kids);
  const appName = (cls) => editable('span', m.app, '앱 이름', (v) => { m.app = v.replace(/\]/g, '］'); }, { cls, max: 30 });

  function pick(r) {
    picked = r;
    for (const node of stage.querySelectorAll('.cmv-row')) node.classList.toggle('is-on', node.cmvRow === r);
  }
  /** 줄 하나: 누르면 아래에 작은 단추들이 나와요 */
  function row(r, i, body, ...extra) {
    const all = rows();
    const swap = (j) => {
      if (!all[j]) return;
      const a = m.rows.indexOf(r), b = m.rows.indexOf(all[j]);
      [m.rows[a], m.rows[b]] = [m.rows[b], m.rows[a]];
      draw();
    };
    const bar = el('div', { class: 'cmv-mini', role: 'group', 'aria-label': `${i + 1}번째 줄 설정` }, ...extra,
      btn('위', () => swap(i - 1), 'chv-chip', '한 칸 위로'), btn('아래', () => swap(i + 1), 'chv-chip', '한 칸 아래로'),
      btn('✕', () => { m.rows.splice(m.rows.indexOf(r), 1); picked = null; draw(); }, 'chv-chip chv-del', '이 줄 지우기'));
    const node = el('div', { class: `cmv-row${picked === r ? ' is-on' : ''}` }, body, bar);
    node.cmvRow = r;
    node.addEventListener('focusin', () => pick(r));
    node.addEventListener('click', () => pick(r));
    return node;
  }
  function add(r) {
    r.dirty = true;
    const last = m.rows.findLastIndex((x) => x.kind === listKind);
    m.rows.splice(last < 0 ? m.rows.length : last + 1, 0, r);
    picked = r;
    draw();
    /** @type {HTMLElement | null} */ (stage.querySelector('.cmv-row.is-on .chv-ed'))?.focus();
  }
  const adds = (...list) => (rows().length < max ? el('div', { class: 'cmv-adds' }, ...list) : null);

  function delivery() {
    const [store, fee, request, rider, eta] = ['가게', '배달팁', '요청', '라이더', '도착'].map((k) => single(k, [k === '배달팁' ? '0' : '']));
    const total = el('span');
    const sums = [];
    const count = () => {
      let all = money(fee.values[0]);
      for (const [r, node] of sums) { const n = Number(r.values[1]) * Number(r.values[2]); node.textContent = won(n); all += n; }
      total.textContent = won(all);
    };
    const lines = rows().map((r, i) => {
      const sum = el('span', {});
      sums.push([r, sum]);
      const unit = number(r, 2, '한 개 값', [0, 10000000], count);
      return row(r, i, el('div', { class: 'dv-line' },
        el('span', {}, text(r, 0, '메뉴 이름', '', 60), ' × ', number(r, 1, '개수', [1, 99], count)),
        el('button', { type: 'button', class: 'chv-btn cmv-sum', 'aria-label': '값 고치기', onclick: () => { pick(r); unit.focus(); } }, sum)),
      el('span', { class: 'cmv-unit' }, '한 개 ', unit, '원'));
    });
    const node = el('section', { class: 'b-delivery', 'aria-label': '배달 주문 고치기' },
      el('div', { class: 'dv-top' }, appName('dv-app'), el('b', { class: 'dv-title', text: '주문을 접수했어요' }),
        optional('span', 'dv-eta', '도착 예정 ', text(eta, 0, '시간', '', 200))),
      el('ol', { class: 'dv-steps', 'aria-hidden': 'true' }, ['주문 접수', '조리 중', '배달 출발', '도착'].map((t, i) => el('li', { class: i ? '' : 'now' }, el('span', { class: 'dv-dot' }), el('span', { text: t })))),
      el('div', { class: 'dv-order' }, optional('b', '', text(store, 0, '가게 이름', '', 200)), lines,
        adds(btn('+ 메뉴 추가', () => add({ kind: 'menu', label: '메뉴', values: ['', '1', '0'] }), 'cmv-add')),
        el('div', { class: 'dv-line soft' }, el('span', { text: '배달팁' }), el('span', {}, number(fee, 0, '배달팁', [0, 1000000], count), '원')),
        el('div', { class: 'dv-line total' }, el('span', { text: '합계' }), total)),
      optional('p', 'dv-request', el('b', { text: '요청사항 ' }), text(request, 0, '비우면 안 보여요', '', 200)),
      optional('p', 'dv-rider', el('b', { text: '라이더 메모 ' }), text(rider, 0, '비우면 안 보여요', '', 200), el('small', { class: 'cmv-note', text: '배달이 도착하면 보여요' })));
    count();
    return node;
  }

  function trade() {
    const item = single('물건', ['', '', '']), status = single('상태', [STATUS[0]]), manner = single('매너'), meet = single('약속');
    const chats = rows();
    const other = chats.find((r) => !ME.includes(r.values[0]))?.values[0] ?? otherName;
    otherName = other;
    const theirs = chats.filter((r) => r.values[0] === other);
    const state = () => (STATUS.includes(status.values[0]) ? status.values[0] : STATUS[0]);
    const cls = { 판매중: 'selling', 예약중: 'reserved', 거래완료: 'sold' };
    const badge = el('button', { type: 'button', class: `chv-btn cmv-status mk-status mk-${cls[state()]}`, text: `${state()} ▾`, 'aria-label': `거래 상태: ${state()}. 누르면 바뀌어요`, onclick: () => {
      set(status, 0, STATUS[(STATUS.indexOf(state()) + 1) % STATUS.length]);
      draw();
    } });
    const letters = [];
    const rename = (v) => {
      otherName = v.replace(/[:：]/g, '').trim() || '상대';
      for (const r of theirs) set(r, 0, otherName);
      for (const n of letters) n.textContent = Array.from(otherName)[0];
    };
    const bubbles = chats.map((r, i) => {
      const mine = ME.includes(r.values[0]), photo = r.values[2] === 'photo';
      const face = mine ? null : el('span', { class: 'sc-avatar', 'aria-hidden': 'true', text: Array.from(other)[0] ?? '?' });
      if (face) letters.push(face);
      const body = photo
        ? el('span', { class: 'sc-photo' }, editable('span', r.values[1], '사진 설명', (v) => set(r, 1, v.replace(/\]/g, '］')), { cls: 'sc-photo-cap', max: 100 }))
        : editable('span', r.values[1], '메시지', (v) => set(r, 1, v), { cls: 'sc-bubble', max: 1000 });
      return row(r, i, el('div', { class: `sc-row${mine ? ' mine' : ''}` }, face, el('span', { class: 'sc-wrap' }, body)),
        btn(mine ? '상대 말로' : '내 말로', () => { set(r, 0, mine ? otherName : '나'); draw(); }),
        btn(photo ? '글로' : '사진으로', () => { set(r, 2, photo ? 'text' : 'photo'); if (!photo) set(r, 1, r.values[1].replace(/\]/g, '］')); draw(); }));
    });
    const say = (who, media = 'text') => add({ kind: 'chat', values: [who, '', media] });
    return el('section', { class: 'b-market', 'aria-label': '중고거래 고치기' },
      el('div', { class: 'mk-head' }, el('b', {}, editable('span', other, '상대 이름', rename, { max: 20 })),
        optional('span', 'mk-manner', '매너 ', text(manner, 0, '온도'), '°'), appName('mk-app')),
      el('div', { class: 'mk-item' }, el('span', { class: 'mk-thumb', 'aria-hidden': 'true' }),
        el('div', { class: 'mk-info' }, badge, el('b', {}, text(item, 0, '물건 이름')),
          el('span', { class: 'mk-price' }, text(item, 1, '가격', '', 30), ' · ', text(item, 2, '동네', '', 30)))),
      el('div', { class: 'sc-list' }, bubbles,
        adds(btn('+ 상대 말', () => say(otherName), 'cmv-add'), btn('+ 내 말', () => say('나'), 'cmv-add'), btn('+ 사진', () => say(otherName, 'photo'), 'cmv-add')),
        optional('div', 'mk-meet', el('span', {}, el('b', { text: '약속 잡기' }), text(meet, 0, '비우면 안 보여요')))));
  }

  /** 독자가 보는 그대로 (배달은 새로고침을 눌러 볼 수 있어요) */
  function reader() {
    const source = writeCommerceSource(m);
    const box = el('div');
    if (source === null) return box;
    const { block, character } = parsePreview(source, market ? 'market' : 'delivery');
    if (!block) return el('p', { class: 'cmv-hint', text: '아직 쓴 내용이 없어요.' });
    const ctx = { instant: true, text: (value) => String(value ?? ''), character, scroll() {}, append: (node) => box.append(node) };
    if (market) void drawMarket(block, ctx);
    else drawDelivery(block, ctx, { previewStep: 0 });
    return box;
  }

  const play = btn('', () => { playing = !playing; draw(); }, 'cmv-play');
  function draw() {
    play.textContent = playing ? '✎ 고치기' : '▶ 독자 화면';
    hint.textContent = playing ? (market ? '독자에게 이렇게 보여요.' : '새로고침을 누르면 배달이 한 단계씩 가요.') : '점선 글자를 누르면 바로 고쳐요. 줄을 누르면 옮기기·지우기가 나와요.';
    stage.replaceChildren(playing ? reader() : market ? trade() : delivery());
  }
  root.append(el('div', { class: 'cmv-top' }, hint, play), stage);
  draw();
  return { node: root, value: () => writeCommerceSource(m) };
}
