// @ts-check
/**
 * 공유용 카드 이미지 (인용 카드 · 엔딩 카드)
 *
 * <canvas>로 직접 그려서 PNG로 만들어요 (외부 라이브러리 없음).
 * 색은 css/tokens.css의 변수를 읽어서 써요 → 디자인을 바꾸면 카드도 같이 바뀜.
 * 크기 1080×1350 (X·인스타그램에 잘 맞는 4:5)
 */
import { el } from './dom.js';
import { openSheet } from './screens.js';

export const CARD_W = 1080;
export const CARD_H = 1350;
const PAD = 96;

/**
 * 글을 폭에 맞게 줄바꿈 (한국어는 글자 단위, 영어 단어는 되도록 안 자름)
 * @param {string} text
 * @param {number} maxWidth
 * @param {(s: string) => number} measure 글자 폭 재는 함수
 * @param {number} [maxLines] 넘치면 마지막 줄 끝을 …로
 * @returns {string[]}
 */
export function wrapText(text, maxWidth, measure, maxLines = Infinity) {
  const lines = [];
  for (const para of String(text ?? '').split('\n')) {
    let line = '';
    // 띄어쓰기는 붙여 두고, 한 글자씩 넣어 보며 넘치면 줄바꿈
    const tokens = para.match(/[A-Za-z0-9'’.,!?-]+|\s+|./gu) ?? [];
    for (const token of tokens) {
      const next = line + token;
      if (measure(next) <= maxWidth || !line.trim()) {
        line = next;
      } else {
        lines.push(line.trimEnd());
        line = token.trimStart();
      }
      // 단어 하나가 한 줄보다 길면 글자 단위로 자름
      while (measure(line) > maxWidth && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut -= 1;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line.trimEnd());
  }
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

/** tokens.css 값 읽기 */
function token(name, fallback = '') {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  } catch {
    return fallback;
  }
}

async function fontsReady(fonts) {
  try {
    await Promise.all(fonts.map((f) => document.fonts.load(f)));
  } catch { /* 글꼴을 못 불러와도 기본 글꼴로 그림 */ }
}

function canvas() {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) throw new Error('이 브라우저에서는 이미지를 만들 수 없어요.');
  return { c, g };
}

/** 바탕: 매트 블랙 + 위쪽에 작품 색 은은하게 + 1px 테두리 */
function background(g, tone) {
  g.fillStyle = token('--color-bg');
  g.fillRect(0, 0, CARD_W, CARD_H);
  if (tone) {
    const grad = g.createLinearGradient(0, 0, 0, CARD_H * 0.7);
    grad.addColorStop(0, tone);
    grad.addColorStop(1, token('--color-bg'));
    g.fillStyle = grad;
    g.fillRect(0, 0, CARD_W, CARD_H);
  }
  g.strokeStyle = token('--color-border-strong');
  g.lineWidth = 2;
  g.strokeRect(48, 48, CARD_W - 96, CARD_H - 96);
}

function footer(g, { title, author, site }) {
  const sans = token('--font-sans', 'sans-serif');
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = token('--color-text');
  g.font = `600 34px ${sans}`;
  const t = wrapText(title, CARD_W - PAD * 2, (s) => g.measureText(s).width, 1)[0];
  g.fillText(t, PAD, CARD_H - PAD - 52);
  g.fillStyle = token('--color-text-muted');
  g.font = `400 28px ${sans}`;
  g.fillText([author, site].filter(Boolean).join(' · '), PAD, CARD_H - PAD);
}

/**
 * 인용 카드: 고른 문장을 둥근 글꼴로 크게
 * @param {{ quote: string, title: string, author?: string, site?: string, tone?: string }} o
 */
export async function drawQuoteCard({ quote, title, author = '', site = '', tone = '' }) {
  const serif = token('--font-round', 'sans-serif'); // 예전 명조 자리 → 둥근 글꼴
  await fontsReady([`500 52px ${serif}`, `600 34px ${token('--font-sans', 'sans-serif')}`]);
  const { c, g } = canvas();
  background(g, tone);
  g.fillStyle = token('--color-text-faint');
  g.font = `400 120px ${serif}`;
  g.fillText('“', PAD - 8, PAD + 150);

  let size = 56;
  let lines = [];
  // 길면 글자를 조금씩 줄여서 최대 12줄 안에
  for (; size >= 36; size -= 4) {
    g.font = `500 ${size}px ${serif}`;
    lines = wrapText(quote, CARD_W - PAD * 2, (s) => g.measureText(s).width, 12);
    if (lines.length * size * 1.7 < CARD_H - 560) break;
  }
  g.fillStyle = token('--color-text');
  const lineH = size * 1.7;
  let y = Math.max(PAD + 230, (CARD_H - lines.length * lineH) / 2);
  for (const line of lines) {
    g.fillText(line, PAD, y);
    y += lineH;
  }
  footer(g, { title, author, site });
  return c;
}

/**
 * 엔딩 카드: 엔딩 이름 · 드림주 이름 · 달성률 · 마지막 선택
 * @param {{ endingTitle: string, endingNo?: string, name?: string, rate?: string | null, lastChoice?: string | null, title: string, author?: string, site?: string, tone?: string }} o
 */
export async function drawEndingCard({ endingTitle, endingNo = '', name = '', rate = null, lastChoice = null, title, author = '', site = '', tone = '' }) {
  const serif = token('--font-round', 'sans-serif'); // 예전 명조 자리 → 둥근 글꼴
  const sans = token('--font-sans', 'sans-serif');
  const mono = token('--font-mono', 'monospace');
  await fontsReady([`600 72px ${serif}`, `600 34px ${sans}`]);
  const { c, g } = canvas();
  background(g, tone);
  const width = CARD_W - PAD * 2;
  const measure = (s) => g.measureText(s).width;

  g.fillStyle = token('--color-system-label', token('--color-accent'));
  g.font = `600 30px ${mono}`;
  g.fillText(`ENDING${endingNo ? ` ${endingNo}` : ''}`, PAD, PAD + 110);

  g.fillStyle = token('--color-text');
  g.font = `600 76px ${serif}`;
  let y = PAD + 230;
  for (const line of wrapText(endingTitle, width, measure, 3)) {
    g.fillText(line, PAD, y);
    y += 100;
  }

  y += 40;
  g.strokeStyle = token('--color-border-strong');
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(PAD, y);
  g.lineTo(CARD_W - PAD, y);
  g.stroke();
  y += 90;

  const row = (label, value, lines = 2) => {
    if (!value) return;
    g.fillStyle = token('--color-text-faint');
    g.font = `500 28px ${sans}`;
    g.fillText(label, PAD, y);
    y += 56;
    g.fillStyle = token('--color-text-soft');
    g.font = `500 40px ${sans}`;
    for (const line of wrapText(value, width, measure, lines)) {
      g.fillText(line, PAD, y);
      y += 58;
    }
    y += 40;
  };
  row('나의 이름', name, 1);
  row('마지막 선택', lastChoice ? `“${lastChoice}”` : '', 2);
  row('달성률', rate ?? '', 2);

  footer(g, { title, author, site });
  return c;
}

/** 한국어 수칙은 어절을 우선 보존하고, 유난히 긴 낱말만 나눠요. */
export function wrapRulesLine(text, width, measure) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? line + ' ' + word : word;
    if (measure(next) <= width) { line = next; continue; }
    if (line) lines.push(line);
    const pieces = wrapText(word, width, measure);
    line = pieces.pop() ?? '';
    lines.push(...pieces);
  }
  if (line) lines.push(line);
  return lines;
}

