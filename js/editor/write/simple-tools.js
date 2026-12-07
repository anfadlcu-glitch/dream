// Small writing shortcuts. Preserve raw prose, existing inline tags and selection offsets.
import { editableStyleLines, styleSelectedLines } from './text-styles.js?v=typingtone1';
import { parseStory } from '../parser.js?v=heartbeatcue1';

export function simpleLineAction(parsed, text, start, end, action) {
  const selected = editableStyleLines(parsed, text, start, end);
  const line = text.slice(0, start).split(/\r\n?|\n/).length;
  const last = text.slice(0, end > start && /[\r\n]/.test(text[end - 1]) ? end - 1 : end)
    .split(/\r\n?|\n/).length;
  if (line !== last || !selected.has(line)) {
    return { error: '지문이나 대면 대사 한 줄에 커서를 두고 눌러 주세요.' };
  }
  const anchor = parsed.sourceAnchors.find((a) => a.line === line);
  const block = parsed.story.scenes[anchor.sceneId].blocks[anchor.index];
  const anim = action === 'typeSound' ? 'typewriterSound' : 'typewriter';
  if (action === 'type' && block.fx === 'type' && block.format?.anim !== 'typewriterSound') return { error: '이미 이 줄에 무음 타자가 적용돼 있어요.' };
  const result = styleSelectedLines(text, start, end, new Set([line]),
    action === 'aside' ? { delivery: 'aside' } : { anim });
  if (result.text !== text) {
    const updated = parseStory(result.text);
    const at = updated.sourceAnchors.find((a) => a.line === line);
    const formatted = at && updated.story.scenes[at.sceneId]?.blocks[at.index];
    const expected = action === 'aside' ? formatted?.format?.delivery === 'aside' : formatted?.format?.anim === anim;
    if (!expected || !['narration', 'dialogue'].includes(formatted.type)) {
      return { error: '이 줄은 그대로 두었어요. 글 꾸미기에서 적용할 수 있는지 확인해 주세요.' };
    }
  }
  return result;
}

/**
 * The simple composer only adds paths at the end of a draft, never reorders existing scenes.
 * A distinct end marker per path prevents a reader accidentally falling into the other path.
 */
export function appendSimpleBranch(parsed, source, labels) {
  const [sceneId, scene] = Object.entries(parsed.story.scenes).at(-1) ?? [];
  const previous = parsed.sourceAnchors.filter((a) => a.sceneId === sceneId).at(-1);
  const last = previous ? scene.blocks[previous.index] : null;
  if (!last || !source.trim()) return { error: '먼저 선택지 앞에 나올 본문을 써 주세요.' };
  if (!['narration', 'dialogue', 'messenger'].includes(last.type) ||
      parsed.issues.some((issue) => issue.severity === 'error')) {
    return { error: '이미 선택지나 엔딩이 있는 곳은 기존 연결을 건드리지 않아요. 선택지 도구에서 원하는 위치에 추가할 수 있어요.' };
  }
  if (labels === null) return {};
  const clean = labels.map((label) => label.trim());
  if (clean.length !== 2 || clean.some((label) => !label || /[\r\n]|->\s*#/.test(label)) || clean[0] === clean[1]) {
    return { error: '서로 다른 선택지 두 개를 한 줄씩 적어 주세요.' };
  }
  const existing = new Set(Object.values(parsed.story.scenes).map((s) => s.title));
  const names = [];
  for (let i = 1; names.length < 2; i++) if (!existing.has(`갈래 ${i}`)) names.push(`갈래 ${i}`);
  const nl = source.match(/\r\n?|\n/)?.[0] ?? '\n';
  const before = source + (source.endsWith(nl + nl) ? '' : source.endsWith(nl) ? nl : nl + nl);
  const options = clean.map((label, i) => `? ${label} -> # ${names[i]}`).join(nl);
  const insert = before + options + nl + nl + `# ${names[0]}` + nl;
  const text = insert + nl + `[엔딩: ${names[0]}]` + nl + nl +
    `# ${names[1]}` + nl + nl + `[엔딩: ${names[1]}]`;
  const next = parseStory(text);
  const destinations = names.map((name) => Object.entries(next.story.scenes).find(([,s]) => s.title === name)?.[0]);
  const generated = next.story.scenes[sceneId]?.blocks.find((b) => b.type === 'choice' &&
    destinations.every((id, i) => id && b.options[i]?.goto === id && b.options[i].text === clean[i] && !b.options[i].if));
  if (!generated || generated.options.length !== 2 || next.issues.some((issue) => issue.severity === 'error')) {
    return { error: '이 원고 끝에는 자동으로 붙일 수 없어요. 선택지 도구에서 위치를 골라 넣어 주세요.' };
  }
  return { text, start: insert.length, end: insert.length };
}
