// Shared by the writer, studio, parser and reader. The label is also the text syntax.
export const CINEMATIC_EFFECTS = Object.freeze([
  { id: 'door-gap', label: '문틈 빛', ms: 1450, desc: '아래로 새어 든 빛이 누가 지나가듯 잠깐 가려져요.', example: '닫힌 문 아래로 빛이 새어 들어왔다.' },
  { id: 'cctv-skip', label: 'CCTV 프레임 누락', ms: 1480, desc: '영상이 잠깐 멎고 모서리의 기록 시각이 몇 초 건너뛰어요.', example: '녹화가 이어졌을 때, 의자는 이미 비어 있었다.' },
  { id: 'emergency-sweep', label: '비상등 훑기', ms: 1150, desc: '붉은 빛이 깜빡이지 않고 화면을 한 번 훑고 지나가요.', example: '셔터가 바닥에 닿는 소리가 났다.' },
  { id: 'lamp-afterglow', label: '전등 잔광', ms: 1350, desc: '불이 꺼지고도 위쪽에 빛이 잠깐 남았다가 흐려져요.', example: '형광등이 꺼진 뒤에도 천장이 잠깐 하얬다.' },
  { id: 'film-leak', label: '필름 빛샘', ms: 1300, desc: '오래된 사진처럼 화면 가장자리에 따뜻한 빛이 스며들어요.', example: '필름 끝에 두 사람이 나란히 서 있었다.' },
  { id: 'rain-glass', label: '빗물 유리창', ms: 3200, desc: '김 서린 유리창이 서서히 걷히고, 물방울이 흘러내려요.', example: '그날 밤, 비가 그치지 않았다.' },
  { id: 'dust-light', label: '빛과 먼지', ms: 3000, desc: '주변이 어두워지고 빛줄기 속에서만 먼지가 반짝여요.', example: '녹슨 창고 문이 열리자 빛이 쏟아져 들어왔다.' },
  { id: 'passing-shadow', label: '시야 가림', ms: 1200, desc: '어두운 그림자가 시야의 가장자리만 한 번 스쳐요.', example: '고개를 돌렸을 땐 복도에 아무도 없었다.' },
]);

const byId = new Map(CINEMATIC_EFFECTS.map((effect) => [effect.id, effect]));
const compact = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const byLabel = new Map(CINEMATIC_EFFECTS.map((effect) => [compact(effect.label), effect]));
export const cinematicEffect = (id) => byId.get(id);
export const readCinematicEffect = (label) => byLabel.get(compact(label)) ?? byId.get(compact(label));
/** [화면: …] 효과가 받는 옵션 (CCTV는 색이 없음) */
export const cinematicOptions = (effect) => (!effect ? [] : effect.id === 'cctv-skip' ? ['ms', 'strength'] : ['color', 'ms', 'strength']);
export const CINEMATIC_BLOCKS = Object.freeze(['narration', 'photo', 'imageScene', 'cctv']);
