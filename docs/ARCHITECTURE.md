# 통합 설계도 (누아르 아카이브 리뉴얼)

> "포스타입 대체"가 아니라 **인터랙티브 연출·분기 전문관**. 일반 소설 연재도 지원해요.
> 이 문서는 전체 그림이에요. 실제 작업은 아래 **진행 단계** 순서로, 단계마다 멈추고 확인받아요.

## 기술 원칙 (결정된 것)

| 항목 | 결정 |
| --- | --- |
| 코드 | 지금처럼 **순수 JavaScript(빌드 없음)** + `js/types.ts` 타입 설계도 + `npm run typecheck`로 검사 |
| 화면 전환 | Framer Motion 대신 브라우저 기본 **View Transitions**(지원 안 되면 그냥 바로 전환) |
| 대표색 | 라이브러리 없이 `<canvas>` (`js/platform/color.js`) |
| 에디터 | 기본은 **텍스트 에디터**(`js/editor/parser.js`). 예전 블록 에디터는 **"고급 연출" 모드**로 숨겨 둠 |
| 엔진 | 그대로 재사용. 텍스트 파서가 엔진이 읽는 작품 데이터(Story)를 만들어 줌 |
| 보안 | 작가 CSS/JS 입력 없음. 작가 글은 전부 `textContent`로만 화면에 씀 |
| 인앱 브라우저 | `100dvh`, safe-area, 저장소는 try/catch + 메모리 대체, BGM·효과음은 자동재생 없음 |

## 폴더 구조 (목표)

```
index.html        홈 피드 (홈·1차·2차·드림·랭킹·탐색 탭)        ← 2단계에서 새로
work.html         작품 상세 (대표색 배경, 형식별 하단)            ← 3단계에서 새로
read.html         읽기 뷰어
write.html        텍스트 에디터 (쓰기 / 바로 플레이)              ← 5단계에서 새로
editor.html       고급 연출 모드 (예전 블록 에디터)
account.html      로그인·내 정보·응원 보관함

css/
  tokens.css      색·글꼴·간격 값은 여기에만 (누아르: #09090B, 1px 선, rounded-sm)
  fonts/          SIL OFL 글꼴만: SUITE(기본) · Gowun Dodum(둥근) · Nanum Pen Script(메신저 손글씨) — 직접 올려서 씀, tests/fonts.test.js가 라이선스·이름 확인
  platform.css    홈·상세·계정 화면
  reader.css      읽기 뷰어
  write.css       텍스트 에디터                                  ← 5단계

js/
  types.ts        ★ 통합 데이터 모델 (작품 본문·플랫폼·브라우저 저장)
  engine/         '두뇌' — 화면 없이 테스트되는 규칙
    josa.js       ★ 조사 자동 (은/는·이/가·을/를·와/과·아/야, ㄹ받침 예외)
    names.js      {이름:은} 치환 + 밑줄 표식
    story.js      작품 검사·버전 변환 (지금 9버전: 종이 기믹)
    player.js     진행 (블록 → 선택 → 다음)
  editor/
    parser.js     ★ 텍스트 → 작품 데이터 (실시간, 줄 번호와 함께 문제 알려 줌)
    dream.js      ★ 드림주 일괄 치환 (ㅇㅇ/OOO → {이름} + 조사)
    write/        텍스트 에디터 화면 (툴바·인물 칩·타임머신)    ← 5단계
    views/        고급 연출 모드 (예전 블록 에디터)
  platform/
    color.js      ★ 대표색 추출 → 어두운 누아르 톤
    api.js        서버(Supabase) 연결 — 화면 코드는 이 파일만 부름
  reader/         읽기 화면 그리기
supabase/schema.sql   서버 표·권한 규칙
tests/                node --test
```
★ = 1단계에서 만든 것

## 데이터는 어디에 저장하나

