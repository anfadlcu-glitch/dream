# 인터랙티브 소설 플랫폼 (1~3단계: 독자 엔진 + 작가 에디터 + 사이트)

선택지·분기·멀티엔딩이 되는 모바일 우선 웹소설 사이트예요.
작품 목록·로그인·발행은 무료 서버 **Supabase**를 써요. (설정 방법은 6번)

- 첫 화면(작품 목록): `index.html` (주소 그대로)
  - 위쪽 탭: 홈 · 1차 · 2차 · 드림 · 랭킹 · 탐색 (`index.html?tab=explore`처럼 주소로도 열려요)
  - 돋보기 = 검색, 깔때기 = 지뢰 태그·드림주 외모 묘사·형식·장르 거르기 (이 브라우저에만 저장)
  - 작품 줄 아래 ♡·리포스트·북마크는 로그인하면 누를 수 있어요 (1인 1번, 다시 누르면 취소)
  - 탐색: 제목을 가린 **첫 문장 블라인드 뽑기**, 독자 투표로 모이는 **여운 키워드** 모아 보기
- 작품 상세: `work.html?id=작품번호` (목록에서 작품을 누르면 여기로. 표지 색이 배경에 깔리고, 인터랙티브는 엔딩 수집 막대, 일반 연재는 회차 목록, 아래에 댓글)
- 읽는 중에
  - 아래로 읽으면 위쪽 바가 숨고, 화면을 탭하면 다시 나와요
  - 문장을 **길게 누르면** 인용 카드 이미지 (저장·공유)
  - 메뉴 → 「여기서 막혔어요」: 작가에게 장면 위치만 알림 (로그인 필요 없음)
  - 읽기 설정 → 「진동 끄기」: `[경고]` 시스템창의 짧은 진동을 끔
- 엔딩에서: 엔딩 카드 이미지, 여운 키워드(3개), 작가 링크, **응원 쪽지**(작가만 읽음, 보낸 사람은 익명)
- 작가는 `account.html`의 **응원 보관함**에서 쪽지와 막힘 제보를 봐요
- 작가 링크(https 주소 2개)·댓글 끄기는 에디터 「발행」 탭 → 「독자와 소통」에서
- 독자 화면: `read.html?id=작품번호` (서버 작품) / `read.html?story=sample` (파일 작품)
- 내 정보·로그인: `account.html`
- 작가 에디터: `editor.html` (쓰는 건 내 브라우저에 저장, 「발행」 탭에서 사이트에 올림)

- 샘플 작품: `stories/sample.json` (「비 오는 날의 메시지」, 엔딩 5개)
- 사이트를 돌리는 데 필요한 라이브러리 설치 없음. HTML + CSS + JavaScript만 사용
- **리뉴얼 설계도(누아르 디자인·텍스트 에디터·탐색 등): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**
- 타입 검사(선택): `npm install` 한 번 → `npm run typecheck`
  (데이터 모양은 `js/types.ts`에 적혀 있고, 맨 위에 `// @ts-check`가 있는 파일을 검사해요. 사이트 실행과는 상관없어요)

---

## 1. 내 컴퓨터에서 실행하기

[Node.js](https://nodejs.org) (LTS 버전)가 필요해요. 설치 후 터미널(윈도우는 "명령 프롬프트")에서:

```bash
cd dream
npm start
```

브라우저에서 **http://localhost:8080** (독자 화면), **http://localhost:8080/editor.html** (작가 에디터)을 열면 됩니다. 끌 때는 터미널에서 `Ctrl + C`.

> ❓ `index.html`을 더블클릭하면 왜 안 되나요?
> 브라우저 보안 규칙 때문에, 파일을 직접 열면 작품 JSON을 읽을 수 없어요. 꼭 `npm start`로 여세요.

**휴대폰으로 보기:** 개발 중에는 크롬에서 `F12` → 왼쪽 위 휴대폰 모양 아이콘(기기 툴바)을 누르면 휴대폰 화면처럼 볼 수 있어요.

## 2. 테스트 실행하기

```bash
npm test
```

마지막에 `# fail 0` 이 나오면 전부 통과예요. 엔진(조건, 변수, 조사, 이름 치환, 세이브, 발행 전 검사), 에디터 계산(원고 변환, 조건 드롭다운, 작품 저장)과 샘플 작품(모든 엔딩에 도달 가능한지)을 검사합니다.

## 3. 폴더 설명

```
index.html            첫 화면 (작품 목록·거르기)
read.html             독자 화면
account.html          로그인·가입·내 작품
editor.html           작가 에디터
css/tokens.css        ★ 디자인 토큰: 색·글꼴·여백·둥글기·그림자를 여기서만 정함 (작가 테마·분위기 포함)
css/fonts/pretendard/ Pretendard 글꼴 (무료, SIL OFL 라이선스 — LICENSE.txt)
css/reader.css        독자 화면 모양 (색은 tokens.css 변수만 씀)
css/platform.css      사이트 공통 꾸미기 (목록, 위쪽 바 …)
css/editor.css        에디터 꾸미기
js/engine/            ★ '두뇌' — 화면을 전혀 모르는 계산 코드 (테스트 가능)
  conditions.js       조건 판단 (호감도 50 이상? 폰 봤음?)
  state.js            변수 계산 (호감도 +5 등)
  player.js           진행 (다음 블록 찾기, 선택지 고르기)
  josa.js             한국어 조사 (은/는, 이/가 …)
  names.js            드림주 이름 치환
  story.js            작품 불러오기, schemaVersion 확인, 실수 찾기
  saves.js            세이브 3칸, 엔딩 도감
  check.js            발행 전 검사 (막다른 길, 도달 불가 엔딩 …)
  storage.js          안전한 저장소 (막히면 메모리에 저장)
js/reader/            '손발' — 화면 그리기
  main.js             시작점, 화면 흐름(타이틀→이름→읽기)
  renderer.js         블록을 하나씩 화면에 그림
  screens.js          타이틀, 이름 입력, 메뉴, 세이브, 엔딩 도감
  sfx.js              효과음 (메신저 토도독, 전화 목소리) — 소리 파일 없이 브라우저가 만들어요
  blocks/             블록 종류별 그리기 (지문, 대사, 메신저 …)
js/editor/            작가 에디터
  main.js             시작점, 탭 전환, 자동 저장, 미리보기
  model.js            장면·블록·캐릭터 추가/삭제 같은 데이터 도우미 (테스트 가능)
  rules.js            조건·효과 ↔ 드롭다운 줄 변환 (테스트 가능)
  convert.js          원고 붙여넣기 자동 변환 (테스트 가능)
  works.js            내 작품 목록 저장/불러오기 (테스트 가능)
  ui.js               입력칸·드롭다운 같은 작은 부품
  views/              탭별 화면 (장면, 캐릭터, 엔딩, 작품 정보, 변수, 검사, 발행, 백업 …)
js/platform/          사이트 기능 (서버와 연결)
  config.js           ★ Supabase 주소·공개 키, 사이트 이름
  api.js              서버와 이야기하는 함수 모음 (화면은 이것만 씀)
  catalog.js          분류·장르·이미지 출처·신고 사유 목록
  validate.js         닉네임·비밀번호·표지 검사, 발행할 데이터 만들기 (테스트 가능)
  inapp.js            인앱 브라우저(X, 카카오톡 …) 알아보기 (테스트 가능)
  header.js           위쪽 바, 인앱 브라우저 안내
  home-page.js        첫 화면 / account-page.js 내 정보 / reader-online.js 독자 화면의 서버 부분
js/vendor/            남이 만든 라이브러리 (Supabase 2.119.2, 고치지 마세요)
supabase/schema.sql   ★ 데이터베이스 설계 + 권한 규칙 (Supabase SQL Editor에 붙여 넣어 실행)
supabase/test/        권한 테스트용 (내 컴퓨터 PostgreSQL에서만 씀)
stories/              작품 JSON 파일 (예제)
tests/                테스트 코드
dev-server.js         내 컴퓨터용 미니 서버 (npm start)
netlify.toml          Netlify 배포 설정
```

**다른 작품 열기:** `stories/내작품.json`을 만들고 주소 뒤에 `?story=내작품`을 붙이세요.
예) `http://localhost:8080/read.html?story=내작품` (파일 이름은 영어·숫자·`-`·`_`만)

