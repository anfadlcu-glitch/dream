import { linkedPopupRoom } from './phone-arrivals.js?v=handoff1';
/**
 * 끝난 이야기를 마지막 의미 있는 갈림길 직전으로 되감기 위한 작은 저장점.
 * 세이브에 들어가지만 엔딩 도감이나 다른 저장점, 사진 데이터는 복제하지 않습니다.
 */
import { evaluate, variablesInCondition } from './conditions.js';
import { blockOptions, isPausing, visibleOptions } from './player.js?v=stg17';
import { readTapScore } from './tapscore.js';
import { linkMatchClock, readMatchClock } from './matchclock.js';
import { applyEffects } from './state.js';
import { hasQuestButtons } from './quest-notice.js?v=da2';

const FORMAT = 1;
const MAX_CHECKPOINT_SIZE = 96_000;
const storyCache = new WeakMap();
const isRecord = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const safeKey = (x) => typeof x === 'string' && x.length <= 240 && !['__proto__', 'prototype', 'constructor'].includes(x);
const safeText = (x, max) => typeof x === 'string' && x.length <= max;

function storyIdentity(story) {
  if (!storyCache.has(story)) {
    const refs = new Set();
    // 동일 내용은 속성 순서가 달라져도 같은 지문이 되도록 두 32비트 해시를 사용.
    // 런타임에서 발행한 작품 데이터는 장면이 바뀌어도 불변이므로 최초 한 번만 계산.
    let a = 0x811c9dc5, b = 0x165667b1;
    const add = (value) => {
      for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i);
        a = Math.imul(a ^ code, 0x01000193);
        b = Math.imul(b ^ code, 0x85ebca6b);
      }
    };
    function walk(value) {
      if (Array.isArray(value)) {
        add('[');
        for (const item of value) {
          walk(item);
          add(',');
        }
        add(']');
      } else if (isRecord(value)) {
        add('{');
        for (const key of Object.keys(value).sort()) {
          const item = value[key];
          if (item === undefined) continue;
          // 자동 선택 기록 c1 등의 효과는 이후 조건/화면이 실제 사용했을 때만 의미 있어요.
          if (key === 'if') for (const used of variablesInCondition(item)) refs.add(used);
          if (key === 'var' && typeof item === 'string') refs.add(item);
          add(JSON.stringify(key));
          add(':');
          walk(item);
          add(',');
        }
        add('}');
      } else {
        if (typeof value === 'string' && value.includes('{$')) {
          for (const match of value.matchAll(/\{\$([^{}:\s]+)/g)) refs.add(match[1]);
        }
        add(JSON.stringify(value ?? null));
      }
    }
    // 독자 위치와 결과에 영향을 주는 내용만: 이미지 자산·서버 집계 등 큰 부가 데이터 제외.
    walk([story.schemaVersion, story.start, story.variables, story.scenes, story.endings]);
    storyCache.set(story, { refs, signature: `${a >>> 0}:${b >>> 0}` });
  }
  return storyCache.get(story);
}

function meaningfulChoice(story, game, index) {
  const block = Object.hasOwn(story.scenes ?? {}, game.sceneId) ? story.scenes[game.sceneId]?.blocks[index] : null;
  if (!block || !(block.type === 'choice' || (block.type === 'system' && block.display === 'popup') || hasQuestButtons(block)) || !evaluate(block.if, game.vars)) return false;
  const choices = visibleOptions(block, game.vars);
  if (choices.length < 2) return false;
  const { refs } = storyIdentity(story);
  const effectsKey = (effects) => {
    const { vars } = applyEffects(story, game.vars, effects);
    return Object.entries(vars)
      .filter(([key, value]) => value !== game.vars[key] && (!/^c\d+$/.test(key) || refs.has(key)))
      .sort(([left], [right]) => left.localeCompare(right));
  };
  const results = new Set();
  for (const { option } of choices) {
    const goto = option.goto || (block.type === 'choice' ? block.timer?.done : null);
    if (goto && !Object.hasOwn(story.scenes, goto)) continue;
    const effects = [
      ...(Array.isArray(option.effects) ? option.effects : []),
      ...(block.type === 'choice' && Array.isArray(block.timer?.doneEffects) ? block.timer.doneEffects : []),
    ];
    results.add(JSON.stringify([goto || '', effectsKey(effects)]));
    if (results.size >= 2) return true;
  }
  return false;
}

