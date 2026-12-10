/**
 * 공문서 만들기: 본문 공문서 문단([공문: 기관명]) 또는 가상 컴퓨터 바탕화면의 공문서 파일을 칸을 채워 만들어요.
 * 결과는 원고 줄이라서, 넣은 뒤에도 원고에서 글을 그대로 고칠 수 있어요.
 *
 *   [컴퓨터]
 *     공문 수사결과통보.pdf: 서울중앙경찰서      ← 맨 위 기관명
 *     수신: 김도윤 귀하 / 경유: … / 제목: …
 *     본문 줄들
 *     아래                                         ← "- 아 래 -"
 *     표: 번호 | 부문 | 상세내역                    ← 첫 표 줄 = 머리줄, 칸 안 줄바꿈은 //
 *     그림: img-… | 설명
 *     붙임: … / 끝.
 *     발행: 서울중앙경찰서장                        ← 큰 글씨 + 직인
 *     하단: 담당 … (여러 줄)
 */
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { IMAGE_ID } from '../../engine/image-assets.js';
import { DESKTOP_LIMITS, desktopIcon } from '../../engine/desktop.js?v=2';

const TABLE_MAX = { rows: 12, cols: 6 };
const one = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const cell = (v) => String(v ?? '').split('\n').map((s) => s.trim().replace(/\|/g, '/')).filter(Boolean).join(' // ');

function field(label, control, hint) {
  return el('label', { class: 'w-official-field' }, el('span', { class: 'w-official-label', text: label }), control,
    hint ? el('small', { class: 'hint', text: hint }) : null);
}

