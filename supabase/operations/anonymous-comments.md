# 완독 후 익명 댓글
- 독자 화면의 다음 화 버튼 아래에서 쓸 수 있습니다. 로그인은 필요하지만 작품에 공개되는 댓글과 화면에는 닉네임이 없습니다. 작성자 식별값은 일반 사용자와 작품 작성자의 권한으로 조회할 수 없는 별도 테이블에만 저장합니다.
- 일반 댓글과 같은 목록·댓글 수를 사용합니다. 공개 작품의 댓글이 켜진 경우에만 허용합니다. 댓글 작성자 또는 작품 작가가 작품 정보에서 삭제할 수 있습니다.
- 운영 적용: DB 관리자가 `anonymous-comments-enable.sql`을 먼저 적용한 뒤 웹을 배포합니다. 서버가 지원하지 않는 동안 새 버튼은 표시되지 않으며 기존 댓글 흐름은 그대로입니다.
- 익명 접수만 끄려면 아래 두 문장을 권한 있는 SQL 세션에서 실행합니다. 이미 올라간 익명 댓글의 표시 및 삭제 기능은 그대로 유지합니다.
  ```sql
  create or replace function public.dream_anonymous_comments_available() returns boolean
  language sql stable set search_path = '' as $$ select false $$;
  revoke execute on function public.dream_add_anonymous_comment(uuid,text) from authenticated;
  ```
- 이미 접수한 익명 댓글이 있으면 `comments.user_id`에 NOT NULL을 복구하면 안 됩니다. 익명 댓글의 사용자 식별값을 기존 공개 테이블에 복사하지 마세요.
