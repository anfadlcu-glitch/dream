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
].map((entry) => Object.freeze(entry)));