| 브라우저(localStorage, 서버비 0원) | 서버(Supabase) |
| --- | --- |
| 세이브 슬롯 3칸 + 자동 저장(`auto:작품ID`, 이어 읽기), 엔딩 도감 도장, 읽은 기록 | 작품 정보·본문, 회차 |
| 에디터 자동 백업 + 타임머신 5개 | 좋아요·북마크·리포스트·조회수 (로그인 필요, 1인 1회) |
| 읽기 설정(글자 크기·효과음·진동) | 댓글 (작가가 끌 수 있음) |
| 지뢰 필터·외모 묘사 필터 | 여운 키워드 투표 (정해진 목록에서만) |
| | 비공개 응원 쪽지 (**작가 본인만** 읽기) |
| | 오류/끊김 제보 (장면 ID만, 작가 본인만 읽기) |

새로 생길 서버 표: `likes`, `bookmarks`, `reposts`, `comments`, `afterglow_votes`, `cheer_notes`, `stuck_reports`.
권한 규칙(RLS)은 지금처럼 **남의 작품 수정·삭제 불가, 비공개 작품 노출 불가**를 지키고, 응원 쪽지·제보는
"쓰기는 누구나(익명 가능), 읽기는 그 작품 작가만"으로 만들고 테스트로 확인해요.
→ 표가 추가되는 단계에서 `supabase/schema.sql`을 SQL Editor에서 다시 실행해야 해요 (그때 안내).

## 텍스트 에디터 문법 (parser.js)

