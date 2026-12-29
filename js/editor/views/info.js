// 작품 정보: 제목, 소개, 분류, 지뢰 태그, 테마, 드림주 이름 칸
import { FANDOM_CATEGORIES, FANDOM_MAX } from '../../platform/validate.js';
import { el, confirmButton } from '../../reader/dom.js';
import { textInput, textArea, selectBox, checkbox, field, smallButton } from '../ui.js';
import { THEMES } from '../../engine/story.js?v=stg7';
import { GENRE_INFO } from '../model.js?v=stg7';
import { fillText, resolveNames } from '../../engine/names.js';
import { AMBIENT_KINDS, AMBIENT_SIZES, AMBIENT_AMOUNTS } from '../../engine/ambient.js?v=fxs2';
import { STAGE_ALIGNS, STAGE_INKS, STAGE_RANGES, STAGE_STACKS, cleanStage } from '../../engine/stage.js?v=5';
import { SPEECH_STYLES } from '../../engine/speech.js?v=2';
import { speakerList, thoughtList } from './speaker-tags.js?v=2';
import { backdropList, backdropPicker, slider, spotName, stageSample } from './stage-image.js?v=5';

const CATEGORIES = [
  { value: 'original', label: '1차 창작' },
  { value: 'fanfic', label: '2차 창작' },
  { value: 'dream', label: '드림' },
];
const THEME_NAMES = {
  default: '기본 (밝음)',
  midnight: '한밤 (어두움)',
  paper: '종이 (따뜻한 미색)',
  spring: '봄 (연분홍)',
  ocean: '바다 (하늘색)',
  antique: '고서 (어두운 양피지·금빛)',
  neon: '네온 (검정·형광)',
  mono: '흑백 (원고지)',
  forest: '숲 (초록·이끼)',
  sunset: '노을 (주황·자주)',
  horror: '공포 (검붉은 어둠)',
  dreamy: '몽환 (라벤더·하늘)',
  cherry: '벚꽃 (연분홍·흰)',
  cyber: '사이버 (남보라·네온)',
  library: '도서관 (짙은 녹색·가죽)',
  candy: '캔디 (파스텔 민트)',
};

