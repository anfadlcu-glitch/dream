# 인터랙티브 소설 플랫폼 (1단계: 독자 엔진)

선택지·분기·멀티엔딩이 되는 모바일 우선 웹소설 뷰어예요.
지금은 **서버 없이** 작품 JSON 파일 하나를 읽어서 보여 줍니다.

- 샘플 작품: `stories/sample.json` (「비 오는 날의 메시지」, 엔딩 5개)
- 라이브러리 설치 없음. HTML + CSS + JavaScript만 사용

---

## 1. 내 컴퓨터에서 실행하기

[Node.js](https://nodejs.org) (LTS 버전)가 필요해요. 설치 후 터미널(윈도우는 "명령 프롬프트")에서:

```bash
cd interactive-novel
npm start
```

브라우저에서 **http://localhost:8080** 을 열면 됩니다. 끌 때는 터미널에서 `Ctrl + C`.

> ❓ `index.html`을 더블클릭하면 왜 안 되나요?
> 브라우저 보안 규칙 때문에, 파일을 직접 열면 작품 JSON을 읽을 수 없어요. 꼭 `npm start`로 여세요.

**휴대폰으로 보기:** 개발 중에는 크롬에서 `F12` → 왼쪽 위 휴대폰 모양 아이콘(기기 툴바)을 누르면 휴대폰 화면처럼 볼 수 있어요.

## 2. 테스트 실행하기

```bash
npm test
```

마지막에 `# fail 0` 이 나오면 전부 통과예요. 엔진(조건, 변수, 조사, 이름 치환, 세이브)과 샘플 작품(모든 엔딩에 도달 가능한지)을 검사합니다.

## 3. 폴더 설명

```
index.html            독자 화면 (사이트의 첫 페이지)
css/reader.css        화면 꾸미기 + 테마(default, midnight)
js/engine/            ★ '두뇌' — 화면을 전혀 모르는 계산 코드 (테스트 가능)
  conditions.js       조건 판단 (호감도 50 이상? 폰 봤음?)
  state.js            변수 계산 (호감도 +5 등)
  player.js           진행 (다음 블록 찾기, 선택지 고르기)
  josa.js             한국어 조사 (은/는, 이/가 …)
  names.js            드림주 이름 치환
  story.js            작품 불러오기, schemaVersion 확인, 실수 찾기
  saves.js            세이브 3칸, 엔딩 도감
  storage.js          안전한 저장소 (막히면 메모리에 저장)
js/reader/            '손발' — 화면 그리기
  main.js             시작점, 화면 흐름(타이틀→이름→읽기)
  renderer.js         블록을 하나씩 화면에 그림
  screens.js          타이틀, 이름 입력, 메뉴, 세이브, 엔딩 도감
  blocks/             블록 종류별 그리기 (지문, 대사, 메신저 …)
stories/              작품 JSON 파일
tests/                테스트 코드
dev-server.js         내 컴퓨터용 미니 서버 (npm start)
netlify.toml          Netlify 배포 설정
```

**다른 작품 열기:** `stories/내작품.json`을 만들고 주소 뒤에 `?story=내작품`을 붙이세요.
예) `http://localhost:8080/?story=내작품` (파일 이름은 영어·숫자·`-`·`_`만)

---

## 4. 작품 JSON 작성법

> 💡 JSON 규칙: 글자는 `"큰따옴표"`로 감싸고, 항목 사이엔 쉼표 `,`, 마지막 항목 뒤엔 쉼표 없음.
> 틀리면 사이트에 "작품 파일에 문제가 있어요"가 떠요. [jsonlint.com](https://jsonlint.com)에 붙여 넣으면 어디가 틀렸는지 알려 줘요.
> 작은 실수(없는 장면으로 가는 선택지 등)는 브라우저 개발자 도구(`F12` → Console)에 `[작품 검사]`로 표시돼요.

### 전체 모양

```jsonc
{
  "schemaVersion": 1,          // 꼭 1로 쓰기 (나중에 기능이 늘면 자동 변환해 줌)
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
- `hasSound`: 소리가 있는 작품이면 `true` → 시작 전에 안내창
- `theme`: `default` 또는 `midnight` (정해진 테마만 가능)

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

### endings (엔딩 목록)

```json
"endings": {
  "true_end": { "title": "맑게 갠 오후", "kind": "true", "description": "한 줄 설명" }
}
```
- `kind`: `true` / `happy` / `normal` / `bad` (카드 색이 달라져요)
- 적힌 순서대로 엔딩 도감에 번호가 매겨져요. 못 본 엔딩은 실루엣과 ???로 보여요.

---

## 5. 배포하기 (GitHub + Netlify, 무료)

1. 이 폴더를 GitHub 저장소에 올립니다. (이미 올라가 있다면 생략)
2. [netlify.com](https://www.netlify.com)에 GitHub 계정으로 가입/로그인
3. **Add new site → Import an existing project → GitHub** 선택
4. 저장소(`interactive-novel`)를 고르고, 설정은 그대로 둔 채 **Deploy** 클릭
   - Build command: 비워 둠 / Publish directory: `.` (`netlify.toml`에 이미 적혀 있어요)
5. 1분쯤 뒤 `https://무작위이름.netlify.app` 주소가 생겨요. **Site configuration → Change site name**에서 주소 앞부분을 바꿀 수 있어요.

이후로는 GitHub에 올릴 때마다 Netlify가 **자동으로 다시 배포**해요.

---

## 6. 알아 두면 좋은 것

- **저장:** 세이브·엔딩 도감은 독자의 브라우저에 저장돼요. X(트위터) 인앱 브라우저처럼 저장이 막힌 곳에서는 타이틀에 안내가 뜨고, 창을 닫으면 사라질 수 있어요.
- **연출 효과 끄기:** 타이틀과 메뉴에 있어요. 켜면 메시지 시간차·흔들림 같은 움직임이 사라져요. 휴대폰의 "동작 줄이기" 설정도 처음에 자동으로 따라요.
- **보안:** 작품 글은 항상 '글자'로만 표시돼요. JSON에 HTML이나 스크립트를 써도 실행되지 않아요.
- **버전:** `schemaVersion`이 더 높은(미래) 작품이나 모르는 블록 종류(예: 폰 화면)는 에러 없이 건너뛰어요.
