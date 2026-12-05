import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step } from '../js/engine/player.js';

const here = (story) => story.scenes[story.start].blocks;

test('대면 대사는 한 줄씩 대화방 없이 진행되고 같은 캐릭터와 실제 카톡을 구분한다', () => {
  const { story: authored, issues } = parseStory([
    '# 거실',
    '[대화: 서연] 복도에서 네 목소리가 들렸어.',
    '[대화：나] 나는 여기 있었어.',
    '@서연: 방에 혼자 있어?',
    '@나: 응.',
    '[서연]은 본문에서 그대로 읽힌다.',
    '[엔딩: 끝]',
  ].join('\n'));
  assert.deepEqual(issues.filter((issue) => issue.severity === 'error'), []);
  const { story, errors } = prepareStory(authored);
  assert.deepEqual(errors, []);
  const [their, mine, chat, ordinary] = here(story);
  assert.equal(their.type, 'dialogue');
  assert.equal(their.presentation, 'face');
  assert.equal(mine.character, 'me');
  assert.equal(chat.type, 'messenger');
  assert.equal(chat.messages[0].from, their.character);
  assert.equal(chat.messages[1].from, 'me');
  assert.equal(story.characters[their.character].name, '서연');
  assert.equal(ordinary.text, '[서연]은 본문에서 그대로 읽힌다.');
  const first = step(story, newGame(story));
  const second = step(story, first.game);
  assert.equal(first.block, their);
  assert.equal(second.block, mine);
});

test('기존 대사·전화는 바꾸지 않고 알 수 없는 대사 프리셋만 제거한다', () => {
  const { story: raw } = parseStory('# 전화\n[전화: 서연]\n@서연: 여보세요?\n[전화종료]\n[대화: 나] 전화를 끊고 불을 켰어.\n[엔딩: 끝]');
  const blocks = here(raw);
  assert.equal(blocks[0].type, 'call');
  assert.equal(blocks[0].lines[0].text, '여보세요?');
  assert.equal(blocks[1].type, 'callend');
  blocks.push({ type: 'dialogue', character: 'me', kind: 'whisper', text: '원래 대사' });
  blocks.push({ type: 'dialogue', character: 'me', presentation: 'unknown', text: '이전 스킨' });
  const { story } = prepareStory(raw);
  assert.equal(here(story)[2].presentation, 'face');
  assert.equal(here(story)[4].kind, 'whisper');
  assert.equal('presentation' in here(story)[4], false);
  assert.equal('presentation' in here(story)[5], false);
});

test('대면 대사는 같은 탭에 소리를 붙이고, 잘못된 말줄을 원고에서 표시한다', () => {
  const { story, issues } = parseStory('# 복도\n[소리: 철컥] [대화: 서연] 내가 열게.\n[대화: ] 누구야?\n[대화: 나]\n[엔딩: 끝]');
  assert.equal(here(story)[0].presentation, 'face');
  assert.equal(here(story)[0].sfx, 'latch');
  assert.deepEqual(issues.filter((issue) => issue.severity === 'error').map((issue) => issue.line), [3, 4]);
});