/** 작품 안의 종이 안내문. 엔딩·독자 정보 없이 네 줄만 그려요.
 * @param {string[]} rules
 */
export async function drawRulesCard(rules) {
  const sans = token('--font-sans', 'sans-serif');
  const mono = token('--font-mono', 'monospace');
  await fontsReady([`800 72px ${sans}`, `500 46px ${sans}`]);
  const { c, g } = canvas();
  const ink = '#211E19', red = '#822E2B', line = '#A69D8E';
  const x = 104, right = CARD_W - x;
  g.fillStyle = '#F7F2E8';
  g.fillRect(0, 0, CARD_W, CARD_H);
  g.strokeStyle = line;
  g.lineWidth = 2;
  g.strokeRect(40, 40, CARD_W - 80, CARD_H - 80);
  const divider = (y, color = line, weight = 2) => {
    g.strokeStyle = color; g.lineWidth = weight;
    g.beginPath(); g.moveTo(x, y); g.lineTo(right, y); g.stroke();
  };
  g.fillStyle = red;
  g.font = `700 33px ${mono}`;
  g.fillText('B3   /   유실물 보관소', x, 150);
  g.fillStyle = ink;
  g.font = `800 82px ${sans}`;
  g.fillText('야간 근무 수칙', x, 260, right - x);
  divider(302, red, 5);

  const width = right - (x + 100);
  let size = 48, rows = [];
  for (; size >= 34; size -= 2) {
    g.font = `500 ${size}px ${sans}`;
    rows = rules.map((text) => wrapRulesLine(text, width, (value) => g.measureText(value).width));
    if (rows.reduce((n, row) => n + row.length, 0) * Math.round(size * 1.38) + 35 * rows.length < 790) break;
  }
  const leading = Math.round(size * 1.38);
  let y = 387;
  for (const [i, lines] of rows.entries()) {
    g.fillStyle = red;
    g.font = `700 39px ${mono}`;
    g.fillText(String(i + 1).padStart(2, '0'), x, y);
    g.fillStyle = ink;
    g.font = `500 ${size}px ${sans}`;
    for (const text of lines) {
      g.fillText(text, x + 100, y);
      y += leading;
    }
    y += 35;
  }
  divider(1186);
  g.fillStyle = ink;
  g.font = `700 28px ${mono}`;
  g.fillText('DREAM   /   인터랙티브 소설', x, 1246);
  return c;
}