function findBlock(story, key) {
  if (!safeKey(key)) return null;
  const split = key.lastIndexOf(':');
  if (split < 1 || !/^\d+$/.test(key.slice(split + 1))) return null;
  const sceneId = key.slice(0, split);
  return Object.hasOwn(story.scenes ?? {}, sceneId) ? story.scenes[sceneId]?.blocks[Number(key.slice(split + 1))] : null;
}

function cleanGame(story, original, index) {
  if (!isRecord(original) || !safeKey(original.sceneId) || !Number.isSafeInteger(index) || index < 0 || original.endingId) return null;
  if (!Object.hasOwn(story.scenes ?? {}, original.sceneId)) return null;
  const blocks = story.scenes[original.sceneId]?.blocks;
  if (!Array.isArray(blocks) || index >= blocks.length || !isRecord(original.vars)) return null;

  const vars = {};
  for (const [key, definition] of Object.entries(story.variables ?? {})) {
    if (!safeKey(key) || !Object.hasOwn(original.vars, key)) return null;
    const value = original.vars[key];
    if (definition.type === 'flag' ? typeof value !== 'boolean' : !Number.isFinite(value)) return null;
    vars[key] = value;
  }
  const trail = [];
  if (!Array.isArray(original.trail) || original.trail.length > Math.min(index, 4096)) return null;
  for (const entry of original.trail) {
    if (!isRecord(entry) || !Number.isSafeInteger(entry.index) || entry.index < 0 || entry.index >= index || (trail.length && entry.index <= trail.at(-1).index)) return null;
    const previous = blocks[entry.index];
    if (!previous || previous.type === 'ending') return null;
    const clean = { index: entry.index };
    if (entry.option !== undefined) {
      if (!isPausing(previous) || !Number.isSafeInteger(entry.option) || !blockOptions(previous)[entry.option]) return null;
      clean.option = entry.option;
    } else if (isPausing(previous)) return null;
    if (typeof entry.opened === 'boolean') clean.opened = entry.opened;
    else if (Array.isArray(entry.opened) && entry.opened.length <= 64 && entry.opened.every((i) => Number.isSafeInteger(i) && i >= 0 && i < (previous.apps?.length ?? 0))) clean.opened = [...entry.opened];
    if (typeof entry.revealed === 'boolean') clean.revealed = entry.revealed;
    if (entry.option === 0 && linkedPopupRoom(previous, blocks[entry.index + 1]) &&
      Number.isSafeInteger(entry.phoneArrived) && entry.phoneArrived >= 1 && entry.phoneArrived <= previous.arrivals.length) {
      clean.phoneArrived = entry.phoneArrived;
    }
    trail.push(clean);
  }

  const items = [];
  if (!Array.isArray(original.items) || original.items.length > 1024) return null;
  for (const item of original.items) {
    if (!isRecord(item) || !safeText(item.kind, 40) || !safeText(item.name, 1000)) return null;
    const clean = { kind: item.kind, name: item.name };
    if (Array.isArray(item.from) && item.from.length <= 30 && item.from.every((value) => safeText(value, 1000))) clean.from = [...item.from];
    items.push(clean);
  }

  const tries = {};
  if (original.tries !== undefined && !isRecord(original.tries)) return null;
  const tryPairs = Object.entries(original.tries ?? {});
  if (tryPairs.length > 1024) return null;
  for (const [key, count] of tryPairs) {
    const block = findBlock(story, key);
    if (!['input', 'deduce'].includes(block?.type) || !Number.isSafeInteger(count) || count < 0) return null;
    tries[key] = count;
  }

  const timers = {};
  if (original.timers !== undefined && !isRecord(original.timers)) return null;
  const timerPairs = Object.entries(original.timers ?? {});
  if (timerPairs.length > 1024) return null;
  for (const [key, time] of timerPairs) {
    const challenge = findBlock(story, key);
    if (challenge?.type === 'qte' && linkMatchClock(challenge)) {
      if (!isRecord(time) || !Number.isFinite(time.at) || time.at < 0 || !Number.isSafeInteger(time.taps) || time.taps < 0 || time.taps > challenge.taps) return null;
      timers[key] = { at: time.at, taps: time.taps };
      continue;
    }
    const timer = challenge?.timer;
    if (!timer || !isRecord(time)) return null;
    const property = timer.mode === 'pause' ? 'used' : 'at';
    if (!Number.isFinite(time[property]) || time[property] < 0) return null;
    timers[key] = { [property]: time[property] };
  }

  const calls = [];
  if (original.calls !== undefined && !Array.isArray(original.calls)) return null;
  const list = original.calls ?? [];
  if (list.length > 50) return null;
  for (const call of list) {
    if (!isRecord(call) || !safeText(call.from, 240) || !safeKey(call.scene) || !Object.hasOwn(story.scenes, call.scene)
      || !['in', 'out'].includes(call.dir) || !['answered', 'declined'].includes(call.result)) return null;
    const clean = {from: call.from, scene: call.scene, dir: call.dir, result: call.result};
    if (safeText(call.number, 240)) clean.number = call.number;
    calls.push(clean);
  }
  const game = { sceneId: original.sceneId, index, vars, trail, items, endingId: null };
  const display = readMatchClock(original.matchClock);
  if (display) game.matchClock = display;
  const tapScore = readTapScore(original.tapScore);
  if (tapScore) game.tapScore = tapScore;
  if (tryPairs.length) game.tries = tries;
  if (timerPairs.length) game.timers = timers;
  if (list.length) game.calls = calls;
  return game;
}

