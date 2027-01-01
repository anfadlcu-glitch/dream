import { readSfxTag } from '../../engine/sfx-word.js?v=sw1';
import { readFxTag } from './fx-tag.js?v=fxs3';
const TITLES = {
  story_vn: '스토리형 블럭 보며 고치기',
  market: '중고거래 보며 고치기', delivery: '배달 주문 보며 고치기',
  live: '방송 보며 고치기', board: '게시판 보며 고치기',
  messenger: '카톡 보며 고치기', guild: '서버 채팅 보며 고치기', dm: 'DM 보며 고치기',
  discord_voice: '디스코드 통화 보며 고치기', paperboard: '3D 자유 종이 · 보드 스튜디오',
  passport: '여권 도장 보며 고치기', document_sheet: '서류 보며 고치기', twitter_x: 'X 타임라인 보며 고치기',
  inkdraw: '이어그리기 보며 고치기', wires: '전선 끼우기 보며 고치기',
};

const SMALL_NOTICES = { push: '앱 푸시 알림', toast: '토스트 알림', widget: '시간 위젯' };

export function visualBlockTitle(unit) {
  if (unit.type === 'call' && unit.visual === true) return '통화 보며 고치기';
  if (unit.blocked) return '';
  if (unit.type === 'notify' && unit.block?.app === '카톡' && /^\s*\[알림\s*[:：]\s*(?:카톡|카카오톡)\s*\]/.test(unit.raw)) return '카톡 알림 보며 고치기';
  if (unit.type === 'notice' && unit.block?.style === 'quest' && /^\s*\[공지\s*[:：]\s*퀘스트/.test(unit.raw)) return '퀘스트 알림 보며 고치기';
  if (unit.type === 'notice' && unit.block?.style === 'disaster' && /^\s*\[공지\s*[:：]\s*재난/.test(unit.raw)) return '재난문자 보며 고치기';
  if (unit.type === 'notice' && Object.hasOwn(SMALL_NOTICES, unit.block?.style ?? '') && /^\s*(?:\[(?:소리|화면)[^\]]*\]\s*)*\[공지\s*[:：]\s*(?:푸시|토스트|위젯)/.test(unit.raw)) return `${SMALL_NOTICES[unit.block.style]} 보며 고치기`;
  if (unit.type === 'deposit') return unit.block?.style === 'book' ? '통장 보며 고치기' : '입금 알림 보며 고치기';
  if (unit.type === 'cut' && unit.block?.style === 'title') return '장면 전환 보며 고치기';
  // 일반 선택지만 (타이머·침묵·통화 중 선택지는 제외). 들여쓰지 않은 줄이 모두 ? 줄이어야 해요
  if (unit.type === 'choice' && !unit.block?.timer && !unit.block?.silence && unit.block?.style !== 'call'
    && /^\s*\?/.test(unit.raw) && !/^(?!\?)\S/m.test(unit.raw)) return '선택지 보며 고치기';
  // 무전기·캐비닛은 모양이 달라서 빼요 (사물함 장면도 불빛 규칙이 따로 있어요)
  if (unit.type === 'tune' && unit.block?.variant !== 'walkie' && /^\s*\[(?:주파수|라디오)\s*[:：]/.test(unit.raw)) return '라디오 주파수 보며 고치기';
  if (unit.type === 'flashlight' && !unit.block?.cabinet && !/^0001~0006은/.test(unit.block?.clue ?? '') && /^\s*\[손전등/.test(unit.raw)) return '손전등 보며 고치기';
  if (unit.type === 'breath' && /^\s*\[과호흡[^\n]*$/.test(unit.raw.trimEnd())) return '과호흡 보며 고치기';
  if (unit.type === 'system' && /^\s*\[(?:시스템|경고)(?:\s*[:：][^\]]*)?\]/.test(unit.raw)) return unit.block?.style === 'warning' ? '경고창 보며 고치기' : '시스템창 보며 고치기';
  if (['narration', 'effect', 'dialogue'].includes(unit.type) && readSfxTag(unit.raw)) return '효과글자 보며 고치기';
  // [효과: 꽃잎] · [화면: 문틈 빛]: 슬라이더로 조절해요 (진동처럼 조절할 게 없으면 제외)
  if (['narration', 'effect', 'photo', 'imageScene', 'cctv'].includes(unit.type) && readFxTag(unit.raw)) return '화면 효과 보며 고치기';
  return TITLES[unit.type] ?? '';
}

const OPEN_AFTER_INSERT = new Set([
  'screen:story-vn', 'screen:sfxword',
  'paper:document_sheet', 'paper:paperboard', 'paper:passport',
  'talk:market', 'talk:delivery', 'talk:dm', 'talk:live', 'talk:guild', 'talk:anon', 'talk:fictionForum',
  'talk:school', 'talk:xTimeline', 'talk:call', 'notice:카톡', 'notice:퀘스트', 'notice:재난', 'cut:title', 'flow:choice', 'device:inkdraw', 'device:wires', 'fx:system', 'fx:warning', 'notice:기본', 'notice:경고', 'notice:푸시', 'notice:토스트', 'notice:위젯', 'device:deposit', 'device:tune', 'device:flashlight', 'fx:breath',
]);

export function openVisualAfterInsert(item, mode, raw) {
  return !raw && mode === 'form' && OPEN_AFTER_INSERT.has(item.id);
}
