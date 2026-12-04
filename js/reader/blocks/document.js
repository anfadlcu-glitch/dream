/**
 * 문서: 뉴스 기사 / 수사 보고서 / 진술서 / 공고문
 * { type: 'document', style, label?, title?, byline?, text }
 * 본문에 [[가릴 말]] 처럼 쓰면 검은 줄(█████)로 가려져요. (가린 글은 화면에 아예 들어가지 않음)
 */
import { el } from '../dom.js';
import { DOCUMENT_STYLES } from '../../engine/story.js';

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
  ctx.append(el('article', { class: `b-document dc-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': LABELS[style] },
    el('header', { class: 'dc-head' },
      el('span', { class: 'dc-label', text: block.label ? ctx.text(block.label) : LABELS[style] }),
      style === 'report' ? el('span', { class: 'dc-stamp', 'aria-hidden': 'true', text: '대외비' }) : null,
    ),
    block.title ? el('h3', { class: 'dc-title', text: ctx.text(block.title) }) : null,
    block.byline ? el('p', { class: 'dc-byline', text: ctx.text(block.byline) }) : null,
    body,
  ));
}
