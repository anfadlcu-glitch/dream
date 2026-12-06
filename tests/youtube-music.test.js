import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { youtubeVideoId, youtubeClip } from '../js/engine/youtube-music.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';

const id = 'M7lc1UVf-VE';
const url = `https://youtu.be/${id}`;

test('공유·일반·Shorts·모바일 유튜브 주소에서 같은 영상 ID 추출', () => {
  for (const address of [url, `https://www.youtube.com/watch?v=${id}&t=10s`,
    `https://m.youtube.com/shorts/${id}?feature=share`, `https://youtube.com/live/${id}`]) {
    assert.equal(youtubeVideoId(address), id);
  }
});

test('유튜브 영상 ID와 안전한 구간 외에는 포함하지 않음', () => {
  for (const address of [`https://youtube.com.evil.test/watch?v=${id}`,
    `https://youtube.com@evil.test/watch?v=${id}`, `https://x@www.youtube.com/watch?v=${id}`,
    `javascript:alert(1)`, `https://youtu.be/${id}/extra`,
    `https://www.youtube.com/watch?v=${id}%26autoplay=1`]) assert.equal(youtubeVideoId(address), null);
  for (const [start, end] of [['', 9], [null, 9], [3.5, 9], [-1, 9], [9, 9], [10, 9], [0, 90000]]) {
    assert.equal(youtubeClip(url, start, end), null);
  }
  const clip = youtubeClip(url + '?evil=example', 0, 12);
  assert.equal(clip.embedUrl, `https://www.youtube-nocookie.com/embed/${id}?start=0&end=12&autoplay=1&playsinline=1`);
  assert.equal(clip.watchUrl, `https://www.youtube.com/watch?v=${id}&t=0s`);
});

test('문법·직접 입력·작품 데이터에서 초 단위 유지, 일반 노래 블록 호환', () => {
  const line = puzzleCopyLines('device:youtubeMusic', { url, startSec:'4', endSec:'19', title:'체육관에서' })?.[0];
  assert.equal(line, `[유튜브노래: ${url} | 4 | 19 | 체육관에서]`);
  const source = parseStory(`# 시작\n${line}`).story;
  const sourceBlocks = source.scenes[source.start].blocks;
  const legacy = { type:'music', title:'기존 노래', lines:['한 줄'] };
  sourceBlocks.push(legacy, { type:'music', title:'잘못된 외부 주소', youtubeUrl:'https://other.example/a', startSec:1, endSec:5 });
  const story = prepareStory(source).story;
  const blocks = story.scenes[story.start].blocks.filter((block) => block.type === "music");
  assert.deepEqual(blocks[0], { type:'music', title:'체육관에서', youtubeUrl:url, startSec:4, endSec:19 });
  assert.deepEqual(blocks[1], legacy);
  assert.deepEqual(blocks[2], { type:'music', title:'잘못된 외부 주소' });
  assert.equal(story.meta.hasSound, false); // 노래는 명시적으로 클릭하기 전엔 재생되지 않음
});

test('잘못된 구간이면 원고 오류를 표시', () => {
  for (const line of [`[유튜브노래: ${url} | 19 | 4 | 곡]`, '[유튜브노래]', `[유튜브노래: ${url} | 4 | 19]`]) {
    const parsed = parseStory(`# 시작\n${line}`);
    assert.equal(parsed.issues[0]?.line, 2);
    assert.equal(parsed.story.scenes[parsed.story.start].blocks.some((block) => block.type === "music"), false);
  }
});
