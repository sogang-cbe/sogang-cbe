import Link from '@/components/Link';
import PageHero from '@/components/PageHero';
import ReservationForm from '@/components/ReservationForm';
import ReservationCalendar from '@/components/ReservationCalendar';
import { getReservations } from '@/lib/data';
import { facilities } from '@/lib/nav';
import { T, type Locale } from '@/lib/i18n';
import { facultyNames, peopleEn } from '@/lib/names';
export const revalidate = 3600; // 신청(/api/reservations)·관리자 처리 때 즉시 갱신되므로 30초 → 1시간(2026-09-25 전송량 절감)

export default async function Reservation({ params, searchParams }: { params: { locale: Locale }; searchParams: { f?: string; y?: string; m?: string } }) {
  const l = params.locale; const ko = l === 'ko';
  // 기본 시설은 사용 빈도가 가장 높은 첫 항목(학과회의실)
  const facility = facilities.some((x) => x.id === searchParams.f) ? searchParams.f! : facilities[0].id;
  const now = new Date(Date.now() + 9 * 3600 * 1000); // KST 기준 (서버는 UTC)
  const yN = Number(searchParams.y); const mN = Number(searchParams.m); // 잘못된 값이면 이번 달로 (깨진 달력 방지)
  const y = Number.isInteger(yN) && yN >= 2000 && yN <= 2100 ? yN : now.getUTCFullYear();
  const m = Number.isInteger(mN) && mN >= 1 && mN <= 12 ? mN : now.getUTCMonth() + 1;
  // 달력은 고른 시설 하나만 보여 준다 — 위 버튼으로 학과회의실·소회의실(R403)을 바꾼다(2026-12-01 책임자 요청)
  const raw = await getReservations(facility, y, m);
  // 예약자 칸은 국문으로 입력된다("정헌재 교수님") → 영문 페이지에서는 교수는 공식 영문 이름, 학생 이름은 로마자로(일반 낱말은 그대로)
  const names = ko ? [] : await facultyNames();
  const rows = ko ? raw : (raw as any[]).map((r) => ({ ...r, user_name: peopleEn(names, r.user_name, 3) }));
  const fac = facilities.find((x) => x.id === facility)!;
  const prev = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }; const next = m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
  const todayStr = now.toISOString().slice(0, 10);
  const href = (yy: number, mm: number) => `/${l}/reservation?f=${facility}&y=${yy}&m=${mm}`;
  const monthLabel = ko ? `${y}년 ${m}월` : new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' });
  return (<>
    <PageHero locale={l} section="facility" current="rooms" narrow />
    <div className="container-narrow py-12">
      <div className="flex flex-wrap gap-2 mb-6">
        {facilities.map((f) => <Link key={f.id} href={`/${l}/reservation?f=${f.id}&y=${y}&m=${m}`} aria-current={f.id === facility ? 'page' : undefined} className={`px-4 py-2 text-[13px] border ${f.id === facility ? 'bg-sg-ink text-white border-sg-ink' : 'border-sg-line hover:border-sg-ink'}`}>{ko ? f.ko : f.en}</Link>)}
      </div>
      <div className="text-[13px] text-sg-steel mb-6 space-y-1 break-keep">
        <p>{ko ? '* 예약은 아래 신청 양식으로 요청하시거나 학과사무실(02-705-8474)로 문의해 주세요. 신청 즉시 캘린더에 「승인 대기」로 표시되어 겹치는 시간에는 신청할 수 없으며, 학과사무실 승인 후 확정으로 바뀝니다.' : '* Request a reservation with the form below or contact the department office (+82-2-705-8631). New requests appear on the calendar immediately as “pending”, overlapping requests are blocked, and slots are confirmed once approved.'}</p>
        <p>{ko ? '* 예약을 취소하려면 달력에서 해당 예약을 누르고, 신청할 때 적은 연락처(이메일 또는 전화)를 입력하세요. 취소하면 학과사무실에 자동으로 알려집니다.' : '* To cancel a booking, click it on the calendar and enter the contact (email or phone) you gave when booking. The department office is notified automatically.'}</p>
        <p>{ko ? '* 랩미팅처럼 같은 시간에 여러 날짜를 한 번에 예약(정기 예약)하거나 여러 건을 묶어 예약하려면 학과사무실(02-705-8474, chemeng@sogang.ac.kr)로 연락해 주세요.' : '* For recurring bookings (e.g. weekly lab meetings) or multiple bookings at once, please contact the department office (+82-2-705-8474, chemeng@sogang.ac.kr).'}</p>
      </div>
      <ReservationCalendar cancelable y={y} m={m} rows={rows as any} ko={ko} todayStr={todayStr}
        title={`${monthLabel} · ${ko ? fac.ko : fac.en}`}
        prevHref={href(prev.y, prev.m)} nextHref={href(next.y, next.m)} />
      <h2 className="h-section mt-14 mb-6">{T(l, 'reserve')}</h2>
      {/* key: 회의실 버튼을 바꿔 눌러도 양식이 새로 그려져 시설 칸이 고른 회의실로 맞춰진다 */}
      <ReservationForm key={facility} locale={l} facility={facility} />
    </div>
  </>);
}
