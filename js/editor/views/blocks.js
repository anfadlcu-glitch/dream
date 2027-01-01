import { mountStoryVnEditor } from '../write/story-vn-editor.js?v=2';
import { inkPad } from '../write/ink-pad.js?v=ink1';
import { wirePad } from '../write/wire-pad.js?v=stg20';
import { storyVnImageOptions } from '../write/story-vn-images.js?v=1';
import { mountDocumentSheetEditor } from '../document-sheet-editor.js?v=font1';
import { mountDiscordVoiceEditor } from './discord-voice.js?v=ppr1';
import { phoneArrivalSetting, cleanPhoneArrivals } from '../../engine/phone-arrivals.js';
import { ticketColorControls } from '../write/ticket-editor.js?v=fxs3';
/**
 * 블록 하나를 고치는 카드
 *   [아이콘 종류]          [↑][↓][✕]
 *   (종류별 입력칸)
 *   ▸ 고급: 보이는 조건
 */
import { openBoxPicker } from '../write/box-picker.js?v=1';
import { BOARD_STYLE_LABELS, SCREEN_LIMITS, MARKET_STATUSES, STORY_BACKDROPS, POSTER_LABELS, DELIVERY_STEPS, ALBUM_LIMITS, DOC_TITLE_MAX } from '../../engine/story.js?v=stg20';
import { POSTIT_COLORS, POSTIT_LABEL_LIMIT, POSTIT_STYLE_NAMES, POSTIT_TEXT_LIMIT } from '../../engine/postit.js';
import { VAULT_PUZZLES, VAULT_LABELS, vaultExample, vaultData } from '../../engine/vault.js';
import { COURT_PAGE_LIMIT, COURT_NOTE_LIMIT, courtScoreFrame, TAPING_TARGETS, REFEREE_CALLS } from '../../engine/court.js?v=fxs3';
import { youtubeClip, YOUTUBE_MAX_SECOND } from '../../engine/youtube-music.js';
import { rebaseTextSpans, setSpanStyle, spanStyleAt } from '../../engine/text-spans.js?v=mono1';
import { STAGE_RANGES, isStageText } from '../../engine/stage.js?v=8';
import { speakerTag } from './speaker-tags.js?v=2';
import { backdropPicker, backdropTune, slider, spotName } from './stage-image.js?v=8';
import { encodeWriterImage, IMAGE_ALT_MAX, newImageId, putImageAsset } from '../write/image-assets.js?v=album1';
import { openStylePicker } from '../write/text-styles.js?v=typingtone1';
import { TEXT_STYLE_GROUPS, TEXT_STYLE_OPTIONS } from '../../engine/text-style-presets.js?v=mono1';
import { canPair } from '../../engine/block-pair.js?v=cinema1';
import { CINEMATIC_BLOCKS, CINEMATIC_EFFECTS } from '../../engine/screen-effects.js?v=fxs3';
import { SCENE_MODE_EFFECTS } from '../../engine/scene-mode.js';
import { PHONE_MAX_ATTEMPTS, PHONE_HINT_MAX, cleanPhoneHints, phoneAttemptLimit } from '../../engine/phone-lock.js';
import { DEPOSIT_DEFAULTS, DEPOSIT_LIMITS, readWon, formatWon } from '../../engine/deposit.js?v=1';
import { DESKTOP_KINDS, DESKTOP_WALLPAPERS, DESKTOP_LIMITS, desktopIcon, desktopCode, desktopFileIcon } from '../../engine/desktop.js?v=3';
import { CUT_PRESETS } from '../../engine/cut-presets.js?v=da3';
import { JOURNAL_LIMITS, JOURNAL_HANDS, JOURNAL_HAND_LABELS } from '../../engine/journal.js?v=ul1';
import { el, confirmButton } from '../../reader/dom.js';
import { field, textInput, textArea, selectBox, numberInput, fold, smallButton, iconButton, toast } from '../ui.js';
import { conditionEditor, effectsEditor } from './condition.js';
import { SPORT_LIMITS } from '../../engine/sports.js?v=stg20';
import { BLOCK_LABELS, GENRE_INFO, moveItem, addScene, addCharacter, addEnding, sceneLabel } from '../model.js?v=stg20';
import { describeCondition } from '../rules.js';
import { SOUND_EFFECTS, EXTENDED_SOUND_EFFECTS, resolveSoundEffect } from '../../engine/sound-names.js?v=gun1';
import { MATCH_FINAL_SECONDS } from '../../engine/matchclock.js';
import { BLACKOUT_MAX_SECONDS, blackoutHold } from '../../engine/blackout.js?v=fxs3';
import { SYSTEM_STYLES, SYSTEM_SKINS, SYSTEM_TINTS, SYSTEM_DISPLAYS, PHONE_APPS, PHONE_WALLPAPERS, LETTER_STYLES, EFFECTS, TEXT_FORMAT, MOODS, DIALOGUE_KINDS, BREAK_STYLES, TIME_LIMIT, ITEM_KINDS, DOCUMENT_STYLES, GAUGE_STYLES, QTE_LIMIT, CHOICE_STYLES, INPUT_STYLES, PHOTO_STYLES, RECEIPT_STYLES, NOTE_DIRECTIONS, INK_TOOLS, NOTICE_STYLES, INLINE_SCREEN_EFFECTS, cleanFormat } from '../../engine/story.js?v=stg20';

const SYSTEM_NAMES = { status: '상태창', alert: '알림', quest: '퀘스트', warning: '경고' };
const SKIN_NAMES = { glass: '✦ 영롱한 유리', game: '🎮 게임 시스템', pixel: '👾 레트로 RPG', note: '✉ 쪽지', memo: '📝 메모지', hologram: '🛰 홀로그램', card: '▭ 깔끔한 카드', scroll: '📜 두루마리' };
const TINT_NAMES = { lavender: '🟣 라벤더', pink: '🩷 분홍', mint: '🟢 민트', sky: '🔵 하늘', peach: '🟠 복숭아', lemon: '🟡 레몬', red: '🔴 빨강', mono: '⚪ 무채색' };
const DISPLAY_NAMES = { inline: '📄 글 사이에 띄우기', popup: '🪟 화면 가운데 팝업 (버튼을 눌러야 넘어감)' };
const PHONE_APP_NAMES = { messages: '💬 메시지', call: '📞 전화', notes: '📝 메모', gallery: '🖼 사진', sns: '# SNS', voice: '🎙 음성 메모' };
const PHONE_APP_HINTS = {
  messages: '한 줄에 하나: "이름: 내용"\n나: 내가 보낸 말\n예) 수신인 불명: 지금 당장 지하실로…',
  call: '한 줄에 하나: "이름 · 시간 · 부재중"\n예) 엄마 · 오전 1:02 · 부재중',
  notes: '첫 줄 = 제목, 나머지 = 내용\n[[강조할 말]]은 라벤더 형광펜\n예) 12월 5일의 기록\n[[지하실 열쇠는 서재 책상]] 세 번째 서랍에 있다.',
  gallery: '한 줄에 사진 설명 하나\n예) 바다에서 찍은 사진',
  sns: '한 줄에 하나: "@아이디: 글"\n예) @haru_0612: 오늘 하늘 예쁘다',
  voice: '한 줄에 하나: "제목 | 받아 적은 내용"\n예) 새 녹음 3 | …거기 누구 있어요?',
};
const WALLPAPER_NAMES = { night: '🌌 밤하늘', dusk: '🌇 노을', ocean: '🌊 바다', rose: '🌸 장밋빛', forest: '🌲 숲', mono: '⬛ 흑백' };
const LETTER_NAMES = { letter: '✉ 편지', diary: '📔 일기', memo: '📝 쪽지' };
const EFFECT_NAMES = {
  ...Object.fromEntries(SCENE_MODE_EFFECTS.map(({ id, label }) => [id, label])),
  ...Object.fromEntries(CINEMATIC_EFFECTS.map(({ id, label, desc }) => [id, `${label} (${desc})`])),
  shake: '흔들림 (화면이 흔들려요)',
  flash: '번쩍임 (하얗게)',
  'flash-red': '번쩍임 (빨갛게)',
  blackout: '암전 (잠깐 까매졌다 밝아져요)',
  bigtext: '큰 글씨 한 줄',
  sfxword: '효과글자 (쾅! 크게 나왔다 사라져요)',
  vibrate: '진동 (휴대폰이 부르르)',
  rain: '비 (빗줄기가 내려요)',
  snow: '눈 (눈송이가 내려요)',
  petals: '꽃잎 (벚꽃이 흩날려요)',
  hearts: '하트 (하트가 떨어져요)',
  sparkle: '반짝임 (별빛이 반짝여요)',
  glitch: '지직 (화면이 고장 난 듯)',
  zoom: '확대 (화면이 쿵 다가와요)',
  whiteout: '하얘짐 (눈앞이 하얘져요)',
  heartbeat: '두근 (빨간 테두리가 맥박처럼)',
  dizzy: '어지러움 (흐려지고 기울어요)',
  leaves: '낙엽 (나뭇잎이 흩날려요)',
  fireflies: '반딧불 (빛이 떠올라요)',
  confetti: '꽃가루 (축하!)',
  drip: '핏방울 (붉은 방울이 떨어져요)',
  static: '노이즈 (TV 지지직)',
  siren: '사이렌 (빨강·파랑 깜빡임)',
  spotlight: '손전등 (가운데만 밝고 주변이 어두워요)',
  crack: '금 가는 화면 (유리가 깨진 듯)',
  blush: '설렘 (분홍빛 테두리)',
  bloom: '눈부심 (부드러운 빛)',
  stars: '별똥별 (별이 쏟아져요)',
  bubbles: '물방울 (거품이 떠올라요)',
  ash: '불씨 (불티가 날려요)',
  flicker: '전등 깜빡임 (불이 꺼졌다 켜졌다)',
  quake: '지진 (크게 흔들려요)',
  ripple: '물결 (화면이 일렁여요)',
  ink: '먹물 (어둠이 번져요)',
  rewind: '되감기 (시간을 되돌리듯)',
};
const PHOTO_NAMES = { polaroid: '📸 폴라로이드', film: '🎞 필름' };
const RECEIPT_NAMES = { receipt: '🧾 영수증', ticket: '티켓' };
const CHOICE_STYLE_NAMES = { list: '☰ 목록 (기본)', grid: '▦ 2열 격자', card: '▭ 큰 카드' };
const ITEM_NAMES = { clue: '🔍 단서', item: '🎁 아이템', memory: '📷 추억', achievement: '🏆 업적' };
const DOCUMENT_NAMES = { news: '📰 뉴스 기사', report: '🗂 수사 보고서', testimony: '✍ 진술서', notice: '📌 공고문' };
const GAUGE_NAMES = { heart: '♥ 하트 5칸', bar: '▬ 막대', danger: '⚠ 위험 막대 (빨강)' };
const WEATHERS = ['', '☀', '⛅', '☁', '☂', '❄', '🌫', '⚡', '🌙'];
const MOOD_NAMES = {
  none: '원래대로 (테마 색)',
  night: '장소: 밤하늘·옥상 (별 점)',
  dusk: '🌇 노을',
  rain: '장소: 빗속 (은은한 빗줄기)',
  memory: '📷 회상 (빛바랜 사진)',
  danger: '⚠ 위험 (붉은 어둠)',
  dreamy: '✨ 꿈결',
  cold: '🧊 차가움 (푸르스름)',
  fog: '🌫 안개 (흐릿하게)',
  warm: '🕯 따뜻함 (주황빛)',
  neon: '🌃 네온 (밤거리)',
  snowy: '⛄ 눈 오는 날',
  deep: '🌊 심해 (깊은 바다)',
  gym: '장소: 체육관 (코트·네트 선)',
  classroom: '장소: 방과 후 교실 (노을빛)',
  bus: '장소: 비 오는 버스 (창밖 불빛)',
  cafe: '장소: 심야 카페·자취방 (조명)',
  corridor: '장소: 어두운 복도·지하',
  paper: '장소: 기본 종이로 (장소 배경 끄기)',
};
const KIND_NAMES = { say: '💬 보통', thought: '💭 속마음', shout: '❗ 외침', whisper: '🤫 속삭임', phone: '📞 전화 너머', echo: '🌀 메아리·회상', sing: '♪ 노래' };
const BREAK_NAMES = { line: '── 구분선', dots: '· · · 점 세 개', time: '— 시간 흐름 —', chapter: '📖 챕터 제목' };
const NOTIFY_APPS = ['메시지', '카톡', '전화', '메일', '일정', '알람', '뉴스', 'SNS', '은행', '날씨'];
const FORMAT_NAMES = {
  size: { small: '작게', large: '크게', xlarge: '아주 크게' },
  align: { center: '가운데', right: '오른쪽' },
  tone: { red: '빨강', blue: '파랑', gold: '금색', gray: '회색', accent: '테마색' },
  anim: { typewriter: '타자 · 무음', typewriterSound: '타자 · 소리', tremble: '떨림', glow: '빛남', blur: '흐릿하게 나타남', wave: '물결', rainbow: '무지개', flicker: '깜빡임' },
};
const PLACEHOLDER_HINT = '{이름}, {이름:은} 처럼 쓰면 드림주 이름이 들어가요';

export function speakerOptions(story, { blank = '— 누구? —', allowNew = true } = {}) {
  return [
    { value: '', label: blank },
    ...Object.entries(story.characters).map(([id, c]) => ({ value: id, label: c.name })),
    { value: 'me', label: '나 (드림주)' },
    ...(allowNew ? [{ value: '__new', label: '+ 새 캐릭터 만들기' }] : []),
  ];
}

export function sceneOptions(story, blankLabel) {
  return [
    { value: '', label: blankLabel },
    ...Object.keys(story.scenes).map((id) => ({ value: id, label: `${id === story.start ? '🏁 ' : ''}${sceneLabel(story, id)}` })),
    { value: '__new', label: '+ 새 장면 만들기' },
  ];
}

/** "+ 새 ~" 같은 특별한 값을 처리하고 실제 값을 돌려줌 */
function resolveNewScene(ctx, value, title) {
  if (value !== '__new') return value;
  const id = addScene(ctx.story, title?.trim().slice(0, 20));
  toast(`새 장면 「${sceneLabel(ctx.story, id)}」을 만들었어요. 위쪽 장면 목록에서 열 수 있어요.`);
  return id;
}
function resolveNewCharacter(ctx, value) {
  if (value !== '__new') return value;
  const id = addCharacter(ctx.story);
  toast('새 캐릭터를 만들었어요. 「캐릭터」 탭에서 이름을 바꿔 주세요.');
  return id;
}

/** 블록 종류 → 카드 배지 색 묶음 (모양만 정함) */

const BADGE_KIND = {
  narration: 'narration', dialogue: 'narration', letter: 'narration', quote: 'narration', break: 'narration', document: 'narration', phone: 'messenger',
  messenger: 'messenger', sns: 'messenger', call: 'messenger', notify: 'messenger', email: 'messenger', voice: 'messenger',
  system: 'system', gauge: 'system', profile: 'system', item: 'system',
  choice: 'choice', goto: 'choice', ending: 'choice', input: 'choice', dice: 'choice', qte: 'choice', random: 'choice', investigate: 'choice',
};

export function blockCard(ctx, scene, index, { studio = false, fallbackEditor } = {}) {
  const block = scene.blocks[index];
  const info = BLOCK_LABELS[block.type] ?? { icon: '?', label: block.type };
  const condText = block.type !== 'goto' ? describeCondition(block.if, ctx.story) : '';

  const bringTo = (next) => {
    ctx.changed();
    if (studio) ctx.selectBlock(next, { outline: next });
    else ctx.refresh();
  };
  const tools = el('span', { class: 'blk-tools' },
    iconButton('↑', '위로 옮기기', () => moveItem(scene.blocks, index, index - 1) && bringTo(index - 1), { disabled: index === 0 }),
    iconButton('↓', '아래로 옮기기', () => moveItem(scene.blocks, index, index + 1) && bringTo(index + 1), { disabled: index === scene.blocks.length - 1 }),
    iconButton('⧉', '블록 복제', () => {
      scene.blocks.splice(index + 1, 0, JSON.parse(JSON.stringify(block)));
      bringTo(index + 1);
      toast('블록을 복제했어요');
    }),
    confirmButton({ label: '블록 삭제', confirmLabel: '다시 눌러 삭제', className: 'btn small ghost', onConfirm: () => {
      scene.blocks.splice(index, 1);
      bringTo(Math.min(index, scene.blocks.length - 1));
    } }),
  );
  const head = el('header', { class: 'blk-head' },
    el('span', { class: 'blk-type' }, el('span', { class: 'blk-icon', 'aria-hidden': 'true', text: info.icon }), info.label),
    condText ? el('span', { class: 'badge', text: `조건: ${condText}` }) : null,
    tools,
  );

  const body = el('div', { class: 'blk-body' });
  const editors = {
    narration, dialogue, choice, messenger, system, goto: gotoBlock, ending, sns, call, letter, effect, mood, stage: stageBlock, input, notify, break: breakBlock,
    item, investigate, document: documentBlock, cctv, countdown, profile, gauge, calendar, location, search, dice, qte,
    random: randomBlock, email, voice, music, photo, receipt, timeline, poll, quote, phone, pause, note, crumple, ink, receive: receiveBlock, highfive: highFiveBlock, cheer: cheerBlock, eyecontact: eyeContactBlock, windowdraw: windowDrawBlock, inkdraw: inkDrawBlock, wires: wiresBlock, bench: benchBlock, catchball: catchBallBlock, mvpnote: mvpNoteBlock, flashlight: flashlightBlock, jigsaw: jigsawBlock, tune: tuneBlock, breath: breathBlock, redact: redactBlock, sound: soundBlock, matchclock: matchClockBlock, tapscore: tapScoreBlock, clock: clockBlock, notice: noticeBlock, ambient: ambientBlock, echo: echoBlock, compare: compareBlock, cut: cutBlock, tactile: tactileBlock, courtCall: courtCallBlock, courtTaping: courtTapingBlock, managerNote: courtBlock, journal: journalBlock, teary: tearyBlock, album: albumBlock, link: linkBlock, desktop: desktopBlock, deposit: depositBlock, scoreboard: courtBlock, vaultPuzzle: vaultPuzzleBlock, receiptWait: receiptWaitBlock, imageScene: imageSceneBlock, postit: postitBlock, board: forumBlock,
    story_vn: (ctx, b, body) => {
      let assets = ctx.story.assets ?? {};
      mountStoryVnEditor(body, b, next => { Object.assign(b, next); ctx.story.assets = assets; ctx.changed(); },
        storyVnImageOptions(() => assets, next => { assets = next; }));
    },
    document_sheet: (ctx, b, body) => mountDocumentSheetEditor(body, b, () => ctx.changed()),
    market: marketBlock, dm: dmBlock, discord_voice: discordVoiceBlock, story: storyScreenBlock, delivery: deliveryBlock, poster: posterBlock,
  };
  if (editors[block.type]) editors[block.type](ctx, block, body);
  else if (fallbackEditor) body.append(...fallbackEditor(block, () => ctx.changed()));
  else body.append(el('p', { class: 'hint', text: '이 버전의 에디터에서는 고칠 수 없는 블록이에요. (백업 JSON에서 직접 고칠 수 있어요)' }));

  if (block.type !== 'narration' && CINEMATIC_BLOCKS.includes(block.type)) body.append(screenEffectField(ctx, block));

  const prev = scene.blocks[index - 1];
  const canLink = canPair(prev, block) && scene.blocks[index + 1]?.withPrevious !== true;
  if (canLink || block.withPrevious === true) {
    const prevLabel = BLOCK_LABELS[prev?.type]?.label ?? '블록';
    const checkbox = el('input', { type: 'checkbox' });
    checkbox.checked = block.withPrevious === true;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked && canLink) block.withPrevious = true;
      else { delete block.withPrevious; checkbox.checked = false; }
      ctx.changed();
      if (studio) {
        const row = checkbox.closest('.studio-block-row');
        if (row) row.dataset.paired = String(checkbox.checked);
      }
    });
    body.append(el('div', { class: 'blk-pair' },
      el('label', { class: 'blk-pair-toggle' }, checkbox, '앞 블록과 함께 시작'),
      el('p', { class: 'hint', text: canLink ? `바로 앞 ${index}번 ${prevLabel}과 한 번의 탭으로 열려요.`
        : '현재 앞 블록과는 함께 시작할 수 없어요. 이 블록은 따로 열려요.' })));
  }

  if (ctx.story.meta.stage && isStageText(block)) {
    const over = el('input', { type: 'checkbox' });
    over.checked = block.over === true;
    over.addEventListener('change', () => { if (over.checked) block.over = true; else delete block.over; ctx.changed(); });
    body.append(el('div', { class: 'blk-pair' },
      el('label', { class: 'blk-pair-toggle' }, over, '앞 서류를 띄워 둔 채 보여주기'),
      el('p', { class: 'hint', text: '서류나 공문 바로 다음 글에 켜면, 서류는 그대로 있고 글상자만 지나가요. 이어지는 글에도 계속 켤 수 있어요.' })));
  }

  const card = el('article', { class: `blk blk-${block.type} kind-${BADGE_KIND[block.type] ?? 'other'}${studio ? ' studio-block-form' : ''}`, 'data-block': index },
    studio ? null : el('span', { class: 'blk-handle', 'aria-hidden': 'true', text: '⋮⋮' }), studio ? null : head, body);
  if (block.type !== 'goto') {
    card.append(fold(condText ? '보이는 조건 고치기' : '+ 조건 달기', conditionEditor(ctx, {
      get: () => block.if,
      set: (cond) => (cond ? (block.if = cond) : delete block.if),
    })));
  }
  if (studio) card.append(fold('순서·복제·삭제', tools));
  return card;
}