---

## 4. 작가 에디터 쓰는 법

`editor.html`을 열면 **내 작품** 목록이 나와요. 처음이라면 **샘플 작품으로 연습하기**를 눌러 보세요.

**새 작품 만들기**를 누르면 먼저 **장르**를 골라요: 📝 자유 / 💕 로맨스·드림 / 🔍 스릴러·추리 / 👻 호러 / 🗡 판타지 / ☕ 일상·학원.
고른 장르에 어울리는 블록이 「블록 추가」 메뉴에 **추천**으로 먼저 뜨고, 나머지는 「블록 모두 보기」를 누르면 나와요. 화면 연출 목록도 장르 추천이 ★로 맨 위에 와요. 장르는 「작품 정보」 탭에서 언제든 바꿀 수 있어요.

| 탭 | 하는 일 |
|---|---|
| **장면** | 장면을 고르고 블록을 위에서 아래로 쌓아요. 블록 사이의 `+`로 끼워 넣고, `↑ ↓`로 순서를 바꾸고, `✕`를 두 번 눌러 지워요. |
| **캐릭터** | 이름, 아바타 색, 메신저에 보이는 이름. **♥ 호감도 만들기**로 호감도 변수를 바로 만들 수 있어요. |
| **엔딩** | 엔딩 제목·종류·설명. 순서가 엔딩 도감 번호가 돼요. |
| **작품 정보** | 제목, 소개, 분류, 지뢰 태그, 테마, 소리 여부, 드림주 이름 칸. |
| **변수 (고급)** | 호감도 같은 숫자, "폰 봤음" 같은 예/아니오 기억. |
| **검사** | 발행 전에 막다른 길, 연결 안 된 장면, 갈 수 없는 엔딩을 찾아 줘요. **고치러 가기**를 누르면 그 장면으로 가요. |
| **백업** | 작품을 JSON 파일로 저장하거나 복사해요. |

- **자동 저장:** 고칠 때마다 이 브라우저에 저장돼요(위쪽에 "저장됨 ✓"). **다른 기기나 브라우저에서는 안 보여요.** 백업을 꼭 해 두세요.
- **조건·효과:** 블록 아래 **고급: 보이는 조건**, 선택지 아래 **호감도·기억 바꾸기**를 펼치면 드롭다운으로 만들 수 있어요.
  예) `만약 [하루 호감도] [50] [이상] 이면 보여요`, `[하루 호감도] [+ 더하기] [5]`
- **장면 이동 블록:** `만약 [하루 호감도] [50] [이상] 이면 → [고백 장면]`. 조건이 안 맞으면 건너뛰고 아래로 이어져요.
- **선택지의 가는 곳**에서 **+ 새 장면 만들기**를 고르면 장면이 바로 생기고 연결돼요.
- **원고 붙여넣기** (장면 탭): 써 둔 원고를 붙여 넣으면 블록으로 바꿔 줘요.
  - `"대사"` → 대사 블록 (줄 전체가 따옴표일 때. 말하는 사람은 나중에 골라 주세요)
  - `[카톡] 이름: 내용` → 메신저 (이름이 `나`면 드림주. 처음 보는 이름은 캐릭터를 새로 만들어요)
  - `[시스템] 내용` → 시스템창 / `[경고] 내용` → 붉은 경고창(휴대폰 진동, 읽기 설정에서 끌 수 있음)
  - 나머지 → 지문 (빈 줄로 문단 나눔)
- **미리보기:** 위쪽 **▶ 미리보기**에서 처음부터 / 특정 장면부터 / 변수 값을 정해 둔 상태로 시험해 볼 수 있어요. 세이브·엔딩 도감에는 기록되지 않아요.
- **불러오기:** 첫 화면의 **JSON 파일 불러오기** 또는 **JSON을 붙여 넣어 불러오기**. 같은 작품이 이미 있으면 덮어쓰지 않고 사본으로 만들어요.
- **독자 화면에 올리기:** 지금(서버 없음)은 백업한 JSON 파일을 `stories/` 폴더에 넣고 GitHub에 올리면 `?story=파일이름`으로 읽을 수 있어요. (3단계에서 업로드 기능이 생겨요)

---

## 5. 작품 JSON 작성법

