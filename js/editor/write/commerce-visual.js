import { SCREEN_LIMITS } from '../../engine/story.js?v=tx2';
import { el } from '../../reader/dom.js';
import { drawDelivery, drawMarket } from '../../reader/blocks/screens.js?v=commerce1';
import { parseStory } from '../parser.js?v=reservation1';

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
    lines.push(`${m.indent}${r.label}: ${value}`);
  }
  return lines.join(m.nl);
}

function parsePreview(raw, type) {
  const { story } = parseStory(raw);
  const block = Object.values(story.scenes).flatMap(scene => scene.blocks).find(b => b.type === type);
  return { block, character: id => story.characters[id] ?? { name: id } };
}

export function commerceVisualFields(raw) {
  const m = readCommerceSource(raw);
  if (!m) return null;
  const market = m.word === '중고거래', type = market ? 'market' : 'delivery';
  const root = el('div', { class: 'commerce-editor' });
  const preview = el('div', { class: 'commerce-preview', 'aria-label': '독자 화면 미리보기' });
  const invalid = el('p', { class: 'form-error', role: 'status', hidden: true, text: '이름·숫자 칸이나 |, ] 기호를 확인해 주세요.' });
  const settings = el('div', { class: 'commerce-fields' });
  let previewStep = 0;
  const refresh = () => {
    const source = writeCommerceSource(m);
    invalid.hidden = source !== null;
    if (source === null) return;
    const { block, character } = parsePreview(source, type);
    if (!block) return;
    const top = preview.scrollTop;
    const output = el('div');
    const ctx = {
      instant: true, text: value => String(value ?? ''), character, scroll() {},
      append: node => output.append(node),
    };
    if (market) void drawMarket(block, ctx);
    else drawDelivery(block, ctx, { previewStep, onStep: step => { previewStep = step; } });
    preview.replaceChildren(output);
    preview.scrollTop = top;
  };
  const change = (r, i, value) => { r.values[i] = value; r.dirty = true; refresh(); };
  const field = (label, value, onChange, opts = {}) => {
    const { previewTarget, ...attrs } = opts;
    const input = el('input', { type: 'text', ...attrs });
    if (previewTarget) input.addEventListener('focus', () => {
      const node = preview.querySelector(previewTarget);
      if (node) preview.scrollTop += node.getBoundingClientRect().top - preview.getBoundingClientRect().top;
    });
    input.value = value;
    input.addEventListener('input', () => onChange(input.value));
    return el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }), input);
  };
  const button = (text, onclick, label = text, disabled = false) => el('button', {
    type: 'button', class: 'btn ghost', text, onclick, 'aria-label': label, disabled,
  });
  const singular = (label, values) => {
    const kind = (market ? MARKET : DELIVERY)[label];
    const existing = m.rows.findLast(r => r.kind === kind);
    return existing ?? { kind, label, values };
  };
  const editSingle = (r, i, value) => {
    if (!m.rows.includes(r)) m.rows.push(r);
    change(r, i, value);
  };
  const select = (label, values, current, update) => {
    const control = el('select', {}, values.map(([value, text]) => el('option', { value, text })));
    control.value = current;
    control.addEventListener('change', () => update(control.value));
    return el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }), control);
  };
  const limit = (maxLength) => ({ maxlength: maxLength });
  const number = { inputmode: 'numeric', maxlength: 9 };
  function drawFields(focus) {
    const app = field('앱 이름', m.app, v => { m.app = v; refresh(); }, { placeholder: market ? '동네장터' : '한끼배달' });
    const common = [app];
    if (market) {
      const item = singular('물건', ['', '', '']);
      const status = singular('상태', [STATUS[0]]);
      const manner = singular('매너', ['']);
      const meet = singular('약속', ['']);
      common.push(field('물건 이름', item.values[0], v => editSingle(item, 0, v), { previewTarget: '.mk-item' }),
        el('div', { class: 'commerce-grid' },
          field('가격', item.values[1], v => editSingle(item, 1, v)),
          field('동네', item.values[2], v => editSingle(item, 2, v))),
        select('거래 상태', STATUS.map(s => [s,s]), status.values[0], v => editSingle(status, 0, v)),
        field('매너온도', manner.values[0], v => editSingle(manner, 0, v)),
        field('약속', meet.values[0], v => editSingle(meet, 0, v)));
    } else {
      for (const [label, display, opts] of [
        ['가게','가게 이름',{ previewTarget: '.dv-order' }], ['배달팁','배달팁 (원)',{ ...number, previewTarget: '.dv-order' }], ['도착','도착 예정',{ previewTarget: '.dv-top' }], ['요청','요청사항',{ previewTarget: '.dv-request' }], ['라이더','라이더 메모',{ previewTarget: '.dv-rider:not([hidden])' }],
      ]) {
        const row = singular(label, ['']);
        common.push(field(display, row.values[0], v => editSingle(row, 0, v), opts));
      }
    }
    const kind = market ? 'chat' : 'menu';
    const rows = m.rows.filter(r => r.kind === kind);
    const title = market ? '거래 채팅' : '주문 메뉴';
    const full = rows.length >= (market ? SCREEN_LIMITS.messages : SCREEN_LIMITS.items);
    function add(who = '나', media = 'text') {
      const r = market ? { kind, values:[who,'',media], dirty:true } : { kind, label:'메뉴', values:['','1','0'], dirty:true };
      const last = m.rows.findLastIndex(x => x.kind === kind);
      m.rows.splice(last < 0 ? m.rows.length : last+1, 0, r);
      drawFields(r);
      refresh();
    }
    const list = el('div', { class: 'commerce-rows', role: 'group', 'aria-label': title });
    rows.forEach((r, i) => {
      const up = () => {
        const a = m.rows.indexOf(r), b = m.rows.indexOf(rows[i - 1]);
        if (b < 0) return;
        [m.rows[a], m.rows[b]] = [m.rows[b], m.rows[a]];
        drawFields(); refresh();
      };
      const remove = () => { m.rows.splice(m.rows.indexOf(r),1); drawFields(); refresh(); };
      const content = market
        ? field(r.values[2] === 'photo' ? '사진 설명' : '메시지', r.values[1], v => change(r,1,v), { ...limit(1000), previewTarget: `.sc-row:nth-child(${i+1})` })
        : field('메뉴 이름', r.values[0], v => change(r,0,v), { previewTarget: `.dv-line:nth-of-type(${i+1})` });
      list.append(el('div', { class: 'commerce-row' },
        el('div', { class: 'commerce-row-top' },
          el('strong', { text: `${market ? '말풍선' : '메뉴'} ${i+1}` }),
          button('↑', up, `${i+1}번 한 줄 위로`, i === 0),
          button('삭제', remove, `${i+1}번 ${market ? '말풍선' : '메뉴'} 삭제`)),
        market ? el('div', { class: 'commerce-grid' },
          field('보낸 사람', r.values[0], v => change(r,0,v), limit(20)),
          select('종류', [['text','글'],['photo','사진']], r.values[2], v => { change(r,2,v); drawFields(r); })) : null,
        content,
        market ? null : el('div', { class: 'commerce-grid' },
          field('수량', r.values[1], v => change(r,1,v), number),
          field('단가 (원)', r.values[2], v => change(r,2,v), number))));
      if (focus === r) queueMicrotask(() => content.querySelector('input')?.focus());
    });
    settings.replaceChildren(...common,
      el('div', { class: 'commerce-row-top commerce-row-heading' },
        el('strong', { text: title }),
        ...(market ? [
          button('+ 상대 말', () => add(rows.find(r => !['나','me','{이름}'].includes(r.values[0]))?.values[0] ?? '상대'), '+ 상대 말', full),
          button('+ 내 말', () => add(), '+ 내 말', full),
        ] : [button('+ 메뉴 추가', () => add(), '+ 메뉴 추가', full)])),
      list);
  }
  root.append(el('div', { class: 'commerce-preview-wrap' },
    el('span', { class: 'field-label', text: market ? '독자 화면 · 실시간' : '독자 화면 · 새로고침으로 배달 단계 확인' }),
    preview, invalid), settings);
  drawFields(); refresh();
  return { node: root, value: () => writeCommerceSource(m) };
}
