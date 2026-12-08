import { unstable_cache } from 'next/cache';
import { createPublicClient } from './supabase-server';
import type { Post } from '@/components/PostCard';
import { safeQuery } from './search';

/** 조회 오류는 삼키지 않고 던진다 — ISR 재생성이 실패해야 직전 정상 페이지가 유지된다.
 *  (조용히 빈 배열을 돌려주면 일시적 DB 장애 때 '빈 홈 화면'이 캐시로 굳는다) */
const safe = async <T,>(fn: () => Promise<{ data: T | null; error: any }>, fallback: T): Promise<T> => {
  const { data, error } = await fn();
  if (error) { console.error(error.message); throw new Error(error.message); }
  return data ?? fallback;
};

const homeBoards = ['academic', 'scholarship', 'research', 'seminar'] as const;

export async function getHomeData() {
  const sb = createPublicClient();
  // 게시판별로 따로 조회한다 — 합쳐서 최신순으로 자르면 글이 많은 게시판(학사공지)이 다른 줄(세미나)을 밀어낸다
  const [postsByBoard, gallery, banners, settings] = await Promise.all([
    Promise.all(homeBoards.map((b) => safe<Post[]>(() => sb.from('posts').select('id,board,title_ko,title_en,excerpt_ko,excerpt_en,thumbnail_url,images,video_url,created_at')
      .eq('board', b).eq('published', true).eq('show_on_home', true)
      .order('created_at', { ascending: false }).limit(24) as any, []))),
    safe<Post[]>(() => sb.from('posts').select('id,board,title_ko,title_en,thumbnail_url,images,created_at').eq('board', 'gallery').eq('published', true).order('created_at', { ascending: false }).limit(8) as any, []),
    safe<any[]>(() => sb.from('banners').select('*').eq('visible', true).order('sort_order') as any, []),
    safe<any>(() => sb.from('site_settings').select('value').eq('key', 'home').maybeSingle() as any, null),
  ]);
  const n = settings?.value?.news_count ?? 8;
  const groups: Record<string, Post[]> = Object.fromEntries(homeBoards.map((b, i) => [b, (postsByBoard[i] || []).slice(0, n)]));
  return { groups, gallery, banners, settings: settings?.value ?? {} };
}

async function getPostsRaw(board: string, page = 1, per = 15, q = '') {
  const sb = createPublicClient();
  let query = sb.from('posts').select('id,board,title_ko,title_en,excerpt_ko,excerpt_en,thumbnail_url,images,created_at,view_count,author,attachments,video_url,term,members,advisor,category,category_en,sort_order', { count: 'exact' })
    .eq('board', board).eq('published', true);
  const qs = safeQuery(q);
  if (qs) query = query.or(`title_ko.ilike.%${qs}%,title_en.ilike.%${qs}%,content_ko.ilike.%${qs}%,content_en.ilike.%${qs}%,members.ilike.%${qs}%`);
  const from = (page - 1) * per;
  const { data, count, error } = await query.order('created_at', { ascending: false }).range(from, from + per - 1);
  if (error) {
    if (error.code === 'PGRST103') return { posts: [] as Post[], total: 0 }; // 범위를 벗어난 페이지 번호 → 빈 목록
    console.error(error.message); throw new Error(error.message);
  }
  return { posts: (data || []) as Post[], total: count || 0 };
}
/** 게시판 목록은 ?page=·?q= 때문에 요청마다 새로 그려지므로 조회 결과를 10분 캐시한다(저장 시 refreshSite로 즉시 비움).
 *  2026-09-25: 페이지·조회 캐시가 없어 방문마다 DB를 읽던 것이 Supabase 전송량(무료 5GB의 67%)의 주원인이었다. */
export const getPosts = unstable_cache(getPostsRaw, ['getPosts'], { revalidate: 600, tags: ['site', 'posts'] });
/** 연구성과 게시판 위 「최근 연구성과」 띠 — 최근 3개월, 대표 그림이 있는 글(2026-11-07). 목록과 같은 10분 캐시·저장 시 즉시 비움 */
async function getResearchStripRaw(n = 14) {
  const sb = createPublicClient();
  const since = new Date(Date.now() - 92 * 864e5).toISOString().slice(0, 10);   // 최근 3개월(2026-11-07 책임자)
  const { data } = await sb.from('posts').select('id,title_ko,title_en,thumbnail_url,images,created_at')
    .eq('board', 'research').eq('published', true).gte('created_at', since).order('created_at', { ascending: false }).limit(40);
  return ((data || []) as any[])
    .map((p) => ({ id: p.id as number, title_ko: p.title_ko as string, title_en: p.title_en as string | null, created_at: p.created_at as string, img: (p.thumbnail_url || p.images?.[0]?.url || '') as string }))
    .filter((p) => p.img).slice(0, n);
}
export const getResearchStrip = unstable_cache(getResearchStripRaw, ['getResearchStrip'], { revalidate: 600, tags: ['site', 'posts'] });
/** 게시글 상세 — 보는 언어의 본문만 읽는다(두 언어 본문을 다 읽던 것의 약 절반, 2026-09-25 Supabase 전송량 절감).
 *  영문 페이지는 영문 본문이 비었을 때만 국문 본문을 한 번 더 읽는다(번역 없음 안내·국문 대체 표시용). */