> 💡 JSON 규칙: 글자는 `"큰따옴표"`로 감싸고, 항목 사이엔 쉼표 `,`, 마지막 항목 뒤엔 쉼표 없음.
> 틀리면 사이트에 "작품 파일에 문제가 있어요"가 떠요. [jsonlint.com](https://jsonlint.com)에 붙여 넣으면 어디가 틀렸는지 알려 줘요.
> 작은 실수(없는 장면으로 가는 선택지 등)는 브라우저 개발자 도구(`F12` → Console)에 `[작품 검사]`로 표시돼요.

### 전체 모양

```jsonc
{
  "schemaVersion": 7,          // 지금 버전은 7 (1~6으로 쓴 예전 작품도 자동 변환돼서 열려요)
  "meta": { ... },             // 작품 정보
  "reader": { "fields": {...} },// 드림주 이름 칸
  "characters": { ... },       // 등장인물
  "variables": { ... },        // 호감도, 기억(flag)
  "start": "intro",            // 첫 장면 id
  "scenes": { ... },           // 장면들
  "endings": { ... }           // 엔딩 목록 (도감에 나오는 순서)
}
```

### meta (작품 정보)

```json
"meta": {
  "id": "rainy-message",
  "title": "비 오는 날의 메시지",
  "author": "샘플 작가",
  "summary": "한두 줄 소개",
  "category": "original",
  "warnings": ["짝사랑"],
  "hasSound": false,
  "theme": "default"
}
```
- `id`: 세이브가 작품별로 따로 저장되는 이름표 (영어·숫자·`-`·`_`). **한 번 정하면 바꾸지 마세요.** 바꾸면 독자의 세이브가 안 보여요.
- `category`: `original`(1차) / `fanfic`(2차) / `dream`(드림)
- `warnings`: 지뢰 태그. 타이틀에 ⚠ 표시
- `fandom`: (선택) 원작 이름. `category`가 `fanfic`(2차)이나 `dream`(드림)일 때만 쓰여요. 50자까지
- `hasSound`: 소리가 있는 작품이면 `true` → 시작 전에 안내창
- `theme`: 정해진 테마 12개 중 하나 (아래 「3버전에서 새로 생긴 블록」 참고)

### reader (드림주 이름 칸)

```json
"reader": {
  "fields": {
    "성":   { "label": "성",   "default": "한" },
    "이름": { "label": "이름", "default": "여름" },
    "애칭": { "label": "애칭", "default": "름이" }
  },
  "preview": "\"{애칭:아}, 같이 가자.\" 하루는 {이름:을} 데리러 왔다."
}
```
이름 칸이 하나도 없으면 이름 입력 화면 없이 바로 시작해요(일반 글).

### 본문에 이름 넣기 (자리표시자)

| 이렇게 쓰면 | 결과 (이름=여름) | 결과 (이름=하루) |
|---|---|---|
| `{이름}` | 여름 | 하루 |
| `{성}{이름}` | 한여름 | 한하루 |
| `{이름:은}` 또는 `{이름:는}` | 여름은 | 하루는 |
| `{이름:이}` 또는 `{이름:가}` | 여름이 | 하루가 |
| `{이름:을}` / `{이름:를}` | 여름을 | 하루를 |
| `{이름:과}` / `{이름:와}` | 여름과 | 하루와 |
| `{이름:아}` / `{이름:야}` | 여름아 | 하루야 |
| `{이름:이랑}` / `{이름:랑}` | 여름이랑 | 하루랑 |
| `{이름:으로}` / `{이름:로}` | 여름으로 | 하루로 |
| `{이름:으로는}` / `{이름:로는}` | 여름으로는 | 하루로는 |
| `{이름:이에요}` / `{이름:예요}` | 여름이에요 | 하루예요 |
| `{이름:이나}` / `{이름:나}` | 여름이나 | 하루나 |
| `{이름:이라고}` / `{이름:라고}` | 여름이라고 | 하루라고 |

- **ㄹ받침 예외:** 하늘 → `{이름:으로}` = **하늘로** (자동 처리)
- 영어 이름처럼 받침을 알 수 없으면 `은(는)`, `(으)로`처럼 둘 다 보여 줘요.
- `{$변수이름}` → 변수 값. 예) `"하루 호감도: {$haru_love}"`

### characters (등장인물)

```json
"characters": {
  "haru": { "name": "윤하루", "messengerName": "윤하루", "color": "#4C7BE5" }
}
```
- `haru` 같은 영어 id로 본문에서 불러요. `color`는 `#`로 시작하는 색 코드.
- 대사에서 `"character": "me"` 를 쓰면 드림주(독자)의 대사예요.

### variables (변수)

```json
"variables": {
  "haru_love": { "type": "number", "label": "하루 호감도", "character": "haru", "initial": 0, "min": 0, "max": 100 },
  "courage":   { "type": "number", "label": "용기", "initial": 0, "hidden": true },
  "saw_phone": { "type": "flag",   "label": "폰 봤음", "initial": false }
}
```
- `number`: 숫자(호감도 등). `character`를 적으면 바뀔 때 "윤하루 ♥ +5"가 떠요.
- `hidden: true`: 바뀌어도 표시 안 함 (숨은 수치)
- `flag`: 예/아니오 기억 (`true`/`false`)

### scenes (장면)과 블록

```json
"scenes": {
  "intro": {
    "title": "1. 비",
    "blocks": [ 블록, 블록, ... ],
    "next": "gate"
  }
}
```
- 블록은 위에서부터 하나씩, 독자가 화면을 탭할 때마다 나와요.
- 장면 끝까지 갔는데 선택지가 없으면 `next` 장면으로 넘어가요.
- `next`도 엔딩도 없으면 "이야기가 여기서 끊겼어요"가 떠요(막다른 길).

**블록 종류**

```jsonc
// 지문 (\n 은 줄바꿈)
{ "type": "narration", "text": "창밖으로 비가 내렸다.\n우산은 없다." }

// 대사
{ "type": "dialogue", "character": "haru", "text": "{이름:아}, 가자." }

// 선택지
{ "type": "choice", "prompt": "어떻게 할까?", "options": [
  { "text": "폰을 본다", "goto": "read_phone", "effects": [{ "set": "saw_phone", "value": true }] },
  { "text": "고맙다고 한다", "effects": [{ "add": "haru_love", "value": 5 }] },
  { "text": "고백한다", "goto": "confess", "if": { "var": "haru_love", "op": ">=", "value": 50 } }
]}
//   goto 가 없으면 같은 장면의 다음 블록으로 이어져요.

// 메신저 (from: 캐릭터 id 또는 "me")
{ "type": "messenger", "room": "윤하루", "messages": [
  { "from": "haru", "text": "어디야", "time": "오후 3:41" },
  { "from": "me", "text": "집" },
  { "from": "haru", "text": "…", "delay": 2500 }
]}
//   상대 메시지 전에는 "입력 중…"이 떠요. delay = 기다리는 시간(1000 = 1초)
//   내 메시지 옆 노란 "1"은 상대가 답장하면 사라져요. 마지막이 내 메시지면 1이 남아요(읽씹 연출).

// 시스템창 (style: status 상태창 / alert 알림 / quest 퀘스트 / warning 경고)
{ "type": "system", "style": "status", "title": "상태창", "text": "호감도: {$haru_love}" }
//   모양(skin)과 색(tint)도 고를 수 있어요 (둘 다 빼면 영롱한 유리 + 테마 색)
//   skin: glass 영롱한 유리 / game 게임 시스템 / pixel 레트로 RPG / note 쪽지 / memo 메모지 / hologram 홀로그램 / card 깔끔한 카드 / scroll 두루마리
//   tint: lavender 라벤더 / pink 분홍 / mint 민트 / sky 하늘 / peach 복숭아 / lemon 레몬 / red 빨강 / mono 무채색
{ "type": "system", "style": "quest", "skin": "memo", "tint": "pink", "title": "오늘의 할 일", "text": "열쇠 찾기" }

// 장면 이동 (조건이 맞으면 그 장면으로, 아니면 건너뜀)
{ "type": "goto", "scene": "confess", "if": { "var": "haru_love", "op": ">=", "value": 50 } }

// 엔딩 (endings 에 있는 id)
{ "type": "ending", "endingId": "true_end" }
```