| 쓰는 법 | 결과 |
| --- | --- |
| `# 장면이름` | 새 장면 |
| 그냥 쓴 줄 | 지문 (빈 줄로 문단 나눔) |
| `@은우: 대사` / `@나: 대사` | 카톡 말풍선 (나는 오른쪽). 붙어 있는 `@`줄은 한 대화방 |
| `[카톡]` / `[메신저]` | 다음 `@`줄부터 새 대화방 (기본 모양) |
| `[카톡: 은우, 초록, 손글씨, 하늘 배경, 큰 글씨, 1 숨김, 시간 보임, 프로필 숨김]` | 방 이름 + 방마다 꾸미기. 낱말은 순서 상관없음, 모르는 첫 낱말 = 방 이름 (`방: 초록`처럼 써도 됨). 데이터는 `block.look` = 정해진 값만 (story.js `MESSENGER_LOOK`) |
| `@나: 자?(3초 뒤 읽음)` | 이 말풍선 옆 1이 다 보낸 뒤 3초 후 사라짐 (내 말풍선만, 최대 600초) → `message.readAfter` |
| `[느림]` `[빠름]` `[망설임]` | 다음 말풍선 속도 / 썼다 지웠다 `...` 1.2초 |
| `[2.5초 뒤]` | 다음 말풍선이 앞 말풍선에서 2.5초 뒤에 도착 (0.1~60초) |
| `[01.19 · 좋아요 122 · 2초 뒤 · 회색] 소속 · 닉: 댓글` / `> 다음 줄` | 게시판 댓글 설정(날짜·좋아요·대기·소속 회색) / 바로 위 댓글에 줄 바꿔 잇기. 모양 `블라인드` = 직장인형 |
| `[링크: 추리하러 가기 \| mystery.html?case=043]` | 우리 사이트 안 페이지로 가는 단추. 주소는 story.js `sitePageLink`가 거름 (https·다른 사이트·폴더 경로 거절). 게임 페이지(`mystery.html`, `desk.html`)는 같은 사이트에서 왔으면 '작품으로'(뒤로 가기) 단추 |
| `[다음 날]` `[날짜: 3월 2일]` | 대화창 가운데 양옆 실선 구분선 |
| `[멈춤]` | 0.8초 쉼 |
| `[시스템] 내용` / `[시스템: 제목] 내용` | 화면 정중앙 시스템창, 바로 아래 `?` 줄은 창 안 버튼 |
| `[경고] 내용` / `[경고: 제목] 내용` | 붉은 경고 시스템창 + 짧은 진동 (독자가 끌 수 있음) |
| `[폰: 1205]` + 들여쓴 `메모: …` `기억: …` `힌트: …` `알림: …` | 가상 휴대폰 |
| `[폴더폰: 0417]` + 같은 줄 (`문자:` `사진:` `메모:` … `시간:` `날짜:`) | 가상 휴대폰 model 'flip' (reader/blocks/flip-phone.js). 닫힌 채 올라와 탭하면 덮개가 열리고, 방향키·확인·소프트키·통화·종료·C·숫자키로 대기화면 → 잠금(숫자키) → 메뉴(같은 종류 앱은 하나로) → 문자함·통화목록·메모장·앨범·음성녹음. 키 누를 때 다이얼 음(sfx keyBeep). 앱 줄 아래 이름 없는 줄은 그 앱 내용에 이어짐 |
| `[컴퓨터: 비밀번호]` + 들여쓴 `메모 일기.txt: …`(종류 낱말 + 파일 이름) · `아이콘:` `기억:` `암호:` `암호힌트:` · `사용자:` `배경:` `힌트:` | 가상 컴퓨터(desktop). 파일 종류 = 메모(메모장 창)·공문(공문서: 수신/경유/제목·아래·표: a | b·그림: img-…·붙임·발행(직인)·하단)·사진·폴더·녹음·메일·채팅·인터넷·휴지통. 아이콘 없으면 이름 확장자(.pdf 📕 .jpg 🖼️). 공문서는 글쓰기 「공문서 파일 만들기」 창(표 +행/+열, 그림 고르기)으로도 만듦, 아래 줄은 그 파일 내용으로 이어짐. 아이콘은 그림 이름이나 이모지 하나만 (engine/desktop.js `desktopIcon`). 기억은 연 파일 것만 (player `memoryHolders`) |
| `[메모장: 일기.txt] 글` / `[공문: 기관명] 글` (+ 들여쓴 줄) | 글꾸미기 문단 모양 notepad / official (`[글꾸미기: 메모장 파일]` `[글꾸미기: 공문서]`와 같음). 들여쓴 다음 줄은 같은 문단으로 이어지고 한 번에 보여요. 메모장 제목은 narration.docTitle → data-doc-title → CSS attr(). 공문서 문단은 가상 컴퓨터 공문서와 같은 렌더러(desktop.js officialDoc: 수신/경유/제목·아래·표·그림·붙임·발행 직인·하단), 글쓰기 「공문서 만들기」 창에서 '본문에 바로'로 넣음 |
| `[효과글자: 쾅!! \| 먹붓 \| 크게] 문장` | effect 블록 { effect:'sfxword', text, word:{ font, size, spot, tilt, shake, bend, color, solo } } (기본값은 안 적음, `engine/sfx-word.js`). solo = 문장 없이 혼자 → 탭 한 번. renderer의 advance·showPending이 `clearSfxWord`로 치워요 |
| `[스포] 내용` | 눌러야 보이는 글 |
| `[암전]` `[흔들림]` `[크게]` `[작게]` 문장 · `[글자바뀜: A \| B]` | narration.fx = blackout / shake / big / small / swap(+after) (스키마 12). 화면용 클래스는 tx- (effect.js의 fx-와 겹치지 않게) |
| `[3D 종이: 이름 \| 코르크]` + 들여쓴 `[종이 · …]` / `제목(…):` / `본문(…):` / `> 줄` | paperboard 블록 { name, boardBg, papers: [{ x, y, z, widthPx, minHeight, tilt, fold{tl,tr,bl,br}, flutter, dropOnTap, pin, color, title·body + Font/Size/Italic/Align }] } (스키마 21, `js/engine/paperboard.js`) |
| `[여권 도장]` + 들여쓴 `표지:`·`머리:`·`본문:`·`도장:`·`날짜:`·`도장색:`·`비자:`·`비자색:`·`칸:`·`아래줄:`·`찍기:`·`색종이:` | passport 블록 { cover, head, body, stamp{word,country,bottom,date,color}, visa{on,…,color,rows}, mrz, tap, confetti } (스키마 22, `js/engine/passport.js`, 독자 `reader/blocks/passport.js`, 편집 `editor/write/passport-visual.js`) |
| `[X: 피드 이름]` + 들여쓴 `시작:`·`테마:`·`[트윗 · …] 이름 \| @아이디 \| 시간`·`날짜:`·`본문:`·`숫자:`·`인용:`·`[멘션 · …] 이름 \| @아이디 \| 시간 \| 글` | twitter_x 블록 { startMode, singleTweetId, theme, feedTitle, tweets: [{ id, name, handle, color, verified, time, fullTime, text, repliesCount, retweets, likes, views, quotedId, liked, retweeted, bookmarked, mentions[] }] } (스키마 23, `js/engine/twitter-x.js`, 독자 `reader/blocks/twitter-x.js`의 xView, 편집 `editor/write/x-visual.js`) |
| `[공지: 퀘스트 · 홀로그램\|영화\|웹툰] 제목 \| 내용` + 들여쓴 `표시:`·`목표:`·`보상:`·`제한:`·`실패:` + `?` 줄 | notice 블록 { style:'quest', look: holo\|cinema\|comic, label, text, tag, goals[], reward, limit, fail, buttons[] } (스키마 24, `js/engine/quest-notice.js`; buttons가 있으면 isPausing·blockOptions가 시스템 팝업처럼 처리, 독자 `reader/blocks/quest-notice.js`, 편집 `editor/write/quest-visual.js`) |
| `[공지: 재난 · 경보] 보낸 곳 \| 내용` + 들여쓴 `종류:` | notice 블록 { style:'disaster', look:'alarm', label, text, kind?: critical\|safety } (스키마 25, `js/engine/disaster-alert.js`; 독자 `reader/blocks/disaster-alarm.js`가 notice 카드 뒤 전체 화면 경보, 편집 `editor/write/cinema-visual.js`) |
| `[전환: 타이틀] a \| b \| c` | cut 블록 { style:'title', text, kicker?, sub? } (예전 'panel'은 date로 바뀜) (`engine/cut-presets.js` normalizeCutCard/writeCutCard, 독자 `reader/blocks/cinema-cuts.js`, 편집 `editor/write/cinema-visual.js`) |
| `[안내문: 제목]` `[벽보]` `[공지]` (+ `낡은`) | poster 블록 { label, style: clean/old, title, lines } · 포스트잇처럼 빈 줄까지 들여쓰기 없이 써도 됨 (loose) |
| `[타자]` / `[피]` / `[창문]` 내용 | narration.fx = type / blood / window (스키마 11). 읽기 화면이 한 글자씩 그림, 탭하면 바로 완성 |
| `[접힌쪽지: 방향] 겉면 제목 \| 안쪽 내용` | 정한 방향(위/아래/왼쪽/오른쪽)으로 끌어야 3D로 펼쳐지는 쪽지 |
| `[구겨진종이] 편지 내용` | 탭·문지르기 3번에 걸쳐 펴지는 종이 |
| `[비밀잉크: uv 또는 시약] 겉글 \| 비밀 글` | 도구를 켜고 비춘 자리만 보이는 글(mask). 1.5초 넘게 보면 기억의 조각(수첩) |
| `[봤다면: 비밀 글] 글` | 비밀 잉크를 본 독자에게만 |
| `[익명게시판: 이름]` / `[학교게시판: 이름]` + 들여쓴 줄 | board 블록. `[새로고침]`마다 pages 한 묶음 (auto = 저절로, 1~30초) |
| `[포스트잇: 이름]` / `[중고거래: 앱]` / `[DM: 계정]` / `[배달: 앱]` | postit / market / dm / delivery 블록 (화면 블록, 스키마 10) |
| `[스토리: 계정 · 2시간]` + `[다음 장]` · `투표:` | story 블록. 투표가 있으면 멈추는 블록(선택지처럼 c{n} 플래그) |
| `? 선택지` + 2칸 들여쓴 반응 | 고른 독자에게만 보이고 본문으로 합류 |
| `? 선택지 -> #장면` / `-> #장면` | 장면 이동 |
| `[선택했다면: 선택지 문장] 글` | 예전에 그걸 고른 독자에게만 (변수 이름 몰라도 됨) |
| `[엔딩: 제목]` | 엔딩 |
| `// 메모` | 작가만 보는 메모 |
| `ㅇㅇ는`, `{{name}}은` | `{이름:는}` — 독자 이름 + 조사 자동 |

