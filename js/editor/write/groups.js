// @ts-check
/**
 * 글쓰기 에디터 툴바: 5개 대분류 → 누르면 세부 항목 고르기 창
 *
 * 항목 하나 = { id, label, desc(1줄 설명), forms: [{ label, lines }], tool?, action?, more? }
 *  - forms: [예시 넣기] 단추. 누르면 커서 자리에 그 줄들이 통째로 들어가요 (글자만 바꾸면 끝)
 *  - tool : 글을 고른 채로 열면 [고른 글에 적용] 단추도 생겨요 (doc.js의 LINE_TOOLS·WRAP_TOOLS 이름)
 *  - action: 예시 대신 따로 여는 창 ('room' = 대화방 꾸미기, 'sound' = 효과음 목록)
 *  - more : 겉에는 안 보이고 「그 밖에」를 펼쳐야 보이는 항목
 * 모든 예시는 그대로 넣어도 경고 없이 읽혀요 (tests/write-groups.test.js가 확인)
 * 이모지는 쓰지 않아요.
 */
import { CUT_PRESETS } from '../../engine/cut-presets.js';
import { VAULT_PUZZLES, VAULT_LABELS, vaultExample } from '../../engine/vault.js';
import { SCREEN_TEMPLATES } from './screen-templates.js';

/** 「추가 도구」 예시를 그대로 가져오기 */
const tpl = (id, label = '예시') => {
  const t = SCREEN_TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error(`없는 예시: ${id}`);
  return { label, lines: t.text };
};

/**
 * @typedef {{ label: string, lines: string[] }} Form
 * @typedef {{ id: string, label: string, desc: string, forms: Form[], tool?: string, action?: 'room' | 'sound', more?: boolean }} Item
 * @typedef {{ id: string, label: string, hint: string, items: Item[] }} Group
 */