**effects (선택하면 바뀌는 것)**
- `{ "add": "haru_love", "value": 5 }` 더하기 (빼기는 `-5`)
- `{ "set": "haru_love", "value": 30 }` 그 값으로 바꾸기
- `{ "set": "saw_phone", "value": true }` 기억 켜기

### 조건 (if) — 어떤 블록에도, 어떤 선택지에도 붙일 수 있어요

| 조건 | 뜻 |
|---|---|
| `{ "flag": "saw_phone" }` | 폰을 봤으면 |
| `{ "flag": "saw_phone", "value": false }` | 폰을 안 봤으면 |
| `{ "var": "haru_love", "op": ">=", "value": 50 }` | 호감도 50 이상이면 |
| `{ "all": [조건, 조건] }` | 모두 맞으면 (그리고) |
| `{ "any": [조건, 조건] }` | 하나라도 맞으면 (또는) |
| `{ "not": 조건 }` | 반대 |

`op` 종류: `>=` 이상, `<=` 이하, `>` 초과, `<` 미만, `==` 같음, `!=` 다름

**팁:** 같은 자리에 조건이 다른 엔딩 블록을 여러 개 두면, 조건이 맞는 첫 번째 엔딩으로 끝나요. (샘플의 `run` 장면 참고)

### 3버전에서 새로 생긴 블록 (`schemaVersion: 3`)

예제: `stories/showcase.json` (「연출 견본집」, 주소 `read.html?story=showcase`)

**SNS 게시글** — 특정 서비스가 아닌 '일반 SNS' 모양
```json
{ "type": "sns", "from": "jin", "name": "서진 (학생회)", "handle": "@seojin", "time": "오전 7:42",
  "text": "오늘 옥상 출입 금지입니다.", "likes": 128, "reposts": 31,
  "replies": [{ "from": "me", "text": "{이름:도} 궁금해요!" }] }
```
`name`을 비우면 캐릭터 이름을 써요. `from`에 `"me"`를 쓰면 드림주예요.

**전화** — 독자가 「받기」를 눌러야 이어져요
```json
{ "type": "call", "from": "haru",
  "lines": [{ "from": "haru", "text": "여보세요?" }, { "from": "me", "text": "응" }],
  "decline": { "goto": "missed", "effects": [{ "add": "haru_love", "value": -5 }] } }
```
`decline`을 쓰면 「거절」 버튼이 생겨요. 거절하면 `effects`가 적용되고 `goto` 장면으로 가요. (둘 다 생략 가능)

**편지·일기·쪽지**
```json
{ "type": "letter", "style": "letter", "title": "{이름}에게", "date": "6월 12일",
  "text": "고마웠어.", "sign": "— 하루", "folded": true }
```
`style`: `letter`(편지) / `diary`(일기, 줄 노트) / `memo`(노란 쪽지). `folded: true`면 「펼쳐 보기」를 눌러야 보여요.

**화면 연출**
```json
{ "type": "effect", "effect": "shake" }
{ "type": "effect", "effect": "bigtext", "text": "쾅!" }
```
`effect` 종류 (16가지)
- 기본: `shake`(흔들림) `flash`(하얗게 번쩍) `flash-red`(빨갛게 번쩍) `blackout`(암전) `bigtext`(큰 글씨) `vibrate`(진동)
- 날씨·입자 (몇 초 동안 화면 위로 떨어져요): `rain`(비) `snow`(눈) `petals`(꽃잎) `hearts`(하트) `sparkle`(반짝임)
- 화면 효과: `glitch`(지직) `zoom`(쿵 확대) `whiteout`(하얘짐) `heartbeat`(두근, 빨간 테두리) `dizzy`(어지러움)

→ 독자가 「연출 효과 끄기」를 켜면 큰 글씨만 조용히 보이고 나머지는 나오지 않아요. 번쩍임·지직·두근이 있으면 지뢰 태그에 적어 주세요.

**분위기** — 여기부터 배경·글자색이 천천히 바뀌어요 (장면이 바뀌면 원래대로)
```json
{ "type": "mood", "mood": "night" }
```
`mood`: `night`(밤) `dusk`(노을) `rain`(비 오는 날) `memory`(회상, 빛바랜 사진) `danger`(위험, 붉은 어둠) `dreamy`(꿈결) `none`(원래대로)

**휴대폰 알림** — 화면 위에서 알림이 잠깐 내려오고, 글 사이에 알림 카드가 남아요
```json
{ "type": "notify", "app": "메시지", "from": "haru", "time": "오전 7:42", "text": "음악실에서 보자." }
```
`app`: 메시지·전화·메일·일정·알람·뉴스·SNS·은행·날씨 (아이콘이 바뀌어요). `title`을 비우면 보낸 사람 이름이 제목이에요.

**장면 나눔**
```json
{ "type": "break", "style": "time", "text": "3시간 후" }
{ "type": "break", "style": "chapter", "label": "CHAPTER 2", "text": "비 오는 아침" }
```
`style`: `line`(구분선) / `dots`(· · ·) / `time`(— 시간 흐름 —) / `chapter`(큰 챕터 제목)

**정답 입력** — 독자가 답을 써서 맞혀야 넘어가요 (방탈출·비밀번호)
```json
{ "type": "input", "prompt": "자물쇠 비밀번호는?", "placeholder": "숫자 4자리",
  "answers": ["0612", "6월12일"], "hint": "일기장 날짜",
  "correct": { "goto": "s5", "effects": [{ "add": "haru_love", "value": 5 }] },
  "wrong": { "goto": "fail" } }
```
- 정답은 여러 개 쓸 수 있고, 띄어쓰기·대소문자는 무시해요. (`06 12`도 정답)
- `wrong`이 없으면 맞힐 때까지 다시 입력하고, 3번 틀리면 `hint`를 보여 줘요.
- `wrong`이 있으면 한 번 틀리는 순간 그쪽으로 가요.

**시간 제한 선택지** — 선택지 블록에 `timeLimit`(3~60초)을 붙여요
```json
{ "type": "choice", "timeLimit": 8, "timeoutOption": 1, "options": [ ... ] }
```
시간이 다 되면 `timeoutOption`번(0부터 셈) 선택지가 저절로 골라져요. 비우면 맨 아래 선택지예요.
→ 독자가 「시간 제한 끄기」나 「연출 효과 끄기」를 켜면 제한 없이 기다려 줘요.

