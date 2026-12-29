export const DOCUMENT_FIELDS = {
  title: ['제목', 70], issuer: ['발행처', 80], tag: ['분류', 36], subtitle: ['부제', 80],
  left: ['왼쪽 정보', 100], right: ['오른쪽 정보', 100], body: ['본문', 1800],
  total: ['합계', 70], note: ['하단 안내', 400], cover: ['표지', 70],
};
export const DOCUMENT_LAYOUTS = Object.freeze({ paper: '기본', menu: '메뉴판', flight: '항공권', hotel: '숙소 예약' });
/** 서류 글씨체 (없으면 본문과 같은 글씨) */
export const DOCUMENT_FONTS = Object.freeze({ type: '타자기', serif: '명조' });
export const DOCUMENT_LIMITS = { rows: 20, columns: 8, cell: 100 };
const chars = (s, limit) => Array.from(typeof s === 'string' ? s : '').slice(0, limit).join('');

export function defaultDocumentSheet() {
  return { type: 'document_sheet', title: '', issuer: '', tag: '', subtitle: '', left: '', right: '',
    body: '', total: '', note: '', cover: '', layout: 'paper', visible: false, headers: ['항목', '내용'], rows: [['', '']] };
}

export function normalizeDocumentSheet(block) {
  for (const [key, [, limit]] of Object.entries(DOCUMENT_FIELDS)) block[key] = chars(block[key], limit);
  block.visible = block.visible === true;
  if (block.layout != null) block.layout = Object.hasOwn(DOCUMENT_LAYOUTS, block.layout) ? block.layout : 'paper';
  if (!Object.hasOwn(DOCUMENT_FONTS, block.font ?? '')) delete block.font;
  const headers = Array.isArray(block.headers) ? block.headers.slice(0, DOCUMENT_LIMITS.columns) : [];
  block.headers = headers.length ? Array.from(headers, (value) => chars(value, DOCUMENT_LIMITS.cell)) : ['항목', '내용'];
  const rows = Array.isArray(block.rows) ? block.rows.slice(0, DOCUMENT_LIMITS.rows) : [];
  block.rows = Array.from(rows, row => Array.from(block.headers, (_, i) => chars(Array.isArray(row) ? row[i] : '', DOCUMENT_LIMITS.cell)));
  return block;
}

const escape = value => value.replace(/[\\|\n\[\]]/g, c => c === '\n' ? '\\n' : '\\' + c);
function decode(value, columns = false) {
  const cells = [''];
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === '\\' && i + 1 < value.length && /[n\\|\[\]]/.test(value[i + 1])) {
      const next = value[++i];
      cells[cells.length - 1] += next === 'n' ? '\n' : next;
    } else if (c === '|' && columns) cells.push('');
    else cells[cells.length - 1] += c;
  }
  return columns ? cells.map(cell => cell.trim()) : cells[0];
}

export function readDocumentSheetLine(block, line) {
  const m = /^([^:：]+)\s*[:：]\s?(.*)$/.exec(line.trim());
  if (!m) {
    block.body = [block.body, decode(line)].filter(Boolean).join('\n');
    return;
  }
  const [, label, value] = m;
  const key = Object.keys(DOCUMENT_FIELDS).find(key => DOCUMENT_FIELDS[key][0] === label.trim());
  if (key) { block[key] = decode(value); return; }
  switch (label.trim()) {
    case '양식':
      const layout = Object.keys(DOCUMENT_LAYOUTS).find(k => DOCUMENT_LAYOUTS[k] === value.trim());
      if (!layout) return '서류 양식은 기본, 메뉴판, 항공권, 숙소 예약 중에서 적어 주세요.';
      block.layout = layout;
      return;
    case '글씨체': {
      const font = Object.keys(DOCUMENT_FONTS).find(k => DOCUMENT_FONTS[k] === value.trim());
      if (!font && value.trim() !== '기본') return '서류 글씨체는 기본, 타자기, 명조 중에서 적어 주세요.';
      if (font) block.font = font; else delete block.font;
      return;
    }
    case '표':
      if (!['표시', '숨김'].includes(value.trim())) return '서류의 표는 표시 또는 숨김으로 적어 주세요.';
      block.visible = value.trim() === '표시';
      return;
    case '열': {
      const headers = decode(value, true);
      if (headers.length > DOCUMENT_LIMITS.columns) return '서류 표의 열은 8개까지 만들 수 있어요.';
      block.headers = headers;
      return;
    }
    case '행': {
      const row = decode(value, true);
      if (block.rows.length >= DOCUMENT_LIMITS.rows) return '서류 표의 행은 20개까지 만들 수 있어요.';
      if (row.length > block.headers.length) return '서류 표에 먼저 열을 추가해 주세요.';
      block.rows.push(row);
      return;
    }
    default: block.body = [block.body, decode(line)].filter(Boolean).join('\n');
  }
}

export function writeDocumentSheetSource(block) {
  const b = normalizeDocumentSheet({ ...block });
  return ['[서류]', ...[...Object.entries(DOCUMENT_FIELDS)
    .filter(([k]) => b[k]).map(([k, [label]]) => label + ': ' + escape(b[k])),
    ...(b.layout && b.layout !== 'paper' ? ['양식: ' + DOCUMENT_LAYOUTS[b.layout]] : []),
    ...(b.font ? ['글씨체: ' + DOCUMENT_FONTS[b.font]] : []),
    '표: ' + (b.visible ? '표시' : '숨김'),
    '열: ' + b.headers.map(escape).join(' | '),
    ...b.rows.map(row => '행: ' + row.map(escape).join(' | '))].map(line => '  ' + line)].join('\n');
}