export function openOfficialBuilder({ assets = {}, mode = 'computer', onInsert }) {
  const input = (placeholder, value = '', max = 80) => el('input', { type: 'text', placeholder, value, maxlength: max });
  const name = input('수사결과통보.pdf', '공문.pdf', DESKTOP_LIMITS.name);
  const icon = input('비우면 이름(.pdf → 📕)에 맞춰요', '', 16);
  const org = input('서울중앙경찰서');
  const to = input('김도윤 귀하');
  const via = input('(비워도 돼요)');
  const title = input('실종 사건 수사 결과 통보');
  const body = el('textarea', { rows: 5, placeholder: '1. 귀하의 무궁한 발전을 기원합니다.\n2. 아래와 같이 알려 드립니다.' });
  const below = el('input', { type: 'checkbox', checked: true });
  const attach = input('사건 기록 사본 1부.');
  const end = el('input', { type: 'checkbox', checked: true });
  const issuer = input('서울중앙경찰서장');
  const footer = el('textarea', { rows: 3, placeholder: '담당 김형사   과장 박반장\n시행 수사과-1205 (2026. 12. 5.)\n우 04524 서울특별시 중구 … / 전화 02-000-0000' });
  // 넣을 곳: 본문에 바로(공문서 문단) / 새 컴퓨터 파일 / 이미 쓴 컴퓨터 안 파일
  const place = el('select', { 'aria-label': '넣을 곳' },
    el('option', { value: 'body', text: '📄 본문에 바로 (공문서 문단)' }),
    el('option', { value: 'computer', text: '💻 새 컴퓨터 바탕화면의 파일로' }),
    el('option', { value: 'inside', text: '💻 이미 쓴 [컴퓨터] 안 파일로' }));
  place.value = mode === 'body' ? 'body' : 'computer';
  const fileRow = el('div', { class: 'w-official-two' });

  // ── 표: 칸을 늘리고 줄이기 ──
  let table = [['번호', '내용', '비고'], ['1', '', '']];
  const tableBox = el('div', { class: 'w-official-table' });
  const useTable = el('input', { type: 'checkbox' });
  function drawTable() {
    const cols = table[0].length;
    tableBox.replaceChildren(
      el('div', { class: 'w-official-grid', vars: { '--cols': String(cols) } },
        table.flatMap((row, r) => row.map((value, c) => {
          const box = el('textarea', { rows: r === 0 ? 1 : 2, class: r === 0 ? 'head' : '', value, 'aria-label': `${r === 0 ? '머리줄' : `${r}행`} ${c + 1}열`, placeholder: r === 0 ? '머리글' : '' });
          box.addEventListener('input', () => { table[r][c] = box.value; });
          return box;
        }))),
      el('div', { class: 'row-tools' },
        el('button', { class: 'btn ghost small', type: 'button', text: '+ 행', disabled: table.length >= TABLE_MAX.rows, onclick: () => { table.push(Array(cols).fill('')); drawTable(); } }),
        el('button', { class: 'btn ghost small', type: 'button', text: '− 행', disabled: table.length <= 2, onclick: () => { table.pop(); drawTable(); } }),
        el('button', { class: 'btn ghost small', type: 'button', text: '+ 열', disabled: cols >= TABLE_MAX.cols, onclick: () => { table = table.map((row) => [...row, '']); drawTable(); } }),
        el('button', { class: 'btn ghost small', type: 'button', text: '− 열', disabled: cols <= 1, onclick: () => { table = table.map((row) => row.slice(0, -1)); drawTable(); } })));
  }
  drawTable();
  const tableArea = el('div', { hidden: true }, tableBox, el('small', { class: 'hint', text: '칸 안에서 줄을 바꾸면 문서에서도 줄이 바뀌어요.' }));
  useTable.addEventListener('change', () => { tableArea.hidden = !useTable.checked; });

  // ── 그림: 사진 넣기로 올린 사진 고르기 ──
  const photos = Object.entries(assets ?? {}).filter(([id, a]) => IMAGE_ID.test(id) && typeof a?.data === 'string');
  const pictures = [];
  const pictureList = el('div', { class: 'w-official-pictures' });
  function drawPictures() {
    pictureList.replaceChildren(...pictures.map((p, i) => el('div', { class: 'w-official-picture' },
      pickPhoto(p, i),
      el('input', { type: 'text', placeholder: '그림 설명 (예: 현장 사진 1)', value: p.text, maxlength: 80, oninput: (e) => { p.text = e.target.value; } }),
      el('button', { class: 'icon-btn del', type: 'button', 'aria-label': '그림 빼기', text: '✕', onclick: () => { pictures.splice(i, 1); drawPictures(); } }))));
  }
  function pickPhoto(p, i) {
    const select = el('select', { 'aria-label': `${i + 1}번 그림`, onchange: (e) => { p.id = e.target.value; } },
      el('option', { value: '', text: '사진 없이 설명만' }),
      photos.map(([id, a]) => el('option', { value: id, text: `${a.alt || id}` })));
    select.value = p.id;
    return select;
  }
  const addPicture = el('button', { class: 'btn ghost small', type: 'button', text: '+ 그림 넣기', onclick: () => { if (pictures.length < 4) { pictures.push({ id: photos[0]?.[0] ?? '', text: '' }); drawPictures(); } } });

  const error = el('p', { class: 'form-error', role: 'alert' });
  const form = el('form', { class: 'stack w-official', novalidate: true },
    el('p', { class: 'hint', text: '본문에 바로 넣거나, 컴퓨터 바탕화면에서 누르면 열리는 공문서 파일로 만들어요. 넣은 뒤에도 원고에서 글을 고칠 수 있어요.' }),
    field('넣을 곳', place),
    fileRow,
    field('맨 위 기관명', org, '예: (주) 오픈클릭, 서울중앙경찰서'),
    el('div', { class: 'w-official-two' }, field('수신', to), field('경유', via)),
    field('제목', title),
    field('본문', body, '한 줄씩 문단이 돼요'),
    el('label', { class: 'w-copy-check' }, below, el('span', { text: '본문 아래 "- 아 래 -" 넣기' })),
    el('label', { class: 'w-copy-check' }, useTable, el('span', { text: '표 넣기' })),
    tableArea,
    el('div', { class: 'w-official-field' }, el('span', { class: 'w-official-label', text: '그림' }), pictureList,
      photos.length ? addPicture : el('small', { class: 'hint', text: '먼저 「사진 넣기」로 사진을 올리면 여기서 고를 수 있어요. 지금은 설명만 든 빈 그림 칸을 넣을 수 있어요.' }),
      photos.length ? null : addPicture),
    field('붙임', attach),
    el('label', { class: 'w-copy-check' }, end, el('span', { text: '"끝." 넣기' })),
    field('발행자 (맨 아래 큰 글씨 + 직인)', issuer, '예: (주) 오픈클릭 대표이사 유형욱'),
    field('하단 정보', footer, '담당·시행·주소·전화 등. 한 줄씩 작게 나와요'),
    error,
    el('button', { class: 'btn primary', type: 'submit', text: '공문서 넣기' }));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const inBody = place.value === 'body';
    const fileName = one(name.value) || '공문.pdf';
    if (!inBody && (fileName.includes(':') || fileName.length > DESKTOP_LIMITS.name)) return (error.textContent = `파일 이름은 ${DESKTOP_LIMITS.name}자 안에서 : 없이 써 주세요.`);
    const iconValue = inBody ? '' : one(icon.value);
    if (iconValue && !desktopIcon(iconValue)) return (error.textContent = '아이콘은 그림 이름(자물쇠·열쇠·일기장 …)이나 이모지 하나로 써 주세요.');
    const orgName = one(org.value).replace(/[\]]/g, '');
    const lines = inBody ? [] : [`공문 ${fileName}: ${orgName || '공 문'}`];
    if (iconValue) lines.push(`아이콘: ${iconValue}`);
    for (const [key, control] of [['수신', to], ['경유', via], ['제목', title]]) if (one(control.value)) lines.push(`${key}: ${one(control.value)}`);
    lines.push(...body.value.split('\n').map((s) => s.trim()).filter(Boolean));
    if (below.checked) lines.push('아래');
    if (useTable.checked) {
      const rows = table.map((row) => row.map(cell)).filter((row, r) => r === 0 || row.some(Boolean));
      if (rows.length > 1 || rows[0].some(Boolean)) lines.push(...rows.map((row) => `표: ${row.join(' | ')}`));
    }
    for (const p of pictures) if (p.id || one(p.text)) lines.push(`그림: ${[p.id, one(p.text).replace(/\|/g, '/')].filter(Boolean).join(' | ')}`);
    if (one(attach.value)) lines.push(`붙임: ${one(attach.value)}`);
    if (end.checked) lines.push('끝.');
    if (one(issuer.value)) lines.push(`발행: ${one(issuer.value)}`);
    lines.push(...footer.value.split('\n').map(one).filter(Boolean).map((s) => `하단: ${s}`));
    if (lines.join('\n').length > DESKTOP_LIMITS.text) return (error.textContent = '공문서 글이 너무 길어요. 조금 줄여 주세요.');
    if (inBody && !lines.length) return (error.textContent = '공문서에 들어갈 글을 하나 이상 써 주세요.');
    close();
    if (inBody) return onInsert([orgName ? `[공문: ${orgName}]` : '[공문]', ...lines.map((s) => `  ${s}`)]);
    onInsert([...(place.value === 'computer' ? ['[컴퓨터]'] : []), ...lines.map((s) => `  ${s}`)]);
  });
  const drawPlace = () => {
    fileRow.replaceChildren(...(place.value === 'body' ? [] : [field('파일 이름', name), field('아이콘 (그림 이름·이모지)', icon)]));
    fileRow.hidden = place.value === 'body';
  };
  place.addEventListener('change', drawPlace);
  drawPlace();
  const close = openSheet('공문서 만들기', () => [form]);
}
