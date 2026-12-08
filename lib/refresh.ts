import { revalidatePath, revalidateTag } from 'next/cache';

/** 캐시 비우기 — 2026-12-08 개편.
 *  전에는 저장할 때마다 사이트 전체(글 4,700여 건 × 국·영문)를 비웠고, 그 뒤 방문자·검색로봇이 페이지마다 다시 만들게 해서
 *  Vercel 무료 한도(ISR Writes 200K/월, ISR Reads, Fast Origin Transfer)를 넘겨 사이트가 정지됐다.
 *  이제는 바뀐 것만 비운다. 사이트 전체 비우기(refreshSite)는 배너·메인 설정·관리자 「지금 새로고침」 버튼에만 쓴다. */
export const SITE_TAG = 'site';
const both = (p: string) => { revalidatePath(`/ko${p}`); revalidatePath(`/en${p}`); };

/** 사이트 전체 — 배너·메인 설정처럼 모든 페이지 머리말/홈에 걸리는 것을 바꿨을 때만 */
export function refreshSite() {
  revalidatePath('/', 'layout');
  revalidateTag(SITE_TAG);
}

/** 게시글 — 홈(최근 글·연구성과 줄), 그 게시판 목록, 그 글 하나만 */
export function refreshPosts(board?: string | null, id?: number | string | null) {
  revalidateTag('posts');                       // getPosts·getResearchStrip (홈, 게시판 목록)
  both('');                                     // 홈
  if (board) both(`/board/${board}`);
  if (board && id) both(`/board/${board}/${id}`);
}

/** 교수진 — 교수진 목록·명예/석학·연구실 표·해당 교수 페이지·홈 */
export function refreshFaculty(id?: number | string | null) {
  revalidateTag('faculty');
  ['', '/faculty', '/faculty/emeritus', '/faculty/chair', '/about/labs'].forEach(both);
  if (id) both(`/faculty/${id}`);
}

/** 고정 페이지 하나(관리자 「페이지」 편집) — key는 'about/forms' 같은 콘텐츠 키, url은 실제 주소 */
export function refreshPage(key: string) {
  const [sec, slug] = key.split('/');
  const url = sec === 'faculty' || sec === 'research' ? `/about/${slug}` : `/${sec}/${slug}`;
  both(url);
}

/** 회의실 예약 달력 */
export function refreshReservations() {
  revalidateTag('reservations');
  both('/reservation');
}