/** 글 꾸미기: 눌러서 켜고 끄는 단추들 (정해진 모양만) */
function formatEditor(ctx, block) {
  const f = () => block.format ?? {};
  const save = (next) => {
    const clean = cleanFormat(next);
    if (clean) block.format = clean;
    else delete block.format;
    ctx.changed();
  };
  const toggle = (label, key, value, cls) => {
    const on = () => (value === true ? f()[key] === true : f()[key] === value);
    const btn = el('button', { class: `chip fmt-chip ${cls ?? ''}`, type: 'button', 'aria-pressed': String(on()), text: label });
    btn.addEventListener('click', () => {
      const next = { ...f() };
      if (on()) delete next[key];
      else next[key] = value;
      save(next);
      for (const b of btn.parentElement.querySelectorAll(`[data-key="${key}"]`)) b.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-pressed', String(on()));
      panel.querySelector('summary').textContent = labelForCurrentStyle();
    });
    btn.dataset.key = key;
    return btn;
  };
  const row = (title, ...chips) => el('div', { class: 'fmt-row' }, el('span', { class: 'fmt-title', text: title }), el('div', { class: 'chip-wrap' }, chips));
  const labelForCurrentStyle = () => {
    const summary = describeFormat(block.format);
    return summary ? `글 꾸미기: ${summary}` : '+ 글 꾸미기';
  };
  const panel = fold(labelForCurrentStyle(), el('div', { class: 'fmt-editor' },
    row('모양', toggle('굵게', 'bold', true, 'fmt-bold'), toggle('기울임', 'italic', true, 'fmt-italic')),
    row('크기', ...TEXT_FORMAT.size.map((v) => toggle(FORMAT_NAMES.size[v], 'size', v))),
    row('정렬', ...TEXT_FORMAT.align.map((v) => toggle(FORMAT_NAMES.align[v], 'align', v))),
    row('색', ...TEXT_FORMAT.tone.map((v) => toggle(FORMAT_NAMES.tone[v], 'tone', v, `fmt-tone-${v}`))),
    row('움직임', ...TEXT_FORMAT.anim.map((v) => toggle(FORMAT_NAMES.anim[v], 'anim', v))),
    ...TEXT_STYLE_GROUPS.map(({ label, options }) => row(label,
      ...options.map(({ label: name, key, value, className }) => toggle(name, key, value, className)))),
  ));
  return panel;
}

function describeFormat(format) {
  if (!format) return '';
  return [
    format.bold && '굵게', format.italic && '기울임',
    format.size && FORMAT_NAMES.size[format.size], format.align && FORMAT_NAMES.align[format.align], format.tone && FORMAT_NAMES.tone[format.tone], format.anim && FORMAT_NAMES.anim[format.anim],
    ...TEXT_STYLE_OPTIONS.filter(({ key, value }) => format[key] === value).map(({ label }) => label),
  ].filter(Boolean).join(' · ');
}

/** A native textarea keeps writing simple. Style ranges are saved beside, not inside, the copy. */
function textWithInlineStyles(ctx, block, attrs) {
  const storeSpans = (spans) => {
    if (spans.length) block.textSpans = spans;
    else delete block.textSpans;
  };
  const area = textArea(block.text, (value) => {
    storeSpans(rebaseTextSpans(block.text ?? '', value, block.textSpans));
    block.text = value;
    ctx.changed();
  }, attrs);
  const label = el('small', { class: 'hint', text: '' });
  const open = el('button', { type: 'button', class: 'btn small ghost', text: '선택한 글만 꾸미기',
    onpointerdown: (event) => event.preventDefault(), onclick: () => {
      const before = area.value;
      const { selectionStart: start, selectionEnd: end } = area;
      if (!before.slice(start,end).trim()) return;
      openStylePicker({ existing: spanStyleAt(block.textSpans,start), hint: '선택한 낱말이나 문장에만 적용돼요. 본문은 그대로예요.',
        onApply(changes, options) {
          if (!area.isConnected || area.value !== before) return;
          storeSpans(setSpanStyle(before, block.textSpans, start,end,changes,options?.clear));
          ctx.changed();
          area.focus({ preventScroll: true });
          area.setSelectionRange(start,end);
          report();
        },
      });
    },
  });
  const report = () => {
    open.disabled = !area.value.slice(area.selectionStart,area.selectionEnd).trim();
    label.textContent = block.textSpans?.length ? `부분 꾸미기 ${block.textSpans.length}곳 · 미리보기에서 확인` : '낱말이나 문장을 선택해 꾸밀 수 있어요.';
  };
  for (const event of ['select','selectionchange','keyup','input','pointerup','focus']) area.addEventListener(event, report);
  report();
  return el('div', { class: 'inline-style-edit' }, area, el('div', { class: 'inline-style-controls' }, open, label));
}

function puzzleText(ctx, block, key, label, max, multiline = true) {
  const element = multiline ? textArea : textInput;
  return field(label, element(block[key] ?? '', (value) => { block[key] = value; ctx.changed(); },
    { 'aria-label': label, maxlength: max, ...(multiline ? { rows: 3 } : {}) }));
}

function puzzleBranches(ctx, block, keys) {
  const panel = el('div', { class: 'stack' });
  for (const [key, label] of keys) {
    const branch = () => block[key];
    const save = (change) => {
      const target = block[key] ??= {};
      change(target);
      ctx.changed();
    };
    panel.append(field(label, selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), branch()?.goto ?? '', (value) => {
      save((target) => { if (value) target.goto = resolveNewScene(ctx, value); else delete target.goto; });
      if (value === '__new') ctx.refresh();
    }, { 'aria-label': label })),
    fold(`${label} · 기억 바꾸기`, effectsEditor(ctx, {
      get: () => branch()?.effects,
      set: (value) => save((target) => { if (value?.length) target.effects = value; else delete target.effects; }),
    })));
  }
  return fold('다음 장면·기억', panel);
}

function courtNumber(ctx, block, key, label, min, max, initial) {
  return field(label, numberInput(block[key] ?? initial, (value) => {
    if (value === '') return;
    block[key] = Math.max(min, Math.min(max, Math.round(value)));
    ctx.changed();
  }, { min, max, step: 1, 'aria-label': label }));
}

function courtLines(ctx, block, key, label, { max = 8, limit = 100, hint } = {}) {
  return field(label, textArea((block[key] ?? []).join('\n'), (value) => {
    block[key] = [...new Set(value.split(/\r?\n/).map((line) => line.trim().slice(0, limit)).filter(Boolean))].slice(0, max);
    ctx.changed();
  }, { rows: 3, 'aria-label': label }), hint);
}

function courtOutcomes(ctx, block, outcomes) {
  const panel = el('div', { class: 'stack' });
  for (const [key, label, memoryHint] of outcomes) {
    const result = block[key] ??= {};
    panel.append(fold(label, el('div', { class: 'stack' },
      puzzleText(ctx, result, 'text', `${label} 반응 문구`, SPORT_LIMITS.prompt),
      field(`${label} 이동할 장면`, selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), result.goto ?? '', (value) => {
        if (value) result.goto = resolveNewScene(ctx, value);
        else delete result.goto;
        ctx.changed();
        if (value === '__new') ctx.refresh();
      }, { 'aria-label': `${label} 이동할 장면` })),
      fold('호감도·기억 바꾸기', el('div', { class: 'stack' },
        memoryHint ? el('p', { class: 'hint', text: memoryHint }) : null,
        effectsEditor(ctx, {
          get: () => result.effects,
          set: (value) => { if (value?.length) result.effects = value; else delete result.effects; },
        }))),
    )));
  }
  return panel;
}

function receiveBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '타이밍 맞추기 안내 문구', SPORT_LIMITS.prompt),
    puzzleText(ctx, block, 'ball', '공 모양 이모지 (비우면 배구공)', 8, false),
    courtNumber(ctx, block, 'speedMs', '공이 지나가는 시간 (밀리초)', ...SPORT_LIMITS.receiveMs),
    courtOutcomes(ctx, block, [['perfect', '완벽하게 받았을 때'], ['good', '공을 살려냈을 때'], ['miss', '공을 놓쳤을 때']]));
}

function highFiveBlock(ctx, block, body) {
  const partner = field('손을 맞댈 상대', textInput(block.character ?? '', (value) => {
    if (value.trim()) block.character = value;
    else delete block.character;
    ctx.changed();
  }, { 'aria-label': '손을 맞댈 상대', maxlength: 80 }), '캐릭터 이름이나 ID를 써요. 비워도 연출을 쓸 수 있어요.');
  body.append(partner,
    puzzleText(ctx, block, 'prompt', '하이파이브 안내 문구', SPORT_LIMITS.prompt),
    puzzleText(ctx, block, 'text', '손이 맞닿은 뒤 대사', SPORT_LIMITS.prompt),
    fold('호감도·기억 바꾸기', effectsEditor(ctx, {
      get: () => block.effects,
      set: (value) => { if (value?.length) block.effects = value; else delete block.effects; },
    })));
}

function cheerBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '응원 게이지 안내 문구', SPORT_LIMITS.prompt),
    courtNumber(ctx, block, 'seconds', '응원 제한 시간 (초)', ...SPORT_LIMITS.cheerSeconds),
    courtNumber(ctx, block, 'targetTaps', '목표 응원 횟수', ...SPORT_LIMITS.cheerTaps),
    courtOutcomes(ctx, block, [['success', '응원이 닿았을 때'], ['fail', '시간이 다 됐을 때']]));
}

function eyeContactBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '눈맞춤 안내 문구', SPORT_LIMITS.prompt),
    courtNumber(ctx, block, 'seconds', '바라볼 시간 (초)', ...SPORT_LIMITS.eyeSeconds),
    courtOutcomes(ctx, block, [['success', '눈맞춤 성공'], ['fail', '시선을 피했을 때']]));
}

function windowDrawBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '창문에 그릴 때 보이는 문구', SPORT_LIMITS.prompt),
    puzzleText(ctx, block, 'hint', '창문 그림 힌트', SPORT_LIMITS.prompt, false),
    courtOutcomes(ctx, block, [['success', '그림을 완성하면']]));
}

function inkDrawBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '그림 위에 나올 안내', SPORT_LIMITS.prompt),
    inkPad(block, () => ctx.changed()),
    courtOutcomes(ctx, block, [['success', '그림을 완성하면']]));
}

function wiresBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '판 위에 나올 안내', SPORT_LIMITS.prompt),
    wirePad(block, () => ctx.changed()),
    courtOutcomes(ctx, block, [['success', '모두 끼우면'], ['fail', '실패하면 (비워 두면 다시 해 볼 수 있어요)']]));
}

function benchBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '작전타임 안내 문구', SPORT_LIMITS.prompt),
    courtNumber(ctx, block, 'time', '작전타임 제한 (초)', ...SPORT_LIMITS.benchSeconds),
    field('작전타임 진행', selectBox([{ value: 'order', label: '순서대로 건네기' }, { value: 'moving', label: '움직이는 아이템 건네기' }],
      block.mode ?? 'order', (value) => { block.mode = value; ctx.changed(); }, { 'aria-label': '작전타임 진행' })),
    courtLines(ctx, block, 'items', '건넬 아이템', { max: SPORT_LIMITS.items, limit: SPORT_LIMITS.itemText, hint: '한 줄에 하나씩 적어요. 위에서 아래 순서로 건네요.' }),
    courtOutcomes(ctx, block, [['success', '보급 성공'], ['fail', '시간이 다 됐을 때', '실패로 숫자 기억은 줄어들지 않아요.']]));
}

function catchBallBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'prompt', '공이 날아올 때 보이는 문구', SPORT_LIMITS.prompt),
    courtNumber(ctx, block, 'durationMs', '공을 잡을 시간 (밀리초)', ...SPORT_LIMITS.catchMs),
    courtOutcomes(ctx, block, [['success', '공을 잡았을 때'], ['fail', '공을 놓쳤을 때']]));
}

function mvpNoteBlock(ctx, block, body) {
  const options = Array.isArray(block.options) ? block.options : (block.options = []);
  body.append(puzzleText(ctx, block, 'title', 'MVP 수첩 제목', SPORT_LIMITS.title, false),
    puzzleText(ctx, block, 'stats', '경기 기록', SPORT_LIMITS.prompt),
    puzzleText(ctx, block, 'prompt', 'MVP 후보에게 붙일 질문', SPORT_LIMITS.prompt));
  const list = el('div', { class: 'stack' });
  const draw = () => list.replaceChildren(...options.map((option, i) => el('div', { class: 'opt' },
    puzzleText(ctx, option, 'text', `${i + 1}번 MVP 후보 이름·코멘트`, SPORT_LIMITS.optionText, false),
    field('이동할 장면', selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), option.goto ?? '', (value) => {
      if (value) option.goto = resolveNewScene(ctx, value, option.text);
      else delete option.goto;
      ctx.changed();
      if (value === '__new') ctx.refresh();
    }, { 'aria-label': `${i + 1}번 후보 이동할 장면` })),
    fold('후보를 고르면 바뀌는 호감도·기억', effectsEditor(ctx, {
      get: () => option.effects,
      set: (value) => { if (value?.length) option.effects = value; else delete option.effects; },
    })),
    confirmButton({ label: '이 후보 지우기', confirmLabel: '한 번 더 누르면 지워요', className: 'btn small ghost',
      onConfirm: () => { options.splice(i, 1); ctx.changed(); draw(); } }))));
  draw();
  body.append(list, smallButton('+ MVP 후보 추가', () => {
    if (options.length >= SPORT_LIMITS.options) return toast(`MVP 후보는 ${SPORT_LIMITS.options}명까지 넣을 수 있어요.`);
    options.push({ text: '', effects: [] });
    ctx.changed();
    draw();
    list.lastElementChild?.querySelector('input')?.focus();
  }));
}

function flashlightBlock(ctx, block, body) {
  if (block.cabinet) {
    const clues = block.cabinet.clues ??= {};
    body.append(puzzleText(ctx, block, 'text', '보관함 안내', 500),
      field('보관실 밝기', selectBox([{ value: 'dark', label: '어둠 · 손전등' }, { value: 'bright', label: '밝음 · 탭해서 열기' }],
        block.cabinet.mode, value => { block.cabinet.mode = value; ctx.changed(); })),
      puzzleText(ctx, clues, 7, '7번 단서', 300, false),
      puzzleText(ctx, clues, 8, '8번 단서', 300, false),
      puzzleBranches(ctx, block, [['correct', '두 단서를 찾으면']]));
    return;
  }
  body.append(
    puzzleText(ctx, block, 'text', '손전등 화면에 보일 설명', 500),
    puzzleText(ctx, block, 'clue', '비춰서 찾을 단서', 200),
    puzzleText(ctx, block, 'taboo', '비추면 안 되는 대상 (선택)', 200),
    puzzleBranches(ctx, block, [['correct', '단서를 찾으면'], ['tabooGo', '금기를 비추면']]),
  );
}

function jigsawBlock(ctx, block, body) {
  body.append(
    puzzleText(ctx, block, 'title', '퍼즐 제목 (선택)', 60, false),
    puzzleText(ctx, block, 'text', '조각을 맞춘 뒤 보여 줄 문구', 600),
    puzzleBranches(ctx, block, [['correct', '조각을 맞추면']]),
  );
}

function tuneBlock(ctx, block, body) {
  const walkie = block.variant === 'walkie';
  const radioFields = walkie ? [['target', '정답 채널', 1, 16, 1]] : [
    ['target', '정답 주파수 (MHz)', 1, 2000, 0.1], ['min', '주파수 범위 시작', 1, 2000, 0.1],
    ['max', '주파수 범위 끝', 1, 2000, 0.1], ['tolerance', '허용 오차 (MHz)', 0.05, 2, 0.05],
  ];
  body.append(puzzleText(ctx, block, 'line', walkie ? '수신할 대사' : '주파수를 맞추면 나올 대사', 300),
    fold(walkie ? '무전기 설정' : '주파수 설정', el('div', { class: 'stack' }, radioFields.map(([key, label, min, max, step]) =>
      field(label, numberInput(block[key] ?? '', (value) => {
        if (value === '') delete block[key];
        else if (Number.isFinite(value)) block[key] = Math.min(max, Math.max(min, value));
        ctx.changed();
      }, { 'aria-label': label, min, max, step }))))),
    puzzleBranches(ctx, block, [['correct', walkie ? '무전이 잡히면' : '주파수를 맞추면']]));
}

function breathBlock(ctx, block, body) {
  body.append(puzzleText(ctx, block, 'text', '숨을 고르기 전에 보여 줄 문구', 1000),
    field('연출 세기', selectBox([{ value: 'normal', label: '보통' }, { value: 'strong', label: '강함' }],
      block.strength ?? 'normal', (value) => { block.strength = value; ctx.changed(); }, { 'aria-label': '연출 세기' })));
}

function redactBlock(ctx, block, body) {
  const parts = block.parts ??= [];
  const list = el('div', { class: 'stack' });
  const draw = () => list.replaceChildren(...parts.map((part, index) => {
    const secret = Object.hasOwn(part, 'secret');
    const label = `${index + 1}. ${secret ? '긁어서 드러날 글' : '처음부터 보이는 글'}`;
    return el('div', { class: 'stack' },
      puzzleText(ctx, part, secret ? 'secret' : 'text', label, secret ? 500 : 2000),
      confirmButton({ label: '이 문구 지우기', confirmLabel: '한 번 더 누르면 지워요', className: 'btn small ghost',
        onConfirm: () => { parts.splice(index, 1); ctx.changed(); draw(); } }),
    );
  }));
  const add = (key) => {
    if (parts.length >= 20) return toast('문구는 20개까지 넣을 수 있어요.');
    parts.push({ [key]: '' });
    ctx.changed();
    draw();
    list.lastElementChild?.querySelector('textarea')?.focus();
  };
  draw();
  body.append(list, el('div', { class: 'row-tools' },
    smallButton('+ 보이는 글', () => add('text')), smallButton('+ 가려진 글', () => add('secret'))));
}

function soundField(ctx, block, optional) {
  const options = [...SOUND_EFFECTS, { id: 'shutter', label: '셔터' }, ...EXTENDED_SOUND_EFFECTS].map(({ id, label }) => ({ value: id, label }));
  if (optional) options.unshift({ value: '', label: '효과음 없음' });
  const sound = selectBox(options, resolveSoundEffect(block.sfx) ?? (optional ? '' : 'knock'), (v) => {
    if (v) block.sfx = v;
    else { delete block.sfx; delete block.sfxRepeat; }
    ctx.changed();
  }, { 'aria-label': '효과음' });
  const repeat = selectBox([1, 2, 3].map((n) => ({ value: String(n), label: `${n}회 재생` })), String(block.sfxRepeat ?? 1), (v) => {
    if (v === '1' || !block.sfx) delete block.sfxRepeat;
    else block.sfxRepeat = Number(v);
    ctx.changed();
  }, { 'aria-label': '효과음 재생 횟수' });
  return el('div', { class: 'inline wrap' }, sound, repeat);
}

