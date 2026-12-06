import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { soundOptions } from '../js/editor/write/sound-picker.js';
import { insertSound } from '../js/editor/write/sound-edit.js';
import { effectCycle } from '../js/reader/sfx.js';

test('효과음 목록의 모든 이름을 실제 원고에 넣어도 빠지지 않고 반복 횟수를 유지한다', () => {
  for (const {id,label} of soundOptions(true)) {
    const base = '# 시작\n어둠이 내려왔다.';
    const result = insertSound(base,base.indexOf('어둠'),base.indexOf('어둠'),label,3);
    const parsed = parseStory(result.text);
    assert.deepEqual(parsed.issues,[], label);
    const ready = prepareStory(parsed.story);
    assert.deepEqual(ready.errors,[],label);
    const first = ready.story.scenes[ready.story.start].blocks[0];
    assert.equal(first.sfx,id,label);
    assert.equal(first.sfxRepeat,3,label);
    assert.equal(first.text,'어둠이 내려왔다.',label);
  }
});

test('효과음을 중첩해도 앞 소리를 잃지 않고 기존 1회 표기는 유지된다', () => {
  const p = parseStory('# 시작\n[소리: 셔터 | 2회] [소리: 쿵] 문이 닫혔다.');
  assert.deepEqual(p.issues,[]);
  const [lead, line] = p.story.scenes[p.story.start].blocks;
  assert.deepEqual([lead.type,lead.sfx,lead.sfxRepeat],['sound','shutter',2]);
  assert.equal(line.sfx,'thud');
  assert.equal(line.sfxRepeat,undefined);
  const insects = parseStory('# 시작\n[소리: 풀벌레 소리 | 2회]');
  assert.deepEqual(insects.issues, []);
  assert.deepEqual(insects.story.scenes[insects.story.start].blocks[0], { type: 'sound', sfx: 'night-insects', sfxRepeat: 2 });
  const bad = parseStory('# 시작\n[소리: 물방울 | 100회] 비가 왔다.');
  assert.ok(bad.issues.some((x)=>x.message.includes('1~3회')));
  assert.equal(bad.story.scenes[bad.story.start].blocks[0].text,'비가 왔다.');
});

test('실제 합성기가 모든 효과음의 노드를 만들며 반복은 같은 클립을 서로 다른 시작 시각에 예약한다', async () => {
  let starts = [];
  const level = () => ({value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){}, linearRampToValueAtTime(){}});
  const nodes = () => ({ frequency:level(), Q:level(), gain:level(), playbackRate:level(), connect(){}, disconnect(){}, start(t){starts.push(t);}, stop(){}, addEventListener(){} });
  const before = globalThis.AudioContext;
  globalThis.AudioContext = class {
    state = 'running';
    currentTime = 10;
    sampleRate = 100;
    destination = nodes();
    createGain() { return nodes(); }
    createOscillator() { return nodes(); }
    createBiquadFilter() { return nodes(); }
    createBufferSource() { return nodes(); }
    createBuffer(_,length) { return { getChannelData(){return new Float32Array(length);} }; }
  };
  try {
    const { playEffect, unlockAudio } = await import('../js/reader/sfx.js?catalog-test');
    assert.equal(playEffect('click'),null);
    assert.equal(unlockAudio({type:'click',isTrusted:false}),null);
    unlockAudio({type:'click',isTrusted:true});
    for (const {id} of soundOptions(true)) {
      starts = [];
      playEffect(id)?.stop();
      assert.ok(starts.length > 0,id);
    }
    starts = [];
    playEffect('click',{repeat:3})?.stop();
    assert.deepEqual([...new Set(starts)].map(x=>Math.round((x-10)*100)),[0,29,58]);
    assert.equal(Math.round(effectCycle('knock',.5)*100),139);
    starts = [];
    assert.equal(playEffect('풀벌레',{allowed:()=>false}),null);
    assert.equal(starts.length,0);
    playEffect('풀벌레',{repeat:3})?.stop();
    const gap = effectCycle('night-insects');
    for (let i=0; i<3; i++) {
      assert.equal(starts.filter(t=>t>=10+i*gap && t<10+(i+1)*gap).length,34);
    }
  } finally {
    if (before === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = before;
  }
});
