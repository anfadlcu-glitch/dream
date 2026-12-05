import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  IMAGE_MAX_CHARS, IMAGE_LIBRARY_MAX_CHARS, IMAGE_LIBRARY_MAX_ITEMS,
  PHOTO_TREATMENTS, imageIsUsed, imageTag, libraryUsage, loadImageAssets, putImageAsset, sniffRaster,
} from '../js/editor/write/image-assets.js';
import { buildStory } from '../js/editor/write/doc.js';

const sample = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X/ZYAAAAASUVORK5CYII=';
const picture = { data: sample, alt: '계단 아래 빨간 우산' };
const dataUri = (n) => 'data:image/webp;base64,' + 'A'.repeat(n - 23);

test('실제 바이트를 읽어 허용 래스터와 SVG·GIF를 구별함', () => {
  const ascii = s => Uint8Array.from(s, c => c.charCodeAt(0));
  assert.equal(sniffRaster(Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0])), 'image/png');
  assert.equal(sniffRaster(Uint8Array.from([255,216,255,224,0,0,0,0,0,0,0,0])), 'image/jpeg');
  assert.equal(sniffRaster(ascii('RIFF0000WEBPVP8 ')), 'image/webp');
  assert.equal(sniffRaster(ascii('\x00\x00\x00\x18ftypmif1\x00\x00\x00\x00avifmif1')), 'image/avif');
  for (const bad of ['<svg xmlns="https://www.w3.org/2000/svg"></svg>', 'GIF89aanything', 'totally invalid']) {
    assert.equal(sniffRaster(ascii(bad)), null);
  }
});

test('대체 설명 필수, 초과 시 차단, 기존 보관함을 조용히 비우지 않음', () => {
  assert.throws(() => putImageAsset({}, 'img-test', { data: sample, alt: '\n  ' }), /사진 설명/);
  assert.throws(() => putImageAsset({}, 'img-test', { data: dataUri(IMAGE_MAX_CHARS + 1), alt: '사진' }), /220KB/);
  const sizes = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`img-${i}`, {
    data: dataUri(IMAGE_LIBRARY_MAX_CHARS / 5), alt: picture.alt,
  }]));
  assert.equal(libraryUsage(sizes).chars, IMAGE_LIBRARY_MAX_CHARS);
  assert.throws(() => putImageAsset(sizes, 'img-extra', picture), /1MB/);
  assert.equal(Object.keys(sizes).length, 5);
  const full = Object.fromEntries(Array.from({ length: IMAGE_LIBRARY_MAX_ITEMS }, (_, i) => [`img-${i}`, picture]));
  assert.throws(() => putImageAsset(full, 'img-extra', picture), /8장/);
  assert.equal(putImageAsset(full, 'img-0', { ...picture, alt: ' 바꾼  설명 ' })['img-0'].alt, '바꾼 설명');
});

test('모든 연출 양식과 정확한 ID 참조, 원고 저장용 자산만 복구', () => {
  for (const { tag } of PHOTO_TREATMENTS) {
    assert.equal(imageTag(tag, 'img-ab123', '실종 기록'), `[사진: ${tag}] img-ab123 | 실종 기록`);
  }
  assert.equal(imageTag('선택 오타', 'img-ab123'), '');
  assert.equal(imageIsUsed('이전사진: img-abc', 'img-abc'), true);
  assert.equal(imageIsUsed('이전사진: img-abcd', 'img-abc'), false);
  assert.deepEqual(loadImageAssets({
    'img-ab': picture, 'img-fake': { data: 'https://example.test/image.png', alt: '가짜' }, 'img-BAD': picture,
    'img-html': { data: 'data:image/svg+xml;base64,AAAA', alt: '가짜' },
  }), { 'img-ab': picture });
});

test('발행·백업용 Story에는 사용한 사진만 포함함', () => {
  const doc = { text: '# 시작\n[사진: 기본] img-used | 빨간 우산', meta: {}, reader: null,
    assets: { 'img-used': picture, 'img-private': { ...picture, alt: '미공개 대체 설명' } } };
  const { story } = buildStory(doc, 'image-test');
  assert.deepEqual(story.assets, { 'img-used': picture });
  assert.equal(Object.keys(doc.assets).length, 2);
  const removed = buildStory({ ...doc, text: '# 시작\n사진 없이 다시 써요. img-used\n// 이미지 img-private' }, 'image-test').story;
  assert.deepEqual(removed.assets ?? {}, {});
});
