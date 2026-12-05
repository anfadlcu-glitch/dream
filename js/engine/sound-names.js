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

const SOUND_NAMES = new Map(SOUND_EFFECTS.flatMap(({ id, label }) => [[id, id], [label, id]]));
for (const [name, id] of Object.entries({
  '발소리': 'heavy-step', footstep: 'heavy-step', '셔터': 'shutter', shutter: 'shutter', '심장': 'heartbeat',
  '유리 긁기': 'glass-scratch', '유리긁기': 'glass-scratch', 'glass-scratch': 'glass-scratch',
  'paper-unfurl': 'paper-unfurl',
})) SOUND_NAMES.set(name, id);

/** 한국어 태그와 예전 영문 ID를 합성기에서 쓰는 ID로 통일해요. */
export function resolveSoundEffect(name) {
  return SOUND_NAMES.get(String(name ?? '').trim().toLowerCase()) ?? null;
}
