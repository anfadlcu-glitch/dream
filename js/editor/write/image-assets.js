/** 본문 사진: 브라우저 안에서만 읽어서 래스터로 다시 굽고, 제한된 크기로 보관해요. */
import { IMAGE_ID, MAX_IMAGE_CHARS as IMAGE_MAX_CHARS, MAX_STORY_IMAGE_CHARS as IMAGE_LIBRARY_MAX_CHARS, MAX_IMAGE_COUNT as IMAGE_LIBRARY_MAX_ITEMS, validateImageAsset } from '../../engine/image-assets.js';
export { IMAGE_MAX_CHARS, IMAGE_LIBRARY_MAX_CHARS, IMAGE_LIBRARY_MAX_ITEMS };
export const IMAGE_ALT_MAX = 160;
const INPUT_MAX = 18_000_000;
const INPUT_MAX_PIXELS = 32_000_000;
const DATA_URI = /^data:image\/(?:png|jpeg|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/;

export const PHOTO_TREATMENTS = [
  { tag: '기본', title: '기본', detail: '보이는 그대로 놓아 둔 사진' },
  { tag: '조각', title: '찢어진 사진', detail: '조각에 남은 단서를 맞춰 보는 사진' },
  { tag: '흐림', title: '흐린 사진', detail: '흐린 윤곽에 단서가 숨어 있는 사진' },
  { tag: '서리', title: '김 서린 사진', detail: '김을 걷어내며 안쪽을 확인하는 사진' },
  { tag: '가림', title: '가린 부분 닦기', detail: '가려진 자리를 문질러 확인하는 사진' },
];

const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

export function sniffRaster(bytes) {
  if (bytes.length < 12) return null;
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
  if (ascii(bytes, 4, 4) === 'ftyp') {
    const end = Math.min(bytes.length, new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0));
    const avif = (i) => ['avif', 'avis'].includes(ascii(bytes, i, 4));
    if (end >= 16 && avif(8)) return 'image/avif';
    for (let i = 16; i + 4 <= end; i += 4) {
      if (avif(i)) return 'image/avif';
    }
  }
  return null;
}

function guardDimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > INPUT_MAX_PIXELS) {
    throw new Error('해상도가 너무 커요. 3,200만 픽셀 이하로 줄인 뒤 골라 주세요.');
  }
}

async function decodeRaster(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch { /* createImageBitmap으로 못 읽는 기기는 이미지 요소로 다시 시도 */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('이 브라우저에서 사진을 열 수 없어요. JPEG나 PNG로 바꿔서 다시 골라 주세요.');
  }
}

export async function encodeWriterImage(file, { avatar = false } = {}) {
  if (!file || !file.size || file.size > INPUT_MAX) throw new Error('18MB 이하의 사진 파일을 골라 주세요.');
  const prefix = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const mime = sniffRaster(prefix);
  if (!mime) throw new Error('PNG, JPEG, WebP, AVIF 사진만 넣을 수 있어요. SVG와 GIF는 지원하지 않아요.');
  if (mime === 'image/png' && prefix.length >= 24 && ascii(prefix, 12, 4) === 'IHDR') {
    // PNG 원본의 선언 해상도를 먼저 확인해 브라우저가 거대한 캔버스를 할당하지 않게 합니다.
    const head = new DataView(prefix.buffer, prefix.byteOffset, prefix.byteLength);
    guardDimensions(head.getUint32(16), head.getUint32(20));
  }

  const decoded = await decodeRaster(file.slice(0, file.size, mime));
  let canvas;
  try {
    const { image, width, height } = decoded;
    guardDimensions(width, height);
    canvas = document.createElement('canvas');
    const brush = canvas.getContext('2d', { alpha: mime !== 'image/jpeg' });
    if (!brush) throw new Error('이 브라우저는 사진 압축을 지원하지 않아요.');
    const initial = Math.min(1, (avatar ? 160 : 1120) / Math.max(width, height));
    for (const scale of [1, 0.79, 0.62, 0.48, 0.36, 0.26]) {
      canvas.width = Math.max(1, Math.round(width * initial * scale));
      canvas.height = Math.max(1, Math.round(height * initial * scale));
      brush.imageSmoothingQuality = 'high';
      brush.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.73, 0.58]) {
        let data = canvas.toDataURL('image/webp', quality);
        if (!data.startsWith('data:image/webp;') && mime === 'image/jpeg') data = canvas.toDataURL('image/jpeg', quality);
        if (data.length <= IMAGE_MAX_CHARS && DATA_URI.test(data)) return { data, width: canvas.width, height: canvas.height };
        if (data.startsWith('data:image/png;')) break; // 무손실 PNG는 quality가 용량을 바꾸지 않아요.
      }
    }
    throw new Error('사진을 220KB 이하로 줄이지 못했어요. 여백을 자르거나 더 작은 사진을 골라 주세요.');
  } finally {
    if (canvas) canvas.width = canvas.height = 1;
    decoded.release();
  }
}

