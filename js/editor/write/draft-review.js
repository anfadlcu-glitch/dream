/** 작가용 원고 탐색과 점검. 원고나 발행용 Story는 바꾸지 않아요. */
import { checkStory } from '../../engine/check.js?v=stg16';
import { hasQuestButtons } from '../../engine/quest-notice.js?v=da2';

const BRANCH_KINDS = new Set(['deadEnd', 'noChoice', 'broken', 'emptyChoice', 'unlinkedScene', 'unreachableScene', 'unreachableEnding', 'unusedEnding']);
const TYPE_LABELS = {
  narration: '지문', dialogue: '대사', messenger: '메신저', choice: '선택지', random: '운명 뽑기',
  ending: '엔딩', system: '시스템창', notice: '공지', phone: '가상 휴대폰', clock: '폰 시계',
  compare: '두 기록 비교', crumple: '구겨진 종이', note: '접힌 쪽지', ink: '비밀 잉크', tactile: '손끝 단서',
  input: '잠금장치', investigate: '조사', deduce: '추리', postit: '포스트잇', imageScene: '사진',
  poster: '안내문', redact: '가린 글씨', call: '전화', callquery: '통화 중 선택지', evidence: '증거', item: '단서',
  dm: 'DM', story: '스토리', board: '게시판', flashlight: '손전등', tune: '라디오 주파수',
  courtCall: '경기 안내', courtTaping: '테이핑', teary: '젖은 시야', album: '사진첩', link: '링크 단추', desktop: '가상 컴퓨터', deposit: '입금 확인',
  managerNote: '매니저 노트', journal: '손글씨 일지', scoreboard: '점수판', tapscore: '상단 전자점수판',
  receive: '타이밍 맞추기', highfive: '하이파이브', cheer: '응원 게이지',
  eyecontact: '눈맞춤', windowdraw: '창문에 이어 그리기', inkdraw: '이어그리기', wires: '전선 끼우기', bench: '작전타임 보급',
  catchball: '날아오는 공 잡기', mvpnote: 'MVP 수첩',
  receiptWait: '읽음 기다리기', cut: '장면 전환', echo: '남는 한 문장', jigsaw: '조각 퍼즐',
};
const MIN_DENSITY = { narration: 155, message: 92, option: 42, choiceCount: 5 };
const measure = (text) => Array.from(String(text ?? '').replaceAll('\n', '').trim()).length;
const show = (text, limit = 100) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > limit ? clean.slice(0, limit - 1) + '…' : clean;
};

/** 정확한 원본 오프셋(텍스트 영역의 UTF-16 줄/열) */
export function lineRange(source, line) {
  const startList = [0];
  for (const sep of source.matchAll(/\r\n?|\n/g)) startList.push(sep.index + sep[0].length);
  const index = Math.max(0, Math.min(startList.length - 1, (Number(line) || 1) - 1));
  const start = startList[index];
  const end = startList[index + 1] ?? source.length;
  return { start, end: start + source.slice(start, end).replace(/[\r\n]+$/, '').length, line: index + 1 };
}

export function draftScenes(parsed, source) {
  const ids = Object.keys(parsed.story.scenes);
  const headings = source.split(/\r\n?|\n/).flatMap((row, i) => {
    const isHeading = !/^( {2,}|\t)/.test(row) && row.trim().startsWith('#');
    return isHeading ? [i + 1] : [];
  });
  const firstHasHeading = headings.length >= ids.length;
  return ids.map((id, index) => ({
    id, name: parsed.story.scenes[id].title || (index === 0 ? '첫 장면' : `장면 ${index + 1}`),
    line: (firstHasHeading ? headings[index] : index === 0 ? 1 : headings[index - 1])
      ?? parsed.sourceAnchors.find((anchor) => anchor.sceneId === id)?.line ?? 1,
  }));
}

export function sceneAtCaret(scenes, source, caret) {
  const line = source.slice(0, Math.max(0, caret)).split(/\r\n?|\n/).length;
  return scenes.findLast((scene) => scene.line <= line) ?? scenes[0];
}

export function branchEntries(block) {
  // 작성자가 직접 고르는 일반 선택지/팝업 분기만 "이 길 미리보기"를 제공해요.
  if (block.type === 'choice') return block.options ?? [];
  if ((block.type === 'system' && block.display === 'popup') || hasQuestButtons(block)) return block.buttons ?? [];
  return [];
}

