// Shared limits and outcome identities used by parsing, playback and route checking.
export const SPORT_BLOCKS = ['eyecontact', 'windowdraw', 'inkdraw', 'wires', 'bench', 'catchball', 'mvpnote', 'receive', 'highfive', 'cheer'];
export const SPORT_LIMITS = Object.freeze({
  eyeSeconds: [1, 12, 3],
  benchSeconds: [1, 60, 15],
  catchMs: [500, 10000, 2200],
  receiveMs: [450, 10000, 1800],
  cheerSeconds: [1, 60, 6],
  cheerTaps: [1, 60, 15],
  items: 8,
  options: 8,
  itemText: 40,
  optionText: 160,
  prompt: 400,
  title: 80,
});
export const BENCH_ITEMS = Object.freeze(['수건', '물병', '얼음팩']);
export const SPORT_LABELS = Object.freeze({
  eyecontact: '눈맞춤', windowdraw: '창문그림', inkdraw: '이어그리기', wires: '전선 끼우기', bench: '작전타임', catchball: '공잡기', mvpnote: 'MVP수첩',
  receive: '타이밍 맞추기', highfive: '하이파이브', cheer: '응원게이지',
});

export const SPORT_OUTCOMES = Object.freeze({ success:'성공', fail:'실패', perfect:'완벽', good:'좋음', miss:'놓침' });
export const outcomeKeys = (type) => ['windowdraw', 'inkdraw'].includes(type) ? ['success']
  : type === 'receive' ? ['perfect', 'good', 'miss']
    : ['eyecontact', 'wires', 'bench', 'catchball', 'cheer'].includes(type) ? ['success', 'fail'] : [];

export function sportInteger(raw, [min, max, fallback]) {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw) : NaN;
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}
