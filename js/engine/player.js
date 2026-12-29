/**
 * 진행 엔진 (화면과 분리된 '두뇌')
 *
 * 지금 어느 장면(sceneId)의 몇 번째 블록(index)까지 봤는지, 변수 값은 무엇인지를
 * "game" 객체 하나에 담아 관리합니다. 세이브 = 이 game 객체를 저장하는 것.
 *
 * game = {
 *   sceneId: 'intro',  // 지금 장면
 *   index: 3,          // 다음에 확인할 블록 번호 (0부터 셈)
 *   vars: {...},       // 변수 값
 *   trail: [{ index: 0 }, { index: 2, option: 1 }],  // 이 장면에서 이미 보여 준 블록 (불러오기 때 다시 그림)
 *   endingId: null,    // 엔딩에 도착하면 엔딩 id
 *   items: [{ kind: 'clue', name: '피 묻은 손수건' }],  // 모은 단서·아이템 (수첩에 보임)
 *   tries: { 'scene1:4': 2 },  // 잠금장치·추리에서 지금까지 틀린 횟수 (새로고침해도 이어짐. 풀면 지움)
 *   timers: { 'scene1:4': { at: 1700000000000 } | { used: 12000 } },  // 제한 시간: 실시간(at=시작 시각) / 보는 동안만(used=흐른 ms)
 *   calls: [{ from: 'c1', number, dir: 'in'|'out', result: 'answered'|'declined', scene }],  // 통화 기록 (휴대폰 통화 앱에 보임)
 *   journals: { '연습 노트': { date, text } }, // 다 쓴 일지의 마지막 장 (다음 일지에서 넘길 '어제 장')
 *   place: 'gym',      // 지금 장소 배경 (장면이 바뀌어도 남음. 없으면 기본 종이)
 * }
 */
import { evaluate } from './conditions.js';
import { applyEffects, createVars } from './state.js';
import { SPORT_BLOCKS, SPORT_OUTCOMES, outcomeKeys } from './sports.js?v=stg11';
import { readTapScore } from './tapscore.js';
import { applyMatchClock, linkMatchClock, readMatchClock } from './matchclock.js';
import { linkedPopupRoom } from './phone-arrivals.js?v=handoff1';
import { phoneAttemptLimit } from './phone-lock.js';
import { PLACE_MOODS } from './story.js?v=stg11';
import { rememberJournal } from './journal.js?v=album1';
import { installmentMode, orderedEpisodeIds } from './series.js';
import { nextStage } from './stage.js?v=7';
import { hasQuestButtons } from './quest-notice.js?v=da2';

export function newGame(story) {
  return { sceneId: story.start, index: 0, vars: createVars(story), trail: [], endingId: null, items: [] };
}

function enterScene(game, sceneId) {
  const { tapScore, ...prior } = game;
  return { ...prior, sceneId, index: 0, trail: [] };
}

function endEpisode(story, game, scene) {
  const ids = orderedEpisodeIds(story);
  const next = scene.next || ids[ids.indexOf(game.sceneId) + 1];
  if (next && (!Object.hasOwn(story.scenes, next) || next === game.sceneId)) {
    return { kind: 'error', message: '다음 화 연결을 확인해 주세요.', game };
  }
  return {
    kind: 'episodeEnd',
    game: { ...game, index: scene.blocks.length, endingId: null },
    // As when entering any scene, start a new trail but keep names' effects, variables and notes.
    nextGame: next ? enterScene({ ...game, endingId: null }, next) : null,
  };
}

/**
 * 다음에 보여 줄 것을 찾습니다. 조건(if)이 맞지 않는 블록은 건너뜁니다.
 * 돌려주는 값의 kind:
 *   'block'   → 블록 하나를 보여 주면 됨 (choice면 고를 때까지 멈춤)
 *   'scene'   → 다른 장면으로 넘어감: 장면 끝의 next, 또는 장면 이동(goto) 블록 (장면 제목을 그리면 됨)
 *   'episodeEnd' → 회차 끝. 다음 화는 독자가 단추로 넘겨요.
 *   'deadEnd' → 더 갈 곳이 없음 (작가 실수: 선택지·next·엔딩이 없음)
 *   'error'   → 장면을 찾을 수 없음
 */
