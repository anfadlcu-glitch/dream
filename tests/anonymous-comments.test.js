import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { anonymousCommentsAllowed } from '../js/platform/anonymous-comments.js';
import { isNextWorkLink } from '../js/reader/blocks/link.js';
import { isFinalAuthoredLink } from '../js/reader/renderer.js';

test('Anonymous comment action appears only for public works accepting comments', () => {
  const work = { id: 'x', visibility: 'public' };
  assert.equal(anonymousCommentsAllowed(work), true);
  for (const denied of [null, { ...work, visibility: 'private' }, { ...work, comments_off: true }, { ...work, blinded: true }])
    assert.equal(anonymousCommentsAllowed(denied), false);
});

test('Only a terminal next-work link can show the action above the end card', () => {
  const link = { type: 'link', href: 'work.html?id=b7b2dd9d-ac8f-4fa1-a935-387b16d5f93c', label: '6화 이어 읽기' };
  assert.equal(isNextWorkLink(link.href, link.label), true);
  assert.equal(isNextWorkLink('mystery.html', link.label), false);
  assert.equal(isNextWorkLink(link.href, '작품 보러 가기'), false);
  assert.equal(isFinalAuthoredLink([link, { type: 'ending' }], link), true);
  assert.equal(isFinalAuthoredLink([link, { type: 'narration' }, { type: 'ending' }], link), false);
});

test('Anonymous writer mapping is not exposed by the public RPC schema', () => {
  const sql = readFileSync(new URL('../supabase/operations/anonymous-comments-enable.sql', import.meta.url), 'utf8');
  assert.match(sql, /revoke all on table public\.anonymous_comment_senders from public, anon, authenticated/i);
  assert.match(sql, /returns table\(id bigint, body text, created_at timestamptz, anonymous_nickname text\)/i);
  assert.match(sql, /values \(p_work, null, message, display_name\)/i);
  assert.match(sql, /w\.visibility = 'public'\s+and not w\.blinded and not w\.comments_off/i);
});
