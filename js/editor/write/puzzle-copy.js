import { walkieChannel } from '../../engine/walkie.js';
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { COURT_PAGE_LIMIT, COURT_NOTE_LIMIT, courtScoreFrame, readCourtGoal } from '../../engine/court.js?v=fxs2';
import { parseTapScore } from '../../engine/tapscore.js';
import { youtubeClip } from '../../engine/youtube-music.js';
import { field } from '../ui.js';
import { JOURNAL_LIMITS, JOURNAL_HAND_WORDS } from '../../engine/journal.js?v=album1';
import { SPORT_LIMITS } from '../../engine/sports.js?v=stg11';
import { readFxColor, readFxSize, readFxGlyph } from '../../engine/effect-options.js?v=fxs2';

const CABINET_FIELDS = [['text', '보관실 안내 (선택)', 250], ['seven', '7번에 넣을 단서', 300, 'required'], ['eight', '8번에 넣을 단서', 300, 'required']];
const FORM = {
  'screen:cabinet-dark': CABINET_FIELDS,
  'screen:cabinet-bright': CABINET_FIELDS,
  'device:youtubeMusic': [
    ['url', '유튜브 주소', 2048], ['startSec', '시작초', 5], ['endSec', '끝초', 5], ['title', '곡 제목', 120],
  ],
  'paper:managerNote': [['title', '노트 제목 (선택)', 60], ['pages', '노트 내용 (한 줄에 한 장)', COURT_PAGE_LIMIT * (COURT_NOTE_LIMIT + 1), 'required-multi']],
  'device:tapscore': [['scores', '시작 점수 → 목표 점수', 20, 'required', '17:24 -> 25'], ['title', '상단 표시 이름 (선택)', 24, '', '4세트']],
  'device:scoreboard': [['home', '왼쪽 팀 이름 (선택)', 24], ['away', '오른쪽 팀 이름 (선택)', 24],
    ['scores', '점수 순서 (한 줄에 하나) 또는 24:24 -> 25', COURT_PAGE_LIMIT * 15, 'required-multi'],
    ['auto', '점수 순서가 저절로 넘어가게 (실시간 중계)', 0, 'check'],
    ['homeColor', '왼쪽 팀 숫자 색 (선택: 빨강·주황·파랑·남색… 또는 #e5484d)', 20, '', '주황'],
    ['awayColor', '오른쪽 팀 숫자 색 (선택)', 20, '', '남색']],

  'device:flashlight': [
    ['text', '화면에 보일 설명', 500, 'multi'],
    ['clue', '비춰서 찾을 단서', 200, 'required'],
    ['taboo', '비추면 안 되는 대상 (선택)', 200],
    ['size', '불빛 원 크기 (선택: 작게·보통·크게·아주 크게, 또는 24~140)', 8, '', '보통'],
    ['light', '불빛 색 (선택: 햇빛·달빛·촛불·네온 또는 #ffcc00)', 20, '', '햇빛'],
    ['dark', '어둠 색 (선택: 남색·짙은보라·짙은빨강 등)', 20, '', '남색'],
  ],
  'device:receive': [
    ['prompt', '안내 문구', SPORT_LIMITS.prompt, 'required', '공이 닿는 순간 받아내세요.'],
    ['speed', '다가오는 시간 (초, 0.45~10)', 5, '', '1.8'],
    ['ball', '모양 이모지 (선택, 비우면 배구공)', 8, '', '🏀'],
    ['perfect', '완벽했을 때 (선택)', SPORT_LIMITS.prompt], ['good', '좋음일 때 (선택)', SPORT_LIMITS.prompt], ['miss', '놓쳤을 때 (선택)', SPORT_LIMITS.prompt],
  ],
  'device:catchball': [
    ['prompt', '안내 문구', SPORT_LIMITS.prompt, 'required', '공이 날아온다!'],
    ['speed', '날아오는 시간 (초, 0.5~10)', 5, '', '2.2'],
    ['ball', '공 모양 이모지 (선택, 비우면 배구공)', 8, '', '⚽'],
    ['success', '잡았을 때 (선택)', SPORT_LIMITS.prompt], ['fail', '놓쳤을 때 (선택)', SPORT_LIMITS.prompt],
  ],
  'device:jigsaw': [['title', '퍼즐 제목 (선택)', 60], ['text', '조각을 맞춘 뒤 보여 줄 문구', 600, 'required-multi']],
  'device:walkie': [['target', '정답 채널 (1~16)', 2, 'required', '4'], ['line', '수신할 대사', 300, 'required']],
  'device:tune': [['target', '정답 주파수 (MHz)', 6, 'number'], ['line', '주파수를 맞추면 나올 대사', 300, 'required']],
  'fx:breath': [['text', '숨을 고르기 전에 보여 줄 문구', 1000, 'required']],
  'fx:teary': [['text', '흐려진 채 보일 문장', 300, 'required'], ['blinks', '깜빡일 횟수 (선택, 1~5)', 1, '', '2']],

  // 종이·알림: 예시 대신 작가가 쓴 문구로 넣기
  'paper:postit': [
    ['title', '게시판 이름 (선택)', 40, '', '예: 교실 뒤 게시판'],
    ['yellow', '노랑 포스트잇 (한 줄에 한 장)', 600, 'multi'],
    ['pink', '분홍 포스트잇 (한 줄에 한 장)', 600, 'multi'],
    ['sky', '하늘 포스트잇 (한 줄에 한 장)', 600, 'multi'],
    ['green', '연두 포스트잇 (한 줄에 한 장)', 600, 'multi'],
    ['purple', '보라 포스트잇 (한 줄에 한 장)', 600, 'multi'],
  ],
  'paper:journal': [
    ['book', '노트 이름', JOURNAL_LIMITS.book, 'required', '예: 연습 노트'],
    ['date', '날짜 (선택)', JOURNAL_LIMITS.date, '', '4월 12일'],
    ['text', '오늘 쓸 내용', JOURNAL_LIMITS.text, 'required-multi'],
    ['tears', '눈물 뚝뚝', JOURNAL_LIMITS.tears, 'drop-count'],
    ['doodle', '지난 장에 남은 낙서 (선택, 한 줄에 하나 · 글씨: 흘림/동글/꾹꾹/빨간펜)', JOURNAL_LIMITS.doodles * (JOURNAL_LIMITS.doodle + 8), 'multi', '흘림 | 오야오야, 이 주장의 마음을 몰라주다니 슬퍼~'],
    ['up', '지난 장을 위로 넘기기 (안 고르면 왼쪽)', 0, 'check'],
  ],
  'paper:album': [
    ['title', '사진첩 제목 (선택)', 40, '', '네코마 3학년'],
    ['photos', '사진 (한 줄에 한 장 · img-… | 메모, 또는 사진 없이 장면 글)', 8 * 160, 'required-multi', 'img-abc123 | 합숙 마지막 날'],
    ['last', '마지막 빈 장의 글 (선택)', 120, '', '다음 사진은, 우리가.'],
  ],
  'paper:poster': [
    ['title', '안내문 제목', 60, 'required', '예: 야간 경비 근무 수칙'],
    ['lines', '내용 (한 줄씩)', 1500, 'required-multi', '1. 밤 12시 이후에는 3층에 올라가지 마십시오.'],
    ['old', '바랜 종이로 보이기', 0, 'check'],
  ],
  'fx:system': [['title', '창 제목 (선택)', 40], ['text', '창에 보일 내용', 300, 'required']],
  'fx:warning': [['title', '경고 제목 (선택)', 40], ['text', '경고 내용', 300, 'required']],
  'notice:기본': [['text', '공지 내용', 300, 'required']],
  'notice:경고': [['text', '경고 내용', 300, 'required']],
  'notice:토스트': [['text', '알림 내용', 200, 'required']],
  'notice:카톡': [['label', '보낸 사람', 40, 'required', '예: 최종수'], ['text', '메시지', 200, 'required'], ['time', '시간 (선택)', 5, '', '예: 17:05']],
  'notice:푸시': [['label', '앱 이름', 30, 'required', '예: 메시지'], ['text', '알림 내용', 200, 'required']],
  'notice:위젯': [['label', '시간 (24시간제)', 5, 'required', '01:02'], ['text', '옆에 보일 글', 100, 'required']],
  'notice:시계': [['time', '시간 (24시간제)', 5, 'required', '01:14'], ['date', '날짜 (선택)', 40, '', '12월 5일 토요일'], ['status', '상태 (선택)', 40, '', '배터리 3%']],
  'notice:재난': [['label', '보낸 곳', 30, 'required', '예: 해월시'], ['text', '문자 내용', 300, 'required']],
  'notice:퀘스트': [['label', '퀘스트 제목', 40, 'required'], ['text', '자세한 내용', 300, 'required']],
};

