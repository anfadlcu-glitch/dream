// 분류·장르·신고 사유 같은 정해진 목록
export const CATEGORIES = { original: '1차 창작', fanfic: '2차 창작', dream: '드림' };
export const FORMATS = { interactive: '인터랙티브', general: '일반' };
export const GENRES = ['로맨스', '로맨스판타지', '판타지', '현대판타지', '무협', '학원', '일상', '코미디', '공포', '추리·미스터리', 'SF', 'BL', 'GL', '기타'];
export const MAX_GENRES = 5;
export const COVER_SOURCES = {
  self: '직접 그림',
  commission: '커미션',
  free: '프리소스',
  ai: 'AI 생성',
};
export const REPORT_REASONS = {
  spam: '광고·도배',
  sexual: '선정적인 내용',
  violence: '폭력·잔인함',
  hate: '혐오·차별',
  copyright: '저작권 침해·무단 도용',
  other: '기타',
};
/** 지뢰(트리거) 태그 빠른 선택 (직접 입력도 가능) */
export const TRIGGER_PRESETS = ['사망', '유혈', '자해', '학대', '집착', '감금', '불륜', '임신', '수위', '공포'];
/** 드림주 외모 묘사 */
export const APPEARANCES = { none: '외모 묘사 없음 (자유 이입)', described: '외모 묘사 있음' };
/** 여운 키워드 (supabase/schema.sql의 목록과 같아야 해요. 테스트로 확인) */
export const AFTERGLOW_KEYWORDS = ['새벽감성', '뒤통수', '쌍방구원', '여운', '설렘', '눈물버튼', '소름', '힐링', '집착', '구원서사', '반전', '사이다'];