**대사 종류** — 대사 블록에 `kind`를 붙여요
`say`(보통, 생략 가능) / `thought`(💭 속마음, 점선 구름) / `shout`(❗ 외침, 크고 굵게) / `whisper`(🤫 속삭임, 작고 흐리게)

**글 꾸미기** — 지문(`narration`)과 대사(`dialogue`)에 `format`을 붙여요. 정해진 값만 돼요 (그 밖의 값은 무시)
```json
{ "type": "narration", "text": "쾅—!", "format": { "bold": true, "size": "large", "align": "center", "tone": "red" } }
```
- `bold`, `italic`: `true`
- `size`: `small` / `large` / `xlarge`
- `align`: `center` / `right`
- `tone`: `red` / `blue` / `gold` / `gray` / `accent`(테마색)
- `anim`(글자 움직임): `typewriter`(한 글자씩 타자기) / `tremble`(떨림) / `glow`(빛남) / `blur`(흐릿하게 나타남)

**테마** (`meta.theme`): `default`(기본) `midnight`(한밤) `paper`(종이) `spring`(봄) `ocean`(바다) `antique`(고서) `neon`(네온) `mono`(흑백) `forest`(숲) `sunset`(노을) `horror`(공포) `dreamy`(몽환) — 모두 12개

**독자 글자 설정:** 독자는 메뉴(☰) → 「읽기 설정」에서 글자 크기·줄 간격·글꼴(고딕/명조)과 「시간 제한 끄기」를 바꿀 수 있어요. 작가가 정하는 게 아니에요.

### 4버전에서 새로 생긴 것 (`schemaVersion: 4`) — 장르별 블록

예제: `stories/thriller.json` (스릴러 견본 「사라진 반장」, 주소 `read.html?story=thriller`)

**장르** (`meta.genre`): `free`(자유) `romance`(로맨스·드림) `thriller`(스릴러·추리) `horror`(호러) `fantasy`(판타지) `daily`(일상·학원)
→ 에디터에서 추천 블록을 고르는 데만 쓰여요. 독자 화면은 똑같아요. (드림·1차·2차는 따로 있는 「분류」예요)

| 블록 | 하는 일 | 어울리는 장르 |
|---|---|---|
| 🔍 `item` 단서·아이템 | 단서·아이템·추억·업적을 얻는 카드. 독자 메뉴 **📒 수첩**에 모여요 | 스릴러·판타지·로맨스 |
| 🔦 `investigate` 조사하기 | 여러 곳을 눌러 조사. 모두 조사해야 넘어가요 | 스릴러·호러 |
| 📰 `document` 문서 | 뉴스·수사 보고서·진술서·공고문. `[[가릴 말]]`은 검은 줄 ███ | 스릴러·판타지 |
| 📹 `cctv` CCTV | 흑백 노이즈 화면 + 녹화 시각 | 스릴러·호러 |
| ⏳ `countdown` 카운트다운 | 큰 빨간 디지털 시계 (1초씩 줄어들게 할 수 있음) | 스릴러·호러 |
| 🪪 `profile` 프로필 카드 | 캐릭터 소개, 용의자 파일 | 전부 |
| 📊 `gauge` 게이지 | 숫자 변수를 하트·막대로 (호감도·체력·정신력) | 로맨스·판타지·호러 |
| 📅 `calendar` 달력 | 날짜·요일·날씨 한 장 | 일상·로맨스 |
| 📍 `location` 장소 | 장소·시간 표시 | 전부 |
| 🔎 `search` 검색 화면 | 검색어가 입력되고 결과가 나와요 | 일상·스릴러 |
| 🎲 `dice` 주사위 | 정한 확률로 성공/실패 갈림길 | 판타지 |
| 👆 `qte` 연타 | 정한 시간 안에 버튼을 여러 번 누르면 성공 | 스릴러·호러 |

```json
{ "type": "item", "kind": "clue", "name": "피 묻은 손수건", "text": "설명", "effects": [{ "set": "found", "value": true }] }
{ "type": "investigate", "prompt": "방을 조사하자", "spots": [{ "name": "책상", "text": "서랍이 잠겨 있다." }] }
{ "type": "document", "style": "report", "title": "사건 보고서", "byline": "작성자", "text": "범인은 [[김OO]]이다." }
{ "type": "cctv", "camera": "CAM 03 · 주차장", "time": "23:41:07", "text": "누군가 지나간다." }
{ "type": "countdown", "label": "폭발까지", "time": "00:10:00", "ticking": true }
{ "type": "profile", "character": "haru", "tag": "용의자 1", "rows": [{ "label": "나이", "value": "17" }], "text": "메모" }
{ "type": "gauge", "var": "haru_love", "style": "heart", "max": 100 }
{ "type": "calendar", "date": "6월 12일", "weekday": "수", "weather": "☂", "text": "D-100" }
{ "type": "location", "place": "폐병원 3층", "time": "오후 11:42" }
{ "type": "search", "query": "한빛고 괴담", "results": [{ "title": "제목", "text": "내용" }] }
{ "type": "dice", "chance": 60, "success": { "text": "성공!", "goto": "s5" }, "fail": { "text": "실패…", "effects": [] } }
{ "type": "qte", "prompt": "붙잡아!", "taps": 12, "time": 5, "success": {}, "fail": { "goto": "bad" } }
```
- `item.kind`: `clue`(단서) `item`(아이템) `memory`(추억) `achievement`(업적). 같은 이름은 수첩에 한 번만 들어가요.
- `document.style`: `news` / `report` / `testimony` / `notice`
- `gauge.style`: `heart`(하트 5칸) / `bar`(막대) / `danger`(빨간 막대)
- `dice.chance`: 1~99(%). `qte.taps`: 3~30번, `qte.time`: 2~15초. 범위를 벗어나면 자동으로 맞춰요.
- 연타는 독자가 「시간 제한 끄기」나 「연출 효과 끄기」를 켜면 시간 제한 없이 횟수만 채우면 돼요.

**연출 10종 추가 (모두 26가지):** `leaves`(낙엽) `fireflies`(반딧불) `confetti`(꽃가루) `drip`(핏방울) `static`(TV 노이즈) `siren`(사이렌 빨강·파랑) `spotlight`(손전등) `crack`(금 가는 화면) `blush`(설렘 분홍빛) `bloom`(눈부심)
→ 사이렌·노이즈·핏방울은 지뢰 태그에 적어 주세요.

**분위기 3종 추가:** `cold`(차가움) `fog`(안개) `warm`(따뜻함)

### 5버전에서 새로 생긴 것 (`schemaVersion: 5`)

