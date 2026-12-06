import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { COURT_PAGE_LIMIT, COURT_NOTE_LIMIT, courtScoreFrame, readCourtGoal } from '../../engine/court.js';
import { youtubeClip } from '../../engine/youtube-music.js';
import { field } from '../ui.js';

const FORM = {
  'device:youtubeMusic': [
    ['url', '유튜브 주소', 2048], ['startSec', '시작초', 5], ['endSec', '끝초', 5], ['title', '곡 제목', 120],
  ],
  'paper:managerNote': [['title', '노트 제목 (선택)', 60], ['pages', '노트 내용 (한 줄에 한 장)', COURT_PAGE_LIMIT * (COURT_NOTE_LIMIT + 1), 'required-multi']],
  'device:scoreboard': [['home', '왼쪽 팀 이름 (선택)', 24], ['away', '오른쪽 팀 이름 (선택)', 24],
    ['scores', '점수 순서 (한 줄에 하나) 또는 24:24 -> 25', COURT_PAGE_LIMIT * 15, 'required-multi']],

  'device:flashlight': [
    ['text', '화면에 보일 설명', 500, 'multi'],
    ['clue', '비춰서 찾을 단서', 200, 'required'],
    ['taboo', '비추면 안 되는 대상 (선택)', 200],
  ],
  'device:jigsaw': [['title', '퍼즐 제목 (선택)', 60], ['text', '조각을 맞춘 뒤 보여 줄 문구', 600, 'required-multi']],
  'device:tune': [['target', '정답 주파수 (MHz)', 6, 'number'], ['line', '주파수를 맞추면 나올 대사', 300, 'required']],
  'fx:breath': [['text', '숨을 고르기 전에 보여 줄 문구', 1000, 'required']],
};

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
    case 'device:scoreboard': {
      const home = String(values.home ?? '').trim() || '우리 팀';
      const away = String(values.away ?? '').trim() || '상대 팀';
      if ([home, away].some((name) => /[\]|\r\n]/.test(name) || name.length > 24)) return null;
      const scoreLines = rows(values.scores);
      const goal = scoreLines.length === 1 && readCourtGoal(scoreLines[0]);
      if (goal) return [`[점수판: ${home} | ${away}] ${goal.home}:${goal.away} -> ${goal.targetHome}`];
      const scores = scoreLines.map(courtScoreFrame);
      if (!scores.length || scores.length > COURT_PAGE_LIMIT || scores.some((score) => score === null)) return null;
      return [`[점수판: ${home} | ${away}] ${scores.join(' | ')}`];
    }
    case 'device:flashlight':
      if (!values.clue?.trim()) return null;
      return ['[손전등]', ...split('설명', values.text), ...split('단서', values.clue), ...split('금기', values.taboo)];
    case 'device:jigsaw':
      if (!values.text?.trim() || /\]/.test(values.title ?? '')) return null;
      return [values.title?.trim() ? `[조각퍼즐: ${values.title}]` : '[조각퍼즐]', ...split('내용', values.text)];
    case 'device:tune':
      if (!values.line?.trim() || !/^\d+(?:\.\d+)?$/.test(target) || Number(target) < 88 || Number(target) > 108) return null;
      return [`[주파수: ${target}]`, ...split('성공대사', values.line)];
    case 'fx:breath':
      return values.text?.trim() ? [`[과호흡] ${values.text}`] : null;
    default: return null;
  }
}

export function openPuzzleCopy(item, onInsert) {
  const controls = new Map();
  const error = el('p', { class: 'form-error', role: 'alert' });
  const fields = FORM[item.id].map(([key, label, limit, kind]) => {
    const multiline = kind?.includes('multi');
    const input = el(multiline ? 'textarea' : 'input', {
      type: multiline ? null : kind === 'number' ? 'number' : 'text',
      rows: multiline ? 3 : null, maxlength: kind === 'number' ? null : limit,
      min: kind === 'number' ? 88 : null, max: kind === 'number' ? 108 : null, step: kind === 'number' ? 0.1 : null,
      placeholder: kind === 'number' ? '98.5' : key === 'scores' ? '23:23\n24:23' : null, 'aria-label': label,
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
    const lines = puzzleCopyLines(item.id, Object.fromEntries([...controls].map(([key, input]) => [key, input.value])));
    if (!lines) {
      error.textContent = item.id === 'device:tune' ? '대사를 쓰고, 주파수는 88~108 사이 숫자로 써 주세요.'
        : item.id === 'device:jigsaw' ? '내용을 써 주세요. 제목에는 ]를 넣을 수 없어요.'
        : item.id === 'paper:managerNote' ? `내용을 한 줄에 한 장씩, 최대 ${COURT_PAGE_LIMIT}장 써 주세요. 제목에는 ], 내용에는 | 를 넣을 수 없어요.`
        : item.id === 'device:scoreboard' ? `24:24 -> 25처럼 목표를 적거나, 23:23처럼 한 줄에 한 점수씩 최대 ${COURT_PAGE_LIMIT}개 써 주세요. 팀 이름에는 ]나 | 를 넣을 수 없어요.`
        : item.id === 'device:youtubeMusic' ? '유튜브 주소, 곡 제목과 초를 확인해 주세요. 끝초는 시작초보다 커야 해요.'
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
