const defaults = {
  clockHands: { label: '시곗바늘 자물쇠', data: { hour: 3, minute: 15 }, prompt: '시침과 분침을 기록과 같은 시각에 맞추세요.' },
  compass: { label: '동서남북 자물쇠', data: { sequence: ['U','R','D','L'] }, prompt: '도면에 표시된 방향을 순서대로 누르세요.' },
  films: { label: '투명 필름 겹치기', data: { shiftX: 1, shiftY: -1, rotation: 1, reveal: '세 번째 서랍을 열어라.' }, prompt: '필름을 밀고 돌려 등록 표시를 겹치세요.' },
  wires: { label: '전선 연결', data: { pairs: [{ from:'영수증', to:'원' }, { from:'관리폰', to:'삼각형' }, { from:'무전기', to:'네모' }] }, prompt: '도면에 적힌 장치와 표식을 연결하세요.' },
  bookshelf: { label: '책장 밀어 넣기', data: { books: ['지리','천문','건축','암호학'], target:[1,3] }, prompt: '자료에 적힌 책만 책장 안으로 밀어 넣으세요.' },
  balance: { label: '양팔저울', data: { fake: 1, lighter:true }, prompt: '진품과 무게가 다른 추를 찾으세요.' },
  rhythm: { label: '무전기 리듬 답신', data: { sequence:['S','S','L'] }, prompt: '수신 신호의 짧고 긴 박자를 같은 순서로 보내세요.' },
  spot: { label: 'CCTV 변한 자리', data: { answer:'tile' }, prompt: '이전 영상과 지금을 비교해 변한 곳을 누르세요.' },
  mirrors: { label: '거울로 빛 보내기', data: { angles:[1,3] }, prompt: '두 거울을 돌려 빛이 끝의 수광부에 닿게 하세요.' },
};

export const VAULT_PUZZLES = Object.keys(defaults);
export const VAULT_LABELS = Object.fromEntries(Object.entries(defaults).map(([id, row]) => [id,row.label]));

export function vaultExample(puzzle) {
  const row = Object.hasOwn(defaults,puzzle) ? defaults[puzzle] : defaults.clockHands;
  return JSON.parse(JSON.stringify({ type:'vaultPuzzle', puzzle:Object.hasOwn(defaults,puzzle) ? puzzle : 'clockHands',
    title:row.label, prompt:row.prompt, data:row.data }));
}

function integer(x, low, high) { return Number.isInteger(x) && x >= low && x <= high; }
function line(x, n = 90) { return typeof x === 'string' ? x.trim().slice(0,n) : ''; }
function sequence(value, letters, max) {
  return Array.isArray(value) && value.length >= 2 && value.length <= max && value.every((x) => letters.includes(x))
    ? [...value] : null;
}

/** Authored configuration is data only. Never clamp an invalid solution into a different solution. */
export function vaultData(puzzle, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  switch (puzzle) {
    case 'clockHands': {
      const {hour,minute} = raw;
      return integer(hour,1,12) && integer(minute,0,55) && minute % 5 === 0 ? {hour,minute} : null;
    }
    case 'compass':
    case 'rhythm': {
      const seq = sequence(raw.sequence,puzzle === 'compass' ? ['U','R','D','L'] : ['S','L'],12);
      return seq ? { sequence:seq } : null;
    }
    case 'films': {
      const {shiftX,shiftY,rotation} = raw;
      const reveal = line(raw.reveal,350);
      return integer(shiftX,-2,2) && integer(shiftY,-2,2) && integer(rotation,0,3) && reveal ? {shiftX,shiftY,rotation,reveal} : null;
    }
    case 'wires': {
      if (!Array.isArray(raw.pairs) || raw.pairs.length < 2 || raw.pairs.length > 5) return null;
      const pairs = raw.pairs.map((r) => ({from:line(r?.from,28),to:line(r?.to,28)}));
      return pairs.every((r) => r.from && r.to) && new Set(pairs.map((r) => r.from)).size === pairs.length &&
        new Set(pairs.map((r) => r.to)).size === pairs.length ? {pairs} : null;
    }
    case 'bookshelf': {
      if (!Array.isArray(raw.books) || !Array.isArray(raw.target) || raw.books.length < 3 || raw.books.length > 8) return null;
      const books = raw.books.map((x) => line(x,24));
      const target = [...new Set(raw.target)];
      return books.every(Boolean) && new Set(books).size === books.length &&
        target.length && target.length < books.length && target.every((x) => integer(x,0,books.length-1))
        ? {books,target} : null;
    }
    case 'balance':
      return integer(raw.fake,0,2) && typeof raw.lighter === 'boolean' ? {fake:raw.fake,lighter:raw.lighter} : null;
    case 'spot':
      return ['frame','tile','lamp','drawer'].includes(raw.answer) ? {answer:raw.answer} : null;
    case 'mirrors':
      return Array.isArray(raw.angles) && raw.angles.length === 2 && raw.angles.every((x) => integer(x,0,3)) ? {angles:[...raw.angles]} : null;
    default: return null;
  }
}

export function normalizeVaultPuzzle(block) {
  const data = vaultData(block.puzzle,block.data);
  block.data = data;
  block.title = line(block.title,60);
  block.prompt = line(block.prompt,350);
  block.hint = line(block.hint,350);
  const raw = block.success;
  block.success = {
    text:line(raw?.text,350),
    effects:Array.isArray(raw?.effects) ? raw.effects.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).slice(0,20) : [],
    ...(line(raw?.goto,120) ? {goto:line(raw.goto,120)} : {}),
  };
  return block;
}