예제: `stories/romance.json` (로맨스 견본 「여름의 끝에서」, 주소 `read.html?story=romance`)

| 블록 | 하는 일 |
|---|---|
| 🃏 `random` 운명 뽑기 | 뒤집힌 카드를 뽑으면 무게(`weight`)에 비례해서 결과가 정해져요. 결과마다 가는 곳·변수 바꾸기 |
| 📧 `email` 메일 | 보낸 사람·제목·본문·첨부 |
| 🎙 `voice` 음성 메시지 | ▶를 누르면 파형이 움직이고 받아쓰기 글이 나와요 (소리 없음) |
| 🎵 `music` 노래 재생 | 제목·가수·가사 몇 줄 (소리 없음) |
| 📸 `photo` 사진 | 이모지로 만드는 폴라로이드·필름 사진 |
| 🧾 `receipt` 영수증·티켓 | 항목·값 목록 |
| 🕰 `timeline` 타임라인 | 시간 순서 사건 기록 |
| 🗳 `poll` 투표 | 작가가 정한 퍼센트로 막대가 차오르는 투표 결과 |
| ❝ `quote` 인용구 | 장 시작 글귀, 낙서, 예언 |

```json
{ "type": "random", "prompt": "운세 카드를 뽑자", "options": [{ "text": "대길", "weight": 2, "goto": "lucky" }, { "text": "흉", "weight": 1 }] }
{ "type": "email", "from": "학생회", "to": "{이름}", "subject": "제목", "time": "오후 2:10", "text": "본문", "attach": "사진.jpg" }
{ "type": "voice", "from": "haru", "length": "0:09", "text": "보고 싶어서." }
{ "type": "music", "title": "노래 제목", "artist": "가수", "lines": ["가사 한 줄", "두 번째 줄"] }
{ "type": "photo", "style": "polaroid", "scene": "🌊🏖🍉", "caption": "작년 여름", "date": "'23 8 15" }
{ "type": "receipt", "style": "ticket", "title": "영화 제목", "rows": [{ "label": "좌석", "value": "H7" }], "footer": "3관" }
{ "type": "timeline", "title": "그날 밤", "rows": [{ "label": "22:47", "value": "지하로 내려감" }] }
{ "type": "poll", "question": "누가 범인일까?", "options": [{ "text": "A", "percent": 70 }, { "text": "B", "percent": 30 }], "votes": "214표" }
{ "type": "quote", "text": "글귀", "source": "출처" }
```

**선택지 모양** — 선택지 블록에 `"style": "grid"`(2열 격자) 또는 `"card"`(큰 카드), 선택지마다 `"icon": "💕"`(이모지)를 붙일 수 있어요.
**키패드** — 정답 입력 블록에 `"style": "keypad"`를 쓰면 휴대폰 잠금 화면 같은 숫자 키패드가 나와요.
**대사 종류 추가:** `phone`(📞 전화 너머) `echo`(메아리·회상) `sing`(♪ 노래)
**글자 움직임 추가:** `wave`(물결) `rainbow`(무지개) `flicker`(깜빡임)
**연출 8종 추가 (모두 34가지):** `stars`(별똥별) `bubbles`(물방울) `ash`(불씨) `flicker`(전등 깜빡임) `quake`(지진) `ripple`(물결) `ink`(먹물 번짐) `rewind`(되감기)
**분위기 3종 추가:** `neon`(네온 밤거리) `snowy`(눈 오는 날) `deep`(심해)
**테마 4개 추가 (모두 16개):** `cherry`(벚꽃) `cyber`(사이버) `library`(도서관) `candy`(캔디)

**독자 기능**
- 메뉴 → 「읽기 설정」 → **자동 진행**(끄기/느리게/보통/빠르게): 탭하지 않아도 글이 넘어가요. 선택지에서는 멈춰요.
- **전에 고른 선택지 표시:** 다시 읽을 때 전에 고른 선택지에 「✓ 전에 골랐어요」가 보여요. (이 브라우저에만 저장)

**에디터:** 블록 오른쪽 위 `⧉` 단추로 블록을 바로 아래에 복제할 수 있어요.

### 6버전에서 새로 생긴 것 (`schemaVersion: 6`)

예제: `stories/phone.json` (휴대폰 견본 「새벽 1시 2분의 휴대폰」, 주소 `read.html?story=phone`)

**📱 가상 휴대폰 (`phone`)** — 아래에서 올라오는 화면 전체가 캐릭터의 휴대폰이 돼요.
잠금화면(비밀번호 키패드) → 홈 화면(앱 아이콘) → 앱 안 → 「스토리로 돌아가기」 순서예요.

```jsonc
{ "type": "phone",
  "intro": "휴대폰을 발견했다.",          // 글 사이에 남는 문장
  "time": "01:02", "date": "12월 5일 금요일",
  "wallpaper": "night",                    // night 밤하늘 / dusk 노을 / ocean 바다 / rose 장밋빛 / forest 숲 / mono 흑백
  "lock": { "code": "1205", "hint": "오늘 날짜" },   // 비우면 잠금 없음. 틀리면 흔들리고 힌트가 보여요
  "notification": { "app": "MESSAGE", "text": "수신인 불명: \"지금 당장 지하실로...\"" },
  "apps": [
    { "app": "messages", "badge": 2, "text": "수신인 불명: 지금 당장 지하실로...\n나: 누구세요?" },
    { "app": "notes", "text": "12월 5일의 기록\n[[지하실 열쇠는 서재 책상]]에 있다.",
      "memory": "지하실 열쇠의 위치",                       // 열면 「기억의 조각이 저장되었습니다!」 + 수첩에 들어감
      "effects": [{ "set": "memory_key", "value": true }] } // 열었을 때만 적용 (안 연 앱의 기억은 저장 안 됨)
  ] }
```

| 앱 (`app`) | 내용(`text`) 쓰는 법 — 한 줄에 하나 |
|---|---|
| `messages` 메시지 | `이름: 내용` (`나: 내용`은 내가 보낸 말) |
| `call` 전화 | `이름 · 시간 · 부재중` |
| `notes` 메모 | 첫 줄 = 제목, 나머지 = 내용. `[[강조]]`는 라벤더 형광펜 |
| `gallery` 사진 | 사진 설명 |
| `sns` SNS | `@아이디: 글` |
| `voice` 음성 메모 | `제목 \| 받아 적은 내용` (▶를 누르면 내용이 보여요) |

**🪟 화면 가운데 팝업 시스템창** — 시스템창에 `"display": "popup"`을 붙이면 화면이 어둡게 흐려지고 가운데에 창이 떠요.
안쪽 아래 버튼을 눌러야 넘어가고, 버튼마다 효과(기억 저장)와 가는 곳을 정할 수 있어요. 버튼이 없으면 [확인] 하나.

