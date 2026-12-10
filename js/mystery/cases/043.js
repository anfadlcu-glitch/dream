// @ts-check
/**
 * 사건번호 043  (2중 살인 + 상호 묵인 공범판 · 화면 제목은 스포일러라 번호만)
 *
 * 사건 하나 = 이 파일 하나. 새 사건은 이 파일을 복사해서 글과 숫자만 바꾸면 돼요.
 * 그림은 assets/mystery/043/ 폴더에 정해진 이름으로 넣으면 저절로 바뀌어요 (그 폴더의 README 참고).
 * 도면 좌표는 가로 420 × 세로 355 칸 기준. 방 = [x, y, 너비, 높이].
 *
 * 스포일러 주의: 이 파일에 정답이 다 들어 있어요.
 */
export default {
  id: '043',
  title: '사건번호 043',
  subtitle: '피해자: 강태오(58) · 낙뢰 정전 후 서재에서 변사체로 발견',
  stamp: '심화 수사',
  attempts: 12,          // 전체 추궁 횟수
  patience: 3,           // 경계심이 이만큼 차면 묵비권
  synthAttempts: 5,      // 추론 합쳐보기 기회
  startView: '2',
  startRoom: null,       // 처음엔 아무 방도 조사하지 않은 상태
  startClues: ['autopsy'],
  mapHint: '저택 1·2층 도면 (각 구역을 눌러 현장 조사)',

  /** 소리: 빗소리 배경음(작게, 끊김 없이 반복) · 가끔 천둥(초 단위 간격) · 단서 얻을 때 띠롱 */
  sound: {
    bgm: 'assets/mystery/audio/rain-bgm.mp3', bgmVolume: 0.22,
    thunder: { src: 'assets/audio/recordings/thunder.mp3', every: [25, 70], volume: [0.18, 0.45] },
    clue: 'assets/mystery/audio/clue-chime.mp3', clueVolume: 0.55,
    // 거짓말 들통: 철문 '쿵'을 피치 0.85배로 낮춰 더 묵직하게 (rate 1 = 원래 높이, 작을수록 낮고 길게)
    lie: { src: 'assets/audio/recordings/hall-impact.mp3', volume: 0.75, rate: 0.85, chimeAfter: 700 },
  },

  floors: [
    {
      id: '1', label: '1층',
      outline: 'M 28 38 L 390 38 L 390 318 L 236 318 L 236 336 L 164 336 L 164 318 L 28 318 Z',
      stairs: { box: [148, 44, 110, 192], steps: [184, 96, 38, 44], label: '1F 계단' },
      doors: [[148, 100, 148, 116], [148, 220, 148, 236], [258, 74, 258, 90], [258, 156, 258, 172], [258, 256, 258, 272], [190, 236, 216, 236]],
      rooms: [
        { id: 'f1_parlor', rect: [34, 44, 114, 140], label: '1F 응접실', furniture: [[44, 56, 36, 14]] },
        { id: 'f1_storage', rect: [34, 184, 114, 128], label: '1F 창고' },
        { id: 'f1_hall', rect: [148, 236, 110, 76], label: '1F 현관', furniture: [[172, 312, 56, 18]] },
        { id: 'f1_guest', rect: [258, 44, 126, 100], label: '1F 객실 A', furniture: [[336, 56, 38, 24]], note: '(백지우 투숙)', labelAt: [316, 102], noteAt: [316, 124] },
        { id: 'f1_bath', rect: [258, 144, 126, 42], label: '1F 욕실', water: true, small: true, furniture: [[348, 150, 28, 30]], pipe: [372, 154], labelAt: [302, 165] },
        { id: 'f1_dining', rect: [258, 186, 126, 126], label: '1F 식당', furniture: [[284, 236, 68, 28]], labelAt: [321, 214] },
      ],
    },
    {
      id: '2', label: '2층',
      outline: 'M 28 38 L 390 38 L 390 318 L 28 318 Z',
      stairs: { box: [148, 44, 110, 268], steps: [184, 96, 38, 44], label: '2F 홀 · 계단' },
      doors: [[148, 100, 148, 116], [148, 220, 148, 236], [258, 180, 258, 196]],
      rooms: [
        { id: 'f2_study', rect: [34, 44, 114, 140], label: '2F 서재', furniture: [[44, 56, 36, 14]], note: '★ 시체 · 금고 · 시계', danger: true, labelAt: [91, 108], noteAt: [91, 132] },
        { id: 'f2_gallery', rect: [34, 184, 114, 128], label: '2F 갤러리' },
        { id: 'f2_master', rect: [258, 44, 126, 100], label: '2F 침실', furniture: [[336, 56, 38, 28]], labelAt: [314, 102] },
        { id: 'f2_hidden', rect: [258, 144, 126, 42], label: '★ 2F 비밀 욕실', secret: true, small: true, furniture: [[348, 150, 28, 30]], labelAt: [302, 168] },
        { id: 'f2_archive', rect: [258, 186, 126, 126], label: '2F 서고', furniture: [[352, 206, 18, 72]], labelAt: [316, 248] },
      ],
      /** 위조 스티커: 침실·서고를 늘려 그려 비밀 욕실을 덮어 둔 종이. 도면 의심으로 벗겨요 */
      sticker: [
        { id: 'f2_master_fake', rect: [258, 44, 126, 121], label: '2F 침실', furniture: [[336, 56, 38, 28]], labelAt: [314, 108] },
        { id: 'f2_archive_fake', rect: [258, 165, 126, 147], label: '2F 서고', furniture: [[352, 206, 18, 72]], labelAt: [316, 240] },
      ],
    },
  ],

  /** 도면 의심: 물소리·배관 단서를 need개 모으면 버튼이 나타나요 */
  doubt: {
    tries: 3, need: 2, unlockClues: ['f1_pipe', 'water_noise', 'deduce_water', 'baek_witness'],
    floor: '2', reveal: 'f2_hidden',
    miss: '이 구역은 원본 도면 그대로입니다. 덧붙인 스티커 흔적이 없습니다! (도면 의심 기회 -1)',
  },

  /** 단서. kind: deduction(추론) · testimony(교차 증언) */
  clues: {
    autopsy: { title: '강태오 초동 부검 소견', chip: '무출혈 질식', text: '외상이나 출혈이 전혀 없는 질식사. 피를 흘린 흔적이 없으며 약물 정밀 검사가 진행 중이다.' },
    blackout: { title: '저택 정전 기록 (절대 시각)', chip: '정전(10:15)', text: '벼락으로 인해 저택 전체 전력이 정확히 22시 15분부터 3분간 차단됨.' },
    study_clock: { title: '서재의 멈춘 괘종시계', chip: '서재 시계(10:30)', text: '피해자 시체 옆 괘종시계가 10시 30분에 멈춰 있음.' },
    study_safe: { title: '서재 금고의 긁힌 자국', chip: '금고', text: '서재 책장 뒤 벽면 금고 손잡이에 최근 억지로 열려다 긁힌 자국이 있음.' },
    study_pen: { title: '서재의 부러진 만년필 촉', chip: '만년필촉', text: '책상 아래에서 이니셜 "Y"가 각인된 고급 만년필의 부러진 촉이 발견됨. 최근에 부러진 듯 단면이 날카롭다.' },
    storage_blood: { title: '1층 창고의 피 묻은 공구·조각', chip: '피 묻은 공구', text: '구석 상자에서 오래된 피가 말라붙은 공구와 "...도윤"이라 적힌 찢긴 명찰 조각이 나옴.' },
    gallery_frame: { title: '2층 갤러리 액자 뒤 메모', chip: '액자메모', text: '비뚤어진 액자 뒤에서 찢긴 메모("3주 전 일을 입 다물지 않으면…")와 긴 머리카락이 발견됨.' },
    f1_pipe: { title: '1층 욕실 수직 배관', chip: '1층 배관', text: '1층 우측 욕실의 급수·배수 배관이 천장(2층 방향)으로 수직 연결되어 있음.' },
    water_noise: { title: '1층 객실 A 물소리 증언', chip: '물소리(샤워)', text: '1층 객실 A 천장 배관에서 10시 20분부터 밤새 샤워하는 듯한 물소리가 들렸다고 함.' },
    hidden_bath: { title: '2층 숨겨진 비밀 욕실', chip: '2층 비밀욕실', text: '위조 스티커 아래 숨겨져 있던 2층 비밀 욕실! 배수구에 오래된 마른 혈흔과 오늘 밤 뿌린 락스 냄새가 남아 있음.' },
    deduce_water: { kind: 'deduction', title: '[추론] 2층 위쪽 물 사용 흔적', chip: '2층 물소리', text: '1층 욕실 배관과 수직으로 이어진 2층 위쪽에서 10시 20분 이후 계속 물이 쓰였다. 하지만 현재 도면상 그 위치엔 벽만 그려져 있다.' },
    deduce_clock: { kind: 'deduction', title: '[추론] 서재 시계 15분 조작', chip: '15분 조작', text: '절대 시각(22:15 정전)과 서재 시계(22:30)를 대조해 보니, 서재 괘종시계가 15분 빠르게 조작되어 있었다!' },
    deduce_past: { kind: 'deduction', title: '[추론] 3주 전 또 다른 살인', chip: '3주 전 살인', text: '강태오는 피를 흘리지 않는 질식사로 숨졌다. 창고의 피 묻은 공구와 비밀 욕실의 마른 혈흔은 3주 전 실종된 김도윤의 흔적이다!' },
    baek_witness: { title: '백지우 자백 (동생 & 목격)', chip: '계단 발소리', text: '백지우는 실종자 김도윤의 동생. 10시 12분경 서재 쪽 둔탁한 소리와 2층 계단으로 올라가는 발소리를 듣고 도망침.' },
    yoon_break: { title: '윤서진의 만년필·거래 자백', chip: '상호 묵인', text: '윤서진은 3주 전 신우진의 살인을 눈치채고 강태오 살해를 공모했음을 실토했으나, 끝까지 신우진을 지목하진 않음.' },
    han_testimony: { kind: 'testimony', title: '[교차 증언] 한도현의 서재 퇴실', chip: '🗣️ 한도현:10시30분퇴실', text: '한도현은 금고 문제로 다툰 뒤 자신이 서재를 나올 때 시계가 10시 30분이었다고 주장한다.' },
    yoon_excuse: { kind: 'testimony', title: '[교차 증언] 윤서진의 만년필 변명', chip: '🗣️ 윤서진:낮에만년필', text: '윤서진은 서재 바닥의 부러진 만년필 촉을 낮에 업무 중 떨어뜨린 것이라고 둘러댔다.' },
    shin_confess: { kind: 'testimony', title: '[교차 증언] 신우진의 단독 범행 주장', chip: '🗣️ 신우진:단독시계조작', text: '신우진은 비밀 욕실이 들통나자 시계 조작과 락스 청소를 혼자 저질렀다고 주장하며 누군가를 감싸고 있다.' },
  },

  /** 추론 합쳐보기: 두 단서 → 새 추론 */
  recipes: [
    { pair: ['f1_pipe', 'water_noise'], result: 'deduce_water' },
    { pair: ['blackout', 'study_clock'], result: 'deduce_clock' },
    { pair: ['autopsy', 'storage_blood'], result: 'deduce_past' },
  ],

  rooms: {
    f1_parlor: { name: '1F 응접실', desc: '벽난로가 있는 응접실. 윤서진 비서가 정전 때 여기서 촛불을 켰다고 진술한 곳이다.', clues: [] },
    f1_storage: { name: '1F 창고', desc: '먼지 쌓인 창고 구석 상자에서 오래된 피가 말라붙은 공구와 찢긴 명찰 조각("...도윤")이 나왔다.', clues: ['storage_blood'] },
    f1_hall: { name: '1F 현관 홀', desc: '중앙 배전반에 22시 15분 벼락으로 인한 정전 로그가 정확히 찍혀 있다.', clues: ['blackout'] },
    f1_bath: { name: '1F 욕실', desc: '바닥은 보송보송하게 말라 있어 최근 사용한 흔적이 없다. 우측 구석에 2층으로 올라가는 굵은 수직 배관이 보인다.', clues: ['f1_pipe'] },
    f1_guest: { name: '1F 객실 A (백지우 투숙)', desc: '1F 욕실과 벽을 맞대고 있는 손님방이다. 침대 위에는 읽다 만 책이 놓여 있다.', clues: [] },
    f1_dining: { name: '1F 식당', desc: '저녁 식사 후 정리가 끝난 깨끗한 식당이다.', clues: [] },
    f2_study: { name: '2F 서재 (시체 발견 장소)', desc: '강태오의 시체(외상 없음, 질식 흔적)가 발견된 곳. 괘종시계는 10시 30분에 멈춰 있고, 벽면 금고 손잡이에 긁힌 자국과 책상 밑 부러진 만년필 촉이 있다.', clues: ['study_clock', 'study_safe', 'study_pen'] },
    f2_gallery: { name: '2F 갤러리', desc: '액자 하나가 비뚤어져 있고 그 뒤 수납함에서 찢긴 메모와 긴 머리카락이 발견되었다.', clues: ['gallery_frame'] },
    f2_master_fake: { name: '2F 침실', desc: '2층 북동쪽에 위치한 침실이다. 창문과 침대가 배치되어 있다.', clues: [] },
    f2_archive_fake: { name: '2F 서고', desc: '오래된 저택 서류와 책장이 쌓여 있는 방이다.', clues: [] },
    f2_master: { name: '2F 침실', desc: '1F 객실 A 바로 위층의 침실. 방 안에는 욕실이나 수도 시설이 전혀 없다.', clues: [] },
    f2_archive: { name: '2F 서고', desc: '오래된 저택 서류와 책장이 쌓여 있는 방.', clues: [] },
    f2_hidden: { name: '??? 숨겨진 2층 비밀 욕실', desc: '위조 도면 스티커를 벗겨내자 1층 욕실 배관 바로 위에 숨겨진 낡은 욕실이 드러났다! 배수구에 오래된 마른 혈흔과 오늘 밤 뿌린 락스 냄새가 남아 있다.', clues: ['hidden_bath'] },
  },

  /**
   * 용의자. 진술은 open: true인 것만 처음에 보이고, 나머지는 형사 질문(questions)으로 하나씩 열려요.
   * lie: 거짓말(evidence: 보유한 단서 ID와 입력 별칭). clue: 그 진술이 열리면 바로 얻는 단서.
   */
  suspects: [
    {
      id: 'shin', name: '신우진', role: '집사(관리인) · 46세', look: { color: '#0f766e', hair: 'short' },
      statements: [
        { id: 'shin_s1', open: true, text: '10시부터 10시 30분까지 저는 1층 복도에만 있었고, 2층 계단엔 발도 딛지 않았습니다.',
          lie: { evidence: { baek_witness: ['계단', '둔탁한 소리', '백지우'] }, reply: '어두운 복도에서 빗소리를 발소리로 착각한 게 분명합니다! 난 1층에 있었다고 몇 번을 말합니까!' } },
        { id: 'shin_s2', text: '그날 1층 배관이 원래 낡아서 비가 많이 오면 물소리가 종종 울리곤 합니다.' },
        { id: 'shin_s3', text: '2층에는 배관이나 화장실 자체가 없으니 위에서 물소리가 날 리가 없죠.',
          lie: { evidence: { hidden_bath: ['비밀 욕실', '2층 욕실', '혈흔'] }, reply: '그, 그걸 어떻게 벗겨냈소?! 그 방은 20년 전 도면에서 지워버린 곳인데…! 그래, 시계도 내가 돌렸고 락스도 내가 뿌렸소! 하지만 난 내 과거 일 때문에 혼자 한 짓이지 공범 따윈 없소!', clue: 'shin_confess' } },
        { id: 'shin_s4', text: '3주 전 실종된 김도윤 씨나 창고의 공구에 대해서는 전혀 아는 바가 없습니다.',
          lie: { evidence: { deduce_past: ['3주 전 살인'], storage_blood: ['공구', '김도윤', '명찰 조각'], gallery_frame: ['협박 메모', '갤러리 메모'] }, reply: '…젠장. 강태오 그 인간이 날 노예처럼 부려먹길래 내가 끝내려고 했을 뿐이오! 윤 비서는 아무 상관도 없는 사람이니 끌어들이지 마시오!' } },
      ],
      questions: [
        { id: 'shin_q1', prompt: '정전 전후로 1층 객실 쪽에서 물소리가 들렸다는 말이 있는데 아십니까?', unlocks: 'shin_s2' },
        { id: 'shin_q2', prompt: '그럼 2층 위쪽 배관에서 물이 쓰였을 가능성은 없습니까?', unlocks: 'shin_s3', after: 'shin_q1' },
        { id: 'shin_q3', prompt: '3주 전 그만둔 전임 비서 김도윤 씨에 대해서도 한 말씀 해주시죠.', unlocks: 'shin_s4', after: 'shin_q1' },
      ],
    },
    {
      id: 'han', name: '한도현', role: '조카 · 29세', look: { color: '#2563eb', hair: 'short' },
      statements: [
        { id: 'han_s1', open: true, text: '정전 때 제가 계단을 먼저 내려왔는지, 복도 끝에서 잠깐 섰는지 순서가 도무지 헷갈립니다.' },
        { id: 'han_s2', text: '서재에는 인사만 하러 들렀을 뿐, 금고나 유언장 쪽엔 손도 대지 않았습니다.',
          lie: { evidence: { study_safe: ['유언장', '서재 금고', '긁힌 자국'], yoon_excuse: ['낮에 만년필'] }, reply: '…알았어요! 빚 때문에 금고를 열려다 들켜서 크게 싸웠습니다. 하지만 내가 10시 30분에 나올 땐 삼촌은 살아 계셨고, 그때 서재 바닥엔 부러진 만년필 같은 건 없었어요!', clue: 'han_testimony' } },
        { id: 'han_s3', text: '서재 괘종시계로 정확히 10시 30분에 나와서 계단을 내려가는데, 그 직후 정전이 됐어요!',
          lie: { evidence: { blackout: ['정전', '10시 15분', '22:15', '정전 기록'], deduce_clock: ['15분', '시계 조작'] }, reply: '어…? 정전이 10시 15분이었다고요? 그럼 내가 나올 때 본 서재 시계가 15분이나 빨랐단 소리잖아요! 누군가 나한테 뒤집어씌우려고 시계를 돌린 겁니다!' } },
      ],
      questions: [
        { id: 'han_q1', prompt: '밤에 서재에는 무슨 일로 올라가셨습니까? 다툼은 없었나요?', unlocks: 'han_s2' },
        { id: 'han_q2', prompt: '서재에서 나온 정확한 시각을 기억하십니까?', unlocks: 'han_s3', after: 'han_q1' },
      ],
    },
    {
      id: 'baek', name: '백지우', role: '가정교사 · 27세', look: { color: '#9333ea', hair: 'long', glasses: true },
      statements: [
        { id: 'baek_s1', open: true, text: '정전 직전 복도에서 10시 30분을 알리는 괘종시계 타종 소리를 똑똑히 들었습니다.' },
        { id: 'baek_s2', text: '저는 밤 10시부터 내내 1층 객실 A 안에서 한 발짝도 나가지 않고 책만 읽었습니다.',
          lie: { evidence: { gallery_frame: ['갤러리', '머리카락', '협박 메모'] }, reply: '…사실 3주 전 실종된 전임 비서 김도윤이 제 오빠입니다. 10시 10분쯤 2층 갤러리에서 서류를 찾다가 서재 쪽 둔탁한 소리와 2층 계단 발소리를 듣고 겁먹어 1층 객실 A로 도망쳐 내려왔어요.', clue: 'baek_witness' } },
        { id: 'baek_s3', text: '10시 20분쯤부터 천장 배관에서 누가 밤새 샤워하는 것처럼 물소리가 계속 나더라고요.', clue: 'water_noise' },
      ],
      questions: [
        { id: 'baek_q1', prompt: '밤 10시 이후로 계속 객실 안에만 계셨던 게 맞습니까?', unlocks: 'baek_s2' },
        { id: 'baek_q2', prompt: '방 안에서 밤사이 특이한 소리라도 들은 건 없었나요?', unlocks: 'baek_s3', after: 'baek_q1' },
      ],
    },
    {
      id: 'yoon', name: '윤서진', role: '비서 · 31세', look: { color: '#b91c1c', hair: 'bun' },
      statements: [
        { id: 'yoon_s1', open: true, text: '정전 전후로 비가 너무 세게 와서 복도 발소리인지 빗소리인지 구분이 안 됐습니다.' },
        { id: 'yoon_s2', text: '저는 저녁 이후 2층 서재에 들어간 적도 없고, 제 물건을 떨어뜨린 적도 없습니다.',
          lie: { evidence: { study_pen: ['만년필', '부러진 만년필', '이니셜'], han_testimony: ['한도현', '10시 30분 퇴실'] }, reply: '그, 그건 낮에 업무 보다가 떨어뜨린 걸 겁니다! 한 도련님이 밤에 못 봤다고 해도 그건 어두워서 못 본 거겠죠!', clue: 'yoon_excuse' } },
        { id: 'yoon_s3', text: '집사 신우진 씨의 과거 일이나 3주 전 사건에 대해서는 전혀 모르고, 그와 거래한 적도 없습니다.',
          lie: { evidence: { shin_confess: ['단독 시계 조작', '신우진 자백'], deduce_past: ['3주 전 살인'] }, reply: '…그만하세요. 신우진 씨가 시계까지 혼자 했다고 뒤집어쓰려 했나요? 맞아요, 내가 강태오에게 수면제를 먹이고 끝냈습니다. 서로 약점 때문에 거래했을 뿐이에요!', clue: 'yoon_break' } },
      ],
      questions: [
        { id: 'yoon_q1', prompt: '저녁 식사 이후에 2층 서재 쪽에 들르신 적은 없습니까?', unlocks: 'yoon_s2' },
        { id: 'yoon_q2', prompt: '집사 신우진 씨나 3주 전 비서 실종 사건에 대해 아시는 게 있나요?', unlocks: 'yoon_s3', after: 'yoon_q1' },
      ],
    },
  ],

  /** 동선 타임라인: 장소 카드를 시간 칸에 끌어다 놓고 검증 */
  timeline: {
    title: '🕒 22:00 ~ 22:30 용의자 동선 타임라인',
    slots: [
      { time: '22:00~22:10', note: '정전 전' },
      { time: '22:10~22:15', note: '다툼·정전 직전' },
      { time: '22:15~22:18', note: '⚡ 낙뢰 정전', hot: true },
      { time: '22:18~22:30', note: '정전 복구 후' },
    ],
    places: [
      { id: 'f1', label: '1F 복도·객실' },
      { id: 'parlor', label: '1F 응접실' },
      { id: 'study', label: '2F 서재', tone: 'red' },
      { id: 'gallery', label: '2F 갤러리·홀' },
      { id: 'secret', label: '2F ???(비밀공간)', found: '2F 비밀욕실', tone: 'violet' },
    ],
    /** 맞아야 하는 칸만: 용의자 → { 시간칸 번호: 장소 id } */
    answer: { han: { 1: 'study', 2: 'f1' }, yoon: { 2: 'study' }, shin: { 3: 'secret' }, baek: { 1: 'gallery', 3: 'f1' } },
    ok: '✓ 동선 모순 검증 완료: 정전 직전 한도현·백지우의 2F 목격, 정전 중 윤서진의 서재 침입, 정전 후 신우진의 비밀욕실 세척 동선이 완벽히 맞아떨어집니다!',
    bad: '△ 동선 재확인 필요: 한도현·백지우의 정전 전후 이동과, 정전 중·직후 진범·공범의 2층 동선을 다시 맞춰 보세요.',
  },

  /**
   * 최종 조서 봉인: 단서 clues개 이상 + 거짓말 돌파 broken번 이상이면 열림. 제출은 submits번까지
   */
  reportSeal: { clues: 6, broken: 3, submits: 3 },

  /**
   * 최종 조서: 칸마다 정답 목록 (띄어쓰기 무시). 틀려도 힌트 없이 일치/불일치만.
   * unlock: 이 중 하나라도 해내면 칸이 열려요 ('clue:단서id' 확보, 'broken:진술id' 돌파). 없으면 봉인이 풀릴 때 바로 열림.
   * 열리기 전엔 칸 이름도 ??? 로 가려요.
   */
  report: [
    { id: 'culprit', label: '1. 오늘 밤 주범 (실행)', short: '오늘 밤 주범', placeholder: '이름', answers: ['윤서진', '윤비서', '비서'] },
    { id: 'accomplice', label: '2. 과거 살인·공범', short: '과거 살인·공범', placeholder: '이름', answers: ['신우진', '신집사', '집사'],
      unlock: ['clue:storage_blood', 'clue:deduce_past', 'broken:shin_s4'] },
    { id: 'space', label: '3. 숨겨진 공간', short: '숨겨진 공간', placeholder: '도면 위조 위치', answers: ['비밀욕실', '2층비밀욕실', '2층욕실', '숨겨진욕실', '비밀화장실', '2층화장실', '욕실', '화장실'],
      unlock: ['clue:hidden_bath'] },
    { id: 'clock', label: '4. 시계 조작 오차', short: '시계 조작 오차', placeholder: '예: OO분', answers: ['15분', '15', '+15분', '15분빠름', '15분빠르게'],
      unlock: ['clue:deduce_clock', 'broken:han_s3'] },
  ],

  /** 제출 기회를 다 쓰면 */
  failed: {
    stamp: '수사 실패',
    title: '검찰 송치 실패 / 영장 기각',
    story: [
      '세 번의 보고서가 모두 반려되었습니다. 증거와 진술이 맞물리지 않는 조서로는 영장을 받을 수 없었습니다.',
      '용의자들은 저택을 떠났고, 강태오의 죽음과 3주 전의 실종은 다시 어둠 속에 묻혔습니다.',
    ],
  },

  solved: {
    stamp: '사건 종결 · 진범 검거',
    title: '주범 윤서진 · 공범 신우진 검거',
    story: [
      '3주 전 집사 신우진은 전임 비서 김도윤을 살해한 뒤 강태오에게 약점을 잡혀 노예처럼 착취당하고 있었습니다. 이를 눈치챈 현 비서 윤서진이 개인적 원한으로 신우진과 거래를 맺었고, 미리 서재 시계를 15분 빠르게 조작해 둔 뒤 22:15 정전 틈을 타 수면제로 잠든 강태오를 질식 살해했습니다.',
      '두 사람은 끝까지 서로를 감싸며 시계를 15분 빠르게(10:30) 조작하고, 2층 비밀 욕실에서 3주 전 흔적까지 락스로 씻어냈습니다. 하지만 강태오의 무출혈 사인과 과거 피 묻은 공구의 괴리, 그리고 1층 배관으로 새어 나온 물소리가 두 공범의 묵인을 무너뜨렸습니다.',
    ],
  },
};