/** 캔버스 → PNG 파일 */
export function toBlob(c) {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지를 만들지 못했어요.'))), 'image/png'));
}

/** 만든 카드를 보여 주고 저장·공유 (인앱 브라우저는 다운로드가 막혀서 '길게 눌러 저장'도 안내) */
export async function showCardSheet(c, { title, fileName, shareUrl = '', alt = '' }) {
  const blob = await toBlob(c);
  const url = URL.createObjectURL(blob);
  const file = typeof File === 'function' ? new File([blob], fileName, { type: 'image/png' }) : null;
  const imagePayload = file ? { files: [file] } : null;
  const withLink = imagePayload && shareUrl ? { ...imagePayload, url: shareUrl } : null;
  const supports = (data) => {
    try { return Boolean(data && navigator.share && navigator.canShare?.(data)); } catch { return false; }
  };
  const payload = supports(withLink) ? withLink : supports(imagePayload) ? imagePayload : null;
  const shareStatus = el('p', { class: 'hint center', role: 'status' });
  const linkField = shareUrl ? el('input', { type: 'url', value: shareUrl, readonly: true, hidden: true, 'aria-label': '작품 링크' }) : null;
  const closeSheet = openSheet(title, () => [
    el('img', { class: 'card-preview', src: url, alt: alt || `${title} 이미지` }),
    el('div', { class: 'menu-buttons' },
      payload ? el('button', { class: 'btn primary', type: 'button', text: '공유하기', onclick: async () => {
        try {
          await navigator.share(payload);
        } catch (e) {
          if (e?.name !== 'AbortError') shareStatus.textContent = '바로 공유할 수 없어요. 이미지를 저장해 올려 주세요.';
        }
      } }) : null,
      el('a', { class: payload ? 'btn' : 'btn primary', href: url, download: fileName, text: '이미지 저장' }),
      linkField ? el('button', { class: 'btn ghost', type: 'button', text: '작품 링크 복사', onclick: async () => {
        try {
          await navigator.clipboard.writeText(shareUrl);
          shareStatus.textContent = '작품 링크를 복사했어요.';
        } catch {
          linkField.hidden = false;
          linkField.focus();
          linkField.select();
          shareStatus.textContent = '선택된 주소를 복사해 주세요.';
        }
      } }) : null,
    ),
    linkField,
    shareStatus,
    el('p', { class: 'hint center', text: '저장이 안 되면 위 이미지를 길게 눌러 저장해 주세요.' }),
  ]);
  // 창을 닫으면 메모리 정리
  const backdrop = document.querySelector('.sheet-backdrop:last-of-type');
  new MutationObserver((_, obs) => {
    if (!backdrop?.isConnected) {
      URL.revokeObjectURL(url);
      obs.disconnect();
    }
  }).observe(document.body, { childList: true });
  return closeSheet;
}
