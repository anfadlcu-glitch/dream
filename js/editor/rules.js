/**
 * 조건·효과 ↔ 드롭다운 줄(row) 변환
 *
 * 에디터 화면에서는 조건을 이런 '줄'로 보여 줍니다:
 *   만약 [하루 호감도] [이상] [50]  이면
 *   만약 [폰 봤음] [예]            이면
 * 여러 줄이면 "모두 만족(all)" 또는 "하나라도 만족(any)".
 *
 * row 모양: { var: '변수id', op: '>=' 등 또는 'is'(예/아니오용), value }
 */

/** 조건 → 줄. 드롭다운으로 표현 못 하는 복잡한 조건(not, 겹친 all 등)은 complex: true */
export function conditionToRows(cond) {
  if (cond === undefined || cond === null) return { mode: 'all', rows: [], complex: false };
  const leaf = leafToRow(cond);
  if (leaf) return { mode: 'all', rows: [leaf], complex: false };
  for (const mode of ['all', 'any']) {
    if (Array.isArray(cond[mode]) && Object.keys(cond).length === 1) {
      const rows = cond[mode].map(leafToRow);
      if (rows.every(Boolean)) return { mode, rows, complex: false };
    }
  }
  return { mode: 'all', rows: [], complex: true };
}

function leafToRow(c) {
  if (!c || typeof c !== 'object') return null;
  if (typeof c.flag === 'string' && Object.keys(c).every((k) => k === 'flag' || k === 'value')) {
    return { var: c.flag, op: 'is', value: c.value === undefined ? true : Boolean(c.value) };
  }
  if (typeof c.var === 'string' && typeof c.op === 'string' && Object.keys(c).length === 3 && 'value' in c) {
    return { var: c.var, op: c.op, value: c.value };
  }
  return null;
}

/** 줄 → 조건. 변수를 안 고른 줄은 무시. 줄이 없으면 undefined(조건 없음) */
export function rowsToCondition(mode, rows, story) {
  const leaves = rows
    .filter((r) => r.var && story.variables[r.var])
    .map((r) => {
      if (story.variables[r.var].type === 'flag') return r.value === false ? { flag: r.var, value: false } : { flag: r.var };
      return { var: r.var, op: r.op && r.op !== 'is' ? r.op : '>=', value: Number(r.value) || 0 };
    });
  if (leaves.length === 0) return undefined;
  if (leaves.length === 1) return leaves[0];
  return { [mode === 'any' ? 'any' : 'all']: leaves };
}

/**
 * 효과 ↔ 줄
 * row 모양: { var, mode: 'add' | 'sub' | 'set', value }
 */
export function effectsToRows(effects) {
  if (!Array.isArray(effects)) return [];
  return effects
    .filter((e) => e && typeof e === 'object')
    .map((e) => {
      if ('set' in e) return { var: e.set, mode: 'set', value: e.value };
      const n = Number(e.value) || 0;
      return { var: e.add, mode: n < 0 ? 'sub' : 'add', value: Math.abs(n) };
    });
}

export function rowsToEffects(rows, story) {
  return rows
    .filter((r) => r.var && story.variables[r.var])
    .map((r) => {
      if (story.variables[r.var].type === 'flag') return { set: r.var, value: r.value !== false };
      const n = Math.abs(Number(r.value) || 0);
      if (r.mode === 'set') return { set: r.var, value: Number(r.value) || 0 };
      return { add: r.var, value: r.mode === 'sub' ? -n : n };
    });
}

/** 조건을 사람이 읽는 문장으로 (요약 표시용) */
export function describeCondition(cond, story) {
  const { mode, rows, complex } = conditionToRows(cond);
  if (complex) return '복잡한 조건';
  if (rows.length === 0) return '';
  const OPS = { '>=': '이상', '<=': '이하', '>': '초과', '<': '미만', '==': '와 같음', '!=': '이 아님' };
  const parts = rows.map((r) => {
    const label = story.variables[r.var]?.label ?? r.var;
    if (r.op === 'is') return `${label}: ${r.value ? '예' : '아니오'}`;
    return `${label} ${r.value} ${OPS[r.op] ?? r.op}`;
  });
  return parts.join(mode === 'any' ? ' 또는 ' : ' 그리고 ');
}
