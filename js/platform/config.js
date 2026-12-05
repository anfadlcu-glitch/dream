/**
 * 사이트 설정
 *
 * SUPABASE_URL, SUPABASE_KEY는 '공개해도 되는' 값이에요. (publishable key)
 * 절대로 secret key(sb_secret_...)나 service_role 키를 여기에 넣지 마세요!
 */
export const SITE_NAME = '인터랙티브 노벨';
export const SUPABASE_URL = 'https://hfgnbuisjyfpkniythbo.supabase.co';
export const SUPABASE_KEY = 'sb_publishable__SjN-dHZup8F4gf-YdkwAg_nvV5guDs';

/**
 * 구글 로그인 클라이언트 ID (Google Cloud → 사용자 인증 정보 → OAuth 클라이언트 ID).
 * '공개해도 되는' 값이에요 (…apps.googleusercontent.com). 클라이언트 보안 비밀번호(Secret)는 절대 넣지 마세요!
 * 비어 있으면 구글 화면에 Supabase 주소가 뜨는 예전 방식으로 로그인해요. (README 6-3b)
 */
export const GOOGLE_CLIENT_ID = '';

/** 신고가 이 수 이상이면 자동 블라인드 (supabase/schema.sql의 숫자와 같아야 함) */
export const REPORT_BLIND_LIMIT = 5;