export function cleanImageAlt(alt) {
  return String(alt ?? '').replace(/\s+/g, ' ').trim().slice(0, IMAGE_ALT_MAX);
}

export function libraryUsage(assets) {
  const values = Object.values(assets ?? {});
  return { count: values.length, chars: values.reduce((sum, asset) => sum + (asset?.data?.length ?? 0), 0) };
}

export function loadImageAssets(raw) {
  const assets = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return assets;
  let chars = 0;
  for (const [id, asset] of Object.entries(raw)) {
    const clean = IMAGE_ID.test(id) && validateImageAsset(asset);
    if (!clean) continue;
    if (Object.keys(assets).length >= IMAGE_LIBRARY_MAX_ITEMS || chars + clean.data.length > IMAGE_LIBRARY_MAX_CHARS) continue;
    assets[id] = clean;
    chars += clean.data.length;
  }
  return assets;
}

export function imageReferencePattern(id) {
  if (!IMAGE_ID.test(id)) return null;
  return new RegExp(`(?:^|[^a-zA-Z0-9-])${id}(?![a-zA-Z0-9-])`);
}

export function imageIsUsed(text, id) {
  return imageReferencePattern(id)?.test(String(text ?? '')) ?? false;
}

export function putImageAsset(assets, id, asset) {
  const alt = cleanImageAlt(asset?.alt);
  const data = asset?.data;
  if (!IMAGE_ID.test(id) || typeof data !== 'string' || data.length > IMAGE_MAX_CHARS || !DATA_URI.test(data)) {
    throw new Error('올릴 수 있는 사진이 아니거나 압축한 사진이 220KB를 넘어요.');
  }
  if (!alt) throw new Error('화면을 볼 수 없는 독자도 단서를 알 수 있게 사진 설명을 적어 주세요.');
  const candidate = { ...assets, [id]: { data, alt } };
  const { count, chars } = libraryUsage(candidate);
  if (count > IMAGE_LIBRARY_MAX_ITEMS) throw new Error('작품당 8장까지 넣을 수 있어요. 사용하지 않는 사진을 먼저 정리해 주세요.');
  if (chars > IMAGE_LIBRARY_MAX_CHARS) throw new Error('이 작품 사진을 합치면 1MB가 넘어요. 사용하지 않는 사진을 먼저 정리해 주세요.');
  return candidate;
}

export function newImageId(assets) {
  let n = 1;
  // 이전 원고나 백업을 다시 열었을 때 삭제한 번호와 재사용 사진이 섞이지 않도록 난수를 써요.
  while (true) {
    const suffix = globalThis.crypto?.randomUUID?.().slice(0, 8) ?? `${Date.now().toString(36)}-${n++}`;
    const id = `img-${suffix}`;
    if (!Object.hasOwn(assets, id)) return id;
  }
}

export function imageTag(effect, id, caption = '') {
  if (!IMAGE_ID.test(id) || !PHOTO_TREATMENTS.some((x) => x.tag === effect)) return '';
  const label = cleanImageAlt(caption).replaceAll('|', ' ');
  return `[사진: ${effect}] ${id}${label ? ` | ${label}` : ''}`;
}
