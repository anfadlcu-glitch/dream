/**
 * 화면들: 타이틀, 소리 고지, 이름 입력, 메뉴, 세이브, 엔딩 도감
 * 여기서는 '그리기'만 하고, 버튼을 누르면 main.js가 넘겨준 함수를 부릅니다.
 */
import { FONTS, normalizeReaderFont } from './font-options.js';
import { TEXT_INKS, normalizeTextInk } from './typography-options.js?v=stepper1';
import { textSizeStepper } from './text-size-stepper.js?v=1';
import { el, confirmButton } from './dom.js';
import { fillText, resolveNames, NAME_MAX_LENGTH } from '../engine/names.js';
import { SLOT_COUNT } from '../engine/saves.js';
import { installmentMode } from '../engine/series.js';

// ── 아래에서 올라오는 창(시트) ──
/** 지금 열려 있는 창 (맨 위가 마지막) */
const sheets = [];
export function openSheet(title, content) {
  const previousFocus = document.activeElement;
  /** 창이 떠 있는 동안 뒤 화면은 화면낭독기가 읽지 않게 (알림은 그대로) */
  const behind = [...document.body.children].filter((node) => !node.hasAttribute('aria-hidden')
    && !node.matches('script, style, [aria-live], [role=status], [role=alert]'));
  const close = () => {
    backdrop.remove();
    for (const node of behind) node.removeAttribute('aria-hidden');
    if (sheets.includes(onKey)) sheets.splice(sheets.indexOf(onKey), 1);
    document.removeEventListener('keydown', onKey);
    if (!sheets.length) document.body.classList.remove('no-scroll'); // 아래에 다른 창이 남아 있으면 그대로
    previousFocus?.focus?.({ preventScroll: true });
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && sheets.at(-1) === onKey) close();
  };
  const panel = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'sheet-head' },
      el('h2', { text: title }),
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': '닫기', text: '✕', onclick: close }),
    ),
    el('div', { class: 'sheet-body' }),
  );
  const backdrop = el('div', { class: 'sheet-backdrop' }, panel);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  panel.querySelector('.sheet-body').append(...[].concat(typeof content === 'function' ? content(close) : content));
  document.body.append(backdrop);
  for (const node of behind) node.setAttribute('aria-hidden', 'true');
  document.body.classList.add('no-scroll');
  sheets.push(onKey);
  document.addEventListener('keydown', onKey);
  panel.querySelector('button')?.focus({ preventScroll: true });
  return close;
}

/** 연출 효과 끄기 스위치 */
export function motionToggle(settings, onChange) {
  const input = el('input', { type: 'checkbox', role: 'switch' });
  input.checked = settings.reduceMotion;
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { class: 'toggle' },
    el('span', {},
      el('strong', { text: '연출 효과 끄기' }),
      el('small', { text: '메시지 시간차, 흔들림 등 움직임을 없애요' }),
    ),
    input,
  );
}

export function storageWarning() {
  return el('p', { class: 'warn-banner', role: 'note' },
    '⚠ 이 브라우저에서는 저장이 막혀 있어요. 창을 닫으면 세이브와 엔딩 도감이 사라질 수 있어요. ',
    el('br'),
    '오래 즐기려면 화면 오른쪽 위 ⋯ 메뉴에서 "브라우저로 열기"(Safari·Chrome)를 눌러 주세요.',
  );
}

// ── 타이틀 화면 ──

