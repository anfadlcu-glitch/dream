// Import and restore are deliberately separate: restore never makes a new draft ID.
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export function parseReplacement(text, draftId) {
  if (!text?.trim()) throw new Error('교체할 JSON 내용을 넣어 주세요.');
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('5MB 이하의 JSON 백업만 사용할 수 있어요.');
  let raw;
  try { raw = JSON.parse(text.trim()); }
  catch { throw new Error('JSON을 읽지 못했어요. 압축 파일이면 먼저 풀고, 안의 JSON을 골라 주세요.'); }
  if (!draftId || raw?.meta?.id !== draftId) {
    throw new Error('지금 연 원고와 ID가 달라요. 원래 작품을 열거나 아래의 최신 발행본 가져오기를 사용해 주세요.');
  }
  return raw;
}

export function readReplacementFile(file) {
  if (file.size > MAX_BACKUP_BYTES) return Promise.reject(new Error('5MB 이하의 JSON 백업만 사용할 수 있어요.'));
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('파일을 열 수 없어요. JSON 붙여넣기로 시도해 주세요.'));
    reader.readAsText(file);
  });
}

export async function publishedReplacement(api, storage, draftId) {
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(draftId ?? '')) throw new Error('원고를 먼저 열어 주세요.');
  const user = await api.getUser();
  if (!user?.id) throw new Error('발행한 계정으로 로그인한 뒤 다시 눌러 주세요.');
  const linked = storage.get(`editor:publish:${draftId}`, {})?.remoteId;
  const matches = linked ? [] : await api.findOwnDraftPublications(draftId, user.id);
  const id = linked ?? (matches.length === 1 ? matches[0].id : null);
  if (!id) throw new Error('같은 작품을 하나로 확인할 수 없어요. 내 정보에서 해당 작품의 ‘수정’으로 열어 주세요.');
  const work = await api.getWork(id);
  if (work?.id !== id || work.author_id !== user.id || !work.story?.meta?.id ||
      (!linked && work.story.meta.id !== draftId)) {
    throw new Error('현재 계정에 연결된 발행 원고를 찾지 못했어요.');
  }
  // Some browsers already used the published draft ID for another file. The
  // verified publication link still identifies the same work for that local ID.
  return { story: { ...work.story, meta: { ...work.story.meta, id: draftId } }, updatedAt: work.updated_at };
}
