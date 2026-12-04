/**
 * 작품 불러오기 + 검사
 *
 * 1) schemaVersion을 확인하고, 예전 버전이면 지금 버전 모양으로 바꿉니다(마이그레이션).
 * 2) 빠진 칸은 기본값으로 채웁니다. (작가가 일부를 안 써도 안 깨지게)
 * 3) 없는 장면으로 가는 선택지 같은 실수를 찾아 경고합니다.
 *
 * errors   : 이게 있으면 작품을 열 수 없음
 * warnings : 열 수는 있지만 작가가 고치면 좋은 것
 */
import { variablesInCondition } from './conditions.js';

export const CURRENT_SCHEMA_VERSION = 2;

/** 지금 버전의 렌더러가 그릴 수 있는 블록 종류 */
export const BLOCK_TYPES = ['narration', 'dialogue', 'choice', 'messenger', 'system', 'ending', 'goto'];
export const SYSTEM_STYLES = ['status', 'alert', 'quest', 'warning'];
/** 작가가 고를 수 있는 테마 (임의 CSS는 받지 않음) */
export const THEMES = ['default', 'midnight'];

/**
 * 버전 올리기 함수 모음. 예: 2버전이 생기면
 *   1: (story) => { ...바꾸기...; return story; }
 * 처럼 "1버전 → 2버전" 변환을 여기에 추가합니다.
 */
const MIGRATIONS = {
  // 1 → 2: '장면 이동(goto)' 블록이 새로 생김. 예전 작품은 고칠 것이 없어서 그대로 둠.
  1: (story) => story,
};

const COLOR = /^#[0-9a-fA-F]{3,8}$/;
const DEFAULT_COLOR = '#8a8a9a';

export function prepareStory(raw) {
  const errors = [];
  const warnings = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { story: null, errors: ['작품 파일이 비어 있거나 올바른 JSON이 아니에요.'], warnings };
  }
  let story = JSON.parse(JSON.stringify(raw));

  // ── 1. 버전 확인 ──
  let version = story.schemaVersion;
  if (version === undefined) {
    warnings.push('schemaVersion이 없어서 1로 간주했어요.');
    version = 1;
  }
  if (!Number.isInteger(version) || version < 1) {
    return { story: null, errors: ['schemaVersion은 1 이상의 정수여야 해요.'], warnings };
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    warnings.push(`이 작품은 더 새로운 버전(${version})용이에요. 일부 연출이 보이지 않을 수 있어요.`);
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) {
      return { story: null, errors: [`${version}버전 작품을 변환하는 방법이 없어요.`], warnings };
    }
    story = migrate(story);
    version += 1;
  }
  story.schemaVersion = version;

  // ── 2. 기본값 채우기 ──
  const meta = isObject(story.meta) ? story.meta : {};
  story.meta = {
    ...meta,
    id: String(meta.id ?? 'story').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'story',
    title: String(meta.title ?? '제목 없음'),
    author: String(meta.author ?? ''),
    summary: String(meta.summary ?? ''),
    warnings: Array.isArray(meta.warnings) ? meta.warnings.map(String) : [],
    hasSound: Boolean(meta.hasSound),
    theme: THEMES.includes(meta.theme) ? meta.theme : 'default',
  };
  if (meta.theme && !THEMES.includes(meta.theme)) warnings.push(`테마 "${meta.theme}"는 없어서 기본 테마를 썼어요.`);

  story.characters = isObject(story.characters) ? story.characters : {};
  for (const [id, ch] of Object.entries(story.characters)) {
    const c = isObject(ch) ? ch : {};
    if (c.color && !COLOR.test(c.color)) warnings.push(`캐릭터 "${id}"의 색 "${c.color}"는 #RRGGBB 형식이 아니에요.`);
    story.characters[id] = {
      ...c,
      name: String(c.name ?? id),
      messengerName: String(c.messengerName ?? c.name ?? id),
      color: COLOR.test(c.color ?? '') ? c.color : DEFAULT_COLOR,
    };
  }

  story.variables = isObject(story.variables) ? story.variables : {};
  for (const [name, v] of Object.entries(story.variables)) {
    if (!isObject(v) || (v.type !== 'number' && v.type !== 'flag')) {
      warnings.push(`변수 "${name}"의 type은 "number" 또는 "flag"여야 해요.`);
      story.variables[name] = { type: 'number', initial: 0 };
    }
  }

  story.reader = isObject(story.reader) ? story.reader : {};
  story.reader.fields = isObject(story.reader.fields) ? story.reader.fields : {};
  story.endings = isObject(story.endings) ? story.endings : {};
  story.scenes = isObject(story.scenes) ? story.scenes : {};
  for (const [id, scene] of Object.entries(story.scenes)) {
    const s = isObject(scene) ? scene : {};
    story.scenes[id] = { ...s, blocks: Array.isArray(s.blocks) ? s.blocks.filter(isObject) : [] };
  }

  // ── 3. 검사 ──
  if (Object.keys(story.scenes).length === 0) errors.push('장면(scenes)이 하나도 없어요.');
  if (!story.scenes[story.start]) errors.push(`시작 장면 "${story.start}"을(를) 찾을 수 없어요.`);

  const checkVars = (cond, where) => {
    for (const name of variablesInCondition(cond)) {
      if (!story.variables[name]) warnings.push(`${where}: 조건에 쓴 변수 "${name}"이(가) variables에 없어요.`);
    }
  };

  for (const [id, scene] of Object.entries(story.scenes)) {
    if (scene.next && !story.scenes[scene.next]) warnings.push(`장면 "${id}"의 next "${scene.next}"이(가) 없는 장면이에요.`);
    scene.blocks.forEach((block, i) => {
      const where = `장면 "${id}" ${i + 1}번째 블록`;
      if (!BLOCK_TYPES.includes(block.type)) {
        warnings.push(`${where}: "${block.type}" 블록은 이 버전에서 지원하지 않아 건너뛰어요.`);
      }
      checkVars(block.if, where);
      if (block.type === 'dialogue' && block.character !== 'me' && !story.characters[block.character]) {
        warnings.push(`${where}: 캐릭터 "${block.character}"이(가) characters에 없어요.`);
      }
      if (block.type === 'goto') {
        if (!block.scene) warnings.push(`${where}: 장면 이동 블록에 가는 곳이 비어 있어요.`);
        else if (!story.scenes[block.scene]) warnings.push(`${where}: 가는 곳 "${block.scene}"이(가) 없는 장면이에요.`);
      }
      if (block.type === 'ending' && !story.endings[block.endingId]) {
        warnings.push(`${where}: 엔딩 "${block.endingId}"이(가) endings에 없어요.`);
      }
      if (block.type === 'choice') {
        (Array.isArray(block.options) ? block.options : []).forEach((opt, j) => {
          const w = `${where} ${j + 1}번 선택지`;
          if (opt.goto && !story.scenes[opt.goto]) warnings.push(`${w}: 가는 곳 "${opt.goto}"이(가) 없는 장면이에요.`);
          checkVars(opt.if, w);
          for (const eff of Array.isArray(opt.effects) ? opt.effects : []) {
            const name = eff?.set ?? eff?.add;
            if (!story.variables[name]) warnings.push(`${w}: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
          }
        });
      }
      if (block.type === 'messenger') {
        for (const m of Array.isArray(block.messages) ? block.messages : []) {
          if (m.from !== 'me' && !story.characters[m.from]) warnings.push(`${where}: 메신저 보낸 사람 "${m.from}"이(가) characters에 없어요.`);
        }
      }
    });
  }

  return { story: errors.length ? null : story, errors, warnings };
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