export function titleScreen({ story, seen, persistent, hasSaves, settings, onStart, onContinue = null, resumeNotice = null, onLoad, onCollection, onMotion, onText, onName = null, soundChoice = null, top = null, cover = null, bottom = null, eyebrow = '인터랙티브 소설' }) {
  const total = installmentMode(story) === 'standalone' ? Object.keys(story.endings).length : 0;
  return el('div', { class: 'screen title-screen' },
    top,
    cover,
    el('p', { class: 'eyebrow', text: eyebrow }),
    el('h1', { class: 'cover-title', text: story.meta.title }),
    story.meta.author ? el('p', { class: 'cover-author', text: story.meta.author }) : null,
    story.meta.summary ? el('p', { class: 'cover-summary', text: story.meta.summary }) : null,
    story.meta.warnings.length
      ? el('ul', { class: 'tags', 'aria-label': '주의 태그' }, story.meta.warnings.map((w) => el('li', { class: 'tag warn', text: `⚠ ${w}` })))
      : null,
    resumeNotice ? el('p', { class: 'warn-banner', role: 'note', text: resumeNotice }) : null,
    el('div', { class: 'menu-buttons' },
      onContinue ? el('button', { class: 'btn primary big', type: 'button', text: '이어 읽기', onclick: onContinue }) : null,
      el('button', { class: `btn ${onContinue ? '' : 'primary big'}`.trim(), type: 'button', text: '처음부터 읽기', onclick: onStart }),
      hasSaves ? el('button', { class: 'btn', type: 'button', text: '저장한 곳 불러오기', onclick: onLoad }) : null, // 저장이 없으면 누를 수 없는 단추는 숨김
      total ? el('button', { class: 'btn', type: 'button', text: `엔딩 도감 (${seen.length}/${total})`, onclick: onCollection }) : null,
    ),
    onName || soundChoice ? el('div', { class: 'text-settings-btn', role: 'group', 'aria-label': '독자 설정' },
      onName ? el('button', { class: 'btn ghost small', type: 'button', text: '이름 바꾸기', onclick: onName }) : null,
      soundChoice ? el('button', { class: 'btn ghost small', type: 'button', text:
        soundChoice.state === 'on' ? '소리 끄기' : soundChoice.state === 'muted' ? '소리 켜기' : '소리 설정',
        onclick: soundChoice.onClick }) : null,
    ) : null,
    motionToggle(settings, onMotion),
    onText ? el('button', { class: 'btn ghost small text-settings-btn', type: 'button', text: '가 글자 크기·글꼴 바꾸기', onclick: onText }) : null,
    persistent ? null : storageWarning(),
    bottom,
  );
}

// ── 소리 고지 ──
export function soundNotice(onChoose) {
  const choose = (close, enabled) => (event) => { close(); onChoose(enabled, event); };
  return openSheet('소리 설정', (close) => [
    el('p', { class: 'sheet-text', text: '이 작품에는 소리가 나와요. 선택은 이 브라우저에 저장되며 읽는 중에도 바꿀 수 있어요.' }),
    el('button', { class: 'btn primary big', type: 'button', text: '무음으로 읽기', onclick: choose(close, false) }),
    el('button', { class: 'btn', type: 'button', text: '소리 켜고 읽기', onclick: choose(close, true) }),
  ]);
}

export function readingModeNotice(mode, alreadyMatches, onChoose) {
  const label = mode === 'dark' ? '어두운 화면' : '밝은 화면';
  const choose = (close, useRecommendation) => (event) => {
    close();
    onChoose(useRecommendation, event);
  };
  return openSheet('작가가 추천한 읽기 화면', (close) => [
    el('p', { class: 'sheet-text', text: `이 작품은 ${label}을 추천해요. 바꿔도 이 작품에만 적용돼요.` }),
    el('button', { class: 'btn primary big', type: 'button',
      text: alreadyMatches ? '권장 모드로 읽기' : '권장 모드로 바꾸기', onclick: choose(close, true) }),
    el('button', { class: 'btn', type: 'button', text: '그냥 읽기', onclick: choose(close, false) }),
  ]);
}

