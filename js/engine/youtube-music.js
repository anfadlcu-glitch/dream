// A manuscript can select a YouTube video, not the origin of an embedded frame.
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const FULL_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
export const YOUTUBE_MAX_SECOND = 86400;

export function youtubeVideoId(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  let url;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  let id;
  if (url.hostname === 'youtu.be') id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  else if (FULL_HOSTS.has(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  } else if (url.hostname === 'www.youtube-nocookie.com') {
    id = /^\/embed\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  return VIDEO_ID.test(id ?? '') ? id : null;
}

function second(value) {
  if (typeof value === 'string' && /^\d{1,5}$/.test(value.trim())) value = Number(value.trim());
  return Number.isSafeInteger(value) && value >= 0 && value <= YOUTUBE_MAX_SECOND ? value : null;
}

export function youtubeClip(rawUrl, rawStart, rawEnd) {
  const id = youtubeVideoId(rawUrl);
  const startSec = second(rawStart);
  const endSec = second(rawEnd);
  if (!id || startSec === null || endSec === null || endSec <= startSec) return null;
  const embed = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
  embed.search = new URLSearchParams({ start: String(startSec), end: String(endSec), autoplay: '1', playsinline: '1' });
  const watch = new URL('https://www.youtube.com/watch');
  watch.search = new URLSearchParams({ v: id, t: `${startSec}s` });
  return { id, startSec, endSec, embedUrl: embed.href, watchUrl: watch.href };
}
