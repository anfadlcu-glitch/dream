// 저승 전화접수처(desk.html): 통화 자료가 빠짐없는지, 필요한 파일이 있는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { C, FIRST } from '../js/desk/cases.js';
import { sitePageLink } from '../js/engine/story.js';

const root = new URL('../', import.meta.url);

test('통화 13개: 서류 9칸과 묻는 말의 답, 판정별 작별 인사가 모두 있다', () => {
  assert.equal(C.length, 13);
  C.forEach((c, i) => {
    for (const key of 'ndrktpcws') {
      assert.ok(c.f[key], `LINE ${i + 1} 서류 ${key}`);
      assert.ok(c.q[key], `LINE ${i + 1} 답 ${key}`);
    }
    assert.ok(['천국', '지옥'].includes(c.ok), `LINE ${i + 1} 정답`);
    if (i < 12) for (const v of ['천국', '지옥']) assert.ok(c.bye[v].length, `LINE ${i + 1} ${v} 인사`);
    if (i > 0 && i < 12) for (const key of 'dtra') assert.ok(c.why[key], `LINE ${i + 1} 통보 ${key}`);
    if (c.key) assert.ok(c.o && c.no, `LINE ${i + 1} 추궁 답`);
  });
  assert.ok(C[0].bye.천국.includes(FIRST) && C[0].bye.지옥.includes(FIRST), '첫 통화의 작별 인사는 결말에서 다시 나와요');
});

test('게임이 쓰는 그림·글꼴 파일이 있고, 작품에서 링크로 걸 수 있다', () => {
  for (const f of ['booth.jpg', 'phone-body.png', 'phone-handset.png', 'fonts/chosungs-normal.woff', 'fonts/LICENSE.txt',
    ...['h', 'x', 'w'].flatMap((v) => [18, 19, 20].map((d) => `seal-${v}${d}.webp`))]) {
    assert.ok(existsSync(new URL(`assets/desk/${f}`, root)), f);
  }
  assert.equal(sitePageLink('desk.html'), 'desk.html');
  assert.ok(!/style=|<script>|https:\/\/(?!hfgnbuisjyfpkniythbo)/.test(readFileSync(new URL('desk.html', root), 'utf8')), '사이트 보안 규칙');
});
