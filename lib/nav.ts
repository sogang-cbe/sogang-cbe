import type { Locale } from './i18n';
export type NavItem = { id: string; ko: string; en: string; href: string; sub?: NavItem[] };
export const nav: NavItem[] = [
  { id: 'about', ko: '화공생명공학과', en: 'About', href: '/about/intro', sub: [
    { id: 'intro', ko: '학과소개', en: 'Introduction', href: '/about/intro' },
    { id: 'history', ko: '연혁', en: 'History', href: '/about/history' },
    { id: 'competency', ko: '전공능력', en: 'Program Outcomes', href: '/about/competency' },
    { id: 'location', ko: '오시는 길', en: 'Location', href: '/about/location' },
    { id: 'forms', ko: '학과 서식', en: 'Forms', href: '/about/forms' },   // 2026-12-03 학과사무실 요청(옛 「공문서」)
  ]},
  { id: 'faculty', ko: '구성원', en: 'People', href: '/faculty', sub: [
    { id: 'professors', ko: '교수진', en: 'Professors', href: '/faculty' },
    { id: 'emeritus', ko: '명예교수', en: 'Emeritus', href: '/faculty/emeritus' },
    { id: 'chair', ko: '석학교수', en: 'Distinguished Professor', href: '/faculty/chair' },
    { id: 'staff', ko: '행정실', en: 'Department Office', href: '/about/staff' },
  ]},
  { id: 'research', ko: '연구', en: 'Research', href: '/about/labs', sub: [
    { id: 'labs', ko: '연구실', en: 'Laboratories', href: '/about/labs' },
    { id: 'centers', ko: '연구센터', en: 'Research Centers', href: '/about/centers' },
    { id: 'results', ko: '연구성과', en: 'Research Highlights', href: '/board/research' },
  ]},
  { id: 'undergraduate', ko: '학부과정', en: 'Undergraduate', href: '/undergraduate/curriculum', sub: [
    { id: 'curriculum', ko: '교과과정', en: 'Curriculum', href: '/undergraduate/curriculum' },
    { id: 'courses', ko: '교과목 안내', en: 'Course Catalog', href: '/undergraduate/courses' },
    { id: 'rules', ko: '학사규정', en: 'Academic Regulations', href: '/undergraduate/rules' },
    { id: 'lab', ko: '학부실험', en: 'Undergraduate Labs', href: '/undergraduate/lab' },
    { id: 'calendar', ko: '학사일정', en: 'Academic Calendar', href: '/undergraduate/calendar' },
    { id: 'activities', ko: '학생활동', en: 'Student Activities', href: '/undergraduate/activities' },
  ]},
  { id: 'graduate', ko: '대학원과정', en: 'Graduate', href: '/graduate/admission', sub: [
    { id: 'admission', ko: '입학안내', en: 'Admission', href: '/graduate/admission' },
    { id: 'curriculum', ko: '교과과정', en: 'Curriculum', href: '/graduate/curriculum' },
    { id: 'rules', ko: '학사규정', en: 'Academic Regulations', href: '/graduate/rules' },
    { id: 'bk21', ko: 'BK21 교육연구팀', en: 'BK21 FOUR Program', href: 'http://bk21cheme.sogang.ac.kr' },   // 외부 사이트
  ]},
  { id: 'board', ko: '학과게시판', en: 'Board', href: '/board/academic', sub: [
    { id: 'academic', ko: '학사공지', en: 'Academic Notice', href: '/board/academic' },
    { id: 'scholarship', ko: '장학·취업', en: 'Scholarship & Careers', href: '/board/scholarship' },
    { id: 'seminar', ko: '세미나', en: 'Seminar', href: '/board/seminar' },
    { id: 'gallery', ko: '갤러리', en: 'Gallery', href: '/board/gallery' },
  ]},
  { id: 'facility', ko: '예약', en: 'Reservation', href: '/equipment', sub: [
    { id: 'equipment', ko: '공용장비', en: 'Shared Instruments', href: '/equipment' },
    { id: 'rooms', ko: '회의실', en: 'Meeting Rooms', href: '/reservation' },
  ]},
  { id: 'alumni', ko: '동문회', en: 'Alumni', href: '/alumni/intro', sub: [
    { id: 'intro', ko: '동문회 소개', en: 'About Alumni', href: '/alumni/intro' },
    { id: 'officers', ko: '임원 명단', en: 'Officers', href: '/alumni/officers' },
    { id: 'dues', ko: '회비 납부', en: 'Membership Dues', href: '/alumni/dues' },
  ]},
];
export const label = (item: { ko: string; en: string }, l: Locale) => (l === 'en' ? item.en : item.ko);
/** 외부 링크(BK21 등)는 로케일 접두어 없이 새 탭으로 연다. */
export const isExternal = (href: string) => href.startsWith('http');
export const boards = ['academic', 'scholarship', 'research', 'seminar', 'gallery', 'archive', 'grad_intro', 'internal'] as const;
/** Which nav section/sub a board belongs to (for hero + tabs). */
export const boardSection: Record<string, [string, string]> = {
  grad_intro: ['graduate', 'students'],
  research: ['research', 'results'],   // 연구성과는 '연구' 메뉴에만(2026-11-07 책임자: 학과게시판에서 뺌)
};
/** 게시판이 속한 메뉴(상단 이미지·탭). sec 인자는 예전 ?sec=research 주소 호환용으로만 남겨 두고 쓰지 않는다. */
export function boardHero(board: string, _sec?: string): [string, string] {
  return boardSection[board] || ['board', board];
}
/** 관리자 전용 게시판 — 메뉴에 노출하지 않고 주소로도 열지 않는다. 옛 교수게시판·학과회의록·공문서 92건의 보존처(internal),
 *  자료실(archive, 2026-11-07 책임자 결정으로 공개 메뉴에서 없앰 — 글은 관리자 화면에 그대로 남는다). */
export const adminOnlyBoards = ['internal', 'archive', 'grad_intro'] as const;
/** 로그인(구성원) 전용 게시판 — 지금은 없음(자료실을 닫으면서 비움). */
export const memberOnlyBoards: readonly string[] = [];
export type Board = (typeof boards)[number];
/** 예약 대상 시설 — 학과회의실(R521A), 소회의실(R403, 2026-12 추가). 공용장비는 별도 모듈(/equipment)에서 다룬다. */
export const facilities = [
  { id: 'meeting', ko: '학과회의실 (R521A)', en: 'Meeting room (R521A)' },
  { id: 'small', ko: '소회의실 (R403)', en: 'Small meeting room (R403)' },
];
/** 공용장비 예약을 공개 화면에서 열지 여부. false면 /equipment 에 「준비 중」 안내만 나온다(2026-12-01 책임자 결정).
 *  관리자 화면(/adm/equipment)은 그대로 쓸 수 있다. 준비가 끝나면 true로 바꾼다. */
export const equipmentOpen = false;

/** 기계과에서 물려받은 상수 — 화공과에서는 쓰지 않는다. 관련 화면 제거 후 함께 삭제한다. */
export const festivalCategories: { id: string; ko: string; en: string }[] = [];
export const urecaTerms: { id: string; ko: string; en: string }[] = [];
