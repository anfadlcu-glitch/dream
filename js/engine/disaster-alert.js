// 긴급재난문자 [공지: 재난] — 기본은 글 사이 카드, 양식 '경보'는 화면 전체가 붉게 번쩍이는 휴대폰 경보.
//
//   [공지: 재난 · 경보] 해월시청 | 오늘 23:00부터 야간 통행이 제한됩니다.
//     종류: 위급재난문자
//
// 꾸미기는 정해진 이름만 (작가가 CSS를 넣을 수 없게).

export const DISASTER_LOOKS = { 경보: 'alarm' };
export const DISASTER_LOOK_NAMES = { alarm: '경보' };
export const DISASTER_KINDS = { 위급재난문자: 'critical', 긴급재난문자: 'emergency', 안전안내문자: 'safety' };
export const DISASTER_KIND_NAMES = { critical: '위급재난문자', emergency: '긴급재난문자', safety: '안전안내문자' };

/** 양식 낱말 → look (모르면 null) */
export const disasterLook = (word) => DISASTER_LOOKS[String(word ?? '').replace(/\s/g, '')] ?? null;

/** 들여쓴 줄 하나. 문제가 있으면 안내 문장 */
export function readDisasterLine(block, line) {
  const m = String(line).match(/^종류\s*[:：]\s*(.*)$/);
  if (!m) return '재난문자 칸은 종류: 위급재난문자 · 긴급재난문자 · 안전안내문자 로 써 주세요.';
  const kind = DISASTER_KINDS[m[1].replace(/\s/g, '')];
  if (!kind) return '종류는 위급재난문자 · 긴급재난문자 · 안전안내문자 중에서 골라 주세요.';
  if (kind === 'emergency') delete block.kind;
  else block.kind = kind;
  return '';
}

/** 저장 정리 */
export function normalizeDisasterAlert(block) {
  if (block.style !== 'disaster') {
    delete block.kind;
    return block;
  }
  if (!Object.hasOwn(DISASTER_LOOK_NAMES, block.look)) delete block.look;
  if (!Object.hasOwn(DISASTER_KIND_NAMES, block.kind) || block.kind === 'emergency') delete block.kind;
  return block;
}

/** 원고로 다시 쓰기 (보며 고치기) */
export function writeDisasterSource({ prefix = '', indent = '  ', look, label, text, kind, deco = '' }) {
  const clean = (v) => String(v ?? '').replace(/[\r\n|\]]/g, ' ').trim();
  const head = `${prefix}[공지: 재난${look === 'alarm' ? ' · 경보' : ''}] ${clean(label)} | ${clean(text)}`;
  return [head, deco && `${indent}${deco}`, kind && kind !== 'emergency' && look === 'alarm' && `${indent}종류: ${DISASTER_KIND_NAMES[kind]}`].filter(Boolean).join('\n');
}
