import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blackoutHold, blackoutTag, blackoutTiming, parseBlackoutHold } from '../js/engine/blackout.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { applyTool } from '../js/editor/write/doc.js';

test('legacy timing remains exactly the same and custom hold excludes both fades', () => {
  assert.deepEqual(blackoutTiming(undefined), { hold:null, total:1400, reveal:700 });
  assert.deepEqual(blackoutTiming(0), { hold:0, total:980, reveal:490 });
  assert.deepEqual(blackoutTiming(2500), { hold:2500, total:3480, reveal:490 });
  assert.equal(parseBlackoutHold('1.25 초'),1250);
  assert.equal(parseBlackoutHold('10초'),10000);
  assert.equal(blackoutTag(0),'[암전: 0초]');
  for (const v of ['', '11초', '-1', 'Infinity', '조금']) assert.equal(parseBlackoutHold(v),null);
  assert.equal(blackoutHold('1000'),null);
});

test('source round trips a standalone blackout, styled text, and effects paired with sound', () => {
  const parsed=parseStory('# 시작\n[암전: 2.5초]\n[암전: 0초] 눈을 떴다.\n[암전] 어둡다.\n[암전: 1.5초] [소리: 철컥] 문이 열렸다.');
  assert.deepEqual(parsed.issues,[]);
  const { story, errors }=prepareStory(parsed.story); assert.deepEqual(errors,[]);
  const b=story.scenes[story.start].blocks;
  assert.deepEqual(b.slice(0,4).map(x=>[x.type,x.effect??x.fx,x.blackoutHoldMs,x.text,x.sfx]),[
    ['effect','blackout',2500,undefined,undefined],
    ['narration','blackout',0,'눈을 떴다.',undefined],
    ['narration','blackout',undefined,'어둡다.',undefined],
    ['narration','blackout',1500,'문이 열렸다.','latch'],
  ]);
  const invalid=parseStory('# 시작\n[암전: 111초] 그대로.');
  assert.ok(invalid.issues.some(i=>i.message.includes('0~10초')));
  assert.equal(invalid.story.scenes[invalid.story.start].blocks[0].text,'그대로.');
});

test('studio JSON bounds are validated and unrelated effects ignore a blackout field', () => {
  const raw=parseStory('# 시작\n문장 하나.').story;
  raw.scenes[raw.start].blocks=[
    {type:'narration',text:'둘',screenFx:'blackout',blackoutHoldMs:3100},
    {type:'effect',effect:'blackout',blackoutHoldMs:-99},
    {type:'effect',effect:'shake',blackoutHoldMs:2000},
  ];
  const blocks=prepareStory(raw).story.scenes[raw.start].blocks;
  assert.deepEqual(blocks.map(b=>b.blackoutHoldMs),[3100,undefined,undefined]);
});

test('writer insertion sets or replaces only the tag, preserving the words', () => {
  const text='# 시작\n  [암전: 3초] 문장 하나.\n다음 문장';
  const at=text.indexOf('문장 하나');
  const fixed=applyTool(text,at,at,'blackout',{blackoutHoldMs:750});
  assert.equal(fixed.text,'# 시작\n  [암전: 0.75초] 문장 하나.\n다음 문장');
});