const POST_COLS = 'id,board,title_ko,title_en,excerpt_ko,excerpt_en,thumbnail_url,images,attachments,created_at,view_count,author,video_url,term,members,advisor,category,category_en,sort_order,published';
export async function getPost(id: number, locale: 'ko' | 'en' = 'ko') {
  const sb = createPublicClient();
  const { data } = await sb.from('posts').select(`${POST_COLS},content_${locale}`).eq('id', id).eq('published', true).single();
  if (data && locale === 'en' && !(data as any).content_en) {
    const { data: ko } = await sb.from('posts').select('content_ko').eq('id', id).single();
    (data as any).content_ko = ko?.content_ko ?? null;
  }
  return data as Post | null;
}
export async function getAdjacent(board: string, id: number, created: string) {
  const sb = createPublicClient();
  // created_at이 같은 글(자정 날짜만 있는 legacy 글 다수)은 id로 순서를 가른다 — 동률 글이 이전/다음에서 빠지지 않게
  const [{ data: prev }, { data: next }] = await Promise.all([
    sb.from('posts').select('id,title_ko,title_en').eq('board', board).eq('published', true)
      .or(`created_at.lt."${created}",and(created_at.eq."${created}",id.lt.${id})`)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(1),
    sb.from('posts').select('id,title_ko,title_en').eq('board', board).eq('published', true)
      .or(`created_at.gt."${created}",and(created_at.eq."${created}",id.gt.${id})`)
      .order('created_at', { ascending: true }).order('id', { ascending: true }).limit(1),
  ]);
  return { prev: prev?.[0] || null, next: next?.[0] || null };
}
export const getFaculty = unstable_cache(getFacultyRaw, ['getFaculty'], { revalidate: 3600, tags: ['site', 'faculty'] });
async function getFacultyRaw(emeritus = false) {
  const sb = createPublicClient();
  let query = sb.from('faculty').select('*').eq('is_emeritus', emeritus).eq('published', true);
  // 석좌교수(field='chair')는 전임교수 목록에서 제외하고 전용 페이지에서만 노출한다.
  if (!emeritus) query = query.or('field.is.null,field.neq.chair');
  const { data } = await query.order('sort_order');
  return data || [];
}
/** 석좌교수(Chair Professor) 목록 — field='chair'로 구분한다. */
export async function getChair() {
  const sb = createPublicClient();
  const { data } = await sb.from('faculty').select('*').eq('field', 'chair').eq('published', true).order('sort_order');
  return data || [];
}
export async function getFacultyOne(id: number) {
  const sb = createPublicClient(); const { data } = await sb.from('faculty').select('*').eq('id', id).single(); return data;
}
export async function getPage(slug: string) {
  const sb = createPublicClient(); const { data } = await sb.from('pages').select('*').eq('slug', slug).maybeSingle(); return data;
}
export const getReservations = unstable_cache(getReservationsRaw, ['getReservations'], { revalidate: 3600, tags: ['site', 'reservations'] });
async function getReservationsRaw(facility: string, year: number, month: number) {
  const sb = createPublicClient();
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const endD = new Date(year, month, 0).getDate();
  const end = `${year}-${String(month).padStart(2, '0')}-${endD}`;
  // 달력 표시에 필요한 컬럼만 — 연락처(contact)·소속(affiliation)은 개인정보라 공개 경로에서 조회하지 않는다 (schema_v8의 컬럼 grant와 세트)
  const { data } = await sb.from('reservations').select('id,facility,date,start_time,end_time,user_name,purpose,status').eq('facility', facility).gte('date', start).lte('date', end).neq('status', 'rejected').order('date').order('start_time');
  return data || [];
}

/** 전임교수 중 연구실이 등록된 수 — '18개 연구실' 같은 문구를 DB와 연동하기 위해 사용합니다. */
/** 전임교수 수 — 홈 '학과 한눈에' 숫자. 석학·명예·행정실은 빼고 센다. */
export async function getFacultyCount() {
  const sb = createPublicClient();
  const { count } = await sb.from('faculty').select('id', { count: 'exact', head: true })
    .eq('is_emeritus', false).eq('published', true).or('field.is.null,field.neq.chair');
  return count || 0;
}
export async function getLabCount() {
  const sb = createPublicClient();
  const { count } = await sb.from('faculty').select('id', { count: 'exact', head: true }).eq('is_emeritus', false).eq('published', true).not('lab_ko', 'is', null).or('field.is.null,field.neq.chair');
  return count || 0;
}