export function infoView(ctx) {
  const story = ctx.story;
  const meta = story.meta;
  const fields = story.reader.fields;

  const preview = el('p', { class: 'name-preview' });
  const updatePreview = () => {
    preview.textContent = fillText(story.reader.preview || '"{이름:아}, 같이 가자." {이름:은} 고개를 끄덕였다.', { names: resolveNames(story, {}) });
  };

  const fieldRows = el('div', { class: 'cards' });
  for (const [key, def] of Object.entries(fields)) {
    fieldRows.append(el('div', { class: 'card field-card' },
      el('div', { class: 'card-row' },
        el('code', { class: 'grow', text: `{${key}}` }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          delete fields[key];
          ctx.changed();
          ctx.refresh();
        } }),
      ),
      el('div', { class: 'inline' },
        textInput(def.label, (v) => { def.label = v || undefined; ctx.changed(); }, { placeholder: `입력칸 이름 (${key})`, 'aria-label': `${key} 입력칸 이름` }),
        textInput(def.default, (v) => { def.default = v; updatePreview(); ctx.changed(); }, { placeholder: '기본값', 'aria-label': `${key} 기본값` }),
      ),
    ));
  }

  const newKey = textInput('', () => {}, { placeholder: '새 이름표 (예: 애칭)', maxlength: 10, 'aria-label': '새 이름표' });
  const addField = () => {
    const key = newKey.value.trim().replace(/[{}:\s$]/g, '');
    if (!key || fields[key]) return;
    fields[key] = { label: key, default: '' };
    ctx.changed();
    ctx.refresh();
  };

  // 원작: 2차 창작·드림일 때만 보임
  const fandomField = field('원작', textInput(meta.fandom, (v) => { meta.fandom = v; ctx.changed(); }, { maxlength: FANDOM_MAX, placeholder: '예: 원작 작품 이름' }),
    '같은 원작 작품끼리 모아 볼 수 있어요. 독자가 찾기 쉽게 정식 이름으로 써 주세요.');
  fandomField.hidden = !FANDOM_CATEGORIES.includes(meta.category);

  // 작품 전체 흩날림: 켜면 작품 처음부터 끝까지 입자가 계속 날려요
  const ambient = { kind: 'petals', size: 1, amount: 1, ...(meta.ambient ?? {}) };
  const saveAmbient = () => { if (meta.ambient) meta.ambient = { ...ambient }; ctx.changed(); };
  const pickList = (table) => Object.entries(table).map(([label, value]) => ({ value: String(value), label }));
  const ambientOptions = el('div', { class: 'ambient-options' },
    field('날릴 것', selectBox(AMBIENT_KINDS.map(({ id, label }) => ({ value: id, label })), ambient.kind, (v) => { ambient.kind = v; saveAmbient(); },
      { 'aria-label': '작품 전체에 날릴 것' })),
    field('입자 크기', selectBox(pickList(AMBIENT_SIZES), String(ambient.size), (v) => { ambient.size = Number(v); saveAmbient(); },
      { 'aria-label': '흩날리는 입자 크기' })),
    field('밀도', selectBox(pickList(AMBIENT_AMOUNTS), String(ambient.amount), (v) => { ambient.amount = Number(v); saveAmbient(); },
      { 'aria-label': '흩날리는 입자 밀도' }), '독자가 \'연출 효과 끄기\'를 켜면 나오지 않아요. 미리보기 칸 말고 읽기 화면에서 보여요.'));
  ambientOptions.hidden = !meta.ambient;

  // 한 화면 모드: 스크롤 없이 배경 위에서 눌러 넘기기. 껐다 켜도 고른 값이 남아요
  const stage = cleanStage(meta.stage ?? {});
  const stageCtx = Object.create(ctx, { changed: { value: () => { if (meta.stage) meta.stage = { ...stage }; sample?.paint(); ctx.changed(); } } });
  const sample = stageSample(ctx, stage);
  const set = (key) => (v) => { stage[key] = v; stageCtx.changed(); };
  const names = (table) => Object.entries(table).map(([value, label]) => ({ value, label: label.label ?? label }));
  const color = stage.color ?? { h: 230, s: 25, l: 12 };
  const tint = (key) => (v) => { color[key] = v; stage.color = { ...color }; stageCtx.changed(); };
  const percent = (v) => `${v}%`;
  const colorSliders = el('div', { hidden: !stage.color },
    slider('색조', [0, 360], color.h, (v) => `${v}°`, tint('h'), { class: 'stage-hue' }),
    slider('색 진하기', [0, 100], color.s, percent, tint('s')),
    slider('밝기', [0, 100], color.l, percent, tint('l')));
  const stageOptions = el('div', { class: 'ambient-options' },
    field('처음 배경', backdropPicker(stageCtx, stage, { empty: [{ value: '', label: '배경 없음 (테마 색)' }] }),
      '세로로 긴 사진이 잘 맞아요. 중간에 바꾸려면 본문에 [배경: 사진] 숲길 처럼 기본 사진 이름이나 넣은 사진 ID를 써요.'),
    ctx.structured === false ? null : backdropList(ctx),
    el('div', { class: 'stage-tune' }, sample.node, el('div', {},
    slider('배경 어둡게', STAGE_RANGES.dim, stage.dim, (v) => (v ? percent(v) : '그대로'), set('dim')),
    slider('배경 흐리게', STAGE_RANGES.blur, stage.blur, (v) => (v ? String(v) : '또렷하게'), set('blur')),
    slider('글상자 자리', STAGE_RANGES.y, stage.y, spotName, set('y')),
    slider('글상자 높이', STAGE_RANGES.lines, stage.lines, (v) => (v ? `${v}줄로 고정` : '글 길이에 맞춰 변함'), set('lines')),
    slider('불투명도', STAGE_RANGES.opacity, stage.opacity, (v) => (v ? percent(v) : '상자 없이 글씨만'), set('opacity')),
    slider('모서리 둥글기', STAGE_RANGES.radius, stage.radius, (v) => String(v), set('radius')),
    checkbox(Boolean(stage.color), (on) => {
      if (on) stage.color = { ...color };
      else delete stage.color;
      colorSliders.hidden = !on;
      stageCtx.changed();
    }, '글상자 색 직접 고르기 (끄면 테마 색)'),
    colorSliders)),
    field('글씨', selectBox(names(STAGE_INKS), stage.ink, set('ink'), { 'aria-label': '글씨 밝기' })),
    slider('글 나오는 빠르기', STAGE_RANGES.pace, stage.pace, (v) => (v ? `${v}` : '한 번에'), set('pace')),
    el('p', { class: 'hint', text: '1은 느리게, 10은 빠르게 한 글자씩 나와요. 문장 끝과 말줄임(.. …)에서는 저절로 뜸을 들이고, 누르면 바로 다 보여요.' }),
    field('글 정렬', selectBox(names(STAGE_ALIGNS), stage.align, set('align'), { 'aria-label': '글 정렬' })),
    field('지문 쌓기', selectBox(names(STAGE_STACKS), stage.stack, set('stack'), { 'aria-label': '지문 쌓기' }),
      '이어지는 독백을 한 상자에 모아 보여 줘요. 대사는 늘 따로 나와요. 고정한 높이를 넘는 글은 문장 끝에서 잘라 다음 장으로 넘겨요.'),
    el('p', { class: 'hint', text: '중간에 자리를 옮기려면 본문에 [글상자: 위], [글상자: 가운데], [글상자: 30%]처럼 써요.' }));
  stageOptions.hidden = !meta.stage;

  updatePreview();
  return el('div', { class: 'view' },
    el('section', { class: 'card' },
      field('제목', textInput(meta.title, (v) => { meta.title = v; ctx.changed(); })),
      field('작가 이름', textInput(meta.author, (v) => { meta.author = v; ctx.changed(); })),
      field('소개', textArea(meta.summary, (v) => { meta.summary = v; ctx.changed(); }, { placeholder: '한두 줄로 작품 소개' })),
      field('분류', selectBox(CATEGORIES, meta.category ?? 'original', (v) => { meta.category = v; fandomField.hidden = !FANDOM_CATEGORIES.includes(v); ctx.changed(); })),
      fandomField,
      field('지뢰 태그', textInput((meta.warnings ?? []).join(', '), (v) => {
        meta.warnings = v.split(',').map((s) => s.trim()).filter(Boolean);
        ctx.changed();
      }, { placeholder: '쉼표로 구분 (예: 사망, 가벼운 공포)' }), '독자가 시작 전에 볼 수 있게 표시돼요.'),
      field('장르', selectBox(Object.entries(GENRE_INFO).map(([id, g]) => ({ value: id, label: `${g.icon} ${g.label}` })), meta.genre ?? 'free', (v) => { meta.genre = v; ctx.changed(); }),
        '「블록 추가」 메뉴에 이 장르에 어울리는 블록이 먼저 떠요. 다른 블록도 「블록 모두 보기」에서 쓸 수 있어요.'),
      field('테마', selectBox(THEMES.map((t) => ({ value: t, label: THEME_NAMES[t] ?? t })), meta.theme ?? 'default', (v) => { meta.theme = v; ctx.changed(); })),
      field('작품 전체 배경음', selectBox([{ value: '', label: '없음' }, { value: 'rain', label: '빗소리' }],
        meta.backgroundSound ?? '', (v) => {
          if (v === 'rain') meta.backgroundSound = 'rain';
          else delete meta.backgroundSound;
          ctx.changed();
        }, { 'aria-label': '작품 전체 배경음' }), '빗소리가 장면 사이에도 이어져요. 독자는 소리를 끌 수 있어요.'),
      checkbox(meta.hasSound, (v) => { meta.hasSound = v; ctx.changed(); }, '소리가 나오는 작품이에요 (시작 전에 안내창이 떠요)'),
    ),
    el('h2', { class: 'section-title', text: '작품 전체 흩날림' }),
    el('section', { class: 'card' },
      checkbox(Boolean(meta.ambient), (on) => {
        if (on) meta.ambient = { ...ambient };
        else delete meta.ambient;
        ambientOptions.hidden = !on;
        ctx.changed();
      }, '작품 처음부터 끝까지 계속 흩날리게'),
      ambientOptions,
    ),
    meta.plainProse ? null : el('h2', { class: 'section-title', text: '읽는 화면' }),
    meta.plainProse ? null : el('section', { class: 'card' },
      field('넘기는 방식', selectBox([{ value: 'scroll', label: '스크롤 (지금까지처럼)' }, { value: 'stage', label: '한 화면 (눌러서 넘기기)' }], meta.stage ? 'stage' : 'scroll', (v) => {
        if (v === 'stage') meta.stage = { ...stage };
        else delete meta.stage;
        stageOptions.hidden = v !== 'stage';
        ctx.changed();
      }, { 'aria-label': '넘기는 방식' }), '「한 화면」은 미연시처럼 배경 위에서 눌러 넘겨요. 독자가 「한 번에 다 보기」를 고르면 스크롤로 읽을 수 있어요.'),
      stageOptions,
      field('대사 꾸미기', selectBox([{ value: '', label: '본문과 똑같이' }, ...Object.entries(SPEECH_STYLES).map(([value, { label }]) => ({ value, label }))], meta.speech ?? '', (v) => {
        if (v) meta.speech = v;
        else delete meta.speech;
        ctx.changed();
      }, { 'aria-label': '대사 꾸미기' }), '따옴표로만 된 문단을 한꺼번에 꾸며요. 원고는 그대로고, 직접 꾸민 문장은 그 꾸미기가 먼저예요.'),
      ctx.structured === false ? el('p', { class: 'hint', text: '누가 말하는지 이름을 띄우려면 본문에 [이름표: 고쿠데라] "대사", [이름표: 나] "대사"처럼 써요. (한 화면에서 보여요)' }) : speakerList(ctx),
      ctx.structured === false ? null : thoughtList(ctx),
    ),
    el('h2', { class: 'section-title', text: '드림주 이름 칸' }),
    el('p', { class: 'view-intro', text: '독자가 시작할 때 입력하는 칸이에요. 본문에 {이름}, {이름:은}처럼 쓰면 바뀌어요. 칸을 모두 지우면 이름 입력 없이 바로 시작해요(일반 글).' }),
    fieldRows,
    el('div', { class: 'inline' }, newKey, smallButton('+ 이름표 추가', addField)),
    field('미리보기 문장', textInput(story.reader.preview, (v) => { story.reader.preview = v || undefined; updatePreview(); ctx.changed(); }, { placeholder: '"{이름:아}, 같이 가자." {이름:은} 고개를 끄덕였다.' }), '이름 입력 화면에서 조사가 어떻게 바뀌는지 보여 주는 문장이에요.'),
    el('div', { class: 'preview-box' }, el('span', { class: 'preview-label', text: '기본 이름일 때' }), preview),
  );
}