export function step(story, game) {
  const scene = story.scenes[game.sceneId];
  if (!scene) return { kind: 'error', message: `장면 "${game.sceneId}"을(를) 찾을 수 없어요`, game };
  const serial = installmentMode(story) !== 'standalone';
  if (game.endingId) return serial ? endEpisode(story, game, scene) : { kind: 'deadEnd', game };

  for (let i = game.index; i < scene.blocks.length; i++) {
    const block = scene.blocks[i];
    if (!evaluate(block.if, game.vars)) continue;

    if (serial && block.type === 'ending') return endEpisode(story, game, scene);

    if (block.type === 'goto') {
      // 장면 이동 블록: "만약 ~이면 → 장면 3"
      if (!block.scene) continue; // 가는 곳을 안 정했으면 무시
      // The text editor adds an ordinary trailing goto between scenes.
      if (serial && i === scene.blocks.length - 1) {
        const ids = orderedEpisodeIds(story);
        if (block.scene === ids[ids.indexOf(game.sceneId) + 1]) return endEpisode(story, game, scene);
      }
      if (!story.scenes[block.scene]) return { kind: 'error', message: `장면 "${block.scene}"을(를) 찾을 수 없어요`, game };
      return { kind: 'scene', game: enterScene(game, block.scene) };
    }

    if (isPausing(block)) {
      // 선택지·전화는 고르기 전까지 index를 넘기지 않음 → 이 상태로 세이브해도 다시 나옴
      return { kind: 'block', block, index: i, game: { ...game, index: i } };
    }
    const next = { ...game, index: i + 1, trail: [...game.trail, { index: i }] };
    if (block.type === 'tapscore') {
      const cue = block.action === 'start' ? readTapScore(block) : null;
      if (cue) next.tapScore = cue; else delete next.tapScore;
    }
    if (block.type === 'matchclock') next.matchClock = applyMatchClock(readMatchClock(game.matchClock), block);
    if (block.type === 'ending') {
      next.endingId = block.endingId ?? null;
      if ('matchClock' in next) delete next.matchClock;
      delete next.tapScore;
    }
    if (block.type === 'mood' && (PLACE_MOODS.includes(block.mood) || block.mood === 'none')) {
      // 장소 배경은 세이브에 남겨서, 장면을 넘기거나 불러와도 그대로 깔려 있게
      if (block.mood === 'paper' || block.mood === 'none') delete next.place;
      else next.place = block.mood;
      // 한 화면 모드: [배경: 기본]은 바꿔 둔 사진도 걷고 작품 기본 배경으로
      if (next.stage && !next.place) {
        next.stage = nextStage(next.stage, { reset: true });
        if (!next.stage) delete next.stage;
      }
    }
    if (block.type === 'stage') {
      const stage = nextStage(game.stage, block);
      if (stage) next.stage = stage;
      else delete next.stage;
      if (block.image || block.place || block.reset) delete next.place;
    }
    if (block.type === 'memory') {
      // 기억: 화면에 아무것도 안 그리고 변수만 바꿈 ([기억: 해원을_믿음])
      const { vars, changes } = applyEffects(story, next.vars, block.effects);
      next.vars = vars;
      return { kind: 'block', block, index: i, game: next, changes };
    }
    if (block.type === 'item') {
      // 단서·아이템 획득: 수첩에 넣고, 붙여 둔 변수 바꾸기도 적용
      const name = String(block.name ?? '').trim();
      const items = Array.isArray(game.items) ? game.items : [];
      const fresh = name && !items.some((it) => it.name === name);
      if (fresh) next.items = [...items, { kind: block.kind ?? 'item', name }];
      // 증거는 처음 모을 때만 기억을 바꿈 (같은 장면을 다시 지나가도 증거수가 두 번 늘지 않게)
      if (block.kind === 'evidence' && !fresh) return { kind: 'block', block, index: i, game: next };
      const { vars, changes } = applyEffects(story, next.vars, block.effects);
      next.vars = vars;
      return { kind: 'block', block, index: i, game: next, changes };
    }
    return { kind: 'block', block, index: i, game: next };
  }

  if (serial) return endEpisode(story, game, scene);
  if (scene.next) {
    if (!story.scenes[scene.next]) return { kind: 'error', message: `장면 "${scene.next}"을(를) 찾을 수 없어요`, game };
    return { kind: 'scene', game: enterScene(game, scene.next) };
  }
  return { kind: 'deadEnd', game: { ...game, index: scene.blocks.length } };
}

