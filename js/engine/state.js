/**
 * 변수 계산기
 *
 * 작품의 "variables"에 적힌 변수(호감도 같은 숫자, 폰 봤음 같은 예/아니오)의
 * 처음 값을 만들고, 선택지의 "effects"를 적용해서 값을 바꿉니다.
 *
 * effects 모양:
 *   { "add": "haru_love", "value": 5 }     숫자 더하기 (빼려면 -5)
 *   { "set": "haru_love", "value": 30 }    숫자를 그 값으로 바꾸기
 *   { "set": "saw_phone", "value": true }  예/아니오 바꾸기
 *
 * 원래 값을 직접 고치지 않고 항상 '새 객체'를 돌려줍니다. (버그가 덜 생겨요)
 */

export function createVars(story) {
  const vars = {};
  for (const [name, def] of Object.entries(story.variables ?? {})) {
    vars[name] = def.type === 'flag' ? Boolean(def.initial) : clamp(Number(def.initial ?? 0) || 0, def);
  }
  return vars;
}

/**
 * @returns {{ vars: object, changes: Array }}
 *   changes: 화면에 "♥ +5"처럼 보여 줄 변화 목록
 */
export function applyEffects(story, vars, effects) {
  const next = { ...vars };
  const changes = [];
  if (!Array.isArray(effects)) return { vars: next, changes };

  for (const eff of effects) {
    if (!eff || typeof eff !== 'object') continue;
    const isSet = 'set' in eff;
    const name = isSet ? eff.set : eff.add;
    const def = story.variables?.[name];
    if (!def) continue; // 없는 변수는 무시 (작품 검사에서 경고)

    const before = next[name];
    let after;
    if (def.type === 'flag') {
      if (!isSet) continue; // 예/아니오에는 더하기가 없음
      after = Boolean(eff.value);
    } else {
      const amount = Number(eff.value);
      if (Number.isNaN(amount)) continue;
      after = clamp(isSet ? amount : Number(before ?? 0) + amount, def);
    }
    next[name] = after;

    if (after !== before) {
      changes.push({
        name,
        type: def.type === 'flag' ? 'flag' : 'number',
        label: def.label ?? name,
        character: def.character ?? null,
        hidden: Boolean(def.hidden),
        delta: def.type === 'flag' ? null : after - Number(before ?? 0),
        value: after,
      });
    }
  }
  return { vars: next, changes };
}

function clamp(n, def) {
  let v = n;
  if (typeof def.min === 'number') v = Math.max(def.min, v);
  if (typeof def.max === 'number') v = Math.min(def.max, v);
  return v;
}
