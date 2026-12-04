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
