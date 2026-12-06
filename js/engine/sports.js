// Shared limits and outcome identities used by parsing, playback and route checking.
export const SPORT_BLOCKS = ['eyecontact', 'windowdraw', 'bench', 'catchball', 'mvpnote'];
export const SPORT_LIMITS = Object.freeze({
  eyeSeconds: [1, 12, 3],
  benchSeconds: [1, 60, 15],
  catchMs: [500, 10000, 2200],
  items: 8,
  options: 8,
  itemText: 40,
  optionText: 160,
  prompt: 400,
  title: 80,
});
export const BENCH_ITEMS = Object.freeze(['수건', '물병', '얼음팩']);
export const SPORT_LABELS = Object.freeze({
  eyecontact: '눈맞춤', windowdraw: '창문그림', bench: '작전타임', catchball: '공잡기', mvpnote: 'MVP수첩',
});

export const outcomeKeys = (type) => type === 'windowdraw' ? ['success']
  : ['eyecontact', 'bench', 'catchball'].includes(type) ? ['success', 'fail'] : [];

export function sportInteger(raw, [min, max, fallback]) {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw) : NaN;
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}
