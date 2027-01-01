import { normalizeMessengerExtensions } from '../engine/messenger-extensions.js?v=kakao-room2';
import { STAGE_PHOTOS, STAGE_SPOTS, photoNamed } from '../engine/stage.js?v=8';
import { cleanSpeaker } from '../engine/speech.js?v=2';
import { defaultStoryVn, readStoryVnLine, normalizeStoryVn } from '../engine/story-vn.js?v=2';
import { defaultDocumentSheet, readDocumentSheetLine, normalizeDocumentSheet } from '../engine/document-sheet.js?v=font1';
// @ts-check
import { normalizeDiscordVoice, VOICE_LIMITS } from '../engine/discord-voice.js?v=cv2';
import { phoneArrivalSetting, PHONE_ARRIVAL_LIMITS } from "../engine/phone-arrivals.js";
import { ticketColor, ticketColorKey, TICKET_LIMITS } from "../engine/ticket.js";
import { WALKIE_CHANNELS, WALKIE_DEFAULT, walkieChannel } from '../engine/walkie.js';
/**
 * 실시간 텍스트 파서: 작가가 쓴 글 → 엔진이 읽는 작품 데이터(Story)
 *
 * ── 문법 (한 줄에 하나) ──────────────────────────────────────
 *   # 장면이름              새 장면 시작
 *   그냥 쓴 줄              지문 (빈 줄로 문단 나눔)
 *   @은우: 대사             카톡 말풍선 (붙어 있는 @줄은 한 대화창)
 *   @나: 대사               내 말풍선 (오른쪽)
 *   [대화: 은우] 대사       대화방 없는 대면 대사 (상대 왼쪽 / 나는 오른쪽)
 *   [느림] [빠름]           다음 말풍선이 늦게/빨리 도착 (줄 앞에 붙여도 됨: [느림] @은우: …)
 *   [2.5초 뒤]              다음 말풍선이 앞 말풍선에서 2.5초 뒤에 도착 (0.1~60초)
 *   [망설임]                다음 말풍선 전에 썼다 지웠다 '...' (1.2초)
 *   [링크: 추리하러 가기 | mystery.html?case=043]  우리 사이트 안 페이지로 가는 단추
 *   [다음 날] [날짜: 3월 2일]  대화창 가운데 날짜 구분선 (대화 밖이면 시간 흐름 구분선)
 *   [앞 블록과 함께]         바로 위 블록을 그 앞 블록과 한 번의 탭으로 시작
 *   [멈춤]                  0.8초 쉬고 다음 문단
 *   [시스템] 내용           화면 정중앙 시스템창 (바로 아래 ? 줄은 창 안의 버튼)
 *   [시스템: 제목] 내용
 *   [경고] 내용 / [경고: 제목] 내용   붉은 경고 시스템창 (휴대폰이 짧게 진동, 독자가 끌 수 있음)
 *   [공지: 기본|경고|푸시|토스트|위젯|시계|재난|퀘스트] 내용 또는 라벨 | 내용
 *   [알림: 카톡] 보낸 사람 | 메시지 | 시간(선택)  ← 대화방을 열지 않는 알림
 *   [접힌쪽지: 오른쪽] 겉면 | 안쪽     정한 방향(위/아래/오른쪽/왼쪽)으로 끌어야 펼쳐지는 쪽지
 *   [구겨진종이] 편지 내용              탭·문지르기로 단계적으로 펴지는 종이
 *   [비밀잉크: uv] 겉 글 | 비밀 글      UV 라이트(또는 시약)를 비춘 곳만 비밀 글이 보임.
 *                                       충분히 본 독자는 '기억의 조각'을 얻고, [봤다면: 비밀 글]로 이어 쓸 수 있음
 *   [독백] 문장 / [혼잣말] “문장”      라벨 없는 가운데 독백 연출
 *   {{글꾸: 밑줄}}낱말{{/글꾸}}       선택한 낱말만 꾸미기 (본문에는 태그가 안 보여요)
 *   [메모장: 일기.txt] 글 / [공문: ○○경찰서] 글  컴퓨터에서 연 파일처럼 보이는 문단 (들여쓴 다음 줄이 이어 붙음)
 *   [글꾸미기: 밑줄, 민트 형광펜] 글   줄 전체의 글씨·표시·형광펜·문단 스타일
 *   [화면: 문틈 빛] 지문     지문과 동시에 시작하는 짧은 화면 효과
 *   [화면: 문틈 빛 | 노랑 | 3초] 지문   색(이름·#hex)과 길이를 '|'로 덧붙이기 (둘 다 선택)
 *   [암전: 2초 | 짙은빨강] 지문        암전 유지 시간과 색
 *   [효과: 꽃잎 | 🍁 | 많이] 지문      날씨 입자·번쩍임·지진 같은 효과 (입자: 모양·양·색·시간 / 덮개: 색·시간)
 *   [소리: 노크] 똑. 똑. 똑.     합성 효과음 (한 줄 단독 또는 글자 연출과 함께)
 *   [매니저 노트: 연습 일지] 첫 장 | 둘째 장   독자가 한 장씩 넘기는 수첩
 *   [타임아웃] / [시합 종료] 뒤에 붙여 보여 줄 글 (선택)   휘슬과 경기 안내
 *   [테이핑: 검지] 주먹을 쥐어 보라는 대사 (선택)   세 번 감고 확인
 *   [점수판: 우리 팀 | 상대 팀] 24:24 -> 25   우리 팀 점수를 탭해 목표까지 올려요
 *   [점수판: 우리 팀 | 상대 팀] 23:23 | 24:23 | 25:23   지정한 점수를 차례로 넘겨요
 *   [유튜브노래: URL | 시작초 | 끝초 | 곡제목]   독자가 눌렀을 때만 한 소절 재생
 *   [눈맞춤: 3] 시선을 피하지 않고 바라보기     초 단위. 계속 누르고 있으면 성공
 *   [이어그리기: 창문 | 눈밭] 안내        아래에 그림:, 이어:, 속도:, 성공: (그림은 「보며 고치기」에서 그려요)
 *   [전선 끼우기: 배전함 | 어려움] 안내   아래에 이름:, 자리: 네모 | 비움 | 세모 …, 쪽지:, 빠진 전선:, 기회:, 시간:, 성공:, 실패:
 *   [창문그림: 반쪽 하트] 빈 곳에 이어 그려 보기
 *   [작전타임: 15 | 순서] / 움직임     초 단위. 아래에 아이템: 수건 | 물병 | 얼음팩
 *   [공잡기: 2200 | ⚽] 날아오는 공을 잡아 보기     밀리초 단위 또는 2.2초, 공 모양 이모지 (선택)
 *   [MVP수첩: 오늘의 경기 기록지]      아래에 기록: / 질문: / 후보: 이름 -> #장면
 *     성공: · 실패: (반응) / 성공이동: · 실패이동: / 성공기억: · 실패기억: (작전타임 실패는 숫자를 줄이지 않음)
 *   [타이밍 맞추기: 1800 | 🏀] 안내    완벽:, 좋음:, 놓침: (각각 이동·기억 사용 가능). 이모지를 안 쓰면 배구공 ([리시브]도 그대로 됨)
 *   [하이파이브: 상대 이름] 안내   대사:, 기억:
 *   [응원게이지: 6 | 15] 안내    초 | 목표 탭 수. 성공:, 실패:, 이동·기억
 *   [시계: 01:14 | 12월 5일 토요일 | 배터리 3%]   폰 화면을 켜고 끄는 시계
 *   [일지: 연습 노트 | 4월 12일 | 위]   아래 줄(빈 줄까지)이 그날 일지. 탭하면 연필로 써지고,
 *                           같은 이름의 일지를 또 쓰면 어제 장을 넘긴 뒤 써요 (방향: 왼쪽·위)
 *   [입금: 하늘뱅크] / [통장정리: 하늘은행]  아래 줄(빈 줄까지): 보낸 사람: · 금액: · 잔액: · 통화: · 메모: · 시간: · 계좌: · 지점: · 기록: 날짜 | 내용 | -4,500 | 잔액
 *   [사진첩: 네코마 3학년]   아래 줄(빈 줄까지): 사진: img-abc | 메모 / 사진: 글로 남긴 장면 / 마지막: 빈 장의 글
 *   [폴더폰: 1205]  [폰]과 같은 줄로 쓰는 2000년대 폴더폰 (닫힌 채 올라와 탭하면 열림, 방향키·숫자키)
 *   [폰: 1205]              가상 휴대폰 (비밀번호 1205). [폰] 이면 잠금 없음
 *     메모: 내용            ← 2칸 들여쓰기: 앱 (메시지·통화·메모·사진·SNS·녹음)
 *     기억: 열쇠 위치        ← 바로 위 앱을 열면 '기억의 조각' 저장
 *     힌트: 생일             ← 오답에 공통으로 보여 줄 힌트
 *     오답 1회: 달력 확인    ← 오답 횟수별 힌트 (힌트1: 도 가능)
 *     최대시도: 3            ← 안 쓰면 제한 없음. 마지막 오답 뒤에 휴대폰을 닫고 계속
 *     실패: #장면             ← 최대 시도 횟수에 도달하면 이동 (선택)
 *     알림: 내용             ← 잠금화면 알림 배너
 *   [스포] 내용             눌러야 보이는 가림막 글
 *   ── 기억(Memory) ──
 *   [기억: 해원을_믿음]           예/아니오 기억 켜기 (= 아니오 로 끄기)
 *   [기억: 신뢰 +1, 의심 -2]      숫자 기억 더하기·빼기 (= 3 으로 정하기)
 *   [조건: 일기 AND 사진] 글      조건이 맞는 독자에게만 (AND·OR·NOT·그리고·또는·괄호·신뢰 >= 3)
 *   [조건: …]                     혼자 쓰면 다음 빈 줄까지 전부
 *   [아니면] 글                   바로 위 [조건]들이 모두 안 맞을 때 (기본 분기)
 *   ── 잠금장치 (빈 줄까지, 또는 2칸 들여쓰기) ──
 *   [잠금장치: 사물함]  설명: / 자리수: 4 / 힌트: (여러 줄 = 단계 힌트) / 정답: 0417 / 성공: #장면 / 실패: #장면
 *                       최대시도: 3 / 획득: 물건 / 기억: … / 실패기억: … / 가리기: 예
 *     → 자동 기억: 사물함_열림(예/아니오), 사물함_오답(틀린 횟수). 정답 글자는 작품 데이터에 넣지 않고 해시만
 *   ── 침묵 ──
 *   [침묵: 10초, 해원]  시간초과: #장면 / 재촉: 5초 | 대사 / 기억: … / 버튼: 예 / 자동: 아니오
 *     바로 아래 ? 줄들이 그 침묵의 선택지. 고르지 않고 기다리면 '침묵'
 *     → 자동 기억: 침묵횟수, 침묵_해원 (숫자). [침묵했다면] 글 = 바로 위 침묵에서 말없이 기다린 독자에게만
 *   [타자] 내용 / [타자: 소리] 내용 / [피] 내용 / [창문] 내용   글자 연출: 한 글자씩 타이핑 (소리 선택 가능) / 붉게 찍히며 흘러내림 / 김 서린 창문 손글씨
 *   ── 화면 블록: 머리 줄 아래 2칸 들여쓴 줄이 그 화면의 내용 ──
 *   [익명게시판: 3학년 대나무숲] / [학교게시판: 한빛고 자유게시판]
 *     제목: … / 본문: … / 작성자: … / 공감: 41 / 조회: 304
 *     익명1: 댓글   ㄴ글쓴이: 대댓글   나: 내 댓글   익명2: (삭제된 댓글입니다)
 *     [새로고침]  ← 독자가 새로고침을 누르면 아래 댓글이 올라옴 ([새로고침: 자동 5초] = 5초 뒤 저절로)
 *   [포스트잇: 교실 뒤 게시판]   노랑: 글 / 분홍: / 하늘: / 연두: / 보라:
 *   [중고거래: 동네장터]   물건: 이름 | 가격 | 동네 / 상태: 판매중 / 매너: 41.2 / @은우: … / 약속: …
 *   [DM: eunwoo.s]   @은우: … / @은우: [사진: 설명] / 하트 (바로 위 말풍선에 ♥) / 읽음
 *   [스토리: eunwoo.s · 2시간]   사진: 설명 / 음악: / 위치: / 글: / 작은 글: / 태그: 나 / [다음 장]
 *     투표: 질문 | 보기1 | 보기2   ← 선택지처럼 [선택했다면: 보기1]로 이어 쓸 수 있음
 *   [배달: 한끼배달]   가게: / 메뉴: 이름 | 1 | 9,500원 / 배달팁: / 요청: / 라이더: / 도착: 오후 7:42
 *   [방송: 채널 이름 | 방송 제목]   게임 방송 화면 + 실시간 채팅 ([라이브:] [인방:]도 같아요)
 *     게임: 폐병원 탈출 / 시청자: 1,204 / 분위기: 웃김·공포·흥분·평온 (군중 채팅이 이 분위기로 섞임)
 *     화면: 방송 화면에 보이는 장면 / 스트리머: 방송하는 사람의 말 (화면 아래 자막)
 *     닉네임: 채팅 (@닉네임: 도 됨) / 후원: 보낸 사람 | 5,000 | 메시지
 *     투표: 질문 | 보기1 | 보기2  ← 선택지처럼 [선택했다면: 보기1]로 이어 써요 / 채팅 입력: 켜기 (독자도 채팅을 쳐요)
 *     군중 채팅: 끄기  ← 저절로 섞이는 채팅 없이 작가가 쓴 채팅만
 *     템포: 스트리머: 말 (2초) = 2초 동안 자막 / 스트리머: (정적) (2초) = 2초 말없음 / (3초)닉네임: 채팅 = 앞 줄에서 3초 뒤에
 *   [디코: 서버 이름 | #채널]   서버 채팅방 ([디스코드:] [서버채팅:]도 같아요)
 *     닉네임: 말 (@닉네임은 멘션) / 닉네임 > 답장할 닉네임: 말 / 반응: ㅋㅋ 3 (바로 위 말에)
 *     시간: 오전 3:12 (이후 말에 붙는 시각) / 구분선: 새 메시지 / 채팅 입력: 켜기 (독자도 메시지를 쳐요)
 *   ? 선택지                선택지 (붙어 있는 ? 줄은 한 묶음)
 *     반응 글               ← 2칸 들여쓰기: 그걸 고른 독자에게만 보이는 짧은 반응 (본문으로 합류)
 *   ? 선택지 -> #장면       고르면 그 장면으로 이동
 *   [선택했다면: 선택지 문장] 글   예전에 그 선택지를 골랐던 독자에게만 보이는 줄
 *   -> #장면                그 장면으로 이동
 *   [엔딩: 제목]            엔딩
 *   // 메모                 작가 메모 (독자에게 안 보임)
 *
 * 변수 이름은 작가가 몰라도 돼요: 선택지마다 자동 ID(c1, c2…)가 붙고,
 * [선택했다면: …]은 선택지 '문장'으로 찾아 연결해요.
 *
 * 작가 글은 데이터(글자)로만 저장되고 코드·CSS로 해석되지 않아요.
 */
import { extractBoxPrefix, readBoxSpec } from '../engine/narration-box.js?v=2';
import { parseBlackoutHold } from '../engine/blackout.js?v=fxs3';
import { COURT_PAGE_LIMIT, COURT_NOTE_LIMIT, courtScoreFrame, readCourtGoal, readCourtColors, COURT_COLOR_PART, TAPING_TARGETS, REFEREE_CALLS } from '../engine/court.js?v=fxs3';
import { parseTapScore } from '../engine/tapscore.js';
import { matchClockMs, formatMatchClock, MATCH_FINAL_SECONDS, MATCH_FINAL_TAPS } from '../engine/matchclock.js';
import { BENCH_ITEMS, SPORT_LIMITS, SPORT_LABELS, SPORT_OUTCOMES, outcomeKeys } from '../engine/sports.js?v=stg20';
import { WIRE_DEFAULTS, WIRE_LEVELS, WIRE_LIMITS, WIRE_LOOKS, checkClues, readSeats } from '../engine/wires.js?v=stg20';
import { INK_LIMITS, INK_SURFACES, readStrokes } from '../engine/ink.js?v=ink1';
import { youtubeClip } from '../engine/youtube-music.js';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { decodeInlineText } from '../engine/inline-text.js?v=authorstyle1';
import { POSTIT_STYLE_KEYS, postitLabel, postitStyleValue } from '../engine/postit.js';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { defaultPassport, readPassportLine, PASSPORT_LIMITS } from '../engine/passport.js?v=pp3';
import { defaultTwitterX, readTwitterXLine, X_LIMITS } from '../engine/twitter-x.js?v=tx2';
import { questLook, readQuestLine } from '../engine/quest-notice.js?v=da2';
import { disasterLook, readDisasterLine } from '../engine/disaster-alert.js?v=ntc1';
import { PAPERBOARD_LIMITS, PAPERBOARD_BG_NAMES, paperboardBgWord, readPaperMeta, readPaperText, blankPaper, decodePaperStyles } from '../engine/paperboard.js?v=ppr1';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { decodeTextStyles } from '../engine/text-style-presets.js?v=authorstyle1';
import { canPair } from '../engine/block-pair.js';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { CUT_PRESETS, normalizeCutCard } from '../engine/cut-presets.js?v=da3';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { JOURNAL_LIMITS, JOURNAL_FLIP_WORDS, JOURNAL_HAND_WORDS } from '../engine/journal.js?v=ul1';
import { vaultData, vaultExample, VAULT_PUZZLES, VAULT_LABELS } from '../engine/vault.js';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { CURRENT_SCHEMA_VERSION, CLOCK_TIME, compareImagePath, BOARD_STYLE_LABELS, BOARD_LOOK_WORDS, LIVE_MOOD_WORDS, LIVE_LIMITS, GUILD_LIMITS, ALBUM_LIMITS, LINK_LABEL_MAX, sitePageLink, DOC_TITLE_MAX } from '../engine/story.js?v=stg20';
import { PHONE_MAX_ATTEMPTS, PHONE_HINT_MAX, phoneAttemptLimit } from '../engine/phone-lock.js';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { DESKTOP_KIND_WORDS, DESKTOP_WALL_WORDS, DESKTOP_LIMITS, desktopIcon, desktopCode } from '../engine/desktop.js?v=3';
import { cabinetMode, CABINET_DOORS } from '../engine/cabinet.js';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { readCinematicEffect, cinematicOptions, CINEMATIC_BLOCKS } from '../engine/screen-effects.js?v=fxs3';
import { sceneModeEffect } from '../engine/scene-mode.js';
import { readDeviceSetting, readBreathHead } from '../engine/device-options.js?v=ppr1';
import { readPaintLine, readPaintPart, paintWords, paintKind, PAINT_KINDS } from '../engine/block-paint.js?v=ppr1';
import { readFxOptions, readFxColor, readFxSize } from '../engine/effect-options.js?v=fxs3';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { readSfxWord, SFX_WORD_MAX } from '../engine/sfx-word.js?v=sw1';
import { readScreenFx, screenFxOptions, fxStrengthMax } from '../engine/screen-fx.js?v=fxs3';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { resolveSoundEffect } from '../engine/sound-names.js?v=gun1';
import { IMAGE_ID } from '../engine/image-assets.js?v=stg20';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { DEPOSIT_DEFAULTS, DEPOSIT_LIMITS, depositCurrency, readWon } from '../engine/deposit.js?v=currency1';
// @ts-expect-error TypeScript does not resolve browser cache keys.
import { hashAnswer } from '../engine/player.js?v=stg20';
import { parseCondition, VAR_NAME, reservedName } from './condexpr.js';
import { normalizeDreamTokens } from './dream.js';
import { textStats } from '../engine/summary.js';

export { textStats, formatStats, READ_CHARS_PER_MINUTE } from '../engine/summary.js';

/** @typedef {import('../types.ts').Story} Story */
/** @typedef {import('../types.ts').Block} Block */
/** @typedef {import('../types.ts').Condition} Condition */
/** @typedef {import('../types.ts').ChoiceOption} ChoiceOption */
/** @typedef {import('../types.ts').PhoneAppKind} PhoneAppKind */
/** @typedef {import('../types.ts').ParseIssue} ParseIssue */
/** @typedef {import('../types.ts').ParseResult} ParseResult */
/** @typedef {import('../types.ts').TextStats} TextStats */

const CUT_WORDS = new Map(CUT_PRESETS.map(({ label, id }) => [label, id]));
const PICTURE_WORDS = { 기본:'plain', 조각:'pieces', 흐림:'blur', 서리:'frost', 가림:'wipe' };
const TACTILE_WORDS = { 종이뒷면:'flip', 눌린글씨:'impress', 김닦기:'glass' };
const NOTICE_WORDS = { 푸시: 'push', 토스트: 'toast', 위젯: 'widget', 재난: 'disaster', 퀘스트: 'quest' };

export const SPEEDS = { 느림: 2400, 빠름: 300 };
export const PAUSE_MS = 800;
export const NOTE_DIRECTION_WORDS = { 오른쪽: 'right', 왼쪽: 'left', 위: 'up', 아래: 'down' };
/** [타자]·[피]·[창문] → 지문 글자 연출 */
export const TEXT_FX_WORDS = { 타자: 'type', 타자기: 'type', 피: 'blood', 창문: 'window', 암전: 'blackout', 흔들림: 'shake', 크게: 'big', 작게: 'small', 독자호명: 'address' };
/** [안내문: 낡은] 처럼 쓰면 바랜 종이 */
export const POSTER_OLD_WORDS = ['낡은', '바랜', '오래된', '누런'];
export const INK_TOOL_WORDS = { uv: 'uv', 유브이: 'uv', 자외선: 'uv', 시약: 'reagent', 약품: 'reagent', reagent: 'reagent' };

/**
 * [카톡: …] / [메신저: …] 방 꾸미기 낱말 → 설정 (순서 상관없음, 쉼표로 나눔)
 * @type {Record<string, [string, any]>}
 */
export const MESSENGER_LOOK_WORDS = {
  노랑: ['theme', 'yellow'], 노란색: ['theme', 'yellow'], 초록: ['theme', 'green'], 초록색: ['theme', 'green'],
  파랑: ['theme', 'blue'], 파란색: ['theme', 'blue'], 보라: ['theme', 'purple'], 보라색: ['theme', 'purple'],
  분홍: ['theme', 'pink'], 핑크: ['theme', 'pink'], 흑백: ['theme', 'mono'], '어두운 방': ['theme', 'dark'], 다크: ['theme', 'dark'],
  기본: ['font', 'sans'], 고딕: ['font', 'sans'], 명조: ['font', 'round'], 둥근: ['font', 'round'], '둥근 글꼴': ['font', 'round'], 손글씨: ['font', 'hand'],
  '하늘 배경': ['bg', 'sky'], '회색 배경': ['bg', 'gray'], '흰 배경': ['bg', 'white'], '어두운 배경': ['bg', 'dark'],
  '작은 글씨': ['size', 's'], '보통 글씨': ['size', 'm'], '큰 글씨': ['size', 'l'],
  '1 숨김': ['read', false], '읽음 숨김': ['read', false], '1 보임': ['read', true],
  '시간 보임': ['time', true], '시간 표시': ['time', true], '시간 숨김': ['time', false],
  '한 글자씩 타이핑': ['animation', 'typewriter'], '문장 전체 톡': ['animation', 'pop'], '입력 중 숨김': ['hideTyping', true],
  '프로필 숨김': ['avatar', false], '프로필 보임': ['avatar', true],
};
/** 설정 → 글에 쓸 낱말 (에디터의 [카톡] 설정 창이 줄을 만들 때) */
const LOOK_WORD_OF = { theme: { yellow: '노랑', green: '초록', blue: '파랑', purple: '보라', pink: '분홍', mono: '흑백', dark: '어두운 방' },
  font: { sans: '고딕', round: '둥근 글꼴', hand: '손글씨' },
  bg: { sky: '하늘 배경', gray: '회색 배경', white: '흰 배경', dark: '어두운 배경' },
  size: { s: '작은 글씨', m: '보통 글씨', l: '큰 글씨' } };

/**
 * [카톡: 은우, 초록, 손글씨] 의 쉼표 안쪽 → { room, look, unknown }
 * 알아듣지 못한 첫 낱말은 방 이름, 그다음부터는 unknown
 * @param {string} inside
 */
export function parseMessengerHeader(inside) {
  /** @type {Record<string, any>} */
  const look = {};
  let room = '';
  const unknown = [];
  for (const raw of String(inside ?? '').split(/[,，|]/)) {
    const word = raw.trim().replace(/\s+/g, ' ');
    if (!word) continue;
    const named = word.match(/^방\s*(?:이름)?\s*[:=]\s*(.+)$/);
    const hit = MESSENGER_LOOK_WORDS[word];
    const paint = readPaintPart(word);
    if (named) room = named[1].trim();
    else if (hit) {
      const [key, value] = hit;
      // 기본값으로 돌리는 낱말(1 보임 등)은 설정에서 빼면 같음
      if ((key === 'read' || key === 'avatar') && value === true) delete look[key];
      else if (key === 'time' && value === false) delete look[key];
      else look[key] = value;
    } else if (paint && PAINT_KINDS.messenger.includes(paint[0])) look.paint = { ...look.paint, [paint[0]]: paint[1] };
    else if (!room) room = word.slice(0, 30);
    else unknown.push(word);
  }
  return { room, look, unknown };
}

/**
 * 방 설정 → 글에 넣을 줄. 아무 설정도 없으면 그냥 [카톡]
 * @param {{ room?: string, look?: Record<string, any> }} spec
 */
export function messengerHeader({ room = '', look = {} } = {}) {
  const words = [];
  const name = String(room).replace(/[,，|\]\[]/g, ' ').trim();
  if (name) words.push(MESSENGER_LOOK_WORDS[name] || readPaintPart(name) ? `방: ${name}` : name);
  for (const key of ['theme', 'font', 'bg', 'size']) if (look[key] && LOOK_WORD_OF[key][look[key]]) words.push(LOOK_WORD_OF[key][look[key]]);
  if (look.read === false) words.push('1 숨김');
  if (look.time === true) words.push('시간 보임');
  if (look.avatar === false) words.push('프로필 숨김');
  if (look.animation === 'typewriter') words.push('한 글자씩 타이핑');
  if (look.animation === 'pop') words.push('문장 전체 톡');
  if (look.hideTyping === true) words.push('입력 중 숨김');
  words.push(...paintWords(look.paint));
  return words.length ? `[카톡: ${words.join(', ')}]` : '[카톡]';
}

/** 말풍선 끝의 (3초 뒤 읽음) */
const READ_AFTER = /\s*[（(]\s*(\d+(?:\.\d+)?)\s*초\s*(?:뒤|후)?\s*읽음\s*[)）]\s*$/;