```json
{ "type": "system", "display": "popup", "style": "quest", "title": "의뢰가 도착했습니다", "text": "…",
  "buttons": [ { "text": "수락", "effects": [{ "set": "accepted", "value": true }] }, { "text": "거절", "goto": "refuse" } ] }
```

**독자 화면에 생긴 것**
- 위쪽 바 가운데에 **회차 진행도 바** (이번 장면을 얼마나 읽었는지)
- 드림주 이름이 들어간 자리(`{이름}`, `{이름:은}` …)에 **은은한 라벤더 밑줄** (지문·대사)
- 노래 블록(`music`)이 나오면 왼쪽 아래에 **BGM 배지**. 탭하면 음소거 표시가 켜지고 꺼져요
  (아직 작품에 실제 소리 파일을 넣는 기능은 없어서, 지금은 표시만 바뀌어요)

### 7버전에서 새로 생긴 것 (`schemaVersion: 7`) — 말하는 느낌

메신저(`messenger`)와 전화(`call`) 블록에 켜기/끄기 두 개가 생겼어요. 편집기에서는 체크칸으로 켜요 (새로 만드는 블록은 처음부터 켜져 있어요).

```json
{ "type": "call", "from": "haru", "typing": true, "sfx": true, "lines": [ ... ] }
```

| 칸 | 뜻 |
| --- | --- |
| `typing: true` | 말풍선이 "톡" 하고 떠오르고, 글자가 한 글자씩 써져요 (화면을 탭하면 바로 전부) |
| `sfx: true` | 효과음. 메신저는 글자가 써질 때 "토도독", 전화는 말할 때 "알랄랄라" 하는 목소리. 목소리 높이는 인물마다 달라요 |

- 전화 통화 대사는 **내 대사가 오른쪽**, 상대 대사가 왼쪽 말풍선으로 나와요.
- 소리 파일 없이 브라우저가 직접 소리를 만들어요(`js/reader/sfx.js`). 작가가 소리 파일 주소를 넣을 수는 없어요.
- 효과음을 켠 작품은 자동으로 "🔊 소리가 있는 작품"이 되고, 시작 전에 소리 안내가 떠요.
- 독자는 **읽기 설정 → 효과음 끄기**로 끌 수 있어요. "연출 효과 끄기"를 켜면 타이핑 없이 바로 나와요.
- 휴대폰이 무음 모드이거나 인앱 브라우저가 소리를 막으면 조용히 넘어가요 (오류 없음).

### endings (엔딩 목록)

```json
"endings": {
  "true_end": { "title": "맑게 갠 오후", "kind": "true", "description": "한 줄 설명" }
}
```
- `kind`: `true` / `happy` / `normal` / `bad` (카드 색이 달라져요)
- 적힌 순서대로 엔딩 도감에 번호가 매겨져요. 못 본 엔딩은 실루엣과 ???로 보여요.

---

## 6. 서버 설정하기 (Supabase + 카카오 로그인)

딱 한 번만 하면 돼요. 무료 요금제에서 카드 등록 없이 쓰면 **돈이 나가지 않아요.**

> 🔑 **키 이야기:** `js/platform/config.js`에는 **공개 키(`sb_publishable_…`)만** 넣어요. 누가 봐도 괜찮은 키예요 (권한 규칙이 데이터를 지켜요).
> `sb_secret_…` 이나 `service_role` 키는 **절대** 코드나 채팅에 넣지 마세요. 모든 권한을 무시하는 열쇠예요.

### 6-1. 데이터베이스 만들기

1. Supabase 대시보드 → 왼쪽 **SQL Editor** → **New query**
2. `supabase/schema.sql` 파일 내용을 전부 복사해서 붙여 넣고 **Run**
3. 아래쪽에 `Success. No rows returned`가 나오면 끝. (여러 번 실행해도 괜찮아요)
   - **`schema.sql`이 바뀌었을 때(새 기능이 생겼을 때)도 똑같이 전체를 다시 붙여 넣고 Run** 하면 돼요. 올라간 작품은 지워지지 않아요.
4. 왼쪽 **Table Editor**에 `profiles`, `works`, `reports` … 표가 생겼는지 확인

### 6-2. 카카오 개발자 설정

