-- (선택) 예전에 따로 올린 「스트리머」 1~7화를 회차로 묶기.
-- series-enable.sql을 먼저 실행한 뒤에 실행하세요. 같은 작가의 작품일 때만 묶여요.
begin;
with ids(no, id) as (values
  (1, '388c0cc9-07f3-41b0-baed-c2730373d3f1'::uuid),
  (2, '32e9273b-590c-411f-b2de-fd1e62a76780'::uuid),
  (3, 'b3a694da-27af-4632-af02-71e9c2dd6536'::uuid),
  (4, '2a5feba1-3f74-4ba2-b455-fa0dd50133e4'::uuid),
  (5, 'ee82560c-85d2-4ba2-81be-0a016ba84ea9'::uuid),
  (6, 'b7b2dd9d-ac8f-4fa1-a935-387b16d5f93c'::uuid),
  (7, '96d6d2aa-572f-4254-9f44-c74964d8fd39'::uuid)
), root as (select id, author_id from public.works where id = (select id from ids where no = 1))
update public.works w set series_id = root.id, series_no = ids.no
from ids, root
where w.id = ids.id and ids.no > 1 and w.author_id = root.author_id;
update public.works set series_done = true where id = '388c0cc9-07f3-41b0-baed-c2730373d3f1';
commit;