## 진행 단계

1. ✅ **설계 + 기반**: 폴더 구조, `types.ts`, `parser.js`, `dream.js`, 조사(기존 `josa.js` 재사용), `color.js`, 테스트
2. ✅ **누아르 디자인 + 홈/탐색**: 토큰 교체(매트 블랙, 1px 선, 15/13/11px 밀도), GNB, 탭, 컴팩트 작품 행(56×76 썸네일·분량·메타 바), 지뢰·외모 묘사 필터, 첫 문장 블라인드 뽑기, 여운 키워드 큐레이션, 좋아요·북마크·리포스트 서버 표
3. ✅ **작품 상세**: 썸네일이 커지는 전환, 대표색 그라데이션, 인터랙티브(엔딩 수집률) / 일반(회차 목록) 분기 · 회차 목록은 `platform/episode-list.js` (읽음 기록은 `engine/episode-reads.js`, 저장 키 `ep-read:<w-작품번호 | series:첫 화 번호>`) · 연재 묶기: works.series_id(첫 화 id)·series_no·series_done, 트리거 guard_work_series가 같은 작가만 허락, work_list에 episode_count·latest_at, 목록은 series_id is null만 (`platform/published-series.js` loadSeries, `platform/series-manager.js`)
   - 일반 연재의 회차 = 작품의 장면 순서 (`# 장면` 하나가 1화). `read.html?id=…&ep=장면ID`로 그 회차부터
   - `read.html?id=…&start=1` = 타이틀 화면 없이 바로 읽기
   - 글꼴은 SIL OFL 무료 글꼴만 써요. 예전 명조 자리(사이트 이름·작품 제목·편지·인용·독자 설정)는 Gowun Dodum(둥근)으로 바뀌었고, 명조를 골라 둔 독자 설정·`[카톡: 명조]`는 자동으로 둥근 글꼴이 돼요. 숫자·영수증 자리도 SUITE + 숫자 폭 맞춤(tabular-nums)