/** @type {Record<string, PhoneAppKind>} */
/** 화면 블록 머리 줄 낱말 → 블록 */
/** [배경: ○○] 장소 낱말 → 장소 배경 이름 (앞의 낱말이 대표, 뒤는 같은 뜻) */
export const PLACE_WORDS = {
  체육관: 'gym', 코트: 'gym',
  교실: 'classroom', '방과 후 교실': 'classroom',
  버스: 'bus', '차 안': 'bus',
  빗속: 'rain', 비: 'rain',
  카페: 'cafe', 자취방: 'cafe',
  밤하늘: 'night', 옥상: 'night',
  복도: 'corridor', 지하: 'corridor',
  기본: 'paper', 종이: 'paper',
};
export const SCREEN_WORDS = { 스토리형블럭: 'story_vn', 티켓: 'ticket', 주파수: 'tune', 라디오: 'tune', 무전기: 'tune', 손전등: 'flashlight', 캐비닛: 'flashlight', 보관함: 'flashlight', 조각퍼즐: 'jigsaw', 타이머: 'timer', 제한시간: 'timer', 글리치: 'glitch', 화면변조: 'rewrite', 독자호명: 'address', 잠금장치: 'lock', 자물쇠: 'lock', 침묵: 'silence', 증거수집: 'evidence', 증거: 'evidence', 추리조합: 'deduce', 추리: 'deduce', 안내문: 'poster', 벽보: 'poster', 공지: 'poster', 익명게시판: 'anon', 학교게시판: 'school', 커뮤게시판: 'talk', 팬게시판: 'fan', 포스트잇: 'postit', 중고거래: 'market', DM: 'dm', 디엠: 'dm', 스토리: 'story', 배달: 'delivery', 방송: 'live', 라이브: 'live', 인방: 'live', 디코: 'guild', 디스코드: 'guild', 서버채팅: 'guild', 디코통화: 'discord_voice', 디스코드통화: 'discord_voice', '3D종이': 'paperboard', 종이보드: 'paperboard', 서류: 'document_sheet', 여권도장: 'passport', 여권: 'passport', 입국심사: 'passport', 입국도장: 'passport', X: 'twitter_x', X타임라인: 'twitter_x', 엑스: 'twitter_x', 트위터: 'twitter_x' };
/** 글리치 세기 낱말 */
export const GLITCH_WORDS = { 약함: 'weak', 약하게: 'weak', 보통: 'normal', 강함: 'strong', 강하게: 'strong', 세게: 'strong' };
/** "30" "30초" "1분 30초" "1.5분" → ms (못 읽으면 NaN) */
export function readDuration(s) {
  const src = String(s ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(src)) return Math.round(Number(src) * 1000);
  const m = src.match(/^(?:(\d+(?:\.\d+)?)\s*분)?\s*(?:(\d+(?:\.\d+)?)\s*초)?$/);
  if (!m || (!m[1] && !m[2])) return NaN;
  return Math.round((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 1000);
}
/** 증거 분류 낱말 */
export const EVIDENCE_WORDS = { 사진: 'photo', 문서: 'document', 서류: 'document', 쪽지: 'document', 메모: 'document', 물건: 'object', 물품: 'object', 기록: 'record', 증언: 'testimony', 진술: 'testimony' };
/** 이름 → 기억 이름에 쓸 수 있는 글자만 (띄어쓰기는 _) */
const safeName = (s) => String(s).trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 24);
/** 포스트잇 색 낱말 */
export const POSTIT_COLOR_WORDS = { 노랑: 'yellow', 분홍: 'pink', 하늘: 'sky', 연두: 'green', 보라: 'purple' };
/** 스토리 배경 그림: 사진 설명에 이 낱말이 있으면 그 배경 (배경: 낱말 로 직접 골라도 됨) */
export const STORY_BACKDROP_WORDS = { 비: 'rain', 밤: 'night', 노을: 'dusk', 바다: 'sea', 눈: 'snow', 카페: 'cafe', 커피: 'cafe', 꽃: 'bloom', 벚꽃: 'bloom' };
/** 중고거래 상태 낱말 */
/**
 * 게시판 댓글 줄 앞 [01.19 · 좋아요 122 · 2초 뒤 · 회색] → { date, likes, delay(ms), gray }
 * 낱말이 하나라도 아니면 null (그 대괄호는 댓글 설정이 아니에요)
 * @param {string} inside 대괄호 안 글
 */