/** 한 줄 칸: 줄바꿈 없이, 금지 기호 없이 */
const oneLine = (value, banned = '') => {
  const text = String(value ?? '').trim();
  return /[\r\n]/.test(text) || [...banned].some((c) => text.includes(c)) ? null : text;
};
/** 여러 줄 칸의 각 줄이 원고 문법(# ? @ [ // ->)으로 읽히지 않게 */
const SYNTAX_START = /^(?:#|\?|@|\[|\/\/|->)/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const NOTICE_LABEL = { 'notice:푸시': true, 'notice:위젯': true, 'notice:재난': true, 'notice:퀘스트': true };

const POSTIT_COLORS = { yellow: '노랑', pink: '분홍', sky: '하늘', green: '연두', purple: '보라' };

export const hasPuzzleCopy = (id) => Object.hasOwn(FORM, id);

export function puzzleCopyLines(id, values) {
  const split = (key, v) => String(v ?? '').split(/\r?\n/).filter((s) => s.trim()).map((s) => `${key}: ${s}`);
  const target = String(values.target ?? '').trim() || '98.5';
  const rows = (value) => String(value ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  switch (id) {
    case 'device:youtubeMusic': {
      const url = String(values.url ?? '').trim();
      const title = String(values.title ?? '').trim();
      const clip = youtubeClip(url, values.startSec, values.endSec);
      if (!clip || !title || title.length > 120 || /[\]|\r\n]/.test(title + url)) return null;
      return [`[유튜브노래: ${url} | ${clip.startSec} | ${clip.endSec} | ${title}]`];
    }
    case 'paper:managerNote': {
      const title = String(values.title ?? '').trim();
      const pages = rows(values.pages);
      if (/[\]\r\n]/.test(title) || title.length > 60 || !pages.length || pages.length > COURT_PAGE_LIMIT ||
          pages.some((line) => line.includes('|') || line.length > COURT_NOTE_LIMIT)) return null;
      return [`[매니저 노트${title ? ': ' + title : ''}] ${pages.join(' | ')}`];
    }
    case 'device:tapscore': {
      const label = String(values.title ?? '').trim();
      const cue = !/[\]|\r\n]/.test(label) && parseTapScore(`${values.scores ?? ''} | ${label}`);
      if (!cue) return null;
      return [`[상단 점수판: ${cue.home}:${cue.away} -> ${cue.target}${label ? ` | ${label}` : ''}]`];
    }
    case 'device:scoreboard': {
      const home = String(values.home ?? '').trim() || '우리 팀';
      const away = String(values.away ?? '').trim() || '상대 팀';
      if ([home, away].some((name) => /[\]|\r\n]/.test(name) || name.length > 24)) return null;
      // 팀 색: 정해 둔 색 이름이나 #색 코드만 (못 읽으면 다시 쓰게)
      const tint = [values.homeColor, values.awayColor].map((v) => String(v ?? '').trim());
      if (tint.some((v) => v && !readFxColor(v))) return null;
      const colorPart = tint.some(Boolean) ? ` | 색: ${tint.map((v) => v || '기본').join(', ')}` : '';
      const scoreLines = rows(values.scores);
      const goal = scoreLines.length === 1 && readCourtGoal(scoreLines[0]);
      if (goal) return [`[점수판: ${home} | ${away}${colorPart}] ${goal.home}:${goal.away} -> ${goal.targetHome}`];
      const scores = scoreLines.map(courtScoreFrame);
      if (!scores.length || scores.length > COURT_PAGE_LIMIT || scores.some((score) => score === null)) return null;
      return [`[점수판: ${home} | ${away}${values.auto ? ' | 자동' : ''}${colorPart}] ${scores.join(' | ')}`];
    }
    case 'screen:cabinet-dark':
    case 'screen:cabinet-bright': {
      const seven = oneLine(values.seven, ''), eight = oneLine(values.eight, ''), caption = oneLine(values.text, '');
      if (!seven || !eight || caption === null) return null;
      return [id.endsWith('bright') ? '[캐비닛: 밝음]' : '[캐비닛: 어둠]',
        ...split('설명', caption), `7번: ${seven}`, `8번: ${eight}`];
    }
    case 'device:flashlight': {
      if (!values.clue?.trim()) return null;
      const look = [['크기', values.size, readFxSize], ['빛', values.light, readFxColor], ['어둠', values.dark, readFxColor]]
        .filter(([, v]) => String(v ?? '').trim());
      if (look.some(([, v, read]) => read(String(v).trim()) === null)) return null;
      return ['[손전등]', ...split('설명', values.text), ...split('단서', values.clue), ...split('금기', values.taboo),
        ...look.map(([key, v]) => `${key}: ${String(v).trim()}`)];
    }
    case 'device:receive':
    case 'device:catchball': {
      const receive = id === 'device:receive';
      const prompt = oneLine(values.prompt, '');
      const speed = String(values.speed ?? '').trim();
      const seconds = speed ? Number(speed) : NaN;
      const [min, max] = receive ? SPORT_LIMITS.receiveMs : SPORT_LIMITS.catchMs;
      const ball = String(values.ball ?? '').trim();
      if (!prompt || SYNTAX_START.test(prompt) || (speed && !(seconds * 1000 >= min && seconds * 1000 <= max)) || (ball && !readFxGlyph(ball))) return null;
      const outcomes = receive ? [['완벽', values.perfect], ['좋음', values.good], ['놓침', values.miss]] : [['성공', values.success], ['실패', values.fail]];
      if (outcomes.some(([, v]) => oneLine(v, '') === null)) return null;
      const tail = [speed ? `${seconds}초` : '', ball].filter(Boolean).join(' | ');
      return [`[${receive ? '타이밍 맞추기' : '공잡기'}${tail ? `: ${tail}` : ''}] ${prompt}`,
        ...outcomes.filter(([, v]) => String(v ?? '').trim()).map(([key, v]) => `  ${key}: ${String(v).trim()}`)];
    }
    case 'device:jigsaw':
      if (!values.text?.trim() || /\]/.test(values.title ?? '')) return null;
      return [values.title?.trim() ? `[조각퍼즐: ${values.title}]` : '[조각퍼즐]', ...split('내용', values.text)];
    case 'device:walkie': {
      const line = oneLine(values.line, '');
      const channel = walkieChannel(target);
      return line && channel ? [`[무전기: ${channel}]`, `성공대사: ${line}`] : null;
    }
    case 'device:tune':
      if (!values.line?.trim() || !/^\d+(?:\.\d+)?$/.test(target) || Number(target) < 88 || Number(target) > 108) return null;
      return [`[주파수: ${target}]`, ...split('성공대사', values.line)];
    case 'fx:teary': {
      const text = oneLine(values.text, '');
      const blinks = String(values.blinks ?? '').trim();
      if (!text || (blinks && !/^[1-5]$/.test(blinks))) return null;
      return [`[젖은 시야${blinks && blinks !== '2' ? `: ${blinks}` : ''}] ${text}`];
    }
    case 'fx:breath':
      return values.text?.trim() ? [`[과호흡] ${values.text}`] : null;
    case 'paper:postit': {
      const title = oneLine(values.title, '],');
      if (title === null || Object.values(POSTIT_COLORS).includes(title)) return null;
      const notes = Object.entries(POSTIT_COLORS).flatMap(([key, word]) => rows(values[key]).map((s) => `  ${word}: ${s}`));
      if (!notes.length || notes.length > 12 || notes.some((s) => SYNTAX_START.test(s.slice(s.indexOf(':') + 2)))) return null;
      return [title ? `[포스트잇: ${title}]` : '[포스트잇]', ...notes];
    }
    case 'paper:album': {
      const title = oneLine(values.title, '|]');
      const photos = rows(values.photos);
      const last = oneLine(values.last, '');
      if (title === null || last === null || !photos.length || photos.length > 8 ||
          photos.some((s) => SYNTAX_START.test(s) || s.length > 160)) return null;
      return [title ? `[사진첩: ${title}]` : '[사진첩]', ...photos.map((s) => `사진: ${s}`), ...(last ? [`마지막: ${last}`] : [])];
    }
    case 'paper:journal': {
      const book = oneLine(values.book, '|]');
      const date = oneLine(values.date, '|]');
      const body = rows(values.text);
      if (!book || date === null || !body.length || body.some((s) => SYNTAX_START.test(s)) ||
          body.join('\n').length > JOURNAL_LIMITS.text) return null;
      const doodles = rows(values.doodle).map((s) => {
        const [first, ...more] = s.split('|').map((part) => part.trim());
        return more.length && Object.hasOwn(JOURNAL_HAND_WORDS, first) ? { hand: first, text: more.join(' | ') } : { hand: '', text: s };
      });
      if (doodles.length > JOURNAL_LIMITS.doodles || doodles.some((d) => !d.text || d.text.length > JOURNAL_LIMITS.doodle)) return null;
      const head = [book, date || (values.up ? '' : null), values.up ? '위' : null].filter((part) => part !== null);
      const tears = String(values.tears ?? '').trim();
      if (tears && !/^[1-5]$/.test(tears)) return null;
      return [`[일지: ${head.join(' | ')}]`, ...body, ...(tears ? [`눈물: ${tears}`] : []), ...doodles.map((d) => `낙서: ${d.hand ? `${d.hand} | ` : ''}${d.text}`)];
    }
    case 'paper:poster': {
      const title = oneLine(values.title, '],');
      const body = rows(values.lines);
      if (!title || !body.length || body.some((s) => SYNTAX_START.test(s))) return null;
      return [`[안내문: ${values.old ? '낡은, ' : ''}${title}]`, ...body];
    }
    case 'fx:system':
    case 'fx:warning': {
      const title = oneLine(values.title, ']');
      const text = oneLine(values.text);
      if (title === null || !text) return null;
      const word = id === 'fx:system' ? '시스템' : '경고';
      return [`[${word}${title ? ': ' + title : ''}] ${text}`];
    }
    case 'notice:카톡': {
      const sender = oneLine(values.label, '|'), text = oneLine(values.text, '|'), time = oneLine(values.time, '|');
      if (!sender || !text || time === null || (time && !TIME.test(time))) return null;
      return [`[알림: 카톡] ${sender} | ${text}${time ? ' | ' + time : ''}`];
    }
    case 'notice:시계': {
      const time = oneLine(values.time), date = oneLine(values.date, '|]'), status = oneLine(values.status, '|]');
      if (!time || !TIME.test(time) || date === null || status === null) return null;
      const parts = status ? [time, date, status] : date ? [time, date] : [time];
      return [`[공지: 시계] ${parts.join(' | ')}`];
    }
    case 'notice:기본': case 'notice:경고': case 'notice:토스트':
    case 'notice:푸시': case 'notice:위젯': case 'notice:재난': case 'notice:퀘스트': {
      const mode = id.slice('notice:'.length);
      const text = oneLine(values.text);
      if (!text) return null;
      if (!NOTICE_LABEL[id]) return [`[공지: ${mode}] ${text}`];
      const label = oneLine(values.label, '|');
      if (!label || (mode === '위젯' && !TIME.test(label))) return null;
      return [`[공지: ${mode}] ${label} | ${text}`];
    }
    default: return null;
  }
}