4. ✅ **읽기 뷰어**: 스크롤하면 바 숨김, 망설임 `...`, 스포 가림막, 진동(끄기 설정), 인용 카드 이미지, 1초 제보, 엔딩 카드·여운 키워드·작가 링크·응원 쪽지
5. ✅ **텍스트 에디터**: 10줄 샘플·비우기, 드래그 변환 툴바, 인물 칩, 조건 드롭다운, 일괄 치환, 글자 수, 타임머신 5개, 데스크톱 좌우 분할 / 모바일 탭, 발행 설정, 응원 보관함
   - 종이 기믹 3종 추가: 접힌 쪽지(방향 스와이프 + CSS 3D), 구겨진 종이(3단계), 비밀 잉크(UV·시약 mask). 끄는 영역은 `touch-action: none`
   - 에디터 파일은 `js/editor/write/` (doc.js = 테스트되는 계산, main.js = 화면)
   - 밝은 화면이 기본: `:root` = 밝은 색, `:root[data-mode='dark']` = 누아르. 독자가 설정·내 계정·글쓰기 '내 글'에서 '어둡게'를 켜면 `inovel:settings`.dark에 기억, `js/mode-early.js`가 그리기 전에 적용(깜빡임 없음)
   - 대화방 꾸미기: 말풍선 색 7가지(`mt-*`)·배경 4가지(`mb-*`)는 tokens.css의 정해진 묶음, 글꼴은 Gowun Dodum(둥근)·Nanum Pen Script(손글씨) 내장(OFL, `css/fonts/`). 안 읽음 1 색은 배경이 정함(대비 4.5:1 테스트). 에디터 툴바 `카톡` = 대화방 만들기·꾸미기 창 (`doc.js` findRoom/applyRoom)
   - 자동 연출 제안 (`suggest.js`): AI 없이 규칙으로 대화 줄·쪽지·알림·나열·구분선을 찾아 **제안만** 함. 작가가 골라 적용 (결정: 규칙 기반 + 제안 목록. AI 변환은 필요하면 나중 단계)