1. [developers.kakao.com](https://developers.kakao.com) → 로그인 → **내 애플리케이션 → 애플리케이션 추가하기** (앱 이름은 사이트 이름)
2. **앱 키**에서 **REST API 키**를 복사해 둠
3. **카카오 로그인** → **활성화 설정 ON**
4. **카카오 로그인 → Redirect URI**에 아래 주소를 등록
   `https://hfgnbuisjyfpkniythbo.supabase.co/auth/v1/callback`
5. **카카오 로그인 → 보안 → Client Secret** → 코드 생성 → 활성화 상태 **사용함**, 코드를 복사해 둠
6. **카카오 로그인 → 동의항목**: **닉네임**, **프로필 사진**을 "선택 동의"로
   - 사이트에는 카카오 닉네임을 보여 주지 않아요. Supabase가 요구해서 켜는 거예요.
7. **플랫폼 → Web**에 사이트 주소 등록 (예: `https://내사이트.netlify.app`, 내 컴퓨터는 `http://localhost:8080`)

### 6-3. Supabase에 카카오 연결

1. Supabase → **Authentication → Sign In / Providers → Kakao** → 켜기
2. **REST API Key**(Client ID)에 6-2의 REST API 키, **Client Secret Code**에 6-2의 Client Secret 붙여 넣기
3. **Allow users without an email**이 보이면 켜기 (이메일 없이 가입 허용)
4. **Authentication → URL Configuration**
   - **Site URL**: 사이트 주소 (예: `https://내사이트.netlify.app`)
   - **Redirect URLs**에 추가: `https://내사이트.netlify.app/account.html`, `http://localhost:8080/account.html`

> ❓ 카카오 로그인에서 **KOE205** 같은 에러가 나면: 카카오가 이메일 동의를 요구받은 거예요.
> 카카오 개발자 → **앱 설정 → 비즈니스**에서 "개인 개발자 비즈 앱"으로 전환한 뒤, 동의항목에서 **카카오계정(이메일)**을 "선택 동의"로 켜 주세요.
> ❓ **redirect_uri mismatch**: 6-2의 4번 주소가 한 글자도 틀리지 않았는지 확인하세요.

### 6-4. 관리하기 (대시보드에서)

- **신고로 가려진 작품 되살리기:** Table Editor → `works` → 그 줄의 `blinded`를 `false`로. (신고 5개가 쌓이면 자동으로 `true`가 돼요. 숫자는 `config.js`와 `schema.sql`의 `REPORT_BLIND_LIMIT` / `>= 5`)
- **신고 내용 보기:** Table Editor → `reports`
- **사용량 보기:** Settings → Usage (무료 한도: DB 500MB, 파일 1GB)
- **주의:** 무료 프로젝트는 **일주일 동안 아무도 안 쓰면 일시 정지**돼요. 대시보드에서 Restore를 누르면 다시 켜져요.

### 6-5. 권한 테스트 (선택)

`npm test`를 실행할 때 내 컴퓨터에 PostgreSQL이 있으면 `tests/db-permissions.test.js`가
"남의 작품 수정·삭제 불가", "비공개 작품 노출 불가" 같은 규칙 21가지를 진짜 데이터베이스로 확인해요.
PostgreSQL이 없으면 이 테스트만 건너뛰어요(skip).

---

## 7. 배포하기 (GitHub + Netlify, 무료)

1. 이 폴더를 GitHub 저장소에 올립니다. (이미 올라가 있다면 생략)
2. [netlify.com](https://www.netlify.com)에 GitHub 계정으로 가입/로그인
3. **Add new site → Import an existing project → GitHub** 선택
4. 저장소(`dream`)를 고르고, 설정은 그대로 둔 채 **Deploy** 클릭
   - Build command: 비워 둠 / Publish directory: `.` (`netlify.toml`에 이미 적혀 있어요)
5. 1분쯤 뒤 `https://무작위이름.netlify.app` 주소가 생겨요. **Site configuration → Change site name**에서 주소 앞부분을 바꿀 수 있어요.

이후로는 GitHub에 올릴 때마다 Netlify가 **자동으로 다시 배포**해요.

> ⚠ Netlify 주소가 정해지면 **6-3의 Site URL·Redirect URLs**와 **6-2의 7번(플랫폼 Web)**에 그 주소를 꼭 넣어 주세요. 안 넣으면 로그인 후 엉뚱한 곳으로 돌아가요.
> Supabase 프로젝트를 바꾸면 `js/platform/config.js`와 `netlify.toml`의 주소도 같이 바꿔야 해요.

---

## 8. 디자인 바꾸는 법 (디자인 토큰)

색·글꼴·여백·둥글기·그림자는 전부 **`css/tokens.css` 한 파일**에 변수로 모여 있어요.
다른 CSS는 `var(--color-text)`처럼 변수 이름만 씁니다.

| 바꾸고 싶은 것 | 고칠 변수 (tokens.css) |
|---|---|
| 배경색 (누아르 매트 블랙 #09090B) | `--color-bg` |
| 본문 글자색 / 보조 글자색 | `--color-text` / `--color-text-soft`·`-muted`·`-faint` (75·62·50% 흰색) |
| 1px 선 | `--color-border` (흰색 10%), 버튼 선 `--color-border-strong` |
| 목록 글자 크기 | `--text-list-title` 15px, `--text-small` 13px, `--text-meta` 11.5px |
| 썸네일 크기 / 표지 없을 때 색 | `--thumb-w`·`--thumb-h` (56×76) / `--color-thumb-dream`·`-fanfic`·`-original` |
| 좋아요 눌렀을 때 색 | `--color-like` |
| 카드(메신저·에디터 블록) | `--color-surface`, `--color-border` |
| 선택지 버튼(남색) | `--color-primary`, `--color-text-on-primary` |
| 특별(조건부) 선택지 | `--color-secondary-bg`, `--color-secondary-border`, 열쇠는 `--color-accent` |
| 시스템창 유리 느낌 | `--color-system-bg`, `--blur-system`, `--gradient-system-rim` |
| 에디터 블록 배지 | `--color-badge-narration` / `-messenger` / `-system` / `-choice` |
| 글꼴·줄간격 | `--font-sans`, `--line-height-body` |
| 둥글기·그림자 | `--radius-card`, `--radius-pill`, `--shadow-card` |

- 변수 이름은 **용도** 기준이에요. 그래서 나중에 다크 모드는 tokens.css에 값만 바꾼 묶음을 하나 더 넣으면 됩니다.
- 다른 CSS 파일에 `#fff` 같은 색 값을 직접 쓰면 `npm test`가 실패해요 (`tests/design-tokens.test.js`). 새 색이 필요하면 tokens.css에 이름을 붙여 추가하세요.
- 같은 테스트가 글자 대비(본문 7:1 이상, 보조 글자 4.5:1 이상)도 확인해요.
- 시스템창의 흐림 효과가 안 되는 인앱 브라우저에서는 연한 라벤더 단색으로 자동으로 바뀌어요.
- "움직임 줄이기"(휴대폰 설정 또는 메뉴의 「연출 효과 끄기」)를 켜면 시스템창 등장 움직임이 꺼져요.

## 9. 알아 두면 좋은 것

- **저장:** 세이브·엔딩 도감은 독자의 브라우저에 저장돼요. X(트위터) 인앱 브라우저처럼 저장이 막힌 곳에서는 타이틀에 안내가 뜨고, 창을 닫으면 사라질 수 있어요.
- **연출 효과 끄기:** 타이틀과 메뉴에 있어요. 켜면 메시지 시간차·흔들림 같은 움직임이 사라져요. 휴대폰의 "동작 줄이기" 설정도 처음에 자동으로 따라요.
- **첫 화면:** 제목·원작 검색, 분류 탭, 인기 태그(많이 쓰인 원작·장르), 새로운 순/많이 읽힌 순 정렬이 있어요.
  검색이나 원작을 고르면 주소에 `?q=` `?fandom=`이 붙어서, 그 주소를 그대로 X에 공유할 수 있어요. (예: `/?fandom=원작이름`)
- **원작:** 2차 창작·드림 작품은 에디터 「작품 정보」 탭에서 원작을 쓸 수 있어요. 같은 원작끼리 모아 볼 수 있어요.
- **로그인:** 읽기는 로그인 없이, 작품 올리기·신고만 로그인(카카오)이 필요해요. 만 14세 이상만 가입할 수 있어요.
- **인앱 브라우저:** X·카카오톡 안에서 열면 로그인이 막힐 수 있어서 "외부 브라우저로 열기" 안내가 떠요. 아이폰은 버튼으로 못 열어서 메뉴 안내만 보여요.
- **비공개 작품:** 주소 + 비밀번호를 아는 사람만 읽을 수 있어요. 비밀번호는 서버에 암호화(bcrypt)해서 저장해요.
- **엔딩 달성률:** "이 작품을 읽기 시작한 사람" 중 그 엔딩을 본 사람의 비율이에요. 브라우저마다 한 번씩 세요.
- **보안:** 작품 글은 항상 '글자'로만 표시돼요. JSON에 HTML이나 스크립트를 써도 실행되지 않아요.
- **버전:** `schemaVersion`이 더 높은(미래) 작품이나 모르는 블록 종류(예: 폰 화면)는 에러 없이 건너뛰어요.
