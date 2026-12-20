/** 원고 문법과 두 편집기, 리더가 같은 전환 목록을 써요. */
export const CUT_PRESETS = Object.freeze([
  { id: 'door', label: '문틈', duration: 920, desc: '문 사이로 빛이 들어오거나 공간이 열릴 때', example: '문이 조금 열리자 복도의 불빛이 흘러들었다.' },
  { id: 'adapt', label: '시야', duration: 880, desc: '어둠에서 눈이 천천히 적응할 때', example: '눈을 떴는데 천장이 낯설었다.' },
  { id: 'focus', label: '초점', duration: 680, desc: '시선을 한 문장이나 작은 단서에 모을 때', example: '가까이 대고 보니 날짜 한 자리만 달랐다.' },
  { id: 'date', label: '날짜', duration: 970, desc: '시간이 바뀐 순간을 날짜나 시각 한 줄로 알릴 때', example: '사고 당일 23:40' },
  { id: 'quiet', label: '정적', duration: 520, desc: '다음 문장 앞에 하얀 여백을 잠깐 둘 때', example: '그 순간, 옆방의 소리가 들리지 않았다.' },
  { id: 'eyelids', label: '눈뜨기', duration: 780, fresh: true, desc: '감겼던 눈이 위아래로 천천히 열려요. 잠이나 기절에서 깰 때.', example: '천장에 붙은 비상등이 가장 먼저 보였다.' },
  { id: 'dissolve', label: '잔상', duration: 1060, fresh: true, desc: '옅은 막이 천천히 걷혀요. 회상에서 현실로 돌아올 때.', example: '아까 들었던 목소리가 아직 귀에 남아 있었다.' },
  { id: 'burn', label: '불탐', duration: 1700, fresh: true, desc: '화면이 종이처럼 모서리부터 타들어가며 다음 장면이 드러나요.', example: '편지는 재가 되어 흩어졌다.' },
  { id: 'page', label: '책장', duration: 1400, fresh: true, desc: '종이 한 장이 말리며 넘어가요. 화나 장이 바뀔 때.', example: '다음 날 아침, 알람이 세 번 울렸다.' },
  { id: 'title', label: '타이틀', duration: 2900, fresh: true, desc: '영화처럼 검은 띠가 닫혔다 열리며 "사흘 뒤" 같은 타이틀 카드가 떠요.', example: '사흘 뒤 | CHAPTER 03 | 해월고 · 오후 4시 12분' },
  { id: 'panel', label: '웹툰칸', duration: 2300, fresh: true, desc: '새 웹툰 칸이 옆에서 밀려 들어오고 "그날 밤…" 해설 상자가 붙어요.', example: '그날 밤…' },
].map((entry) => Object.freeze(entry)));

/** 글이 꼭 있는 전환: 날짜 · 타이틀 · 웹툰칸 */
export const CUT_TEXT_STYLES = ['date', 'title', 'panel'];
/** 웹툰칸 배경 (CSS로 그린 그림만): 낱말 → id */
export const CUT_PANEL_SCENES = Object.freeze({ 밤: 'night', 낮: 'day', 노을: 'dusk', 비: 'rain' });
export const CUT_PANEL_SCENE_NAMES = Object.freeze({ night: '밤', day: '낮', dusk: '노을', rain: '비' });
export const CUT_LIMITS = Object.freeze({ text: 40, small: 40 });

const clip = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** 저장 정리: 전환마다 쓰는 칸만 남겨요 */
export function normalizeCutCard(block) {
  if (block.style === 'date') block.text = clip(block.text, 100);
  else if (block.style === 'title' || block.style === 'panel') block.text = clip(block.text, CUT_LIMITS.text);
  else delete block.text;
  for (const key of ['kicker', 'sub']) {
    const value = block.style === 'title' ? clip(block[key], CUT_LIMITS.small) : '';
    if (value) block[key] = value;
    else delete block[key];
  }
  if (block.style === 'panel' && Object.hasOwn(CUT_PANEL_SCENE_NAMES, block.scene)) {
    if (block.scene === 'night') delete block.scene; // 기본값
  } else delete block.scene;
  return block;
}

/** 원고 한 줄 [전환: 타이틀] 큰 글 | 위 작은 글 | 아래 작은 글  /  [전환: 웹툰칸 · 밤] 해설 */
export function writeCutCard(block) {
  const clean = (v) => String(v ?? '').replace(/[\r\n|\]]/g, ' ').trim();
  if (block.style === 'title') {
    const parts = [clean(block.text), clean(block.kicker), clean(block.sub)];
    while (parts.length > 1 && !parts.at(-1)) parts.pop();
    return `[전환: 타이틀] ${parts.join(' | ')}`;
  }
  const scene = CUT_PANEL_SCENE_NAMES[block.scene];
  return `[전환: 웹툰칸${scene && block.scene !== 'night' ? ` · ${scene}` : ''}] ${clean(block.text)}`;
}
