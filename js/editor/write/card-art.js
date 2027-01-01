// @ts-check
/**
 * 연출 보관함 카드의 작은 그림. 연출마다 무엇이 일어나는지 한눈에 보이게 따로 그려요.
 * 표 한 줄 = [모양, 값, 바탕색, 강조색, 글]
 *   i 아이콘 · s 흩날리는 입자 · w 화면 덮개 · t 글자 연출 · c 장면(빛줄기·CCTV 등)
 *   a 소리(아이콘+파형) · n 알림창 · b 말풍선 · p 종이 위 소품 · o 선택지
 * 색은 그림 안에서만 쓰는 값이라 여기 두고, CSS(write.css)는 변수만 읽어요.
 */
import { el } from '../../reader/dom.js';

const DARK = '#1d1a24', NIGHT = '#10131c', PAPER = '#f6f1e7', MIST = '#eef1f6', BLUSH = '#fbe9ee', SKY = '#e7f0fb', LEAF = '#eef6e8';
const KAKAO = '#fee500', COURT = '#f3e7d3';

/** @type {Record<string, [string, string, string?, string?, string?]>} */
const ART = {
  'screen:story-vn': ['o', '내가 고른 장면', NIGHT, '#fbbf24'],
  'screen:backdrop': ['i', '🏞', SKY],
  'paper:ticket': ['d', '', PAPER],
  'device:walkie': ['d', '', '#e7e7dc'],
  // ── 화면 효과 (빛) ──
  'screen:scene-dark': ['t', 'plain', NIGHT, '#e9e0d5', '불이 꺼졌다.'],
  'screen:scene-mode-reset': ['t', 'plain', PAPER, '#2f2931', '밖은 밝았다.'],
  'screen:cabinet-dark': ['c', 'torch', NIGHT, '#e3c28b'],
  'screen:cabinet-bright': ['t', 'plain', '#a4af95', '#18231b', '07   08'],
  'screen:door-gap': ['c', 'slit', NIGHT, '#ffd98a'],
  'screen:cctv-skip': ['c', 'rec', '#1a1f1c', '#ff4d4d'],
  'screen:emergency-sweep': ['c', 'beam', NIGHT, '#ff3b3b'],
  'screen:lamp-afterglow': ['c', 'glow', NIGHT, '#ffcf7a'],
  'screen:film-leak': ['c', 'leak', '#221a16', '#ff8a5c'],
  'screen:rain-glass': ['s', '╲', '#2e3a4c', '#cfe3ff'],
  'screen:dust-light': ['c', 'beam', '#1d1712', '#ffe3a8'],
  'screen:passing-shadow': ['c', 'shadow', MIST, '#2b2733'],
  // ── 입자 ──
  'effect:rain': ['s', '╱', '#2e3a4c', '#9cc4ff'],
  'effect:snow': ['s', '❄', '#33415c', '#ffffff'],
  'effect:petals': ['s', '🌸', BLUSH, '#f28cb1'],
  'effect:leaves': ['s', '🍂', '#fbf0e2', '#c76b2a'],
  'effect:hearts': ['s', '♥', BLUSH, '#ef5f86'],
  'effect:sparkle': ['s', '✦', '#2a2340', '#ffe38a'],
  'effect:stars': ['s', '★', '#161a33', '#ffe9a8'],
  'effect:fireflies': ['s', '●', '#132018', '#d8ff7a'],
  'effect:confetti': ['s', '▮', '#fff7ea', '#ff7a59'],
  'effect:drip': ['s', '●', '#1b1012', '#b3122a'],
  'effect:bubbles': ['s', '○', '#dff2ff', '#5aa9e6'],
  'effect:ash': ['s', '•', '#1e1512', '#ff8a3d'],
  // ── 덮개 ──
  'effect:flash': ['w', 'f', DARK, '#ffffff', '번쩍'],
  'effect:flash-red': ['w', 'f', DARK, '#ff3b3b', '번쩍'],
  'effect:whiteout': ['w', 'c', '#d9dde4', '#ffffff', '……'],
  'effect:heartbeat': ['w', 'v', '#2a1418', '#ff3b5c', '두근'],
  'effect:blush': ['w', 'v', '#fff6f8', '#f7a1bc', '설렘'],
  'effect:bloom': ['w', 'c', '#fff8ea', '#ffe6a8', ''],
  'effect:spotlight': ['w', 'p', '#fffbe9', '#0c0c12', ''],
  'effect:flicker': ['w', 'h', '#ffe9b8', '#101014', ''],
  'effect:ink': ['w', 'k', PAPER, '#111015', ''],
  'effect:static': ['w', 'n', '#3a3a40', '#d8d8de', ''],
  'effect:siren': ['w', 'r', '#ff3b3b', '#3e7bfa', ''],
  'effect:crack': ['w', 'x', '#dfe6ee', '#3a4250', ''],
  'effect:meteor': ['s', '☄', NIGHT, '#ff7a1a'],
  // ── 흔들림 ──
  'screen:sfxword': ['t', 'zoom', '#f4f1ea', '#17161a', '쾅!!'],
  'effect:zoom': ['t', 'zoom', MIST, '#2b2733', '쿵!'],
  'effect:dizzy': ['t', 'dizzy', '#f1ecf7', '#4b3f66', '어지러워'],
  'effect:quake': ['t', 'quake', '#efe6dc', '#4a3a2c', '흔들흔들'],
  'effect:ripple': ['t', 'ripple', SKY, '#2d5c8a', '일렁일렁'],
  'effect:rewind': ['i', '⏪', '#e9e6f4'],
  'effect:vibrate': ['i', '📳', MIST],
  // ── 화면 전환 ──
  'cut:door': ['c', 'doors', NIGHT, '#ffe1a0'],
  'cut:adapt': ['w', 'c', '#14161c', '#c9d6ff', '…'],
  'cut:focus': ['t', 'blur', MIST, '#2b2733', '흐릿하다가'],
  'cut:date': ['i', '📅', '#fff4e0'],
  'cut:quiet': ['t', 'plain', '#f2f2f4', '#8a8a94', '……'],
  'cut:eyelids': ['c', 'lids', '#1a1416', '#ffd7c2'],
  'cut:burn': ['c', 'glow', '#1e1512', '#ff8a3d'],
  'cut:page': ['t', 'plain', PAPER, '#3a3340', '다음 장'],
  'cut:dissolve': ['t', 'ghost', '#f3eff8', '#5b4d7a', '꿈이었다'],
  'cut:title': ['t', 'plain', '#050505', '#fff6e6', '사흘 뒤'],
  // ── 글자 연출 ──
  'fx:sound': ['a', '🔊', '#ece9f7'],
  'fx:type': ['t', 'type', '#f3f1ff', '#3b3366', '바질 새잎'],
  'fx:blood': ['t', 'blood', '#1a0f10', '#c0182c', '딸기잼'],
  'fx:blackout': ['t', 'plain', '#050507', '#3c3c46', '불이 꺼졌다'],
  'fx:shake': ['t', 'quake', '#f4eee6', '#3a2e24', '쾅!'],
  'fx:spoiler': ['t', 'spoiler', '#f2f2f6', '#2b2733', '화분의 정체'],
  'fx:rainStart': ['a', '🌧', '#e3ebf5'],
  'fx:ambienceCut': ['a', '🔇', '#eeeef2'],
  'fx:linger': ['t', 'linger', '#16141c', '#e8e2f5', '그날 이후로'],
  'fx:window': ['t', 'window', '#cfdbe6', '#5d6f80', '보고 싶어'],
  'fx:teary': ['t', 'teary', '#e9f1fb', '#3d5f8a', '괜찮아'],
  'fx:link': ['i', '🔗', '#ece9f7'],
  'fx:breath': ['t', 'breath', '#f6eef0', '#6b2f3c', '하 아 하 아'],
  'fx:swap': ['t', 'swap', PAPER, '#3a3340', '바질|민트'],
  'fx:glitch': ['t', 'glitch', '#101018', '#e6e6f0', 'ERROR'],
  'fx:big': ['t', 'big', '#f3f1ff', '#2b2733', '크게'],
  'fx:small': ['t', 'small', '#f3f1ff', '#6b6680', '아주 작게 속삭였다'],
  'fx:address': ['t', 'address', '#fff6dc', '#3a3020', '○○야,'],
  'fx:rename': ['t', 'swap', '#f1f3f8', '#2b3340', '이름|???'],
  'fx:pause': ['t', 'plain', '#f6f5f9', '#6b6680', '. . .'],
  // ── 소리 ──
  'sound:heels': ['a', '👠'], 'sound:heavy-step': ['a', '🥾'], 'sound:wet-step': ['a', '💦'], 'sound:creak': ['a', '🚪'],
  'sound:thud': ['a', '📦'], 'sound:slam': ['a', '💥'], 'sound:knock': ['a', '✊'], 'sound:heartbeat': ['a', '💓'],
  'sound:latch': ['a', '🔐'], 'sound:click': ['a', '🖱'], 'sound:static': ['a', '📺'], 'sound:vibration': ['a', '📳'],
  'sound:shutter': ['a', '📷'], 'sound:glass-scratch': ['a', '🪟'], 'sound:muffled-voice': ['a', '🚪'], 'sound:clear-voice': ['a', '🗣'],
  'sound:gunshot': ['a', '💥'], 'sound:receding-step': ['a', '👣'], 'sound:hall-impact': ['a', '🏢'], 'sound:tape-peel': ['a', '🩹'], 'sound:envelope-tear': ['a', '✉'],
  'sound:pencil-scratch': ['a', '✏'], 'sound:water-drop': ['a', '💧'], 'sound:key-jingle': ['a', '🔑'], 'sound:electrical-fade': ['a', '💡'],
  'sound:night-insects': ['a', '🦗'], 'sound:court-whistle': ['a', '📣'], 'sound:crowd-cheer': ['a', '🙌'], 'sound:court-timeout': ['a', '⏱'],
  'sound:court-match-end': ['a', '🏁'], 'sound:volleyball-bounce': ['a', '🏐'], 'sound:court-shoe-squeak': ['a', '👟'], 'sound:sniffle': ['a', '🤧'],
  'sound:tear-drop': ['a', '💧'], 'sound:thunder': ['a', '⛈'], 'sound:rain': ['a', '🌧'], 'device:youtubeMusic': ['a', '🎧'],
  // ── 알림·대화 ──
  'notice:카톡': ['n', '💬', KAKAO, '새 메시지'], 'notice:기본': ['n', '🔔', '#eef0f4', '시스템 알림'],
  'notice:푸시': ['n', '📲', '#e8f0ff', '앱 알림'], 'notice:경고': ['n', '⚠', '#fff0ec', '경고'],
  'notice:토스트': ['n', '🍞', '#f2f2f2', '저장했어요'], 'notice:위젯': ['i', '🕰', '#eef0f7'],
  'notice:시계': ['i', '📱', '#eef0f7'], 'notice:재난': ['n', '🚨', '#ffe9e9', '긴급재난문자'],
  'notice:퀘스트': ['n', '📜', '#f3ecff', '퀘스트 도착'],
  'talk:face': ['b', '🗨', '#f1eefb', null, '개가 짖어요|저런'], 'talk:kakao': ['b', '💬', KAKAO, null, '바질에 새잎 났어|몇 장?'], 'talk:teamChat': ['b', '👥', '#eaf4ff', null, '화분 두 개 있어|작은 걸로 부탁해'],
  'talk:call': ['i', '📞', '#e8f7ee'], 'talk:dm': ['b', '✉', '#fdeef6', null, '오늘 바질이에요|어제랑 같은 바질?'], 'talk:slow': ['b', '🐢', '#eef6ee', null, '……|입력 중'],
  'talk:fast': ['b', '⚡', '#fff6db', null, '잎이 났어|한 장?'], 'talk:hesitate': ['b', '…', '#f3f3f6', null, '그게 있잖아|…'], 'talk:nextday': ['b', '🌅', '#fff1e3', null, '잘 잤어?|응 너는?'],
  'talk:readWait': ['b', '1', '#fff9d6', null, '고양이가 하품했어|1'], 'talk:fictionForum': ['i', '📰', '#eef0f6'], 'talk:anon': ['i', '🎭', '#f0eef6'], 'talk:xTimeline': ['i', '@', '#eef4fa'],
  'talk:school': ['i', '🏫', '#eef5ee'], 'talk:market': ['i', '🥕', '#fff1e1'], 'talk:story': ['i', '⭕', '#fdeef6'],
  'talk:delivery': ['i', '🛵', '#eaf7f4'], 'talk:live': ['i', '▶', '#ede7fb'], 'talk:guild': ['i', '#', '#e6e8fb'], 'device:phone': ['i', '📱', '#eef0f7'], 'device:flipphone': ['i', '📟', '#ecebf5'], 'device:desktop': ['i', '💻', '#e9eef8'], 'device:deposit': ['i', '₩', '#eaf3ee', '#1f5a48'],
  // ── 소품·기록 ──
  image: ['p', '🖼', '#f4f1ea', '사진 퍼즐'], 'paper:poster': ['p', '📋', '#fbf7ee', '안내문'], 'paper:postit': ['p', '🟨', '#fff9cf', '메모'], 'paper:paperboard': ['p', '📌', '#f2e8d4', '3D 종이'], 'paper:document_sheet': ['p', '📄', '#eef0eb', '서류'], 'paper:passport': ['p', '🛂', '#e7ecf6', '여권 도장'], 'paper:docFile': ['p', '🗒️', '#f3f4f8', '메모장'],
  'paper:journal': ['p', '📓', '#f8f1e4', '오늘의 일지'], 'paper:album': ['p', '📔', '#f6efe6', '사진첩'], 'paper:note': ['p', '✉', '#fbf6ec', '접힌 쪽지'],
  'paper:crumple': ['p', '🗞', '#efeae1', '구겨진 종이'], 'paper:paperBack': ['p', '🔄', '#f8f4ec', '뒷면'], 'paper:impression': ['p', '✍', '#f3efe7', '눌린 자국'],
  'paper:ink': ['p', '🕯', '#f6f0e4', '비밀 잉크'], 'paper:redact': ['p', '▬', '#f4f4f4', '검열'], 'paper:evidence': ['p', '🔍', '#eef2f6', '증거'],
  'paper:recordCompare': ['p', '⚖', '#f2f0f7', '두 기록'], 'device:vaultPuzzle': ['i', '🏦', '#e9edf2'], 'device:lock': ['i', '🔢', '#eef0f4'],
  'device:dial': ['i', '🔒', '#f1eee8'], 'device:tune': ['i', '📻', '#f4ece2'], 'device:jigsaw': ['i', '🧩', '#eef4fb'],
  'device:deduce': ['i', '🕵', '#f2efe8'], 'device:flashlight': ['c', 'torch', NIGHT, '#ffe7a3'], 'paper:wipeFog': ['t', 'window', '#cfdbe6', '#5d6f80', '닦아 봐'],
  'paper:managerNote': ['p', '📒', COURT, '매니저 노트'], 'device:mvpnote': ['p', '🏆', COURT, 'MVP'],
  // ── 분기·게임 ──
  'flow:choice': ['o', ''], 'flow:timer': ['i', '⏳', '#fff3e6'], 'flow:silence': ['t', 'plain', '#f2f2f6', '#8a8a94', '……'],
  'flow:memory': ['i', '🧠', '#f4eefb'], 'flow:ending': ['i', '🎬', '#ece9f2'], 'device:scoreboard': ['i', '🔢', COURT],
  'device:tapscore': ['t', 'plain', '#202621', '#f2c074', '17 : 24'],
  'device:receive': ['i', '🎯', '#eef5ff'], 'device:highfive': ['i', '🙌', '#fff1e6'], 'device:cheer': ['i', '📣', '#fff0ee'],
  'device:courtTaping': ['i', '🩹', COURT], 'device:courtCall': ['i', '⏱', COURT], 'flow:courtLook': ['i', '👀', COURT],
  'device:eyecontact': ['i', '👁', '#f3eefb'], 'device:inkdraw': ['i', '🖍', '#e8f0f6'], 'device:wires': ['i', '🔌', '#e6ebe4'], 'device:bench': ['i', '🧃', COURT],
  'device:catchball': ['i', '🏐', '#eef5ff'], 'flow:matchclock': ['i', '⏲', COURT],
};

