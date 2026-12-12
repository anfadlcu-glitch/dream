/**
 * 대사: 캐릭터 이름 + 말풍선. character가 "me"면 드림주(독자)의 대사
 * kind: say(보통) / thought(속마음: 점선 구름) / shout(외침: 크고 굵게) / whisper(속삭임: 작고 흐리게)
 */
import { el, avatar, formatClass, writeText, styledTextParts } from '../dom.js?v=authorstyle1';
import { drawNarration } from './narration.js?v=meteor2';
import { DIALOGUE_KINDS } from '../../engine/story.js?v=meteor1';

const KIND_NAMES = { thought: '속마음', shout: '', whisper: '속삭임', phone: '📞 전화 너머', echo: '메아리', sing: '♪' };
const FACE_KINDS = { thought: '속마음', shout: '외침', whisper: '속삭임', phone: '전화 너머', echo: '메아리', sing: '노래' };

export async function drawDialogue(block, ctx) {
  const spans = block.textSpans ?? [];
  const whole = spans.length > 0 && spans[0].format?.delivery && spans[0].start === 0 &&
    spans.at(-1).end === block.text.length && spans.every((span, i) => span.format?.delivery === spans[0].format.delivery &&
      (i === 0 || span.start === spans[i - 1].end));
  if (block.format?.delivery || whole) return drawNarration(block, ctx);
  const who = ctx.character(block.character);
  const mine = block.character === 'me';
  const kind = DIALOGUE_KINDS.includes(block.kind) ? block.kind : 'say';
  if (block.presentation === 'face') {
    const text = el('p', { class: `face-copy ${formatClass(block.format)}`.trim() });
    ctx.append(el('div', { class: `b-dialogue face-line face-${kind}${mine ? ' face-mine' : ''}` },
      el('div', { class: 'face-turn' },
        el('span', { class: 'face-speaker' }, who.name,
          FACE_KINDS[kind] ? el('small', { class: 'face-kind', text: ` · ${FACE_KINDS[kind]}` }) : null),
        text,
      ),
    ));
    await writeText(text, (ctx.markedText ?? ctx.text)(block.text), block.format, ctx, block.textSpans?.length ? styledTextParts(block, ctx) : null);
    return;
  }
  const text = el('p', { class: `d-text ${formatClass(block.format)}`.trim() });
  ctx.append(
    el('div', { class: `b-dialogue d-${kind}${mine ? ' mine' : ''}${kind === 'shout' && !ctx.instant ? ' enter' : ''}`, vars: { '--c': who.color } },
      mine ? null : avatar(who),
      el('div', { class: 'd-body' },
        el('span', { class: 'd-name' }, who.name, KIND_NAMES[kind] ? el('small', { class: 'd-kind', text: ` · ${KIND_NAMES[kind]}` }) : null),
        text,
      ),
    ),
  );
  await writeText(text, (ctx.markedText ?? ctx.text)(block.text), block.format, ctx, block.textSpans?.length ? styledTextParts(block, ctx) : null);
}
