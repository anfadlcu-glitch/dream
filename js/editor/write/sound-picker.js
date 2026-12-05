import { SOUND_EFFECTS, previewEffect } from '../../reader/sfx.js';

const descriptions = {
  '또각또각': '딱딱한 바닥 위 구두 굽',
  '터벅터벅': '무겁고 느린 발소리',
  '자박자박': '물기 어린 바닥을 밟는 소리',
  '끼이익': '천천히 열리는 녹슨 문',
  '쿵': '묵직한 단일 충격',
  '쾅': '세게 닫히는 철문',
  '노크': '낮고 둔탁한 문 두드림 세 번',
  '두근두근': '깊고 낮은 심장박동',
  '철컥': '잠금쇠가 풀리는 소리',
  '딸깍': '스위치가 꺼지는 소리',
  '지직': '라디오 잡음',
  '진동': '책상 위 휴대폰 진동',
  '셔터': '낮게 긁히다가 쿵 하고 닫히는 셔터',
  '유리 긁기': '유리 표면을 느리게 긁는 소리',
};

const extendedSounds = [
  { id: 'shutter', label: '셔터' },
  { id: 'glass-scratch', label: '유리 긁기' },
];

export function soundOptions(extended = false) {
  const sounds = extended ? [...SOUND_EFFECTS, ...extendedSounds] : SOUND_EFFECTS;
  return sounds.map(({ id, label }) => ({ id, label, desc: descriptions[label] ?? '' }));
}

export function previewSound(id, event) {
  return previewEffect(id, event);
}
