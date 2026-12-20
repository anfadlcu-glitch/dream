// 퀘스트 알림 [공지: 퀘스트 · 홀로그램/영화/웹툰]의 양식(look)과 칸들.
// 꾸미기는 정해진 양식 3개만 (작가가 CSS를 넣을 수 없게).
//
//   [공지: 퀘스트 · 홀로그램] 3층 음악실의 피아노 | 자정 전에 음악실 피아노를 확인하세요.
//     표시: 긴급
//     목표: 음악실 문 열기
//     목표: 피아노 뚜껑 열기 (0/1)
//     보상: 호감도 +1 · 단서 1개
//     제한: 00:59:59
//     실패: ???
//     대사: …나한테만 보이는 거야?
//   ? 수락한다
//   ? 거절한다

export const QUEST_LOOKS = { 홀로그램: 'holo', 영화: 'cinema', 웹툰: 'comic' };
export const QUEST_LOOK_NAMES = { holo: '홀로그램', cinema: '영화', comic: '웹툰' };
export const QUEST_LIMITS = { goals: 4, goal: 40, field: 40, tag: 16, line: 60, buttons: 4 };

/** 칸 이름 ↔ 원고 낱말 */
export const QUEST_FIELDS = { tag: '표시', reward: '보상', limit: '제한', fail: '실패', line: '대사' };
const FIELD_WORDS = { 표시: 'tag', 보상: 'reward', 제한: 'limit', 실패: 'fail', 대사: 'line' };
const fieldMax = (key) => (key === 'tag' ? QUEST_LIMITS.tag : key === 'line' ? QUEST_LIMITS.line : QUEST_LIMITS.field);

const str = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** 양식 낱말(홀로그램·영화·웹툰) → look. 모르면 null */
export function questLook(word) {
  return QUEST_LOOKS[String(word ?? '').replace(/\s/g, '')] ?? null;
}

/** 양식이 있는 퀘스트 알림인지 */
export const isQuestLook = (block) => block?.type === 'notice' && block.style === 'quest' && Object.hasOwn(QUEST_LOOK_NAMES, block.look);

/** 창 안 버튼을 눌러야 넘어가는 퀘스트 알림인지 (버튼이 있을 때만 멈춤) */
export const hasQuestButtons = (block) => isQuestLook(block) && Array.isArray(block.buttons) && block.buttons.length > 0;

/** 들여쓴 줄 하나 읽기. 문제가 있으면 안내 문장을 돌려줘요 */
export function readQuestLine(block, line) {
  const m = String(line).match(/^(목표|표시|보상|제한|실패|대사)\s*[:：]\s*(.*)$/);
  if (!m) return '퀘스트 칸은 목표: / 보상: / 제한: / 실패: / 표시: / 대사: 로 써 주세요.';
  const value = m[2].trim();
  if (!value) return `${m[1]}: 뒤에 내용을 써 주세요.`;
  if (m[1] === '목표') {
    block.goals ??= [];
    if (block.goals.length >= QUEST_LIMITS.goals) return `목표는 ${QUEST_LIMITS.goals}개까지예요.`;
    block.goals.push(value.slice(0, QUEST_LIMITS.goal));
    return value.length > QUEST_LIMITS.goal ? `목표는 ${QUEST_LIMITS.goal}자까지만 보여요.` : '';
  }
  const key = FIELD_WORDS[m[1]];
  const max = fieldMax(key);
  block[key] = value.slice(0, max);
  return value.length > max ? `${m[1]}은(는) ${max}자까지만 보여요.` : '';
}

/** 저장·불러오기 때 정리: 정해진 양식과 짧은 글만 남겨요 */
export function normalizeQuestNotice(block) {
  if (block.style !== 'quest' || !Object.hasOwn(QUEST_LOOK_NAMES, block.look)) {
    for (const key of ['goals', 'tag', 'reward', 'limit', 'fail', 'line', 'buttons']) delete block[key];
    if (block.style !== 'disaster') delete block.look; // 재난문자의 양식은 disaster-alert.js가 정리
    return block;
  }
  const goals = (Array.isArray(block.goals) ? block.goals : []).map((g) => str(g, QUEST_LIMITS.goal)).filter(Boolean).slice(0, QUEST_LIMITS.goals);
  if (goals.length) block.goals = goals;
  else delete block.goals;
  for (const key of Object.keys(QUEST_FIELDS)) {
    const value = str(block[key], fieldMax(key));
    if (value) block[key] = value;
    else delete block[key];
  }
  if (block.buttons !== undefined) {
    const buttons = (Array.isArray(block.buttons) ? block.buttons : []).filter((b) => b && typeof b === 'object' && !Array.isArray(b)).slice(0, QUEST_LIMITS.buttons);
    if (buttons.length) block.buttons = buttons;
    else delete block.buttons;
  }
  return block;
}

/** "목표: 피아노 뚜껑 열기 (0/1)" → { text, done, total } (진행 숫자가 없으면 done·total 없음) */
export function questGoalParts(goal) {
  const m = String(goal ?? '').match(/^(.*?)\s*\((\d{1,3})\s*\/\s*(\d{1,3})\)\s*$/);
  if (!m) return { text: String(goal ?? '') };
  return { text: m[1], done: Number(m[2]), total: Number(m[3]) };
}