// ── 이름 입력 ──
export function nameScreen({ story, lastNames, askFor = null, edit = false, requiredKey = null, onSubmit, onBack }) {
  const fields = Object.entries(story.reader.fields).filter(([key]) => !askFor || askFor.includes(key));
  const inputs = Object.create(null);
  const preview = el('p', { class: 'name-preview', 'aria-live': 'polite' });

  const current = () => Object.fromEntries(fields.map(([key]) => [key, inputs[key].value]));
  const updatePreview = () => {
    const n = resolveNames(story, { ...lastNames, ...current() });
    // 조사가 어떻게 바뀌는지 미리 보여 줌
    const sample = story.reader.preview ?? '"{이름:아}, 같이 가자." {이름:은} 고개를 끄덕였다.';
    preview.textContent = fillText(sample, { names: n });
  };

  const error = requiredKey ? el('p', { class: 'form-error', role: 'alert', hidden: true, text: '이름을 입력해 주세요.' }) : null;
  const form = el('form', { class: 'screen name-screen', novalidate: true },
    el('h1', { class: 'screen-title', text: edit ? '이름 바꾸기' : '이름을 정해 주세요' }),
    el('p', { class: 'screen-sub', text: requiredKey ? '읽기를 시작할 이름을 입력해 주세요. 같은 브라우저에서 기억해요.' : '이 브라우저에서 기억해요. 비워 두면 각 작품의 기본 이름을 써요.' }),
    fields.map(([key, def]) => {
      const input = el('input', {
        type: 'text', name: key, maxlength: NAME_MAX_LENGTH, autocomplete: 'off', enterkeyhint: 'next',
        placeholder: def.default ?? '', value: lastNames?.[key] ?? '', required: key === requiredKey,
      });
      input.addEventListener('input', updatePreview);
      inputs[key] = input;
      return el('label', { class: 'field' },
        el('span', { class: 'field-label', text: def.label ?? key }),
        input,
      );
    }),
    error,
    el('div', { class: 'preview-box' }, el('span', { class: 'preview-label', text: '미리보기' }), preview),
    el('button', { class: 'btn primary big', type: 'submit', text: edit ? '이 이름 저장' : '이 이름으로 시작' }),
    el('button', { class: 'btn ghost', type: 'button', text: '← 돌아가기', onclick: onBack }),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = current();
    if (requiredKey && !raw[requiredKey]?.replace(/[{}]/g, '').trim()) {
      error.hidden = false;
      inputs[requiredKey].focus();
      return;
    }
    onSubmit(raw, e);
  });
  updatePreview();
  return form;
}

// ── 읽는 중 메뉴 ──
function tile(label, onclick) {
  return el('button', { class: 'menu-tile', type: 'button', onclick, text: label });
}

// ── 글자 설정 (크기·줄 간격·글꼴) ──
export const LEADINGS = [['tight', '좁게'], ['normal', '보통'], ['loose', '넓게']];
export { FONTS };

function segmented(label, options, value, onPick, css = '') {
  const buttons = options.map(([v, text]) => el('button', { type: 'button', 'aria-pressed': String(v === value), text, onclick: (e) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    onPick(v);
  } }));
  return el('div', { class: `seg-group ${css}`.trim(), role: 'group', 'aria-label': label },
    el('span', { class: 'seg-label', text: label }),
    el('div', { class: 'seg' }, buttons),
  );
}

const READ_WAYS = [['line', '한 줄씩'], ['one', '한 컷 읽기'], ['all', '한 번에 다 보기']];
const AUTO_SPEEDS = [['off', '끄기'], ['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']];

function timerToggle(settings, onChange) {
  const input = el('input', { type: 'checkbox', role: 'switch' });
  input.checked = settings.noTimer === true;
  input.addEventListener('change', () => onChange({ noTimer: input.checked }));
  return el('label', { class: 'toggle' },
    el('span', {},
      el('strong', { text: '시간 제한 끄기' }),
      el('small', { text: '제한 시간이 있는 선택지도 천천히 고를 수 있어요' }),
    ),
    input,
  );
}

function sfxToggle(settings, onChange) {
  const input = el('input', { type: 'checkbox', role: 'switch' });
  input.checked = settings.sfxMuted === true;
  input.addEventListener('change', () => onChange({ sfxMuted: input.checked }));
  return el('label', { class: 'toggle' },
    el('span', {},
      el('strong', { text: '효과음 끄기' }),
      el('small', { text: '효과음과 빗소리 같은 배경음을 꺼요' }),
    ),
    input,
  );
}

