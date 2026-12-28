/** 원고에 실어 보낼 로컬 사진. URL 대신 작가가 브라우저에서 다시 인코딩한 래스터만 받습니다. */
export const IMAGE_ID = /^img-[a-z0-9-]{1,36}$/;
export const MAX_IMAGE_CHARS = 220000;
export const MAX_STORY_IMAGE_CHARS = 1000000;
export const MAX_IMAGE_COUNT = 8;
export const IMAGE_STYLES = ['plain', 'pieces', 'blur', 'frost', 'wipe'];
const DATA = /^data:image\/(png|jpeg|webp|avif);base64,([A-Za-z0-9+/]+={0,2})$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o ?? {}, k);

export function validateImageAsset(raw) {
  if (!raw || typeof raw.data !== 'string' || raw.data.length > MAX_IMAGE_CHARS || typeof raw.alt !== 'string') return null;
  const alt = raw.alt.trim().slice(0, 160);
  const m = raw.data.match(DATA);
  if (!alt || !m || m[2].length % 4) return null;
  let bytes = '';
  try { bytes = atob(m[2].slice(0, 32)); } catch { return null; }
  const mime = m[1];
  const looksLikeRaster =
    (mime === 'png' && bytes.startsWith('\x89PNG\r\n\x1a\n') && bytes.slice(12,16) === 'IHDR') ||
    (mime === 'jpeg' && bytes.startsWith('\xff\xd8\xff')) ||
    (mime === 'webp' && bytes.startsWith('RIFF') && bytes.slice(8,12) === 'WEBP') ||
    (mime === 'avif' && bytes.slice(4,8) === 'ftyp' && /avif|avis/.test(bytes.slice(8)));
  return looksLikeRaster ? { data: raw.data, alt } : null;
}

export function usedImageIds(story) {
  const ids = new Set();
  const backdrop = story?.meta?.stage?.image;
  if (typeof backdrop === 'string' && IMAGE_ID.test(backdrop)) ids.add(backdrop);
  for (const c of Object.values(story?.characters ?? {})) {
    if (typeof c?.avatarAsset === 'string' && IMAGE_ID.test(c.avatarAsset)) ids.add(c.avatarAsset);
  }
  for (const scene of Object.values(story?.scenes ?? {})) {
    for (const b of Array.isArray(scene?.blocks) ? scene.blocks : []) {
      const refs = b?.type === 'imageScene' ? [b.asset]
        : b?.type === 'stage' ? [b.image]
        : b?.type === 'story_vn' && Array.isArray(b.scenes) ? b.scenes.map(v => v?.bgSrc)
        : b?.type === 'compare' ? [b.beforeImage,b.afterImage]
          : b?.type === 'album' && Array.isArray(b.photos) ? b.photos.map((photo) => photo?.asset)
            // 가상 컴퓨터 공문서의 "그림: img-…" 줄
            : b?.type === 'desktop' && Array.isArray(b.files) ? b.files.filter((f) => f?.kind === 'official' && typeof f.text === 'string')
              .flatMap((f) => [...f.text.matchAll(/^(?:그림|사진)\s*[:：]\s*(img-[a-z0-9-]+)/gm)].map((m) => m[1]))
              // 본문 공문서 문단의 "그림: img-…" 줄
              : b?.type === 'narration' && b.format?.layout === 'official' && typeof b.text === 'string'
                ? [...b.text.matchAll(/^(?:그림|사진)\s*[:：]\s*(img-[a-z0-9-]+)/gm)].map((m) => m[1]) : [];
      for (const id of refs) if (typeof id === 'string' && IMAGE_ID.test(id)) ids.add(id);
    }
  }
  return ids;
}

export function normalizeStoryImages(story, assets, report = () => {}) {
  const out = {};
  let size = 0, count = 0;
  for (const id of usedImageIds(story)) {
    const clean = own(assets,id) && validateImageAsset(assets[id]);
    if (!clean) { report(`사진 "${id}"를 찾을 수 없거나 형식이 올바르지 않아요.`); continue; }
    if (count >= MAX_IMAGE_COUNT || size + clean.data.length > MAX_STORY_IMAGE_CHARS) {
      report(`사진 "${id}"가 작품 사진 한도를 넘었어요.`);
      continue;
    }
    count++; size += clean.data.length;
    out[id] = clean;
  }
  return out;
}