/** 선택지를 고르기 직전에 호출합니다. 새 갈림길이 아니면 이전 저장점을 유지하세요. */
export function captureReplayCheckpoint(story, game, index, now = Date.now()) {
  if (!story || !game || game.index !== index || !safeText(story.meta?.id, 240) || !Number.isFinite(now)) return null;
  const state = cleanGame(story, game, index);
  if (!state || !meaningfulChoice(story, state, index)) return null;
  const checkpoint = { format: FORMAT, storyId: story.meta.id, signature: storyIdentity(story).signature, at: now, game: state };
  return JSON.stringify(checkpoint).length <= MAX_CHECKPOINT_SIZE ? checkpoint : null;
}

/** 다른 작품·개정본·손상된 기록이면 null. 되감기는 이 세이브의 새 복사본을 엽니다. */
export function restoreReplayCheckpoint(story, checkpoint, now = Date.now()) {
  if (!isRecord(checkpoint) || checkpoint.format !== FORMAT || checkpoint.storyId !== story?.meta?.id
    || !Number.isFinite(checkpoint.at) || checkpoint.at < 0 || !Number.isFinite(now)
    || typeof checkpoint.signature !== 'string' || checkpoint.signature !== storyIdentity(story).signature) return null;
  const snapshot = checkpoint.game;
  const game = cleanGame(story, snapshot, snapshot?.index);
  if (!game || !meaningfulChoice(story, game, game.index) || JSON.stringify(game).length > MAX_CHECKPOINT_SIZE) return null;

  // 방금 지난 제한 시간을 전부 새로 시작: 시간이 다 돼 자동으로 고른 경우에도 다른 길을 고를 수 있어요.
  // 다른 제한 시간은 저장점 당시의 경과량을 유지하되, 실제 시각만 지금 기준으로 되돌립니다.
  for (const [key, time] of Object.entries(game.timers ?? {})) {
    if (key === `${game.sceneId}:${game.index}`) delete game.timers[key];
    else if (Object.hasOwn(time, 'at')) time.at = Math.max(0, now - Math.max(0, checkpoint.at - time.at));
  }
  return game;
}