/** 독자가 골라야 넘어가는 블록: 선택지, 전화(받기/거절), 정답 입력(맞음/틀림) */
export const PAUSING_BLOCKS = ['choice', 'call', 'discord_voice', 'story_vn', 'input', 'investigate', 'dice', 'qte', 'random', 'phone', 'desktop', 'note', 'crumple', 'ink', 'deduce', 'redact', 'tune', 'flashlight', 'jigsaw', 'breath', 'clock', 'compare', 'tactile', 'receiptWait', 'managerNote', 'scoreboard', 'courtTaping', 'vaultPuzzle', 'journal', 'teary', 'album', 'deposit', ...SPORT_BLOCKS];

/** 스토리: 투표가 있으면 투표(=선택지)를 고를 때까지 멈춤 */
const storyPoll = (block) => ((block?.type === 'story' || block?.type === 'live') && Array.isArray(block.poll?.options) && block.poll.options.length ? block.poll.options : null);

/** 멈추는 블록인지: 위 목록 + '화면 가운데 팝업' 시스템창 (버튼을 눌러야 넘어감) */
export function isPausing(block) {
  if (block?.type === 'call' && block.cont) return false; // 통화 이어지는 줄: 받기/거절 없이 바로 이어서
  return PAUSING_BLOCKS.includes(block?.type) || (block?.type === 'imageScene' && block.style !== 'plain') || (block?.type === 'system' && block.display === 'popup') || hasQuestButtons(block) || Boolean(storyPoll(block));
}

/** 가상 휴대폰에서 '기억'이 붙은 앱(열면 기억이 저장됨)의 번호 목록 */
/** 기억을 품는 칸: 휴대폰은 앱, 컴퓨터는 파일 */
export function memoryHolders(block) {
  const list = block?.type === 'desktop' ? block.files : block?.apps;
  return Array.isArray(list) ? list : [];
}

export function phoneMemoryApps(block) {
  return memoryHolders(block)
    .map((app, index) => ({ app, index }))
    .filter(({ app }) => (Array.isArray(app.effects) && app.effects.length) || String(app.memory ?? '').trim())
    .map(({ index }) => index);
}

/**
 * 블록의 선택지 목록
 *   choice → 작가가 쓴 선택지
 *   call   → [받기] 또는 [받기, 거절]. 거절에는 decline의 효과·이동이 붙음
 */
export function blockOptions(block) {
  const base = baseOptions(block);
  // 제한 시간 [타이머]: 맨 끝에 보이지 않는 '시간 초과' (시간이 다 되면 저절로 골라짐)
  if (block?.timer && (block.type === 'choice' || block.type === 'input')) {
    return [...base, { text: '(시간 초과)', timeout: true, effects: block.timer.effects, goto: block.timer.goto }];
  }
  return base;
}

