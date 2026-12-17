import { IMAGE_ID } from './image-assets.js?v=storyvn1';

export const STORY_VN_REJECT_MSG = '허가되지 않은 행동입니다.';
export const STUDIO_BG = 'assets/story-vn/radio-booth.svg';
export const STORY_VN_LIMITS = Object.freeze({ scenes: 16, choices: 6, speaker: 100, text: 2400, label: 140 });
const trim = (v, n) => typeof v === 'string' ? Array.from(v).slice(0, n).join('') : '';
const num = (v, lo, hi, fallback) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

export function cleanStoryVnConfig(c) {
  return { width: num(c?.width,45,96,88), opacity: num(c?.opacity,0,100,68), blur: num(c?.blur,0,20,8),
    dim: num(c?.dim,0,80,12), ratio: ['3/4','4/5','1/1','16/9'].includes(c?.ratio) ? c.ratio : '3/4',
    boxColor: c?.boxColor === 'light' ? 'light' : 'dark' };
}

export function cleanStoryVnScene(s, count = 1) {
  const l = s?.light;
  const background = typeof s?.bgSrc === 'string' ? s.bgSrc : '';
  const choices = Array.isArray(s?.choices) ? s.choices.slice(0, STORY_VN_LIMITS.choices).map(c => ({
    label: trim(c?.label, STORY_VN_LIMITS.label),
    target: Number.isInteger(c?.target) && c.target >= 0 && c.target < count ? c.target : 0,
  })) : [];
  return { ...(s?.type === 'ring' ? { type:'ring', rejectMsg:trim(s.rejectMsg,240).trim() || STORY_VN_REJECT_MSG } : {}),
    speaker: trim(s?.speaker, STORY_VN_LIMITS.speaker), text: trim(s?.text, STORY_VN_LIMITS.text),
    italicAll: s?.italicAll === true,
    bgSrc: background === STUDIO_BG || IMAGE_ID.test(background) ? background : '',
    posX: num(s?.posX,10,90,50), posY: num(s?.posY,10,90,52),
    light: { on: l?.on !== false, brightness: num(l?.brightness,20,140,88), saturation: num(l?.saturation,0,220,105),
      glow: num(l?.glow,0,75,24), color: /^#[\da-f]{6}$/i.test(l?.color) ? l.color : '#f5b041', flicker: l?.flicker === true },
    choices };
}

export function normalizeStoryVn(block) {
  block.config = cleanStoryVnConfig(block.config);
  const scenes = Array.isArray(block.scenes) && block.scenes.length ? block.scenes.slice(0, STORY_VN_LIMITS.scenes) : [{}];
  block.scenes = Array.from(scenes, scene => cleanStoryVnScene(scene, scenes.length));
  return block;
}

export function defaultStoryVn() {
  return normalizeStoryVn({ type: 'story_vn' });
}

export const storyVnDemo = () => normalizeStoryVn({ type:'story_vn', scenes: [
  { speaker:'창가', text:'창가에서 화분 잎이 움직였다.\n창문이 열려 있나?', bgSrc:STUDIO_BG, posY:53,
    choices:[{label:'창문을 확인한다',target:1},{label:'화분을 들여다본다',target:2}] },
  { speaker:'새벽 바람', text:'창문이 손가락 한 마디만큼 열려 있었다.', bgSrc:STUDIO_BG, posY:65,
    light:{color:'#38bdf8',brightness:76,saturation:85,glow:22},
    choices:[{label:'화분을 들여다본다',target:2},{label:'자리로 돌아간다',target:0}] },
  { speaker:'화분', text:'잎 뒤에 새순이 하나 올라와 있었다.', bgSrc:STUDIO_BG, posY:42, italicAll:true,
    light:{color:'#ef4444',brightness:60,saturation:155,glow:42}, choices:[] },
] });

export function readStoryVnLine(block, line) {
  const m = /^(설정|씬)\s*[:：]\s*(.*)$/.exec(line);
  if (!m || m[2].length > 65_536) return '스토리형 블럭에서는 설정과 씬 줄을 사용해요.';
  let value;
  try { value = JSON.parse(m[2]); } catch { return '스토리형 블럭 데이터가 올바르지 않아요.'; }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '스토리형 블럭 데이터가 올바르지 않아요.';
  if (m[1] === '설정') block.config = cleanStoryVnConfig(value);
  else {
    if (block.scenes.length >= STORY_VN_LIMITS.scenes) return '스토리형 블럭은 씬을 16개까지 추가할 수 있어요.';
    block.scenes.push(value);
  }
  return null;
}

export function writeStoryVnSource(block) {
  const b = normalizeStoryVn({ ...block });
  return ['[스토리형 블럭]', '  설정: ' + JSON.stringify(b.config),
    ...b.scenes.map(s => '  씬: ' + JSON.stringify(s))].join('\n');
}
