/**
 * 발행 전 검사
 *
 * 작품을 실제로 "모든 선택지를 다 골라 보며" 끝까지 따라가 봅니다. (엔진 그대로 사용)
 * 그래서 조건·변수 때문에 못 가는 곳까지 찾아낼 수 있어요.
 *
 * 찾아내는 것:
 *  - deadEnd          막다른 길: 엔딩 없이 이야기가 끝나 버림
 *  - noChoice         선택지가 나왔는데 조건 때문에 고를 게 하나도 없음
 *  - unlinkedScene    어디에서도 연결되지 않은 장면
 *  - unreachableScene 연결은 됐지만 조건 때문에 절대 못 가는 장면
 *  - unreachableEnding 도달할 수 없는 엔딩
 *  - unusedEnding     어느 엔딩 블록에서도 쓰지 않는 엔딩
 *  - noSpeaker / emptyText / emptyChoice  빈칸
 *  (전화 블록의 '거절'도 선택지처럼 따라가 봐요)
 *  - 그 밖에 prepareStory가 찾은 경고(없는 변수·장면 등)
 */
import { CLOCK_TIME, prepareStory } from './story.js?v=stg20';
import { soundOnlyNarration } from './reading-beat.js?v=stg20';
import { newGame, step, choose, visibleOptions, isPausing, blockOptions } from './player.js?v=stg20';

import { plainEpisodes } from './plain-prose.js?v=proseserial1';
import { installmentMode, orderedEpisodeIds } from './series.js?v=proseserial1';
import { hasQuestButtons } from './quest-notice.js?v=da2';

