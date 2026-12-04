/**
 * 안전한 저장소
 *
 * - 가능하면 localStorage(브라우저를 닫아도 남는 저장 공간)를 씁니다.
 * - X(트위터) 인앱 브라우저나 사생활 보호 모드에서는 localStorage가 막히거나
 *   용량이 꽉 차서 에러가 날 수 있어요. 그럴 땐 '메모리'에 저장합니다.
 *   (메모리 저장은 창을 닫으면 사라져요.)
 * - 모든 localStorage 접근은 try/catch로 감싸서, 저장이 실패해도 사이트가 멈추지 않게 합니다.
 *
 * 값은 자동으로 JSON으로 바꿔서 저장하고, 꺼낼 때 다시 객체로 바꿔 줍니다.
 */
export function createStorage({ prefix = 'inovel:', backend } = {}) {
  const memory = new Map();
  // backend를 직접 넘기면(테스트용) 그걸 쓰고, 아니면 브라우저의 localStorage를 찾아봅니다.
  const ls = backend === undefined ? detectLocalStorage() : backend;
  let persistent = Boolean(ls);

  function get(key, fallback = null) {
    if (ls) {
      try {
        const raw = ls.getItem(prefix + key);
        if (raw !== null) return JSON.parse(raw);
      } catch {
        // 읽기 실패나 깨진 데이터 → 아래 메모리 값을 확인
      }
    }
    return memory.has(key) ? clone(memory.get(key)) : fallback;
  }

  /** 저장. 브라우저 저장소에 저장되면 true, 메모리에만 저장되면 false */
  function set(key, value) {
    memory.set(key, clone(value));
    if (ls) {
      try {
        ls.setItem(prefix + key, JSON.stringify(value));
        return true;
      } catch {
        persistent = false; // 용량 초과 등 → 이제부터는 메모리에만 남는다고 알려 줌
      }
    }
    return false;
  }

  function remove(key) {
    memory.delete(key);
    if (ls) {
      try {
        ls.removeItem(prefix + key);
      } catch {
        // 지우기 실패는 무시해도 괜찮음
      }
    }
  }

  return {
    get,
    set,
    remove,
    /** false면 "창을 닫으면 저장이 사라질 수 있어요" 안내를 띄웁니다 */
    isPersistent: () => persistent,
  };
}

function detectLocalStorage() {
  try {
    const ls = globalThis.localStorage; // 이 줄 자체가 에러를 내는 브라우저도 있어요
    if (!ls) return null;
    const testKey = '__inovel_test__';
    ls.setItem(testKey, '1');
    ls.removeItem(testKey);
    return ls;
  } catch {
    return null;
  }
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}