function baseOptions(block) {
  if (block?.type === 'vaultPuzzle') return [{text:block.success?.text || '퍼즐 해결', effects:block.success?.effects, goto:block.success?.goto}];
  if (block?.type === 'mvpnote') return Array.isArray(block.options) ? block.options : [];
  if (block?.type === 'highfive') return [{ text: block.text || '하이파이브', effects: block.effects }];
  const outcomes = outcomeKeys(block?.type);
  if (outcomes.length) return outcomes.map((key) => ({
    text: block[key]?.text || SPORT_OUTCOMES[key],
    effects: block[key]?.effects,
    goto: block[key]?.goto,
    ...(['fail', 'miss'].includes(key) ? { wrong: true } : {}),
  }));
  if (block?.type === 'choice' && block.silence) {
    // 침묵: 맨 끝에 보이지 않는 선택지 하나 (시간이 다 되면 저절로 골라짐)
    const options = Array.isArray(block.options) ? block.options : [];
    return [...options, { text: '(침묵)', silent: true, effects: block.silence.effects, goto: block.silence.goto }];
  }
  if (block?.type === 'choice' || block?.type === 'random') return Array.isArray(block.options) ? block.options : [];
  if (block?.type === 'story' || block?.type === 'live') return storyPoll(block) ?? [];
  if (block?.type === 'story_vn') return [{ text: '본문 이어 읽기' }];
  if (block?.type === 'discord_voice') return [{ text: '통화 나가기' }];
  if (block?.type === 'call') {
    const options = [{ text: '받기', effects: block.accept?.effects }];
    if (block.decline) options.push({ text: '거절', effects: block.decline.effects, goto: block.decline.goto, declined: true });
    return options;
  }
  if (block?.type === 'input') {
    // 0번 = 맞힘, 1번 = 틀림 (wrong을 정했을 때만. 안 정하면 맞힐 때까지 다시 입력)
    const options = [{ text: '정답', effects: block.correct?.effects, goto: block.correct?.goto }];
    // 잠금장치: 최대 시도를 넘기면 '오답'으로 (wrong을 안 정했어도 그 자리에서 계속)
    if (block.wrong || block.maxTries) options.push({ text: '오답', effects: block.wrong?.effects, goto: block.wrong?.goto, wrong: true });
    return options;
  }
  if (block?.type === 'deduce') {
    // 0번 = 추리 성공, 1번 = 포기·기회를 다 씀 (막히지 않게 늘 있음)
    return [
      { text: '추리 성공', effects: block.correct?.effects, goto: block.correct?.goto },
      { text: '포기', effects: block.wrong?.effects, goto: block.wrong?.goto, wrong: true },
    ];
  }
  if (block?.type === 'investigate') {
    // 모든 곳을 조사해야 넘어감. 조사한 곳마다 붙인 변수 바꾸기는 이때 한꺼번에 적용
    const spots = Array.isArray(block.spots) ? block.spots : [];
    return [{ text: '조사 끝', effects: spots.flatMap((s) => (Array.isArray(s?.effects) ? s.effects : [])) }];
  }
  if (block?.type === 'system' && block.display === 'popup') {
    // 팝업 시스템창: 작가가 정한 버튼 (없으면 [확인] 하나)
    return Array.isArray(block.buttons) && block.buttons.length ? block.buttons : [{ text: '확인' }];
  }
  // 양식 퀘스트 알림: 창 안의 수락·거절 같은 버튼
  if (hasQuestButtons(block)) return block.buttons;
  if (block?.type === 'desktop') {
    // 가상 컴퓨터: [스토리로 돌아가기] 하나. 기억은 독자가 연 파일 것만 (choose의 opened)
    return [{ text: '스토리로 돌아가기', effects: memoryHolders(block).flatMap((f) => (Array.isArray(f.effects) ? f.effects : [])) }];
  }
  if (block?.type === 'phone') {
    // 가상 휴대폰: [스토리로 돌아가기] 하나. 기억은 독자가 연 앱 것만 적용 (choose의 opened)
    const apps = Array.isArray(block.apps) ? block.apps : [];
    const options = [{ text: '스토리로 돌아가기', effects: apps.flatMap((a) => (Array.isArray(a.effects) ? a.effects : [])) }];
    if (/\d/.test(String(block.lock?.code ?? '')) && phoneAttemptLimit(block.lock?.maxTries)) {
      options.push({ text: '(휴대폰 잠김)', phoneLimit: true, goto: block.lock.failGoto });
    }
    return options;
  }
  if (['tactile', 'receiptWait', 'imageScene', 'managerNote', 'scoreboard', 'courtTaping', 'journal', 'teary', 'album', 'deposit'].includes(block?.type) || block?.type === 'compare' || block?.type === 'clock' || block?.type === 'note' || block?.type === 'crumple') return [{ text: '계속' }];
  // 호러·방탈출 기믹: 0번 = 해냄(계속). 손전등 금기는 1번 (독자에게 단추로 보이지 않음)
  if (block?.type === 'redact') return [{ text: '계속', effects: Array.isArray(block.effects) ? block.effects : [] }];
  if (block?.type === 'tune' || block?.type === 'jigsaw') return [{ text: block.type === 'tune' ? '주파수 맞춤' : '퍼즐 완성', effects: block.correct?.effects ?? [], goto: block.correct?.goto }];
  if (block?.type === 'flashlight') {
    const found = { text: '계속', effects: block.correct?.effects ?? [], goto: block.correct?.goto };
    return block.taboo ? [found, { text: '(금기)', taboo: true, effects: block.tabooGo?.effects ?? [], goto: block.tabooGo?.goto }] : [found];
  }
  if (block?.type === 'breath') return [{ text: '숨 고르기' }];
  if (block?.type === 'ink') {
    // 비밀 잉크: [계속] 하나. 붙인 변수 바꾸기·기억의 조각은 비밀 글을 충분히 본 독자만 (choose의 revealed)
    return [{ text: '계속', effects: Array.isArray(block.effects) ? block.effects : [] }];
  }
  if (block?.type === 'dice' || block?.type === 'qte') {
    // 0번 = 성공, 1번 = 실패
    return [
      { text: '성공', effects: block.success?.effects, goto: block.success?.goto },
      { text: '실패', effects: block.fail?.effects, goto: block.fail?.goto, wrong: true },
    ];
  }
  return [];
}