### 인터랙티브 엔진 2.0 — 1단계 (schema 13)
- 기억: `memory` 블록 = 화면 없이 effects만 적용 (player.js step). 변수는 `story.variables`에 자동 선언(숨김)
- 조건 글: `js/editor/condexpr.js`가 `[조건: …]`을 토큰으로 읽어 conditions.js 모양 객체로 (eval 없음). `[아니면]`은 바로 위 조건 묶음의 반대, `[조건]`만 있으면 빈 줄까지 구역
- 잠금장치: `input` 블록 `style: 'lock'`. 정답은 `hashAnswer`(cyrb53, base36)로만 저장, `isCorrectAnswer`가 해시를 먼저 비교. 틀린 횟수 `game.tries["장면:블록"]` → 자동 저장으로 새로고침해도 유지, 풀면 `triesVar`(…_오답)에 적고 지움. 화면은 `blocks/input.js` drawLock
- 침묵: `choice.silence = {ms, effects, goto, nudges, button, auto}`. blockOptions 끝에 보이지 않는 `silent` 선택지가 붙고, timeoutOption도 그걸 고름. 화면은 `blocks/choice.js` silence() — 보이는 동안만 시간 계산
- 이어 읽기: renderer `onProgress(game)` → saves.js `autoSave`. 장면이 사라졌거나 형식이 틀리면 `loadAuto`가 null

### 인터랙티브 엔진 2.0 — 2단계 (schema 14)
- 전화: parser가 `[전화: 이름]`~`[전화종료]`를 '통화 구역'으로 읽음. 첫 블록 `call {open, accept.effects, decline}`, 대사는 `call {cont}`(멈추지 않음), 질문은 `choice {style:'call'}`, 끝은 `callend {cut?}`. 구역 안 모든 블록에 숨은 플래그 `l{n}`(받음) 조건이 붙어서 거절하면 통째로 건너뜀
- 통화 화면은 `.b-call.open` 하나를 계속 씀(call.js `openCallCard`). 선택지도 그 안에 그림. 장면이 바뀌면 renderer가 닫음
- 통화 기록: `choose`가 `game.calls`에 추가 → 휴대폰 통화 앱(phone.js `callLog`)
- 글 일부 꾸미기 공용: reader/styled-text.js(`fillRich`·`typeRich`·`fillEditable`·`readEditable`), editor/write/style-bubble.js(드래그 → 글 꾸미기 풍선). 3D 종이·기본 통화·디코 통화가 같이 써요. 원고는 `{{글꾸: …}}` 그대로, 독자 화면에서 풀어 그림
- 통화 보며 고치기: block-board가 `[전화: …]` 머리 카드에 아래 대사 줄(블록 없는 줄)을 묶고 `visual`을 표시(순서·삭제는 계속 잠금). editor/write/call-visual.js `readCallSource`/`writeCallSource`
- 증거: `item {kind:'evidence', category, place, image}`. 처음 모을 때만 effects 적용. `evidenceList(story)`가 보드의 전체 칸(미확인 포함)
- 추리: `deduce {need[], conclusion, failText, hint, maxTries, correct, wrong}` 멈추는 블록, 0번 성공 / 1번 포기(늘 있음). `judgeDeduction`은 집합 비교. 성공하면 `items`에 `{kind:'deduction', name, from}`. 화면은 `reader/board.js`(시트 + SVG 실)

### 인터랙티브 엔진 2.0 — 3단계 (schema 15)
- 제한 시간: `choice.timer` / `input.timer = {ms, mode:'real'|'pause', start:'auto'|'manual', warn, effects, doneEffects, goto, done, name}`. blockOptions 끝에 숨은 `timeout` 선택지(`timerIndex`). 시간 안에 고르면 `doneEffects` + (선택지에 goto가 없으면) `done`
- 타이머 기록 `game.timers["장면:블록"]`: 실시간은 `{at: 시작 시각}`(창을 닫아도 흐름), 일시정지는 `{used: 본 ms}`(1초마다 저장). `timerLeft(block, t, now)`가 남은 시간. 고르면 지움. 화면은 `reader/timer.js` mountTimer (choice.js·input.js가 씀)
- parser: `[타이머]` 바로 아래 `?` 선택지에 붙고, 바로 아래가 `[잠금장치]`면 잠금장치로 옮겨 감. 선택지도 잠금장치도 없으면 오류
- 글리치: `effect {effect:'glitch', strength, ms(≤5000)}` → 무대에 `.fx-glitch2.g-*`. 문장 글리치는 `narration {fx:'glitch', strength}`. 반복 주기는 0.4초 이상, 연출 줄이기면 건너뜀
- 화면변조 `rewrite {from, to}`: 이미 그린 글에서 `from`을 찾아 바꿈(trick.js). 이름바뀜 `rename {from, to, ms}`: 잠깐 바꿨다가 되돌림
- 독자호명 `narration {fx:'address'}`, 실제 정보 `{지금시각}{요일}{읽은시간}{엔딩수}`: renderer `readerFacts()` → names.js `fillText(…, {facts})` (이름 다음 순서)

