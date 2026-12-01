'use client';
import Link from '@/components/Link';
import Reveal from './Reveal';
import { useRef, useState, useEffect } from 'react';
import { fmtDate, type Post } from './PostCard';
import { t, T, type Locale } from '@/lib/i18n';
import { coverFor } from '@/lib/placeholder';
import { youtubeThumb } from '@/lib/html';

function Arrow({ dir, onClick, disabled }: { dir: 'l' | 'r'; onClick: () => void; disabled: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={dir === 'l' ? 'previous' : 'next'}
      className="w-11 h-11 grid place-items-center border border-sg-line bg-white text-sg-ink hover:bg-sg-cardinal hover:border-sg-cardinal hover:text-white disabled:opacity-30 disabled:hover:bg-white disabled:hover:text-sg-ink transition-colors">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{dir === 'l' ? <path d="M15 5l-7 7 7 7" /> : <path d="M9 5l7 7-7 7" />}</svg>
    </button>
  );
}

/** 공지 전용 컴팩트 리스트 — 카드 없이 제목 한 줄 + 날짜로 많은 공지를 한눈에 보여준다. */
function NoticeList({ locale, board, posts }: { locale: Locale; board: 'academic' | 'scholarship'; posts: Post[] }) {
  const ko = locale === 'ko';
  const meta: Record<string, { t: [string, string]; s: [string, string] }> = {
    academic: { t: ['학사공지', 'Academic Notice'], s: ['수강·교과목·졸업·학적 안내', 'Courses, graduation and records'] },
    scholarship: { t: ['장학·취업', 'Scholarships & Careers'], s: ['장학금·인턴·채용·행사 안내', 'Scholarships, internships and recruiting'] },
  };
  const m = meta[board];
  return (
    <div className="flex flex-col border border-sg-line bg-white">
      <div className="h-1.5 bg-sg-cardinal" />
      <div className="px-5 md:px-7 pt-5 md:pt-6 pb-4 flex items-end justify-between gap-3 border-b border-sg-line">
        <div>
          <h3 className="font-brand text-[1.5rem] md:text-[1.8rem] leading-none">{ko ? m.t[0] : m.t[1]}</h3>
          <p className="mt-2 text-[13.5px] text-sg-gray9 break-keep">{ko ? m.s[0] : m.s[1]}</p>
        </div>
        <Link href={`/${locale}/board/${board}`} className="shrink-0 inline-flex items-center gap-1 pb-0.5 text-[14px] font-semibold text-sg-gray11 hover:text-sg-cardinal whitespace-nowrap">{T(locale, 'more')} <span aria-hidden>+</span></Link>
      </div>
      {posts.length === 0 ? (
        <p className="flex-1 grid place-items-center py-14 text-[14px] text-sg-gray9">{T(locale, 'noPosts')}</p>
      ) : (
        <ul className="flex-1 px-2 md:px-3 py-2">
          {posts.slice(0, 8).map((p) => (
            <li key={p.id} className="border-b border-sg-mist last:border-0">
              <Link href={`/${locale}/board/${board}/${p.id}`} className="group flex items-center gap-3 px-3 md:px-4 py-[11px]">
                <span className="flex-1 min-w-0 truncate text-[15px] font-medium text-sg-ink group-hover:text-sg-cardinal transition-colors">{t(p, 'title', locale)}</span>
                <span className="shrink-0 text-[12.5px] text-sg-gray9 tabular-nums">{fmtDate(p.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ locale, board, posts, variant }: { locale: Locale; board: string; posts: Post[]; variant: 'text' | 'image' }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ start: true, end: false });
  const ko = locale === 'ko';
  const update = () => { const el = ref.current; if (!el) return; setPos({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 }); };
  useEffect(() => { update(); const el = ref.current; el?.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update); return () => { el?.removeEventListener('scroll', update); window.removeEventListener('resize', update); }; }, []);
  const step = (d: number) => { const el = ref.current; if (!el) return; const card = el.querySelector<HTMLElement>('[data-card]'); const w = card ? card.offsetWidth + 20 : 320; el.scrollBy({ left: d * w, behavior: 'smooth' }); };
  /* 연구성과 줄만 물 흐르듯 계속 옆으로 흐른다(2026-11-07 책임자: 5초마다 한 칸씩은 어색하다).
   * 카드를 두 번 이어 붙이고, 앞 묶음 너비만큼 흐르면 그만큼 되돌려 끊김 없이 돈다.
   * 마우스를 올리거나·포커스·터치 중이면 멈추고, 화살표를 누르면 잠시 쉰다. 움직임 줄이기·탭 숨김이면 멈춤. */
  const loop = board === 'research' && posts.length >= 2;
  const hold = useRef(0);
  useEffect(() => {
    if (!loop || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, last = 0, acc = -1;
    const SPEED = 55;   // px/초 (28 → 55, 2026-11-08 책임자: 너무 느리다)
    const tick = (t: number) => {
      const el = ref.current;
      const dt = last ? Math.min(t - last, 64) : 0; last = t;
      if (el && !document.hidden && Date.now() >= hold.current && !el.matches(':hover') && !el.contains(document.activeElement)) {
        if (acc < 0 || Math.abs(acc - el.scrollLeft) > 2) acc = el.scrollLeft;   // 화살표·손으로 옮긴 자리에서 이어 간다
        acc += (SPEED * dt) / 1000;
        const cards = el.querySelectorAll<HTMLElement>('[data-card]');
        const half = cards.length > posts.length ? cards[posts.length].offsetLeft - cards[0].offsetLeft : el.scrollWidth / 2;   // 앞 묶음 한 바퀴 너비(간격 포함)
        if (acc >= half) acc -= half;
        el.scrollLeft = acc;
      } else acc = -1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loop, posts.length]);
  const pause = (ms: number) => { hold.current = Date.now() + ms; };
  const titles: Record<string, [string, string]> = { research: ['연구성과', 'Research Highlights'], seminar: ['세미나', 'Seminars'] };
  const subs: Record<string, [string, string]> = { research: ['논문·수상·연구 소식', 'Papers, awards and research news'], seminar: ['학과 세미나와 초청 강연', 'Department seminars and invited talks'] };
  const title = titles[board] || [board, board];
  const sub = subs[board] || ['', ''];
  // 각 줄이 <Reveal> 로 한 겹 싸여 있어 first:/last: 가 늘 참이 된다(그래서 first:pt-0 이 모든 줄에 걸려 위 여백이 사라졌다).
  // 제목이 leading-none 이라 글자 윗선이 칸 끝에 바로 붙으므로 위 여백을 넉넉히(56px) 고정한다.
  return (
    <div className="pt-14 pb-10 border-b border-sg-line">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h3 className="font-brand text-[1.7rem] md:text-[2.1rem] leading-none">{ko ? title[0] : title[1]}</h3>
          <p className="mt-2 text-[14px] text-sg-gray9">{ko ? sub[0] : sub[1]}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/${locale}/board/${board}`} className="hidden sm:inline-flex items-center gap-1 mr-2 text-[14px] font-semibold text-sg-gray11 hover:text-sg-cardinal">{T(locale, 'more')} <span aria-hidden>+</span></Link>
          <Arrow dir="l" onClick={() => { pause(1500); step(-1); }} disabled={!loop && pos.start} /><Arrow dir="r" onClick={() => { pause(1500); step(1); }} disabled={!loop && pos.end} />
        </div>
      </div>
      {posts.length === 0 ? <p className="py-10 text-center text-sg-gray9 border border-dashed border-sg-line">{T(locale, 'noPosts')}</p> : (
        <div ref={ref} onTouchStart={() => pause(6000)} className={`flex gap-5 overflow-x-auto no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 ${loop ? '' : 'snap-x snap-mandatory'}`}>
          {(loop ? [...posts, ...posts] : posts).map((p, i) => {
            const dup = loop && i >= posts.length;
            const img = p.thumbnail_url || (p.images && p.images[0]?.url);
            const cover = img || youtubeThumb(p.video_url) || coverFor(board, t(p, 'title', locale), p.id);
            return (
              <Link key={`${p.id}-${i}`} data-card href={`/${locale}/board/${board}/${p.id}`} tabIndex={dup ? -1 : undefined} aria-hidden={dup || undefined} className="card group snap-start shrink-0 motion-reduce:[&[aria-hidden]]:hidden w-[78vw] sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)] flex flex-col overflow-hidden">
                {variant === 'image' ? (
                  <div className="aspect-[16/10] overflow-hidden bg-sg-mist"><img src={cover} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.06]" /></div>
                ) : (
                  <div className="h-2 bg-sg-cardinal group-hover:bg-sg-deep" />
                )}
                <div className="p-5 md:p-6 flex flex-col flex-1">
                  <h4 className={`font-bold leading-snug group-hover:text-sg-cardinal transition-colors ${variant === 'text' ? 'text-[17px] line-clamp-3' : 'text-[16px] line-clamp-2'}`}>{t(p, 'title', locale)}</h4>
                  {variant === 'text' && t(p, 'excerpt', locale) && <p className="mt-3 text-[14px] leading-relaxed text-sg-gray11 line-clamp-3">{t(p, 'excerpt', locale)}</p>}
                  {variant === 'image' && t(p, 'excerpt', locale) && <p className="mt-2 text-[13.5px] leading-relaxed text-sg-gray11 line-clamp-2">{t(p, 'excerpt', locale)}</p>}
                  <div className="mt-auto pt-4 flex items-center justify-between text-[13px] text-sg-gray9">
                    <span>{fmtDate(p.created_at)}</span><span className="text-sg-cardinal font-semibold opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </div>
                </div>
              </Link>
            );
          })}
          {/* 캐러셀 끝: 전체 목록으로 이어지는 더보기 카드 */}
          <Link data-card href={`/${locale}/board/${board}`} className="card group snap-start shrink-0 w-[78vw] sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)] grid place-items-center min-h-[220px] border-dashed">
            <span className="text-center">
              <span className="block text-3xl text-sg-gray5 group-hover:text-sg-cardinal transition-colors">→</span>
              <span className="mt-2 block font-semibold text-[15px] text-sg-gray11 group-hover:text-sg-cardinal">{ko ? '전체 보기' : 'View all'}</span>
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}

/** 연구성과 줄만 따로 — 홈에서 「화공생명공학과 소식」보다 먼저 보여 준다(2026-12-01 책임자 요청) */
export function ResearchRow({ locale, groups }: { locale: Locale; groups: Record<string, Post[]> }) {
  return <Reveal className="[&>div]:border-b-0 [&>div]:pt-0 [&>div]:pb-0"><Row locale={locale} board="research" posts={groups.research || []} variant="image" /></Reveal>;
}

export default function NewsRows({ locale, groups, withResearch = true }: { locale: Locale; groups: Record<string, Post[]>; withResearch?: boolean }) {
  return (
    <div>
      {/* 공지: 카드 대신 두 칼럼 제목 리스트 — 학사공지(왼쪽) / 장학·취업(오른쪽) */}
      <div className="pb-10 border-b border-sg-line">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
          <Reveal className="h-full"><NoticeList locale={locale} board="academic" posts={groups.academic || []} /></Reveal>
          <Reveal className="h-full" delay={100}><NoticeList locale={locale} board="scholarship" posts={groups.scholarship || []} /></Reveal>
        </div>
      </div>
      {withResearch && <Reveal><Row locale={locale} board="research" posts={groups.research || []} variant="image" /></Reveal>}
      <Reveal className="[&>div]:border-b-0"><Row locale={locale} board="seminar" posts={groups.seminar || []} variant="image" /></Reveal>
    </div>
  );
}