function soundBlock(ctx, block, body) {
  body.append(soundField(ctx, block, false));
}

function matchClockToggle(ctx, block, change = () => {}) {
  return el('label', { class: 'inline' },
    el('input', { type: 'checkbox', checked: block.matchClock === true, onchange: (event) => {
      if (event.target.checked) block.matchClock = true;
      else delete block.matchClock;
      change();
      ctx.changed();
      ctx.refresh();
    } }), '경기시계 연동');
}

function tapScoreBlock(ctx, block, body) {
  body.append(field('동작', selectBox([
    { value: 'start', label: '시작 · 본문을 넘길 때마다 1점' },
    { value: 'end', label: '종료 · 바로 숨기기' },
  ], block.action, (action) => {
    block.action = action;
    if (action === 'start') { block.home ??= 17; block.away ??= 24; block.target ??= 25; }
    ctx.changed();
    ctx.refresh();
  })));
  if (block.action === 'end') return;
  body.append(field('표시 이름', textInput(block.label ?? '', (v) => { block.label = v; ctx.changed(); }, { maxlength: 24 })));
  for (const [key, label] of [['home', '우리 팀 시작 점수'], ['away', '상대 팀 점수'], ['target', '목표 점수']]) {
    body.append(field(label, numberInput(block[key], (v) => { block[key] = v; ctx.changed(); }, { min: 0, max: 99, step: 1 })));
  }
  body.append(el('p', { class: 'hint', text: '목표 점수는 시작 점수보다 높아야 해요. 17점에서 25점으로 쓰면 8번 넘길 때 사라져요.' }));
}

function matchClockBlock(ctx, block, body) {
  body.append(field('동작', selectBox([
    { value: 'start', label: '시작 · 화면 위에 표시' },
    { value: 'set', label: '갱신 · 표시 중인 시간 바꾸기' },
    { value: 'end', label: '종료 · 숨기기' },
  ], block.action ?? 'start', (action) => {
    block.action = action;
    if (action !== 'end') block.time ||= '00:18.4';
    if (action === 'start') block.label ||= '4Q';
    ctx.changed();
    ctx.refresh();
  })));
  if (block.action === 'start') body.append(field('구간', textInput(block.label, (value) => { block.label = value; ctx.changed(); }, { maxlength: 24, placeholder: '예: 4Q' })));
  if (block.action !== 'end') body.append(field('남은 시간', textInput(block.time, (value) => { block.time = value; ctx.changed(); }, { placeholder: '00:18.4' })));
  body.append(el('p', { class: 'hint', text: '기본적으로 초가 흐르지 않아요. 마지막 선택지나 연타에서 경기시계 연동을 켜면 제한 시간이 시작돼요.' }));
}

function clockBlock(ctx, block, body) {
  for (const [key, label, example, max] of [
    ['time', '24시간제 시각', '01:14', 5],
    ['date', '날짜 (선택)', '12월 5일 토요일', 40],
    ['status', '휴대폰 상태 (선택)', '배터리 3%', 40],
  ]) {
    body.append(textInput(block[key] ?? '', (v) => { block[key] = v; ctx.changed(); },
      { placeholder: example, 'aria-label': label, maxlength: max }));
  }
}

function noticeBlock(ctx, block, body) {
  const labels = { push: '상단 푸시 알림', toast: '플로팅 토스트', widget: '시간 위젯', disaster: '긴급 재난문자', quest: '퀘스트 카드' };
  const hints = { push: '앱 이름', widget: '시각 (예: 01:02)', disaster: '발신처', quest: '목표 제목' };
  body.append(selectBox(NOTICE_STYLES.map((kind) => ({ value: kind, label: labels[kind] })), block.style, (v) => {
    block.style = v;
    ctx.changed();
    ctx.refresh();
  }, { 'aria-label': '공지 종류' }));
  if (hints[block.style]) body.append(textInput(block.label, (v) => { block.label = v; ctx.changed(); },
    { 'aria-label': hints[block.style], placeholder: hints[block.style] }));
  body.append(textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { 'aria-label': '공지 내용' }));
}

function ambientBlock(ctx, block, body) {
  body.append(selectBox([{ value: 'rain', label: '빗소리 시작' }, { value: 'cut', label: '배경음 끊기' }],
    block.mode, (v) => { block.mode = v; ctx.changed(); }, { 'aria-label': '배경음' }));
}

function echoBlock(ctx, block, body) {
  body.append(textInput(block.text, (v) => { block.text = v; ctx.changed(); },
    { 'aria-label': '남는 한 문장', maxlength: 180, placeholder: '다음 장면에 잠깐 남을 문장' }));
}

function journalBlock(ctx, block, body) {
  body.append(
    field('노트 이름', textInput(block.book, (v) => { block.book = v; ctx.changed(); }, { maxlength: JOURNAL_LIMITS.book }),
      '같은 이름의 일지를 또 쓰면, 독자는 지난 장을 넘긴 뒤 새 장을 써요.'),
    field('날짜 (선택)', textInput(block.date, (v) => { block.date = v; ctx.changed(); }, { maxlength: JOURNAL_LIMITS.date, placeholder: '4월 12일' })),
    field('지난 장 넘기는 방향', selectBox([{ value: 'left', label: '왼쪽으로' }, { value: 'up', label: '위로' }],
      block.flip, (v) => { block.flip = v; ctx.changed(); })),
    field('오늘 쓸 내용', textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { maxlength: JOURNAL_LIMITS.text, rows: 5 }), '__글자__처럼 쓰면 밑줄, ~~글자~~처럼 쓰면 지운 줄이 그어져요.'),
    field('눈물 뚝뚝', selectBox([{ value: '', label: '없음' },
      ...Array.from({ length: JOURNAL_LIMITS.tears }, (_, i) => ({ value: String(i + 1), label: `${i + 1}방울` }))],
    String(block.tears || ''), (v) => {
      if (v) block.tears = Number(v); else delete block.tears;
      ctx.changed();
    }, { 'aria-label': '눈물 뚝뚝' }), '쓰는 도중 눈물이 떨어져 글씨가 번져요.'),
  );
  const doodles = Array.isArray(block.doodles) ? block.doodles : [];
  doodles.forEach((doodle, i) => {
    body.append(el('div', { class: 'msg' },
      el('div', { class: 'msg-head' },
        selectBox(JOURNAL_HANDS.map((value) => ({ value, label: JOURNAL_HAND_LABELS[value] })), doodle.hand ?? 'loose',
          (v) => { doodle.hand = v; ctx.changed(); }, { 'aria-label': '낙서 글씨' }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          doodles.splice(i, 1);
          if (!doodles.length) delete block.doodles;
          ctx.changed(); ctx.refresh();
        } })),
      textInput(doodle.text, (v) => { doodle.text = v; ctx.changed(); }, { maxlength: JOURNAL_LIMITS.doodle, placeholder: '지난 장에 남은 낙서', 'aria-label': '낙서 내용' }),
    ));
  });
  body.append(smallButton('+ 지난 장에 낙서 남기기', () => {
    (block.doodles ??= []).push({ hand: 'loose', text: '' });
    ctx.changed(); ctx.refresh();
  }, { disabled: doodles.length >= JOURNAL_LIMITS.doodles }),
  el('p', { class: 'hint', text: '낙서는 독자가 지난 장을 넘기기 전에, 다른 사람 글씨로 지난 장에 보여요.' }));
}

function linkBlock(ctx, block, body) {
  body.append(
    field('단추 이름', textInput(block.label ?? '', (v) => { block.label = v; ctx.changed(); }, { maxlength: 40, placeholder: '추리하러 가기' })),
    field('갈 페이지 (우리 사이트 안만)', textInput(block.href ?? '', (v) => { block.href = v; ctx.changed(); }, { maxlength: 260, placeholder: 'mystery.html?case=043' })));
}