export function checkStory(raw, { maxStates = 20000 } = {}) {
  const issues = [];
  const add = (level, kind, message, sceneId = null) => issues.push({ level, kind, message, sceneId });

  const prepared = prepareStory(raw);
  for (const e of prepared.errors) add('error', 'fatal', e);
  if (!prepared.story) return { issues, stats: null };
  const story = prepared.story;
  for (const w of prepared.warnings) add('warn', 'schema', w);

  const prose = plainEpisodes(story);
  if (prose !== null) {
    for (const ep of prose) if (!ep.text.trim()) add('error', 'emptyText', prose.length === 1 ? '먼저 본문을 써 주세요.' : `${ep.no}화의 본문을 써 주세요.`, ep.id);
    return { issues, stats: { reachedEndings: [], totalEndings: 0, statesExplored: 1, truncated: false } };
  }

  const sceneName = (id) => story.scenes[id]?.title || id;

  // ── 1. 빈칸 검사 ──
  for (const [id, scene] of Object.entries(story.scenes)) {
    scene.blocks.forEach((b, i) => {
      const where = `「${sceneName(id)}」 ${i + 1}번째 블록`;
      if ((b.type === 'narration' || b.type === 'dialogue' || b.type === 'system') && !String(b.text ?? '').trim() && !soundOnlyNarration(b)) {
        add('warn', 'emptyText', `${where}: 내용이 비어 있어요.`, id);
      }
      if (b.type === 'dialogue' && !b.character) add('warn', 'noSpeaker', `${where}: 말하는 사람을 정하지 않았어요.`, id);
      if (b.type === 'random' && !(b.options ?? []).length) add('error', 'emptyChoice', `${where}: 운명 뽑기에 결과가 하나도 없어요.`, id);
      if ((b.type === 'email' || b.type === 'quote') && !String(b.text ?? '').trim()) add('warn', 'emptyText', `${where}: 내용이 비어 있어요.`, id);
      if (b.type === 'choice' || b.type === 'mvpnote') {
        const opts = Array.isArray(b.options) ? b.options : [];
        if (opts.length === 0) add('error', 'emptyChoice', `${where}: 선택지가 하나도 없어요.`, id);
        opts.forEach((o, j) => {
          if (!String(o.text ?? '').trim()) add('warn', 'emptyText', `${where}: ${j + 1}번 선택지 글이 비어 있어요.`, id);
        });
      }
      if (b.type === 'messenger' && !(b.messages ?? []).length) add('warn', 'emptyText', `${where}: 메신저에 메시지가 없어요.`, id);
      if ((b.type === 'sns' || b.type === 'letter') && !String(b.text ?? '').trim()) add('warn', 'emptyText', `${where}: 내용이 비어 있어요.`, id);
      if (b.type === 'call' && !b.from) add('warn', 'noSpeaker', `${where}: 전화 건 사람을 정하지 않았어요.`, id);
      if (b.type === 'input') {
        // 잠금장치 정답은 글자 대신 해시(answerHashes)로 저장돼요
        const answers = [...(Array.isArray(b.answers) ? b.answers : []), b.answer, ...(Array.isArray(b.answerHashes) ? b.answerHashes : [])].filter((a) => String(a ?? '').trim());
        if (!answers.length) add('error', 'noAnswer', `${where}: 정답 입력 블록에 정답이 없어요. (독자가 영원히 못 넘어가요)`, id);
      }
      if (b.type === 'item' && !String(b.name ?? '').trim()) add('warn', 'emptyText', `${where}: 단서·아이템 이름이 비어 있어요.`, id);
      if (b.type === 'investigate' && !(b.spots ?? []).some((s) => String(s?.name ?? '').trim())) add('error', 'emptyChoice', `${where}: 조사할 곳이 하나도 없어요.`, id);
      if (b.type === 'phone' && !(b.apps ?? []).length) add('warn', 'emptyText', `${where}: 휴대폰에 앱이 하나도 없어요.`, id);
      if (b.type === 'phone' && b.lock && !String(b.lock.code ?? '').trim()) add('warn', 'emptyText', `${where}: 휴대폰 잠금 비밀번호가 비어 있어요. (잠금 없이 열려요)`, id);
      if (b.type === 'gauge' && !b.var) add('warn', 'emptyText', `${where}: 게이지로 보여 줄 변수를 정하지 않았어요.`, id);
      if ((b.type === 'document' || b.type === 'cctv') && !String(b.text ?? '').trim()) add('warn', 'emptyText', `${where}: 내용이 비어 있어요.`, id);
      if (b.type === 'imageScene' && (!b.asset || !story.assets?.[b.asset])) {
        add('error', 'missingImage', `${where}: 원고에 연결한 사진을 다시 넣어 주세요.`, id);
      }
      if (b.type === 'album') {
        if (!b.photos?.length) add('warn', 'emptyText', `${where}: 사진첩에 사진이 한 장도 없어요.`, id);
        if (b.photos?.some((photo) => photo.asset && !story.assets?.[photo.asset])) {
          add('error', 'missingImage', `${where}: 사진첩에 연결한 사진을 다시 넣어 주세요.`, id);
        }
      }
      if (b.type === 'compare') for (const asset of [b.beforeImage,b.afterImage]) if (asset?.startsWith('img-') && !story.assets?.[asset]) {
        add('error', 'missingImage', `${where}: 기록 비교에 연결한 사진을 다시 넣어 주세요.`, id);
      }
      if ((b.type === 'tactile' && !b.back) || (b.type === 'receiptWait' && !b.text) || (b.type === 'cut' && b.style === 'date' && !b.text)) {
        add('warn', 'emptyText', `${where}: 독자에게 드러날 내용을 넣어 주세요.`, id);
      }
      if ((b.type === 'managerNote' && !b.pages?.length) || (b.type === 'scoreboard' && b.targetHome === undefined && !b.scores?.length)) {
        add('warn', 'emptyText', `${where}: 노트에 적을 내용이나 점수판에 표시할 점수를 넣어 주세요.`, id);
      }
      if (b.type === 'compare' && [b.before, b.after, b.clue].some((v) => !String(v ?? '').trim())) {
        add('warn', 'emptyText', `${where}: 이전 기록, 이후 기록, 차이를 모두 적어 주세요.`, id);
      }
      if (b.type === 'echo' && !String(b.text ?? '').trim()) add('warn', 'emptyText', `${where}: 남길 한 문장이 비어 있어요.`, id);
      if (b.type === 'notice' && (!String(b.text ?? '').trim() || (b.style !== 'toast' && !String(b.label ?? '').trim()))) {
        add('warn', 'emptyText', `${where}: 공지의 내용 또는 라벨이 비어 있어요.`, id);
      }
      if ((b.type === 'notice' && b.style === 'widget' && !CLOCK_TIME.test(b.label ?? '')) || (b.type === 'clock' && !CLOCK_TIME.test(b.time))) {
        add('warn', 'clockFormat', `${where}: 시간을 HH:MM으로 적어 주세요.`, id);
      }
      if (b.type === 'notify' && !String(b.text ?? '').trim()) add('warn', 'emptyText', `${where}: 알림 내용이 비어 있어요.`, id);
      if (b.type === 'effect' && ['bigtext', 'sfxword'].includes(b.effect) && !String(b.text ?? '').trim()) add('warn', 'emptyText', `${where}: 큰 글씨 연출에 글이 비어 있어요.`, id);
    });
  }

  // ── 2. 연결 안 된 장면 (어디서도 가리키지 않음) ──
  const serial = installmentMode(story) !== 'standalone';
  const linked = new Set(serial ? orderedEpisodeIds(story) : [story.start]);
  const usedEndings = new Set();
  for (const scene of Object.values(story.scenes)) {
    if (scene.next) linked.add(scene.next);
    for (const b of scene.blocks) {
      if (b.type === 'goto' && b.scene) linked.add(b.scene);
      if (b.type === 'choice' || b.type === 'random') for (const o of b.options ?? []) if (o.goto) linked.add(o.goto);
      if ((b.type === 'system' && b.display === 'popup') || hasQuestButtons(b)) for (const o of b.buttons ?? []) if (o.goto) linked.add(o.goto);
      if (b.type === 'call' && b.decline?.goto) linked.add(b.decline.goto);
      if (b.type === 'input') for (const k of ['correct', 'wrong']) if (b[k]?.goto) linked.add(b[k].goto);
      if (b.type === 'dice' || b.type === 'qte') for (const k of ['success', 'fail']) if (b[k]?.goto) linked.add(b[k].goto);
      // 공통 선택지 계약: 눈맞춤·창문·작전 타임·공 잡기·리시브·응원 결과와 MVP 후보도 여기서 연결돼요.
      for (const o of blockOptions(b)) if (o?.goto) linked.add(o.goto);
      if (b.timer?.done) linked.add(b.timer.done);
      if (b.type === 'ending' && b.endingId) usedEndings.add(b.endingId);
    }
  }
  for (const id of Object.keys(story.scenes)) {
    if (!linked.has(id)) add('warn', 'unlinkedScene', `「${sceneName(id)}」 장면은 어디에서도 연결되지 않았어요.`, id);
  }
  for (const id of Object.keys(story.endings)) {
    if (!serial && !usedEndings.has(id)) add('warn', 'unusedEnding', `엔딩 「${story.endings[id].title ?? id}」을(를) 쓰는 엔딩 블록이 없어요.`);
  }

  // ── 3. 실제로 따라가 보기 ──
  const visited = new Set();
  const entered = new Set();
  const reachedEndings = new Set();
  const deadEndScenes = new Set();
  const noChoiceScenes = new Set();
  const stack = [newGame(story)];
  let truncated = false;

  while (stack.length) {
    const game = stack.pop();
    const key = `${game.sceneId}|${game.index}|${game.endingId}|${JSON.stringify(game.vars)}`;
    if (visited.has(key)) continue;
    if (visited.size >= maxStates) {
      truncated = true;
      break;
    }
    visited.add(key);
    entered.add(game.sceneId);

    const r = step(story, game);
    if (r.kind === 'error') {
      add('error', 'broken', `「${sceneName(game.sceneId)}」: ${r.message}`, game.sceneId);
    } else if (r.kind === 'deadEnd') {
      if (!game.endingId && !deadEndScenes.has(game.sceneId)) {
        deadEndScenes.add(game.sceneId);
        add('error', 'deadEnd', `「${sceneName(game.sceneId)}」에서 이야기가 끊겨요. 선택지, 다음 장면, 엔딩 중 하나가 필요해요.`, game.sceneId);
      }
    } else if (r.kind === 'episodeEnd') {
      if (r.nextGame) stack.push(r.nextGame);
    } else if (r.kind === 'scene') {
      stack.push(r.game);
    } else if (isPausing(r.block)) {
      const opts = visibleOptions(r.block, r.game.vars);
      if (opts.length === 0 && !noChoiceScenes.has(game.sceneId)) {
        noChoiceScenes.add(game.sceneId);
        add('error', 'noChoice', `「${sceneName(game.sceneId)}」: 조건 때문에 고를 수 있는 선택지가 하나도 없는 경우가 있어요.`, game.sceneId);
      }
      for (const { index } of opts) stack.push(choose(story, r.game, r.index, index).game);
      // 보이지 않는 선택지(침묵·시간 초과·손전등 금기)도 일어날 수 있는 길
      blockOptions(r.block).forEach((o, index) => { if (o?.silent || o?.timeout || o?.taboo || o?.phoneLimit) stack.push(choose(story, r.game, r.index, index).game); });
    } else if (r.block.type === 'ending') {
      if (r.block.endingId) reachedEndings.add(r.block.endingId);
    } else {
      stack.push(r.game);
    }
  }

  if (!truncated) {
    for (const id of Object.keys(story.scenes)) {
      if (linked.has(id) && !entered.has(id)) {
        add('warn', 'unreachableScene', `「${sceneName(id)}」 장면은 연결은 됐지만, 조건 때문에 갈 수 있는 방법이 없어요.`, id);
      }
    }
    for (const id of Object.keys(story.endings)) {
      if (!serial && usedEndings.has(id) && !reachedEndings.has(id)) {
        add('warn', 'unreachableEnding', `엔딩 「${story.endings[id].title ?? id}」에 도달하는 방법이 없어요.`);
      }
    }
  }

  return {
    issues,
    stats: {
      reachedEndings: [...reachedEndings],
      totalEndings: serial ? 0 : Object.keys(story.endings).length,
      statesExplored: visited.size,
      truncated,
    },
  };
}
