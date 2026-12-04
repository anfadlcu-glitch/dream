/**
 * 인앱 브라우저(X·카톡·인스타 등 앱 안에서 열린 브라우저) 알아보기
 * 이런 곳에서는 로그인·저장이 막히는 경우가 있어서 "외부 브라우저로 열기"를 안내해요.
 */
const APPS = [
  ['X(트위터)', /Twitter|TwitterAndroid/i],
  ['카카오톡', /KAKAOTALK/i],
  ['인스타그램', /Instagram/i],
  ['페이스북', /FBAN|FBAV|FB_IAB/i],
  ['라인', /\bLine\//i],
  ['네이버', /NAVER\(inapp/i],
  ['디스코드', /Discord/i],
];

export function detectInApp(ua = '') {
  const os = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : 'other';
  for (const [name, pattern] of APPS) if (pattern.test(ua)) return { inApp: true, name, os };
  // 안드로이드 웹뷰 공통 표시 (; wv)
  if (os === 'android' && /; wv\)/.test(ua)) return { inApp: true, name: '앱', os };
  return { inApp: false, name: null, os };
}

/**
 * 외부 브라우저로 여는 주소 (가능한 경우만)
 *  - 카카오톡: kakaotalk://web/openExternal
 *  - 안드로이드: 크롬 intent
 *  - 아이폰: 자동으로 여는 방법이 없음 → null (메뉴에서 "Safari로 열기" 안내)
 */
export function externalOpenUrl(url, ua = '') {
  const info = detectInApp(ua);
  if (!info.inApp) return null;
  if (info.name === '카카오톡') return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  if (info.os === 'android') {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;end`;
  }
  return null;
}