### 호러·방탈출 기믹 (schema 16) — `reader/blocks/horror.js`
- 모두 멈춤 블록, 0번 = 해냄. `redact {parts:[{text}|{secret}], effects, name?}`: 효과는 `choose(..., {revealed:true})`일 때만 (비밀 잉크와 같음). 화면은 Canvas 검은 줄을 destination-out으로 지우고 듬성듬성 픽셀을 세어 60%면 열림
- `tune {target, min, max, tolerance, line, correct}`: `tuneCloseness`·`noisy`가 잡음 글자, sfx.js `radio()`가 잡음 소리. 성공 대사는 글자마다 `--r`·`--y` 변수로 기울기·높이
- `flashlight {text?, clue, correct, taboo?, tabooGo?}`: 1번 선택지 `{taboo:true}`는 단추로 안 보이고(visibleOptions), check.js는 침묵·시간 초과처럼 따라감. 자리는 `flashSpots`(글자로 정해지는 고정 자리)
- `jigsaw {title, text, correct}`: 각도는 화면에서만 (`scrambleTurns`, 저장 안 함)
- `breath {text, strength}`: 무대(.reader)에 `breathing` 클래스 + `--br-period`, 고정 `.br-vignette`. 블록이 사라지면 interval·클래스를 정리

### 다이얼 자물쇠 · 글쓰기 툴바 (schema 17)
- `input` 잠금장치에 `dial: true` (숫자만·같은 자리 수일 때만, `digits` 없으면 normalize가 지움). 화면은 input.js `drawLock`의 `.lk-dial` 바퀴들
- 글쓰기 툴바는 `editor/write/groups.js`의 `TOOL_GROUPS` (대분류 → 항목 → 양식). main.js `openGroup`이 휴대폰은 openSheet, 720px 이상은 `.w-pop` 창. tests/write-groups.test.js가 모든 양식이 경고 없이 읽히는지, 예전 버튼이 빠지지 않았는지 확인

### 첫 화면 '서가' 디자인 (2026-12)
- home-page.js `listView`: 홈 탭이고 검색·원작 거르기가 없을 때만 `introBand()`(닫으면 storage `introHidden`) + `shelf()`(많이 읽힌 순 10개, 3개 미만이면 숨김). 서가도 지뢰 거르기(`query()`)를 그대로 따라요
- 표지 없는 작품은 work-row.js `coverArt()`: 분류 색 2가지 중 하나(`coverTone`, id로 늘 같음). 작은 목록은 첫 글자, 서가·상세는 제목 (CSS가 고름). 상세(work-page.js)도 같은 표지라 넘어갈 때 그대로 커져요
- 목록 정보 줄은 `shortInfo()`(분류·원작·장르 하나·약 N분), 전체 태그는 마우스를 올리면(title) 보여요

### 이어 읽기 · 작품 상세 (2026-12)
- `platform/recent.js`: 독자 화면이 서버 작품 읽기를 시작하면(`beginReading`·`continueReading`) 제목·표지 정보만 `recent`에 적어 둠(최대 12). 첫 화면 `resumeShelf()`는 그중 자동 저장(`auto:w-<id>`)이 있고 엔딩 전인 것만 보여 줌
- `read.html?id=…&continue=1`: 자동 저장이 있으면 타이틀 화면을 건너뛰고 읽던 자리로
- 작품 상세: 읽던 자리가 있으면 [이어 읽기]가 큰 단추, [처음부터 읽기]는 아래. 지뢰는 읽기 단추보다 위 안내 상자. 큰 단추가 화면 밖이면 `.read-dock`(아래 고정)

