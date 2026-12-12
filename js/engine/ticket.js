export const TICKET_COLORS = Object.freeze({ left: '#efe3c7', right: '#b9c7b6' });
export const TICKET_LIMITS = Object.freeze({ title: 90, rows: 14, label: 30, value: 160, footer: 260 });

export function ticketColor(value) {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return /^#[\da-f]{6}$/.test(s) ? s : null;
}

export function ticketColors(value) {
  return { left: ticketColor(value?.left) ?? TICKET_COLORS.left, right: ticketColor(value?.right) ?? TICKET_COLORS.right };
}

export function cleanTicketColors(block) {
  if (block?.style !== 'ticket' || block.ticketColors === undefined) return;
  const left = ticketColor(block.ticketColors?.left), right = ticketColor(block.ticketColors?.right);
  if (left || right) block.ticketColors = { ...(left && { left }), ...(right && { right }) };
  else delete block.ticketColors;
}

export function ticketInk(color) {
  const rgb = (ticketColor(color) ?? TICKET_COLORS.left).slice(1).match(/../g).map((part) => parseInt(part, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const luminance = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  return (luminance + .05) / .05 >= 1.05 / (luminance + .05) ? '#000000' : '#ffffff';
}

const stubLabels = /^(?:좌석(?:번호)?|객차|자리|게이트|승차홈|플랫폼|발권번호|일련번호|티켓번호|번호|seat(?:no)?|row|gate|coach|platform|serial|no)$/i;
export function ticketLanes(rows) {
  const main = [], stub = [];
  for (const row of rows) {
    const key = String(row.label ?? '').replace(/[\s.]+/g, '');
    (stub.length < 2 && row.value && stubLabels.test(key) ? stub : main).push(row);
  }
  return { main, stub };
}

const colorsKey = { 왼쪽색: 'left', 오른쪽색: 'right' };
export function ticketColorKey(label) {
  const key = String(label).replace(/\s/g, '');
  return Object.hasOwn(colorsKey, key) ? colorsKey[key] : null;
}

export function setTicketSourceColors(source, picked) {
  const nl = source.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const input = source.split(/\r\n|\n|\r/);
  if (!/^\s*(?:\[[^\]]+\]\s*)*\[티켓(?:\s*[:：][^\]]*)?\]\s*$/.test(input[0] ?? '')) return null;
  const indent = input[0].match(/^[\t ]*/)?.[0] ?? '';
  const colors = ticketColors(picked);
  const rows = input.slice(1).filter(line => !/^\s*(?:왼쪽\s*색|오른쪽\s*색)\s*[:：]/.test(line));
  return [input[0], indent + '  왼쪽색: ' + colors.left, indent + '  오른쪽색: ' + colors.right, ...rows].join(nl);
}