export function openPuzzleCopy(item, onInsert) {
  const controls = new Map();
  const error = el('p', { class: 'form-error', role: 'alert' });
  const fields = FORM[item.id].map(([key, label, limit, kind, hint]) => {
    if (kind === 'check') {
      const box = el('input', { type: 'checkbox', 'aria-label': label });
      controls.set(key, box);
      return el('label', { class: 'w-copy-check' }, box, el('span', { text: label }));
    }
    if (kind === 'drop-count') {
      const count = el('select', { 'aria-label': label },
        el('option', { value: '', text: '없음' }),
        Array.from({ length: limit }, (_, i) => el('option', { value: String(i + 1), text: `${i + 1}방울` })));
      controls.set(key, count);
      return field(label, count, '쓰는 도중 눈물이 떨어져 글씨가 번져요.');
    }
    const multiline = kind?.includes('multi');
    const input = el(multiline ? 'textarea' : 'input', {
      type: multiline ? null : kind === 'number' ? 'number' : 'text',
      rows: multiline ? 3 : null, maxlength: kind === 'number' ? null : limit,
      min: kind === 'number' ? 88 : null, max: kind === 'number' ? 108 : null, step: kind === 'number' ? 0.1 : null,
      placeholder: kind === 'number' ? '98.5' : key === 'scores' ? '23:23\n24:23' : hint ?? null, 'aria-label': label,
    });
    controls.set(key, input);
    return field(label, input);
  });
  const form = el('form', { class: 'stack', novalidate: true }, fields, error,
    el('button', { class: 'btn primary', type: 'submit', text: '내 문구 넣기' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if ([...controls.values()].some(input => input.validity.badInput)) {
      error.textContent = '주파수는 88~108 사이 숫자로 써 주세요.';
      return;
    }
    const lines = puzzleCopyLines(item.id, Object.fromEntries([...controls].map(([key, input]) =>
      [key, input.type === 'checkbox' ? input.checked : input.value])));
    if (!lines) {
      error.textContent = item.id === 'device:walkie' ? '채널은 1~16 사이 정수, 수신할 대사는 한 줄로 써 주세요.'
        : item.id === 'device:tune' ? '대사를 쓰고, 주파수는 88~108 사이 숫자로 써 주세요.'
        : item.id === 'device:jigsaw' ? '내용을 써 주세요. 제목에는 ]를 넣을 수 없어요.'
        : item.id === 'device:flashlight' ? '단서를 써 주세요. 크기는 작게·보통·크게·아주 크게(또는 24~140), 색은 노랑·달빛·남색 같은 이름이나 #ffcc00처럼 써 주세요.'
        : item.id === 'device:receive' || item.id === 'device:catchball' ? '안내 문구를 한 줄로 써 주세요. 시간은 초 단위 숫자(예: 1.8), 모양은 이모지 하나로 써 주세요.'
        : item.id === 'paper:managerNote' ? `내용을 한 줄에 한 장씩, 최대 ${COURT_PAGE_LIMIT}장 써 주세요. 제목에는 ], 내용에는 | 를 넣을 수 없어요.`
        : item.id === 'device:scoreboard' ? `24:24 -> 25처럼 목표를 적거나, 23:23처럼 한 줄에 한 점수씩 최대 ${COURT_PAGE_LIMIT}개 써 주세요. 팀 이름에는 ]나 | 를 넣을 수 없고, 색은 주황·남색 같은 이름이나 #e5484d처럼 써 주세요.`
        : item.id === 'device:youtubeMusic' ? '유튜브 주소, 곡 제목과 초를 확인해 주세요. 끝초는 시작초보다 커야 해요.'
        : item.id === 'paper:postit' ? '포스트잇을 한 장 이상 써 주세요 (모두 12장까지). 게시판 이름에는 ] 와 , 를 넣을 수 없고, 줄 맨 앞에 # ? @ [ 는 쓸 수 없어요.'
        : item.id === 'paper:journal' ? `노트 이름과 내용을 써 주세요 (내용은 ${JOURNAL_LIMITS.text}자까지, 낙서는 ${JOURNAL_LIMITS.doodles}개·${JOURNAL_LIMITS.doodle}자까지). 이름·날짜에는 | 와 ] 를 넣을 수 없고, 줄 맨 앞에 # ? @ [ 는 쓸 수 없어요.`
        : item.id === 'paper:poster' ? '제목과 내용을 써 주세요. 제목에는 ] 와 , 를 넣을 수 없고, 내용 줄 맨 앞에 # ? @ [ 는 쓸 수 없어요.'
        : item.id === 'notice:위젯' || item.id === 'notice:시계' ? '시간은 01:14처럼 24시간제로 쓰고, 나머지 칸도 확인해 주세요. | 는 넣을 수 없어요.'
        : item.id.startsWith('notice:') || item.id.startsWith('fx:') ? '빈 칸을 채워 주세요. 내용은 한 줄로 쓰고, 이름·제목에는 | 나 ] 를 넣을 수 없어요.'
        : '삽입할 문구를 먼저 써 주세요.';
      return;
    }
    close();
    onInsert(lines);
  });
  const close = openSheet(`${item.label} 문구 쓰기`, () => [
    el('p', { class: 'hint', text: '입력한 문구만 원고에 넣어요. 예시를 자동으로 채우지 않아요.' }),
    form,
  ]);
}