export function sceneCards(parsed, sceneId) {
  const scene = parsed.story.scenes[sceneId];
  if (!scene) return [];
  const anchorsByIndex = new Map();
  for (const anchor of parsed.sourceAnchors) {
    if (anchor.sceneId !== sceneId) continue;
    const seq = anchorsByIndex.get(anchor.index) ?? [];
    seq.push(anchor);
    anchorsByIndex.set(anchor.index, seq);
  }
  const choiceLines = new Map(parsed.choices.map((choice) => [choice.flag, choice.line]));
  return scene.blocks.flatMap((block, index) => {
    const anchors = anchorsByIndex.get(index);
    if (!anchors?.length) return []; // 파서가 자동 추가한 이동·엔딩은 원고에 없는 줄을 만들지 않아요.
    const line = anchors[0].line;
    const entries = branchEntries(block);
    const routes = entries.map((option, optionIndex) => {
      const match = option.effects?.map((effect) => choiceLines.get(effect.set)).find((n) => Number.isInteger(n));
      const dest = option.goto ? parsed.story.scenes[option.goto]?.title || '다음 장면' : '현재 장면에서 이어짐';
      return { optionIndex, name: show(option.text, 78) || `선택지 ${optionIndex + 1}`, line: match ?? line, dest, condition: Boolean(option.if) };
    });
    const label = block.type === 'messenger' ? `메신저 ${block.messages?.length ?? 0}개`
      : routes.length ? `${TYPE_LABELS[block.type]} ${routes.length}갈래` : TYPE_LABELS[block.type] ?? '본문 연출';
    const excerpt = show(block.text || block.title ||
      (block.type === 'messenger' ? block.messages?.find((message) => message.text)?.text : '') ||
      (block.type === 'ending' ? parsed.story.endings[block.endingId]?.title : '') ||
      block.name);
    return [{ sceneId, index, line, label, excerpt, routes }];
  });
}

export function reviewDraft(parsed, source, { maxStates } = {}) {
  const scenes = draftScenes(parsed, source);
  const sceneMap = new Map(scenes.map((scene) => [scene.id, scene]));
  const byBlock = new Map();
  for (const anchor of parsed.sourceAnchors) {
    const key = `${anchor.sceneId}:${anchor.index}`;
    const seq = byBlock.get(key) ?? [];
    seq.push(anchor);
    byBlock.set(key, seq);
  }
  const parser = parsed.issues.map(({ severity, line, message }) => ({
    line, message, level: severity === 'error' ? 'syntax' : 'suggestion',
  }));
  const { issues, stats } = checkStory(parsed.story, maxStates === undefined ? undefined : { maxStates });
  const engine = issues.map((issue) => {
    const at = /^「.*」 (\d+)번째 블록:/.exec(issue.message);
    const from = sceneMap.get(issue.sceneId);
    let line = at && issue.sceneId ? byBlock.get(`${issue.sceneId}:${Number(at[1]) - 1}`)?.[0]?.line : undefined;
    if (!line && ['unreachableEnding', 'unusedEnding'].includes(issue.kind)) {
      const endingTitle = /엔딩 「(.*?)」/.exec(issue.message)?.[1];
      if (endingTitle && issue.kind === 'unreachableEnding') {
        line = parsed.sourceAnchors.find((anchor) => {
          const b = parsed.story.scenes[anchor.sceneId]?.blocks[anchor.index];
          return b?.type === 'ending' && parsed.story.endings[b.endingId]?.title === endingTitle;
        })?.line;
      }
    }
    return { ...issue, line: line ?? from?.line, level: issue.level === 'error' ? 'blocking' : 'suggestion' };
  });
  const density = [];
  const note = (line, message) => { if (line) density.push({ line, message, level: 'suggestion' }); };
  for (const [sceneId, scene] of Object.entries(parsed.story.scenes)) {
    scene.blocks.forEach((block, index) => {
      const anchors = byBlock.get(`${sceneId}:${index}`) ?? [];
      if (!anchors.length) return;
      const line = anchors[0].line;
      if (block.type === 'narration') {
        const lines = String(block.text ?? '').split('\n');
        lines.forEach((text, row) => {
          const length = measure(text);
          if (length >= MIN_DENSITY.narration) note(anchors[row]?.line ?? line, `지문 한 줄이 ${length}자예요. 폰에서 읽기 편하게 문장을 나눠 보세요.`);
        });
      }
      if (block.type === 'messenger') {
        block.messages?.forEach((message, messageAt) => {
          const length = measure(message.text);
          if (length >= MIN_DENSITY.message) note(anchors.find((x) => x.messageAt === messageAt)?.line ?? line,
            `말풍선 하나가 ${length}자예요. 중요한 정보가 묻히지 않도록 여러 말풍선으로 나눌 수 있어요.`);
        });
      }
      const opts = branchEntries(block);
      if (opts.length > MIN_DENSITY.choiceCount) note(line, `한 번에 ${opts.length}갈래가 보여요. 좁은 화면에서 비교하기 쉬운지 미리보기를 확인해 보세요.`);
      const long = opts.find((option) => measure(option.text) >= MIN_DENSITY.option);
      if (long) {
        const at = long.effects?.map((effect) => parsed.choices.find((pick) => effect.set === pick.flag)?.line).find(Boolean);
        note(at ?? line, '긴 선택지 문구가 있어요. 독자가 무엇을 고르는지 먼저 짧게 보여 줘 보세요.');
      }
    });
  }
  const ordered = (arr) => [...arr].sort((a, b) => (a.line ?? Infinity) - (b.line ?? Infinity));
  return {
    syntax: ordered([...parser, ...engine.filter((issue) => !BRANCH_KINDS.has(issue.kind))]),
    branching: ordered(engine.filter((issue) => BRANCH_KINDS.has(issue.kind))),
    density: ordered(density),
    blocking: engine.filter((issue) => issue.level === 'blocking').length,
    stats,
  };
}