### 로그인 수단 · 엔딩 화면 (2026-12)
- api.js `signInWith(provider)`: `LOGIN_PROVIDERS`(kakao·google)만 허용. 구글은 `prompt=select_account`. `providerLabel(user)`가 내 정보 화면의 「구글로 로그인했어요」
- 앱 안 브라우저에서는 구글이 로그인을 막아서(disallowed_useragent) 로그인 화면에 안내를 먼저 보여 줌
- 엔딩 블록: 라벨은 한국어(트루/해피/배드 엔딩). `createReader({ seenCount })`로 남은 엔딩 수를 알면 [다른 엔딩 찾기 (N개 남음)]이 큰 단추

### 구글 직접 연결 (google-login.js)
- `GOOGLE_CLIENT_ID`가 있으면 구글 로그인은 Supabase를 거치지 않고 구글 → account.html#id_token 으로 돌아와 `signInWithIdToken`. 구글 화면에 우리 사이트 주소가 뜸
- state(요청 확인)·nonce(구글엔 SHA-256, Supabase엔 원래 값)를 sessionStorage에 10분. 증표는 주소창에서 바로 지움. sessionStorage가 막히면 예전 Supabase 경유 방식으로

### 한 줄씩 읽기 (renderer.js)
- 여러 줄 지문은 첫 줄만 그리고 나머지 줄을 `ctx.later(fn)`으로 줄 세워요. 탭(또는 자동 진행)하면 줄 하나씩 꺼내 보여 주고, 다 꺼낸 뒤에야 다음 블록으로 가요.
- `settings.readAll`(읽기 설정 「한 번에 다 보기」)이면 `later`가 없고, advance가 선택지·엔딩까지 이어서 그려요. 이때 연출은 빨리감기(fast)로 바로 끝나고, 첫 블록 뒤로는 화면을 끌어내리지 않아요(`ctx.quiet()`).

- 장소 배경: `PLACE_MOODS`(story.js) 8종은 mood 블록이지만 색 분위기와 따로 움직여요. player.step이 `game.place`에 저장(장면이 바뀌어도 유지, paper·none이면 지움) → renderer `setPlace`가 `.reader[data-place]` + `.place-bg` 층(fixed, z-index -1, 0.8초 겹쳐 바뀜)을 그림. begin()에서 세이브의 place를 다시 깔아요. 색·그림은 tokens.css `--place-*`, 문법은 parser `PLACE_WORDS`. tests/place-background.test.js
- 한 화면 모드: `meta.stage`(engine/stage.js). 기본 배경 사진은 assets/backdrops(출처 CREDITS.md)이고 `dim`·`blur`로 배경만 어둡고 흐리게 해요. 켜진 작품은 renderer가 `.reader.stage`로 화면 하나에 그리고 한 컷 읽기(one-cut.js)를 바탕으로 넘겨요. `stage` 블록이 배경·글상자 자리를 바꾸고 `game.stage`로 세이브에 남아요. 이어지는 지문은 `textUnit`이 같은 컷에 쌓고, 지난 글은 `.onecut-history`. 독자가 「한 번에 다 보기」면 평소처럼 스크롤. `meta.speech`(engine/speech.js)는 따옴표 문단을 한꺼번에 꾸며요. 글상자 높이(`lines`)를 고정하면 넘치는 문장은 `splitPile`이 새 컷으로 떼어요. 모양은 `boxLook`이 `--stage-*` 변수로. 원고 문법은 `[배경: 사진] img-…`(기본 사진·그림 이름, `처음`도 됨. 뒤에 `| 어둡게 40 | 흐리게 2`면 그 배경만), `[글상자: 위]`, `[글상자: 30%]`. 글쓰기의 「배경」 탭은 editor/backdrops.js(목록·넣기·옮기기·빼기, 카드 원고와 글 원고 둘 다)와 editor/views/backdrops.js(화면). tests/stage.test.js