/** 어두운 화면 (사이트 전체, 이 브라우저에 기억) */
export function darkToggle(settings, onChange) {
  const input = el('input', { type: 'checkbox', role: 'switch' });
  input.checked = settings.dark === true;
  input.addEventListener('change', () => onChange({ dark: input.checked }));
  return el('label', { class: 'toggle' },
    el('span', {},
      el('strong', { text: '어둡게' }),
      el('small', { text: '밤에 읽기 편한 어두운 화면 (사이트 전체에 적용)' }),
    ),
    input,
  );
}

function vibrateToggle(settings, onChange) {
  const input = el('input', { type: 'checkbox', role: 'switch' });
  input.checked = settings.vibrateOff === true;
  input.addEventListener('change', () => onChange({ vibrateOff: input.checked }));
  return el('label', { class: 'toggle' },
    el('span', {},
      el('strong', { text: '진동 끄기' }),
      el('small', { text: '경고 시스템창이 뜰 때 휴대폰이 짧게 떨리지 않게 해요' }),
    ),
    input,
  );
}

export function textSettingsSheet({ settings, onChange, scrollOnly = false }) {
  return openSheet('읽기 설정', () => [
    el('p', { class: 'text-sample', text: '비가 그치자 골목에 고인 물웅덩이마다 하늘이 하나씩 담겼다. "같이 가자." 그 애가 말했다.' }),
    el('div', { class: 'seg-group' }, el('span', { class: 'seg-label', text: '글자 크기' }),
      textSizeStepper({ value: settings.textSizePx, onChange: (v) => onChange({ textSizePx: v }) })),
    segmented('글자색', TEXT_INKS, normalizeTextInk(settings.textInk), (v) => onChange({ textInk: v })),
    segmented('줄 간격', LEADINGS, settings.leading ?? 'normal', (v) => onChange({ leading: v })),
    segmented('글꼴', FONTS, normalizeReaderFont(settings.font), (v) => onChange({ font: v }), 'reader-font-picks'),
    darkToggle(settings, onChange),
    scrollOnly ? null : segmented('읽는 방식', READ_WAYS, settings.readAll ? 'all' : settings.oneCut ? 'one' : 'line',
      (v) => onChange({ readAll: v === 'all', oneCut: v === 'one' })),
    scrollOnly ? null : el('p', { class: 'hint', text: '한 컷 읽기: 지금 읽는 부분만 남겨요. 읽은 부분은 이전 내용에서 다시 보고, 채팅은 최근 메시지 3개가 보여요.' }),
    scrollOnly ? null : segmented('자동 진행', AUTO_SPEEDS, settings.auto ?? 'off', (v) => onChange({ auto: v })),
    scrollOnly ? null : timerToggle(settings, onChange),
    scrollOnly ? null : sfxToggle(settings, onChange),
    scrollOnly ? null : vibrateToggle(settings, onChange),
    el('p', { class: 'hint', text: '이 브라우저의 모든 작품에 똑같이 적용돼요.' }),
  ]);
}

export function menuSheet({ settings, onSave, onLoad, onCollection, onRestart, onTitle, onMotion, onText, onName = null, onNotebook = null, onBoard = null, onStuck = null }) {
  return openSheet('메뉴', (close) => [
    el('div', { class: 'menu-grid' },
      tile('저장', () => { close(); onSave(); }),
      tile('불러오기', () => { close(); onLoad(); }),
      onCollection ? tile('엔딩 도감', () => { close(); onCollection(); }) : null,
      tile('읽기 설정', () => { close(); onText(); }),
      onName ? tile('이름 바꾸기', () => { close(); onName(); }) : null,
      onNotebook ? tile('수첩', () => { close(); onNotebook(); }) : null,
      onBoard ? tile('추리 보드', () => { close(); onBoard(); }) : null,
    ),
    onStuck ? el('button', { class: 'btn', type: 'button', text: '여기서 막혔어요 · 작가에게 알리기', onclick: () => { close(); onStuck(); } }) : null,
    el('p', { class: 'hint', text: '문장을 길게 누르면 인용 카드 이미지를 만들 수 있어요.' }),
    el('div', { class: 'menu-buttons' },
      confirmButton({ label: '↺ 처음부터 다시 하기', confirmLabel: '저장 안 한 진행은 사라져요. 한 번 더 누르면 다시 시작', onConfirm: () => { close(); onRestart(); } }),
      confirmButton({ label: '타이틀로', className: 'btn ghost', confirmLabel: '저장 안 한 진행은 사라져요. 한 번 더 누르면 이동', onConfirm: () => { close(); onTitle(); } }),
    ),
    motionToggle(settings, onMotion),
  ]);
}

