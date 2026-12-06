import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { usedImageIds } from '../js/engine/image-assets.js';

const photo = { data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP2cAAAAASUVORK5CYII=', alt: '종수 프로필' };
const script = `# 우산
[카톡: 장도고 농구부]
@나: 야 우산 두 개 있는 사람 제발
@부원 1: ㅋㅋ 있음
@최종수: 어디야
@부원 2: 저는 좀 찢어진 거 있어요
[카톡: 최종수, 프로필 숨김]
@최종수: 니 사물함에 넣어놨다.`;

test('a group chat keeps separate senders and the next room can hide profiles independently', () => {
  const {story: parsed,issues} = parseStory(script);
  assert.equal(issues.length,0);
  const chat = parsed.scenes[parsed.start].blocks.filter(b=>b.type==='messenger');
  assert.deepEqual(chat.map(r=>r.room),['장도고 농구부','최종수']);
  assert.equal(new Set(chat[0].messages.map(m=>m.from)).size,4);
  assert.equal(chat[1].messages[0].from,chat[0].messages[2].from);
  assert.equal(chat[0].look?.avatar,undefined);
  assert.equal(chat[1].look.avatar,false);
});

test('character avatar image survives story normalization even with no body photo blocks', () => {
  const {story: parsed} = parseStory(script);
  const jong = Object.values(parsed.characters).find(c=>c.name==='최종수');
  jong.avatarAsset = 'img-jong';
  parsed.assets = {'img-jong':photo,'img-unused':photo};
  const {story,errors,warnings} = prepareStory(parsed);
  assert.deepEqual(errors,[]);
  assert.deepEqual(warnings,[]);
  assert.deepEqual([...usedImageIds(story)],['img-jong']);
  assert.deepEqual(story.assets,{'img-jong':photo});
  assert.equal(Object.values(story.characters).find(c=>c.name==='최종수').avatarAsset,'img-jong');
});

test('an untrusted URL or a broken raster cannot become a character avatar', () => {
  const {story: parsed} = parseStory(script);
  const [a,b] = Object.values(parsed.characters);
  a.avatarAsset = 'https://example.com/avatar';
  b.avatarAsset = 'img-broken';
  parsed.assets = {'img-broken':{data:'data:image/svg+xml;base64,AAAA',alt:'malformed'}};
  const {story,warnings} = prepareStory(parsed);
  assert.equal(Object.values(story.characters)[0].avatarAsset,undefined);
  assert.equal(story.assets,undefined);
  assert.ok(warnings.some(w=>w.includes('img-broken')));
});