/** 주사위: chance(%) 확률로 성공(0), 아니면 실패(1) */
export function rollDice(block, random = Math.random) {
  const chance = Number.isFinite(block?.chance) ? block.chance : 50;
  return random() * 100 < chance ? 0 : 1;
}

/**
 * 운명 뽑기: 보이는 선택지 중 무게(weight)에 비례해서 하나를 고름
 * @returns {number|null} 원래 선택지 번호
 */
export function drawRandom(block, vars, random = Math.random) {
  const visible = visibleOptions(block, vars);
  if (!visible.length) return null;
  const weights = visible.map(({ option }) => Math.max(1, Number(option.weight) || 1));
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < visible.length; i++) {
    r -= weights[i];
    if (r < 0) return visible[i].index;
  }
  return visible[visible.length - 1].index;
}

/** 정답 비교: 띄어쓰기·대소문자·앞뒤 공백 무시 */
export function normalizeAnswer(text) {
  return String(text ?? '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
}

/**
 * 잠금장치 정답 가리기: 작품 데이터에 정답 글자 대신 이 값만 넣어요 (cyrb53, 되돌리기 어려운 숫자).
 * 화면·작품 파일에서 정답이 바로 보이지 않게 하는 용도이고, 완벽한 보안은 아니에요
 * (4자리 숫자처럼 경우의 수가 적으면 하나씩 넣어 볼 수 있어요).
 */
export function hashAnswer(text) {
  const str = `inovel-lock:${normalizeAnswer(text)}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * 추리 조합 판정: 고른 증거가 필요한 증거와 똑같은 묶음인지 (순서는 상관없음)
 * @returns {'correct' | 'partial' | 'wrong'}  partial = 고른 건 다 맞는데 아직 모자람
 */
export function judgeDeduction(block, picked) {
  const need = new Set(Array.isArray(block?.need) ? block.need : []);
  const got = new Set((Array.isArray(picked) ? picked : []).map((n) => String(n).trim()));
  if (!need.size) return 'wrong';
  const allIn = [...got].every((n) => need.has(n));
  if (allIn && got.size === need.size) return 'correct';
  return allIn && got.size > 0 ? 'partial' : 'wrong';
}

export function isCorrectAnswer(block, text) {
  const given = normalizeAnswer(text);
  if (!given) return false;
  if (Array.isArray(block?.answerHashes) && block.answerHashes.length) return block.answerHashes.includes(hashAnswer(given));
  const answers = Array.isArray(block?.answers) ? block.answers : [block?.answer];
  return answers.some((a) => normalizeAnswer(a) === given && normalizeAnswer(a) !== '');
}

/** 시간 제한 선택지에서 시간이 다 되면 고를 선택지 (작가가 정한 번호, 안 정하면 보이는 것 중 마지막) */
export function timeoutOption(block, vars) {
  if (block?.timer) return timerIndex(block); // 제한 시간 초과
  if (block?.type === 'choice' && block.silence) return blockOptions(block).length - 1; // 침묵
  const visible = visibleOptions(block, vars);
  if (!visible.length) return null;
  const wanted = Number.isInteger(block.timeoutOption) ? visible.find((o) => o.index === block.timeoutOption) : null;
  return (wanted ?? visible[visible.length - 1]).index;
}

/** 지금 변수 상태에서 보이는 선택지만 (원래 번호와 함께) */
export function visibleOptions(block, vars) {
  return blockOptions(block)
    .map((option, index) => ({ option, index }))
    .filter(({ option }) => !option.silent && !option.timeout && !option.taboo && !option.phoneLimit && evaluate(option.if, vars));
}

/** '시간 초과' 선택지 번호 (타이머가 없으면 -1) */
export function timerIndex(block) {
  return block?.timer && (block.type === 'choice' || block.type === 'input') ? blockOptions(block).length - 1 : -1;
}

/** 제한 시간 기록: 장면·블록마다 따로 (새로고침해도 이어짐) */
export function timerOf(game, blockIndex) {
  const t = game?.timers?.[tryKey(game, blockIndex)];
  return t && typeof t === 'object' ? t : null;
}
export function setTimer(game, blockIndex, t) {
  return { ...game, timers: { ...(game.timers ?? {}), [tryKey(game, blockIndex)]: t } };
}
/**
 * 남은 시간(ms). 아직 시작 안 했으면 전체 시간
 * - 실시간(real): 시작 시각부터 실제로 흐른 시간 (창을 닫아도 흐름)
 * - 보는 동안만(pause): 화면을 보고 있던 시간만 (used)
 */
export function timerLeft(block, t, now = Date.now()) {
  const ms = Number(block?.timer?.ms) || 0;
  if (!t) return ms;
  const used = block.timer.mode === 'pause' ? Number(t.used) || 0 : now - (Number(t.at) || now);
  return Math.max(0, ms - Math.max(0, used));
}

/** 침묵 선택지 번호 (침묵이 없으면 -1) */
export function silenceIndex(block) {
  return block?.type === 'choice' && block.silence ? blockOptions(block).length - 1 : -1;
}

/** 잠금장치 틀린 횟수: 장면·블록마다 따로 */
const tryKey = (game, blockIndex) => `${game.sceneId}:${blockIndex}`;
export function triesOf(game, blockIndex) {
  return Number(game?.tries?.[tryKey(game, blockIndex)] ?? 0) || 0;
}
/** 한 번 틀림 → 새 game (저장하면 새로고침해도 횟수가 이어짐) */
export function recordTry(game, blockIndex) {
  return { ...game, tries: { ...(game.tries ?? {}), [tryKey(game, blockIndex)]: triesOf(game, blockIndex) + 1 } };
}

/**
 * 선택지를 고릅니다.
 * extra.opened: 가상 휴대폰에서 독자가 연 앱 번호들 (그 앱들의 기억만 저장). 없으면 모든 앱을 연 것으로 봄 (검사기용)
 * @returns {{ game, changes, moved }}  moved: 다른 장면으로 이동했으면 true
 */
export function choose(story, game, blockIndex, optionIndex, extra = {}) {
  const block = story.scenes[game.sceneId]?.blocks[blockIndex];
  let option = blockOptions(block)[optionIndex];
  if (!option) throw new Error('없는 선택지예요');
  if (!evaluate(option.if, game.vars)) throw new Error('지금은 고를 수 없는 선택지예요');

  let items = game.items;
  const entry = { index: blockIndex, option: optionIndex };
  if (block.type === 'story_vn' && Number.isInteger(extra.storyVnScene) && block.scenes?.[extra.storyVnScene]) entry.storyVnScene = extra.storyVnScene;
  if ((block.type === 'phone' && !option.phoneLimit) || block.type === 'desktop') {
    const apps = memoryHolders(block);
    const opened = Array.isArray(extra.opened) ? extra.opened.filter((i) => Number.isInteger(i) && apps[i]) : apps.map((_, i) => i);
    const memoryApps = phoneMemoryApps(block).filter((i) => opened.includes(i));
    option = { ...option, effects: memoryApps.flatMap((i) => (Array.isArray(apps[i].effects) ? apps[i].effects : [])) };
    // 기억 문구가 있으면 수첩에 '기억'으로 넣음
    items = Array.isArray(items) ? [...items] : [];
    for (const i of memoryApps) {
      const name = String(apps[i].memory ?? '').trim();
      if (name && !items.some((it) => it.name === name)) items.push({ kind: 'memory', name });
    }
    entry.opened = memoryApps;
    const next = story.scenes[game.sceneId]?.blocks[blockIndex + 1];
    if (block.type === 'phone' && linkedPopupRoom(block, next) && evaluate(next.if, game.vars)
        && Number.isSafeInteger(extra.phoneArrived) && extra.phoneArrived >= 1 && extra.phoneArrived <= block.arrivals.length) {
      entry.phoneArrived = extra.phoneArrived;
    }
  }
  if (option.goto && SPORT_BLOCKS.includes(block.type) && !Object.hasOwn(story.scenes, option.goto)) {
    // The checker calls out broken author links; an incomplete preview still reads on.
    option = { ...option, goto: undefined };
  }
  if (block.type === 'phone' && option.phoneLimit && !Object.hasOwn(story.scenes, option.goto ?? '')) {
    // Incomplete drafts stay playable instead of getting stuck on an invalid scene.
    option = { ...option, goto: undefined };
  }
  if (block.type === 'ink') {
    const revealed = extra.revealed === true;
    if (!revealed) option = { ...option, effects: [] };
    const name = String(block.memory ?? '').trim();
    if (revealed && name && !(items ?? []).some((it) => it.name === name)) items = [...(Array.isArray(items) ? items : []), { kind: 'memory', name }];
    if (revealed) entry.revealed = true;
  }
  if (block.type === 'note' || block.type === 'crumple') entry.opened = extra.opened === true;
  if (block.type === 'redact') {
    // 검열선: 충분히 긁어서 비밀 글을 본 독자만 기억이 저장돼요
    if (extra.revealed === true) entry.revealed = true;
    else option = { ...option, effects: [] };
  }

  let effects = Array.isArray(option.effects) ? option.effects : [];
  if (block.type === 'bench' && optionIndex === 1) {
    // A lapse on the bench is a story beat, not a numeric penalty. Flags and non-decreasing changes are okay.
    effects = effects.filter((eff) => {
      const name = eff?.add ?? eff?.set;
      const def = story.variables[name];
      if (def?.type !== 'number') return true;
      if (eff.add !== undefined) return Number(eff.value) >= 0;
      return Number(eff.value) >= Number(game.vars[name] ?? def.initial ?? 0);
    });
  }
  let tries = game.tries;
  let timers = game.timers;
  if (block.timer || (block.type === 'qte' && linkMatchClock(block))) {
    if (timers && tryKey(game, blockIndex) in timers) {
      timers = { ...timers };
      delete timers[tryKey(game, blockIndex)];
    }
  }
  if (block.timer) {
    // 시간 안에 해냄: 완료 기억 + (선택지에 갈 곳이 없으면) 완료 장면으로
    const inTime = !option.timeout && (block.type === 'choice' || optionIndex === 0);
    if (inTime) {
      effects = [...effects, ...(Array.isArray(block.timer.doneEffects) ? block.timer.doneEffects : [])];
      if (!option.goto && block.timer.done) option = { ...option, goto: block.timer.done };
    }
  }
  let calls = game.calls;
  if (block.type === 'call') {
    // 통화 기록: 휴대폰 통화 앱에 보임 (최근 50개)
    const entry = { from: block.from, dir: block.outgoing ? 'out' : 'in', result: option.declined ? 'declined' : 'answered', scene: game.sceneId };
    if (block.number) entry.number = block.number;
    calls = [...(Array.isArray(calls) ? calls : []), entry].slice(-50);
  }
  if (block.type === 'deduce') {
    if (tries && tryKey(game, blockIndex) in tries) {
      tries = { ...tries };
      delete tries[tryKey(game, blockIndex)];
    }
    // 추리 성공: 결론을 수첩·추리 보드에 (어떤 증거를 이었는지도)
    const name = String(block.conclusion || block.name || '').trim();
    if (optionIndex === 0 && name && !(items ?? []).some((it) => it.name === name)) {
      items = [...(Array.isArray(items) ? items : []), { kind: 'deduction', name, from: [...(block.need ?? [])] }];
    }
  }
  if (['phone', 'scoreboard'].includes(block.type) && tries && tryKey(game, blockIndex) in tries) {
    tries = { ...tries };
    delete tries[tryKey(game, blockIndex)];
  }
  if (block.type === 'input') {
    // 잠금장치: 틀린 횟수를 변수에 적고, 풀었으면 얻는 물건을 수첩에
    const wrongCount = triesOf(game, blockIndex);
    if (block.triesVar) effects = [...effects, { set: block.triesVar, value: wrongCount }];
    if (tries && tryKey(game, blockIndex) in tries) {
      tries = { ...tries };
      delete tries[tryKey(game, blockIndex)];
    }
    const item = String(option.item ?? (optionIndex === 0 ? block.correct?.item ?? '' : '')).trim();
    if (item && !(items ?? []).some((it) => it.name === item)) items = [...(Array.isArray(items) ? items : []), { kind: 'item', name: item }];
  }

  const { vars, changes } = applyEffects(story, game.vars, effects);
  let next = {
    ...game,
    ...(block.type === 'journal' ? { journals: rememberJournal(game.journals, block) } : {}),
    vars,
    items,
    tries,
    timers,
    ...(game.matchClock && linkMatchClock(block) && Number.isFinite(extra.matchClockMs)
      ? { matchClock: readMatchClock({ ...game.matchClock, ms: extra.matchClockMs }) } : {}),
    calls,
    index: blockIndex + 1,
    trail: [...game.trail, entry],
  };
  const moved = Boolean(option.goto);
  if (moved) next = enterScene(next, option.goto);
  return { game: next, changes, moved };
}