function tearyBlock(ctx, block, body) {
  body.append(
    field('흐려진 채 보일 문장', textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { maxlength: 300, rows: 3 })),
    field('깜빡여야 걷히는 횟수', selectBox([1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}번` })), String(block.blinks ?? 2),
      (v) => { block.blinks = Number(v); ctx.changed(); })),
    el('p', { class: 'hint', text: '화면 가장자리가 눈물로 뿌옇게 번지고, 독자가 화면을 탭할 때마다 눈을 깜빡여 조금씩 걷혀요.' }),
  );
}

function albumBlock(ctx, block, body) {
  const photos = Array.isArray(block.photos) ? block.photos : (block.photos = []);
  const story = ctx.story;
  const choices = () => [{ value: '', label: '사진 없이 글로 남기기' },
    ...Object.entries(story.assets ?? {}).map(([value, asset]) => ({ value, label: asset.alt || value }))];
  const selects = [];
  body.append(field('사진첩 제목', textInput(block.title, (v) => { block.title = v; ctx.changed(); }, { maxlength: ALBUM_LIMITS.title, placeholder: '네코마 3학년' })));
  photos.forEach((photo, i) => {
    const select = selectBox(choices(), photo.asset ?? '', (v) => {
      if (v) photo.asset = v; else delete photo.asset;
      upload.textContent = photo.asset ? '사진 바꾸기' : '사진 올리기';
      ctx.changed();
    }, { 'aria-label': `${i + 1}번째 사진` });
    const file = el('input', { type: 'file', hidden: true, accept: 'image/png,image/jpeg,image/webp,image/avif',
      'aria-label': `${i + 1}번째 사진 파일` });
    const status = el('small', { class: 'hint', role: 'status' });
    const upload = el('button', { class: 'btn small ghost', type: 'button',
      text: photo.asset ? '사진 바꾸기' : '사진 올리기', onclick: () => file.click() });
    file.addEventListener('change', async () => {
      const picked = file.files?.[0];
      if (!picked) return;
      upload.disabled = true;
      status.textContent = '사진을 줄이는 중…';
      try {
        const { data } = await encodeWriterImage(picked);
        if (!file.isConnected || ctx.story !== story || !photos.includes(photo)) return;
        const assets = story.assets ?? {};
        const reused = Object.entries(assets).find(([, asset]) => asset.data === data)?.[0];
        const id = reused ?? newImageId(assets);
        const alt = (photo.text?.trim() || picked.name.replace(/\.[^.]+$/, '').trim() || `사진 ${i + 1}`).slice(0, IMAGE_ALT_MAX);
        if (!reused) story.assets = putImageAsset(assets, id, { data, alt });
        photo.asset = id;
        for (const [other, dropdown] of selects) {
          dropdown.replaceChildren(...choices().map(({ value, label }) => el('option', { value, text: label })));
          dropdown.value = other.asset ?? '';
        }
        upload.textContent = '사진 바꾸기';
        status.textContent = '이 장에 사진을 넣었어요.';
        ctx.changed();
      } catch (error) {
        status.textContent = error?.message || '사진을 넣지 못했어요.';
      } finally {
        file.value = '';
        upload.disabled = false;
      }
    });
    selects.push([photo, select]);
    body.append(el('div', { class: 'msg' },
      el('div', { class: 'msg-head' }, select,
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          photos.splice(i, 1);
          ctx.changed(); ctx.refresh();
        } })),
      el('div', { class: 'row-tools' }, upload, file, status),
      textInput(photo.text, (v) => { photo.text = v; ctx.changed(); },
        { maxlength: ALBUM_LIMITS.text, placeholder: '사진 아래 메모 (사진이 없으면 그 장면을 글로)', 'aria-label': `${i + 1}번째 사진 메모` }),
    ));
  });
  body.append(smallButton('+ 사진 한 장 더', () => {
    photos.push({ text: '' });
    ctx.changed(); ctx.refresh();
  }, { disabled: photos.length >= ALBUM_LIMITS.photos }),
  field('마지막 빈 장의 글 (선택)', textInput(block.last, (v) => { block.last = v; ctx.changed(); }, { maxlength: ALBUM_LIMITS.last, placeholder: '다음 사진은, 우리가.' })),
  el('p', { class: 'hint', text: '각 장에서 바로 사진을 올리거나, 목록에서 이미 있는 사진을 고를 수 있어요. 직접 찍었거나 그린 사진, 허락받은 그림만 넣어 주세요.' }));
}

function compareBlock(ctx, block, body) {
  for (const [key, label, limit] of [
    ['title', '비교 제목', 45], ['beforeLabel', '이전 기록 이름', 45], ['before', '이전 기록 본문', 400],
    ['beforeImage', '이전 사진 (로컬 경로)', 160], ['afterLabel', '이후 기록 이름', 45], ['after', '이후 기록 본문', 400],
    ['afterImage', '이후 사진 (로컬 경로)', 160], ['clue', '찾을 차이', 400],
  ]) {
    body.append(textInput(block[key], (v) => { block[key] = v; ctx.changed(); },
      { 'aria-label': label, maxlength: limit, placeholder: label }));
  }
}

function cutBlock(ctx, block, body) {
  body.append(selectBox(CUT_PRESETS.map(({ id: value, label }) => ({ value, label })), block.style,
    (v) => { block.style = v; ctx.changed(); ctx.refresh(); }, { 'aria-label':'화면 전환 효과' }));
  if (block.style === 'date') body.append(textInput(block.text, (v) => { block.text = v; ctx.changed(); },
    { 'aria-label':'날짜 또는 시각', placeholder:'사고 당일 23:40' }));
  if (block.style === 'title') {
    for (const [key,label] of [['text','타이틀 큰 글'],['kicker','위 작은 글'],['sub','아래 작은 글']]) body.append(puzzleText(ctx, block, key, label, 40, false));
  }
}

function courtCallBlock(ctx, block, body) {
  body.append(field('경기 연출', selectBox(Object.entries(REFEREE_CALLS).map(([value, call]) => ({ value, label: call.label })),
    block.style, (style) => { block.style = style; block.sfx = REFEREE_CALLS[style].sound; ctx.changed(); ctx.refresh(); })),
    field('함께 보여 줄 문구 (선택)', textInput(block.text, (value) => { block.text = value; ctx.changed(); }, { maxlength:300 })),
    soundField(ctx, block, true));
}

function courtTapingBlock(ctx, block, body) {
  body.append(field('테이핑 부위', selectBox(Object.entries(TAPING_TARGETS).map(([value, label]) => ({ value, label })),
    block.target, (target) => { block.target = target; ctx.changed(); })),
    field('끝난 뒤 보여 줄 문장 (선택)', textInput(block.text, (value) => { block.text = value; ctx.changed(); }, { maxlength:300 })));
}

function courtBlock(ctx, block, body) {
  const note = block.type === 'managerNote';
  if (!note) {
    const manual = block.targetHome !== undefined;
    body.append(field('점수판 방식', selectBox([
      { value:'goal', label:'우리 팀 점수를 직접 올리기' },
      { value:'sequence', label:'미리 적은 점수 순서대로 넘기기' },
    ], manual ? 'goal' : 'sequence', (value) => {
      if (value === 'goal') {
        block.homeName = block.home;
        block.awayName = block.away;
        const first = courtScoreFrame(block.scores?.[0])?.split(':').map(Number) ?? [24, 24];
        [block.home, block.away] = first;
        block.home = Math.min(98, block.home);
        block.targetHome = block.home + 1;
        delete block.scores;
      } else {
        block.scores = [`${block.home}:${block.away}`, `${block.targetHome}:${block.away}`];
        block.home = block.homeName;
        block.away = block.awayName;
        delete block.homeName;
        delete block.awayName;
        delete block.targetHome;
      }
      ctx.changed();
      ctx.refresh();
    })));
    if (manual) {
      for (const [key, label] of [['homeName','왼쪽 팀 이름'], ['awayName','오른쪽 팀 이름']]) {
        body.append(field(label, textInput(block[key], (value) => { block[key] = value; ctx.changed(); }, { maxlength:24 })));
      }
      for (const [key, label, max] of [['home','우리 팀 시작 점수',98], ['away','상대 팀 시작 점수',99], ['targetHome','우리 팀 목표 점수',99]]) {
        body.append(field(label, numberInput(block[key], (value) => {
          block[key] = value === '' ? (key === 'targetHome' ? 1 : 0) : value;
          ctx.changed();
        }, { min:key === 'targetHome' ? 1 : 0, max, step:1 }), key === 'targetHome' ? '시작 점수보다 커야 해요.' : null));
      }
      return;
    }
  }
  for (const [key, label, limit] of note ? [['title', '노트 제목', 60]] :
    [['home', '왼쪽 팀 이름', 24], ['away', '오른쪽 팀 이름', 24]]) {
    body.append(field(label, textInput(block[key], (value) => { block[key] = value; ctx.changed(); }, { maxlength: limit })));
  }
  if (!note) {
    body.append(field('넘기는 방법', selectBox([
      { value: '', label: '독자가 한 장씩 넘기기' },
      { value: '1000', label: '저절로 · 빠르게 (1초)' },
      { value: '1600', label: '저절로 · 보통 (1.6초)' },
      { value: '2500', label: '저절로 · 천천히 (2.5초)' },
    ], block.auto ? String(block.auto) : '', (value) => {
      if (value) block.auto = Number(value);
      else delete block.auto;
      ctx.changed();
    }), '저절로 넘기면 실시간 중계처럼 점수가 바뀌고, 끝나면 이어서 읽어요.'));
  }
  const key = note ? 'pages' : 'scores';
  const hint = el('p', { class: 'hint', 'aria-live': 'polite' });
  const showWarning = (lines) => {
    const tooMany = lines.length > COURT_PAGE_LIMIT;
    const invalid = note ? lines.some((line) => line.length > COURT_NOTE_LIMIT)
      : lines.some((line) => courtScoreFrame(line) === null);
    hint.textContent = tooMany ? `최대 ${COURT_PAGE_LIMIT}줄까지만 읽기 화면에 나와요.`
      : invalid ? (note ? `한 장은 ${COURT_NOTE_LIMIT}자까지 보여요.` : '점수는 23:23처럼 적어 주세요. 잘못 적은 줄은 표시되지 않아요.') : '';
  };
  const lines = Array.isArray(block[key]) ? block[key] : [];
  const area = textArea(lines.join('\n'), (value) => {
    block[key] = value.split('\n').map((line) => line.trim()).filter(Boolean);
    showWarning(block[key]);
    ctx.changed();
  }, { placeholder: note ? '오늘의 기록' : '23:23\n24:23\n25:23' });
  body.append(field(note ? '노트 내용' : '점수 순서', area, `한 줄이 한 장이에요. 최대 ${COURT_PAGE_LIMIT}장.`), hint,
    soundField(ctx, block, true));
  showWarning(lines.filter(Boolean));
}

function tactileBlock(ctx, block, body) {
  const names = { flip:'종이 뒷면', impress:'눌린 글씨', glass:'유리 김 닦기' };
  body.append(selectBox(Object.entries(names).map(([value,label]) => ({value,label})), block.style,
    (v) => { block.style = v; ctx.changed(); }, { 'aria-label':'단서 방식' }));
  for (const [key,label] of [['front','겉에 보이는 글'],['back','드러날 글']]) {
    body.append(textArea(block[key], (v) => { block[key] = v; ctx.changed(); }, { 'aria-label':label, placeholder:label }));
  }
}

function receiptWaitBlock(ctx, block, body) {
  body.append(textInput(block.text, (v) => { block.text = v; ctx.changed(); },
    { 'aria-label':'읽음을 기다릴 메시지', placeholder:'먼저 가.' }),
    numberInput((block.ms || 3000)/1000, (v) => { block.ms = (Number(v) || 3)*1000; ctx.changed(); },
      { 'aria-label':'읽음까지 초', min:1, max:8, step:1 }));
}

function vaultPuzzleBlock(ctx, block, body) {
  const variant = selectBox(VAULT_PUZZLES.map((value) => ({value,label:VAULT_LABELS[value]})),
    block.puzzle, (value) => {
      const next = vaultExample(value);
      Object.assign(block,{puzzle:value,data:next.data});
      data.value = JSON.stringify(block.data,null,2);
      message.textContent = '';
      ctx.changed();
    }, {'aria-label':'퍼즐 종류'});
  const message = el('p',{class:'hint',role:'status'});
  const data = el('textarea',{rows:5,value:JSON.stringify(block.data,null,2),'aria-label':'퍼즐 설정'});
  data.addEventListener('input',() => {
    try {
      const parsed = vaultData(block.puzzle,JSON.parse(data.value));
      if (!parsed) throw new Error();
      block.data = parsed;
      message.textContent = '';
      ctx.changed();
    } catch {
      message.textContent = '설정이 올바르지 않아 마지막으로 저장한 값을 유지해요.';
    }
  });
  const words = (key,label) => field(label,textInput(block[key],(v) => {block[key]=v;ctx.changed();},{'aria-label':label}));
  body.append(field('퍼즐 종류',variant),words('title','퍼즐 제목'),words('prompt','푸는 방법'),words('hint','힌트'),
    field('퍼즐 설정',data,'정답과 배치는 예시의 구조를 유지하며 값을 바꾸세요.'),message,
    field('성공 메시지',textInput(block.success?.text,(v)=>{ block.success={...block.success,text:v};ctx.changed(); },{'aria-label':'성공 메시지'})),
    field('성공 후 이동',selectBox(sceneOptions(ctx.story,'(이 장면에서 계속)'),block.success?.goto ?? '',(goto)=>{
      block.success={...block.success,goto};
      ctx.changed();
    },{'aria-label':'성공 후 이동'})));
}

function imageSceneBlock(ctx, block, body) {
  const modes = { plain:'그대로', pieces:'찢어진 조각', blur:'흐린 사진', frost:'서리', wipe:'가린 부분' };
  const photos = [{value:'',label:'사진 선택'}, ...Object.entries(ctx.story.assets ?? {}).map(([value, asset]) => ({value,label:asset.alt || value}))];
  body.append(selectBox(photos, block.asset, (v) => { block.asset = v; ctx.changed(); }, { 'aria-label':'사진' }),
    selectBox(Object.entries(modes).map(([value,label]) => ({value,label})), block.style,
      (v) => { block.style = v; ctx.changed(); }, { 'aria-label':'사진 연출' }),
    textInput(block.text, (v) => { block.text = v; ctx.changed(); }, { 'aria-label':'사진 설명', placeholder:'사진을 공개한 뒤에 보여줄 문장' }));
  if (photos.length === 1) body.append(el('p', { class:'hint', text:'사진은 글쓰기의 [사진 넣기] 또는 사진이 포함된 JSON을 사용하세요.' }));
}

function blackoutField(ctx, block) {
  const current = blackoutHold(block.blackoutHoldMs);
  return field('암전 유지 시간 (초)', numberInput(current === null ? '' : current / 1000, (value) => {
    const hold = value === '' ? null : blackoutHold(value * 1000);
    if (hold === null) delete block.blackoutHoldMs;
    else block.blackoutHoldMs = hold;
    ctx.changed();
  }, { inputmode: 'decimal', min: 0, max: BLACKOUT_MAX_SECONDS, step: 'any', placeholder: '기본 0.42초', 'aria-label': '암전 유지 시간 (초)' }),
  '완전히 검게 된 뒤 유지할 시간이에요. 0~10초. 비우면 기존 기본값으로 재생해요.');
}

function screenEffectField(ctx, block) {
  const nameFor = (value) => (EFFECT_NAMES[value] ?? value).split(' (')[0];
  const selected = () => block.screenFx ?? (block.fx === 'blackout' ? 'blackout' : '');
  const label = () => selected() ? `화면 연출: ${nameFor(selected())}` : '+ 화면 연출 추가하기';
  const newIds = CINEMATIC_EFFECTS.map(({ id }) => id);
  const ids = block.type === 'narration' ? [...newIds, ...INLINE_SCREEN_EFFECTS.filter((id) => !newIds.includes(id))] : newIds;
  const styles = [{ value: '', label: '없음' }, ...ids.map((value) => ({ value, label: EFFECT_NAMES[value] ?? value }))];
  const hold = blackoutField(ctx, block);
  hold.hidden = selected() !== 'blackout';
  const screen = fold(label(), [field('화면 연출', selectBox(styles, selected(), (value) => {
    if (block.fx === 'blackout' && selected() === 'blackout' && !block.screenFx) {
      if (value !== 'blackout') {
        delete block.fx;
        if (value) block.screenFx = value;
      }
    } else if (value) block.screenFx = value;
    else delete block.screenFx;
    hold.hidden = selected() !== 'blackout';
    screen.querySelector('summary').textContent = label();
    ctx.changed();
  }, { 'aria-label': block.type === 'narration' ? '지문에 넣을 화면 연출' : '이 블록에 넣을 화면 연출' }), '이 블록이 나타날 때 함께 시작해요. 별도 블록이나 탭은 필요 없어요.'), hold]);
  return screen;
}

function forumBlock(ctx, block, body) {
  const set = (key, value) => { block[key] = value; ctx.changed(); };
  const styles = Object.entries(BOARD_STYLE_LABELS).map(([value, label]) => ({ value, label }));
  const option = (label, checked, change) => {
    const tick = el('input', { type: 'checkbox' });
    tick.checked = Boolean(checked);
    tick.addEventListener('change', () => change(tick.checked));
    return el('label', { class: 'hint' }, tick, ' ', label);
  };
  block.pages ??= [{ comments: [] }];
  body.append(
    field('게시판 스타일', selectBox(styles, block.style, (value) => { set('style', value); ctx.refresh(); })),
    field('게시판 이름', textInput(block.name, (value) => set('name', value), { maxlength: 200 })),
    ...(['talk', 'fan'].includes(block.style) ? [field('말머리', textInput(block.category, (value) => set('category', value), { maxlength: 32 }))] : []),
    field('글 제목', textInput(block.title, (value) => set('title', value), { maxlength: 200 })),
    field('글쓴이', textInput(block.author, (value) => set('author', value), { maxlength: 200 })),
    field('게시글 본문', textArea(block.body, (value) => set('body', value))),
    option('독자가 작품 속에 댓글을 쓸 수 있게 하기', block.compose, (value) => { set('compose', value); ctx.refresh(); }),
  );
  block.pages.forEach((page, index) => {
    const refreshMode = page.afterPost && block.compose ? 'posted' : page.auto ? 'auto' : 'manual';
    const controls = index === 0 ? [] : [
      field('새 댓글이 올라오는 때', selectBox([
        { value: 'manual', label: '새로고침 누르면' }, { value: 'auto', label: '잠시 후 (새로고침도 가능)' },
        ...(block.compose ? [{ value: 'posted', label: '독자가 댓글을 등록한 뒤' }] : []),
      ], refreshMode, (value) => {
        if (value === 'posted') page.afterPost = true; else delete page.afterPost;
        if (value === 'manual') delete page.auto; else page.auto ??= 2000;
        ctx.changed(); ctx.refresh();
      })),
      ...(page.auto ? [field('기다리는 시간 (초)', numberInput(page.auto / 1000, (value) => {
        page.auto = Math.min(30000, Math.max(1000, (value || 1) * 1000)); ctx.changed();
      }, { min: 1, max: 30, step: 0.5 }))] : []),
    ];
    const rows = page.comments.map((comment, ci) => {
      const update = (key, value) => {
        if (value === '' && (key === 'id' || key === 'parent')) delete comment[key];
        else comment[key] = value;
        ctx.changed();
      };
      return fold(`댓글 ${ci + 1}${comment.name ? ' · ' + comment.name : ''}`, [
        field('닉네임', textInput(comment.name, (value) => {
          update('name', value);
          if (value === '나') comment.me = true; else delete comment.me;
          if (value === '글쓴이' || value === '작성자') comment.op = true; else delete comment.op;
        }, { maxlength: 40 })),
        field('내용', textArea(comment.text, (value) => update('text', value), { maxlength: 1000 })),
        option('대댓글', comment.reply || comment.parent, (value) => {
          if (!value) delete comment.parent;
          update('reply', value); ctx.refresh();
        }),
        ...(comment.reply || comment.parent ? [field('어느 댓글에 답할지 (선택)', textInput(comment.parent === 'reader' ? '내댓글' : comment.parent, (value) => {
          update('parent', value.trim() === '내댓글' ? 'reader' : value.trim().replace(/[^a-z0-9_-]/gi, ''));
        }, { maxlength: 24 }), '앞선 댓글 번호를 입력하세요. 독자가 쓴 댓글은 내댓글로 지정해요.')] : []),
        field('댓글 번호 (선택)', textInput(comment.id, (value) => update('id', value.replace(/[^a-z0-9_-]/gi, '')), { maxlength: 24 }), '나중에 이 댓글을 대댓글 대상으로 지정할 때 써요. (예: 1)'),
        confirmButton({ label: '댓글 삭제', confirmLabel: '다시 눌러 삭제', onConfirm: () => {
          page.comments.splice(ci, 1); ctx.changed(); ctx.refresh();
        } }),
      ], true);
    });
    body.append(fold(index ? `새 댓글 묶음 ${index}` : '처음 보이는 댓글', [
      ...controls, ...rows,
      smallButton('댓글 추가', () => {
        page.comments.push({ name: '', text: '' }); ctx.changed(); ctx.refresh();
      }, { disabled: page.comments.length >= SCREEN_LIMITS.comments }),
      ...(index ? [confirmButton({ label: '이 묶음 삭제', confirmLabel: '다시 눌러 삭제', onConfirm: () => {
        block.pages.splice(index, 1); ctx.changed(); ctx.refresh();
      } })] : []),
    ], true));
  });
  body.append(smallButton('새 댓글 묶음 추가', () => {
    block.pages.push({ comments: [] }); ctx.changed(); ctx.refresh();
  }, { disabled: block.pages.length >= SCREEN_LIMITS.pages }));
}

// ─────────── 앱 화면 블록 (중고거래·DM·스토리·배달·안내문) ───────────
const MARKET_STATUS_NAMES = { selling: '판매중', reserved: '예약중', sold: '거래완료' };
const BACKDROP_NAMES = { night: '밤', rain: '비', dusk: '노을', sea: '바다', snow: '눈', cafe: '카페', bloom: '꽃' };

/** 앱 화면의 한 줄 입력칸: 비우면 키를 지워요 */
function screenText(ctx, target, key, label, attrs = {}, hint) {
  return field(label, textInput(target[key], (v) => {
    if (v || attrs.keep) target[key] = v;
    else delete target[key];
    ctx.changed();
  }, { maxlength: 100, ...attrs }), hint);
}

/** 중고거래·DM 말풍선 목록 */
function screenChat(ctx, block, { heart = false } = {}) {
  if (!Array.isArray(block.messages)) block.messages = [];
  const list = el('div', { class: 'msgs' });
  block.messages.forEach((msg, i) => {
    const isPhoto = typeof msg.photo === 'string';
    const kind = selectBox([{ value: 'text', label: '말' }, { value: 'photo', label: '사진' }], isPhoto ? 'photo' : 'text', (v) => {
      if (v === 'photo') { msg.photo = msg.text || '사진'; delete msg.text; }
      else { msg.text = msg.photo === '사진' ? '' : (msg.photo ?? ''); delete msg.photo; }
      ctx.changed();
      ctx.refresh();
    }, { 'aria-label': '말풍선 종류' });
    const row = el('div', { class: `msg${msg.from === 'me' ? ' mine' : ''}` },
      el('div', { class: 'msg-head' },
        selectBox(speakerOptions(ctx.story, { blank: '— 보낸 사람 —' }), msg.from ?? '', (v) => {
          msg.from = resolveNewCharacter(ctx, v);
          ctx.changed();
          ctx.refresh();
        }, { 'aria-label': '보낸 사람', class: msg.from ? '' : 'missing' }),
        kind,
        iconButton('↑', '위로', () => moveItem(block.messages, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          block.messages.splice(i, 1); ctx.changed(); ctx.refresh();
        } }),
      ),
      isPhoto
        ? textInput(msg.photo, (v) => { msg.photo = v; ctx.changed(); }, { maxlength: 100, placeholder: '사진 설명', 'aria-label': '사진 설명' })
        : textArea(msg.text, (v) => { msg.text = v; ctx.changed(); }, { rows: 1, maxlength: 1000, placeholder: '메시지', 'aria-label': '메시지' }),
    );
    if (heart) {
      const box = el('input', { type: 'checkbox' });
      box.checked = msg.heart === true;
      box.addEventListener('change', () => {
        if (box.checked) msg.heart = true;
        else delete msg.heart;
        ctx.changed();
      });
      row.append(el('label', { class: 'w-copy-check' }, box, el('span', { text: '하트 누르기' })));
    }
    list.append(row);
  });
  const full = block.messages.length >= SCREEN_LIMITS.messages;
  return [list, smallButton('+ 말풍선', () => {
    const last = block.messages.at(-1);
    const other = Object.keys(ctx.story.characters)[0] ?? 'me';
    block.messages.push({ from: last ? (last.from === 'me' ? other : 'me') : other, text: '' });
    ctx.changed();
    ctx.refresh({ focus: '[data-block] .msgs .msg:last-child textarea' });
  }, { disabled: full })];
}

function marketBlock(ctx, block, body) {
  const item = (block.item ??= { name: '', price: '', status: 'selling' });
  body.append(
    screenText(ctx, block, 'app', '앱 이름', { maxlength: 30, keep: true, placeholder: '동네장터' }),
    screenText(ctx, item, 'name', '물건 이름', { keep: true }),
    screenText(ctx, item, 'price', '가격', { maxlength: 30, keep: true, placeholder: '15,000원' }),
    screenText(ctx, item, 'place', '동네', { maxlength: 30, keep: true }),
    field('거래 상태', selectBox(MARKET_STATUSES.map((value) => ({ value, label: MARKET_STATUS_NAMES[value] })), item.status ?? 'selling',
      (v) => { item.status = v; ctx.changed(); })),
    screenText(ctx, block, 'manner', '매너온도 (선택)', { placeholder: '41.2' }),
    screenText(ctx, block, 'meet', '약속 (선택)', { placeholder: '토요일 3시 · 역 앞' }),
    ...screenChat(ctx, block),
  );
}

function dmBlock(ctx, block, body) {
  const seen = el('input', { type: 'checkbox' });
  seen.checked = block.seen === true;
  seen.addEventListener('change', () => {
    if (seen.checked) block.seen = true;
    else delete block.seen;
    ctx.changed();
  });
  body.append(
    screenText(ctx, block, 'account', '상대 계정', { maxlength: 40, keep: true, placeholder: 'haru_0612' }),
    el('label', { class: 'w-copy-check' }, seen, el('span', { text: '마지막에 "읽음" 표시' })),
    ...screenChat(ctx, block, { heart: true }),
  );
}

function storyScreenBlock(ctx, block, body) {
  if (!Array.isArray(block.slides) || !block.slides.length) block.slides = [{ backdrop: 'night' }];
  body.append(
    screenText(ctx, block, 'account', '계정', { maxlength: 40, keep: true }),
    screenText(ctx, block, 'ago', '올린 시간', { maxlength: 20, keep: true, placeholder: '2시간' }),
  );
  block.slides.forEach((slide, i) => {
    const fields = [
      field('배경', selectBox(STORY_BACKDROPS.map((value) => ({ value, label: BACKDROP_NAMES[value] ?? value })), slide.backdrop ?? 'night',
        (v) => { slide.backdrop = v; ctx.changed(); })),
      screenText(ctx, slide, 'alt', '사진 설명', { maxlength: 120 }),
      screenText(ctx, slide, 'text', '글', { maxlength: 120 }),
      screenText(ctx, slide, 'small', '작은 글', { maxlength: 120 }),
      screenText(ctx, slide, 'music', '음악', { maxlength: 120 }),
      screenText(ctx, slide, 'location', '위치', { maxlength: 120 }),
      screenText(ctx, slide, 'tag', '태그할 계정', { maxlength: 120 }, '독자를 태그하려면 me'),
    ];
    if (block.slides.length > 1) fields.push(confirmButton({ label: '이 장 삭제', confirmLabel: '다시 눌러 삭제', className: 'btn small ghost', onConfirm: () => {
      const hadPoll = slide.poll === true;
      block.slides.splice(i, 1);
      if (hadPoll && block.poll) block.slides.at(-1).poll = true;
      ctx.changed(); ctx.refresh();
    } }));
    body.append(fold(`${i + 1}장`, fields, block.slides.length === 1));
  });
  if (block.poll) {
    body.append(fold('투표', [
      screenText(ctx, block.poll, 'question', '질문', { maxlength: 120, keep: true }),
      ...(block.poll.options ?? []).map((option, i) => screenText(ctx, option, 'text', `보기 ${i + 1}`, { maxlength: 60, keep: true })),
      el('p', { class: 'hint', text: '보기 수를 바꾸려면 「글쓰기」에서 고쳐요. (고른 답이 기억으로 저장돼요)' }),
    ]));
  }
  body.append(smallButton('+ 장 추가', () => {
    block.slides.push({ backdrop: 'night' }); ctx.changed(); ctx.refresh();
  }, { disabled: block.slides.length >= SCREEN_LIMITS.slides }));
}

function deliveryBlock(ctx, block, body) {
  if (!Array.isArray(block.items)) block.items = [];
  const won = (v) => Math.max(0, Math.round(Number(v) || 0));
  body.append(
    screenText(ctx, block, 'app', '앱 이름 (선택)', { maxlength: 60 }),
    screenText(ctx, block, 'store', '가게', { maxlength: 60, keep: true }),
  );
  const list = el('div', { class: 'msgs' });
  block.items.forEach((item, i) => {
    list.append(el('div', { class: 'msg' },
      el('div', { class: 'msg-head' },
        textInput(item.name, (v) => { item.name = v; ctx.changed(); }, { maxlength: 60, placeholder: '메뉴', 'aria-label': '메뉴 이름', class: 'grow' }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          block.items.splice(i, 1); ctx.changed(); ctx.refresh();
        } })),
      el('div', { class: 'inline' },
        numberInput(item.qty, (v) => { item.qty = Math.min(99, Math.max(1, won(v))); ctx.changed(); }, { min: '1', max: '99', 'aria-label': '개수', placeholder: '개수' }),
        numberInput(item.price, (v) => { item.price = won(v); ctx.changed(); }, { min: '0', 'aria-label': '가격(원)', placeholder: '가격(원)' })),
    ));
  });
  body.append(list, smallButton('+ 메뉴', () => {
    block.items.push({ name: '', qty: 1, price: 0 }); ctx.changed(); ctx.refresh();
  }, { disabled: block.items.length >= SCREEN_LIMITS.items }),
  field('배달팁 (원)', numberInput(block.fee, (v) => { block.fee = won(v); ctx.changed(); }, { min: '0' })),
  screenText(ctx, block, 'request', '요청사항', { maxlength: 200 }),
  screenText(ctx, block, 'rider', '라이더', { maxlength: 200 }),
  screenText(ctx, block, 'eta', '도착 예정', { maxlength: 200, placeholder: '25분 후' }),
  field('처음 보이는 단계', selectBox(DELIVERY_STEPS.map((label, i) => ({ value: String(i), label })), String(block.step ?? 0),
    (v) => { block.step = Number(v); ctx.changed(); })),
  );
}

function posterBlock(ctx, block, body) {
  if (!Array.isArray(block.lines)) block.lines = [];
  body.append(
    field('머리말', selectBox(POSTER_LABELS.map((value) => ({ value, label: value })), block.label ?? '안내문',
      (v) => { block.label = v; ctx.changed(); })),
    field('모양', selectBox([{ value: 'clean', label: '깨끗한 종이' }, { value: 'old', label: '낡은 종이' }], block.style ?? 'clean',
      (v) => { block.style = v; ctx.changed(); })),
    screenText(ctx, block, 'title', '제목', { keep: true }),
    field('내용 (한 줄에 하나)', textArea(block.lines.join('\n'), (v) => {
      block.lines = v.split('\n').slice(0, SCREEN_LIMITS.lines).map((line) => line.slice(0, 300));
      ctx.changed();
    }, { rows: 4 }), `최대 ${SCREEN_LIMITS.lines}줄까지 보여요.`),
  );
}

function postitBlock(ctx, block, body) {
  const palette = ['노랑', '분홍', '하늘', '연두', '보라'];
  const styleLabels = { font: '글꼴', ink: '잉크', tilt: '기울기', align: '정렬' };
  const options = (presets, fallback = '기본') => [
    { value: '', label: fallback },
    ...Object.entries(presets).map(([value, label]) => ({ value, label })),
  ];
  block.notes ??= [];
  body.append(field('게시판 제목', textInput(block.name, (value) => {
    block.name = value; ctx.changed();
  }, { maxlength: 100 })));
  for (const [idx, note] of block.notes.entries()) {
    const set = (key, value) => {
      if (!value && !['color', 'text'].includes(key)) delete note[key];
      else note[key] = value;
      ctx.changed();
    };
    body.append(fold(`메모 ${idx + 1}`, [
      field('종이색', selectBox(POSTIT_COLORS.map((value, i) => ({ value, label: palette[i] })),
        note.color ?? 'yellow', (value) => set('color', value))),
      field('메모 내용', textArea(note.text, (value) => set('text', value), { maxlength: POSTIT_TEXT_LIMIT })),
      field('표지 (예: 2004년)', textInput(note.label, (value) => set('label', value), { maxlength: POSTIT_LABEL_LIMIT }),
        '본문 위에 작게 표시돼요. 꼭 넣지 않아도 돼요.'),
      ...Object.entries(styleLabels).map(([key, label]) => field(label,
        selectBox(options(POSTIT_STYLE_NAMES[key]), note[key], (value) => set(key, value)))),
      confirmButton({ label: '이 메모 삭제', confirmLabel: '다시 눌러 삭제', className: 'btn small ghost', onConfirm: () => {
        block.notes.splice(idx, 1); ctx.changed(); ctx.refresh();
      } }),
    ], block.notes.length === 1));
  }
  body.append(smallButton('메모 추가', () => {
    if (block.notes.length >= 12) return;
    block.notes.push({ color: 'yellow', text: '' }); ctx.changed(); ctx.refresh();
  }, { disabled: block.notes.length >= 12 }));
}

function narration(ctx, block, body) {
  // 공문서·메모장 모양일 때만 보이는 맨 위 이름 (모양을 바꾸면 바로 나타나고 사라져요)
  const docName = field('문서 맨 위 이름 (기관·파일)', textInput(block.docTitle, (value) => {
    if (value.trim()) block.docTitle = value;
    else delete block.docTitle;
    ctx.changed();
  }, { maxlength: DOC_TITLE_MAX, 'aria-label': '문서 맨 위 이름' }));
  const isDocument = () => ['notepad', 'official'].includes(block.format?.layout);
  const styles = formatEditor(ctx, block);
  docName.hidden = !isDocument();
  styles.addEventListener('click', () => { docName.hidden = !isDocument(); });
  body.append(
    docName,
    textWithInlineStyles(ctx, block, { placeholder: `지문을 쓰세요. ${PLACEHOLDER_HINT}`, 'aria-label': '지문' }),
    speakerTag(ctx, block),
    smallButton('글박스 꾸미기', () => openBoxPicker({ existing: block.box, previewText: block.text, onApply(box) {
      if (box) block.box = box;
      else delete block.box;
      ctx.changed(); ctx.refresh();
    } })),
    styles,
    screenEffectField(ctx, block),
    soundField(ctx, block, true),
  );
}

function dialogue(ctx, block, body) {
  const who = selectBox(speakerOptions(ctx.story), block.character ?? '', (v) => {
    block.character = resolveNewCharacter(ctx, v);
    ctx.changed();
    if (v === '__new' || !block.character) ctx.refresh();
    else who.classList.remove('missing');
  }, { 'aria-label': '말하는 사람', class: block.character ? '' : 'missing' });
  const kind = selectBox(DIALOGUE_KINDS.map((v) => ({ value: v, label: KIND_NAMES[v] })), block.kind ?? 'say', (v) => {
    if (v === 'say') delete block.kind;
    else block.kind = v;
    ctx.changed();
  }, { 'aria-label': '대사 종류' });
  const presentation = selectBox([{ value: 'bubble', label: '말풍선' }, { value: 'face', label: '마주 보고 말하기' }],
    block.presentation === 'face' ? 'face' : 'bubble', (v) => {
      if (v === 'face') block.presentation = v;
      else delete block.presentation;
      ctx.changed();
    }, { 'aria-label': '대사 표시 방식' });
  body.append(el('div', { class: 'inline' }, who, kind), presentation,
    textWithInlineStyles(ctx, block, { placeholder: '대사 (따옴표 없이)', 'aria-label': '대사' }), formatEditor(ctx, block));
}

/** 말하는 사람 고르기 (공통) */
function speakerSelect(ctx, value, onPick, label) {
  return selectBox(speakerOptions(ctx.story, { blank: `— ${label} —` }), value ?? '', (v) => {
    onPick(resolveNewCharacter(ctx, v));
    ctx.changed();
    if (v === '__new') ctx.refresh();
  }, { 'aria-label': label, class: value ? '' : 'missing' });
}

/** 줄 목록 (전화 대사, SNS 댓글 공통): [누가 ▾][글][↑][✕] */
function lineList(ctx, list, { label, placeholder, addLabel, newLine }) {
  const wrap = el('div', { class: 'msgs' });
  list.forEach((line, i) => {
    wrap.append(el('div', { class: `msg${line.from === 'me' ? ' mine' : ''}` },
      el('div', { class: 'msg-head' },
        speakerSelect(ctx, line.from, (v) => { line.from = v; }, label),
        iconButton('↑', '위로', () => moveItem(list, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          list.splice(i, 1);
          ctx.changed();
          ctx.refresh();
        } }),
      ),
      textArea(line.text, (v) => { line.text = v; ctx.changed(); }, { rows: 1, placeholder, 'aria-label': placeholder }),
    ));
  });
  return [wrap, smallButton(addLabel, () => {
    list.push(newLine(list[list.length - 1]));
    ctx.changed();
    ctx.refresh();
  })];
}

function sns(ctx, block, body) {
  if (!Array.isArray(block.replies)) block.replies = [];
  body.append(
    el('div', { class: 'inline' },
      speakerSelect(ctx, block.from, (v) => { block.from = v; }, '글쓴이'),
      textInput(block.name, (v) => { block.name = v || undefined; ctx.changed(); }, { placeholder: '계정 이름 (비우면 캐릭터 이름)', 'aria-label': '계정 이름' }),
    ),
    el('div', { class: 'inline' },
      textInput(block.handle, (v) => { block.handle = v || undefined; ctx.changed(); }, { placeholder: '@아이디 (선택)', 'aria-label': '아이디' }),
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '시간 (예: 오전 7:42)', 'aria-label': '시간' }),
    ),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: `게시글 내용. ${PLACEHOLDER_HINT}`, 'aria-label': '게시글 내용' }),
    el('div', { class: 'inline' },
      el('span', { class: 'cond-word', text: '♥' }),
      numberInput(block.likes ?? 0, (v) => { block.likes = Number(v) || 0; ctx.changed(); }, { min: '0', 'aria-label': '마음 수' }),
      el('span', { class: 'cond-word', text: '🔁' }),
      numberInput(block.reposts ?? 0, (v) => { block.reposts = Number(v) || 0; ctx.changed(); }, { min: '0', 'aria-label': '공유 수' }),
    ),
    el('span', { class: 'ed-label', text: '댓글' }),
    ...lineList(ctx, block.replies, { label: '댓글 쓴 사람', placeholder: '댓글', addLabel: '+ 댓글', newLine: () => ({ from: 'me', text: '' }) }),
  );
}

/** 메신저·전화: 타이핑 효과·효과음 켜기 */
function talkEffects(ctx, block, soundLabel) {
  const check = (key, label) => el('label', { class: 'check' },
    el('input', { type: 'checkbox', checked: block[key] === true, onchange: (e) => {
      if (e.target.checked) block[key] = true;
      else delete block[key];
      ctx.changed();
    } }),
    el('span', { text: label }),
  );
  return el('div', { class: 'talk-effects' },
    check('typing', '타이핑 효과 (말풍선이 톡 떠오르며 한 글자씩)'),
    check('sfx', soundLabel),
    el('p', { class: 'hint', text: '효과음을 켜면 시작 전에 소리 안내가 떠요. 독자는 읽기 설정에서 효과음을 끌 수 있어요.' }),
  );
}

function discordVoiceBlock(ctx, block, body) {
  const editor = el('div', {class:'dv-editor'});
  body.append(editor);
  mountDiscordVoiceEditor(editor, block, () => ctx.changed(), { rich:true });
}

function call(ctx, block, body) {
  if (!Array.isArray(block.lines)) block.lines = [];
  const declineBox = el('div', { class: 'decline-box' });
  const drawDecline = () => {
    declineBox.replaceChildren();
    if (!block.decline) return;
    declineBox.append(
      el('div', { class: 'inline' },
        el('span', { class: 'cond-word', text: '거절하면 →' }),
        selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), block.decline.goto ?? '', (v) => {
          block.decline.goto = resolveNewScene(ctx, v, '거절한 뒤') || undefined;
          ctx.changed();
          if (v === '__new') ctx.refresh();
        }, { 'aria-label': '거절하면 가는 곳' }),
      ),
      fold('호감도·기억 바꾸기 (거절했을 때)', effectsEditor(ctx, {
        get: () => block.decline.effects,
        set: (effects) => (effects ? (block.decline.effects = effects) : delete block.decline.effects),
      })),
    );
  };
  const canDecline = el('label', { class: 'check' },
    el('input', { type: 'checkbox', checked: Boolean(block.decline), onchange: (e) => {
      if (e.target.checked) block.decline = {};
      else delete block.decline;
      ctx.changed();
      drawDecline();
    } }),
    el('span', { text: '독자가 거절할 수도 있게 하기' }),
  );
  drawDecline();
  body.append(
    speakerSelect(ctx, block.from, (v) => { block.from = v; }, '전화 건 사람'),
    el('span', { class: 'ed-label', text: '받으면 나오는 통화 내용' }),
    ...lineList(ctx, block.lines, {
      label: '말하는 사람', placeholder: '통화 대사', addLabel: '+ 대사',
      newLine: (last) => ({ from: last?.from === 'me' ? block.from || 'me' : 'me', text: '' }),
    }),
    talkEffects(ctx, block, '효과음: 말할 때 "알랄랄라" 목소리 (인물마다 높이가 달라요)'),
    canDecline,
    declineBox,
    el('p', { class: 'hint', text: '독자가 「받기」를 눌러야 이어져요. 거절을 켜면 거절했을 때 다른 장면으로 보내거나 호감도를 바꿀 수 있어요.' }),
  );
}

function letter(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      selectBox(LETTER_STYLES.map((v) => ({ value: v, label: LETTER_NAMES[v] })), block.style ?? 'letter', (v) => { block.style = v; ctx.changed(); }, { 'aria-label': '모양' }),
      textInput(block.date, (v) => { block.date = v || undefined; ctx.changed(); }, { placeholder: '날짜 (선택)', 'aria-label': '날짜' }),
    ),
    textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '제목 / 받는 사람 (선택) 예: {이름}에게', 'aria-label': '제목' }),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: `내용. ${PLACEHOLDER_HINT}`, 'aria-label': '내용' }),
    textInput(block.sign, (v) => { block.sign = v || undefined; ctx.changed(); }, { placeholder: '서명 (선택) 예: — 하루', 'aria-label': '서명' }),
    el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: Boolean(block.folded), onchange: (e) => { if (e.target.checked) block.folded = true; else delete block.folded; ctx.changed(); } }),
      el('span', { text: '접힌 채로 보여 주기 (독자가 「펼쳐 보기」를 눌러야 보여요)' }),
    ),
  );
}

function effect(ctx, block, body) {
  const textBox = textInput(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '크게 보여 줄 한 줄 (예: 쾅!)', 'aria-label': '큰 글씨' });
  const wordy = (v) => v === 'bigtext' || v === 'sfxword';
  textBox.hidden = !wordy(block.effect);
  const hold = blackoutField(ctx, block);
  hold.hidden = block.effect !== 'blackout';
  body.append(
    selectBox(effectOptions(ctx.story.meta.genre), block.effect ?? 'shake', (v) => {
      block.effect = v;
      hold.hidden = v !== 'blackout';
      textBox.hidden = !wordy(v);
      if (v === 'sfxword') block.word ??= { solo: true };
      ctx.changed();
    }, { 'aria-label': '연출 종류' }),
    textBox, hold,
    el('p', { class: 'hint', text: '독자가 「연출 효과 끄기」를 켜면 큰 글씨만 조용히 보이고 나머지 연출은 나오지 않아요. 번쩍임·지직·두근은 지뢰 태그에 적어 두면 좋아요.' }),
  );
}

/** 연출 목록: 장르 추천 연출을 ★로 맨 앞에 */
function effectOptions(genre) {
  const picks = GENRE_INFO[genre]?.effects ?? [];
  return [
    ...picks.filter((v) => EFFECTS.includes(v)).map((v) => ({ value: v, label: `★ ${EFFECT_NAMES[v]}` })),
    ...EFFECTS.filter((v) => !picks.includes(v)).map((v) => ({ value: v, label: EFFECT_NAMES[v] })),
  ];
}

function stageBlock(ctx, block, body) {
  const spot = slider('세로 자리', STAGE_RANGES.y, block.y ?? 50, spotName, (v) => { block.y = v; ctx.changed(); });
  spot.hidden = typeof block.y !== 'number';
  const where = selectBox([{ value: '', label: '그대로 두기' }, { value: 'y', label: '직접 정하기' }, { value: 'home', label: '작품 기본 자리로' }],
    block.home ? 'home' : typeof block.y === 'number' ? 'y' : '', (v) => {
      delete block.home;
      delete block.y;
      if (v === 'home') block.home = true;
      if (v === 'y') block.y = Number(spot.querySelector('input').value);
      spot.hidden = v !== 'y';
      ctx.changed();
    }, { 'aria-label': '글상자 자리' });
  body.append(
    el('div', { class: 'ed-field' }, el('span', { class: 'ed-label', text: '배경' }),
      backdropPicker(ctx, block, { empty: '그대로 두기', extra: [{ value: { reset: true }, label: '처음 배경으로' }] })),
    backdropTune(ctx, block, () => ctx.changed()),
    field('글상자 자리', where), spot,
    el('p', { class: 'hint', text: '여기부터 바뀌고, 장면이 바뀌어도 다음에 바꿀 때까지 이어져요. 모든 배경은 「배경」 탭에서 한꺼번에 볼 수 있어요. 작품 정보에서 「한 화면」을 고른 작품에서만 보여요.' }),
  );
}

function mood(ctx, block, body) {
  body.append(
    selectBox(MOODS.map((v) => ({ value: v, label: MOOD_NAMES[v] })), block.mood ?? 'night', (v) => { block.mood = v; ctx.changed(); }, { 'aria-label': '분위기' }),
    el('p', { class: 'hint', text: '분위기: 여기부터 배경과 글자색이 바뀌고, 장면이 바뀌면 돌아와요. 「장소:」는 본문 뒤에 아주 연한 장소 그림을 깔고, 다음 장소가 나올 때까지 장면이 바뀌어도 남아요. 독자 화면에는 글이 남지 않아요.' }),
  );
}

function breakBlock(ctx, block, body) {
  const style = () => block.style ?? 'line';
  const textBox = textInput(block.text, (v) => { block.text = v || undefined; ctx.changed(); }, { 'aria-label': '나눔 글' });
  const labelBox = textInput(block.label, (v) => { block.label = v || undefined; ctx.changed(); }, { placeholder: '작은 머리글 (선택) 예: CHAPTER 2', 'aria-label': '머리글' });
  const sync = () => {
    textBox.hidden = style() === 'dots';
    textBox.placeholder = style() === 'chapter' ? '챕터 제목 예: 두 번째 여름' : style() === 'time' ? '예: 3시간 후 (비우면 「시간이 흘렀다」)' : '가운데 글 (선택)';
    labelBox.hidden = style() !== 'chapter';
  };
  sync();
  body.append(
    selectBox(BREAK_STYLES.map((v) => ({ value: v, label: BREAK_NAMES[v] })), style(), (v) => { block.style = v; sync(); ctx.changed(); }, { 'aria-label': '나눔 모양' }),
    labelBox,
    textBox,
  );
}

function notify(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      selectBox(NOTIFY_APPS.map((v) => ({ value: v, label: v === '카톡' ? '카톡 알림' : v })), NOTIFY_APPS.includes(block.app) ? block.app : '메시지', (v) => { block.app = v; ctx.changed(); }, { 'aria-label': '앱' }),
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '시간 (비우면 「지금」)', 'aria-label': '시간' }),
    ),
    selectBox(speakerOptions(ctx.story, { blank: '— 보낸 사람 (선택) —' }), block.from ?? '', (v) => {
      block.from = resolveNewCharacter(ctx, v) || undefined;
      ctx.changed();
      if (v === '__new') ctx.refresh();
    }, { 'aria-label': '보낸 사람' }),
    textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '제목 (비우면 보낸 사람 이름)', 'aria-label': '제목' }),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: `알림 내용. ${PLACEHOLDER_HINT}`, 'aria-label': '알림 내용' }),
    el('p', { class: 'hint', text: '화면 위에서 알림이 잠깐 내려오고, 글 사이에도 알림 카드가 남아요.' }),
  );
}

/** 정답 입력에서 맞혔을 때/틀렸을 때 가는 곳과 변수 */
function branchEditor(ctx, branch, title, fallback, { withText = '' } = {}) {
  return el('div', { class: 'branch-box' },
    el('span', { class: 'ed-label', text: title }),
    withText ? textInput(branch.text, (v) => { branch.text = v || undefined; ctx.changed(); }, { placeholder: withText, 'aria-label': `${title} 글` }) : null,
    el('div', { class: 'inline' },
      el('span', { class: 'cond-word', text: '→' }),
      selectBox(sceneOptions(ctx.story, fallback), branch.goto ?? '', (v) => {
        branch.goto = resolveNewScene(ctx, v, title) || undefined;
        ctx.changed();
        if (v === '__new') ctx.refresh();
      }, { 'aria-label': `${title} 가는 곳` }),
    ),
    fold('호감도·기억 바꾸기', effectsEditor(ctx, {
      get: () => branch.effects,
      set: (effects) => (effects ? (branch.effects = effects) : delete branch.effects),
    })),
  );
}

function input(ctx, block, body) {
  if (!Array.isArray(block.answers)) block.answers = [];
  if (!block.correct || typeof block.correct !== 'object') block.correct = {};
  const answers = el('div', { class: 'stack' });
  const drawAnswers = () => {
    answers.replaceChildren(...block.answers.map((a, i) => el('div', { class: 'inline' },
      textInput(a, (v) => { block.answers[i] = v; ctx.changed(); }, { placeholder: i === 0 ? '정답 예: 0412' : '다른 정답 (이렇게 써도 맞음)', 'aria-label': `정답 ${i + 1}` }),
      block.answers.length > 1 ? iconButton('✕', '정답 지우기', () => { block.answers.splice(i, 1); ctx.changed(); drawAnswers(); }) : null,
    )), smallButton('+ 다른 정답', () => { block.answers.push(''); ctx.changed(); drawAnswers(); }));
  };
  drawAnswers();
  const wrongBox = el('div');
  const drawWrong = () => wrongBox.replaceChildren(block.wrong ? branchEditor(ctx, block.wrong, '틀리면', '(이 장면에서 계속)') : el('p', { class: 'hint', text: '맞힐 때까지 다시 입력해요. 3번 틀리면 힌트가 보여요.' }));
  drawWrong();
  body.append(
    textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '질문 예: 하루의 휴대폰 비밀번호는?', 'aria-label': '질문' }),
    selectBox(INPUT_STYLES.map((v) => ({ value: v, label: v === 'keypad' ? '🔢 숫자 키패드 (휴대폰 잠금 화면처럼)' : '⌨ 글자 입력칸' })), block.style ?? 'text', (v) => { if (v === 'text') delete block.style; else block.style = v; ctx.changed(); }, { 'aria-label': '입력 모양' }),
    textInput(block.placeholder, (v) => { block.placeholder = v || undefined; ctx.changed(); }, { placeholder: '입력칸 안내 (선택) 예: 숫자 4자리', 'aria-label': '입력칸 안내' }),
    el('span', { class: 'ed-label', text: '정답 (띄어쓰기·대소문자는 무시해요)' }),
    answers,
    textInput(block.hint, (v) => { block.hint = v || undefined; ctx.changed(); }, { placeholder: '힌트 (선택) 예: 하루의 생일', 'aria-label': '힌트' }),
    branchEditor(ctx, block.correct, '맞히면', '(이 장면에서 계속)'),
    el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: Boolean(block.wrong), onchange: (e) => {
        if (e.target.checked) block.wrong = {};
        else delete block.wrong;
        ctx.changed();
        drawWrong();
      } }),
      el('span', { text: '한 번 틀리면 다른 길로 보내기' }),
    ),
    wrongBox,
  );
}

/** 이름+설명 한 쌍짜리 목록 (조사할 곳, 검색 결과, 프로필 줄) */
function pairList(ctx, list, { firstKey, secondKey, firstPh, secondPh, addLabel, area = true, extra = null, min = 1 }) {
  const box = el('div', { class: 'stack' });
  const draw = () => {
    box.replaceChildren(...list.map((item, i) => el('div', { class: 'pair' },
      el('div', { class: 'pair-head' },
        textInput(item[firstKey], (v) => { item[firstKey] = v; ctx.changed(); }, { placeholder: firstPh, 'aria-label': `${i + 1}번 ${firstPh}` }),
        list.length > min ? iconButton('✕', '지우기', () => { list.splice(i, 1); ctx.changed(); draw(); }) : null,
      ),
      (area ? textArea : textInput)(item[secondKey], (v) => { item[secondKey] = v; ctx.changed(); }, { placeholder: secondPh, 'aria-label': `${i + 1}번 ${secondPh}` }),
      extra ? extra(item) : null,
    )), smallButton(addLabel, () => { list.push({ [firstKey]: '', [secondKey]: '' }); ctx.changed(); draw(); }));
  };
  draw();
  return box;
}

function item(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      selectBox(ITEM_KINDS.map((v) => ({ value: v, label: ITEM_NAMES[v] })), block.kind ?? 'item', (v) => { block.kind = v; ctx.changed(); }, { 'aria-label': '종류' }),
      textInput(block.name, (v) => { block.name = v; ctx.changed(); }, { placeholder: '이름 예: 피 묻은 손수건', 'aria-label': '이름', class: block.name ? '' : 'missing' }),
    ),
    textArea(block.text, (v) => { block.text = v || undefined; ctx.changed(); }, { placeholder: '설명 (선택) — 수첩에도 함께 보여요', 'aria-label': '설명' }),
    fold('호감도·기억 바꾸기 (얻었을 때)', effectsEditor(ctx, {
      get: () => block.effects,
      set: (effects) => (effects ? (block.effects = effects) : delete block.effects),
    })),
    el('p', { class: 'hint', text: '독자 메뉴의 📒 수첩에 모여요. 「기억」 변수를 켜 두면 나중에 조건으로 쓸 수 있어요 (예: 열쇠를 얻었으면 문이 열림).' }),
  );
}

function investigate(ctx, block, body) {
  if (!Array.isArray(block.spots)) block.spots = [];
  body.append(
    textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '안내 (선택) 예: 방을 조사하자', 'aria-label': '안내' }),
    el('span', { class: 'ed-label', text: '조사할 곳 (독자가 모두 눌러 봐야 넘어가요)' }),
    pairList(ctx, block.spots, {
      firstKey: 'name', secondKey: 'text', firstPh: '조사할 곳 예: 책상', secondPh: '눌렀을 때 나오는 글', addLabel: '+ 조사할 곳',
      extra: (spot) => fold('호감도·기억 바꾸기', effectsEditor(ctx, {
        get: () => spot.effects,
        set: (effects) => (effects ? (spot.effects = effects) : delete spot.effects),
      })),
    }),
  );
}

function documentBlock(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      selectBox(DOCUMENT_STYLES.map((v) => ({ value: v, label: DOCUMENT_NAMES[v] })), block.style ?? 'news', (v) => { block.style = v; ctx.changed(); }, { 'aria-label': '문서 모양' }),
      textInput(block.label, (v) => { block.label = v || undefined; ctx.changed(); }, { placeholder: '머리말 (비우면 기본) 예: 속보', 'aria-label': '머리말' }),
    ),
    textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '제목', 'aria-label': '제목' }),
    textInput(block.byline, (v) => { block.byline = v || undefined; ctx.changed(); }, { placeholder: '작성자·날짜 (선택) 예: 한빛일보 · 11월 3일', 'aria-label': '작성자' }),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '본문. [[가릴 말]]처럼 쓰면 검은 줄로 가려져요', 'aria-label': '본문' }),
    el('p', { class: 'hint', text: '예: 범인은 [[김OO]]이다 → 범인은 ███이다. 가린 글은 독자 화면에 아예 들어가지 않아요.' }),
  );
}

function cctv(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      textInput(block.camera, (v) => { block.camera = v || undefined; ctx.changed(); }, { placeholder: '카메라 예: CAM 03 · 주차장', 'aria-label': '카메라' }),
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '녹화 시각 예: 23:41:07', 'aria-label': '녹화 시각' }),
    ),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '화면에 보이는 장면', 'aria-label': '장면' }),
  );
}

function countdown(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      textInput(block.label, (v) => { block.label = v || undefined; ctx.changed(); }, { placeholder: '이름 예: 폭발까지', 'aria-label': '이름' }),
      textInput(block.time, (v) => { block.time = v; ctx.changed(); }, { placeholder: '00:10:00 또는 D-3', 'aria-label': '남은 시간' }),
    ),
    el('label', { class: 'check' },
      el('input', { type: 'checkbox', checked: Boolean(block.ticking), onchange: (e) => { if (e.target.checked) block.ticking = true; else delete block.ticking; ctx.changed(); } }),
      el('span', { text: '실제로 1초씩 줄어들게 하기 (00:10:00 · 03:00 모양일 때)' }),
    ),
    el('p', { class: 'hint', text: '보여 주기용 시계예요. 0이 되어도 이야기는 독자가 탭해야 넘어가요. 진짜 시간 제한은 선택지의 「시간 제한」이나 연타 블록을 쓰세요.' }),
  );
}

function profile(ctx, block, body) {
  if (!Array.isArray(block.rows)) block.rows = [];
  body.append(
    el('div', { class: 'inline' },
      speakerSelect(ctx, block.character, (v) => { block.character = v || undefined; }, '누구의 프로필?'),
      textInput(block.tag, (v) => { block.tag = v || undefined; ctx.changed(); }, { placeholder: '꼬리표 예: 용의자 1', 'aria-label': '꼬리표' }),
    ),
    textInput(block.name, (v) => { block.name = v || undefined; ctx.changed(); }, { placeholder: '보여 줄 이름 (비우면 캐릭터 이름)', 'aria-label': '이름' }),
    el('span', { class: 'ed-label', text: '항목' }),
    pairList(ctx, block.rows, { firstKey: 'label', secondKey: 'value', firstPh: '항목 예: 나이', secondPh: '내용 예: 17세', addLabel: '+ 항목', area: false, min: 0 }),
    textArea(block.text, (v) => { block.text = v || undefined; ctx.changed(); }, { placeholder: '메모 (선택)', 'aria-label': '메모' }),
  );
}

function gauge(ctx, block, body) {
  const numbers = Object.entries(ctx.story.variables).filter(([, v]) => v.type === 'number');
  if (!numbers.length) {
    body.append(el('p', { class: 'hint', text: '⚠ 게이지로 보여 줄 숫자 변수가 없어요. 「캐릭터」 탭에서 호감도를 만들거나 「변수」 탭에서 숫자 변수(체력·정신력 등)를 먼저 만들어 주세요.' }));
    return;
  }
  body.append(
    el('div', { class: 'inline' },
      selectBox([{ value: '', label: '— 변수 고르기 —' }, ...numbers.map(([id, v]) => ({ value: id, label: v.label ?? id }))], block.var ?? '', (v) => { block.var = v; ctx.changed(); }, { 'aria-label': '변수', class: block.var ? '' : 'missing' }),
      selectBox(GAUGE_STYLES.map((v) => ({ value: v, label: GAUGE_NAMES[v] })), block.style ?? 'bar', (v) => { block.style = v; ctx.changed(); }, { 'aria-label': '모양' }),
    ),
    el('div', { class: 'inline' },
      textInput(block.label, (v) => { block.label = v || undefined; ctx.changed(); }, { placeholder: '이름 (비우면 변수 이름)', 'aria-label': '게이지 이름' }),
      numberInput(block.max, (v) => { if (v === '' || !(v > 0)) delete block.max; else block.max = Math.round(v); ctx.changed(); }, { placeholder: '최댓값 100', 'aria-label': '최댓값' }),
    ),
    el('p', { class: 'hint', text: '이 블록이 나온 순간의 변수 값을 보여 줘요.' }),
  );
}

function calendar(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      textInput(block.date, (v) => { block.date = v; ctx.changed(); }, { placeholder: '날짜 예: 6월 12일', 'aria-label': '날짜' }),
      selectBox(['', '월', '화', '수', '목', '금', '토', '일'].map((v) => ({ value: v, label: v ? `${v}요일` : '요일 없음' })), block.weekday ?? '', (v) => { block.weekday = v || undefined; ctx.changed(); }, { 'aria-label': '요일' }),
      selectBox(WEATHERS.map((v) => ({ value: v, label: v || '날씨 없음' })), block.weather ?? '', (v) => { block.weather = v || undefined; ctx.changed(); }, { 'aria-label': '날씨' }),
    ),
    textInput(block.text, (v) => { block.text = v || undefined; ctx.changed(); }, { placeholder: '아래 한 줄 (선택) 예: D-100, 실종 2일째', 'aria-label': '아래 한 줄' }),
  );
}

function location(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      textInput(block.place, (v) => { block.place = v; ctx.changed(); }, { placeholder: '장소 예: 폐병원 3층', 'aria-label': '장소' }),
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '시간 (선택) 예: 오후 11:42', 'aria-label': '시간' }),
    ),
    textInput(block.text, (v) => { block.text = v || undefined; ctx.changed(); }, { placeholder: '한 줄 설명 (선택)', 'aria-label': '설명' }),
  );
}

function search(ctx, block, body) {
  if (!Array.isArray(block.results)) block.results = [];
  body.append(
    textInput(block.query, (v) => { block.query = v; ctx.changed(); }, { placeholder: '검색어 예: 윤하루 전학', 'aria-label': '검색어' }),
    el('span', { class: 'ed-label', text: '검색 결과' }),
    pairList(ctx, block.results, { firstKey: 'title', secondKey: 'text', firstPh: '결과 제목', secondPh: '한두 줄 내용', addLabel: '+ 검색 결과', area: false, min: 0 }),
  );
}

function dice(ctx, block, body) {
  if (!block.success) block.success = {};
  if (!block.fail) block.fail = {};
  body.append(
    textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '무엇을 판정할까? 예: 자물쇠를 부술 수 있을까?', 'aria-label': '판정 내용' }),
    el('div', { class: 'inline' },
      el('span', { class: 'cond-word', text: '성공 확률' }),
      numberInput(block.chance ?? 50, (v) => { block.chance = v === '' ? 50 : Math.min(99, Math.max(1, Math.round(v))); ctx.changed(); }, { min: 1, max: 99, 'aria-label': '성공 확률 (%)' }),
      el('span', { class: 'cond-word', text: '% (1~99)' }),
    ),
    branchEditor(ctx, block.success, '성공하면', '(이 장면에서 계속)', { withText: '성공 글 (비우면 「성공!」)' }),
    branchEditor(ctx, block.fail, '실패하면', '(이 장면에서 계속)', { withText: '실패 글 (비우면 「실패…」)' }),
  );
}

function qte(ctx, block, body) {
  const [min, max] = block.matchClock ? MATCH_FINAL_SECONDS : QTE_LIMIT.time;
  if (!block.success) block.success = {};
  if (!block.fail) block.fail = {};
  body.append(
    textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '상황 예: 문이 닫히고 있다! 붙잡아!', 'aria-label': '상황' }),
    el('div', { class: 'inline' },
      numberInput(block.time ?? 5, (v) => { block.time = v === '' ? 5 : Math.min(max, Math.max(min, Math.round(v))); ctx.changed(); }, { 'aria-label': '시간 (초)' }),
      el('span', { class: 'cond-word', text: '초 안에' }),
      numberInput(block.taps ?? 10, (v) => { block.taps = v === '' ? 10 : Math.min(QTE_LIMIT.taps[1], Math.max(QTE_LIMIT.taps[0], Math.round(v))); ctx.changed(); }, { 'aria-label': '누를 횟수' }),
      el('span', { class: 'cond-word', text: '번 누르기' }),
    ),
    branchEditor(ctx, block.success, '성공하면', '(이 장면에서 계속)', { withText: '성공 글 (비우면 「해냈다!」)' }),
    branchEditor(ctx, block.fail, '실패하면', '(이 장면에서 계속)', { withText: '실패 글 (비우면 「늦었다…」)' }),
    matchClockToggle(ctx, block, () => { if (block.matchClock) block.time = Math.min(10, Math.max(3, block.time ?? 5)); }),
    el('p', { class: 'hint', text: `시간 ${min}~${max}초, 횟수 ${QTE_LIMIT.taps[0]}~${QTE_LIMIT.taps[1]}번. 독자가 「시간 제한 끄기」를 켜면 시간 없이 횟수만 채우면 돼요 (항상 성공).` }),
  );
}

function randomBlock(ctx, block, body) {
  if (!Array.isArray(block.options)) block.options = [];
  const list = el('div', { class: 'stack' });
  const total = () => block.options.reduce((s, o) => s + (Number(o.weight) || 1), 0);
  const draw = () => {
    list.replaceChildren(...block.options.map((option, i) => el('div', { class: 'opt' },
      el('div', { class: 'opt-head' },
        el('span', { class: 'opt-no', text: `${i + 1}` }),
        textInput(option.text, (v) => { option.text = v; ctx.changed(); }, { placeholder: '결과 예: 대길', 'aria-label': `${i + 1}번 결과` }),
        block.options.length > 1 ? iconButton('✕', '지우기', () => { block.options.splice(i, 1); ctx.changed(); draw(); }) : null,
      ),
      el('div', { class: 'inline' },
        el('span', { class: 'cond-word', text: '무게' }),
        numberInput(option.weight ?? 1, (v) => { option.weight = v === '' ? 1 : Math.min(100, Math.max(1, Math.round(v))); ctx.changed(); }, { min: 1, max: 100, 'aria-label': `${i + 1}번 무게` }),
        el('span', { class: 'cond-word', text: `≈ ${Math.round(((Number(option.weight) || 1) / total()) * 100)}%` }),
      ),
      el('div', { class: 'inline' },
        el('span', { class: 'cond-word', text: '→' }),
        selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), option.goto ?? '', (v) => {
          option.goto = resolveNewScene(ctx, v, option.text);
          ctx.changed();
          if (v === '__new') ctx.refresh();
        }, { 'aria-label': '가는 곳' }),
      ),
      fold('호감도·기억 바꾸기', effectsEditor(ctx, {
        get: () => option.effects,
        set: (effects) => (effects ? (option.effects = effects) : delete option.effects),
      })),
    )), smallButton('+ 결과 추가', () => { block.options.push({ text: '', weight: 1, goto: '' }); ctx.changed(); draw(); }));
  };
  draw();
  body.append(
    textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '안내 (선택) 예: 오늘의 운세를 뽑아 보자', 'aria-label': '안내' }),
    list,
    el('p', { class: 'hint', text: '독자가 카드를 뽑으면 무게에 비례해서 결과가 정해져요 (무게 3은 무게 1보다 3배 잘 나와요). 숫자를 바꾼 뒤 %는 다시 열면 바뀌어요.' }),
  );
}

function email(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      textInput(block.from, (v) => { block.from = v; ctx.changed(); }, { placeholder: '보낸 사람 예: 학생회', 'aria-label': '보낸 사람' }),
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '시간 (선택)', 'aria-label': '시간' }),
    ),
    textInput(block.to, (v) => { block.to = v || undefined; ctx.changed(); }, { placeholder: '받는 사람 (선택) 예: {이름}', 'aria-label': '받는 사람' }),
    textInput(block.subject, (v) => { block.subject = v; ctx.changed(); }, { placeholder: '제목', 'aria-label': '제목' }),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: `본문. ${PLACEHOLDER_HINT}`, 'aria-label': '본문' }),
    textInput(block.attach, (v) => { block.attach = v || undefined; ctx.changed(); }, { placeholder: '첨부 파일 이름 (선택) 예: 사진.jpg', 'aria-label': '첨부' }),
  );
}

function voice(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      speakerSelect(ctx, block.from, (v) => { block.from = v; }, '보낸 사람'),
      textInput(block.length, (v) => { block.length = v || undefined; ctx.changed(); }, { placeholder: '길이 예: 0:12', 'aria-label': '길이' }),
    ),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '음성 내용 (재생하면 받아쓰기로 보여요)', 'aria-label': '음성 내용' }),
    el('p', { class: 'hint', text: '실제 소리는 나지 않아요. 독자가 ▶를 누르면 파형이 움직이고 글이 나와요.' }),
  );
}

function music(ctx, block, body) {
  if (!Array.isArray(block.lines)) block.lines = [];
  const warning = el('p', { class: 'hint', role: 'status' });
  function syncClipHint() {
    const incomplete = block.youtubeUrl && !youtubeClip(block.youtubeUrl, block.startSec, block.endSec);
    warning.textContent = incomplete ? '유효한 유튜브 주소와 초를 입력해 주세요. 끝초는 시작초보다 커야 해요.'
      : '주소가 없으면 글로만 나와요. 영상에 따라 유튜브에서만 재생될 수 있어요.';
  }
  function change(field, value) {
    if (value === '') delete block[field];
    else block[field] = value;
    syncClipHint();
    ctx.changed();
  }
  syncClipHint();
  body.append(
    el('div', { class: 'inline' },
      textInput(block.title, (v) => { block.title = v; ctx.changed(); }, { placeholder: '노래 제목', 'aria-label': '노래 제목' }),
      textInput(block.artist, (v) => { block.artist = v || undefined; ctx.changed(); }, { placeholder: '부른 사람 (선택)', 'aria-label': '부른 사람' }),
    ),
    textArea(block.lines.join('\n'), (v) => { block.lines = v.split('\n'); ctx.changed(); }, { placeholder: '가사 몇 줄 (한 줄에 하나, 선택)', 'aria-label': '가사' }),
    fold('이어폰 나눠 끼기 (유튜브)', [
      field('유튜브 주소', textInput(block.youtubeUrl, (v) => change('youtubeUrl', v), { inputmode:'url', maxlength:2048 })),
      el('div', { class:'inline' },
        field('시작초', numberInput(block.startSec, (v) => change('startSec', v), { min:0, max:YOUTUBE_MAX_SECOND, step:1 })),
        field('끝초', numberInput(block.endSec, (v) => change('endSec', v), { min:1, max:YOUTUBE_MAX_SECOND, step:1 })),
      ),
      warning,
    ]),
  );
}

function photo(ctx, block, body) {
  body.append(
    selectBox(PHOTO_STYLES.map((v) => ({ value: v, label: PHOTO_NAMES[v] })), block.style ?? 'polaroid', (v) => { block.style = v; ctx.changed(); }, { 'aria-label': '사진 모양' }),
    textInput(block.scene, (v) => { block.scene = v; ctx.changed(); }, { placeholder: '사진 속 장면 (이모지) 예: 🌊🏖☀', 'aria-label': '사진 속 장면' }),
    el('div', { class: 'inline' },
      textInput(block.caption, (v) => { block.caption = v || undefined; ctx.changed(); }, { placeholder: '사진 아래 글 (선택)', 'aria-label': '사진 아래 글' }),
      textInput(block.date, (v) => { block.date = v || undefined; ctx.changed(); }, { placeholder: "날짜 (선택) '24 8 15", 'aria-label': '날짜' }),
    ),
    el('p', { class: 'hint', text: '그림 파일 대신 이모지로 장면을 만들어요. (그림 올리기는 저작권·용량 문제로 아직 없어요)' }),
  );
}

function receipt(ctx, block, body) {
  if (!Array.isArray(block.rows)) block.rows = [];
  const colors = ticketColorControls(block.ticketColors, v => { block.ticketColors = v; ctx.changed(); });
  colors.node.hidden = block.style !== 'ticket';
  body.append(
    el('div', { class: 'inline' },
      selectBox(RECEIPT_STYLES.map((v) => ({ value: v, label: RECEIPT_NAMES[v] })), block.style ?? 'receipt', (v) => { block.style = v; colors.node.hidden = v !== 'ticket'; ctx.changed(); }, { 'aria-label': '모양' }),
      textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '가게 이름 / 공연 이름', 'aria-label': '제목' }),
    ),
    colors.node,
    pairList(ctx, block.rows, { firstKey: 'label', secondKey: 'value', firstPh: '항목 예: 아메리카노', secondPh: '값 예: 4,500', addLabel: '+ 줄', area: false, min: 0 }),
    textInput(block.footer, (v) => { block.footer = v || undefined; ctx.changed(); }, { placeholder: '아래 한 줄 (선택) 예: 2024.06.12 23:41', 'aria-label': '아래 한 줄' }),
  );
}

function timeline(ctx, block, body) {
  if (!Array.isArray(block.rows)) block.rows = [];
  body.append(
    textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '제목 (선택) 예: 11월 1일 밤', 'aria-label': '제목' }),
    pairList(ctx, block.rows, { firstKey: 'label', secondKey: 'value', firstPh: '시간 예: 22:47', secondPh: '일어난 일', addLabel: '+ 사건', area: false }),
  );
}

function poll(ctx, block, body) {
  if (!Array.isArray(block.options)) block.options = [];
  const list = el('div', { class: 'stack' });
  const draw = () => list.replaceChildren(...block.options.map((o, i) => el('div', { class: 'inline' },
    textInput(o.text, (v) => { o.text = v; ctx.changed(); }, { placeholder: `${i + 1}번 항목`, 'aria-label': `${i + 1}번 항목` }),
    numberInput(o.percent ?? 0, (v) => { o.percent = v === '' ? 0 : Math.min(100, Math.max(0, Math.round(v))); ctx.changed(); }, { min: 0, max: 100, 'aria-label': `${i + 1}번 퍼센트` }),
    el('span', { class: 'cond-word', text: '%' }),
    block.options.length > 2 ? iconButton('✕', '지우기', () => { block.options.splice(i, 1); ctx.changed(); draw(); }) : null,
  )), smallButton('+ 항목', () => { block.options.push({ text: '', percent: 0 }); ctx.changed(); draw(); }));
  draw();
  body.append(
    textInput(block.question, (v) => { block.question = v; ctx.changed(); }, { placeholder: '질문 예: 둘 중 누가 범인일까?', 'aria-label': '질문' }),
    list,
    textInput(block.votes, (v) => { block.votes = v || undefined; ctx.changed(); }, { placeholder: '투표 수 (선택) 예: 1,204표 · 최종 결과', 'aria-label': '투표 수' }),
    el('p', { class: 'hint', text: '보여 주기용 결과예요. 독자가 투표하지는 않아요.' }),
  );
}

function quote(ctx, block, body) {
  body.append(
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '글귀 예: 진실은 언제나 가장 가까운 곳에 숨어 있다.', 'aria-label': '글귀' }),
    textInput(block.source, (v) => { block.source = v || undefined; ctx.changed(); }, { placeholder: '출처 (선택) 예: 낡은 일기장', 'aria-label': '출처' }),
  );
}

function pause(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      numberInput(block.ms / 1000, (v) => { block.ms = Math.min(3000, Math.max(100, Math.round((Number(v) || 0.8) * 1000))); ctx.changed(); },
        { step: '0.1', min: '0.1', max: '3', 'aria-label': '쉬는 시간(초)' }),
      el('span', { class: 'cond-word', text: '초 쉬고 다음 글' }),
    ),
    el('p', { class: 'hint', text: '화면에는 아무것도 안 보이고, 잠깐 숨을 고른 뒤 다음 문단이 나와요. 텍스트 에디터의 [멈춤]과 같아요.' }),
  );
}

// ── 종이 기믹 (텍스트 에디터의 [접힌쪽지] [구겨진종이] [비밀잉크]) ──
const DIRECTION_NAMES = { right: '오른쪽으로 펼침', left: '왼쪽으로 펼침', up: '위로 펼침', down: '아래로 펼침' };
const INK_NAMES = { uv: 'UV 라이트 (형광 보라)', reagent: '특수 시약 (붉은 잉크)' };

function note(ctx, block, body) {
  body.append(
    selectBox(NOTE_DIRECTIONS.map((d) => ({ value: d, label: DIRECTION_NAMES[d] })), block.direction ?? 'right', (v) => { block.direction = v; ctx.changed(); }, { 'aria-label': '펼치는 방향' }),
    textInput(block.title, (v) => { block.title = v; ctx.changed(); }, { placeholder: '겉면 글 예: 책상 위 쪽지', 'aria-label': '겉면 글' }),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '안쪽 내용 예: 오늘 밤 12시 옥상으로 와.', 'aria-label': '안쪽 내용' }),
    field('펼치는 방식', selectBox([{ value: 'direction', label: '정한 방향으로 끌기' }, { value: 'gentle', label: '살짝 밀거나 누르기' }], block.gesture ?? 'direction', (v) => {
      if (v === 'gentle') block.gesture = v;
      else delete block.gesture;
      ctx.changed(); ctx.refresh();
    })),
    block.gesture === 'gentle' ? field('펼친 뒤 버튼 (선택)', textInput(block.nextText, (v) => {
      block.nextText = v || undefined; ctx.changed();
    }, { maxlength: 40, placeholder: '계속 읽기' })) : null,
  );
}

function crumple(ctx, block, body) {
  body.append(
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '펼쳐질 편지 내용', 'aria-label': '편지 내용' }),
    el('p', { class: 'hint', text: '독자가 여러 번 탭하거나 문질러야 구겨진 종이가 펴져요.' }),
  );
}

function ink(ctx, block, body) {
  body.append(
    selectBox(INK_TOOLS.map((t) => ({ value: t, label: INK_NAMES[t] })), block.tool ?? 'uv', (v) => { block.tool = v; ctx.changed(); }, { 'aria-label': '도구' }),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '겉으로 보이는 평범한 글', 'aria-label': '겉 글' }),
    textArea(block.secret, (v) => { block.secret = v; ctx.changed(); }, { placeholder: '빛·시약을 비춰야 보이는 비밀 글', 'aria-label': '비밀 글' }),
    textInput(block.memory, (v) => { block.memory = v || undefined; ctx.changed(); }, { placeholder: '기억의 조각 이름 (선택) — 비밀 글을 충분히 본 독자의 수첩에 들어가요', 'aria-label': '기억의 조각 이름' }),
    fold('호감도·기억 바꾸기 (비밀 글을 봤을 때)', effectsEditor(ctx, {
      get: () => block.effects,
      set: (v) => { if (v?.length) block.effects = v; else delete block.effects; ctx.changed(); },
    })),
  );
}

function system(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      selectBox(SYSTEM_STYLES.map((s) => ({ value: s, label: SYSTEM_NAMES[s] })), block.style ?? 'status', (v) => { block.style = v; ctx.changed(); }, { 'aria-label': '시스템창 종류' }),
      textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '제목 (비우면 기본 제목)', 'aria-label': '제목' }),
    ),
    el('div', { class: 'inline' },
      selectBox(SYSTEM_SKINS.map((s) => ({ value: s, label: SKIN_NAMES[s] })), block.skin ?? 'glass', (v) => { if (v === 'glass') delete block.skin; else block.skin = v; ctx.changed(); }, { 'aria-label': '시스템창 모양' }),
      selectBox([{ value: '', label: '🎨 기본 색 (테마 따라감)' }, ...SYSTEM_TINTS.map((s) => ({ value: s, label: TINT_NAMES[s] }))], block.tint ?? '', (v) => { if (v) block.tint = v; else delete block.tint; ctx.changed(); }, { 'aria-label': '시스템창 색' }),
    ),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '내용. {$var1}처럼 쓰면 변수 값이 보여요', 'aria-label': '내용' }),
    selectBox(SYSTEM_DISPLAYS.map((s) => ({ value: s, label: DISPLAY_NAMES[s] })), block.display ?? 'inline', (v) => {
      if (v === 'popup') block.display = v;
      else { delete block.display; delete block.buttons; }
      ctx.changed();
      ctx.refresh();
    }, { 'aria-label': '띄우는 방식' }),
  );
  if (block.display !== 'popup') return;
  if (!Array.isArray(block.buttons)) block.buttons = [];
  body.append(el('p', { class: 'hint', text: '팝업 안쪽 아래에 버튼이 붙어요. 버튼을 안 만들면 [확인] 하나만 나와요.' }));
  block.buttons.forEach((button, i) => {
    const card = el('div', { class: 'opt' },
      el('div', { class: 'opt-head' },
        el('span', { class: 'opt-no', text: `${i + 1}` }),
        textInput(button.text, (v) => { button.text = v; ctx.changed(); }, { placeholder: i === 0 ? '예: 수락' : '예: 거절', 'aria-label': `${i + 1}번 버튼 글` }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => { block.buttons.splice(i, 1); ctx.changed(); ctx.refresh(); } }),
      ),
      el('div', { class: 'inline' },
        el('span', { class: 'cond-word', text: '→' }),
        selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), button.goto ?? '', (v) => {
          button.goto = resolveNewScene(ctx, v, button.text);
          ctx.changed();
          if (v === '__new') ctx.refresh();
        }, { 'aria-label': `${i + 1}번 버튼 누르면 가는 곳` }),
      ),
      fold(button.effects?.length ? '호감도·기억 바꾸기 (설정됨)' : '+ 누르면 기억·호감도 바꾸기', effectsEditor(ctx, {
        get: () => button.effects,
        set: (effects) => (effects ? (button.effects = effects) : delete button.effects),
      })),
    );
    body.append(card);
  });
  if (block.buttons.length < 4) {
    body.append(smallButton('+ 버튼 추가', () => { block.buttons.push({ text: '' }); ctx.changed(); ctx.refresh(); }));
  }
}

/** 가상 휴대폰: 잠금화면 → 홈 → 앱. 앱마다 '기억'을 붙이면 독자가 열었을 때 저장 */
function phone(ctx, block, body) {
  if (!Array.isArray(block.apps)) block.apps = [];
  if (!block.lock) block.lock = {};
  const codeInput = textInput(block.lock.code, (v) => { block.lock.code = v.replace(/\D/g, '').slice(0, 8); ctx.changed(); }, { placeholder: '잠금 비밀번호 (숫자, 비우면 잠금 없음)', 'aria-label': '잠금 비밀번호', inputmode: 'numeric' });
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 8); }); // 숫자만 보이게
  const stages = textArea((block.lock.hints ?? []).join('\n'), (value) => {
    const next = cleanPhoneHints(value.split('\n'));
    if (next.length) block.lock.hints = next;
    else delete block.lock.hints;
    ctx.changed();
  }, { rows: 3, maxlength: PHONE_MAX_ATTEMPTS * (PHONE_HINT_MAX + 1),
    placeholder: '첫 줄: 첫 번째 오답 힌트', 'aria-label': '오답 횟수별 힌트' });
  const attempts = numberInput(block.lock.maxTries ?? '', (value) => {
    const max = phoneAttemptLimit(value);
    if (max) block.lock.maxTries = max;
    else delete block.lock.maxTries;
    ctx.changed();
  }, { min: 1, max: PHONE_MAX_ATTEMPTS, step: 1, placeholder: '제한 없음', 'aria-label': '최대 시도 횟수' });
  const fail = selectBox(sceneOptions(ctx.story, '폰을 닫고 이어 읽기'), block.lock.failGoto ?? '', (value) => {
    if (value) block.lock.failGoto = resolveNewScene(ctx, value);
    else delete block.lock.failGoto;
    ctx.changed();
    if (value === '__new') ctx.refresh();
  }, { 'aria-label': '시도 횟수를 다 썼을 때 갈 장면' });
  const lockSetup = fold('오답 힌트·최대 시도 횟수', el('div', { class: 'stack' },
    field('오답 횟수별 힌트', stages, '한 줄에 하나씩 써 주세요. 첫 줄은 1회, 둘째 줄은 2회 오답에 보여요. 빈 줄은 앞 힌트를 유지해요.'),
    field('최대 시도 횟수', attempts, '1~10회. 비워 두면 제한 없이 다시 시도할 수 있어요.'),
    field('시도 횟수를 다 썼을 때', fail, '최대 횟수를 정했을 때만 적용돼요.'),
    block.lock.hint ? field('기존 공통 힌트', textInput(block.lock.hint, (v) => {
      if (v) block.lock.hint = v; else delete block.lock.hint;
      ctx.changed();
    }, { 'aria-label': '공통 힌트' }), '아직 횟수별 힌트가 없을 때 대신 보여요.') : null,
  ), Boolean(block.lock.hints?.length || block.lock.maxTries));
  const arrivalError=el('p',{class:'form-error',role:'status'});
  const arrivalInput=textArea(cleanPhoneArrivals(block.arrivals).map(n=>`${n.delayMs/1000}초 | ${n.from} | ${n.text}`).join('\n'),v=>{
    const lines=v.split(/\r?\n/).filter(line=>line.trim());
    const list=lines.map(phoneArrivalSetting);
    if(lines.length>10||list.some(x=>!x)){
      arrivalError.textContent='알림은 10개까지. “0.8초 | 보낸 사람 | 내용” 형식을 확인해 주세요.';
      return;
    }
    if(list.length)block.arrivals=list;else delete block.arrivals;
    arrivalError.textContent='';ctx.changed();
  },{rows:4,'aria-label':'순차 카톡 알림'});
  const arrivalsSettings = fold('잠금화면 알림 팝업', el('div', { class: 'stack' },
    field('카톡방 이름', textInput(block.chatRoom, (v) => { block.chatRoom = v.trim() || undefined; ctx.changed(); },
      { maxlength: 48, 'aria-label': '카톡방 이름' })),
    field('한 줄에 알림 하나', arrivalInput, '0.8초 | 보낸 사람 | 야 형식. 첫 메시지 앱의 내용은 이미 와 있던 대화로 보여요.'),
    arrivalError,
  ),Boolean(block.arrivals?.length));
  arrivalsSettings.hidden = block.model === 'flip';
  body.append(
    textInput(block.intro, (v) => { block.intro = v || undefined; ctx.changed(); }, { placeholder: '글 사이에 보일 문장 예: 휴대폰을 발견했다.', 'aria-label': '소개 문장' }),
    el('div', { class: 'inline' },
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '01:02', 'aria-label': '휴대폰 시각', class: 'short' }),
      textInput(block.date, (v) => { block.date = v || undefined; ctx.changed(); }, { placeholder: '날짜 예: 12월 5일 금요일', 'aria-label': '휴대폰 날짜' }),
    ),
    selectBox(PHONE_WALLPAPERS.map((w) => ({ value: w, label: WALLPAPER_NAMES[w] })), block.wallpaper ?? 'night', (v) => { block.wallpaper = v; ctx.changed(); }, { 'aria-label': '배경화면' }),
    selectBox([{ value: '', label: '📱 스마트폰' }, { value: 'flip', label: '📟 폴더폰 (닫힌 채 올라와 열고, 방향키로 다님)' }], block.model ?? '', (v) => { if (v) block.model = v; else delete block.model; arrivalsSettings.hidden = v === 'flip'; ctx.changed(); }, { 'aria-label': '휴대폰 모양' }),
    field('잠금 비밀번호', codeInput, '비워 두면 잠금 없이 열려요.'),
    lockSetup, arrivalsSettings,
    el('div', { class: 'inline' },
      textInput(block.notification?.app, (v) => { block.notification = { ...block.notification, app: v || undefined }; ctx.changed(); }, { placeholder: 'MESSAGE', 'aria-label': '잠금화면 알림 앱 이름', class: 'short' }),
      textInput(block.notification?.text, (v) => { block.notification = { ...block.notification, text: v || undefined }; ctx.changed(); }, { placeholder: '잠금화면 알림 (비우면 없음)', 'aria-label': '잠금화면 알림 내용' }),
    ),
    el('p', { class: 'ed-label', text: '📱 앱 (홈 화면에 보여요)' }),
  );
  block.apps.forEach((app, i) => {
    const card = el('div', { class: 'opt' },
      el('div', { class: 'opt-head' },
        selectBox(PHONE_APPS.map((a) => ({ value: a, label: PHONE_APP_NAMES[a] })), app.app, (v) => { app.app = v; ctx.changed(); ctx.refresh(); }, { 'aria-label': `${i + 1}번 앱 종류` }),
        numberInput(app.badge ?? 0, (v) => { const n = Math.min(99, Math.max(0, Math.round(Number(v) || 0))); if (n) app.badge = n; else delete app.badge; ctx.changed(); }, { min: 0, max: 99, 'aria-label': `${i + 1}번 앱 빨간 숫자`, class: 'num badge-num', title: '빨간 숫자 (0이면 없음)' }),
        iconButton('↑', '위로', () => moveItem(block.apps, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => { block.apps.splice(i, 1); ctx.changed(); ctx.refresh(); } }),
      ),
      textArea(app.text, (v) => { app.text = v; ctx.changed(); }, { placeholder: PHONE_APP_HINTS[app.app] ?? '', 'aria-label': `${i + 1}번 앱 내용`, rows: 4 }),
      textInput(app.memory, (v) => { app.memory = v || undefined; ctx.changed(); }, { placeholder: '✦ 기억 (열면 「기억의 조각이 저장되었습니다!」, 수첩에 들어감)', 'aria-label': `${i + 1}번 앱 기억` }),
      fold(app.effects?.length ? '열면 바뀌는 변수 (설정됨)' : '+ 열면 기억 플래그·호감도 바꾸기', effectsEditor(ctx, {
        get: () => app.effects,
        set: (effects) => (effects ? (app.effects = effects) : delete app.effects),
      })),
    );
    body.append(card);
  });
  if (block.apps.length < 8) {
    body.append(smallButton('+ 앱 추가', () => { block.apps.push({ app: PHONE_APPS.find((a) => !block.apps.some((x) => x.app === a)) ?? 'notes', text: '' }); ctx.changed(); ctx.refresh(); }));
  }
}

const DESKTOP_KIND_NAMES = { text: '📄 메모장', official: '📑 공문서', image: '🖼️ 사진', folder: '📁 폴더', audio: '🎵 녹음', mail: '✉️ 메일', chat: '💬 메신저', web: '🌐 인터넷 검색', trash: '🗑️ 휴지통' };
const DESKTOP_FILE_HINTS = {
  text: '메모장에 보일 글 그대로. [[강조]]는 형광펜',
  official: '첫 줄 = 맨 위 기관명·문서 이름, 아래 = 본문 (오른쪽 아래 직인)',
  image: '한 줄에 사진 설명 하나',
  folder: '한 줄에 하나: 파일 이름 | 누르면 보이는 내용',
  trash: '한 줄에 하나: 지운 파일 이름 | 누르면 보이는 내용',
  audio: '한 줄에 하나: 제목 | 받아 적은 내용',
  mail: '첫 줄: 보낸 사람 · 제목 / 아래 = 본문',
  chat: '한 줄에 하나: 이름: 내용 (나: 내용 = 내가 보낸 말)',
  web: '봉고레\n추천: 봉골레\n- 제목 | 출처 | 설명',
};

/** 가상 컴퓨터: 로그인 · 바탕화면 파일(이름·아이콘·내용·암호·기억) */
function depositBlock(ctx, block, body) {
  const money = (key, label) => textInput(block[key] === undefined ? '' : formatWon(block[key]), (v) => {
    const n = readWon(v);
    if (Number.isFinite(n) && n >= 0) block[key] = n;
    else if (!v.trim() && key === 'balance') delete block.balance;
    ctx.changed();
  }, { inputmode: 'numeric', placeholder: '3,000,000', 'aria-label': label });
  body.append(
    field('모양', selectBox([{ value: 'app', label: '폰 은행 앱 알림' }, { value: 'book', label: '종이 통장 정리' }], block.style ?? 'app', (v) => {
      if (block.bank === DEPOSIT_DEFAULTS[block.style]) block.bank = DEPOSIT_DEFAULTS[v];
      block.style = v; ctx.changed(); ctx.refresh();
    })),
    field(block.style === 'book' ? '은행 이름 (가상)' : '앱 이름 (가상)', textInput(block.bank, (v) => { block.bank = v; ctx.changed(); }, { maxlength: DEPOSIT_LIMITS.name })),
    field('보낸 사람', textInput(block.from, (v) => { block.from = v; ctx.changed(); }, { maxlength: DEPOSIT_LIMITS.from })),
    field('통화', selectBox([{ value: 'KRW', label: '원 (KRW)' }, { value: 'JPY', label: '엔 (JPY)' }], block.currency ?? 'KRW', (v) => {
      if (v === 'JPY') block.currency = v;
      else delete block.currency;
      ctx.changed();
    })),
    field('금액', money('amount', '금액')),
    field('입금 후 잔액 (선택)', money('balance', '잔액')),
    field(block.style === 'book' ? '거래일자' : '시간', textInput(block.when, (v) => { block.when = v; ctx.changed(); }, { maxlength: DEPOSIT_LIMITS.when, placeholder: block.style === 'book' ? '2026-12-05' : '12월 5일 오후 11:41' })),
    field('계좌 이름 (선택)', textInput(block.account, (v) => { block.account = v; ctx.changed(); }, { maxlength: DEPOSIT_LIMITS.account })),
    block.style === 'book'
      ? field('취급점 (선택)', textInput(block.branch, (v) => { block.branch = v; ctx.changed(); }, { maxlength: DEPOSIT_LIMITS.branch }))
      : null,
    field(block.style === 'book' ? '거래 메모 (선택)' : '받는 분에게 표시 (선택)', textInput(block.memo, (v) => { block.memo = v; ctx.changed(); }, { maxlength: DEPOSIT_LIMITS.memo })),
    el('p', { class: 'hint', text: '실제 은행·앱 이름과 로고는 쓰지 말고 가상의 이름을 지어 주세요. 지난 기록은 글쓰기 원고에서 "기록:" 줄로 넣어요.' }),
  );
}

function desktopBlock(ctx, block, body) {
  if (!Array.isArray(block.files)) block.files = [];
  const lockField = (owner, label) => textInput(owner.lock?.code ?? '', (v) => {
    const code = desktopCode(v);
    if (code) owner.lock = { ...owner.lock, code };
    else delete owner.lock;
    ctx.changed();
  }, { placeholder: `${label} (비우면 없음)`, 'aria-label': label });
  const hintField = (owner, label) => textInput(owner.lock?.hint ?? '', (v) => {
    if (!owner.lock) return;
    if (v) owner.lock.hint = v; else delete owner.lock.hint;
    ctx.changed();
  }, { placeholder: `${label} (틀리면 보여요)`, 'aria-label': label });
  body.append(
    textInput(block.intro, (v) => { block.intro = v || undefined; ctx.changed(); }, { placeholder: '글 사이에 보일 문장 예: 컴퓨터를 발견했다.', 'aria-label': '소개 문장' }),
    el('div', { class: 'inline' },
      textInput(block.user, (v) => { block.user = v || undefined; ctx.changed(); }, { placeholder: '사용자 이름', 'aria-label': '로그인 사용자 이름' }),
      textInput(block.time, (v) => { block.time = v || undefined; ctx.changed(); }, { placeholder: '23:41', 'aria-label': '컴퓨터 시각', class: 'short' }),
      textInput(block.date, (v) => { block.date = v || undefined; ctx.changed(); }, { placeholder: '날짜', 'aria-label': '컴퓨터 날짜' })),
    selectBox(DESKTOP_WALLPAPERS.map((w) => ({ value: w, label: WALLPAPER_NAMES[w] })), block.wallpaper ?? 'night', (v) => { block.wallpaper = v; ctx.changed(); }, { 'aria-label': '배경화면' }),
    el('div', { class: 'inline' }, lockField(block, '로그인 비밀번호'), hintField(block, '로그인 힌트')),
    el('p', { class: 'ed-label', text: '💻 바탕화면 파일 (누르면 창이 떠요)' }),
  );
  block.files.forEach((file, i) => {
    body.append(el('div', { class: 'opt' },
      el('div', { class: 'opt-head' },
        selectBox(DESKTOP_KINDS.map((k) => ({ value: k, label: DESKTOP_KIND_NAMES[k] })), file.kind, (v) => { file.kind = v; ctx.changed(); ctx.refresh(); }, { 'aria-label': `${i + 1}번 파일 종류` }),
        iconButton('↑', '위로', () => moveItem(block.files, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => { block.files.splice(i, 1); ctx.changed(); ctx.refresh(); } })),
      el('div', { class: 'inline' },
        textInput(file.name, (v) => { file.name = v; ctx.changed(); }, { placeholder: '파일 이름 예: 일기.txt', 'aria-label': `${i + 1}번 파일 이름`, maxlength: DESKTOP_LIMITS.name }),
        textInput(file.icon ?? '', (v) => { const icon = desktopIcon(v); if (icon) file.icon = icon; else delete file.icon; ctx.changed(); }, { placeholder: `아이콘 ${desktopFileIcon({ ...file, icon: undefined })}`, 'aria-label': `${i + 1}번 아이콘 (그림 이름이나 이모지)`, class: 'short', title: '폴더·문서·사진·자물쇠·열쇠·일기장·해골… 또는 이모지 하나' })),
      textArea(file.text, (v) => { file.text = v; ctx.changed(); }, { placeholder: DESKTOP_FILE_HINTS[file.kind] ?? '', 'aria-label': `${i + 1}번 파일 내용`, rows: file.kind === 'web' ? 8 : 4 }),
      file.kind === 'web' ? el('p', { class: 'hint', text: '검색어를 한 줄에 하나씩 쓰고, 결과는 그 아래에 「- 제목 | 출처 | 설명」으로 써요. 「추천: 봉골레」는 "이것을 찾으셨나요?", 결과를 비워 두면 "검색결과가 없습니다"가 보여요. 「검색창: 이름」으로 검색창 이름도 바꿀 수 있어요.' }) : null,
      el('div', { class: 'inline' }, lockField(file, `${i + 1}번 파일 암호`), hintField(file, `${i + 1}번 암호 힌트`)),
      textInput(file.memory, (v) => { file.memory = v || undefined; ctx.changed(); }, { placeholder: '✦ 기억 (열면 「기억의 조각이 저장되었습니다!」, 수첩에 들어감)', 'aria-label': `${i + 1}번 파일 기억` }),
      fold(file.effects?.length ? '열면 바뀌는 변수 (설정됨)' : '+ 열면 기억 플래그·호감도 바꾸기', effectsEditor(ctx, {
        get: () => file.effects,
        set: (effects) => (effects ? (file.effects = effects) : delete file.effects),
      }))));
  });
  if (block.files.length < DESKTOP_LIMITS.files) {
    body.append(smallButton('+ 파일 추가', () => { block.files.push({ kind: 'text', name: '새 문서.txt', text: '' }); ctx.changed(); ctx.refresh(); }));
  }
}

function gotoBlock(ctx, block, body) {
  body.append(
    conditionEditor(ctx, {
      get: () => block.if,
      set: (cond) => (cond ? (block.if = cond) : delete block.if),
      emptyText: '조건 없음: 여기 오면 항상 이동해요',
      suffix: '이면',
    }),
    el('div', { class: 'inline goto-target' },
      el('span', { class: 'cond-word', text: '→ 이동할 장면' }),
      selectBox(sceneOptions(ctx.story, '— 장면 고르기 —'), block.scene ?? '', (v) => {
        block.scene = resolveNewScene(ctx, v);
        ctx.changed();
        if (v === '__new') ctx.refresh();
      }, { 'aria-label': '이동할 장면', class: block.scene ? '' : 'missing' }),
    ),
    el('p', { class: 'hint', text: '조건이 안 맞으면 이 블록은 건너뛰고 아래로 이어져요.' }),
  );
}

function ending(ctx, block, body) {
  const options = [
    { value: '', label: '— 엔딩 고르기 —' },
    ...Object.entries(ctx.story.endings).map(([id, e]) => ({ value: id, label: e.title || id })),
    { value: '__new', label: '+ 새 엔딩 만들기' },
  ];
  body.append(
    selectBox(options, block.endingId ?? '', (v) => {
      if (v === '__new') {
        block.endingId = addEnding(ctx.story);
        toast('새 엔딩을 만들었어요. 「엔딩」 탭에서 제목을 정해 주세요.');
        ctx.changed();
        ctx.refresh();
        return;
      }
      block.endingId = v;
      ctx.changed();
    }, { 'aria-label': '엔딩', class: block.endingId ? '' : 'missing' }),
    el('p', { class: 'hint', text: '여기까지 오면 이야기가 끝나고 엔딩 카드가 나와요.' }),
  );
}

function choice(ctx, block, body) {
  if (!Array.isArray(block.options)) block.options = [];
  body.append(
    textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '질문 (선택 사항) 예: 어떻게 할까?', 'aria-label': '질문' }),
    selectBox(CHOICE_STYLES.map((v) => ({ value: v, label: CHOICE_STYLE_NAMES[v] })), block.style ?? 'list', (v) => { if (v === 'list') delete block.style; else block.style = v; ctx.changed(); }, { 'aria-label': '선택지 모양' }),
  );

  block.options.forEach((option, i) => {
    const effectsText = (option.effects ?? []).map((e) => {
      const def = ctx.story.variables[e.set ?? e.add];
      if (!def) return null;
      if (def.type === 'flag') return `${def.label}: ${e.value ? '예' : '아니오'}`;
      if ('set' in e) return `${def.label} = ${e.value}`;
      return `${def.label} ${e.value >= 0 ? '+' : '−'}${Math.abs(e.value)}`;
    }).filter(Boolean).join(', ');
    const condText = describeCondition(option.if, ctx.story);

    const card = el('div', { class: 'opt' },
      el('div', { class: 'opt-head' },
        el('span', { class: 'opt-no', text: `${i + 1}` }),
        textInput(option.icon, (v) => { option.icon = v || undefined; ctx.changed(); }, { placeholder: '🙂', 'aria-label': `${i + 1}번 아이콘 (이모지, 선택)`, class: 'icon-input', maxlength: 4 }),
        textInput(option.text, (v) => { option.text = v; ctx.changed(); }, { placeholder: '선택지 글', 'aria-label': `${i + 1}번 선택지 글` }),
        iconButton('↑', '위로', () => moveItem(block.options, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          block.options.splice(i, 1);
          ctx.changed();
          ctx.refresh();
        } }),
      ),
      el('div', { class: 'inline' },
        el('span', { class: 'cond-word', text: '→' }),
        selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), option.goto ?? '', (v) => {
          option.goto = resolveNewScene(ctx, v, option.text);
          ctx.changed();
          if (v === '__new') ctx.refresh();
        }, { 'aria-label': '가는 곳' }),
      ),
      fold(effectsText ? `호감도·기억: ${effectsText}` : '+ 호감도·기억 바꾸기', effectsEditor(ctx, {
        get: () => option.effects,
        set: (effects) => (effects ? (option.effects = effects) : delete option.effects),
      })),
      fold(condText ? `보이는 조건: ${condText}` : '+ 조건 달기', conditionEditor(ctx, {
        get: () => option.if,
        set: (cond) => (cond ? (option.if = cond) : delete option.if),
        emptyText: '조건 없음: 항상 고를 수 있어요',
      })),
    );
    body.append(card);
  });
  body.append(smallButton('+ 선택지 추가', () => {
    block.options.push({ text: '', goto: '' });
    ctx.changed();
    ctx.refresh();
  }));
  body.append(timerEditor(ctx, block),
    fold('경기시계와 함께 쓰기', el('div', { class: 'stack' },
      matchClockToggle(ctx, block, () => {
        if (!block.matchClock) return;
        block.timer ??= { ms: (block.timeLimit || 5) * 1000, start: 'auto', mode: 'real' };
        block.timer.ms = Math.min(10000, Math.max(3000, block.timer.ms));
      }),
      block.matchClock ? field('마지막 선택 제한 시간 (초)', numberInput((block.timer?.ms ?? 5000) / 1000, (v) => {
        if (v !== '') { block.timer.ms = Math.min(10000, Math.max(3000, Math.round(v * 1000))); ctx.changed(); }
      }, { min: 3, max: 10, step: 0.1, 'aria-label': '마지막 선택 제한 시간 (초)' })) : null,
      el('p', { class: 'hint', text: '앞에 경기시계 시작을 넣어 주세요. 시간은 3~10초이며, 연동만 끄면 제한 시간은 그대로 남아요.' }),
    ), block.matchClock === true));
}

/** 시간 제한: N초 안에 안 고르면 정해 둔 선택지가 저절로 골라짐 */
function timerEditor(ctx, block) {
  const pickBox = el('div', { class: 'inline' });
  const drawPick = () => {
    pickBox.replaceChildren();
    if (!block.timeLimit) return;
    const options = block.options.map((o, i) => ({ value: String(i), label: `${i + 1}번: ${o.text || '(빈 선택지)'}` }));
    pickBox.append(
      el('span', { class: 'cond-word', text: '시간이 다 되면' }),
      selectBox([{ value: '', label: '맨 아래 선택지' }, ...options], Number.isInteger(block.timeoutOption) ? String(block.timeoutOption) : '', (v) => {
        if (v === '') delete block.timeoutOption;
        else block.timeoutOption = Number(v);
        ctx.changed();
      }, { 'aria-label': '시간이 다 되면 골라질 선택지' }),
    );
  };
  drawPick();
  const seconds = numberInput(block.timeLimit, (v) => {
    if (v === '' || !(v > 0)) delete block.timeLimit;
    else block.timeLimit = Math.min(TIME_LIMIT.max, Math.max(TIME_LIMIT.min, Math.round(v)));
    ctx.changed();
    drawPick();
  }, { min: TIME_LIMIT.min, max: TIME_LIMIT.max, placeholder: '없음', 'aria-label': '시간 제한 (초)' });
  const summary = block.timeLimit ? `⏱ 시간 제한: ${block.timeLimit}초` : '+ 시간 제한 걸기';
  return fold(summary, el('div', { class: 'stack' },
    el('div', { class: 'inline' }, seconds, el('span', { class: 'cond-word', text: `초 안에 고르기 (${TIME_LIMIT.min}~${TIME_LIMIT.max}초, 비우면 제한 없음)` })),
    pickBox,
    el('p', { class: 'hint', text: '독자가 「시간 제한 끄기」나 「연출 효과 끄기」를 켜면 제한 없이 기다려 줘요.' }),
  ));
}

function messenger(ctx, block, body) {
  if (!Array.isArray(block.messages)) block.messages = [];
  body.append(textInput(block.room, (v) => { block.room = v; ctx.changed(); }, { placeholder: '대화방 이름 (예: 윤하루)', 'aria-label': '대화방 이름' }));
  const profile = el('input', { type: 'checkbox' });
  profile.checked = block.look?.avatar !== false;
  profile.addEventListener('change', () => {
    if (!profile.checked) (block.look ??= {}).avatar = false;
    else if (block.look) {
      delete block.look.avatar;
      if (!Object.keys(block.look).length) delete block.look;
    }
    ctx.changed();
  });
  body.append(el('label', { class: 'toggle' }, el('span', { text: '이 방에서 프로필 사진 보이기' }), profile));
  const list = el('div', { class: 'msgs' });
  block.messages.forEach((msg, i) => {
    const remove = () => {
      block.messages.splice(i, 1);
      ctx.changed();
      ctx.refresh();
    };
    if (msg.readAll === true || msg.divider !== undefined) {
      list.append(el('div', { class: 'msg' }, el('div', { class: 'msg-head' },
        el('span', { class: 'grow', text: msg.readAll === true ? '마지막 읽음 · 여기서 1 없애기' : msg.divider }),
        iconButton('↑', '위로', () => moveItem(block.messages, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: remove }),
      )));
      return;
    }
    const canGroup = typeof block.messages[i - 1]?.text === 'string';
    const together = el('input', { type: 'checkbox', disabled: !canGroup && msg.withPrevious !== true });
    together.checked = msg.withPrevious === true;
    together.addEventListener('change', () => {
      if (together.checked) msg.withPrevious = true;
      else delete msg.withPrevious;
      ctx.changed();
    });
    const held = el('input', { type: 'checkbox' });
    held.checked = msg.keepUnread === true;
    held.addEventListener('change', () => {
      if (held.checked) msg.keepUnread = true;
      else delete msg.keepUnread;
      ctx.changed();
    });
    list.append(el('div', { class: `msg${msg.from === 'me' ? ' mine' : ''}` },
      el('div', { class: 'msg-head' },
        selectBox(speakerOptions(ctx.story, { blank: '— 보낸 사람 —' }), msg.from ?? '', (v) => {
          msg.from = resolveNewCharacter(ctx, v);
          ctx.changed();
          ctx.refresh();
        }, { 'aria-label': '보낸 사람', class: msg.from ? '' : 'missing' }),
        iconButton('↑', '위로', () => moveItem(block.messages, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: remove }),
      ),
      textArea(msg.text, (v) => { msg.text = v; ctx.changed(); }, { rows: 1, placeholder: '메시지', 'aria-label': '메시지' }),
      el('label', { class: 'w-copy-check' }, together, el('span', { text: '바로 위 메시지와 동시 발송' })),
      el('label', { class: 'w-copy-check' }, held, el('span', { text: '안 읽음 1 남기기' })),
      fold('고급: 시간', el('div', { class: 'inline' },
        textInput(msg.time, (v) => { msg.time = v || undefined; ctx.changed(); }, { placeholder: '표시 시각 (예: 오후 3:41)', 'aria-label': '표시 시각' }),
        numberInput(typeof msg.delay === 'number' ? msg.delay / 1000 : '', (v) => {
          if (v === '' || Number.isNaN(v)) delete msg.delay;
          else msg.delay = Math.max(0, Math.round(v * 1000));
          ctx.changed();
        }, { step: '0.5', min: '0', placeholder: '기다림(초)', 'aria-label': '도착까지 기다리는 시간(초)' }),
      )),
    ));
  });
  const latestRead = block.messages.findLastIndex((msg) => msg.readAll === true);
  const canRead = block.look?.read !== false && block.messages.slice(latestRead + 1).some((msg) => msg.from === 'me' || msg.keepUnread === true);
  body.append(list, smallButton('+ 메시지', () => {
    const last = block.messages.findLast((msg) => typeof msg.text === 'string');
    // 보통 대화는 번갈아 하니까, 마지막 사람과 반대쪽으로
    const other = Object.keys(ctx.story.characters)[0] ?? 'me';
    block.messages.push({ from: last ? (last.from === 'me' ? other : 'me') : other, text: '' });
    ctx.changed();
    ctx.refresh({ focus: `[data-block] .msgs .msg:last-child textarea` });
  }), smallButton('+ 마지막 읽음', () => {
    block.messages.push({ readAll: true });
    ctx.changed();
    ctx.refresh();
  }, { disabled: !canRead }), talkEffects(ctx, block, '효과음: 글자가 써질 때 "토도독"'));
  if (latestRead >= 0) body.append(el('p', { class: 'hint', text: '이 방에선 답장이 와도 1이 남고, 마지막 읽음에 도달할 때만 사라져요.' }));
}
