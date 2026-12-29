/** 원고 문법과 작가용 미리듣기 목록의 공통 이름표. */
export const SOUND_EFFECTS = Object.freeze([
  { id: 'heels', label: '또각또각' },
  { id: 'heavy-step', label: '터벅터벅' },
  { id: 'wet-step', label: '자박자박' },
  { id: 'creak', label: '끼이익' },
  { id: 'thud', label: '쿵' },
  { id: 'slam', label: '쾅' },
  { id: 'knock', label: '노크' },
  { id: 'heartbeat', label: '두근두근' },
  { id: 'latch', label: '철컥' },
  { id: 'click', label: '딸깍' },
  { id: 'static', label: '지직' },
  { id: 'vibration', label: '진동' },
].map((entry) => Object.freeze(entry)));

/** 추가 연출용. 기존 드래그 툴바의 기본 12종과 분리해요. */
export const EXTENDED_SOUND_EFFECTS = Object.freeze([
  { id: 'glass-scratch', label: '유리 긁기' },
  { id: 'muffled-voice', label: '문 너머 목소리' },
  { id: 'clear-voice', label: '문 안 목소리' },
  { id: 'receding-step', label: '멀어지는 발소리' },
  { id: 'hall-impact', label: '복도 잔향' },
  { id: 'tape-peel', label: '테이프 떼기' },
  { id: 'envelope-tear', label: '봉투 뜯기' },
  { id: 'pencil-scratch', label: '연필 긁기' },
  { id: 'gunshot', label: '총성', fresh: true },
  { id: 'thunder', label: '천둥', fresh: true },
  { id: 'rain', label: '빗소리', fresh: true },
  { id: 'water-drop', label: '물방울', fresh: true },
  { id: 'key-jingle', label: '열쇠 꾸러미', fresh: true },
  { id: 'electrical-fade', label: '전등 꺼짐', fresh: true },
  { id: 'night-insects', label: '풀벌레', fresh: true },
  { id: 'court-whistle', label: '호루라기' },
  { id: 'crowd-cheer', label: '관중 함성' },
  { id: 'court-timeout', label: '타임아웃 휘슬' },
  { id: 'court-match-end', label: '경기 종료 휘슬' },
  { id: 'volleyball-bounce', label: '배구공 탕 탕' },
  { id: 'court-shoe-squeak', label: '배구화 끼긱 끼긱' },
  { id: 'sniffle', label: '훌쩍', fresh: true },
  { id: 'tear-drop', label: '눈물 툭', fresh: true },
].map((entry) => Object.freeze(entry)));

const SOUND_NAMES = new Map([...SOUND_EFFECTS, ...EXTENDED_SOUND_EFFECTS]
  .flatMap(({ id, label }) => [[id, id], [label, id]]));
for (const [name, id] of Object.entries({
  '발소리': 'heavy-step', footstep: 'heavy-step', '셔터': 'shutter', shutter: 'shutter', '심장': 'heartbeat',
  '총소리': 'gunshot', '총 소리': 'gunshot',
  '번개': 'thunder', '번개 소리': 'thunder', '천둥 소리': 'thunder', '비': 'rain', '비 오는 소리': 'rain',
  '풀벌레 소리': 'night-insects', '훌쩍훌쩍': 'sniffle', '울음': 'sniffle', '눈물': 'tear-drop',
  '유리긁기': 'glass-scratch', 'paper-unfurl': 'paper-unfurl',
  '관중들 함성': 'crowd-cheer', '관중 함성 소리': 'crowd-cheer', '함성': 'crowd-cheer',
  'receive-snap': 'receive-snap', 'highfive-clap': 'highfive-clap',
  // 통장 정리 프린터 (입금 연출 전용, 브라우저 합성)
  'passbook-print': 'passbook-print',
})) SOUND_NAMES.set(name, id);

/** 녹음 파일 없이 브라우저가 직접 합성하는 소리. 남의 녹음을 쓰지 않아 저작권 문제가 없어요. */
export const SYNTH_ONLY_SOUNDS = Object.freeze([]);

/** 한국어 태그와 예전 영문 ID를 합성기에서 쓰는 ID로 통일해요. */
export function resolveSoundEffect(name) {
  return SOUND_NAMES.get(String(name ?? '').trim().toLowerCase()) ?? null;
}