/** @type {Group[]} */
export const TOOL_GROUPS = [
  {
    id: 'talk', label: '대화', hint: '대면 대사·메신저·전화·DM',
    items: [
      { id: 'face', label: '마주 보고 말하기', desc: '대화방 없이 상대는 왼쪽, 나는 오른쪽에. 한 탭에 한 대사', forms: [
        { label: '대면 대사 예시', lines: ['[대화: 은우] 방금 네 목소리가 복도에서 들렸어.', '[대화: 나] 나는 계속 여기 있었는데.'] },
      ] },
      { id: 'kakao', label: '카톡 대화', desc: '@이름: 대사 줄이 말풍선이 돼요. @나는 오른쪽', action: 'room', forms: [
        { label: '양식1: 일반 대화방', lines: ['@은우: 자?', '@나: 아니 아직', '[느림] @은우: …할 말 있어'] },
        { label: '양식2: 어두운 방', lines: ['[카톡: 은우, 어두운 방]', '@은우: 지금 혼자야?', '@나: 응 왜', '[망설임] @은우: 뒤 돌아보지 마'] },
      ] },
      { id: 'teamChat', label: '단톡에서 개인톡으로', desc: '두 채팅방을 차례로 보여 주고, 답장에 따라 다른 반응을 보여 줘요', more: true, forms: [
        { label: '단톡 → 개인톡 양식', lines: ['[카톡: 배구부 단톡]', '@주장: 다들 수고했어.', '', '[카톡: 동급생]', '@동급생: 너 아직 체육관이야?', '? 기다리는 중이라고 답한다', '  곧 뒤에서 체육관 문이 열렸다.', '? 벌써 나왔다고 답한다', '  역 근처라며 그쪽으로 오겠다는 답장이 왔다.'] },
      ] },
      { id: 'call', label: '전화 수신', desc: '받기·거절에 따라 갈려요. 통화 중 질문·잡음·끊김', forms: [
        tpl('call', '양식1: 걸려 온 전화'),
        { label: '양식2: 내가 건 전화', lines: ['[전화: 해원, 발신]', '', '@해원: …여보세요?', '@나: 나야. 지금 어디야?', '[정적: 2초]', '@해원: 오지 마.', '[전화종료: 끊김]'] },
      ] },
      { id: 'dm', label: 'DM 쪽지', desc: 'SNS 쪽지 화면. 사진·하트·읽음 표시', forms: [tpl('dm')] },
      { id: 'slow', label: '느리게 도착', desc: '다음 말풍선이 한참 뒤에 와요', tool: 'slow', forms: [{ label: '예시', lines: ['[느림] @은우: …응.'] }] },
      { id: 'fast', label: '빠르게 도착', desc: '다음 말풍선이 다다닥 와요', tool: 'fast', forms: [{ label: '예시', lines: ['[빠름] @은우: 야 야 야 빨리 봐'] }] },
      { id: 'hesitate', label: '망설임', desc: '썼다 지웠다 하는 "…" 뒤에 말풍선', tool: 'hesitate', forms: [{ label: '예시', lines: ['[망설임] @은우: 사실은 나 그날 거기 있었어'] }] },
      { id: 'nextday', label: '다음 날', desc: '대화창 가운데 날짜 구분선 (대화 밖이면 시간 흐름 선)', forms: [
        { label: '양식1: 다음 날', lines: ['[다음 날]', '@은우: 잘 잤어?'] },
        { label: '양식2: 날짜 쓰기', lines: ['[날짜: 3월 2일]', '@은우: 오늘 개학이다'] },
      ] },
      { id: 'readWait', label: '읽음 기다리기', desc: '보낸 말은 남아 있는데 답장이 오지 않는 여백을 만들어요', forms: [
        { label: '예시', lines: ['[읽음기다림: 3초] 먼저 가.'] },
      ] },
      { id: 'fictionForum', label: '실시간 게시판', desc: '커뮤 스타일 2종. 새로고침·대댓글·독자 댓글을 연출해요', forms: [
        tpl('communityTalk', '커뮤 토크'), tpl('fanLounge', '팬 라운지'),
      ] },
      { id: 'anon', label: '익명게시판', desc: '대나무숲 글과 댓글, 새로고침하면 댓글이 올라옴', more: true, forms: [tpl('anon')] },
      { id: 'school', label: '학교게시판', desc: '학교 홈페이지 자유게시판', more: true, forms: [tpl('school')] },
      { id: 'market', label: '중고거래', desc: '물건 카드와 거래 채팅', more: true, forms: [tpl('market')] },
      { id: 'story', label: '스토리', desc: '넘겨 보는 사진 스토리와 투표', more: true, forms: [tpl('story')] },
      { id: 'delivery', label: '배달 주문', desc: '주문 내역과 배달 진행', more: true, forms: [tpl('delivery')] },
    ],
  },
  {
    id: 'paper', label: '종이·단서', hint: '손으로 펴고 긁고 비추는 종이와 증거',
    items: [
      { id: 'poster', label: '안내문', desc: '번호 수칙 카드. *별표*·「절대」·주의: 줄은 붉은 잉크', forms: [
        { label: '양식1: 코팅 수칙', lines: ['[안내문: 야간 경비 근무 수칙]', '1. 밤 12시 이후에는 3층에 올라가지 마십시오.', '2. 누군가 이름을 부르면 *대답하지 마십시오*.', '3. 주의: 복도 끝 거울은 보지 마십시오.'] },
        { label: '양식2: 낡은 벽보', lines: ['[벽보: 낡은, 실종 학생을 찾습니다]', '이름: 김해원 (17세)', '마지막으로 본 곳: 구관 4층', '「절대」 혼자 찾으러 가지 마세요.'] },
      ] },
      { id: 'postit', label: '포스트잇', desc: '색색의 메모가 붙은 게시판', forms: [tpl('postit')] },
      { id: 'docFile', label: '메모장·공문서', more: true, desc: '컴퓨터에서 연 메모장 파일이나 공문서처럼 보이는 문단. 들여쓴 줄이 이어 붙어요', forms: [
        { label: '메모장 파일', lines: ['[메모장: 일기.txt] 3월 2일.', '  오늘도 그 사람이 서재에 왔다.', '  나는 아무것도 못 본 척했다.'] },
        { label: '공문서', lines: ['[공문: 서울중앙경찰서] 수신: 강태오 귀하', '  제목: 저택 2층 도면 변경 안내', '  1. 2층 동측 욕실은 도면에서 삭제 처리함.', '  2. 관련 서류는 별도 보관 바람.'] },
      ] },
      { id: 'journal', label: '손글씨 일지', desc: '연필로 쓰는 일지. 눈물 뚝뚝으로 글씨를 번지게 할 수 있어요', forms: [
        { label: '양식1: 첫날', lines: ['[일지: 연습 노트 | 4월 12일]', '서브 연습 10회. 9회 성공.', '토스가 하나 더 올라왔다. 내 쪽으로.'] },
        { label: '양식2: 다음 날 (위로 넘기기)', lines: ['[일지: 연습 노트 | 4월 13일 | 위]', '비가 와서 체육관이 눅눅했다.', '오늘은 아무 말도 못 했다.'] },
        { label: '양식3: 지난 장에 누가 낙서', lines: ['[일지: 연습 노트 | 4월 14일]', '오늘은 블로킹 연습만 두 시간.', '낙서: 흘림 | 오야오야, 이 주장의 마음을 몰라주다니 슬퍼~'] },
        { label: '눈물 뚝뚝 · 지운 줄', lines: ['[일지: 연습 노트 | 3월 1일]', '~~선배들 없이 할 수 있을까~~', '할 거다.', '눈물: 2'] },
      ] },
      { id: 'album', label: '사진첩', desc: '표지를 펼치고 한 장씩 넘기는 앨범. 사진이 없으면 장면을 글로 남겨요', forms: [
        { label: '예시 (사진을 올린 뒤 「사진:」 뒤에 img-… | 메모로 바꿔요)', lines: ['[사진첩: 우리 3학년]', '사진: 체육관 앞, 셋이 어깨동무. 한 명만 까치발.', '사진: 버스 창문에 기대 잠든 주장.', '마지막: 다음 사진은, 우리가.'] },
      ] },
      { id: 'note', label: '접힌 쪽지', desc: '정한 방향으로 끌어야 펼쳐지는 쪽지', tool: 'note', forms: [
        { label: '양식1: 오른쪽으로 펴기', lines: ['[접힌쪽지: 오른쪽] 해원에게 | 4층 사물함, 비밀번호는 우리가 처음 만난 날.'] },
        { label: '양식2: 위로 펴기', lines: ['[접힌쪽지: 위] 열지 마 | 이걸 읽었다면 이미 늦었어.'] },
      ] },
      { id: 'crumple', label: '구겨진 종이', desc: '탭하고 문질러서 펴는 종이', tool: 'crumple', forms: [{ label: '예시', lines: ['[구겨진종이] 미안해. 그날 거기 있었던 건 나야.'] }] },
      { id: 'paperBack', label: '종이 뒷면', desc: '종이를 뒤집으면 뒷면의 다른 글이 보여요', forms: [
        { label: '예시', lines: ['[종이뒷면] 3층 출입증 | 이 카드가 세 번째라면 경비실에 가지 마.'] },
      ] },
      { id: 'impression', label: '눌린 글씨', desc: '종이를 문질러 아래 장에 눌려 있던 자국을 읽어요', forms: [
        { label: '예시', lines: ['[눌린글씨] 아무것도 없는 메모지 | 11시 40분, 후문.'] },
      ] },
      { id: 'ink', label: '비밀 잉크', desc: 'UV 빛이나 시약으로 비춰야 보이는 글', tool: 'ink', forms: [
        { label: '양식1: UV 라이트', lines: ['[비밀잉크: uv] 평범한 출석부 | 3번 이름 위에 붉은 X 표시'] },
        { label: '양식2: 시약', lines: ['[비밀잉크: 시약] 빈 종이 | 지하 2층 열쇠는 화분 아래'] },
      ] },
      { id: 'redact', label: '검열 긁기', desc: '검은 줄을 손가락으로 문질러 지워야 보이는 글', forms: [
        { label: '양식1: 문장 뒤쪽 가리기', lines: ['[검열삭제: 사건보고서] 사건 당일 마지막 목격자는 | 3학년 2반 담임이었다'] },
        { label: '양식2: 낱말만 가리기', lines: ['보고서에는 [[검열: 지하 2층]]에서 학생 [[검열: 세 명]]이 사라졌다고 적혀 있다.'] },
      ] },
      { id: 'evidence', label: '증거 수집', desc: '수첩과 추리 보드에 모이는 증거 카드', forms: [tpl('evidence')] },
      { id: 'recordCompare', label: '두 기록 비교', desc: '이전과 이후 기록을 나란히 보고 다른 점을 찾는 카드', forms: [
        { label: '예시', lines: ['[기록비교: 당일과 오늘]', '  이전: 당일 | 안내판 모서리가 멀쩡하다.', '  이후: 오늘 | 안내판 오른쪽이 찌그러졌다.', '  이전사진: assets/dream-compare-before.png', '  이후사진: assets/dream-compare-after.png', '  단서: 안내판 오른쪽 모서리가 달라졌다.'] },
      ] },
    ],
  },
  {
    id: 'device', label: '장치·퍼즐', hint: '휴대폰·자물쇠·라디오·퍼즐',
    items: [
      { id: 'vaultPuzzle', label: '금고 조작 퍼즐', more: true, desc: '시곗바늘·방향·필름·전선·책장·저울·리듬·CCTV·거울 중에서 골라요.', forms:
        VAULT_PUZZLES.map((id) => {
          const {title, prompt, data} = vaultExample(id);
          return {label:VAULT_LABELS[id], lines:[`[금고퍼즐: ${VAULT_LABELS[id]}] ${JSON.stringify({title,prompt,data})}`]};
        }) },
      { id: 'phone', label: '가상 휴대폰', desc: '잠금을 풀고 앱을 여는 휴대폰. 오답 횟수별 힌트와 최대 시도를 정할 수 있어요', forms: [
        { label: '양식1: 잠긴 폰', lines: ['[폰: 1205]', '  힌트: 내 생일', '  메모: 4층 사물함 0417', '  기억: 사물함 번호'] },
        { label: '양식2: 잠금 없는 폰', lines: ['[폰]', '  메모: 오늘 밤 12시, 구관 4층', '  사진: 복도 끝 거울에 비친 그림자'] },
        { label: '양식3: 오답 힌트와 최대 시도', lines: ['[폰: 1205]', '  오답 1회: 메모지에 적힌 날짜.', '  오답 2회: 월, 일 순서로 적어.', '  최대시도: 3', '  메모: 손전등은 서랍 안에 있다.'] },
      ] },
      { id: 'flipphone', label: '폴더폰', desc: '닫힌 채로 올라와 탭하면 열리는 2000년대 폴더폰. 방향키·확인·숫자키로 문자함·앨범·메모를 오가요', forms: [
        { label: '양식1: 잠긴 폴더폰', lines: ['[폴더폰: 0417]', '  날짜: 2007년 3월 2일 (금)', '  힌트: 그날 날짜', '  문자: 윤서진: 오늘 밤 열 시, 서재로 와', '  문자: 나: 알았어', '  문자: 엄마: 밥은 먹고 다니니', '  사진: 졸업식 날, 둘이 찍은 사진', '  사진: 창고 상자 속 공구', '  메모: 3월 2일', '  [[아무에게도 말하지 마]]', '  기억: 그날의 메모'] },
        { label: '양식2: 잠금 없는 폴더폰', lines: ['[폴더폰]', '  문자: 김도윤: 형, 나 무서워', '  통화: 김도윤 · 22:14 · 부재중', '  녹음: 음성메모 1 | 그 일은 덮어'] },
      ] },
      { id: 'desktop', label: '가상 컴퓨터', builder: 'official', desc: '바탕화면 파일(이름·아이콘 마음대로)을 누르면 창이 떠요. 메모장·공문서(표·그림)·사진·폴더…, 로그인·파일 암호도 걸 수 있어요', forms: [
        { label: '양식1: 잠긴 컴퓨터', lines: ['[컴퓨터: dy0612]', '  사용자: 김도윤', '  힌트: 동생 이니셜 + 생일', '  메모 일기.txt: 3월 2일', '  오늘도 [[그 사람]]이 서재에 왔다.', '  아이콘: 일기장', '  기억: 일기 속 그 사람', '  공문 수사결과통보.pdf: 서울중앙경찰서', '  수신: 김도윤 귀하', '  제목: 실종 사건 수사 결과 통보', '  1. 단순 가출로 종결함.', '  폴더 업무자료: 계약서.pdf | 서명이 이상하다', '  휴지통: 유서_초안.hwp | 미안하다'] },
        { label: '양식2: 잠금 없는 노트북', lines: ['[컴퓨터]', '  배경: 바다', '  메모 증거사진.jpg: 사진 속 날짜는 3주 전이다.', '  창고 구석, 피 묻은 공구 상자.', '  채팅 PC카톡: 윤서진: 오늘 밤 열 시', '  나: 알았어', '  인터넷 검색기록: 수면제 과다 복용', '  사진 증거.jpg: 창고 상자 속 공구', '  아이콘: 📷'] },
        { label: '양식3: 암호 걸린 파일', lines: ['[컴퓨터]', '  녹음 통화.m4a: 3주 전 | 그 일은 덮어', '  암호: 0417', '  암호힌트: 사건 날짜', '  메일 받은편지함: 신우진 · 내일 일정', '  내일 오전 회의는 취소합니다.'] },
      ] },
      { id: 'lock', label: '키패드 자물쇠', desc: '숫자 단추를 눌러 비밀번호를 맞춰요', forms: [tpl('lock')] },
      { id: 'dial', label: '다이얼 자물쇠', desc: '숫자 바퀴를 위아래로 돌려 맞춰요', forms: [
        { label: '예시', lines: ['[잠금장치: 낡은 금고]', '  설명: 숫자 바퀴 네 개가 달린 금고.', '  모양: 다이얼', '  정답: 0417', '  최대시도: 3'] },
      ] },
      { id: 'tune', label: '라디오 주파수', desc: '다이얼을 맞추면 잡음이 걷히고 손글씨 대사', forms: [tpl('tune')] },
      { id: 'jigsaw', label: '조각 퍼즐', desc: '돌아간 종이 4조각을 탭해서 맞추기', forms: [tpl('jigsaw')] },
      { id: 'deduce', label: '추리 보드', desc: '증거를 실로 이어 진실을 찾기', forms: [tpl('deduce')] },
      { id: 'flashlight', label: '손전등', desc: '어둠 속을 비춰 단서 찾기 (금기는 비추면 안 됨)', more: true, forms: [tpl('flashlight')] },
    ],
  },
  {
    id: 'fx', label: '공포·연출', hint: '효과음·배경음과 글자·화면 연출',
    items: [
      { id: 'link', label: '링크 단추', desc: '누르면 우리 사이트 안 다른 페이지(추리게임 등)로 가요', more: true, forms: [
        { label: '추리게임으로', lines: ['[링크: 추리하러 가기 | mystery.html?case=043]'] },
      ] },
      { id: 'system', label: '시스템창', desc: '화면 가운데 뜨는 창. 바로 아래 ? 줄은 창 안의 단추', tool: 'system', forms: [
        { label: '양식1: 알림', lines: ['[시스템] 퀘스트가 도착했습니다.'] },
        { label: '양식2: 단추 있는 창', lines: ['[시스템: 퀘스트] 3층 음악실의 피아노를 확인하세요.', '? 수락한다', '? 무시한다'] },
      ] },
      { id: 'warning', label: '경고창', desc: '붉은 경고 창 (휴대폰이 짧게 진동)', tool: 'warning', forms: [
        { label: '양식1: 경고', lines: ['[경고] 이 앞은 출입 금지 구역입니다.'] },
        { label: '양식2: 제목 있는 경고', lines: ['[경고: 위험] 뒤를 돌아보지 마십시오.'] },
      ] },
      { id: 'sound', label: '효과음', desc: '노크·셔터·유리 긁기 등을 미리 듣고 문장이나 빈 줄에 넣어요', action: 'sound', forms: [
        { label: '노크 예시', lines: ['[소리: 노크] 똑. 똑. 똑.'] },
      ] },
      { id: 'type', tool: 'type', label: '타자', desc: '한 글자씩 등장해요. 무음과 토도독 소리 중 고를 수 있어요.', forms: [
        { label: '무음 타자', lines: ['[타자] 너를 보고 있어.'] },
        { label: '소리 나는 타자', lines: ['[타자: 소리] 너를 보고 있어.'] },
      ] },
      { id: 'blood', label: '피 흐르는 글씨', desc: '붉게 찍히며 핏방울이 흘러내리는 글', tool: 'blood', forms: [{ label: '예시', lines: ['[피] 나가'] }] },
      { id: 'blackout', label: '암전', desc: '화면이 잠깐 깜깜해졌다가 문장이 나와요', tool: 'blackout', forms: [{ label: '예시', lines: ['[암전] 불이 나갔다.'] }] },
      { id: 'shake', label: '흔들림', desc: '문장이 나오는 순간 화면이 흔들려요', tool: 'shake', forms: [{ label: '예시', lines: ['[흔들림] 쾅, 문이 닫혔다.'] }] },
      { id: 'spoiler', label: '스포 가림막', desc: '눌러야 보이는 가림막 글', tool: 'spoiler', forms: [{ label: '예시', lines: ['[스포] 범인은 담임이었다.'] }] },
      { id: 'rainStart', label: '빗소리 시작', desc: '장면 뒤에 비가 이어지는 배경음을 시작해요', more: true, forms: [
        { label: '예시', lines: ['[배경음: 빗소리]'] },
      ] },
      { id: 'ambienceCut', label: '배경음 끊기', desc: '빗소리처럼 계속 들리던 배경음만 끊어요', more: true, forms: [
        { label: '양식1: 배경음만 끊기', lines: ['[배경음: 끊기]'] },
        { label: '양식2: 말풍선이 도착할 때 끊기', lines: ['[배경음: 끊기] @여진: 먼저 가.'] },
      ] },
      { id: 'linger', label: '남는 한 문장', desc: '장면을 넘기기 전에 남겨 둘 한 줄을 보여 줘요', more: true, forms: [
        { label: '예시', lines: ['[여운] 먼저 가.'] },
      ] },
      { id: 'sceneCut', label: '장면 전환', desc: '시야·시간·정적이 바뀌는 순간을 다음 문장 앞에 넣어요', more: true, forms:
        CUT_PRESETS.map(({ id, label, example }) => ({ label, lines: id === 'date'
          ? [`[전환: ${label}] ${example}`, '그날 늦게까지 안내실에 남은 건 나뿐이었다.']
          : [`[전환: ${label}]`, example] })),
      },
      { id: 'window', label: '창문 글씨', desc: '김 서린 유리창에 손가락으로 쓴 글씨', tool: 'window', more: true, forms: [{ label: '예시', lines: ['[창문] 도와줘'] }] },
      { id: 'teary', label: '젖은 시야', desc: '눈물로 화면 가장자리가 뿌옇게. 탭해서 눈을 깜빡이면 걷혀요', more: true, forms: [
        { label: '예시', lines: ['[젖은 시야] 그 말을 듣는 순간, 참고 있던 게 전부 무너졌다.'] },
        { label: '세 번 깜빡이기', lines: ['[젖은 시야: 3] 앞이 잘 보이지 않았다.'] },
      ] },
      { id: 'breath', label: '과호흡', desc: '가장자리가 어두워지고 숨이 가빠져요. 길게 눌러 진정', more: true, forms: [
        { label: '양식1: 보통', lines: ['[과호흡] 숨을 *참는다*. 발소리가 바로 뒤에서 멈췄다.'] },
        tpl('breath', '양식2: 강함'),
      ] },
      { id: 'swap', label: '글자바뀜', desc: '2초 뒤(또는 탭) 문장이 다른 문장으로 바뀌어요', tool: 'swap', more: true, forms: [{ label: '예시', lines: ['[글자바뀜: 괜찮아 | 도망쳐]'] }] },
      { id: 'glitch', label: '글리치', desc: '화면이 지지직 깨져요. 이미 읽은 문장 바꾸기도', more: true, forms: [
        { label: '양식1: 화면 전체', lines: ['[글리치]', '강도: 강함', '시간: 2'] },
        { label: '양식2: 문장만', lines: ['[글리치: 약함] 무언가 *잘못* 되었다.'] },
        { label: '양식3: 읽은 문장 바꾸기', lines: ['해원은 그곳에 없었다.', '', '[화면변조]', '기존: 해원은 그곳에 없었다.', '변경: 해원은 처음부터 그곳에 있었다.'] },
      ] },
      { id: 'big', label: '크게', desc: '1.35배 굵게 강조', tool: 'big', more: true, forms: [{ label: '예시', lines: ['[크게] 거기 누구야?'] }] },
      { id: 'small', label: '작게', desc: '작고 흐리게 (속삭임)', tool: 'small', more: true, forms: [{ label: '예시', lines: ['[작게] 여기야… 여기…'] }] },
      { id: 'address', label: '독자호명', desc: '주변이 어두워지고 독자에게 직접 말을 걸어요', more: true, forms: [{ label: '예시', lines: ['[독자호명]', '{이름}, 아직도 보고 있지?'] }] },
      { id: 'rename', label: '이름바뀜', desc: '화면 속 이름이 잠깐 다른 이름으로', more: true, forms: [{ label: '예시', lines: ['[이름바뀜: 해원 | 너, 3초]'] }] },
      { id: 'pause', label: '멈춤', desc: '0.8초 쉬고 다음 문단', more: true, forms: [{ label: '예시', lines: ['[멈춤]'] }] },
    ],
  },
  {
    id: 'flow', label: '분기·흐름', hint: '선택지·시간 제한·기억과 엔딩',
    items: [
      { id: 'choice', label: '선택지', desc: '? 줄이 선택지. 2칸 들여 쓰면 고른 독자에게만 보이는 반응', forms: [
        { label: '양식1: 반응만', lines: ['? 문을 연다', '  끼익, 문이 열렸다.', '? 그냥 지나간다', '  발소리가 멀어졌다.'] },
        { label: '양식2: 장면 나누기', lines: ['? 계단으로 간다 -> #계단', '? 복도로 간다 -> #복도', '', '# 계단', '계단은 위로만 이어져 있었다.', '', '# 복도', '복도 끝에 불이 켜져 있었다.'] },
      ] },
      { id: 'timer', label: '타이머', desc: '시간 안에 못 고르면 시간 초과 장면으로', forms: [
        tpl('timer', '양식1: 선택 제한 시간'),
        { label: '양식2: 시간 안에 자물쇠 풀기', lines: ['[타이머: 금고, 1분]', '  진행: 일시정지', '[잠금장치: 금고]', '  정답: 1234'] },
      ] },
      { id: 'silence', label: '침묵', desc: '아무것도 안 고르고 기다리면 "침묵"을 고른 것', forms: [tpl('silence')] },
      { id: 'memory', label: '기억 조건', desc: '독자의 선택을 기억해 두고, 나중에 다른 글을 보여 줘요', forms: [
        { label: '양식1: 켜기·끄기', lines: ['[기억: 해원을_믿음]', '[조건: 해원을_믿음] 해원이 고개를 끄덕였다.', '[아니면] 해원은 대답하지 않았다.'] },
        { label: '양식2: 숫자 쌓기', lines: ['[기억: 신뢰 +2]', '[조건: 신뢰 >= 2] @해원: 믿을게.', '[아니면] @해원: …글쎄.'] },
      ] },
      { id: 'ending', label: '엔딩', desc: '이야기의 끝. 엔딩 도감에 모여요', forms: [
        { label: '양식1: 엔딩 하나', lines: ['[엔딩: 함께 나간 밤]'] },
        { label: '양식2: 조건에 따라 다른 엔딩', lines: ['[기억: 신뢰 +1]', '[조건: 신뢰 >= 1]', '@해원: 고마워. 끝까지 믿어 줘서.', '[엔딩: 믿음]', '', '해원은 아무 말 없이 사라졌다.', '[엔딩: 남겨진 사람]'] },
      ] },
    ],
  },
  {
    id: 'court', label: '경기·로맨스', hint: '경기장 연출과 설레는 순간',
    items: [
      { id: 'scoreboard', label: '점수판 넘기기', desc: '우리 팀 점수를 탭해 목표에 도달하거나, 정해진 점수를 순서대로 넘겨요', forms: [
        { label: '점수를 직접 올리기', lines: ['[점수판: 카라스노 | 아오바죠사이] 24:24 -> 25'] },
        { label: '정해 둔 점수 순서대로', lines: ['[점수판: 우리 팀 | 상대 팀] 23:23 | 24:23 | 25:23'] },
        { label: '실시간으로 저절로 넘어가기', lines: ['[점수판: 우리 팀 | 상대 팀 | 자동] 22:23 | 22:24 | 23:24 | 23:25'] },
      ] },
      { id: 'receive', label: '타이밍 맞추기', desc: '다가오는 모양이 원과 딱 맞을 때 눌러 완벽·좋음·놓침을 나눠요. 공 대신 아무 이모지나 쓸 수 있어요', forms: [
        { label: '배구공 (기본)', lines: ['[타이밍 맞추기: 1800] 공이 닿는 순간 받아내세요.', '  완벽: 공이 세터 앞으로 반듯이 올라갔다.', '  좋음: 옆 선수가 공을 받아 이어갔다.', '  놓침: 공이 팔을 스치고 뒤로 굴러갔다.'] },
        { label: '이모지로 바꾸기', lines: ['[타이밍 맞추기: 1.5초 | 🌙] 달이 창틀에 딱 맞을 때 셔터를 누르세요.', '  완벽: 사진 속 달이 정확히 가운데 걸렸다.', '  좋음: 조금 비껴갔지만 나쁘지 않았다.', '  놓침: 셔터 소리보다 구름이 빨랐다.'] },
      ] },
      { id: 'highfive', label: '하이파이브', desc: '손바닥을 맞댄 뒤 짧은 대사가 이어져요', forms: [
        { label: '예시', lines: ['[하이파이브: 서준] 내민 손에 손바닥을 맞대세요.', '  대사: 다음 공도 같이 받자.'] },
      ] },
      { id: 'cheer', label: '응원 함성', desc: '짧은 시간 동안 응원해서 목표 횟수를 채워요', forms: [
        { label: '예시', lines: ['[응원게이지: 6 | 15] 마지막 공을 앞두고 코트에 응원을 보내세요.', '  성공: 선수가 관중석을 향해 웃었다.', '  실패: 응원은 마지막 휘슬에 묻혔다.'] },
      ] },
      { id: 'courtTaping', label: '테이핑 해주기', desc: '손이 올라오면 탭으로 테이프를 감고, 마지막에 주먹을 쥐어 봐요', forms: [
        { label: '손목', lines: ['[테이핑: 손목]'] }, { label: '검지', lines: ['[테이핑: 검지]'] },
      ] },
      { id: 'courtCall', label: '타임아웃·시합 종료', desc: '짧은 휘슬로 타임아웃, 긴 휘슬과 짧은 휘슬로 시합 종료를 알립니다', forms: [
        { label: '타임아웃', lines: ['[타임아웃]'] }, { label: '시합 종료', lines: ['[시합 종료]'] },
      ] },
      { id: 'youtubeMusic', label: '이어폰 나눠 끼기', desc: '곡을 고르고 들려줄 구간만 지정하는 유튜브 한 소절 카드', more: true, forms: [
        { label: '예시', lines: ['[유튜브노래: https://youtu.be/M7lc1UVf-VE | 12 | 24 | 곡 제목]'] },
      ] },
      { id: 'wipeFog', label: '창문 김 닦기', desc: '김이 서린 유리를 닦아 안쪽 글이나 단서를 드러내요', more: true, forms: [
        { label: '예시', lines: ['[김닦기] 김 서린 유리 | 유리에 비친 문은 바깥쪽에서 잠겨 있었다.'] },
      ] },
      { id: 'managerNote', label: '매니저 노트', desc: '연습 기록이나 개인 메모를 한 장씩 넘겨 읽어요', more: true, forms: [
        { label: '예시', lines: ['[매니저 노트: 연습 경기] 서브 연습 10회. 9회 성공. | 테이핑은 오늘도 오른쪽 손목.'] },
      ] },
      { id: 'courtLook', label: '관중석 시선 선택', desc: '경기 결과는 같지만 시선에 따라 독자가 보는 장면이 달라져요', more: true, forms: [
        { label: '공과 선수 중 어디를 볼까', lines: ['? 공을 본다', '  공이 빈 코트 구석에 꽂혔다.', '? 그 애를 본다', '  득점하자마자 그 애는 관중석부터 올려다봤다.', '', '심판이 마지막 휘슬을 불었다.'] },
      ] },
      { id: 'eyecontact', label: '눈맞춤', desc: '손을 떼지 않고 잠시 바라보거나, 시선을 피했을 때 다른 반응을 보여줘요', more: true, forms: [
        { label: '예시', lines: ['[눈맞춤: 3] 시선을 피하지 않고 바라보기', '  성공: 둘 다 말없이 웃었다.', '  실패: 내가 먼저 눈을 돌렸다.'] },
      ] },
      { id: 'windowdraw', label: '창문에 이어 그리기', desc: '김 서린 창문에 반쪽 그림을 이어 완성해요', more: true, forms: [
        { label: '예시', lines: ['[창문그림: 반쪽 하트] 창문 빈 곳에 이어 그려보세요', '  성공: 창문 위에서 두 선이 만났다.'] },
      ] },
      { id: 'bench', label: '작전타임 보급', desc: '남은 시간에 수건·물병·얼음팩을 건네는 짧은 미션', more: true, forms: [
        { label: '순서대로', lines: ['[작전타임: 15 | 순서]', '  아이템: 수건 | 물병 | 얼음팩', '  성공: 손을 내밀자 물병을 받아 들었다.'] },
        { label: '움직이는 아이템', lines: ['[작전타임: 15 | 움직임]', '  아이템: 수건 | 물병 | 얼음팩', '  실패: 코트에서 복귀 신호가 들렸다.'] },
      ] },
      { id: 'catchball', label: '날아오는 공 잡기', desc: '날아오는 공을 탭으로 잡고, 성공과 실패의 반응을 나눠요', more: true, forms: [
        { label: '예시', lines: ['[공잡기: 2200] 공이 날아온다!', '  성공: 손바닥에 공이 닿았다.', '  실패: 공이 발치로 굴러갔다.'] },
        { label: '이모지로 바꾸기', lines: ['[공잡기: 2200 | 🎁] 선배가 선물 상자를 던졌다!', '  성공: 두 손으로 안전하게 받아 냈다.', '  실패: 상자가 바닥에 툭 떨어졌다.'] },
      ] },
      { id: 'mvpnote', label: 'MVP 수첩', desc: '경기 기록을 읽고 오늘의 MVP 한 줄을 골라요', more: true, forms: [
        { label: '예시', lines: ['[MVP수첩: 오늘의 경기 기록지]', '  기록: 득점 25 : 23', '  질문: 오늘의 MVP 한 줄', '  후보: 마지막 공을 끝까지 받았던 사람', '  후보: 벤치에서도 목소리를 내준 사람'] },
      ] },
      { id: 'matchclock', label: '경기시계', desc: '헤더 아래에 경기 시간을 표시해요. 갱신 줄에 도달할 때만 시간이 바뀌어요.', more: true, forms: [
        { label: '시작', lines: ['[경기시계: 시작 | 4Q | 00:18.4]'] },
        { label: '시간 갱신', lines: ['[경기시계: 갱신 | 00:07.2]'] },
        { label: '종료', lines: ['[경기시계: 종료]'] },
        { label: '마지막 선택', lines: ['[경기시계: 시작 | 4Q | 00:05.0]', '[타이머: 마지막 공격, 5초]', '  경기시계: 예', '? 직접 슛한다', '? 빈 동료에게 패스한다', '', '[경기시계: 종료]'] },
        { label: '버저비터 연타', lines: ['[경기시계: 시작 | 4Q | 00:05.0]', '[버저비터: 5 | 3] 휘슬이 울리기 전에 공을 올려요.', '  성공: 공이 림을 통과했다.', '  실패: 공이 손끝을 떠나기 전에 버저가 울렸다.', '', '[경기시계: 종료]'] },
      ] },
    ],
  },
];
