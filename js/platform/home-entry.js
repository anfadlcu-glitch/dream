import { loadAuto } from '../engine/saves.js';
import { unfinishedRecent } from './recent.js';
import { workHref } from './transition.js';

// 이 값들은 저장소에 같이 배포하는 stories/sample.json을 가리켜요.
export const SAMPLE_ENTRY = Object.freeze({
  kind: 'sample',
  id: 'rainy-message',
  title: '비 오는 날의 메시지',
  genre: '학원 · 로맨스',
  hook: '종례가 끝나자마자 창밖에서 빗소리가 쏟아졌다.',
  href: 'read.html?story=sample&demo=1',
});

const WORK_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function readingHistory(storage) {
  const entries = unfinishedRecent(storage).filter((entry) => WORK_ID.test(entry.id)).map((entry) => ({
    ...entry,
    kind: 'resume',
    title: entry.title || '읽던 작품',
    href: `read.html?id=${encodeURIComponent(entry.id)}&continue=1`,
    at: Number(loadAuto(storage, `w-${entry.id}`)?.savedAt) || Number(entry.at) || 0,
  }));
  const sampleSave = loadAuto(storage, SAMPLE_ENTRY.id);
  if (sampleSave && !sampleSave.game.endingId) entries.push({
    ...SAMPLE_ENTRY, kind: 'resume', sample: true,
    href: 'read.html?story=sample&continue=1', at: Number(sampleSave.savedAt) || 0,
  });
  return entries.sort((a, b) => b.at - a.at);
}

export function homeEntry(storage, publicRows = []) {
  const resume = readingHistory(storage)[0];
  if (resume) return resume;
  const work = publicRows.find((row) => row && WORK_ID.test(row.id)
    && typeof row.title === 'string' && row.title.trim()
    && (!row.visibility || row.visibility === 'public') && !row.blinded);
  return work ? {
    kind: 'public', id: work.id, title: work.title, href: workHref(work.id),
    startHref: `read.html?id=${encodeURIComponent(work.id)}&start=1`, work,
  } : SAMPLE_ENTRY;
}
