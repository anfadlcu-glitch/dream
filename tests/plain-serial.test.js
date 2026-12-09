import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStory } from '../js/editor/write/doc.js';
import { checkStory } from '../js/engine/check.js';
import { storyChars, storyHook } from '../js/engine/summary.js';
import { plainBody, plainEpisodes, draftFromPlain, proseVersion, proseEpisodeKey, prosePositionKey, resumeProseEpisode, savedProsePosition } from '../js/engine/plain-prose.js';
import { buildWorkRow } from '../js/platform/validate.js';

const text = '[타자] 이것도 일반 글입니다.\n\n<script>글로만 보여요.</script>';
const second = { id: 'rain2', title: '두 번째 비', text: '다음 날에도 비가 왔다.' };
const make = (more, category = 'original') => buildStory({ plain: true, text, meta: {title:'비', category, ...(more ? {installmentMode:'ongoing'} : {})}, reader:null, plainMore:more }, '雨-not-id').story;

test('plain series is a scroller, round-trips literally, and publishes under either existing category', () => {
  for (const category of ['original','dream']) {
    const s = make([second], category);
    assert.equal(plainBody(s), null);
    assert.deepEqual(plainEpisodes(s), [{id:'post', no:1, title:'',text},{...second,no:2}]);
    assert.equal(storyChars(s), text.length + second.text.length);
    assert.match(storyHook(s), /^\[타자\]/);
    const doc = draftFromPlain(s);
    assert.equal(doc.text, text);
    assert.deepEqual(buildStory(doc,s.meta.id).story.scenes,s.scenes);
    const {errors, row} = buildWorkRow(s, {});
    assert.deepEqual(errors, []);
    assert.equal(row.category,category);
    assert.equal(row.format,'general');
    assert.equal(row.story.meta.installmentMode, 'ongoing');
    assert.deepEqual(checkStory(s).issues.filter(i=>i.level==='error'),[]);
  }
});
test('one ordinary post is unchanged and empty chapters cannot publish', () => {
  assert.equal(plainBody(make(undefined)),text);
  const invalid = make([{...second,text:' '}]);
  assert.equal(checkStory(invalid).issues[0].kind,'emptyText');
  assert.ok(buildWorkRow(invalid,{}).errors.length);
});
test('appending a chapter does not move or invalidate an older scroll bookmark', () => {
  const first = plainEpisodes(make([]))[0];
  const chapters = plainEpisodes(make([second]));
  const book = 'w-demo';
  const key = proseEpisodeKey(book,first.id);
  const map = new Map([['plain-last:'+book,first.id], [prosePositionKey(key), {version:proseVersion(first.text), ratio:.75}]]);
  const storage = {get:k=>map.get(k)};
  assert.equal(resumeProseEpisode(storage,book,chapters).id,first.id);
  assert.equal(savedProsePosition(storage,key,chapters[0].text),.75);
  assert.equal(savedProsePosition(storage,proseEpisodeKey(book,second.id),second.text),0);
});
