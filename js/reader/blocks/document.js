/**
 * 문서: 뉴스 기사 / 수사 보고서 / 진술서 / 공고문
 * { type: 'document', style, label?, title?, byline?, text }
 * 본문에 [[가릴 말]] 처럼 쓰면 검은 줄(█████)로 가려져요. (가린 글은 화면에 아예 들어가지 않음)
 * 3D가 되면: 이름표 붙은 서류철 표지가 왼쪽으로 넘어가며 열리고, 안의 문서가 드러나요.
 */
import { el } from '../dom.js';
import { DOCUMENT_STYLES } from '../../engine/story.js?v=meteor1';
import { paper3dOk, paintDom, clipOf, afterFonts, hold3d, release3d, turnLeaf, ruleLines, cssVar } from '../gl/paper3d.js?v=p3i';
import { folderCover, folderInside } from '../gl/paper3d-c.js?v=p3i';

const LABELS = { news: '뉴스', report: '수사 보고서', testimony: '진술서', notice: '공고' };

/** "[[...]]" 부분을 검은 줄로 바꾼 조각 목록 */
export function redactParts(text) {
  return String(text ?? '').split(/\[\[(.+?)\]\]/s).map((part, i) => (i % 2
    ? { redacted: true, length: Math.min(Math.max(Array.from(part).length, 2), 16) }
    : { text: part }));
}

export function drawDocument(block, ctx) {
  const style = DOCUMENT_STYLES.includes(block.style) ? block.style : 'news';
  const body = el('div', { class: 'dc-text' },
    redactParts(ctx.text(block.text ?? '')).map((p) => (p.redacted
      ? el('span', { class: 'redact', role: 'img', 'aria-label': '가려진 부분', text: '█'.repeat(p.length) })
      : p.text)),
  );
  const label = block.label ? ctx.text(block.label) : LABELS[style];
  const doc = el('article', { class: `b-document dc-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': LABELS[style] },
    el('header', { class: 'dc-head' },
      el('span', { class: 'dc-label', text: label }),
      style === 'report' ? el('span', { class: 'dc-stamp', 'aria-hidden': 'true', text: '대외비' }) : null,
    ),
    block.title ? el('h3', { class: 'dc-title', text: ctx.text(block.title) }) : null,
    block.byline ? el('p', { class: 'dc-byline', text: ctx.text(block.byline) }) : null,
    body,
  );
  ctx.append(doc);
  if (paper3dOk(ctx) && hold3d(doc)) afterFonts(() => {
    if (!doc.isConnected || !paper3dOk(ctx)) return release3d(doc);
    const cs = getComputedStyle(doc);
    const rem = parseFloat(cs.fontSize);
    const after = paintDom(doc, {
      decorate: (g, w, h, rect) => {
        // 진술서 줄 (CSS 배경 줄과 같은 자리)
        if (style === 'testimony') ruleLines(g, rect, doc, { period: 1.85 * rem, offset: 4.2 * rem, color: cssVar('--color-paper-document-border') });
      },
    });
    const w = doc.offsetWidth, h = doc.offsetHeight, k = after.width / Math.max(1, w);
    const before = folderCover(w, h, k, { label, stamp: style === 'report' ? '대외비' : '', font: cs.fontFamily });
    const handle = turnLeaf({ el: doc, before, after, back: folderInside(w, h, k), rigid: true, ms: 1000, delay: 450, clip: clipOf(ctx) });
    if (!handle) return release3d(doc);
    doc.classList.remove('enter');
    // 안의 문서는 3D가 같은 그림으로 그리고 있어서, 잠깐 뒤 DOM을 보여 줘도 티가 안 나요
    setTimeout(() => release3d(doc), 450 + 200);
  }, doc);
}