export function readBoardCommentMeta(inside) {
  const parts = inside.split(/\s*[·•]\s*/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return null;
  /** @type {{ date?: string, likes?: number, delay?: number, gray?: true }} */
  const out = {};
  for (const p of parts) {
    const likes = p.match(/^(?:좋아요|공감|♡)\s*(\d{1,7})$/);
    const wait = p.match(/^(\d+(?:\.\d+)?)\s*초(?:\s*(?:뒤|후))?$/);
    if (likes && out.likes === undefined) out.likes = Number(likes[1]);
    else if (wait && out.delay === undefined && Number(wait[1]) >= 0.1 && Number(wait[1]) <= 60) out.delay = Math.round(Number(wait[1]) * 1000);
    else if (p === '회색' && !out.gray) out.gray = true;
    else if (out.date === undefined && /^(?:\d{1,4}[./-]\d{1,2}(?:[./-]\d{1,2})?|방금|어제|\d{1,3}\s*(?:분|시간|일)\s*전)$/.test(p)) out.date = p;
    else return null;
  }
  return out;
}

export const MARKET_STATUS_WORDS = { 판매중: 'selling', 예약중: 'reserved', 거래완료: 'sold' };
/** "9,500원" → 9500 */
const won = (s) => Number(String(s ?? '').replace(/[^\d]/g, '')) || 0;

/** @type {Record<string, PhoneAppKind>} */
export const PHONE_APP_WORDS = { 메시지: 'messages', 문자: 'messages', 통화: 'call', 메모: 'notes', 사진: 'gallery', 갤러리: 'gallery', SNS: 'sns', 녹음: 'voice' };

/** 인물 색 (본문 데이터에 들어가는 색이라 #RRGGBB) */
const CHARACTER_COLORS = ['#4C7BE5', '#D9576B', '#3FA584', '#B57BDB', '#E08A3C', '#5B8FA8', '#C9A227', '#7A86B6'];

/** 새 글을 열면 미리 들어 있는 10줄 샘플 */
export const SAMPLE_TEXT = `# 비 오는 밤
창밖으로 빗소리가 번졌다. {이름:은} 휴대폰을 내려다봤다.
@은우: 자?
[망설임] @은우: 아까 한 말, 진심이었어
@나: …무슨 말?
[시스템: 선택] 은우에게 답장할까요?
? 답장을 보낸다
  화면 너머로 '1'이 금방 사라졌다.
? 모른 척 잠든다 -> #다음 날 아침
# 다음 날 아침
[다음 날] [느림] @은우: 잘 잤어?`;

/**
 * @param {string} source 작가가 쓴 글 전체
 * @param {{ id?: string, title?: string, author?: string, nameDefault?: string }} [options]
 * @returns {ParseResult}
 */
export function parseStory(source, options = {}) {
  const lines = normalizeDreamTokens(String(source ?? '')).replace(/\r\n?/g, '\n').split('\n');
  /** @type {ParseIssue[]} */
  const issues = [];
  const warn = (line, message) => issues.push({ line, severity: 'warning', message });
  const fail = (line, message) => issues.push({ line, severity: 'error', message });

  /** @type {Array<{ id: string, title: string, line: number, blocks: any[] }>} */
  const scenes = [];
  /** @type {Map<string, string>} 인물 이름 → id */
  const people = new Map();
  /** @type {Record<string, any>} */
  const variables = {};
  /** @type {Array<{ text: string, flag: string, line: number }>} */
  const choices = [];
  // 원고 탐색용 위치. Story에 들어가지 않으므로 발행/백업 데이터에는 남지 않아요.
  /** @type {Map<number, {sceneId: string, block: any, textAt?: number, column?: number, length?: number, sourceLength?: number, messageAt?: number}>} */
  const anchors = new Map();
  const authored = new Map();
  let sourceLine = 0;
  let cutOnBubble = false;
  /** @type {Record<string, { title: string }>} */
  const endings = {};
  /** @type {Array<{ target: any, key: string, title: string, line: number }>} 장면 이름 → id는 끝에서 연결 */
  const gotoRefs = [];
  let chars = 0;

  // 지금 이어 쓰는 중인 것들
  let scene = null;
  let narr = null; // 지문 문단
  let chat = null; // 대화창
  let optionsHost = null; // ? 줄이 붙을 곳 (선택지 블록 또는 시스템창)
  let lastOption = null; // 들여쓴 반응이 붙을 선택지 {flag}
  let phone = null; // 들여쓴 앱이 붙을 휴대폰
  let lastApp = null;
  /** @type {any} 들여쓴 줄이 이어 붙을 문서 문단 (메모장 파일·공문서) */
  let docBlock = null;
  /** @type {any} 들여쓴 파일이 붙을 컴퓨터 */
  let desktop = null;
  /** @type {any} */
  let lastFile = null;
  /** @type {any} 들여쓴 줄이 붙을 화면 블록 (게시판·포스트잇·앱 화면) */
  let screen = null;
  /** @type {{ cond: Condition } | null} [조건: …]을 혼자 쓰면 다음 빈 줄까지 이 조건 */
  let section = null;
  /** @type {Condition[]} [아니면]이 뒤집을 바로 위 [조건]들 */
  let condChain = [];
  /** @type {Array<{ name: string, number: boolean, line: number }>} 조건에 쓴 기억 (끝에서 정의됐는지 검사) */
  const condUses = [];
  /** @type {string[]} 침묵 플래그 (s1, s2…) */
  const silences = [];
  let lockCount = 0;
  let deduceCount = 0;
  /** @type {Array<{ block: any, line: number }>} 제한 시간 (끝에서 선택지·잠금장치가 붙었는지 검사) */
  const timers = [];
  /** @type {Array<{ name: string, line: number }>} 추리 조합에 쓴 증거 (끝에서 모으는 곳이 있는지 검사) */
  const evidenceUses = [];
  /** @type {any} [전화: 해원] ~ [전화종료] 사이 (통화 중) */
  let call = null;
  let callCount = 0;
  /** @type {{ delay?: number, hesitate?: true, withPrevious?: true, divider?: string, dividerLine?: number, room?: { room: string, look: Record<string, any>, line: number }, time?: string }} 다음 말풍선에 적용 (room = [카톡] 방 설정) */
  let pending = {};

  const newScene = (title, line) => {
    scene = { id: `s${scenes.length + 1}`, title, line, blocks: [] };
    scenes.push(scene);
    narr = chat = optionsHost = lastOption = phone = lastApp = docBlock = desktop = lastFile = screen = section = null;
    condChain = [];
  };

  /**
   * 기억 변수 만들기 (처음 쓰일 때). 이름 규칙에 안 맞으면 오류
   * @returns {boolean} 쓸 수 있는 이름인지
   */
  const declareVar = (name, type, line, label = name) => {
    if (!VAR_NAME.test(name) || reservedName(name)) {
      fail(line, `"${name}"는 기억 이름으로 쓸 수 없어요. (한글·영문·숫자·밑줄, 30자까지. c1·m1·s1처럼 글자+숫자만인 이름은 자동 이름이라 안 돼요)`);
      return false;
    }
    const had = variables[name];
    if (had && had.type !== type) {
      warn(line, `"${name}"는 위에서 ${had.type === 'flag' ? '예/아니오' : '숫자'} 기억으로 썼어요. 한 이름은 한 가지로만 써 주세요.`);
      return true;
    }
    if (!had) variables[name] = type === 'flag' ? { type, initial: false, label, hidden: true } : { type, initial: 0, label, hidden: true };
    return true;
  };

  /**
   * "해원을_믿음, 신뢰 +1, 의심 = 0, 거짓말 = 아니오" → effects
   * @returns {any[]}
   */
  const parseMemory = (src, line) => {
    const effects = [];
    for (const part of src.split(/\s*[,，]\s*/).filter(Boolean)) {
      const m = part.match(/^([^\s=+\-]+)\s*(?:(\+=|-=|=|\+|-)\s*(.*))?$/);
      if (!m) {
        fail(line, `기억 "${part}"를 읽을 수 없어요. (예: 해원을_믿음 / 신뢰 +1 / 의심 = 0)`);
        continue;
      }
      const [, name, op, rawValue = ''] = m;
      const value = rawValue.trim();
      if (!op) {
        if (declareVar(name, 'flag', line)) effects.push({ set: name, value: true });
      } else if (op === '=' && /^(예|네|응|켬|true|아니오|아니요|아니|끔|false)$/i.test(value)) {
        if (declareVar(name, 'flag', line)) effects.push({ set: name, value: /^(예|네|응|켬|true)$/i.test(value) });
      } else if (/^\d+(\.\d+)?$/.test(value)) {
        const n = Number(value);
        if (!declareVar(name, 'number', line)) continue;
        if (op === '=') effects.push({ set: name, value: n });
        else effects.push({ add: name, value: op.startsWith('-') ? -n : n });
      } else fail(line, `기억 "${part}": ${op} 뒤에는 숫자(또는 예/아니오)를 써 주세요.`);
    }
    return effects;
  };

  /** [조건: …] 글 → 조건 객체 (기억 이름은 끝에서 정의됐는지 검사) */
  const readCondition = (src, line) => {
    const { cond, names, error } = parseCondition(src);
    if (error) {
      fail(line, `조건을 읽을 수 없어요: ${error}`);
      return null;
    }
    for (const n of names) condUses.push({ ...n, line });
    return cond;
  };
  const ensureScene = (line) => { if (!scene) newScene('', line); };
  const condKey = (cond) => (cond ? JSON.stringify(cond) : '');
  /** @param {any} block @param {Condition | null} cond */
  const push = (block, cond) => {
    if (cond) block.if = cond;
    scene.blocks.push(block);
    if (!authored.has(sourceLine)) authored.set(sourceLine, []);
    authored.get(sourceLine).push({ sceneId: scene.id, block });
    if (!['goto', 'memory', 'pause', 'rename', 'mood', 'stage', 'callend'].includes(block.type) && !anchors.has(sourceLine)) {
      anchors.set(sourceLine, { sceneId: scene.id, block });
    }
    return block;
  };
  const characterId = (name) => {
    if (name === '나') return 'me';
    if (!people.has(name)) people.set(name, `c${people.size + 1}`);
    return /** @type {string} */ (people.get(name));
  };
  const flushDivider = (line, cond) => {
    if (!pending.divider) return;
    push({ type: 'break', style: 'time', text: pending.divider }, cond);
    delete pending.divider;
  };

  // ── 전화 ──
  /** 통화 안의 줄은 '전화를 받았을 때만' 보임 */
  const callCond = (cond) => {
    if (!call?.acc) return cond;
    const acc = { flag: call.acc };
    if (cond && condKey(cond).includes(`"flag":"${call.acc}"`)) return cond;
    return cond ? { all: [acc, cond] } : acc;
  };
  /** 통화 끝 표시 (cut: 뚝 끊김) */
  const hangup = (cond, cut = false) => push(cut ? { type: 'callend', cut: true } : { type: 'callend' }, cond);
  const endCall = (cut = false) => {
    if (!call) return;
    hangup(callCond(call.cond), cut);
    call = null;
    optionsHost = null;
  };
  /** [전화: 해원] / [전화: 해원, 발신] / [전화: 해원, 이어서] */
  const startCall = (arg, line, cond) => {
    endCall();
    narr = chat = optionsHost = lastOption = null;
    const parts = arg.split(/\s*[,，]\s*/).filter(Boolean);
    const mode = (w) => /^(수신|발신|이어서|계속)$/.test(w);
    const name = parts.find((p) => !mode(p)) ?? '';
    if (!name) return fail(line, '누구의 전화인지 써 주세요. 예: [전화: 해원]');
    const from = characterId(name);
    if (from === 'me') return fail(line, '[전화: 나]는 쓸 수 없어요. 전화 건(받는) 상대 이름을 써 주세요.');
    if (parts.some((p) => p === '이어서' || p === '계속')) {
      // 다른 장면에서 통화를 이어 갈 때: 받기/거절 없이 통화 화면만
      call = { from, name, acc: null, cond, cur: null, settings: false };
      return;
    }
    callCount += 1;
    const acc = `l${callCount}`;
    variables[acc] = { type: 'flag', initial: false, label: `전화 받음: ${name}`, hidden: true };
    const base = `전화_${safeName(name)}`;
    /** @type {any} */
    const block = { type: 'call', from, lines: [], open: true, accept: { effects: [{ set: acc, value: true }] }, decline: { effects: [] } };
    if (declareVar(`${base}_받음`, 'flag', line, `${name} 전화 받음`)) block.accept.effects.push({ set: `${base}_받음`, value: true });
    if (declareVar(`${base}_거절`, 'flag', line, `${name} 전화 거절`)) block.decline.effects.push({ set: `${base}_거절`, value: true });
    if (parts.includes('발신')) {
      block.outgoing = true;
      delete block.decline;
    }
    push(block, cond);
    call = { from, name, acc, cond, block, cur: { block, key: '' }, settings: true, line };
  };
  /** 통화 중 대사가 붙을 블록 (조건이 바뀌거나 선택지 뒤면 이어지는 통화 블록을 새로) */
  const callTarget = (cond) => {
    const key = condKey(cond);
    if (call.cur && call.cur.key === key) return call.cur.block;
    const block = push({ type: 'call', from: call.from, cont: true, open: true, lines: [], ...(call.theme ? { theme: call.theme } : {}) }, callCond(cond));
    call.cur = { block, key };
    return block;
  };
  /**
   * 통화 중인 줄이면 처리하고 true
   *   번호: · 상태: 발신 · 거절: #장면 / 불가 · 기억: · 거절기억:   (머리 줄 바로 아래)
   *   @해원: 대사 / [잡음] / [끊김] / [정적: 3초] / [망설임] / 그냥 글 = 통화 속 지문
   */
  const callLine = (t, line, cond) => {
    if (call.settings) {
      const kv = t.match(/^(번호|화면|상태|거절|거절하면|기억|받으면|거절기억)\s*[:：]\s*(.*)$/);
      if (kv) {
        const [, key, value] = kv;
        const block = call.block;
        if (key === '번호') block.number = value.trim().slice(0, 20);
        else if (key === '화면') {
          if (/^(밝게|밝은|라이트|light)$/i.test(value.trim())) { block.theme = 'light'; call.theme = 'light'; }
          else if (/^(어둡게|어두운|다크|dark)$/i.test(value.trim())) { delete block.theme; delete call.theme; }
          else warn(line, '화면은 밝게 또는 어둡게로 써 주세요.');
        }
        else if (key === '상태') {
          if (/발신/.test(value)) { block.outgoing = true; delete block.decline; }
          else if (!/수신/.test(value)) warn(line, '상태는 수신(걸려 온 전화) 또는 발신(내가 건 전화)으로 써 주세요.');
        } else if (key === '거절' || key === '거절하면') {
          if (/^(불가|안\s*됨|없음|아니오)$/.test(value.trim())) delete block.decline;
          else if (block.decline) sceneRef(block.decline, 'goto', value.trim(), line, '거절');
          else warn(line, '내가 건 전화(발신)는 거절할 수 없어요.');
        } else if (key === '기억' || key === '받으면') block.accept.effects.push(...parseMemory(value, line));
        else if (block.decline) block.decline.effects.push(...parseMemory(value, line));
        return true;
      }
      call.settings = false;
    }
    const said = t.match(/^@\s*([^:：]{1,20})[:：]\s?(.*)$/);
    if (said) {
      const from = characterId(said[1].trim());
      const text = said[2];
      if (!text.trim()) warn(line, '통화 대사가 비어 있어요.');
      callTarget(cond).lines.push(from === call.from ? { text } : { from, text });
      chars += text.length;
      narr = null;
      return true;
    }
    const fx = t.match(/^\[(잡음|노이즈|끊김|정적|망설임)(?:\s*:\s*([^\]]*))?\]$/);
    if (fx) {
      const lines = callTarget(cond).lines;
      if (fx[1] === '잡음' || fx[1] === '노이즈') lines.push({ fx: 'noise' });
      else if (fx[1] === '끊김') lines.push({ fx: 'cut' });
      else {
        const sec = Number((fx[2] ?? '').match(/(\d+(?:\.\d+)?)/)?.[1] ?? 2);
        lines.push({ pause: Math.round(Math.min(10, Math.max(0.3, sec)) * 1000) });
      }
      return true;
    }
    if (!/^(\[|\?|->|\/\/|#)/.test(t)) {
      callTarget(cond).lines.push({ note: t }); // (숨을 고르는 소리) 같은 통화 속 지문
      chars += t.length;
      return true;
    }
    call.cur = null; // 다른 블록이 끼면, 다음 대사는 새 통화 블록에 (순서 유지)
    return false;
  };

  const sportTime = (raw, limit, line, unit, fromText = (v) => Number(v), field = '시간') => {
    if (!raw) return limit[2];
    const value = fromText(raw);
    if (!Number.isInteger(value) || value < limit[0] || value > limit[1]) {
      fail(line, `${field}: ${limit[0]}~${limit[1]}${unit} 사이로 써 주세요.`);
      return limit[2];
    }
    return value;
  };

  const startSport = (name, arg, prompt, line, cond) => {
    const type = name === '버저비터' ? 'qte' : name === '리시브' ? 'receive'
      : Object.entries(SPORT_LABELS).find(([, label]) => label.replace(/\s+/g, '').toLowerCase() === name.replace(/\s+/g, '').toLowerCase())?.[0];
    /** @type {any} */
    let block = { type, prompt, ...Object.fromEntries(outcomeKeys(type).map((key) => [key, { effects: [] }])) };
    if (type === 'qte') {
      const [time = '', taps = '', ...rest] = arg.split('|').map((v) => v.trim());
      if (rest.length) fail(line, '버저비터는 [버저비터: 5 | 3]처럼 초와 탭 수를 적어요.');
      block.matchClock = true;
      block.time = sportTime(time, [...MATCH_FINAL_SECONDS, 5], line, '초', (v) => Number(v.replace(/\s*초$/, '')));
      block.taps = sportTime(taps, [...MATCH_FINAL_TAPS, 3], line, '회', (v) => Number(v.replace(/\s*회$/, '')), '목표 탭 수');
      block.success = { effects: [] };
      block.fail = { effects: [] };
    }
    // [타이밍 맞추기: 1800 | 🏀] / [공잡기: 2.2초 | ⚽] → 시간과 공 모양 (이모지)
    const ballArg = () => {
      let time = '';
      const rest = [];
      for (const part of arg.split('|').map((v) => v.trim()).filter(Boolean)) {
        if (!time && !readFxOptions([part], ['glyph']).options.glyph) time = part;
        else rest.push(part);
      }
      const { options, bad } = readFxOptions(rest, ['glyph']);
      if (bad.length) fail(line, `공 모양은 이모지 하나로 써 주세요. 예: [${name}: 1800 | 🏀]`);
      if (options.glyph) block.ball = options.glyph;
      return time;
    };
    if (type === 'receive') block.speedMs = sportTime(ballArg(), SPORT_LIMITS.receiveMs, line, 'ms',
      (v) => v.endsWith('초') ? readDuration(v) : Number(v.replace(/\s*ms$/i, '')));
    if (type === 'highfive') {
      block.character = arg;
      block.text = '';
      block.effects = [];
      if (arg.length > SPORT_LIMITS.title) fail(line, '하이파이브 상대 이름은 80자까지 쓸 수 있어요.');
    }
    if (type === 'cheer') {
      const [rawSeconds = '', rawTaps = '', ...rest] = arg.split('|').map((v) => v.trim());
      if (rest.length) fail(line, '응원게이지는 [응원게이지: 6 | 15]처럼 시간과 목표 탭 수를 적어요.');
      block.seconds = sportTime(rawSeconds, SPORT_LIMITS.cheerSeconds, line, '초', (v) => Number(v.replace(/\s*초$/, '')));
      block.targetTaps = sportTime(rawTaps, SPORT_LIMITS.cheerTaps, line, '회', (v) => Number(v.replace(/\s*회$/, '')), '목표 탭 수');
    }
    if (type === 'eyecontact') block.seconds = sportTime(arg, SPORT_LIMITS.eyeSeconds, line, '초', (v) => Number(v.replace(/\s*초$/, '')));
    if (type === 'windowdraw') {
      block.hint = arg || '반쪽 하트';
      delete block.fail;
    }
    if (type === 'inkdraw') {
      const look = Object.keys(INK_SURFACES).find((k) => INK_SURFACES[k] === arg.replace(/\s+/g, ''));
      if (arg && !look) fail(line, '이어그리기 양식은 창문 또는 눈밭이에요. 예: [이어그리기: 눈밭]');
      Object.assign(block, { surface: look ?? 'window', strokes: [], speed: INK_LIMITS.speed[2] });
      delete block.fail;
    }
    if (type === 'wires') {
      Object.assign(block, { look: 'box', level: 'easy' });
      for (const word of arg.split('|').map((v) => v.trim()).filter(Boolean)) {
        const look = Object.entries(WIRE_LOOKS).find(([, label]) => label === word)?.[0], level = Object.entries(WIRE_LEVELS).find(([, label]) => label === word)?.[0];
        if (look) block.look = look;
        else if (level) block.level = level;
        else fail(line, `전선 끼우기 모양은 배전함·방송실·우주선, 난이도는 쉬움·보통·어려움이에요. 예: [전선 끼우기: 배전함 | 어려움]`);
      }
      Object.assign(block, WIRE_DEFAULTS[block.level]);
    }
    if (type === 'bench') {
      const [rawTime = '', mode = '', ...rest] = arg.split('|').map((v) => v.trim());
      if (rest.length || (mode && !['순서', '움직임', 'order', 'moving'].includes(mode))) {
        fail(line, '작전타임 방식은 순서 또는 움직임이에요. 예: [작전타임: 15 | 순서]');
      }
      block.time = sportTime(rawTime, SPORT_LIMITS.benchSeconds, line, '초', (v) => Number(v.replace(/\s*초$/, '')));
      block.mode = ['움직임', 'moving'].includes(mode) ? 'moving' : 'order';
      block.items = [...BENCH_ITEMS];
    }
    if (type === 'catchball') block.durationMs = sportTime(ballArg(), SPORT_LIMITS.catchMs, line, 'ms',
      (v) => v.endsWith('초') ? readDuration(v) : Number(v.replace(/\s*ms$/i, '')));
    if (type === 'mvpnote') block = { type, title: arg, stats: '', prompt, options: [] };
    if (prompt.length > SPORT_LIMITS.prompt || (type === 'mvpnote' && arg.length > SPORT_LIMITS.title) ||
        (type === 'windowdraw' && arg.length > SPORT_LIMITS.prompt)) fail(line, '제목이나 안내 문구가 너무 길어요.');
    chars += prompt.length;
    push(block, cond);
    screen = { kind:'sport', block, line, loose:false, lastCandidate:null };
  };

  /**
   * 한 줄 처리
   * @param {string} t 들여쓰기를 뺀 글
   * @param {number} line 줄 번호(1부터)
   * @param {Condition | null} cond 이 줄에 붙는 조건
   */
  const handle = (t, line, cond) => {
    // [전화종료] / [전화끊김] / [전화종료: 끊김]
    const hang = t.match(/^\[(?:전화|통화)\s*(종료|끝|끊김)(?:\s*:\s*([^\]]*))?\]$/);
    if (hang) {
      if (!call) return warn(line, `${t} 위에 [전화: 이름]이 없어요.`);
      endCall(hang[1] === '끊김' || /끊김/.test(hang[2] ?? ''));
      return;
    }
    const callHead = t.match(/^\[(?:전화|통화)(?:\s*:\s*([^\]]*))?\]$/);
    if (callHead) return startCall(callHead[1] ?? '', line, cond);
    if (call) {
      if (callLine(t, line, cond)) return;
      cond = callCond(cond);
    }
    // [기억: 해원을_믿음, 신뢰 +1] → 화면에는 안 보이고 기억만 저장
    const mem = t.match(/^\[기억\s*:\s*([^\]]*)\]\s*(.*)$/);
    if (mem) {
      narr = null;
      const effects = parseMemory(mem[1], line);
      if (effects.length) push({ type: 'memory', effects }, cond);
      if (mem[2].trim()) handle(mem[2].trim(), line, cond);
      return;
    }

    // [조건: 식] 글 / [아니면] 글 / [침묵했다면] 글 — 글이 없으면 다음 빈 줄까지
    const condTag = t.match(/^\[(조건\s*:\s*([^\]]*)|아니면|그 ?외|침묵했다면)\]\s*(.*)$/);
    if (condTag) {
      let own = null;
      if (condTag[2] !== undefined) {
        own = readCondition(condTag[2], line);
        if (!own) return;
        condChain.push(own);
      } else if (condTag[1].startsWith('침묵')) {
        const flag = silences[silences.length - 1];
        if (!flag) return fail(line, '[침묵했다면] 위에 [침묵: 10초] 블록이 없어요.');
        own = { flag };
      } else {
        if (!condChain.length) return fail(line, '[아니면] 바로 위에 [조건: …]이 없어요.');
        own = condChain.length === 1 ? { not: condChain[0] } : { all: condChain.map((c) => ({ not: c })) };
        condChain = [];
      }
      const both = cond ? { all: [cond, own] } : own;
      narr = null;
      chat = null;
      if (condTag[3].trim()) handle(condTag[3].trim(), line, both);
      else section = { cond: both };
      return;
    }

    // [선택했다면: 선택지 문장] → 그 선택지를 골랐던 독자에게만 / [봤다면: 비밀 글] → 비밀 잉크를 본 독자에게만
    const ifMatch = t.match(/^\[(?:선택했다면|봤다면)\s*:\s*([^\]]+)\]\s*(.*)$/);
    if (ifMatch) {
      const picked = findChoice(choices, ifMatch[1]);
      if (!picked) fail(line, `"${ifMatch[1].trim()}" 선택지(또는 비밀 글)를 위쪽에서 찾을 수 없어요. 문장을 똑같이 써 주세요.`);
      const own = picked ? { flag: picked.flag } : null;
      const both = own && cond ? { all: [cond, own] } : own ?? cond;
      if (ifMatch[2].trim()) handle(ifMatch[2].trim(), line, both);
      return;
    }

    const ambience = t.match(/^\[배경음\s*[:：]\s*([^\]]+)\]\s*(.*)$/);
    if (ambience) {
      const key = ambience[1].trim();
      const inline = ambience[2].trim();
      const mode = /^(?:비|빗소리)$/.test(key) ? 'rain' : /^(?:끊기|끄기|무음)$/.test(key) ? 'cut' : null;
      if (!mode) {
        warn(line, '배경음은 [배경음: 빗소리] 또는 [배경음: 끊기]로 써 주세요.');
        if (inline) handle(inline, line, cond);
        return;
      }
      // 말풍선 앞에서 끊으면 대기 시간은 유지하고, 실제 말풍선이 뜰 때만 끊어요.
      if (mode === 'cut' && !call && /^(?:\[(?:느림|빠름|망설임)\]\s*)*@\s*[^:：]{1,20}[:：]/.test(inline)) {
        const previous = cutOnBubble;
        cutOnBubble = true;
        try { handle(inline, line, cond); } finally { cutOnBubble = previous; }
        return;
      }
      narr = chat = null;
      push({ type: 'ambient', mode }, cond);
      if (inline) handle(inline, line, cond);
      return;
    }

    const transition = t.match(/^\[전환\s*[:：]\s*([^\]\r\n]+?)\s*\]\s*(.*)$/);
    const [cutWord, cutOption] = transition ? transition[1].split(/\s*[·・]\s*/) : [];
    const style = transition && CUT_WORDS.get(cutWord.trim());
    if (transition && style) {
      narr = chat = null;
      const text = transition[2].trim();
      if (style === 'date' && !text) return fail(line, '[전환: 날짜] 뒤에 시각이나 날짜 한 줄을 써 주세요.');
      if (style === 'title') {
        const [big = '', kicker = '', sub = '', ...extra] = text.split('|').map((v) => v.trim());
        if (!big) return fail(line, '[전환: 타이틀] 뒤에 큰 글을 써 주세요. 예: [전환: 타이틀] 사흘 뒤 | CHAPTER 03 | 해월고 · 오후 4시');
        if (extra.length) warn(line, '타이틀은 큰 글 | 위 작은 글 | 아래 작은 글, 세 칸까지예요.');
        push(normalizeCutCard({ type: 'cut', style, text: big, kicker, sub }), cond);
        chars += big.length;
        return;
      }
      push(style === 'date' ? { type:'cut', style, text } : { type:'cut', style }, cond);
      if (style === 'date') chars += text.length;
      else if (text) handle(text, line, cond);
      return;
    }

    const song = t.match(/^\[유튜브\s*노래(?:\s*[:：]\s*([^\]]*))?\]$/);
    if (song) {
      narr = chat = null;
      const [youtubeUrl, start, end, title, ...rest] = (song[1] ?? '').split('|').map((part) => part.trim());
      if (rest.length || !title || title.length > 120) {
        return fail(line, '[유튜브노래: URL | 시작초 | 끝초 | 곡제목] 순서로 써 주세요. 제목은 120자 이내예요.');
      }
      const clip = youtubeClip(youtubeUrl, start, end);
      if (!clip) return fail(line, '유튜브 주소와 0 이상의 정수 초를 써 주세요. 끝초는 시작초보다 커야 해요.');
      push({ type: 'music', title, youtubeUrl, startSec: clip.startSec, endSec: clip.endSec }, cond);
      chars += title.length;
      return;
    }

    const sport = t.match(/^\[(눈맞춤|창문그림|이어\s*그리기|전선\s*끼우기|작전타임|공잡기|MVP수첩|리시브|타이밍\s*맞추기|하이파이브|응원게이지|버저비터)(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/i);
    if (sport) {
      narr = chat = null;
      return startSport(sport[1], sport[2]?.trim() || '', sport[3].trim(), line, cond);
    }

    const vault = t.match(/^\[금고퍼즐\s*[:：]\s*([^\]]+)\]\s*(.*)$/);
    if (vault) {
      narr = chat = null;
      const name = vault[1].trim();
      const puzzle = VAULT_PUZZLES.find((id) => id === name || VAULT_LABELS[id] === name);
      if (!puzzle) return fail(line, '장치·퍼즐 메뉴에서 금고 퍼즐 이름을 골라 주세요.');
      const block = vaultExample(puzzle);
      if (vault[2]) {
        let spec;
        try { spec = JSON.parse(vault[2]); }
        catch { return fail(line, '퍼즐 설정은 예시와 같은 JSON 형식으로 써 주세요.'); }
        if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return fail(line, '퍼즐 설정을 확인해 주세요.');
        const data = vaultData(puzzle,spec.data ?? spec);
        if (!data) return fail(line, '이 퍼즐에 맞지 않는 설정이에요. 장치·퍼즐 메뉴의 예시에서 시작해 보세요.');
        block.data = data;
        for (const key of ['title','prompt','hint']) if (typeof spec[key] === 'string') block[key] = spec[key];
        if (typeof spec.success === 'string') block.success = {text:spec.success};
      }
      push(block,cond);
      chars += block.prompt.length;
      return;
    }

    const referee = t.match(/^\[(타임\s*아웃|시합\s*종료|경기\s*종료)\]\s*(.*)$/);
    if (referee) {
      narr = chat = null;
      const style = referee[1].replace(/\s/g, '') === '타임아웃' ? 'timeout' : 'end';
      const text = referee[2].trim();
      if (text.length > 300) return fail(line, '경기 안내 문구는 300자 이내로 써 주세요.');
      push({ type:'courtCall', style, text, sfx:REFEREE_CALLS[style].sound }, cond);
      chars += text.length;
      return;
    }

    const tape = t.match(/^\[테이핑(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/);
    if (tape) {
      narr = chat = null;
      const label = tape[1]?.trim() || '손목';
      const target = Object.entries(TAPING_TARGETS).find(([, name]) => name === label)?.[0];
      if (!target) return fail(line, '테이핑 부위는 손목·검지·중지·약지·새끼손가락 중 하나로 써 주세요.');
      const text = tape[2].trim();
      if (text.length > 300) return fail(line, '테이핑 뒤에 보여 줄 문장은 300자 이내로 써 주세요.');
      push({ type:'courtTaping', target, text }, cond);
      chars += text.length;
      return;
    }

    // [일지: 연습 노트 | 4월 12일 | 위] + 아래 줄(빈 줄까지) = 오늘 쓸 일지. 같은 이름의 일지는 다음에 어제 장을 넘기고 써요.
    const journal = t.match(/^\[(?:일지|연습\s*노트|일기장)(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/);
    if (journal) {
      narr = chat = null;
      const [book = '', date = '', flipWord = '', ...rest] = (journal[1] ?? '').split('|').map((s) => s.trim());
      if (rest.length) warn(line, '일지에는 노트 이름 | 날짜 | 넘기는 방향(왼쪽·위) 세 칸만 써 주세요.');
      if (book.length > JOURNAL_LIMITS.book || date.length > JOURNAL_LIMITS.date) {
        return fail(line, `일지 이름은 ${JOURNAL_LIMITS.book}자, 날짜는 ${JOURNAL_LIMITS.date}자 이내로 써 주세요.`);
      }
      const flip = JOURNAL_FLIP_WORDS[flipWord.replace(/\s|으로|로|넘김|넘기기/g, '')];
      if (flipWord && !flip) warn(line, '넘기는 방향은 "왼쪽" 또는 "위"로 써 주세요. (왼쪽으로 할게요)');
      const block = push({ type: 'journal', book: book || '일지', ...(date ? { date } : {}), flip: flip ?? 'left', text: journal[2].trim() }, cond);
      chars += block.text.length;
      screen = { kind: 'journal', block, line, loose: true };
      return;
    }

    // [입금: 앱 이름] = 폰 은행 앱 입금 알림 / [통장정리: 은행 이름] = 종이 통장에 찍히는 입금 줄. 아래 줄(빈 줄까지)이 내용
    const deposit = t.match(/^\[(입금|통장\s*정리|통장\s*입금)(?:\s*[:：]\s*([^\]]*))?\]\s*$/);
    if (deposit) {
      narr = chat = null;
      const style = deposit[1] === '입금' ? 'app' : 'book';
      const bank = (deposit[2] ?? '').trim();
      if (bank.length > DEPOSIT_LIMITS.name) return fail(line, `은행·앱 이름은 ${DEPOSIT_LIMITS.name}자 이내로 써 주세요.`);
      const block = push({ type: 'deposit', style, bank: bank || DEPOSIT_DEFAULTS[style], from: '', amount: 0 }, cond);
      chars += bank.length;
      screen = { kind: 'deposit', block, line, loose: true };
      return;
    }

    // [사진첩: 제목] + 아래 줄(빈 줄까지) = 사진: img-… | 메모 / 사진: 글로 남긴 장면 / 마지막: 빈 장에 적을 글
    const album = t.match(/^\[(?:사진첩|앨범)(?:\s*[:：]\s*([^\]]*))?\]\s*$/);
    if (album) {
      narr = chat = null;
      const title = (album[1] ?? '').trim();
      if (title.length > ALBUM_LIMITS.title) return fail(line, `사진첩 제목은 ${ALBUM_LIMITS.title}자 이내로 써 주세요.`);
      const block = push({ type: 'album', ...(title ? { title } : {}), photos: [] }, cond);
      chars += title.length;
      screen = { kind: 'album', block, line, loose: true };
      return;
    }

    const court = t.match(/^\[(매니저\s*노트|점수판)(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/);
    if (court) {
      narr = chat = null;
      const label = court[2]?.trim() ?? '';
      const pages = court[3].split('|').map((part) => part.trim());
      if (pages.length > COURT_PAGE_LIMIT || pages.some((part) => !part)) {
        return fail(line, `[${court[1]}] 뒤에 | 로 나눠 1~${COURT_PAGE_LIMIT}개의 내용을 써 주세요.`);
      }
      if (court[1] === '점수판') {
        const teams = label.split('|').map((part) => part.trim());
        // [점수판: 우리 | 상대 | 색: 주황, 남색] → 팀마다 숫자 색 (정해 둔 색 이름이나 #색 코드만)
        let colors = null;
        const colorAt = teams.findIndex((part) => COURT_COLOR_PART.test(part));
        if (colorAt >= 2) {
          colors = readCourtColors(teams[colorAt]);
          if (!colors) warn(line, '점수판 색은 "색: 주황, 남색"처럼 두 팀 색을 쉼표로 적어 주세요. (빨강·주황·노랑·초록·하늘·파랑·보라·분홍·검정·남색… 또는 #색 코드, 원래 색은 "기본")');
          teams.splice(colorAt, 1);
          // 카드가 흰 종이라 너무 밝은 색은 안 보여요
          const light = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255 > 0.8; };
          if (colors?.some((hex) => hex && light(hex))) warn(line, '점수판 카드는 흰 종이라 너무 밝은 색(하양·크림·노랑 등)은 잘 안 보여요.');
        }
        const look = colors ? { colors } : {};
        // [점수판: 우리 | 상대 | 자동] 또는 | 자동 2초 → 점수가 저절로 넘어가요
        const autoWord = teams.length === 3 ? teams[2].match(/^(?:자동|실시간)(?:\s+(.+))?$/) : null;
        let auto;
        if (autoWord) {
          teams.pop();
          auto = autoWord[1] ? readDuration(autoWord[1].endsWith('초') ? autoWord[1] : `${autoWord[1]}초`) : 1600;
          if (!Number.isFinite(auto) || auto < 600 || auto > 5000) {
            warn(line, '자동 점수판은 0.6초~5초 사이로 써 주세요. (1.6초로 할게요)');
            auto = 1600;
          }
        }
        if (label && (teams.length !== 2 || teams.some((part) => !part || part.length > 24))) {
          return fail(line, '팀 이름은 24자 이내로 [점수판: 우리 팀 | 상대 팀]처럼 두 개 적어 주세요.');
        }
        if (pages.length === 1 && /(?:→|->)/.test(pages[0])) {
          const goal = readCourtGoal(pages[0]);
          if (auto) warn(line, '목표 점수판(-> 25)은 독자가 직접 올려서 자동으로 넘길 수 없어요.');
          if (!goal) return fail(line, '목표 점수는 시작 점수보다 크게 적어 주세요. 예: 24:24 -> 25 (0~99)');
          push({ type:'scoreboard', homeName:teams[0] || '우리 팀', awayName:teams[1] || '상대 팀', ...goal, ...look }, cond);
          return;
        }
        const scores = pages.map(courtScoreFrame);
        if (scores.some((score) => score === null)) {
          return fail(line, '점수는 0~99를 써서 23:23 | 24:23처럼 적어 주세요.');
        }
        push({ type:'scoreboard', home:teams[0] || '우리 팀', away:teams[1] || '상대 팀', scores, ...(auto ? { auto } : {}), ...look }, cond);
      } else {
        if (label.length > 60 || pages.some((page) => page.length > COURT_NOTE_LIMIT)) {
          return fail(line, `노트 제목은 60자, 한 장은 ${COURT_NOTE_LIMIT}자 이내로 써 주세요.`);
        }
        push({ type:'managerNote', title:label, pages }, cond);
      }
      chars += label.length + pages.reduce((sum, part) => sum + part.length, 0);
      return;
    }

    const touch = t.match(/^\[(종이뒷면|눌린글씨|김닦기)\]\s*(.*)$/);
    if (touch) {
      narr = chat = null;
      const separator = touch[2].indexOf('|');
      const front = touch[2].slice(0, Math.max(0,separator)).trim();
      const back = separator < 0 ? '' : touch[2].slice(separator + 1).trim();
      if (!front || !back) return fail(line, `[${touch[1]}] 겉에 보이는 글 | 드러날 글 순서로 써 주세요.`);
      push({ type:'tactile', style:TACTILE_WORDS[touch[1]], front, back }, cond);
      chars += front.length + back.length;
      return;
    }

    const receipt = t.match(/^\[읽음기다림(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/);
    if (receipt) {
      narr = chat = null;
      const ms = receipt[1] ? readDuration(receipt[1].trim()) : 3000;
      if (!Number.isFinite(ms) || ms < 1000 || ms > 8000) return fail(line, '읽음 대기는 1~8초 사이로 써 주세요. 예: [읽음기다림: 3초]');
      const text = receipt[2].trim();
      if (!text) return fail(line, '읽음을 기다릴 메시지를 써 주세요.');
      push({ type:'receiptWait', text, ms },cond);
      chars += text.length;
      return;
    }

    const photo = t.match(/^\[사진\s*[:：]\s*(기본|조각|흐림|서리|가림)\s*\]\s*(.*)$/);
    if (photo) {
      narr = chat = null;
      const sep = photo[2].indexOf('|');
      const id = (sep < 0 ? photo[2] : photo[2].slice(0,sep)).trim();
      const text = sep < 0 ? '' : photo[2].slice(sep + 1).trim();
      if (!IMAGE_ID.test(id)) return fail(line, '사진을 먼저 넣고 사진 ID를 써 주세요. 예: [사진: 조각] img-abc123 | 그날의 복도');
      push({ type:'imageScene', style:PICTURE_WORDS[photo[1]], asset:id, text },cond);
      chars += text.length;
      return;
    }

    const echo = t.match(/^\[여운\]\s*(.*)$/);
    if (echo) {
      narr = chat = null;
      const text = echo[1].trim();
      if (!text) return fail(line, '[여운] 뒤에 남길 문장 한 줄을 써 주세요.');
      if (text.length > 180) warn(line, '여운은 180자까지만 표시돼요. 짧은 한 문장을 권장해요.');
      flushDivider(line, cond);
      push({ type: 'echo', text: text.slice(0,180) }, cond);
      chars += Math.min(text.length, 180);
      return;
    }

    const box = extractBoxPrefix(t);
    if (box) {
      const design = readBoxSpec(box.spec);
      const body = box.text;
      const clearBox = box.spec.trim() === '없음';
      if (!design && !clearBox) warn(line, '글박스 설정을 확인해 주세요. 지문의 글박스 꾸미기에서 다시 고를 수 있어요.');
      if (!body) return warn(line, '글박스 뒤에 지문을 써 주세요.');
      if (extractBoxPrefix(body)) return warn(line, '글박스는 지문 하나에 한 번만 설정할 수 있어요.');
      narr = chat = null;
      const start = scene.blocks.length;
      handle(body, line, cond);
      const target = scene.blocks.slice(start).find((b) => b.type === 'narration');
      if (target && (design || clearBox)) {
        if (design) target.box = design;
        if (scene.blocks.at(-1) === target) narr = { key: condKey(cond), block: target };
      }
      if (!target) warn(line, '글박스는 지문 블록에만 붙일 수 있어요.');
      return;
    }

    // [메모장: 일기.txt] 글 / [공문: ○○경찰서] 글 → 컴퓨터에서 연 파일처럼 보이는 문단. 들여쓴 다음 줄들이 이어 붙어요
    const doc = t.match(/^\[(메모장|공문서?)(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/);
    if (doc) {
      const layout = doc[1] === '메모장' ? 'notepad' : 'official';
      const title = (doc[2] ?? '').trim();
      if (title.length > DOC_TITLE_MAX) warn(line, `문서 제목은 ${DOC_TITLE_MAX}자까지예요.`);
      narr = chat = null;
      const block = push({ type: 'narration', text: doc[3].trim(), format: { layout } }, cond);
      if (title) block.docTitle = title.slice(0, DOC_TITLE_MAX);
      chars += block.text.length;
      docBlock = block;
      return;
    }

    const typeBeforeMono = t.match(/^\[(타자기?(?:\s*[:：]\s*소리\s*)?)\]\s*(\[(?:독백|혼잣말)\])\s*(.*)$/);
    if (typeBeforeMono) return handle(`${typeBeforeMono[2]} [${typeBeforeMono[1]}] ${typeBeforeMono[3]}`, line, cond);
    const monologue = t.match(/^\[(독백|혼잣말)\]\s*(.*)$/);
    const styled = t.match(/^\[글\s*꾸미기\s*[:：]\s*([^\]]{0,250})\]\s*(.*)$/)
      ?? (monologue ? [monologue[0], monologue[1] === '독백' ? '몽글한 독백' : '차가운 혼잣말', monologue[2]] : null);
    if (styled) {
      const { styles: { speech, ...styles }, unknown } = decodeTextStyles(styled[1]);
      if (unknown.length) warn(line, `[글꾸미기]에서 쓸 수 없는 스타일: ${unknown.join(', ')}`);
      if (!styled[2].trim()) return warn(line, '[글꾸미기] 뒤에 꾸밀 지문이나 대사를 써 주세요.');
      if (/^\[글\s*꾸미기\s*[:：]/.test(styled[2])) return warn(line, '글 꾸미기는 대괄호 하나 안에서 쉼표로 나눠 주세요.');
      narr = chat = null;
      const start = scene.blocks.length;
      handle(styled[2], line, cond);
      const target = scene.blocks.slice(start).find((b) => ['narration', 'dialogue'].includes(b.type));
      if (target && Object.keys(styles).length) target.format = { ...target.format, ...styles };
      if (target?.type === 'dialogue' && speech) target.kind = speech;
      else if (!target) warn(line, '글 꾸미기는 지문과 대면 대사에 쓸 수 있어요.');
      if (target?.type === 'narration' && ['notepad', 'official'].includes(target.format?.layout)) docBlock = target;
      // 다른 줄까지 이 줄의 꾸미기가 번지지 않도록 문단 경계를 보존.
      narr = chat = null;
      return;
    }

    // [서류 위] 지문 → 한 화면 모드에서 앞 서류를 띄워 둔 채 그 위로
    const above = t.match(/^\[서류\s*위\]\s*(.*)$/);
    if (above) {
      if (!above[1].trim()) return warn(line, '서류 위로 지나갈 글을 같이 써 주세요. 예: [서류 위] 화약품 구입비.');
      narr = chat = null;
      const start = scene.blocks.length;
      handle(above[1], line, cond);
      const target = scene.blocks.slice(start).find((b) => ['narration', 'dialogue'].includes(b.type));
      if (target) target.over = true;
      else warn(line, '[서류 위]는 지문과 대사에 붙일 수 있어요.');
      narr = chat = null;
      return;
    }

    // [이름표: 고쿠데라] "대사" / [이름표: 나] "대사" → 한 화면 모드에서 누가 말하는지
    const tagged = t.match(/^\[이름표\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (tagged) {
      const who = cleanSpeaker(tagged[1]);
      if (!who || !tagged[2].trim()) return warn(line, '이름과 대사를 같이 써 주세요. 예: [이름표: 고쿠데라] "대사"');
      narr = chat = null;
      const start = scene.blocks.length;
      handle(tagged[2], line, cond);
      const target = scene.blocks.slice(start).find((b) => b.type === 'narration');
      if (target) target.who = who === '나' ? 'me' : who;
      else warn(line, '[이름표]는 지문 칸에 쓴 대사에 붙일 수 있어요.');
      narr = chat = null;
      return;
    }

    // 지문 연출과 소리는 어느 쪽을 먼저 써도 같은 문단에 붙어요.
    const fxBeforeSound = t.match(/^(\[(?:(?:타자기?)(?:\s*[:：]\s*소리\s*)?|(?:피|창문|흔들림|크게|작게|독자호명|스포)|암전(?:\s*[:：]\s*[^\]]*)?|글리치(?:\s*[:：]\s*[^\]]*)?)\])\s*(\[소리\s*[:：]\s*[^\]]*\])\s*(.*)$/);
    if (fxBeforeSound) return handle(`${fxBeforeSound[2]} ${fxBeforeSound[1]} ${fxBeforeSound[3]}`, line, cond);
    const sound = t.match(/^\[소리\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (sound) {
      const [label, count, ...extra] = sound[1].split('|').map((value) => value.trim());
      const name = resolveSoundEffect(label);
      const repeat = count === undefined ? 1 : Number(count.replace(/\s*(?:회|번)$/, ''));
      if (extra.length || ![1, 2, 3].includes(repeat)) warn(line, '효과음 반복은 1~3회로 적어 주세요. 예: [소리: 철컥 | 3회]');
      const cue = { sfx: name, ...([2, 3].includes(repeat) && !extra.length ? { sfxRepeat: repeat } : {}) };
      const body = sound[2].trim();
      narr = chat = null;
      if (!name) {
        warn(line, `알 수 없는 소리예요: "${sound[1].trim()}". [효과음] 목록에서 골라 주세요.`);
        if (body) handle(body, line, cond);
        return;
      }
      flushDivider(line, cond);
      if (!body) {
        push({ type: 'sound', ...cue }, cond);
        return;
      }
      const start = scene.blocks.length;
      handle(body, line, cond);
      const withWord = scene.blocks[start]?.effect === 'sfxword';
      const target = withWord ? null : scene.blocks.slice(start).find((b) => ['narration', 'redact', 'breath', 'system', 'notify', 'managerNote', 'scoreboard'].includes(b.type) || (b.type === 'dialogue' && b.presentation === 'face'));
      if (target && !target.sfx) Object.assign(target, cue);
      else scene.blocks.splice(start, 0, { type: 'sound', ...cue, ...(cond ? { if: cond } : {}) });
      // 다음 줄이 이 소리 문단과 합쳐져도 소리가 나지 않도록 분리해요.
      narr = chat = null;
      return;
    }

    const modeCue = t.match(/^\[(?:화면\s*[:：]\s*)?(장면\s*다크|원래\s*모드로)\]\s*(.*)$/);
    if (modeCue) {
      narr = chat = null;
      push({ type: 'effect', effect: sceneModeEffect(modeCue[1]).id }, cond);
      if (modeCue[2]) handle(modeCue[2], line, cond);
      return;
    }

    const cinema = t.match(/^\[화면\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (cinema) {
      narr = chat = null;
      const [effectName, ...optionParts] = cinema[1].split('|');
      const effect = readCinematicEffect(effectName);
      if (!effect) {
        warn(line, `알 수 없는 화면 효과예요: "${effectName.trim()}".`);
        if (cinema[2]) handle(cinema[2], line, cond);
        return;
      }
      // [화면: 문틈 빛 | 노랑 | 3초] → 색과 길이 (CCTV는 길이만)
      const { options, bad } = readFxOptions(optionParts, cinematicOptions(effect));
      if (bad.length) warn(line, `화면 효과 옵션 "${bad.join(', ')}"을 못 알아봤어요. 색(노랑·#ffcc00)이나 시간(2초)을 써 주세요.`);
      const look = { ...(options.color ? { screenColor: options.color } : {}), ...(options.ms ? { screenMs: options.ms } : {}),
        ...(options.strength ? { screenStrength: Math.min(1, options.strength) } : {}) };
      if (!cinema[2]) {
        push({ type: 'effect', effect: effect.id, ...look }, cond);
        return;
      }
      const start = scene.blocks.length;
      handle(cinema[2], line, cond);
      const target = scene.blocks.slice(start).find((block) => CINEMATIC_BLOCKS.includes(block.type));
      if (target) Object.assign(target, { screenFx: effect.id }, look);
      else scene.blocks.splice(start, 0, { type: 'effect', effect: effect.id, ...look, ...(cond ? { if: cond } : {}) });
      narr = chat = null;
      return;
    }

    // [효과글자: 쾅!! | 먹붓 | 크게] 문장 → 화면에 크게 나왔다가 다음 문장에서 사라지는 글자
    const bang = t.match(/^\[효과글자\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (bang) {
      // 소리는 글자가 박히는 순간에 나게 글자보다 먼저 둬요
      const cue = bang[2].match(/^(\[소리\s*[:：]\s*[^\]]*\])\s*(.*)$/);
      if (cue) return handle(`${cue[1]} [효과글자: ${bang[1]}] ${cue[2]}`.trim(), line, cond);
      narr = chat = null;
      const { text, long, word, bad } = readSfxWord(bang[1]);
      if (!text) warn(line, '[효과글자]에 띄울 글자를 써 주세요. 예: [효과글자: 쾅!!]');
      if (long) warn(line, `[효과글자]는 ${SFX_WORD_MAX}자까지예요.`);
      if (bad.length) warn(line, `[효과글자] 꾸미기 "${bad.join(', ')}"을 못 알아봤어요. 먹붓·크게·위·강하게·빨강처럼 써 주세요.`);
      if (!text) { if (bang[2]) handle(bang[2], line, cond); return; }
      if (!bang[2]) push({ type: 'effect', effect: 'sfxword', text, word: { ...word, solo: true } }, cond);
      else {
        scene.blocks.push({ type: 'effect', effect: 'sfxword', text, word, ...(cond ? { if: cond } : {}) });
        handle(bang[2], line, cond);
      }
      narr = chat = null;
      return;
    }

    // [효과: 꽃잎 | 🍁 | 많이] 문장 → 입자·덮개·흔들림 효과 (문장이 없으면 효과만)
    const screenTag = t.match(/^\[효과\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (screenTag) {
      narr = chat = null;
      const [fxName, ...optionParts] = screenTag[1].split('|');
      const fx = readScreenFx(fxName);
      if (!fx) {
        warn(line, `알 수 없는 효과예요: "${fxName.trim()}". 비·눈·꽃잎·번쩍·지진처럼 써 주세요.`);
        if (screenTag[2]) handle(screenTag[2], line, cond);
        return;
      }
      const { options, bad } = readFxOptions(optionParts, screenFxOptions(fx));
      if (bad.length) warn(line, `「${fx.words[0]}」 효과 옵션 "${bad.join(', ')}"을 못 알아봤어요.`);
      const look = {
        ...(options.color ? { screenColor: options.color } : {}), ...(options.ms ? { screenMs: options.ms } : {}),
        ...(options.glyph ? { screenGlyph: options.glyph } : {}), ...(options.amount ? { screenAmount: options.amount } : {}),
        ...(options.scale ? { screenScale: options.scale } : {}),
        ...(options.strength ? { screenStrength: Math.min(fxStrengthMax(fx), options.strength) } : {}),
      };
      const start = scene.blocks.length;
      if (screenTag[2] && fx.kind !== 'buzz') {
        handle(screenTag[2], line, cond);
        const target = scene.blocks.slice(start).find((block) => block.type === 'narration' && !block.screenFx);
        if (target) {
          Object.assign(target, { screenFx: fx.id }, look);
          narr = chat = null;
          return;
        }
      }
      // 문장 없이 효과만 있는 줄은 보드에서도 한 블록이에요 (골라서 고치고 옮길 수 있게 줄 번호를 남겨요)
      if (!screenTag[2]) push({ type: 'effect', effect: fx.id, ...look }, cond);
      else scene.blocks.splice(start, 0, { type: 'effect', effect: fx.id, ...look, ...(cond ? { if: cond } : {}) });
      if (screenTag[2] && fx.kind === 'buzz') handle(screenTag[2], line, cond);
      narr = chat = null;
      return;
    }

    const tapScore = t.match(/^\[상단\s*점수판\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (tapScore) {
      narr = chat = null;
      const raw = tapScore[1].trim();
      const end = /^(종료|숨김)$/.test(raw);
      const cue = end ? null : parseTapScore(raw);
      if (!end && !cue) fail(line, '상단 점수판은 [상단 점수판: 17:24 -> 25 | 4세트] 또는 [상단 점수판: 종료]로 써 주세요.');
      else {
        flushDivider(line, cond);
        push({ type: 'tapscore', action: end ? 'end' : 'start', ...cue }, cond);
      }
      if (tapScore[2].trim()) handle(tapScore[2].trim(), line, cond);
      return;
    }

    const matchClock = t.match(/^\[경기시계\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (matchClock) {
      narr = chat = null;
      const [name, ...args] = matchClock[1].split('|').map((v) => v.trim());
      const action = { 시작: 'start', 갱신: 'set', 종료: 'end', 숨김: 'end' }[name];
      const ms = action === 'end' ? null : matchClockMs(args.at(-1));
      if (!action || args.length !== ({ start: 2, set: 1, end: 0 }[action]) || (action !== 'end' && ms === null) ||
          (action === 'start' && (!args[0] || args[0].length > 24))) {
        fail(line, '경기시계는 [경기시계: 시작 | 4Q | 00:18.4], [경기시계: 갱신 | 00:07.2], [경기시계: 종료]로 써 주세요.');
      } else {
        flushDivider(line, cond);
        push({ type: 'matchclock', action, ...(action === 'start' ? { label: args[0] } : {}),
          ...(ms === null ? {} : { time: formatMatchClock(ms) }) }, cond);
      }
      if (matchClock[2].trim()) handle(matchClock[2].trim(), line, cond);
      return;
    }

    const clockNotice = t.match(/^\[공지\s*[:：]\s*시계\s*\]\s*(.*)$/);
    const clock = t.match(/^\[시계(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/)
      ?? (clockNotice ? [clockNotice[0], clockNotice[1], ''] : null);
    if (clock) {
      narr = chat = null;
      const [time = '', date = '', status = '', ...rest] = (clock[1] ?? '').split('|').map((s) => s.trim());
      if (!CLOCK_TIME.test(time)) {
        fail(line, '시계 시간은 24시간제 HH:MM으로 써 주세요. 예: [시계: 01:14]');
      } else {
        if (rest.length || date.length > 40 || status.length > 40) warn(line, '시계에는 시간, 날짜, 상태 세 칸만 써 주세요. 날짜와 상태는 각각 40자까지 표시돼요.');
        flushDivider(line, cond);
        push({ type: 'clock', time, ...(date ? { date: date.slice(0, 40) } : {}), ...(status ? { status: status.slice(0, 40) } : {}) }, cond);
      }
      if (clock[2].trim()) handle(clock[2].trim(), line, cond);
      return;
    }

    if (/^\[(?:마지막\s*읽음|읽음\s*처리)\]$/.test(t)) {
      if (!chat || chat.key !== condKey(cond) || pending.room || pending.divider ||
          !chat.block.messages.slice(chat.block.messages.findLastIndex((m) => m.readAll === true) + 1).some((m) => m.hideUnread !== true && (m.from === 'me' || m.keepUnread === true))) {
        warn(line, '읽음 처리는 같은 대화방에서 숫자 1이 붙는 말풍선 뒤에 넣어 주세요.');
      } else {
        anchors.set(line, { sceneId: scene.id, block: chat.block });
        chat.block.messages.push({ readAll: true });
      }
      return;
    }

    const together = t.match(/^\[동시\s*발송\]\s*(.*)$/);
    if (together) {
      if (!together[1] || !/^(?:\[(?:느림|빠름|망설임|배경음|보낸 시각|메시지 ID|묶음 답장|입력\s*중|\s*\d+(?:\.\d+)?\s*초)[^\]]*\]\s*)*@/.test(together[1])) {
        warn(line, '[동시 발송]은 바로 위 말풍선과 함께 보낼 @이름: 줄에 붙여 주세요.');
        if (together[1]) handle(together[1], line, cond);
        return;
      }
      pending.withPrevious = true;
      handle(together[1], line, cond);
      delete pending.withPrevious;
      return;
    }

    // [2.5초 뒤] — 다음 말풍선이 앞 말풍선에서 몇 초 뒤에 오는지 직접 정해요 (0.1~60초)
    const wait = t.match(/^\[\s*(\d+(?:\.\d+)?)\s*초(?:\s*(?:뒤|후))?\s*\]\s*(.*)$/);
    if (wait && (!wait[2] || /^(?:\[[^\]]*\]\s*)*@/.test(wait[2]))) {
      const n = Number(wait[1]);
      if (n >= 0.1 && n <= 60) pending.delay = Math.round(n * 1000);
      else warn(line, '말풍선 기다리는 시간은 [0.1초 뒤]~[60초 뒤] 사이로 써 주세요.');
      if (wait[2]) handle(wait[2], line, cond);
      return;
    }

    // [느림] [빠름] [망설임] — 혼자 있거나 줄 앞에 붙음
    const mod = t.match(/^\[(느림|빠름|망설임)\]\s*(.*)$/);
    if (mod) {
      if (mod[1] === '망설임') pending.hesitate = true;
      else pending.delay = SPEEDS[mod[1]];
      if (mod[2]) handle(mod[2], line, cond);
      return;
    }

    // [카톡] / [메신저] / [카톡: 은우, 초록, 손글씨] → 다음 @줄부터 새 대화방 (방마다 꾸미기)
    const roomHead = t.match(/^\[(카톡|메신저)(?:\s*:\s*([^\]]*))?\]\s*(.*)$/);
    if (roomHead) {
      const { room, look, unknown } = parseMessengerHeader(roomHead[2] ?? '');
      if (unknown.length) warn(line, `알 수 없는 대화방 설정이에요: ${unknown.join(', ')} (「? 문법 사전」에서 쓸 수 있는 낱말을 확인하세요)`);
      chat = null;
      pending.room = { room, look, line };
      if (roomHead[3]) handle(roomHead[3], line, cond);
      return;
    }

    const notice = t.match(/^\[카톡 공지( 원문| 예약)?\s*[:：]\s*([^\]]+)\]$/);
    if (notice && (pending.room || chat?.key === condKey(cond))) {
      const value = notice[2].trim();
      if (value) {
        const scheduled = notice[1] === ' 예약' ? value.match(/^([A-Za-z0-9_-]{1,64})\s*\|\s*(.+)$/) : null;
        if (notice[1] === ' 예약' && !scheduled?.[2].trim()) {
          warn(line, '[카톡 공지 예약: 메시지 ID | 공지 내용] 형식으로 써 주세요.');
          return;
        }
        const entry = scheduled ? { messageId: scheduled[1], text: scheduled[2].trim() } : notice[1] ? { messageId: value } : { text: value };
        if (pending.room) (pending.room.notices ??= []).push({ entry, line });
        else if (chat) {
          (chat.block.notices ??= []).push(entry);
          anchors.set(line, { sceneId: scene.id, block: chat.block });
        }
      }
      return;
    }

    // 한 말풍선의 시각. 꾸미기 서식과 중첩해도 메시지 본문에는 남지 않아요.
    const sentTime = t.match(/^\[보낸 시각\s*[:：]\s*((?:[01]\d|2[0-3]):[0-5]\d)\s*\]\s*(.*)$/);
    if (sentTime && /^(?:\[(?:느림|빠름|망설임|동시\s*발송|배경음|메시지 ID|묶음 답장|입력\s*중|\s*\d+(?:\.\d+)?\s*초)[^\]]*\]\s*)*@/.test(sentTime[2])) {
      pending.time = sentTime[1];
      handle(sentTime[2], line, cond);
      delete pending.time;
      return;
    }

    const typingDuration = t.match(/^\[입력\s*중\s+(\d+(?:\.\d+)?)\s*초\s*\]\s*((?:\[[^\]]*\]\s*)*@.*)$/);
    if (typingDuration) {
      const ms = Math.min(8000, Math.max(100, Math.round(Number(typingDuration[1]) * 1000)));
      pending.typingDuration = ms;
      handle(typingDuration[2], line, cond);
      delete pending.typingDuration;
      return;
    }

    const messageExtPrefix = t.match(/^\[(메시지 ID|묶음 답장)\s*[:：]\s*([A-Za-z0-9_-]{1,64})(\s*\|\s*채팅방에도 표시)?\s*\]\s*((?:\[[^\]]*\]\s*)*@.*)$/);
    if (messageExtPrefix) {
      if (messageExtPrefix[1] === '메시지 ID') pending.messageId = messageExtPrefix[2];
      else pending.replyTo = { id: messageExtPrefix[2], showInChat: Boolean(messageExtPrefix[3]) };
      handle(messageExtPrefix[4], line, cond);
      delete pending.messageId;
      delete pending.replyTo;
      return;
    }

    // @이름: 대사
    if (t.startsWith('@')) {
      const m = t.match(/^@\s*([^:：]{1,20})[:：]\s?(.*)$/);
      if (!m) {
        warn(line, '카톡 줄은 "@이름: 대사" 모양이에요. 쌍점(:)이 빠졌어요.');
        return addNarration(t.slice(1), line, cond);
      }
      const name = m[1].trim();
      const from = characterId(name);
      if (!chat || chat.key !== condKey(cond) || pending.room) {
        narr = null;
        const head = pending.room;
        /** @type {any} */
        const block = { type: 'messenger', room: head?.room ?? '', messages: [], typing: true, sfx: true };
        if (head && Object.keys(head.look).length) block.look = head.look;
        chat = { key: condKey(cond), block: push(block, cond) };
        if (head && head.line !== line) anchors.set(head.line, { sceneId: scene.id, block });
        if (head?.notices?.length) {
          block.notices = head.notices.map(({ entry }) => entry);
          for (const notice of head.notices) anchors.set(notice.line, { sceneId: scene.id, block });
        }
        delete pending.room;
      }
      if (from !== 'me' && !chat.block.room) chat.block.room = name;
      if (pending.divider) {
        chat.block.messages.push({ divider: pending.divider });
        if (pending.dividerLine && pending.dividerLine !== line) anchors.set(pending.dividerLine, { sceneId: scene.id, block: chat.block });
      }
      delete pending.divider;
      delete pending.dividerLine;
      let said = m[2];
      /** @type {any} */
      const msg = { from, text: said, ...(pending.time ? { time: pending.time } : {}) };
      if (cutOnBubble) msg.cutAmbience = true;
      if (pending.withPrevious) {
        const previous = chat.block.messages.at(-1);
        if (previous && typeof previous.text === 'string') msg.withPrevious = true;
        else warn(line, '동시 발송을 할 수 있는 바로 위 말풍선이 없어요. 날짜 구분선·마지막 읽음 다음에는 새 묶음이 시작돼요.');
      }
      if (pending.messageId) msg.id = pending.messageId;
      let replyTo = pending.replyTo?.id;
      let showInChat = pending.replyTo?.showInChat ?? false;
      // Extension tags are suffixes, not part of the visible message.
      while (true) {
        const suffix = said.match(/\s*\[(메시지 ID|묶음 답장)\s*[:：]\s*([A-Za-z0-9_-]{1,64})(\s*\|\s*채팅방에도 표시)?\s*\]\s*$/);
        if (!suffix) break;
        if (suffix[1] === '메시지 ID') msg.id = suffix[2];
        else { replyTo = suffix[2]; showInChat = Boolean(suffix[3]); }
        said = said.slice(0, suffix.index);
      }
      msg.text = said;
      if (replyTo && msg.id) {
        const threads = (chat.block.threads ??= []);
        let thread = threads.find((entry) => entry.messageId === replyTo);
        if (!thread) { thread = { messageId: replyTo, replies: [] }; threads.push(thread); }
        thread.replies.push({ messageId: msg.id, ...(showInChat ? { showInChat: true } : {}) });
      } else if (replyTo) warn(line, '묶음 답장에도 [메시지 ID: 이름]이 필요해요.');
      const unreadOverride = said.match(/\s*[（(]\s*1\s*(숨김|유지)\s*[)）]\s*$/);
      if (unreadOverride) {
        said = said.slice(0, unreadOverride.index);
        msg.text = said;
        if (unreadOverride[1] === '유지') msg.keepUnread = true;
        else msg.hideUnread = true;
      }
      const readAfter = said.match(READ_AFTER);
      if (readAfter) {
        said = said.slice(0, readAfter.index);
        msg.text = said;
        if (from === 'me') msg.readAfter = Math.round(Number(readAfter[1]) * 1000);
        else warn(line, '(몇 초 뒤 읽음)은 내가 보낸 말풍선(@나:)에만 쓸 수 있어요. 상대 말풍선에는 \'1\'이 없어요.');
      }
      if (pending.delay !== undefined) msg.delay = pending.delay;
      if (pending.hesitate) msg.hesitate = true;
      if (pending.typingDuration !== undefined) msg.typingDuration = pending.typingDuration;
      pending = {};
      anchors.set(line, { sceneId: scene.id, block: chat.block, messageAt: chat.block.messages.length });
      chat.block.messages.push(msg);
      chars += said.length;
      if (!said.trim()) warn(line, '말풍선 내용이 비어 있어요.');
      return;
    }

    // [다음 날] / [날짜: …]
    const day = t.match(/^\[(다음 날|날짜\s*:\s*([^\]]+))\]\s*(.*)$/);
    if (day) {
      const label = day[2]?.trim() || '다음 날';
      if (chat && chat.key === condKey(cond)) {
        chat.block.messages.push({ divider: label });
        anchors.set(line, { sceneId: scene.id, block: chat.block });
      } else {
        pending.divider = label;
        pending.dividerLine = line;
      }
      if (day[3]) handle(day[3], line, cond);
      return;
    }

    // 대화가 아닌 줄이 나오면 대화창은 끝
    chat = null;
    if (pending.room) {
      warn(line, '[카톡] 줄 바로 다음에는 @이름: 줄이 와야 대화방이 생겨요.');
      delete pending.room;
    }
    if (pending.delay !== undefined || pending.hesitate) {
      warn(line, '[느림]·[빠름]·[N초 뒤]·[망설임]은 바로 다음 @줄(말풍선)에 적용돼요.');
      delete pending.delay;
      delete pending.hesitate;
    }
    flushDivider(line, cond);

    // 한 줄이 한 차례. 실제 카톡과 이름이 같다면 같은 인물로 연결합니다.
    const face = t.match(/^\[대화\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (face) {
      narr = null;
      const speaker = face[1].trim();
      const text = face[2].trim();
      if (!speaker || speaker.length > 20) return fail(line, '대화의 화자 이름을 1~20자로 써 주세요. 예: [대화: 은우] 괜찮아?');
      if (!text) return fail(line, '[대화: 이름] 뒤에 말할 내용을 써 주세요.');
      push({ type: 'dialogue', character: characterId(speaker), presentation: 'face', text }, cond);
      chars += text.length;
      return;
    }

    // 한 화면 모드: [배경: 사진] img-… → 화면 전체 배경 / [글상자: 위] → 글상자 자리 (둘 다 다음에 바꿀 때까지)
    const backdrop = t.match(/^\[배경\s*[:：]\s*사진\s*\]\s*(.*)$/);
    if (backdrop) {
      narr = chat = null;
      const [id, ...rest] = backdrop[1].split('|').map((part) => part.trim());
      const reset = /^(?:처음|기본)(?:\s*배경)?$/.test(id);
      const place = reset ? undefined : photoNamed(id);
      /** @type {{ dim?: number, blur?: number }} */
      const tune = {};
      for (const part of rest) {
        const m = part.match(/^(어둡게|흐리게)\s*(\d{1,3})\s*%?$/);
        if (m) tune[m[1] === '어둡게' ? 'dim' : 'blur'] = Number(m[2]);
        else if (part) warn(line, `배경 옵션은 「어둡게 40」이나 「흐리게 2」처럼 써 주세요. (${part.slice(0, 20)})`);
      }
      if (!reset && !place && !IMAGE_ID.test(id)) return fail(line, `사진 ID나 기본 사진 이름을 써 주세요. 예: [배경: 사진] img-abc123 · 기본 사진: ${Object.values(STAGE_PHOTOS).join(', ')}`);
      push({ type: 'stage', ...(reset ? { reset: true } : place ? { place } : { image: id }), ...tune }, cond);
      return;
    }
    const spot = t.match(/^\[글상자\s*[:：]\s*(위|가운데|중간|아래|기본|\d{1,3}\s*%?)\s*\]$/);
    if (spot) {
      narr = chat = null;
      const y = Object.hasOwn(STAGE_SPOTS, spot[1]) ? STAGE_SPOTS[/** @type {keyof typeof STAGE_SPOTS} */ (spot[1])] : Math.min(100, parseInt(spot[1], 10));
      push(spot[1] === '기본' ? { type: 'stage', home: true } : { type: 'stage', y }, cond);
      return;
    }

    // 장소 배경: [배경: 체육관] → 다음 [배경]까지 본문 뒤에 아주 연한 장소 그림 ([배경: 기본]이면 원래 종이)
    const place = t.match(/^\[배경\s*[:：]\s*([^\]]+)\]$/);
    if (place) {
      narr = null;
      const word = place[1].replace(/\s+/g, ' ').trim();
      const mood = PLACE_WORDS[/** @type {keyof typeof PLACE_WORDS} */ (word)] ?? (Object.values(PLACE_WORDS).includes(word) ? word : null);
      if (mood) push({ type: 'mood', mood }, cond);
      else warn(line, `[배경: ${word}]은 없는 장소예요. ${Object.keys(PLACE_WORDS).filter((_, i) => i % 2 === 0).join('·')} 중에서 골라 주세요.`);
      return;
    }

    if (t === '[멈춤]') {
      narr = null;
      push({ type: 'pause', ms: PAUSE_MS }, cond);
      return;
    }

    const kakaoAlert = t.match(/^\[알림\s*[:：]\s*(?:카톡|카카오톡)\s*\]\s*(.*)$/);
    if (kakaoAlert) {
      narr = chat = null;
      const [title, text, time, ...extra] = kakaoAlert[1].split('|').map((value) => value.trim());
      if (!title || !text || extra.length) return fail(line, '카톡 알림은 [알림: 카톡] 보낸 사람 | 메시지 | 시간(선택)으로 써 주세요.');
      if (time && !CLOCK_TIME.test(time)) return fail(line, '카톡 알림 시간은 17:05처럼 써 주세요.');
      push({ type: 'notify', app: '카톡', title, text, ...(time ? { time } : {}) }, cond);
      chars += title.length + text.length;
      return;
    }

    // 기존 [공지]·[공지: 낡은]은 아래의 종이 공지로 유지하고, 정해진 8종만 새 양식을 써요.
    const editorial = t.match(/^\[공지\s*[:：]\s*(기본|경고|푸시|토스트|위젯|재난|퀘스트)(?:\s*[·・,，]\s*([^\]]*?))?\s*\]\s*(.*)$/);
    if (editorial && !['기본', '경고'].includes(editorial[1])) {
      narr = null;
      const [, kind, lookWord, value] = editorial;
      const look = !lookWord ? null : kind === '퀘스트' ? questLook(lookWord) : kind === '재난' ? disasterLook(lookWord) : null;
      if (lookWord && !look) fail(line, kind === '퀘스트' ? '퀘스트 양식은 홀로그램 · 영화 · 웹툰 중에서 골라 주세요.' : kind === '재난' ? '재난문자 양식은 경보만 있어요. 예: [공지: 재난 · 경보]' : `[공지: ${kind}]에는 양식을 붙일 수 없어요.`);
      const style = NOTICE_WORDS[kind];
      let label = '';
      let text = value.trim();
      if (style !== 'toast') {
        const sep = value.indexOf('|');
        if (sep < 0) {
          fail(line, `[공지: ${kind}]는 | 로 라벨과 내용을 나눠 주세요.`);
          if (text) addNarration(text, line, cond);
          return;
        }
        label = value.slice(0, sep).trim();
        text = value.slice(sep + 1).trim();
        if (!label) fail(line, `[공지: ${kind}]의 | 앞에 라벨을 써 주세요.`);
        if (style === 'widget' && !CLOCK_TIME.test(label)) fail(line, '시간 위젯은 [공지: 위젯] 01:02 | 내용처럼 시간을 써 주세요.');
      }
      if (!text) fail(line, `[공지: ${kind}]의 내용이 비어 있어요.`);
      else {
        const block = push({ type: 'notice', style, ...(look ? { look } : {}), ...(label ? { label } : {}), text }, cond);
        chars += label.length + text.length;
        if (block.look === 'alarm') screen = { kind: 'disaster', block, line }; // 들여쓴 종류: 줄
        else if (block.look) { // 양식 퀘스트: 들여쓴 줄은 칸, 바로 아래 ? 줄은 창 안의 버튼
          screen = { kind: 'quest', block, line };
          optionsHost = { block, list: 'buttons' };
        }
      }
      return;
    }

    const sys = editorial
      ? [editorial[1], undefined, editorial[3]]
      : t.match(/^\[(시스템|경고)(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/)?.slice(1);
    if (sys) {
      const style = sys.shift() === '경고' ? 'warning' : 'alert';
      narr = null;
      const block = push({ type: 'system', style, display: 'popup', notice: style === 'warning' ? 'warning' : 'basic', text: sys[1] }, cond);
      if (sys[0]?.trim()) block.title = sys[0].trim();
      chars += sys[1].length;
      optionsHost = { block, list: 'buttons' }; // 바로 아래 ? 줄은 창 안의 버튼
      // [시스템] 혼자 쓰면 다음 줄들(빈 줄까지)이 내용
      if (!sys[1].trim()) screen = { kind: 'systext', block, line, loose: true };
      return;
    }

    // [컴퓨터] / [컴퓨터: 비밀번호] + 들여쓴 파일 줄 → 바탕화면
    const pc = t.match(/^\[(?:컴퓨터|노트북|PC)(?:\s*[:：]\s*([^\]]*))?\]$/i);
    if (pc) {
      narr = chat = null;
      const block = push({ type: 'desktop', intro: '컴퓨터를 발견했다.', time: '23:41', wallpaper: 'night', files: [] }, cond);
      const raw = (pc[1] ?? '').trim();
      if (raw) {
        const code = desktopCode(raw);
        if (code) block.lock = { code };
        else warn(line, '컴퓨터 비밀번호는 띄어쓰기 없이 글자·숫자 16자까지예요. (예: [컴퓨터: dy0612])');
      }
      desktop = block;
      lastFile = null;
      return;
    }

    // [폰] = 스마트폰, [폴더폰] = 닫힌 채로 올라와 덮개를 열고 방향키로 다니는 폴더폰 (내용 줄은 같아요)
    const ph = t.match(/^\[(폰|폴더폰)(?:\s*:\s*([^\]]*))?\]$/);
    if (ph) {
      narr = null;
      const block = push({ type: 'phone', time: '01:02', apps: [] }, cond);
      if (ph[1] === '폴더폰') block.model = 'flip';
      const code = (ph[2] ?? '').trim();
      if (code) {
        if (!/^\d{1,8}$/.test(code)) warn(line, `휴대폰 비밀번호는 숫자만 쓸 수 있어요. (예: [${ph[1]}: 1205])`);
        block.lock = { code: code.replace(/\D/g, '').slice(0, 8) };
      }
      phone = block;
      lastApp = null;
      return;
    }

    // 화면 블록: [익명게시판: 이름] [포스트잇] [중고거래] [DM: 계정] [스토리: 계정 · 2시간] [배달]
    const compare = t.match(/^\[기록비교(?:\s*[:：]\s*([^\]]*))?\]$/);
    if (compare) {
      narr = null;
      const block = push({ type: 'compare', title: (compare[1] ?? '').trim(), before: '', after: '', clue: '' }, cond);
      screen = { kind: 'compare', block, line };
      return;
    }
    const scr = t.match(/^\[(서류|티켓|주파수|라디오|무전기|손전등|캐비닛|보관함|조각퍼즐|타이머|제한시간|글리치|화면변조|독자호명|증거수집|증거|추리조합|추리|잠금장치|자물쇠|침묵|안내문|벽보|공지|익명게시판|학교게시판|커뮤게시판|팬게시판|포스트잇|중고거래|DM|디엠|스토리형\s*블럭|스토리|배달|방송|라이브|인방|디코\s*통화|디스코드\s*통화|디코|디스코드|서버채팅|3D\s?종이|종이보드|여권\s*도장|여권|입국\s*심사|입국\s*도장|X\s*타임라인|X|엑스|트위터)(?:\s*:\s*([^\]]*))?\]$/i);
    if (scr) {
      narr = null;
      chat = null;
      const word = scr[1].toUpperCase() === 'DM' ? 'DM' : /^x/i.test(scr[1]) ? scr[1].replace(/\s/g, '').replace(/^x/, 'X') : /^3d\s?종이$/i.test(scr[1]) ? '3D종이' : scr[1].replace(/\s/g, '');
      screen = startScreen(SCREEN_WORDS[/** @type {keyof typeof SCREEN_WORDS} */ (word)], (scr[2] ?? '').trim(), line, cond, scr[1]);
      return;
    }

    // 종이 기믹: [접힌쪽지: 방향] 겉 | 안 / [구겨진종이] 글 / [비밀잉크: uv|시약] 겉 | 비밀
    const paper = t.match(/^\[(접힌쪽지|구겨진종이|비밀잉크)(?:\s*:\s*([^\]]*))?\]\s*(.*)$/);
    if (paper) {
      narr = null;
      const [, kind, opt = '', rest] = paper;
      const bar = rest.indexOf('|');
      const front = (bar < 0 ? rest : rest.slice(0, bar)).trim();
      const back = bar < 0 ? '' : rest.slice(bar + 1).trim();
      chars += front.length + back.length;
      if (kind === '접힌쪽지') {
        const word = opt.trim();
        const gentle = word === '살짝';
        const direction = NOTE_DIRECTION_WORDS[word] ?? 'right';
        if (word && !gentle && !NOTE_DIRECTION_WORDS[word]) warn(line, '쪽지는 살짝/위/아래/오른쪽/왼쪽 중에 써 주세요. (오른쪽으로 할게요)');
        if (bar < 0) warn(line, '접힌 쪽지는 "겉면 제목 | 안쪽 내용"처럼 | 로 나눠 써 주세요.');
        if (!(bar < 0 ? front : back)) warn(line, '쪽지 안쪽 내용이 비어 있어요.');
        push({ type: 'note', direction, ...(gentle ? { gesture: 'gentle' } : {}), title: bar < 0 ? '' : front, text: bar < 0 ? front : back }, cond);
      } else if (kind === '구겨진종이') {
        if (!rest.trim()) warn(line, '구겨진 종이에 펼쳐질 내용을 써 주세요.');
        push({ type: 'crumple', text: rest.trim() }, cond);
      } else {
        const word = opt.trim().toLowerCase();
        const tool = INK_TOOL_WORDS[word] ?? 'uv';
        if (word && !INK_TOOL_WORDS[word]) warn(line, '비밀 잉크 도구는 uv 또는 시약으로 써 주세요. (uv로 할게요)');
        if (!back) fail(line, '비밀 잉크는 "겉 글 | 비밀 글"처럼 | 뒤에 비밀 글을 써 주세요.');
        const flag = `m${Object.keys(variables).filter((k) => k.startsWith('m')).length + 1}`;
        variables[flag] = { type: 'flag', initial: false, label: `기억: ${back.slice(0, 30)}` };
        push({ type: 'ink', tool, text: front, secret: back, memory: `기억의 조각: ${back.slice(0, 24)}`, effects: [{ set: flag, value: true }] }, cond);
        choices.push({ text: back, flag, line }); // [봤다면: 비밀 글]로 찾을 수 있게
      }
      return;
    }

    // [검열삭제(: 이름)] 겉 글 | 긁어야 보이는 비밀 글
    const red = t.match(/^\[검열\s?삭제\s*(?::\s*([^\]]*))?\]\s*(.*)$/);
    if (red) {
      narr = null;
      const bar = red[2].indexOf('|');
      const front = (bar < 0 ? '' : red[2].slice(0, bar)).trim();
      const secret = (bar < 0 ? red[2] : red[2].slice(bar + 1)).trim();
      if (!secret) return warn(line, '[검열삭제] 겉 글 | 비밀 글 처럼 | 뒤에 긁어서 보일 글을 써 주세요.');
      addRedact([...(front ? [{ text: `${front} ` }] : []), { secret }], (red[1] ?? '').trim(), line, cond);
      return;
    }
    // 문장 속 [[검열: 비밀]] → 그 부분만 검은 줄
    if (/\[\[검열\s*[:：]/.test(t) && !t.startsWith('@')) {
      narr = null;
      const parts = [];
      let at = 0;
      for (const m of t.matchAll(/\[\[검열\s*[:：]\s*(.*?)\]\]/g)) {
        if (m.index > at) parts.push({ text: t.slice(at, m.index) });
        if (m[1].trim()) parts.push({ secret: m[1].trim() });
        at = m.index + m[0].length;
      }
      if (at < t.length) parts.push({ text: t.slice(at) });
      if (!parts.some((p) => p.secret)) return warn(line, '[[검열: 비밀 글]]처럼 닫는 ]]까지 써 주세요.');
      addRedact(parts, '', line, cond);
      return;
    }
    // [링크: 추리하러 가기 | mystery.html?case=043] → 우리 사이트 안 페이지로 가는 단추
    const link = t.match(/^\[링크\s*[:：]\s*([^\]|]*)\|\s*([^\]]*)\]\s*$/);
    if (link || /^\[링크(?:\s*[:：]|\])/.test(t)) {
      narr = chat = null;
      if (!link) return fail(line, '[링크: 단추 이름 | mystery.html]처럼 | 로 이름과 주소를 나눠 주세요.');
      const label = link[1].trim();
      const href = sitePageLink(link[2]);
      if (!label) return fail(line, '[링크: 단추 이름 | 주소]의 단추 이름이 비어 있어요.');
      if (label.length > LINK_LABEL_MAX) return fail(line, `링크 단추 이름은 ${LINK_LABEL_MAX}자 이내로 써 주세요.`);
      if (!href) return fail(line, '링크는 우리 사이트 안 페이지만 걸 수 있어요. 예: mystery.html?case=043 (https:// 주소나 다른 사이트는 안 돼요)');
      push({ type: 'link', label, href }, cond);
      chars += label.length;
      return;
    }
    // [젖은 시야] 글 / [젖은 시야: 3] 글 → 눈물로 화면이 뿌옇게, 독자가 탭해서 눈을 깜빡여 걷어 내요
    const teary = t.match(/^\[(?:젖은\s*시야|눈물\s*시야)\s*(?::\s*([^\]]*))?\]\s*(.*)$/);
    if (teary) {
      narr = chat = null;
      const count = (teary[1] ?? '').match(/^(\d+)\s*(?:번|회)?$/);
      if (teary[1] && !count) warn(line, '[젖은 시야: 3]처럼 깜빡일 횟수(1~5)를 써 주세요. (2번으로 할게요)');
      const blinks = count ? Number(count[1]) : 2;
      if (blinks < 1 || blinks > 5) warn(line, '깜빡일 횟수는 1~5번이에요.');
      if (teary[2].length > 300) return fail(line, '젖은 시야 문장은 300자 이내로 써 주세요.');
      push({ type: 'teary', text: teary[2].trim(), blinks: Math.min(5, Math.max(1, blinks)) }, cond);
      chars += teary[2].length;
      return;
    }
    // [과호흡] 글 / [과호흡: 강함] 글 → 숨 막히는 연출, [길게 눌러 숨 고르기]로 진정
    const br = t.match(/^\[과호흡\s*(?::\s*([^\]]*))?\]\s*(.*)$/);
    if (br) {
      narr = null;
      if (!br[2].trim()) return warn(line, '[과호흡] 다음에 글을 써 주세요.');
      const { bad, ...look } = readBreathHead(br[1]);
      if (bad.length) warn(line, `과호흡에서 모르는 말: ${bad.join(', ')}. 보통·강함, 세기 150%, 빠르기 120%, 누르기 2초, 어둠 남색처럼 써 주세요.`);
      push({ type: 'breath', text: br[2].trim(), ...look }, cond);
      chars += br[2].length;
      return;
    }

    // [글자바뀜: 처음 문장 | 바뀔 문장] (또는 [글자바뀜] 처음 | 바뀔)
    const swap = t.match(/^\[글자\s?바뀜\s*(?::\s*([^\]]*))?\]\s*(.*)$/);
    if (swap) {
      narr = null;
      const [from = '', to = ''] = (swap[1] ?? swap[2]).split('|').map((s) => s.trim());
      if (!from || !to) return warn(line, '[글자바뀜: 처음 문장 | 바뀔 문장]처럼 | 앞뒤에 문장을 써 주세요.');
      push({ type: 'narration', text: from, fx: 'swap', after: to }, cond);
      chars += from.length + to.length;
      return;
    }

    // [글리치] 문장 / [글리치: 강함] 문장 → 글자가 깨졌다가 돌아옴 (*별표* 낱말만 깜빡이게도)
    const gl = t.match(/^\[글리치\s*(?::\s*([^\]]*))?\]\s*(.+)$/);
    if (gl) {
      narr = null;
      /** @type {any} */
      const block = { type: 'narration', text: gl[2], fx: 'glitch' };
      const word = (gl[1] ?? '').split(/\s*[,，]\s*/).map((w) => GLITCH_WORDS[/** @type {keyof typeof GLITCH_WORDS} */ (w)]).find(Boolean);
      if (word) block.strength = word;
      push(block, cond);
      chars += gl[2].length;
      return;
    }
    // [이름바뀜: 해원 | 너] → 화면에 보이는 '해원'이 잠깐 '너'로 바뀌었다가 돌아옴
    const rn = t.match(/^\[이름\s?바뀜\s*:\s*([^\]|]+)\|([^\],]+)(?:,\s*([^\]]+))?\]$/);
    if (rn) {
      narr = null;
      const ms = rn[3] ? readDuration(rn[3]) : 2500;
      if (rn[3] && !Number.isFinite(ms)) warn(line, '이름바뀜 시간은 "3초"처럼 써 주세요.');
      push({ type: 'rename', from: rn[1].trim(), to: rn[2].trim(), ms: Number.isFinite(ms) ? ms : 2500 }, cond);
      return;
    }

    const blackout = t.match(/^\[암전\s*[:：]\s*([^\]]*)\]\s*(.*)$/);
    if (blackout) {
      narr = chat = null;
      // [암전: 2초] [암전: 빨강] [암전: 2초 | 짙은빨강] → 유지 시간과 색 (순서 상관없음)
      let hold = null;
      let color = null;
      const odd = [];
      for (const part of blackout[1].split('|').map((v) => v.trim()).filter(Boolean)) {
        const asHold = parseBlackoutHold(part.replace(/^(?:시간|유지)\s*[:：]\s*/, ''));
        const asColor = readFxColor(part);
        if (asHold !== null && hold === null) hold = asHold;
        else if (asColor && !color) color = asColor;
        else odd.push(part);
      }
      if (odd.length) warn(line, '암전은 유지 시간(0~10초)과 색을 적어요. 예: [암전: 2.5초 | 짙은빨강]');
      const timing = { ...(hold === null ? {} : { blackoutHoldMs: hold }), ...(color ? { blackoutColor: color } : {}) };
      if (blackout[2].trim()) {
        push({ type: 'narration', text: blackout[2], fx: 'blackout', ...timing }, cond);
        chars += blackout[2].length;
      } else push({ type: 'effect', effect: 'blackout', ...timing }, cond);
      return;
    }

    const typedSound = t.match(/^\[타자기?\s*[:：]\s*소리\s*\]\s*(.*)$/);
    if (typedSound) {
      if (!typedSound[1].trim()) return warn(line, '[타자: 소리] 다음에 글을 써 주세요.');
      const start = scene.blocks.length;
      handle(`[글꾸미기: 타자 소리] ${typedSound[1]}`, line, cond);
      const target = scene.blocks.slice(start).find((block) => block.type === 'narration');
      if (target && !target.fx) target.fx = 'type';
      return;
    }

    const fx = t.match(/^\[(타자|타자기|피|창문|암전|흔들림|크게|작게|독자호명)\]\s*(.*)$/);
    if (fx) {
      narr = null;
      if (!fx[2].trim()) return warn(line, `[${fx[1]}] 다음에 글을 써 주세요.`);
      push({ type: 'narration', text: fx[2], fx: TEXT_FX_WORDS[fx[1]] }, cond);
      chars += fx[2].length;
      return;
    }

    const spoil = t.match(/^\[스포\]\s*(.*)$/);
    if (spoil) {
      narr = null;
      push({ type: 'narration', text: spoil[1], spoiler: true }, cond);
      chars += spoil[1].length;
      return;
    }

    const end = t.match(/^\[엔딩(?:\s*:\s*([^\]]*))?\]$/);
    if (end) {
      narr = null;
      const id = `e${Object.keys(endings).length + 1}`;
      endings[id] = { title: (end[1] ?? '').trim() || '엔딩' };
      if (call) hangup(cond); // 통화 중에 엔딩이면 전화도 끊고
      push({ type: 'ending', endingId: id }, cond);
      return;
    }

    const go = t.match(/^->\s*#\s*(.+)$/);
    if (go) {
      narr = null;
      const block = push({ type: 'goto', scene: '' }, cond);
      gotoRefs.push({ target: block, key: 'scene', title: go[1].trim(), line });
      return;
    }

    const unknownTag = t.match(/^\[([^\]]{1,20})\]/);
    if (unknownTag) warn(line, `[${unknownTag[1]}]는 모르는 태그라서 글로 보여요.`);
    addNarration(t, line, cond);
  };

  /** 검열선 블록: 이름이 있으면 다 긁었을 때 「검열_이름」 기억 */
  const addRedact = (parts, name, line, cond) => {
    /** @type {any} */
    const block = { type: 'redact', parts, effects: [] };
    if (name) {
      block.name = name;
      const flag = `검열_${safeName(name)}`;
      if (declareVar(flag, 'flag', line, `검열 복원: ${name}`)) block.effects.push({ set: flag, value: true });
    }
    chars += parts.reduce((n, p) => n + String(p.text ?? p.secret).length, 0);
    push(block, cond);
  };

  const addNarration = (text, line, cond) => {
    chars += text.length;
    let textAt = 0;
    if (narr && narr.key === condKey(cond)) {
      textAt = narr.block.text.length + 1;
      narr.block.text += `\n${text}`;
    } else narr = { key: condKey(cond), block: push({ type: 'narration', text }, cond) };
    const column = Math.max(0, lines[line - 1].lastIndexOf(text));
    anchors.set(line, { sceneId: scene.id, block: narr.block, textAt, column, length: text.length });
  };

  /** ? 선택지 줄 */
  const addOption = (t, line) => {
    const m = t.match(/^\?\s*(.*?)\s*(?:->\s*#\s*(.+))?$/);
    const text = (m?.[1] ?? '').trim();
    if (!text) {
      fail(line, '선택지 문장이 비어 있어요.');
      return;
    }
    if (!optionsHost) {
      // 통화 중 선택지는 통화 화면 안에 (전화를 받았을 때만)
      optionsHost = { block: push(call ? { type: 'choice', style: 'call', options: [] } : { type: 'choice', options: [] }, call ? callCond(null) : null), list: 'options' };
    }
    if (call) {
      call.cur = null;
      call.settings = false;
    }
    const host = optionsHost.block;
    anchors.set(line, { sceneId: scene.id, block: host });
    host[optionsHost.list] ??= [];
    const flag = `c${choices.length + 1}`;
    variables[flag] = { type: 'flag', initial: false, label: text.slice(0, 40) };
    /** @type {ChoiceOption} */
    const option = { text, effects: [{ set: flag, value: true }] };
    if (section) option.if = section.cond; // [조건: …] 아래의 선택지는 조건이 맞을 때만 보임
    if (m?.[2]) gotoRefs.push({ target: option, key: 'goto', title: m[2].trim(), line });
    host[optionsHost.list].push(option);
    if (optionsHost.list === 'buttons' && host.buttons.length > 4) fail(line, host.type === 'notice' ? '퀘스트 버튼은 4개까지예요.' : '시스템창 버튼은 4개까지예요.');
    choices.push({ text, flag, line });
    chars += text.length;
    lastOption = { flag, goes: Boolean(m?.[2]), line, option };
  };

  /** 들여쓴 휴대폰 줄: "메모: 내용" / "기억: …" / "힌트: …" / "알림: …" */
  const addPhoneLine = (t, line) => {
    const m = t.match(/^([^:：]{1,20})[:：]\s?(.*)$/);
    const known = m && (PHONE_APP_WORDS[m[1].trim()] || /^(?:기억|알림|알림도착|카톡방|이전메시지|힌트\d*|오답\s*\d+\s*회|최대\s*시도(?:\s*횟수)?|실패(?:이동)?|한도이동|시간|날짜)$/.test(m[1].trim()));
    // 앱 줄 아래 이어지는 줄 (메모 둘째 줄, "윤서진: 내용" 같은 다음 문자)은 바로 위 앱 내용에 붙어요
    if (!known && lastApp) {
      lastApp.text = lastApp.text ? `${lastApp.text}\n${t}` : t;
      chars += t.length;
      return;
    }
    if (!m) {
      warn(line, '휴대폰 아래 줄은 "메모: 내용"처럼 써 주세요.');
      return;
    }
    const [word, value] = [m[1].trim(), m[2]];
    if (word === '시간' || word === '날짜') {
      if (word === '시간') phone.time = value.trim().slice(0, 10) || phone.time;
      else phone.date = value.trim().slice(0, 40);
      return;
    }
    chars += value.length;
    const key = word.replace(/\s+/g, '');
    const stageHint = key.match(/^(?:오답(\d+)회|힌트(\d+))$/);
    if (stageHint || ['힌트', '최대시도', '최대시도횟수', '실패', '실패이동', '한도이동'].includes(key)) {
      if (!phone.lock?.code) return warn(line, '휴대폰에 비밀번호를 먼저 정해 주세요. 예: [폰: 1205]');
      if (stageHint) {
        const count = phoneAttemptLimit(stageHint[1] ?? stageHint[2]);
        if (!count) return warn(line, `오답 힌트는 1~${PHONE_MAX_ATTEMPTS}회 사이로 써 주세요.`);
        const hints = phone.lock.hints ??= [];
        while (hints.length < count) hints.push('');
        hints[count - 1] = value.trim().slice(0, PHONE_HINT_MAX);
      } else if (key === '힌트') phone.lock.hint = value;
      else if (key === '최대시도' || key === '최대시도횟수') {
        const max = phoneAttemptLimit(value.trim());
        if (!max) return warn(line, `최대 시도 횟수는 1~${PHONE_MAX_ATTEMPTS}회 사이의 숫자로 써 주세요.`);
        phone.lock.maxTries = max;
      } else sceneRef(phone.lock, 'failGoto', value.trim(), line, '휴대폰 실패');
    } else if (word === '이전메시지') {
      if (phone.model === 'flip') return warn(line, '이전메시지:는 꺼진 화면 알림을 쓰는 [폰]에서 지원해요.');
      let thread = phone.apps.find(app => app.app === 'messages');
      if (!thread) {
        if (phone.apps.length >= 8) return warn(line, '휴대폰 앱은 8개까지예요. 메시지 앱을 추가할 자리가 없어요.');
        thread = { app: 'messages', text: '' };
        phone.apps.push(thread);
      }
      thread.text = thread.text ? `${thread.text}\n${value}` : value;
    } else if (word === '카톡방' || word === '알림도착') {
      if (phone.model === 'flip') return warn(line, '꺼진 화면의 카톡 알림은 [폰]에서만 써요.');
      if (word === '카톡방') {
        phone.chatRoom = value.trim().slice(0,PHONE_ARRIVAL_LIMITS.room);
        return;
      }
      const arrivals = phone.arrivals ??= [];
      if (arrivals.length >= PHONE_ARRIVAL_LIMITS.count) return fail(line, '도착 알림은 10개까지 넣을 수 있어요.');
      const arrival = phoneArrivalSetting(value, arrivals.length);
      if (!arrival) return fail(line, '알림도착은 “0.8초 | 보낸 사람 | 내용”처럼 써 주세요. 두 번째부터 간격은 0.3~12초예요.');
      arrivals.push(arrival);
    } else if (word === '알림') {
      phone.notification = { app: 'messages', text: value };
    } else if (word === '기억') {
      if (!lastApp) {
        warn(line, '"기억:"은 앱 줄 바로 아래에 써 주세요.');
        return;
      }
      const flag = `m${Object.keys(variables).filter((k) => k.startsWith('m')).length + 1}`;
      variables[flag] = { type: 'flag', initial: false, label: `기억: ${value.slice(0, 30)}` };
      lastApp.memory = value;
      lastApp.effects = [{ set: flag, value: true }];
    } else if (PHONE_APP_WORDS[word]) {
      if (phone.apps.length >= 8) {
        warn(line, '휴대폰 앱은 8개까지예요.');
        return;
      }
      lastApp = { app: PHONE_APP_WORDS[word], text: value };
      phone.apps.push(lastApp);
    } else {
      warn(line, `"${word}"는 휴대폰 앱이 아니에요. (메시지·통화·메모·사진·SNS·녹음)`);
    }
  };

  /**
   * 들여쓴 컴퓨터 줄
   *   파일:      "메모 일기.txt: 첫 줄"  (종류 낱말 + 파일 이름 + : 내용)
   *   파일 설정: "아이콘: 자물쇠" "기억: …" "암호: 0417" "암호힌트: …"
   *   컴퓨터:    "사용자: 김도윤" "시간: 23:41" "날짜: …" "배경: 바다" "소개: …" "힌트: …"(첫 파일 전)
   *   나머지 줄은 바로 위 파일 내용에 한 줄씩 이어져요
   */
  const addDesktopLine = (t, line) => {
    const file = t.match(/^(\S+)\s+([^:：]{1,40}?)\s*[:：]\s?(.*)$/);
    if (file && Object.hasOwn(DESKTOP_KIND_WORDS, file[1])) {
      if (desktop.files.length >= DESKTOP_LIMITS.files) return warn(line, `바탕화면 파일은 ${DESKTOP_LIMITS.files}개까지예요.`);
      const name = file[2].trim();
      if (name.length > DESKTOP_LIMITS.name) warn(line, `파일 이름은 ${DESKTOP_LIMITS.name}자까지예요.`);
      lastFile = { kind: DESKTOP_KIND_WORDS[file[1]], name: name.slice(0, DESKTOP_LIMITS.name), text: file[3] };
      desktop.files.push(lastFile);
      chars += name.length + file[3].length;
      return;
    }
    const kv = t.match(/^([^:：\s]{1,8})[:：]\s?(.*)$/);
    const key = kv?.[1];
    const value = (kv?.[2] ?? '').trim();
    // 공문서 안의 "그림:" "사진:" "표:" 같은 줄은 새 파일이 아니라 그 문서 내용
    if (lastFile?.kind === 'official' && key && ['수신', '경유', '제목', '표', '그림', '사진', '붙임', '발행', '하단'].includes(key)) {
      const ref = ['그림', '사진'].includes(key) ? value.split('|')[0].trim() : '';
      if (/^img-/i.test(ref) && !IMAGE_ID.test(ref)) warn(line, '그림 ID가 올바르지 않아요. 「사진 넣기」로 올린 뒤 나오는 img-… 를 그대로 써 주세요.');
      lastFile.text = lastFile.text ? `${lastFile.text}\n${t}` : t;
      chars += t.length;
      return;
    }
    // "휴지통: 내용"처럼 이름 없이 쓰면 종류 낱말이 파일 이름
    if (key && Object.hasOwn(DESKTOP_KIND_WORDS, key)) {
      if (desktop.files.length >= DESKTOP_LIMITS.files) return warn(line, `바탕화면 파일은 ${DESKTOP_LIMITS.files}개까지예요.`);
      lastFile = { kind: DESKTOP_KIND_WORDS[key], name: key, text: kv?.[2] ?? '' };
      desktop.files.push(lastFile);
      chars += lastFile.text.length;
      return;
    }
    if (lastFile && key === '아이콘') {
      const icon = desktopIcon(value);
      if (icon) lastFile.icon = icon;
      else warn(line, '아이콘은 그림 이름(폴더·문서·사진·자물쇠·열쇠·일기장·해골 …)이나 이모지 하나로 써 주세요.');
      return;
    }
    if (lastFile && key === '기억') {
      const flag = `m${Object.keys(variables).filter((k) => k.startsWith('m')).length + 1}`;
      variables[flag] = { type: 'flag', initial: false, label: `기억: ${value.slice(0, 30)}` };
      lastFile.memory = value;
      lastFile.effects = [{ set: flag, value: true }];
      return;
    }
    if (lastFile && key === '암호') {
      const code = desktopCode(value);
      if (code) lastFile.lock = { ...lastFile.lock, code };
      else warn(line, '파일 암호는 띄어쓰기 없이 글자·숫자 16자까지예요.');
      return;
    }
    if (lastFile && key === '암호힌트') {
      if (!lastFile.lock) return warn(line, '"암호힌트:"는 "암호:" 줄 다음에 써 주세요.');
      lastFile.lock.hint = value;
      return;
    }
    if (!lastFile && key && ['사용자', '시간', '날짜', '배경', '소개', '힌트'].includes(key)) {
      if (key === '사용자') desktop.user = value.slice(0, DESKTOP_LIMITS.user);
      else if (key === '시간') desktop.time = value;
      else if (key === '날짜') desktop.date = value;
      else if (key === '소개') desktop.intro = value;
      else if (key === '배경') {
        const wall = DESKTOP_WALL_WORDS[/** @type {keyof typeof DESKTOP_WALL_WORDS} */ (value)];
        if (wall) desktop.wallpaper = wall;
        else warn(line, '배경은 밤·노을·바다·분홍·숲·흑백 중에 골라 주세요.');
      } else if (!desktop.lock) warn(line, '컴퓨터에 비밀번호를 먼저 정해 주세요. 예: [컴퓨터: dy0612]');
      else desktop.lock.hint = value;
      chars += value.length;
      return;
    }
    if (!lastFile) {
      warn(line, '컴퓨터 아래 줄은 "메모 일기.txt: 내용"처럼 파일 종류(메모·사진·폴더·녹음·메일·채팅·인터넷·휴지통)로 시작해 주세요.');
      return;
    }
    lastFile.text = lastFile.text ? `${lastFile.text}\n${t}` : t;
    chars += t.length;
  };

  /** 화면 블록 머리 줄 → 빈 블록 */
  const startScreen = (kind, arg, line, cond, word = '') => {
    /** @type {any} */
    let block;
    if (kind === 'ticket') {
      if (arg.length > TICKET_LIMITS.title) fail(line, '티켓 제목은 90자까지예요.');
      block = { type: 'receipt', style: 'ticket', title: arg, rows: [] };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'discord_voice') {
      const [channelName, serverName] = arg.split('|').map((v) => v.trim());
      block = { type: 'discord_voice', channelName, serverName, initialSeconds: 0, playMode: 'auto', members: [], lines: [] };
      push(block, cond);
      return { kind, block, line };
    }
    if (kind === 'guild') {
      // [디코: 서버 | #채널]
      const [server = '', ...rest] = arg.split('|').map((x) => x.trim());
      block = { type: 'guild', server: (server || '서버').slice(0, GUILD_LIMITS.server), channel: (rest.join(' ').replace(/^#+/, '').trim() || '일반').slice(0, GUILD_LIMITS.channel), items: [] };
      push(block, cond);
      return { kind, block, line, time: '' };
    }
    if (kind === 'live') {
      // [방송: 채널 | 제목]
      const [channel = '', ...rest] = arg.split('|').map((x) => x.trim());
      block = { type: 'live', channel: (channel || '게임 방송').slice(0, LIVE_LIMITS.channel), title: rest.join(' | ').slice(0, LIVE_LIMITS.title), game: '', viewers: 0, mood: 'fun', items: [] };
      push(block, cond);
      return { kind, block, line };
    }
    if (kind === 'timer') {
      // [타이머: 폭탄해제] → 아래 ? 선택지(또는 [잠금장치])에 제한 시간
      const parts = arg.split(/\s*[,，]\s*/).filter(Boolean);
      const sec = parts.map(readDuration).find(Number.isFinite);
      const name = parts.find((p) => !Number.isFinite(readDuration(p))) ?? '';
      block = { type: 'choice', options: [], timer: { ms: sec ?? 30000, mode: 'real', start: 'auto', effects: [], doneEffects: [] } };
      if (name) block.timer.name = name;
      push(block, cond);
      optionsHost = { block, list: 'options' };
      timers.push({ block, line });
      return { kind, block, line, loose: true, hasTime: sec !== undefined };
    }
    if (kind === 'tune') {
      if (word === '무전기') {
        const channel = arg ? walkieChannel(arg) : WALKIE_DEFAULT;
        if (channel === null) fail(line, '무전기 채널은 1~16 중 하나를 써 주세요. 예: [무전기: 4]');
        block = { type: 'tune', variant: 'walkie', target: channel ?? WALKIE_DEFAULT, min: 1, max: WALKIE_CHANNELS, tolerance: 0, line: '', correct: { effects: [] } };
        push(block, cond);
        return { kind, block, line, loose: true };
      }
      // [주파수: 98.5] → 라디오 다이얼을 그 주파수에 맞춰야 넘어감
      const target = Number(arg.replace(/[^\d.]/g, ''));
      if (!arg || !Number.isFinite(target) || target <= 0) fail(line, '맞출 주파수를 써 주세요. 예: [주파수: 98.5]');
      block = { type: 'tune', target: Number.isFinite(target) ? target : 98.5, min: 88, max: 108, tolerance: 0.3, line: '', correct: { effects: [] } };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'flashlight') {
      // [손전등] → 어둠 속을 손가락 불빛으로 비춰 단서 찾기 (금기 구역은 비추면 안 됨)
      const cabinet = word === '캐비닛' || word === '보관함';
      if (cabinet && arg && !['어둠', '밝음', 'dark', 'bright'].includes(arg)) warn(line, '캐비닛은 밝음 또는 어둠으로 설정해 주세요.');
      block = { type: 'flashlight', text: cabinet ? '' : arg, clue: '', correct: { effects: [] } };
      if (cabinet) block.cabinet = { mode: cabinetMode(arg), clues: {} };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'jigsaw') {
      // [조각퍼즐: 찢어진 약도] → 돌아간 종이 4조각을 탭해서 바로 세우기
      block = { type: 'jigsaw', title: arg, text: '', correct: { effects: [] } };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'glitch') {
      // [글리치] / [글리치: 강함, 2초] → 화면 전체가 깨지는 연출 (아래 강도:·시간:)
      block = { type: 'effect', effect: 'glitch', strength: 'normal', ms: 1000 };
      for (const p of arg.split(/\s*[,，]\s*/).filter(Boolean)) {
        if (GLITCH_WORDS[/** @type {keyof typeof GLITCH_WORDS} */ (p)]) block.strength = GLITCH_WORDS[/** @type {keyof typeof GLITCH_WORDS} */ (p)];
        else if (Number.isFinite(readDuration(p))) block.ms = readDuration(p);
        else warn(line, `글리치 설정 "${p}"를 모르겠어요. (약함·보통·강함, 2초)`);
      }
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'rewrite') {
      // [화면변조] 기존: … / 변경: … → 이미 읽은 문장이 다른 문장으로 바뀜
      const [from = '', to = ''] = arg.split('|').map((s) => s.trim());
      block = { type: 'rewrite', from, to };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'address') {
      // [독자호명] 다음 줄들(빈 줄까지) → 화면이 독자에게 직접 말을 거는 문장
      block = { type: 'narration', text: '', fx: 'address' };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'evidence') {
      // [증거수집: 해원의 사진] → 수첩·추리 보드에 들어가는 증거 카드
      if (!arg) fail(line, '증거 이름을 써 주세요. 예: [증거수집: 해원의 사진]');
      block = { type: 'item', kind: 'evidence', name: arg, text: '', effects: [] };
      if (scene.title) block.place = scene.title;
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'deduce') {
      deduceCount += 1;
      block = { type: 'deduce', name: arg, need: [], conclusion: '', correct: { effects: [] } };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (kind === 'lock') {
      lockCount += 1;
      block = { type: 'input', style: 'lock', name: arg || '잠금장치', prompt: '', answerHashes: [], correct: { effects: [] } };
      // 바로 위 [타이머]에 선택지가 없으면: 그 제한 시간을 이 잠금장치에 (제한 시간 안에 풀기)
      const prev = scene.blocks[scene.blocks.length - 1];
      if (prev?.type === 'choice' && prev.timer && !prev.options.length) {
        scene.blocks.pop();
        if (prev.matchClock) fail(line, '경기시계에 연동하는 타이머 아래에는 잠금장치 대신 선택지를 써 주세요.');
        block.timer = prev.timer;
        if (prev.if && !cond) cond = prev.if;
        const t = timers.find((x) => x.block === prev);
        if (t) t.block = block;
        optionsHost = null;
      }
      push(block, cond);
      return { kind, block, line, loose: true, answers: [] };
    }
    if (kind === 'silence') {
      // [침묵: 10초, 해원] → 바로 아래 ? 줄들이 붙는 선택지 + 보이지 않는 '침묵'
      const parts = arg.split(/\s*[,，]\s*/).filter(Boolean);
      const sec = parts.map((p) => p.match(/^(\d+(?:\.\d+)?)\s*초?$/)).find(Boolean);
      const who = parts.find((p) => !/^\d/.test(p)) ?? '';
      if (!sec) warn(line, '침묵 시간을 써 주세요. 예: [침묵: 10초] (안 쓰면 10초)');
      const flag = `s${silences.length + 1}`;
      silences.push(flag);
      variables[flag] = { type: 'flag', initial: false, label: `침묵${who ? `: ${who}` : ''}`, hidden: true };
      /** @type {any[]} */
      const effects = [{ set: flag, value: true }];
      declareVar('침묵횟수', 'number', line);
      effects.push({ add: '침묵횟수', value: 1 });
      if (who && declareVar(`침묵_${who}`, 'number', line)) effects.push({ add: `침묵_${who}`, value: 1 });
      block = { type: 'choice', options: [], silence: { ms: Math.round(Number(sec?.[1] ?? 10) * 1000), effects } };
      if (call) block.style = 'call'; // 통화 중 침묵
      push(block, cond);
      optionsHost = { block, list: 'options' };
      return { kind, block, line, loose: true };
    }
    // [3D 종이: 이름 | 코르크] → 아래 2칸 들여쓴 줄에 [종이 · …] / 제목: / 본문: / > 이어 쓰기
    // [여권 도장] → 아래 2칸 들여쓴 줄에 표지: · 도장: · 비자: …
    // [X: 피드 이름] → 아래 2칸 들여쓴 줄에 시작: · 테마: · [트윗 …] · 본문: · [멘션 …]
    if (kind === 'twitter_x') {
      block = defaultTwitterX();
      if (arg) block.feedTitle = arg.slice(0, 20);
      push(block, cond);
      return { kind, block, line, tx: { field: null, tweet: null } };
    }
    if (kind === 'story_vn') {
      block = { ...defaultStoryVn(), scenes: [] };
      push(block, cond);
      return { kind, block, line };
    }
    if (kind === 'document_sheet') {
      block = { ...defaultDocumentSheet(), title: arg, rows: [] };
      push(block, cond);
      return { kind, block, line };
    }
    if (kind === 'passport') {
      block = defaultPassport();
      push(block, cond);
      return { kind, block, line, pp: { field: null } };
    }
    if (kind === 'paperboard') {
      const parts = arg.split('|').map((x) => x.trim());
      let boardBg = 'cork';
      for (const part of parts.slice(1)) {
        const bg = paperboardBgWord(part.replace(/^보드\s*[:：]\s*/, ''));
        if (bg) boardBg = bg;
        else if (part) warn(line, `보드는 ${Object.values(PAPERBOARD_BG_NAMES).join('·')} 중에서 골라 주세요.`);
      }
      block = { type: 'paperboard', name: parts[0] ?? '', boardBg, papers: [] };
      push(block, cond);
      return { kind, block, line, paper: null, field: null };
    }
    // 포스트잇·안내문은 들여쓰지 않아도 다음 빈 줄까지가 내용 (loose)
    if (kind === 'postit' || kind === 'poster') {
      const parts = arg.split(/\s*,\s*/).filter(Boolean);
      if (kind === 'postit') {
        // [포스트잇: 노랑] → 색 이름은 제목이 아니라 기본 색
        const color = parts.map((p) => POSTIT_COLOR_WORDS[/** @type {keyof typeof POSTIT_COLOR_WORDS} */ (p)]).find(Boolean) ?? 'yellow';
        block = { type: 'postit', name: parts.filter((p) => !(p in POSTIT_COLOR_WORDS)).join(', '), notes: [] };
        push(block, cond);
        return { kind, block, line, loose: true, color, open: null };
      }
      const old = parts.some((p) => POSTER_OLD_WORDS.includes(p));
      block = { type: 'poster', label: word, style: old ? 'old' : 'clean', title: parts.filter((p) => !POSTER_OLD_WORDS.includes(p)).join(', '), lines: [] };
      push(block, cond);
      return { kind, block, line, loose: true };
    }
    if (Object.hasOwn(BOARD_STYLE_LABELS, kind)) {
      // [익명게시판: 스퀘어 | 더쿠] / [익명게시판: 자유게시판 | 모양: 에타] → 커뮤니티 화면 모양
      let name = arg, look = '';
      if (kind === 'anon' && arg.includes('|')) {
        const parts = arg.split('|').map((x) => x.trim());
        const rest = [];
        for (const part of parts) {
          const word = part.replace(/^모양\s*[:：]\s*/, '');
          if (Object.hasOwn(BOARD_LOOK_WORDS, word)) look = BOARD_LOOK_WORDS[word];
          else if (/^모양\s*[:：]/.test(part)) warn(line, `게시판 모양은 ${Object.keys(BOARD_LOOK_WORDS).filter((w) => BOARD_LOOK_WORDS[w]).join('·')} 중에서 골라 주세요.`);
          else rest.push(part);
        }
        name = rest.filter(Boolean).join(' | ');
      }
      block = { type: 'board', style: kind, name: name || (kind === 'school' ? '자유게시판' : BOARD_STYLE_LABELS[kind]), title: '', body: '', pages: [{ comments: [] }] };
      if (look) block.look = look;
    } else if (kind === 'market') block = { type: 'market', app: arg || '동네장터', item: { name: '', price: '', place: '', status: 'selling' }, messages: [] };
    else if (kind === 'dm') block = { type: 'dm', account: arg || 'unknown', messages: [] };
    else if (kind === 'story') {
      const [account, ago] = arg.split(/\s*[·•|]\s*/);
      block = { type: 'story', account: (account || 'unknown').trim(), ago: (ago ?? '').trim(), slides: [{}] };
    } else block = { type: 'delivery', app: arg || '한끼배달', store: '', items: [], fee: 0, step: 0 };
    push(block, cond);
    return { kind, block, line, slide: block.slides?.[0] };
  };

  /** 들여쓴 화면 줄 */
  /**
   * 포스트잇 한 줄
   *   노랑: 메모        → 노란 메모 한 장
   *   분홍              → 분홍 메모 한 장을 열고, 아래 줄들이 그 메모의 내용
   *   그냥 글           → 열린 메모에 이어 쓰기, 없으면 머리 줄 색으로 새 메모
   */
  const addPostitLine = (t, line) => {
    const { block } = screen;
    const word = (s) => POSTIT_COLOR_WORDS[/** @type {keyof typeof POSTIT_COLOR_WORDS} */ (s.trim())];
    const styledNote = t.match(/^(노랑|분홍|하늘|연두|보라)\s*\(([^)]{1,180})\)\s*[:：]\s*(.*)$/);
    if (styledNote) {
      if (block.notes.length >= 12) return warn(line, '포스트잇은 12장까지예요.');
      const note = { color: word(styledNote[1]), text: styledNote[3].trim() };
      for (const option of styledNote[2].split(/[,，]/)) {
        const part = option.match(/^\s*([^=]+?)\s*=\s*(.*?)\s*$/);
        const key = part && Object.hasOwn(POSTIT_STYLE_KEYS, part[1]) ? POSTIT_STYLE_KEYS[part[1]] : null;
        const value = key === 'label' ? postitLabel(part[2]) : key ? postitStyleValue(key, part[2]) : undefined;
        if (value) note[key] = value;
        else warn(line, '포스트잇 모양은 글꼴=문예 명조, 잉크=연필처럼 정해진 값을 써 주세요.');
      }
      block.notes.push(note);
      screen.open = note.text ? null : note;
      return;
    }
    const bare = word(t.replace(/[:：]\s*$/, ''));
    const kv = t.match(/^([^:：]{1,6})[:：]\s*(.*)$/);
    const color = bare ?? (kv ? word(kv[1]) : undefined);
    if (color) {
      if (block.notes.length >= 12) return warn(line, '포스트잇은 12장까지예요.');
      const note = { color, text: bare ? '' : kv[2].trim() };
      block.notes.push(note);
      screen.open = bare ? note : null;
      return;
    }
    if (screen.open) {
      screen.open.text = screen.open.text ? `${screen.open.text}\n${t}` : t;
      return;
    }
    if (block.notes.length >= 12) return warn(line, '포스트잇은 12장까지예요.');
    block.notes.push({ color: screen.color, text: t });
  };

  /** [3D 종이] 아래 한 줄: [종이 · …] 새 종이 / 제목(…): 글 / 본문(…): 글 / > 본문 다음 줄 */
  const addPaperLine = (t, line) => {
    const { block } = screen;
    const full = () => block.papers.length >= PAPERBOARD_LIMITS.papers;
    const meta = readPaperMeta(t, block.papers.length);
    if (meta) {
      screen.field = null;
      if (full()) { screen.paper = null; return warn(line, `3D 종이는 ${PAPERBOARD_LIMITS.papers}장까지예요.`); }
      if (meta.bad.length) warn(line, `종이 줄에서 모르는 말: ${meta.bad.join(', ')} (색·고정·위치·크기·기울기·접기·층·팔랑임·떨어짐을 써요)`);
      block.papers.push(meta.paper);
      screen.paper = meta.paper;
      return;
    }
    const tx = readPaperText(t);
    const cont = t.match(/^>\s?(.*)$/);
    if (!tx && !cont) return warn(line, '3D 종이 아래에는 [종이 · 노랑 · 테이프] 줄, "제목: 글", "본문: 글", "> 다음 줄"을 써 주세요.');
    if (!screen.paper) {
      if (full()) return warn(line, `3D 종이는 ${PAPERBOARD_LIMITS.papers}장까지예요.`);
      screen.paper = blankPaper(block.papers.length);
      block.papers.push(screen.paper);
    }
    const paper = screen.paper;
    if (tx) {
      if (tx.bad.length) warn(line, `글자 모양에서 모르는 말: ${tx.bad.join(', ')} (고딕·명조·손글씨·둥근, 11~24, 기울임, 왼쪽·가운데·오른쪽)`);
      paper[tx.field] = tx.text;
      if (tx.font) paper[`${tx.field}Font`] = tx.font;
      if (tx.size) {
        if (tx.size < PAPERBOARD_LIMITS.size[0] || tx.size > PAPERBOARD_LIMITS.size[1]) warn(line, '글자 크기는 11~24 사이로 써 주세요.');
        paper[`${tx.field}Size`] = tx.size;
      }
      paper[`${tx.field}Italic`] = tx.italic;
      if (tx.align) paper[`${tx.field}Align`] = tx.align;
      screen.field = tx.field;
    } else if (screen.field === 'body') paper.body += `\n${cont[1]}`;
    else return warn(line, '"> 다음 줄"은 "본문:" 줄 아래에 써요. (제목은 한 줄이에요)');
    const max = screen.field === 'title' ? PAPERBOARD_LIMITS.title : PAPERBOARD_LIMITS.body;
    const styled = decodePaperStyles(tx ? tx.text : cont?.[1] ?? '');
    if (styled.unknown.length) warn(line, `글꾸미기에서 모르는 이름: ${styled.unknown.join(', ')} (타자·떨림·빛남·굵게·빨강·노란 형광펜처럼 써요)`);
    if (decodePaperStyles(paper[screen.field]).text.length > max) warn(line, `종이 ${screen.field === 'title' ? '제목' : '본문'}은 ${max}자까지만 보여요.`);
  };

  /** "#장면 이름" → 끝에서 장면 id로 연결 */
  const sceneRef = (target, key, value, line, what) => {
    const m = value.match(/^#\s*(.+)$/);
    if (!m) return warn(line, `${what}에는 "#장면 이름"을 써 주세요.`);
    gotoRefs.push({ target, key, title: m[1].trim(), line });
  };

  /** 잠금장치·침묵 아래 "이름: 값" 줄 */
  const addSettingLine = (t, line) => {
    const { kind, block } = screen;
    const kv = t.match(/^([^:：]{1,8})[:：]\s*(.*)$/);
    const label = { tune: '주파수', flashlight: '손전등', jigsaw: '조각퍼즐', lock: '잠금장치', silence: '침묵', timer: '타이머', glitch: '글리치', rewrite: '화면변조' }[kind] ?? '설정';
    if (!kv) return warn(line, `${label} 아래 줄은 "이름: 값"처럼 써 주세요.`);
    const key = kv[1].trim().replace(/\s+/g, '');
    const value = kv[2].trim();
    const yes = /^(예|네|응|켬|true)$/i.test(value);
    if (kind === 'timer') {
      const tm = block.timer;
      if (key === '시간') {
        const ms = readDuration(value);
        if (Number.isFinite(ms)) { tm.ms = ms; screen.hasTime = true; } else warn(line, '시간은 "30"(초) 또는 "1분 30초"처럼 써 주세요.');
      } else if (key === '경기시계') {
        if (yes || /^(켜기|연동)$/.test(value)) block.matchClock = true;
        else delete block.matchClock;
      } else if (key === '시간초과' || key === '실패') sceneRef(tm, 'goto', value, line, '시간초과');
      else if (key === '완료' || key === '성공') sceneRef(tm, 'done', value, line, '완료');
      else if (key === '진행') {
        if (/일시|멈|보는/.test(value)) tm.mode = 'pause';
        else if (/실시간|계속/.test(value)) tm.mode = 'real';
        else warn(line, '진행은 "실시간"(창을 닫아도 흐름) 또는 "일시정지"(보는 동안만)로 써 주세요.');
      } else if (key === '시작') {
        if (/직접|버튼|수동/.test(value)) tm.start = 'manual';
        else if (/자동/.test(value)) tm.start = 'auto';
        else warn(line, '시작은 "자동" 또는 "직접"으로 써 주세요.');
      } else if (key === '경고') {
        const ms = readDuration(value);
        if (Number.isFinite(ms)) tm.warn = ms; else warn(line, '경고는 "10"(초 남았을 때)처럼 써 주세요.');
      } else if (key === '기억' || key === '완료기억') tm.doneEffects.push(...parseMemory(value, line));
      else if (key === '초과기억' || key === '실패기억') tm.effects.push(...parseMemory(value, line));
      else warn(line, `타이머에 "${key}:"는 없어요. (시간·시간초과·완료·진행·시작·경고·기억·초과기억)`);
      return;
    }
    if ((kind === 'tune' && block.variant !== 'walkie') || (kind === 'flashlight' && !block.cabinet)) {
      const problem = readDeviceSetting(block, key, value);
      if (problem !== null) return problem ? warn(line, problem) : undefined;
    }
    if (kind === 'tune') {
      if (block.variant === 'walkie' && (key === '범위' || key === '오차')) {
        warn(line, '무전기는 1~16번 채널 가운데 하나를 정확히 맞춰요.');
        return;
      }
      if (key === '범위') {
        const m = value.match(/^(\d+(?:\.\d+)?)\s*(?:~|-|–|부터)\s*(\d+(?:\.\d+)?)/);
        if (m && Number(m[2]) > Number(m[1])) { block.min = Number(m[1]); block.max = Number(m[2]); } else warn(line, '범위는 "88.0 ~ 108.0"처럼 써 주세요.');
      } else if (key === '성공대사' || key === '대사' || key === '목소리') block.line = value;
      else if (key === '성공') sceneRef(block.correct, 'goto', value, line, '성공');
      else if (key === '오차') {
        const n = Number(value.replace(/[^\d.]/g, ''));
        if (n > 0) block.tolerance = n; else warn(line, '오차는 "0.3"처럼 써 주세요.');
      } else if (key === '기억') block.correct.effects.push(...parseMemory(value, line));
      else warn(line, `주파수에 "${key}:"는 없어요. (범위·성공대사·성공·오차·버티기·잡음·배경색·글자색·바늘색·기억)`);
      return;
    }
    if (kind === 'flashlight') {
      if (block.cabinet) {
        const n = /^0*([78])번?$/.exec(key);
        if (n) block.cabinet.clues[Number(n[1])] = value;
        else if (key === '설명') block.text = block.text ? `${block.text}\n${value}` : value;
        else if (key === '성공' || key === '발견') sceneRef(block.correct, 'goto', value, line, '성공');
        else if (key === '기억') block.correct.effects.push(...parseMemory(value, line));
        else warn(line, '캐비닛에는 설명, 7번, 8번, 성공, 기억을 쓸 수 있어요.');
        return;
      }
      if (key === '단서') block.clue = value;
      else if (key === '설명') block.text = block.text ? `${block.text}\n${value}` : value;
      else if (key === '금기') block.taboo = value.replace(/\s*\([^)]*\)\s*$/, ''); // 뒤의 (괄호 설명)은 작가용 메모
      else if (key === '금기이동') sceneRef(block.tabooGo ??= { effects: [] }, 'goto', value, line, '금기이동');
      else if (key === '성공' || key === '발견') sceneRef(block.correct, 'goto', value, line, '성공');
      else if (key === '기억') block.correct.effects.push(...parseMemory(value, line));
      else if (key === '금기기억') (block.tabooGo ??= { effects: [] }).effects.push(...parseMemory(value, line));
      else if (key === '크기' || key === '원크기' || key === '원 크기') {
        const size = readFxSize(value);
        if (size === null) warn(line, '불빛 크기는 작게·보통·크게·아주 크게, 또는 24~140 숫자로 써 주세요.');
        else block.lightSize = size;
      } else if (key === '빛' || key === '빛색' || key === '빛 색' || key === '어둠' || key === '어둠색' || key === '어둠 색') {
        const color = readFxColor(value);
        if (!color) warn(line, `"${value}"는 모르는 색이에요. 노랑·달빛·남색 같은 이름이나 #ffcc00처럼 써 주세요.`);
        else block[key.startsWith('빛') ? 'lightColor' : 'darkColor'] = color;
      }
      else warn(line, `손전등에 "${key}:"는 없어요. (설명·단서·금기·금기이동·성공·기억·금기기억·크기·빛·어둠·찾는 시간·금기 시간)`);
      return;
    }
    if (kind === 'jigsaw') {
      if (key === '내용') block.text = block.text ? `${block.text}\n${value}` : value;
      else if (key === '성공') sceneRef(block.correct, 'goto', value, line, '성공');
      else if (key === '기억') block.correct.effects.push(...parseMemory(value, line));
      else warn(line, `조각퍼즐에 "${key}:"는 없어요. (내용·성공·기억)`);
      return;
    }
    if (kind === 'glitch') {
      if (key === '강도' || key === '세기') {
        if (GLITCH_WORDS[/** @type {keyof typeof GLITCH_WORDS} */ (value)]) block.strength = GLITCH_WORDS[/** @type {keyof typeof GLITCH_WORDS} */ (value)];
        else warn(line, '강도는 약함·보통·강함 중에 써 주세요.');
      } else if (key === '시간') {
        const ms = readDuration(value);
        if (Number.isFinite(ms)) block.ms = ms; else warn(line, '시간은 "2"(초)처럼 써 주세요.');
      } else warn(line, `글리치에 "${key}:"는 없어요. (강도·시간)`);
      return;
    }
    if (kind === 'rewrite') {
      if (key === '기존' || key === '원래') block.from = value;
      else if (key === '변경' || key === '바뀜' || key === '바꿈') block.to = value;
      else warn(line, `화면변조에 "${key}:"는 없어요. (기존·변경)`);
      return;
    }
    if (kind === 'evidence') {
      if (key === '설명' || key === '내용') block.text = block.text ? `${block.text}\n${value}` : value;
      else if (key === '이미지' || key === '사진') block.image = value;
      else if (key === '분류' || key === '종류') {
        if (EVIDENCE_WORDS[value]) block.category = EVIDENCE_WORDS[value];
        else warn(line, '증거 분류는 사진·문서·물건·기록·증언 중에 써 주세요.');
      } else if (key === '위치' || key === '발견' || key === '발견장소' || key === '장소') block.place = value;
      else if (key === '기억') block.effects.push(...parseMemory(value, line));
      else warn(line, `증거에 "${key}:"는 없어요. (설명·이미지·분류·위치·기억)`);
      return;
    }
    if (kind === 'deduce') {
      const names = () => value.split(/\s*[,，|+]\s*/).map((s) => s.trim()).filter(Boolean);
      if (key === '필요한증거' || key === '증거' || key === '연결' || key === '조합') {
        for (const n of names()) {
          block.need.push(n);
          evidenceUses.push({ name: n, line });
        }
      } else if (key === '결론' || key === '추론' || key === '결과') block.conclusion = value;
      else if (key === '성공') sceneRef(block.correct, 'goto', value, line, '성공');
      else if (key === '실패') {
        if (value.startsWith('#')) sceneRef(block.wrong ??= { effects: [] }, 'goto', value, line, '실패');
        else block.failText = value; // 글이면 틀렸을 때 보이는 말 (다시 해 볼 수 있음)
      } else if (key === '실패문구' || key === '틀리면') block.failText = value;
      else if (key === '힌트') block.hint = value;
      else if (key === '최대시도' || key === '시도') block.maxTries = Number(value.replace(/[^\d]/g, '')) || undefined;
      else if (key === '기억') block.correct.effects.push(...parseMemory(value, line));
      else if (key === '실패기억') (block.wrong ??= { effects: [] }).effects.push(...parseMemory(value, line));
      else warn(line, `추리 조합에 "${key}:"는 없어요. (필요한증거·결론·성공·실패·힌트·최대시도·기억·실패기억)`);
      return;
    }
    if (kind === 'lock') {
      if (key === '설명') block.prompt = block.prompt ? `${block.prompt}\n${value}` : value;
      else if (key === '자리수' || key === '자릿수') block.digits = Number(value) || undefined;
      else if (key === '힌트') (block.hints ??= []).push(value);
      else if (key === '정답') {
        if (value) screen.answers.push(value);
        else warn(line, '정답이 비어 있어요.');
        chars -= t.length; // 정답은 글자 수에 넣지 않음
      } else if (key === '성공') sceneRef(block.correct, 'goto', value, line, '성공');
      else if (key === '실패') sceneRef(block.wrong ??= { effects: [] }, 'goto', value, line, '실패');
      else if (key === '최대시도' || key === '시도') block.maxTries = Number(value.replace(/[^\d]/g, '')) || undefined;
      else if (key === '획득' || key === '아이템') block.correct.item = value;
      else if (key === '기억') block.correct.effects.push(...parseMemory(value, line));
      else if (key === '실패기억') (block.wrong ??= { effects: [] }).effects.push(...parseMemory(value, line));
      else if (key === '가리기') { if (yes) block.mask = true; }
      else if (key === '모양' || key === '종류') {
        if (/다이얼|돌리/.test(value)) screen.dial = true;
        else if (!/키패드|버튼|글자|입력/.test(value)) warn(line, '잠금장치 모양은 "키패드" 또는 "다이얼"로 써 주세요.');
      } else warn(line, `잠금장치에 "${key}:"는 없어요. (설명·자리수·힌트·정답·성공·실패·최대시도·획득·기억·실패기억·가리기·모양)`);
      return;
    }
    const s = block.silence;
    if (key === '시간초과' || key === '침묵하면') sceneRef(s, 'goto', value, line, '시간초과');
    else if (key === '재촉') {
      const m = value.match(/^(\d+(?:\.\d+)?)\s*초?\s*\|\s*(.+)$/);
      if (!m) return warn(line, '재촉은 "재촉: 5초 | 대사"처럼 써 주세요.');
      (s.nudges ??= []).push({ at: Math.round(Number(m[1]) * 1000), text: m[2].trim() });
    } else if (key === '기억') s.effects.push(...parseMemory(value, line));
    else if (key === '버튼') { if (yes) s.button = true; }
    else if (key === '자동') { if (!yes) { s.auto = false; s.button = true; } }
    else warn(line, `침묵에 "${key}:"는 없어요. (시간초과·재촉·기억·버튼·자동)`);
  };

  /** 타이머 마무리: 자동 기억 타이머_이름_성공 / _초과 */
  const finishTimer = () => {
    const { block, line } = screen;
    if (screen.kind === "ticket") return;
    const tm = block.timer;
    if (block.matchClock && !screen.hasTime) tm.ms = 5000;
    if (block.matchClock && (tm.ms < 3000 || tm.ms > 10000)) fail(line, '경기시계와 연결하는 타이머는 3~10초로 써 주세요.');
    if (!screen.hasTime && !block.matchClock) warn(line, '타이머 시간을 써 주세요. 예: 시간: 30 (안 쓰면 30초)');
    const base = `타이머_${safeName(tm.name || String(timers.length))}`;
    if (declareVar(`${base}_성공`, 'flag', line, `${tm.name || '타이머'} 시간 안에 해냄`)) tm.doneEffects.unshift({ set: `${base}_성공`, value: true });
    if (declareVar(`${base}_초과`, 'flag', line, `${tm.name || '타이머'} 시간 초과`)) tm.effects.unshift({ set: `${base}_초과`, value: true });
  };

  /** 증거 마무리: 자동 기억 증거_이름(예/아니오), 증거수(+1) */
  const finishEvidence = () => {
    const { block, line } = screen;
    if (screen.kind === "ticket") return;
    if (!block.name) return;
    const flag = `증거_${safeName(block.name)}`;
    const auto = [];
    if (declareVar(flag, 'flag', line, `증거: ${block.name}`)) auto.push({ set: flag, value: true });
    if (declareVar('증거수', 'number', line, '모은 증거 수')) auto.push({ add: '증거수', value: 1 });
    block.effects.unshift(...auto);
  };
  /** 추리 마무리: 증거 2개 이상, 자동 기억 추리_이름 */
  const finishDeduce = () => {
    const { block, line } = screen;
    if (screen.kind === "ticket") return;
    if (block.need.length < 2) fail(line, '추리 조합에는 "필요한증거: 증거1, 증거2"처럼 증거를 2개 이상 써 주세요.');
    if (!block.conclusion) warn(line, '"결론:"을 쓰면 추리에 성공했을 때 보이고, 추리 보드에 남아요.');
    if (block.wrong && !block.maxTries) block.maxTries = 3;
    const flag = `추리_${safeName(block.name || block.conclusion || String(deduceCount))}`;
    if (declareVar(flag, 'flag', line, `추리 성공: ${block.name || block.conclusion}`)) block.correct.effects.unshift({ set: flag, value: true });
    if (!block.name) delete block.name;
  };

  /** 잠금장치 마무리: 정답은 해시로만, 자동 기억(…_열림, …_오답) */
  const finishLock = () => {
    const { block, line, answers } = screen;
    if (!answers.length) fail(line, `[잠금장치: ${block.name}]에 "정답:" 줄이 없어요.`);
    block.answerHashes = answers.map((a) => hashAnswer(a));
    const lens = new Set(answers.map((a) => Array.from(a.replace(/\s/g, '')).length));
    if (!block.digits && lens.size === 1) block.digits = [...lens][0];
    if (answers.length && answers.every((a) => /^\d+$/.test(a.replace(/\s/g, '')))) block.keypad = true;
    if (screen.dial) {
      // 다이얼: 숫자 바퀴를 돌려 맞추기 → 정답이 모두 같은 길이의 숫자여야 해요
      if (!block.keypad || lens.size !== 1) fail(line, '다이얼 자물쇠의 정답은 같은 자리 수의 숫자로만 써 주세요. (예: 정답: 0417)');
      else if (block.digits > 8) fail(line, '다이얼은 8자리까지예요.');
      else block.dial = true;
    }
    if (block.wrong && !block.maxTries) block.maxTries = 3;
    if (!block.hints?.length) delete block.hints;
    const base = block.name.replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 20) || `잠금${lockCount}`;
    const opened = `${base}_열림`;
    if (declareVar(opened, 'flag', line, `${block.name} 열림`)) {
      block.correct.effects.unshift({ set: opened, value: true });
      choices.push({ text: block.name, flag: opened, line }); // [선택했다면: 사물함]도 돼요
    }
    if (declareVar(`${base}_오답`, 'number', line, `${block.name} 틀린 횟수`)) block.triesVar = `${base}_오답`;
  };

  const addSportLine = (t, line, active) => {
    const { block } = active;
    const field = t.match(/^([^:：]+)[:：]\s*(.*)$/);
    if (!field) return fail(line, '이 블록 아래에는 제목이나 반응을 “이름: 내용”으로 써 주세요.');
    const key = field[1].replace(/\s/g, '');
    const value = field[2].trim();
    if (block.type === 'mvpnote') {
      if (key === '기록' || key === '질문') {
        if (value.length > SPORT_LIMITS.prompt) return fail(line, '경기 기록과 질문은 400자까지 적을 수 있어요.');
        block[key === '기록' ? 'stats' : 'prompt'] = value;
        return;
      }
      if (key === '후보') {
        if (block.options.length >= SPORT_LIMITS.options) return fail(line, 'MVP 후보는 8개까지 적을 수 있어요.');
        const pick = value.match(/^(.*?)\s*->\s*#\s*(.+)$/);
        const text = (pick?.[1] ?? value).trim();
        if (!text || text.length > SPORT_LIMITS.optionText) return fail(line, 'MVP 후보 이름이나 코멘트를 1~160자로 적어 주세요.');
        const choice = { text, effects: [] };
        if (pick) sceneRef(choice, 'goto', '#' + pick[2], line, '후보 이동');
        block.options.push(choice);
        active.lastCandidate = choice;
        return;
      }
      if (key === '후보기억' || key === '후보이동') {
        if (!active.lastCandidate) return fail(line, '먼저 “후보:”를 쓴 다음 그 후보의 기억이나 이동을 정해 주세요.');
        if (key === '후보기억') active.lastCandidate.effects.push(...parseMemory(value, line));
        else sceneRef(active.lastCandidate, 'goto', value, line, '후보 이동');
        return;
      }
      return fail(line, 'MVP수첩에는 기록:, 질문:, 후보:, 후보 기억:, 후보 이동:을 쓸 수 있어요.');
    }
    if (block.type === 'bench' && key === '아이템') {
      const items = value.split('|').map((v) => v.trim());
      if (items.length > SPORT_LIMITS.items || items.some((item) => !item || item.length > SPORT_LIMITS.itemText) ||
          new Set(items).size !== items.length) return fail(line, '아이템은 이름이 겹치지 않게, | 로 나누어 1~8개 적어 주세요 (이름은 40자까지).');
      block.items = items;
      return;
    }
    if (block.type === 'inkdraw' && ['그림', '이어', '속도'].includes(key)) {
      if (key === '속도') {
        const n = Number(value.replace(/\s*%$/, ''));
        if (!value || !Number.isFinite(n)) return fail(line, '속도는 50~250 사이 숫자로 써 주세요. 예: 속도: 150%');
        block.speed = Math.max(INK_LIMITS.speed[0], Math.min(INK_LIMITS.speed[1], Math.round(n)));
        return;
      }
      const { strokes, bad } = readStrokes(value);
      if (bad.length) warn(line, `${key}에서 읽을 수 없는 선이 ${bad.length}개 있어요. 「보며 고치기」에서 다시 그려 주세요.`);
      block.strokes.push(...strokes.map((s) => (key === '이어' ? { ...s, hint: true } : s)));
      return;
    }
    if (block.type === 'wires' && ['이름', '자리', '쪽지', '빠진전선', '기회', '시간'].includes(key)) {
      if (key === '이름') {
        if (value.length > WIRE_LIMITS.title) return fail(line, `판 이름은 ${WIRE_LIMITS.title}자까지 쓸 수 있어요.`);
        block.title = value;
      } else if (key === '자리') {
        const seats = readSeats(value);
        if (!seats) return fail(line, '자리에는 세모·네모·동그라미·마름모·십자·비움을 한 번씩 써 주세요. 예: 자리: 네모 | 비움 | 세모 | 십자 | 마름모 | 동그라미');
        block.seats = seats;
      } else if (key === '쪽지') {
        if (!value || value.length > WIRE_LIMITS.clue) return fail(line, `쪽지 단서는 1~${WIRE_LIMITS.clue}자로 써 주세요.`);
        if ((block.clues ??= []).length >= WIRE_LIMITS.clues) return fail(line, `쪽지 단서는 ${WIRE_LIMITS.clues}줄까지 쓸 수 있어요.`);
        block.clues.push(value);
        (active.clueLines ??= []).push(line);
      } else {
        const field = key === '빠진전선' ? 'missing' : key === '기회' ? 'tries' : 'seconds', [min, max] = WIRE_LIMITS[field];
        const text = value.replace(/\s*(개|번|초)$/, ''), n = /^제한\s*없음$/.test(value) ? 0 : /^\d+$/.test(text) ? Number(text) : NaN;
        if (!(n >= min && n <= max)) return fail(line, `${key === '빠진전선' ? '빠진 전선' : key}: ${min}~${max} 사이 숫자로 써 주세요.`);
        block[field] = n;
      }
      return;
    }
    if (key === '안내') {
      if (value.length > SPORT_LIMITS.prompt) return fail(line, '안내 문구는 400자까지 적을 수 있어요.');
      block.prompt = value;
      return;
    }
    if (block.type === 'highfive') {
      if (key === '기억') block.effects.push(...parseMemory(value, line));
      else if (key === '대사' && value.length <= SPORT_LIMITS.prompt) block.text = value;
      else return fail(line, '하이파이브에는 대사:(400자까지), 기억:, 안내:를 쓸 수 있어요.');
      return;
    }
    const route = key.match(/^(성공|실패|완벽|좋음|놓침)(이동|기억)?$/);
    const keys = block.type === 'qte' ? ['success', 'fail'] : outcomeKeys(block.type);
    const slot = route && keys.find((id) => SPORT_OUTCOMES[id] === route[1]);
    if (!slot) {
      const labels = keys.map((id) => SPORT_OUTCOMES[id]);
      return fail(line, `이 블록의 반응 이름은 ${labels.join('·')}예요. 뒤에 ‘이동’이나 ‘기억’을 붙일 수 있어요.`);
    }
    const outcome = block[slot];
    if (route[2] === '기억') {
      outcome.effects.push(...parseMemory(value, line));
    } else if (route[2] === '이동' || value.startsWith('#')) {
      sceneRef(outcome, 'goto', value, line, `${route[1]} 이동`);
    } else if (value.length > SPORT_LIMITS.prompt) fail(line, '반응은 400자까지 적을 수 있어요.');
    else outcome.text = value;
  };

  const addScreenLine = (t, line) => {
    const { kind, block } = screen;
    if (!(block.type === 'inkdraw' && /^(?:그림|이어)\s*[:：]/.test(t))) chars += t.length; // 손그림 코드는 글자 수에 안 세요
    // 꾸밈: 배경색 … | 글자색 … (게시판·디코·방송·DM·X 공용)
    const paint = Object.hasOwn(PAINT_KINDS, block.type) ? readPaintLine(block.type, t) : null;
    if (paint) {
      block.paint = { ...block.paint, ...paint.paint };
      if (paint.bad.length) warn(line, `꾸밈에서 모르는 말: ${paint.bad.join(', ')}`);
      return undefined;
    }
    if (kind === 'sport') return addSportLine(t, line, screen);
    if (kind === 'live') return addLiveLine(t, line);
    if (kind === 'guild') return addGuildLine(t, line);
    if (kind === 'discord_voice') {
      const m = /^(@)?([^:：]{1,48})\s*[:：]\s*(.*)$/.exec(t);
      if (!m) return warn(line, '디코통화는 “켄마: 대사 (3초)”처럼 써 주세요.');
      const [, at, nameRaw, value] = m;
      const name = nameRaw.trim();
      if (!at && name === '구성') {
        try {
          const parsed=JSON.parse(value);
          if(!parsed || typeof parsed!=='object' || !Array.isArray(parsed.members) || !Array.isArray(parsed.lines))throw new Error();
          for(const k of ['channelName','serverName','initialSeconds','playMode','members','lines','workSounds'])block[k]=parsed[k];
        } catch { fail(line,'디스코드 통화 구성을 읽을 수 없어요. 블록 편집에서 다시 저장해 주세요.'); }
        return;
      }
      if (!at && name === '재생') {
        if (!['탭','자동'].includes(value.trim())) return warn(line, '재생은 탭 또는 자동으로 써 주세요.');
        block.playMode=value.trim()==='탭'?'tap':'auto'; return;
      }
      if (!at && name === '시작시간') {
        const timer = /^(?:(\d+):)?(\d+)(?:초)?$/.exec(value.trim());
        if (!timer) return warn(line, '시작시간은 “02:14” 또는 “134초”로 써 주세요.');
        block.initialSeconds=Number(timer[1]||0)*60+Number(timer[2]);return;
      }
      const newMember = (who) => {
        if (block.members.length >= VOICE_LIMITS.members) { warn(line,'디코통화에는 참가자를 4명까지 넣을 수 있어요.');return null; }
        const member={id:'member-'+(block.members.length+1),name:who};
        block.members.push(member);return member;
      };
      if (!at && name==='참가자') {
        const [who, icon, color, mic]=value.split('|').map(s=>s.trim());
        if (!who) return warn(line,'참가자에 이름을 써 주세요.');
        const member=block.members.find(x=>x.name===who)||newMember(who);
        if (member) Object.assign(member,{icon,color,muted:mic==='음소거'});
        return;
      }
      if (block.lines.length>=VOICE_LIMITS.lines) return warn(line,'디코통화 대사가 너무 많아요.');
      const timing=/^(.*?)\s*\((\d+(?:\.\d+)?)초\)$/.exec(value.trim());
      const text=(timing?timing[1]:value).trim();
      if (!text) return warn(line,'대사 내용을 써 주세요.');
      const member=block.members.find(x=>x.name===name)||newMember(name);
      if (member) block.lines.push({id:'line-'+(block.lines.length+1),memberId:member.id,text,delay:timing?Number(timing[2]):2.2});
      return;
    }
    if (kind === 'ticket') {
      const parts = t.match(/^([^:：]{1,30})[:：]\s*(.*)$/);
      if (!parts) return warn(line, '티켓 항목은 “좌석: B 07”처럼 써 주세요. 다음 본문 전엔 한 줄을 비워 주세요.');
      const label = parts[1].trim(), value = parts[2].trim(), side = ticketColorKey(label);
      if (side) {
        const color = ticketColor(value);
        if (!color) return fail(line, '티켓 색은 #efe3c7처럼 여섯 자리 색상 코드로 써 주세요.');
        block.ticketColors ??= {};
        block.ticketColors[side] = color;
      } else if (label === '안내') {
        if (value.length > TICKET_LIMITS.footer) return fail(line, '티켓 아래 안내는 260자까지예요.');
        block.footer = value;
      } else if (!label || !value || value.length > TICKET_LIMITS.value || block.rows.length >= TICKET_LIMITS.rows) {
        return fail(line, '티켓은 이름과 값을 한 줄씩, 최대 14줄 넣을 수 있어요. 값은 160자까지예요.');
      } else block.rows.push({ label, value });
      return;
    }
    if (kind === 'compare') {
      const part = t.match(/^(이전사진|이후사진|이전|이후|단서)\s*[:：]\s*(.*)$/);
      if (!part) return warn(line, '기록비교에는 이전:, 이후:, 단서: (선택: 이전사진:, 이후사진:)을 써 주세요.');
      const [, key, raw] = part;
      const value = raw.trim();
      if (key === '단서') { block.clue = value; return; }
      if (key === '이전사진' || key === '이후사진') {
        const path = IMAGE_ID.test(value) ? value : compareImagePath(value);
        if (!path) return warn(line, '업로드한 사진 ID 또는 assets/ 또는 stories/ 안의 PNG, JPG, WebP, AVIF 경로를 써 주세요.');
        block[key === '이전사진' ? 'beforeImage' : 'afterImage'] = path;
        return;
      }
      const sep = value.indexOf('|');
      const field = key === '이전' ? 'before' : 'after';
      if (sep >= 0) block[`${field}Label`] = value.slice(0, sep).trim();
      block[field] = (sep < 0 ? value : value.slice(sep + 1)).trim();
      return;
    }
    if (block.type === 'poster') {
      if (block.lines.length >= 20) return warn(line, '안내문은 20줄까지예요.');
      block.lines.push(t);
      return;
    }
    if (block.type === 'postit') return addPostitLine(t, line);
    if (block.type === 'paperboard') return addPaperLine(t, line);
    if (kind === 'disaster') {
      const bad = readDisasterLine(block, t);
      if (bad) warn(line, bad);
      return;
    }
    if (kind === 'quest') {
      const bad = readQuestLine(block, t);
      if (bad) warn(line, bad);
      return;
    }
    if (block.type === 'twitter_x') {
      const bad = readTwitterXLine(block, t, screen.tx);
      if (bad) warn(line, bad);
      else if (screen.tx.field === 'text' && screen.tx.tweet.text.length > X_LIMITS.text) warn(line, `트윗 본문은 ${X_LIMITS.text}자까지만 보여요.`);
      return;
    }
    if (block.type === 'story_vn') {
      const bad = readStoryVnLine(block, t);
      if (bad) fail(line, bad);
      return;
    }
    if (block.type === 'document_sheet') {
      const bad = readDocumentSheetLine(block, t);
      if (bad) warn(line, bad);
      chars += t.length;
      return;
    }
    if (block.type === 'passport') {
      const bad = readPassportLine(block, t, screen.pp);
      if (bad) warn(line, bad);
      else if (screen.pp.field === 'body') {
        const bodyText = decodePaperStyles(block.body).text;
        if (bodyText.length > PASSPORT_LIMITS.body) warn(line, `여권 본문은 ${PASSPORT_LIMITS.body}자까지만 보여요.`);
      }
      return;
    }
    if (kind === 'deposit') {
      const kv = t.match(/^([^:：]{1,8})\s*[:：]\s*(.*)$/);
      const key = kv?.[1].replace(/\s/g, '');
      const value = (kv?.[2] ?? '').trim();
      if (key === '보낸사람' || key === '입금자' || key === '보낸분') {
        if (value.length > DEPOSIT_LIMITS.from) return fail(line, `보낸 사람은 ${DEPOSIT_LIMITS.from}자 이내로 써 주세요.`);
        block.from = value;
      } else if (key === '통화') {
        const currency = depositCurrency(value);
        if (!currency) return fail(line, '통화는 원(KRW) 또는 엔(JPY)으로 써 주세요.');
        if (currency === 'JPY') block.currency = currency;
        else delete block.currency;
      } else if (key === '금액' || key === '잔액') {
        const n = readWon(value);
        if (!Number.isFinite(n) || n < 0) return fail(line, `${key}은 3,000,000처럼 숫자로 써 주세요.`);
        block[key === '금액' ? 'amount' : 'balance'] = n;
      } else if (key === '메모' || key === '받는분메모' || key === '적요') {
        if (value.length > DEPOSIT_LIMITS.memo) return fail(line, `메모는 ${DEPOSIT_LIMITS.memo}자 이내로 써 주세요.`);
        block.memo = value;
      } else if (key === '시간' || key === '날짜' || key === '일시') block.when = value.slice(0, DEPOSIT_LIMITS.when);
      else if (key === '계좌' || key === '통장') block.account = value.slice(0, DEPOSIT_LIMITS.account);
      else if (key === '지점' || key === '취급점') block.branch = value.slice(0, DEPOSIT_LIMITS.branch);
      else if (key === '기록') {
        const [when = '', label = '', money = '', rest = ''] = value.split('|').map((x) => x.trim());
        const n = readWon(money);
        if (!Number.isFinite(n)) return fail(line, '기록은 "날짜 | 내용 | -4,500 | 잔액(선택)"처럼 써 주세요. 출금은 앞에 - 를 붙여요.');
        const left = rest ? readWon(rest) : NaN;
        if (rest && !Number.isFinite(left)) return fail(line, '기록의 잔액은 숫자로 써 주세요.');
        block.history ??= [];
        if (block.history.length >= DEPOSIT_LIMITS.history) return warn(line, `지난 기록은 ${DEPOSIT_LIMITS.history}줄까지예요.`);
        block.history.push({ when, label, amount: n, ...(Number.isFinite(left) ? { balance: left } : {}) });
      } else return warn(line, '입금에는 보낸 사람: · 금액: · 잔액: · 통화: · 메모: · 시간: · 계좌: · 지점: · 기록: 줄을 쓸 수 있어요.');
      chars += value.length;
      return;
    }
    if (kind === 'album') {
      const part = t.match(/^(사진|마지막)\s*[:：]\s*(.*)$/);
      if (!part) return warn(line, '사진첩에는 "사진: img-… | 메모", "사진: 글로 남긴 장면", "마지막: 글" 줄을 써 주세요.');
      const value = part[2].trim();
      if (part[1] === '마지막') {
        if (value.length > ALBUM_LIMITS.last) return fail(line, `마지막 장의 글은 ${ALBUM_LIMITS.last}자 이내로 써 주세요.`);
        if (value) block.last = value;
        return;
      }
      const sep = value.indexOf('|');
      const head = (sep < 0 ? value : value.slice(0, sep)).trim();
      const asset = IMAGE_ID.test(head) ? head : '';
      if (!asset && /^img-/i.test(head)) return fail(line, '사진 ID가 올바르지 않아요. 「사진 넣기」로 올린 뒤 나오는 img-… 를 그대로 써 주세요.');
      const text = (asset ? (sep < 0 ? '' : value.slice(sep + 1)) : value).trim();
      if (!asset && !text) return warn(line, '사진: 뒤에 사진 ID나 장면 글을 써 주세요.');
      if (text.length > ALBUM_LIMITS.text) return fail(line, `사진 메모는 ${ALBUM_LIMITS.text}자 이내로 써 주세요.`);
      if (block.photos.length >= ALBUM_LIMITS.photos) return warn(line, `사진첩은 ${ALBUM_LIMITS.photos}장까지예요.`);
      block.photos.push(asset ? { asset, text } : { text });
      return;
    }
    // 눈물: 2  ← 일지를 쓰는 도중 눈물이 떨어져 글씨가 번져요 (1~5방울)
    const tearLine = kind === 'journal' ? t.match(/^눈물\s*[:：]\s*(\d+)\s*(?:방울)?$/) : null;
    if (tearLine) {
      const n = Number(tearLine[1]);
      if (n < 1 || n > JOURNAL_LIMITS.tears) return warn(line, `눈물은 1~${JOURNAL_LIMITS.tears}방울로 써 주세요.`);
      block.tears = n;
      return;
    }
    // 낙서: 흘림 | 글  ← 일지의 지난 장에 누가 몰래 남긴 낙서 (다른 글씨체)
    const doodle = kind === 'journal' ? t.match(/^낙서\s*[:：]\s*(.*)$/) : null;
    if (doodle) {
      const parts = doodle[1].split('|').map((s) => s.trim());
      const hand = parts.length > 1 ? JOURNAL_HAND_WORDS[/** @type {keyof typeof JOURNAL_HAND_WORDS} */ (parts[0].replace(/\s/g, ''))] : undefined;
      if (parts.length > 1 && !hand) warn(line, `낙서 글씨는 ${Object.keys(JOURNAL_HAND_WORDS).join('·')} 중에 골라요. (흘림으로 할게요)`);
      const text = (parts.length > 1 ? parts.slice(1).join(' | ') : parts[0]).trim();
      if (!text) return warn(line, '낙서: 뒤에 남길 글을 써 주세요.');
      if (text.length > JOURNAL_LIMITS.doodle) return fail(line, `낙서는 ${JOURNAL_LIMITS.doodle}자 이내로 써 주세요.`);
      block.doodles ??= [];
      if (block.doodles.length >= JOURNAL_LIMITS.doodles) return warn(line, `낙서는 한 장에 ${JOURNAL_LIMITS.doodles}개까지예요.`);
      block.doodles.push({ hand: hand ?? 'loose', text });
      return;
    }
    if (kind === 'address' || kind === 'systext' || kind === 'journal') {
      block.text = block.text ? `${block.text}\n${t}` : t;
      return;
    }
    if (['lock', 'silence', 'evidence', 'deduce', 'timer', 'glitch', 'rewrite', 'tune', 'flashlight', 'jigsaw'].includes(kind)) return addSettingLine(t, line);
    // [새로고침] (게시판) / [다음 장] (스토리)
    if (block.type === 'board' && t === '[댓글 쓰기]') {
      block.compose = true;
      return;
    }
    const afterPost = t.match(/^\[댓글 등록 후(?:\s*[:：]\s*(\d+(?:\.\d+)?)\s*초?)?\]$/);
    if (block.type === 'board' && afterPost) {
      block.compose = true;
      block.pages.push({ comments: [], afterPost: true, auto: afterPost[1] ? Math.round(Number(afterPost[1]) * 1000) : 1000 });
      return;
    }
    const refresh = t.match(/^\[새로고침(?:\s*:\s*자동\s*(\d+(?:\.\d+)?)\s*초?)?\]$/);
    if (refresh) {
      if (block.type !== 'board') return warn(line, '[새로고침]은 게시판에만 써요.');
      const page = /** @type {any} */ ({ comments: [] });
      if (refresh[1]) page.auto = Math.round(Number(refresh[1]) * 1000);
      block.pages.push(page);
      return;
    }
    if (t === '[다음 장]') {
      if (block.type !== 'story') return warn(line, '[다음 장]은 스토리에만 써요.');
      screen.slide = {};
      block.slides.push(screen.slide);
      return;
    }
    if (t === '하트' || t === '읽음') {
      if (block.type !== 'dm') return warn(line, `"${t}"는 DM에만 써요.`);
      if (t === '읽음') block.seen = true;
      else if (block.messages.length) block.messages[block.messages.length - 1].heart = true;
      else warn(line, '하트는 말풍선 줄 아래에 써요.');
      return;
    }
    // @이름: 말풍선 (중고거래·DM)
    const at = t.match(/^@\s*([^:：]{1,20})[:：]\s?(.*)$/);
    if (at) {
      if (block.type !== 'market' && block.type !== 'dm') return warn(line, '@말풍선은 중고거래·DM 화면에만 써요.');
      const from = characterId(at[1].trim());
      const photo = at[2].match(/^\[사진(?:\s*:\s*([^\]]*))?\]$/);
      block.messages.push(photo ? { from, photo: (photo[1] ?? '').trim() || '사진' } : { from, text: at[2] });
      return;
    }
    // 게시판 댓글: 줄 앞 [01.19 · 좋아요 122 · 2초 뒤 · 회색] / "> 다음 줄"은 바로 위 댓글에 줄을 바꿔 이어 붙어요
    let commentMeta = null;
    if (block.type === 'board') {
      const more = t.match(/^>\s?(.*)$/);
      if (more) {
        const last = block.pages[block.pages.length - 1].comments.at(-1);
        if (!last || last.deleted) return warn(line, '"> 다음 줄"은 댓글 바로 아래에 써요.');
        last.text = `${last.text}\n${more[1].trim()}`;
        return;
      }
      const lead = t.match(/^\[([^\]]+)\]\s*(\S.*)$/);
      const meta = lead ? readBoardCommentMeta(lead[1]) : null;
      if (meta) { commentMeta = meta; t = lead[2]; }
    }
    // 게시판 댓글은 '소속 · 닉네임'이 길 수 있어 45자까지
    const kv = t.match(block.type === 'board' ? /^([^:：]{1,45})[:：]\s?(.*)$/ : /^([^:：]{1,24})[:：]\s?(.*)$/);
    if (!kv) return warn(line, '화면 줄은 "제목: 내용"처럼 써 주세요.');
    const key = kv[1].trim();
    const value = kv[2].trim();
    if (commentMeta && ['제목', '본문', '작성자', '말머리', '모양', '공감', '조회'].includes(key)) warn(line, '[날짜 · 좋아요 · 초] 같은 댓글 설정은 댓글 줄 앞에만 써요.');
    if (block.type === 'board') {
      if (key === '제목') block.title = value;
      else if (key === '본문') block.body = block.body ? `${block.body}\n${value}` : value;
      else if (key === '작성자') block.author = value;
      else if (key === '말머리' && (block.style === 'talk' || block.style === 'fan' || block.look)) block.category = value;
      else if (key === '모양' && block.style === 'anon' && Object.hasOwn(BOARD_LOOK_WORDS, value)) {
        if (BOARD_LOOK_WORDS[value]) block.look = BOARD_LOOK_WORDS[value]; else delete block.look;
      }
      else if (key === '공감') block.likes = won(value);
      else if (key === '조회') block.views = won(value);
      else {
        const reply = /^ㄴ\s*/.test(key);
        const rawName = key.replace(/^ㄴ\s*/, '');
        const parent = reply ? rawName.match(/^\[([a-z0-9_-]{1,24}|내댓글)\]\s*/i) : null;
        const tagged = (parent ? rawName.slice(parent[0].length) : rawName).match(/^(.*?)(?:\s+#([a-z0-9_-]{1,24}))?$/i);
        const name = tagged[1];
        /** @type {any} */
        const c = { name, text: value };
        if (reply) c.reply = true;
        if (parent) c.parent = parent[1] === '내댓글' ? 'reader' : parent[1];
        if (tagged[2] && tagged[2] !== 'reader') c.id = tagged[2];
        if (name === '글쓴이' || name === '작성자') c.op = true;
        if (name === '나') c.me = true;
        if (/^[（(]\s*삭제된 댓글입니다\.?\s*[)）]$/.test(value)) { c.deleted = true; c.text = ''; }
        if (commentMeta) Object.assign(c, commentMeta);
        block.pages[block.pages.length - 1].comments.push(c);
      }
    } else if (block.type === 'market') {
      if (key === '물건') {
        const [name = '', price = '', place = ''] = value.split('|').map((s) => s.trim());
        Object.assign(block.item, { name, price, place });
      } else if (key === '상태') {
        const status = MARKET_STATUS_WORDS[/** @type {keyof typeof MARKET_STATUS_WORDS} */ (value.replace(/\s/g, ''))];
        if (status) block.item.status = status;
        else warn(line, '상태는 판매중·예약중·거래완료 중에 써요.');
      } else if (key === '매너') block.manner = value;
      else if (key === '약속') block.meet = value;
      else warn(line, `중고거래 화면에 "${key}:"는 없어요. (물건·상태·매너·약속, 말풍선은 @이름:)`);
    } else if (block.type === 'story') {
      const slide = screen.slide;
      if (key === '사진') {
        slide.alt = value;
        if (!slide.backdrop) slide.backdrop = Object.entries(STORY_BACKDROP_WORDS).find(([w]) => value.includes(w))?.[1] ?? 'night';
      } else if (key === '배경') {
        const b = STORY_BACKDROP_WORDS[/** @type {keyof typeof STORY_BACKDROP_WORDS} */ (value)];
        if (b) slide.backdrop = b;
        else warn(line, '배경은 비·밤·노을·바다·눈·카페·꽃 중에 써요.');
      } else if (key === '음악') slide.music = value;
      else if (key === '위치') slide.location = value;
      else if (key === '글') slide.text = value;
      else if (key === '작은 글') slide.small = value;
      else if (key === '태그') slide.tag = value === '나' || value === '{이름}' || value === '' ? 'me' : value;
      else if (key === '투표') {
        const [question, ...answers] = value.split('|').map((s) => s.trim());
        const texts = answers.filter(Boolean);
        if (texts.length < 2 || texts.length > 4) return fail(line, '투표는 "질문 | 보기1 | 보기2"처럼 보기를 2~4개 써 주세요.');
        if (block.poll) return warn(line, '스토리 투표는 하나만 넣을 수 있어요.');
        block.poll = { question, options: texts.map((text) => {
          const flag = `c${choices.length + 1}`;
          variables[flag] = { type: 'flag', initial: false, label: text.slice(0, 40) };
          choices.push({ text, flag, line });
          return { text, effects: [{ set: flag, value: true }] };
        }) };
        slide.poll = true;
      } else warn(line, `스토리에 "${key}:"는 없어요. (사진·배경·음악·위치·글·작은 글·태그·투표)`);
    } else if (block.type === 'delivery') {
      if (key === '가게') block.store = value;
      else if (key === '메뉴') {
        const [name = '', qty = '1', price = ''] = value.split('|').map((s) => s.trim());
        block.items.push({ name, qty: Math.max(1, won(qty) || 1), price: won(price) });
      } else if (key === '배달팁') block.fee = won(value);
      else if (key === '요청') block.request = value;
      else if (key === '라이더') block.rider = value;
      else if (key === '도착') block.eta = value;
      else warn(line, `배달 화면에 "${key}:"는 없어요. (가게·메뉴·배달팁·요청·라이더·도착)`);
    } else warn(line, `"${key}:"는 이 화면에 쓸 수 없어요.`);
  };

  /**
   * 게임 방송 한 줄
   *   게임: / 시청자: / 분위기: / 화면: / 스트리머: / 후원: 이름 | 금액 | 메시지 / 투표: 질문 | 보기… / 채팅 입력: 켜기
   *   그 밖의 "닉네임: 채팅" (닉네임이 위 낱말과 같으면 @닉네임:)
   */
  const LIVE_KEYS = { 게임: 'game', 카테고리: 'game', 시청자: 'viewers', 분위기: 'mood', 화면: 'screen', 스트리머: 'streamer', 방장: 'streamer', 후원: 'donate', 투표: 'poll', 채팅입력: 'input', 군중채팅: 'crowd', 자동채팅: 'crowd' };
  /** (2초) · (0.5초) → 밀리초 (0.1~60초), 아니면 NaN */
  const liveSeconds = (s) => { const n = Number(s); return n >= 0.1 && n <= 60 ? Math.round(n * 1000) : NaN; };
  const addLiveLine = (t, line) => {
    const { block } = screen;
    // (2초)누구: 채팅 → 앞 줄에서 2초 뒤에 올라와요
    const lead = t.match(/^[(（]\s*(\d+(?:\.\d+)?)\s*초\s*[)）]\s*(.*)$/);
    let delay = NaN;
    const history = Boolean(lead && Number(lead[1]) === 0);
    if (lead && !history) {
      delay = liveSeconds(lead[1]);
      if (Number.isNaN(delay)) return warn(line, '기다리는 시간은 (0.1초)~(60초) 사이로 써 주세요.');
    }
    if (lead) t = lead[2];
    const m = t.match(/^(@)?([^:：]{1,20})\s*[:：]\s*(.*)$/);
    if (!m) return warn(line, '방송에는 "닉네임: 채팅", "화면: 장면", "스트리머: 말"처럼 써 주세요.');
    const name = m[2].trim(), value = m[3].trim();
    const key = m[1] ? null : LIVE_KEYS[/** @type {keyof typeof LIVE_KEYS} */ (name.replace(/\s/g, ''))];
    const isOpeningScreen = (item, i) => i === 0 && item.screen !== undefined && item.delay === undefined;
    if (history && (key || !block.items.every((item, i) => item.history || isOpeningScreen(item, i)))) {
      return warn(line, '(0초)는 방송 맨 앞의 채팅에만 쓸 수 있어요. 화면 설명 바로 다음에도 넣을 수 있어요.');
    }
    const room = () => (block.items.length >= LIVE_LIMITS.items ? (warn(line, `방송 줄은 ${LIVE_LIMITS.items}줄까지예요.`), false) : true);
    if (key === 'game') block.game = value.slice(0, LIVE_LIMITS.game);
    else if (key === 'viewers') {
      const n = won(value);
      if (!n && !/\d/.test(value)) return warn(line, '시청자는 1,204처럼 숫자로 써 주세요.');
      block.viewers = Math.min(99999999, n);
    } else if (key === 'mood') {
      const mood = LIVE_MOOD_WORDS[/** @type {keyof typeof LIVE_MOOD_WORDS} */ (value)];
      if (!mood) return warn(line, `분위기는 ${Object.keys(LIVE_MOOD_WORDS).filter((w, i, a) => a.findIndex((x) => LIVE_MOOD_WORDS[x] === LIVE_MOOD_WORDS[w]) === i).join('·')} 중에서 골라 주세요.`);
      block.mood = mood;
    } else if (key === 'crowd') {
      if (/^(끄기|끔|off|아니요)$/i.test(value)) block.crowd = false;
      else if (/^(켜기|켬|on|네|예)$/i.test(value)) delete block.crowd;
      else warn(line, '군중 채팅은 "켜기" 또는 "끄기"로 써 주세요.');
    } else if (key === 'input') {
      if (/^(켜기|켬|on|네|예)$/i.test(value)) block.input = true;
      else if (/^(끄기|끔|off|아니요)$/i.test(value)) delete block.input;
      else warn(line, '채팅 입력은 "켜기" 또는 "끄기"로 써 주세요.');
    } else if (key === 'streamer') {
      // 스트리머: 말 (2초) → 2초 동안 자막 / 스트리머: (정적) (2초) → 2초 동안 아무 말 없음
      const tail = value.match(/^(.*?)\s*[(（]\s*(\d+(?:\.\d+)?)\s*초\s*[)）]$/);
      const ms = tail ? liveSeconds(tail[2]) : NaN;
      if (tail && Number.isNaN(ms)) return warn(line, '대사 시간은 (0.1초)~(60초) 사이로 써 주세요.');
      let say = (tail ? tail[1] : value).trim();
      const silent = /^[(（]\s*(정적|침묵)\s*[)）]$/.test(say);
      if (silent) say = '';
      else if (!say) return warn(line, '스트리머: 다음에 할 말을 써 주세요. 말 없이 쉬려면 "스트리머: (정적) (2초)"처럼 써요.');
      const item = { streamer: say.slice(0, LIVE_LIMITS.scene) };
      if (!Number.isNaN(ms)) item.ms = ms;
      else if (silent) item.ms = 1500;
      if (!Number.isNaN(delay)) item.delay = delay;
      if (room()) block.items.push(item);
    } else if (key === 'screen') {
      if (!value) return warn(line, '화면: 다음에 방송 화면에 보일 장면을 써 주세요.');
      if (room()) block.items.push({ screen: value.slice(0, LIVE_LIMITS.scene), ...(Number.isNaN(delay) ? {} : { delay }) });
    } else if (key === 'donate') {
      const [from = '', amount = '', ...msg] = value.split('|').map((x) => x.trim());
      if (!from || !won(amount)) return warn(line, '후원은 "보낸 사람 | 5,000 | 메시지"처럼 써 주세요.');
      if (room()) block.items.push({ donate: true, from: from.slice(0, LIVE_LIMITS.nick), amount: won(amount), text: msg.join(' | ').slice(0, LIVE_LIMITS.text) });
    } else if (key === 'poll') {
      const [question, ...answers] = value.split('|').map((x) => x.trim());
      const texts = answers.filter(Boolean);
      if (texts.length < 2 || texts.length > 4) return fail(line, '투표는 "질문 | 보기1 | 보기2"처럼 보기를 2~4개 써 주세요.');
      if (block.poll) return warn(line, '방송 투표는 하나만 넣을 수 있어요.');
      block.poll = { question, options: texts.map((text) => {
        const flag = `c${choices.length + 1}`;
        variables[flag] = { type: 'flag', initial: false, label: text.slice(0, 40) };
        choices.push({ text, flag, line });
        return { text, effects: [{ set: flag, value: true }] };
      }) };
      block.items.push({ poll: true });
    } else {
      if (!value) return warn(line, `${name}의 채팅이 비어 있어요.`);
      if (room()) block.items.push({ from: name.slice(0, LIVE_LIMITS.nick), text: value.slice(0, LIVE_LIMITS.text), ...(history ? { history: true } : Number.isNaN(delay) ? {} : { delay }) });
    }
    chars += value.length;
  };

  /**
   * 서버 채팅방 한 줄
   *   닉네임: 말 / 닉네임 > 답장할 닉네임: 말 / 반응: ㅋㅋ 3 / 시간: 오전 3:12 / 구분선: 새 메시지 / 채팅 입력: 켜기
   */
  const addGuildLine = (t, line) => {
    const { block } = screen;
    const G = GUILD_LIMITS;
    const m = t.match(/^(@)?([^:：]{1,45}?)\s*[:：]\s*(.*)$/);
    if (!m) return warn(line, '서버 채팅에는 "닉네임: 말"처럼 써 주세요. 답장은 "닉네임 > 답장할 닉네임: 말"이에요.');
    const head = m[2].trim(), value = m[3].trim();
    const word = m[1] ? '' : head.replace(/\s/g, '');
    const last = [...block.items].reverse().find((it) => it.from);
    if (word === '반응') {
      const r = value.match(/^(.+?)\s+(\d{1,4})$/) ?? [null, value, '1'];
      if (!last) return warn(line, '반응은 반응할 말 아래에 써 주세요.');
      if (!r[1].trim()) return warn(line, '반응은 "반응: ㅋㅋ 3"처럼 써 주세요.');
      last.reactions ??= [];
      if (last.reactions.length >= G.reactions) return warn(line, `반응은 한 말에 ${G.reactions}개까지예요.`);
      last.reactions.push({ label: r[1].trim().slice(0, G.label), count: Number(r[2]) || 1 });
    } else if (word === '시간') screen.time = value.slice(0, G.time);
    else if (word === '구분선') {
      if (block.items.length < G.items) block.items.push({ divider: value });
    } else if (word === '채팅입력' || word === '메시지입력') {
      if (/^(켜기|켬|on|네|예)$/i.test(value)) block.input = true;
      else if (/^(끄기|끔|off|아니요)$/i.test(value)) delete block.input;
      else warn(line, '채팅 입력은 "켜기" 또는 "끄기"로 써 주세요.');
    } else {
      const [who, to] = head.split(/\s*[>＞]\s*/);
      if (!who || who.length > G.nick) return warn(line, `닉네임은 ${G.nick}자까지예요.`);
      if (!value) return warn(line, `${who}의 말이 비어 있어요.`);
      if (block.items.length >= G.items) return warn(line, `서버 채팅은 ${G.items}줄까지예요.`);
      const item = { from: who, text: value.slice(0, G.text) };
      if (screen.time) item.time = screen.time;
      if (to) {
        const target = [...block.items].reverse().find((it) => it.from === to.trim());
        if (!target) warn(line, `답장할 "${to.trim()}"의 말이 위에 없어요.`);
        else item.reply = { from: target.from, text: target.text.slice(0, 80) };
      }
      block.items.push(item);
    }
    chars += value.length;
  };

  /** 화면이 끝날 때: 빈 화면이면 알려 줌 */
  const finishScreen = () => {
    const { block, line } = screen;
    if (screen.kind === "ticket") return;
    if (screen.kind === 'sport') {
      if (block.type === 'wires' && block.clues) {
        if (block.level !== 'hard') warn(line, '쪽지:는 난이도가 어려움일 때만 보여요.');
        else if (!block.seats) fail(line, '쪽지:를 직접 쓰면 정답 자리도 정해 주세요. 예: 자리: 네모 | 비움 | 십자 | 세모 | 동그라미 | 마름모');
        else for (const i of checkClues(block.clues, block.seats).wrong) warn(screen.clueLines?.[i] ?? line, `이 단서는 「자리:」에 적은 정답과 어긋나요: ${block.clues[i]}`);
      }
      if (block.type === 'mvpnote' && !block.options.length) fail(line, 'MVP수첩 아래에 “후보:”를 한 줄 이상 써 주세요.');
      return;
    }
    if (screen.kind === 'compare') {
      if (!block.before || !block.after || !block.clue) fail(line, '[기록비교] 아래에 이전:, 이후:, 단서:를 한 줄씩 써 주세요.');
      return;
    }
    if (screen.kind === 'discord_voice') {
      if (!block.lines.some(l=>l.text)) warn(line,'[디코통화] 아래에 대사를 한 줄 이상 써 주세요.');
      normalizeDiscordVoice(block);
      return;
    }
    if (screen.kind === 'guild') {
      if (!block.items.some((it) => it.from)) warn(line, '[디코] 아래에 2칸 들여쓴 줄로 "닉네임: 말"을 써 주세요.');
      return;
    }
    if (screen.kind === 'live') {
      if (!block.items.some((it) => !it.poll)) warn(line, '[방송] 아래에 2칸 들여쓴 줄로 "닉네임: 채팅"이나 "화면: 장면"을 써 주세요.');
      return;
    }
    if (screen.kind === 'lock') return finishLock();
    if (screen.kind === 'silence') return;
    if (screen.kind === 'evidence') return finishEvidence();
    if (screen.kind === 'timer') return finishTimer();
    if (screen.kind === 'glitch') return;
    if (screen.kind === 'tune') {
      if (!block.line) warn(line, block.variant === 'walkie' ? '"성공대사:"를 쓰면 신호를 잡았을 때 들리는 목소리가 돼요.'
        : '"성공대사:"를 쓰면 주파수를 맞췄을 때 들리는 목소리가 돼요.');
      if (block.target < block.min || block.target > block.max) fail(line, `주파수 ${block.target}이(가) 범위(${block.min} ~ ${block.max}) 밖이에요.`);
      const label = block.variant === 'walkie' ? '무전기' : '주파수';
      const flag = `${label}_${String(block.target).replace('.', '_')}`;
      if (declareVar(flag, 'flag', line, `${label} ${block.target} 맞춤`)) block.correct.effects.unshift({ set: flag, value: true });
      return;
    }
    if (screen.kind === 'flashlight') {
      if (block.cabinet) {
        if (CABINET_DOORS.some(n => !block.cabinet.clues[n]?.trim())) fail(line, '캐비닛 아래에 7번: 과 8번: 단서를 모두 써 주세요.');
        return;
      }
      if (!block.clue) fail(line, '[손전등] 아래에 "단서: 어둠 속에서 찾을 것"을 써 주세요.');
      else {
        const flag = `단서_${safeName(block.clue).slice(0, 16)}`;
        if (declareVar(flag, 'flag', line, `손전등 단서: ${block.clue}`)) block.correct.effects.unshift({ set: flag, value: true });
      }
      if (block.tabooGo && !block.taboo) warn(line, '"금기:"가 없어서 금기이동은 쓰이지 않아요.');
      if (block.taboo) {
        block.tabooGo ??= { effects: [] };
        const flag = `금기_${safeName(block.taboo).slice(0, 16)}`;
        if (declareVar(flag, 'flag', line, `금기를 비춤: ${block.taboo}`)) block.tabooGo.effects.unshift({ set: flag, value: true });
      }
      if (!block.text) delete block.text;
      return;
    }
    if (screen.kind === 'jigsaw') {
      if (!block.text) fail(line, '[조각퍼즐] 아래에 "내용: 맞추면 읽히는 글"을 써 주세요.');
      const flag = `퍼즐_${safeName(block.title || '조각퍼즐')}`;
      if (declareVar(flag, 'flag', line, `조각퍼즐 완성: ${block.title}`)) block.correct.effects.unshift({ set: flag, value: true });
      return;
    }
    if (screen.kind === 'rewrite') {
      if (!block.from || !block.to) fail(line, '[화면변조] 아래에 "기존: 이미 나온 문장"과 "변경: 바뀔 문장"을 써 주세요.');
      return;
    }
    if (screen.kind === 'deposit') {
      if (!block.amount) fail(line, `[${block.style === 'app' ? '입금' : '통장정리'}] 아래에 "금액: 3,000,000"을 써 주세요.`);
      if (!block.from) warn(line, '"보낸 사람:"을 쓰면 누가 보냈는지 보여요. (안 쓰면 "입금")');
      return;
    }
    if (screen.kind === 'album') {
      if (!block.photos.length) fail(line, '[사진첩] 다음 줄부터 "사진: img-… | 메모" 또는 "사진: 장면 글"을 한 줄 이상 써 주세요.');
      return;
    }
    if (screen.kind === 'journal') {
      if (!block.text.trim()) fail(line, '[일지] 다음 줄부터 그날 쓸 내용을 써 주세요. (빈 줄 전까지)');
      else if (block.text.length > JOURNAL_LIMITS.text) fail(line, `일지 한 장은 ${JOURNAL_LIMITS.text}자 이내로 써 주세요.`);
      return;
    }
    if (screen.kind === 'address' || screen.kind === 'systext') {
      if (!block.text.trim()) warn(line, screen.kind === 'address' ? '[독자호명] 다음 줄에 독자에게 할 말을 써 주세요.' : '시스템창 내용이 비어 있어요.');
      return;
    }
    if (screen.kind === 'deduce') return finishDeduce();
    if (screen.kind === 'story_vn') {
      normalizeStoryVn(block);
      chars += block.scenes.reduce((n, s) => n + s.speaker.length + s.text.length + s.choices.reduce((sum, choice) => sum + choice.label.length, 0), 0);
      return;
    }
    if (screen.kind === 'document_sheet') { normalizeDocumentSheet(block); return; }
    if (screen.kind === 'passport' || screen.kind === 'quest' || screen.kind === 'disaster') return;
    if (screen.kind === 'twitter_x') {
      if (!block.tweets.length) warn(line, '[X] 아래에 2칸 들여쓴 [트윗 · 색] 이름 | @아이디 | 시간 줄을 써 주세요.');
      const ids = new Set(block.tweets.map((x) => x.id));
      for (const x of block.tweets) if (x.quotedId != null && (!ids.has(x.quotedId) || x.quotedId === x.id)) { warn(line, `인용: ${x.quotedId} 번 트윗이 없어요.`); x.quotedId = null; }
      if (block.startMode === 'single' && !ids.has(block.singleTweetId)) { warn(line, `시작: 단일 ${block.singleTweetId} 번 트윗이 없어요.`); block.singleTweetId = block.tweets[0]?.id ?? 1; }
      return;
    }
    if (screen.kind === 'paperboard') {
      if (!block.papers.length) warn(line, '[3D 종이] 아래에 2칸 들여쓴 줄로 종이를 써 주세요. (「추가 도구」의 3D 종이 예시를 넣어 보세요)');
      return;
    }
    const empty = block.type === 'board' ? !block.title && !block.body
      : block.type === 'postit' ? !block.notes.length
        : block.type === 'poster' ? !block.lines.length && !block.title
        : block.type === 'market' || block.type === 'dm' ? !block.messages.length && !block.item?.name
          : block.type === 'story' ? !block.slides.some((s) => s.text || s.alt || s.poll)
            : !block.items.length && !block.store;
    if (empty) warn(line, '화면 아래에 2칸 들여쓴 줄로 내용을 써 주세요. (「추가 도구」 버튼으로 예시를 넣을 수 있어요)');
    if (block.type === 'board') {
      block.pages = block.pages.filter((p, i) => i === 0 || p.comments.length);
      if (block.compose || block.style === 'talk' || block.style === 'fan' ||
          block.pages.some((p) => p.comments.some((c) => c.id || c.parent))) {
        const seen = new Set();
        let afterPost = false;
        for (const page of block.pages) {
          afterPost ||= page.afterPost === true;
          for (const c of page.comments) {
            if (c.parent === 'reader' ? !afterPost : c.parent && !seen.has(c.parent)) {
              warn(screen.line, '대댓글 대상은 앞에 쓴 댓글 #번호를 써 주세요. [내댓글]은 [댓글 등록 후] 아래에서 써요.');
            }
            if (c.id) {
              if (seen.has(c.id)) warn(screen.line, '댓글 #번호가 같은 게시판에 두 번 나왔어요.');
              seen.add(c.id);
            }
          }
        }
      }
    }
  };

  let lastLine = 0; // 바로 앞 (빈 줄·메모가 아닌) 줄 번호
  lines.forEach((raw, i) => {
    const line = i + 1;
    sourceLine = line;
    const indented = /^( {2,}|\t)/.test(raw);
    const t = raw.trim();
    if (!t) { // 빈 줄: 문단 끝 (포스트잇·안내문은 여기서 끝)
      narr = null;
      if (screen) screen.loose = false;
      section = null;
      return;
    }
    if (t.startsWith('//')) return;
    const prevLine = lastLine;
    lastLine = line;

    if (t.startsWith('#') && !indented) {
      const title = t.replace(/^#+\s*/, '').trim();
      if (!title) fail(line, '장면 이름이 비어 있어요. (예: # 비 오는 밤)');
      else if (scenes.some((s) => s.title === title)) fail(line, `"${title}" 장면이 이미 있어요. 이름을 다르게 해 주세요.`);
      if (screen) finishScreen(); // 화면 블록 바로 뒤에 장면이 와도 마무리 (잠금장치 정답 해시 등)
      screen = null;
      endCall(); // 장면이 바뀌면 통화도 끝
      newScene(title, line);
      return;
    }
    ensureScene(line);

    // 시스템창 · 퀘스트 · 재난문자 · 타이틀 바로 아래의 "꾸밈: …" (버튼의 반응 글은 제외)
    const painted = indented && prevLine === line - 1 && !lastOption && /^꾸밈\s*[:：]/.test(t) ? scene.blocks.at(-1) : null;
    if (painted && ['system', 'quest', 'disaster', 'cut'].includes(paintKind(painted)) && anchors.get(prevLine)?.block === painted) {
      const hit = readPaintLine(paintKind(painted), t);
      if (hit) {
        painted.paint = { ...painted.paint, ...hit.paint };
        if (hit.bad.length) warn(line, `꾸밈에서 모르는 말: ${hit.bad.join(', ')}`);
        anchors.set(line, { sceneId: scene.id, block: painted });
        return;
      }
    }
    if (indented && docBlock) {
      anchors.set(line, { sceneId: scene.id, block: docBlock });
      const ref = docBlock.format?.layout === 'official' ? t.match(/^(?:그림|사진)\s*[:：]\s*([^|]*)/)?.[1]?.trim() : '';
      if (ref && /^img-/i.test(ref) && !IMAGE_ID.test(ref)) warn(line, '그림 ID가 올바르지 않아요. 「사진 넣기」로 올린 뒤 나오는 img-… 를 그대로 써 주세요.');
      docBlock.text = docBlock.text ? `${docBlock.text}\n${t}` : t;
      chars += t.length;
      return;
    }
    if (indented && phone) {
      anchors.set(line, { sceneId: scene.id, block: phone });
      return addPhoneLine(t, line);
    }
    if (indented && desktop) {
      anchors.set(line, { sceneId: scene.id, block: desktop });
      return addDesktopLine(t, line);
    }
    if (screen && (indented || (screen.loose && !/^(\[|\?|@|->|\/\/)/.test(t)))) {
      anchors.set(line, { sceneId: scene.id, block: screen.block });
      return addScreenLine(t, line);
    }
    if (indented && lastOption) {
      if (t.startsWith('?')) {
        warn(line, '선택지 안에 선택지를 또 넣을 수는 없어요. 들여쓰기를 빼 주세요.');
        return;
      }
      if (lastOption.goes && !lastOption.warned) {
        lastOption.warned = true;
        warn(line, '장면을 옮기는 선택지(-> #)의 반응은 보이지 않아요. 옮겨 간 장면 첫 줄에 써 주세요.');
      }
      return handle(t, line, { flag: lastOption.flag });
    }
    if (indented) warn(line, '들여쓰기는 선택지 반응·휴대폰 앱·화면 블록(게시판 등) 안에만 써요. 그냥 지문으로 넣었어요.');
    // ? 선택지 바로 다음 줄의 "-> #장면" = 그 선택지를 고르면 가는 곳
    const optGo = !indented && lastOption && !lastOption.goes && lastOption.line === prevLine ? t.match(/^->\s*#\s*(.+)$/) : null;
    if (optGo) {
      gotoRefs.push({ target: lastOption.option, key: 'goto', title: optGo[1].trim(), line });
      lastOption.goes = true;
      lastOption.line = line;
      if (optionsHost) anchors.set(line, { sceneId: scene.id, block: optionsHost.block });
      return;
    }

    phone = null;
    if (docBlock && !docBlock.text) warn(line, '문서에 내용을 써 주세요. 첫 줄에 쓰거나, 아래 줄을 들여써서 이어 쓰면 돼요.');
    docBlock = null;
    desktop = lastFile = null;
    if (screen) finishScreen();
    screen = null;
    if (t === '[앞 블록과 함께]') {
      const block = scene.blocks.at(-1);
      if (canPair(scene.blocks.at(-2), block)) {
        block.withPrevious = true;
        anchors.set(line, { sceneId: scene.id, block });
      } else warn(line, '같은 장면의 인접한 지문·연출·퍼즐 두 개를 함께 열 수 있어요. 선택지나 장면 이동 앞뒤는 따로 써 주세요.');
      narr = null;
      chat = null;
      return;
    }
    if (t.startsWith('?')) {
      narr = null;
      chat = null;
      flushDivider(line, null);
      return addOption(t, line);
    }
    optionsHost = null;
    lastOption = null;
    if (!section && !/^\[(조건|아니면|그 ?외|침묵했다면)/.test(t)) condChain = []; // 조건과 상관없는 줄이 나오면 [아니면]의 짝이 끊김
    handle(t, line, section?.cond ?? null);
  });

  if (screen) finishScreen();
  endCall();
  if (!scenes.length) newScene('', 1);

  // 조건에 쓴 기억이 어디에서도 저장되지 않으면 알려 줌 (그래도 '꺼짐/0'으로 동작)
  for (const use of condUses) {
    const def = variables[use.name];
    if (!def) {
      warn(use.line, `"${use.name}" 기억은 어디에서도 저장하지 않아요. [기억: ${use.name}]을 먼저 써 주세요. (지금은 항상 ${use.number ? '0' : '꺼짐'}으로 봐요)`);
      if (VAR_NAME.test(use.name) && !reservedName(use.name)) variables[use.name] = use.number ? { type: 'number', initial: 0, label: use.name, hidden: true } : { type: 'flag', initial: false, label: use.name, hidden: true };
    } else if (use.number && def.type === 'flag') warn(use.line, `"${use.name}"는 예/아니오 기억이라 숫자와 비교할 수 없어요.`);
  }

  // 타이머 아래에 고를 것이 있는지
  for (const { block, line } of timers) {
    if (block.type === 'choice' && !block.options.length) fail(line, '[타이머] 바로 아래에 ? 선택지나 [잠금장치]를 써 주세요. (시간 안에 고르거나 풀어야 할 것)');
  }

  // 추리 조합에 쓴 증거를 모으는 곳이 있는지
  const evidenceNames = new Set(scenes.flatMap((s) => s.blocks).filter((b) => b.type === 'item' && b.kind === 'evidence').map((b) => b.name));
  for (const use of evidenceUses) {
    if (!evidenceNames.has(use.name)) warn(use.line, `"${use.name}" 증거를 모으는 곳이 없어요. [증거수집: ${use.name}]을 써 주세요. (이름을 똑같이)`);
  }

  // 장면 이름 → id 연결
  const byTitle = new Map(scenes.filter((s) => s.title).map((s) => [s.title, s.id]));
  for (const ref of gotoRefs) {
    const id = byTitle.get(ref.title);
    if (id) ref.target[ref.key] = id;
    else {
      fail(ref.line, `"# ${ref.title}" 장면이 없어요. 장면 이름을 확인해 주세요.`);
      delete ref.target[ref.key];
    }
  }
  // 이동할 곳을 못 찾은 goto 블록은 지움
  for (const s of scenes) s.blocks = s.blocks.filter((b) => b.type !== 'goto' || b.scene);

  // 장면이 끝나면 다음 장면으로, 마지막 장면은 엔딩으로
  scenes.forEach((s, i) => {
    const last = s.blocks[s.blocks.length - 1];
    if (last && !last.if && (last.type === 'goto' || last.type === 'ending')) return;
    if (i < scenes.length - 1) s.blocks.push({ type: 'goto', scene: scenes[i + 1].id });
    else {
      endings.end = { title: '끝' };
      s.blocks.push({ type: 'ending', endingId: 'end' });
    }
  });

  // Strip inline author syntax only after grouping text lines into their existing narrative blocks.
  const textSources = new Map();
  for (const { blocks } of scenes) for (const block of blocks) {
    if (!['narration', 'dialogue'].includes(block.type) || typeof block.text !== 'string') continue;
    const raw = block.text;
    const parsed = raw.includes('{{글꾸:') ? decodeInlineText(raw) : null;
    textSources.set(block, { raw, parsed });
    if (!parsed?.spans.length) continue;
    block.text = parsed.text;
    block.textSpans = parsed.spans;
    chars -= raw.length - parsed.text.length;
  }
  for (const [line, anchor] of anchors) {
    const entry = textSources.get(anchor.block);
    if (!entry) continue;
    const rawAt = anchor.textAt ?? 0;
    const rawLength = anchor.length ?? entry.raw.length;
    const sourceText = entry.raw.slice(rawAt, rawAt + rawLength);
    const column = anchor.column ?? lines[line - 1]?.lastIndexOf(sourceText);
    if (column >= 0) {
      anchor.column = column;
      anchor.sourceLength = sourceText.length;
    }
    if (!entry.parsed || anchor.textAt === undefined) continue;
    anchor.textAt = entry.parsed.plainAt(rawAt);
    anchor.length = entry.parsed.plainAt(rawAt + rawLength) - anchor.textAt;
  }

  /** @type {Story} */
  const story = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    meta: {
      id: options.id ?? 'draft',
      title: options.title ?? scenes[0].title ?? '제목 없음',
      author: options.author ?? '',
      ...(scenes.some((s) => s.blocks.some((b) => typeof b.sfx === 'string' || b.type === 'discord_voice' || (b.type === 'ambient' && b.mode === 'rain'))) ? { hasSound: true } : {}),
    },
    reader: { fields: { 이름: { label: '이름', default: options.nameDefault ?? '서윤' } } },
    characters: Object.fromEntries([...people].map(([name, id], i) => [id, { name, messengerName: name, color: CHARACTER_COLORS[i % CHARACTER_COLORS.length] }])),
    variables,
    start: scenes[0].id,
    scenes: Object.fromEntries(scenes.map((s) => [s.id, s.title ? { title: s.title, blocks: s.blocks } : { blocks: s.blocks }])),
    endings,
  };

  for (const scene of scenes) for (const block of scene.blocks) if (block.type === 'messenger') normalizeMessengerExtensions(block);

  const positions = new Map();
  for (const scene of Object.values(story.scenes)) scene.blocks.forEach((block, i) => positions.set(block, i));
  return {
    story,
    issues,
    stats: textStats(chars),
    choices,
    sourceAnchors: Array.from(anchors).sort(([a], [b]) => a - b).flatMap(([line, { sceneId, block, ...inner }]) => {
      const index = positions.get(block) ?? -1;
      return index < 0 ? [] : [{ line, sceneId, index, ...inner }];
    }),
    authoredAnchors: Array.from(authored).flatMap(([line, entries]) => entries.flatMap(({ sceneId, block }) => {
      const index = positions.get(block) ?? -1;
      return index < 0 ? [] : [{ line, sceneId, index }];
    })),
    characters: ['나', ...people.keys()],
  };
}

/** 선택지 문장으로 찾기 (앞뒤 공백·끝 문장부호 차이는 봐줌) */
function findChoice(choices, text) {
  const norm = (s) => s.trim().replace(/[\s.!?…~]+$/, '');
  const want = norm(text);
  return [...choices].reverse().find((c) => norm(c.text) === want) ?? null;
}