// ── 세이브/불러오기 ──
function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function savesSheet({ mode, slots, onSave, onLoad }) {
  const title = mode === 'save' ? '어디에 저장할까요?' : '어느 기록을 불러올까요?';
  return openSheet(title, (close) => {
    const list = el('div', { class: 'slots' });
    for (let i = 0; i < SLOT_COUNT; i++) {
      const data = slots[i];
      const info = data
        ? [el('strong', { text: data.label || '이름 없는 장면' }), el('small', { text: `${data.names?.['이름'] ?? ''} · ${formatDate(data.savedAt)}` })]
        : [el('strong', { class: 'empty', text: '빈 칸' })];
      const head = el('span', { class: 'slot-no', text: `${i + 1}` });

      if (mode === 'save') {
        const action = () => { onSave(i); close(); };
        list.append(data
          ? el('div', { class: 'slot' }, head, el('span', { class: 'slot-info' }, info),
              confirmButton({ label: '덮어쓰기', className: 'btn small', confirmLabel: '한 번 더!', onConfirm: action }))
          : el('div', { class: 'slot' }, head, el('span', { class: 'slot-info' }, info),
              el('button', { class: 'btn small primary', type: 'button', text: '저장', onclick: action })));
      } else {
        list.append(el('div', { class: 'slot' }, head, el('span', { class: 'slot-info' }, info),
          el('button', { class: 'btn small primary', type: 'button', text: '불러오기', disabled: !data, onclick: () => { close(); onLoad(i); } })));
      }
    }
    return list;
  });
}

// ── 엔딩 도감 ──
/** 수첩: 지금까지 모은 단서·아이템·추억·업적 */
export function notebookSheet({ items, labels }) {
  return openSheet(`수첩 (${items.length})`, () => {
    if (!items.length) return el('p', { class: 'hint', text: '아직 모은 것이 없어요. 이야기를 읽다 보면 단서나 아이템이 여기에 쌓여요.' });
    const groups = Object.entries(labels)
      .map(([kind, info]) => [info, items.filter((it) => it.kind === kind)])
      .filter(([, list]) => list.length);
    return groups.map(([info, list]) => el('section', { class: 'nb-group' },
      el('h3', { class: 'nb-title', text: `${info.icon} ${info.group} ${list.length}` }),
      el('ul', { class: 'nb-list' }, list.map((it) => el('li', {},
        el('strong', { text: it.name }),
        it.text ? el('small', { text: it.text }) : null,
      ))),
    ));
  });
}

export function collectionSheet({ story, seen }) {
  const ids = Object.keys(story.endings);
  return openSheet(`엔딩 도감 ${seen.length}/${ids.length}`, () =>
    el('ul', { class: 'collection' },
      ids.map((id, i) => {
        const ending = story.endings[id];
        const got = seen.includes(id);
        return got
          ? el('li', { class: `card kind-${ending.kind ?? 'normal'}` },
              el('span', { class: 'card-no', text: `${i + 1}` }),
              el('strong', { text: ending.title ?? id }),
              ending.description ? el('small', { text: ending.description }) : null)
          : el('li', { class: 'card locked', 'aria-label': `${i + 1}번 엔딩, 아직 못 봄` },
              el('span', { class: 'card-no', text: `${i + 1}` }),
              el('span', { class: 'silhouette', 'aria-hidden': 'true' }),
              el('strong', { text: '???' }));
      }),
    ),
  );
}
