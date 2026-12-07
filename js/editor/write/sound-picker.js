import { SOUND_EFFECTS, EXTENDED_SOUND_EFFECTS, previewEffect } from '../../reader/sfx.js?v=journaldrops1';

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
  '문 너머 목소리': '닫힌 문 너머로 흐릿하게 들리는 웅얼거림',
  '문 안 목소리': '문이 열린 뒤 가까이서 들리는 웅얼거림',
  '멀어지는 발소리': '복도 끝으로 점점 멀어지는 발걸음',
  '복도 잔향': '문이 닫힌 뒤 벽을 타고 돌아오는 울림',
  '테이프 떼기': '붙어 있던 테이프를 천천히 떼는 소리',
  '봉투 뜯기': '마른 종이 봉투가 길게 찢어지는 소리',
  '연필 긁기': '거친 종이 위를 긁는 연필',
  '물방울': '고인 물 위로 떨어지는 물방울 세 번',
  '열쇠 꾸러미': '여러 개의 열쇠가 부딪히는 가벼운 쇳소리',
  '풀벌레': '밤풀숲에서 가까이 또 멀리 들리는 잔잔한 울음',
  '전등 꺼짐': '형광등이 웅웅거리다 마지막에 탁 꺼지는 소리',
  '관중 함성': '득점 순간 체육관 관중석에서 터지는 실제 함성',
  '호루라기': '체육관에 짧게 울리는 경기용 휘슬',
  '타임아웃 휘슬': '타임아웃을 알리는 짧고 또렷한 삑 한 번',
  '경기 종료 휘슬': '경기가 끝날 때 길게 울린 뒤 짧게 한 번 더',
  '배구공 탕 탕': '마룻바닥에서 배구공이 두 번 튀는 소리',
  '배구화 끼긱 끼긱': '고무 밑창이 마루에 걸리며 두 번 미끄러지는 소리',
  '훌쩍': '코로 짧게 들이쉬는 실제 훌쩍 소리',
  '눈물 툭': '물방울 한 방울이 떨어지는 짧은 툭 소리',
};

const extendedSounds = [{ id: 'shutter', label: '셔터' }, ...EXTENDED_SOUND_EFFECTS];

export function soundOptions(extended = false) {
  const sounds = extended ? [...SOUND_EFFECTS, ...extendedSounds] : SOUND_EFFECTS;
  return sounds.map((entry) => ({ ...entry, desc: descriptions[entry.label] ?? '' }));
}

export function previewSound(id, event, repeat = 1) {
  return previewEffect(id, event, repeat);
}
