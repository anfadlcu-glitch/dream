# Author tools and publication controls

- Write at `write.html`, use the compact toolbar to search the effect library, add one effect, and preview at the current line. Previously used effects stay local to the browser. “작품 구조” keeps scene navigation, branching tools and the existing block editor/backup reachable without mixing them into the writing toolbar.
- New reader effects: water drops, jingling keys and a light powering down (synthesized, no files), and eyelids opening and a slow dissolve (skipped when motion reduction is on).
- The account's “수정” opens the local linked draft whenever it exists. Otherwise it brings down the published draft without creating a new public work.
- “발행 취소” changes the existing row to private without a reading password. The current address, manuscript, cover and interactions remain. An old password is disabled; to republish as private set another password. The explicit “발행 취소됨” badge is a browser-local confirmation, so another browser shows the authoritative private status as “비공개”. Previously downloaded copies are not recalled.
- The editor's same-ID update uses the observed server modification timestamp, so an older tab cannot silently undo a more recent publication-state change.

Rollback: retain the pre-release merge parent. If no work uses the new effects yet, revert the release merge to restore the previous code. If a work already uses these effects, prefer reverting the editor UI while keeping the new parser/reader support; a code rollback does not itself re-publish a hidden work, alter the actual manuscript, or restore an old access code.