/** 흩날림 자리 (가로 %, 세로 %, 기울기) */
const SPOTS = [[10, 18, -12], [30, 60, 20], [50, 22, 8], [70, 64, -18], [88, 30, 14], [20, 82, 6], [60, 86, -6], [42, 44, 24], [82, 84, -20]];
const shelfIcon = { sound: '🔊', props: '📄', branch: '🔀', messenger: '💬', notification: '🔔', community: '💬', interaction: '🧩', visual: '✨' };

/** @param {any} item @param {string} shelf @param {string} [sample] */
export function cardArt(item, shelf, sample) {
  const [kind, value, bg, fourth, fifth] = ART[item.id] ?? ['i', item.icon || shelfIcon[shelf] || '✨'];
  // 알림창·종이는 네 번째 값이 글, 나머지는 강조색
  const labelled = kind === 'n' || kind === 'p';
  const ink = labelled ? null : fourth;
  const text = labelled ? fourth : fifth;
  const vars = { ...(bg ? { '--art-bg': bg } : {}), ...(ink ? { '--art-ink': ink } : {}) };
  const root = el('span', { class: `w-library-card-art art art-${kind}${kind === 'w' || kind === 'c' || kind === 't' ? ` art-${kind}-${value}` : ''}`,
    'aria-hidden': 'true', ...(Object.keys(vars).length ? { vars } : {}) });
  if (item.id === 'paper:ticket') {
    root.append(el('span', { class: 'art-admission' },
      el('b', { text:'TICKET' }), el('i', { text:'07' })));
  } else if (item.id === 'device:walkie') {
    root.classList.add('art-walkie');
    root.append(el('span', { class: 'art-walkie-case' }, el('i', { text: 'CH 04' }), el('b')));
  } else if (kind === 's') {
    root.append(...SPOTS.map(([x, y, r], i) => el('span', { class: 'art-bit', text: value,
      vars: { '--x': `${x}%`, '--y': `${y}%`, '--r': `${r}deg`, '--s': `${0.75 + (i % 3) * 0.25}` } })));
  } else if (kind === 'w') {
    root.append(el('span', { class: 'art-wash' }), ...(text ? [el('span', { class: 'art-word', text })] : []));
  } else if (kind === 't') {
    if (value === 'swap') {
      const [from, to] = String(text).split('|');
      root.append(el('span', { class: 'art-word' }, el('s', { text: from }), el('span', { text: ` ${to}` })));
    } else root.append(el('span', { class: 'art-word', text, ...(value === 'glitch' || value === 'ghost' ? { 'data-text': text } : {}) }));
  } else if (kind === 'c') {
    root.append(el('span', { class: 'art-scene' }), ...(value === 'rec' ? [el('span', { class: 'art-rec', text: '● REC' })] : []));
  } else if (kind === 'a') {
    root.append(el('span', { class: 'art-icon', text: value }), el('span', { class: 'art-wave' },
      ...[3, 6, 9, 5, 8, 4, 7, 3].map((h) => el('i', { vars: { '--h': String(h) } }))));
  } else if (kind === 'n') {
    root.append(el('span', { class: 'art-banner' }, el('span', { class: 'art-icon', text: value }),
      el('span', { class: 'art-lines' }, el('b', { text }), el('i'))));
  } else if (kind === 'b') {
    root.append(el('span', { class: 'art-chat' }, el('span', { class: 'art-icon', text: value }),
      ...String(text || sample?.slice(0, 14) || '지금 어디야?|곧 가!').split('|').slice(0, 2)
        .map((line, i) => el('span', { class: `art-bubble${i ? ' me' : ''}`, text: line }))));
  } else if (kind === 'p') {
    root.append(el('span', { class: 'art-paper' }, el('span', { class: 'art-icon', text: value }), el('span', { class: 'art-caption', text: text ?? '' })));
  } else if (kind === 'o') {
    root.append(el('span', { class: 'art-options' }, el('span', { text: '▸ 계속한다' }), el('span', { text: '▸ 돌아간다' })));
  } else {
    root.append(el('span', { class: 'art-icon art-icon-big', text: value }));
  }
  return root;
}

/** 표에 그림이 있는지 (테스트용) */
export const hasCardArt = (id) => Object.hasOwn(ART, id);
