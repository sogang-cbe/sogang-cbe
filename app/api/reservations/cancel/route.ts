import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { serviceClient } from '@/lib/vault';
import { notifyAdmin } from '@/lib/notify';
import { facilities } from '@/lib/nav';
import { escapeHtml as esc } from '@/lib/html';
import { allow, clientIp } from '@/lib/ratelimit';

/** 회의실 예약 취소(2026-12-07) — 예약할 때 적은 연락처가 맞으면 바로 취소(삭제)하고 학과사무실에 메일로 알린다.
 *  연락처는 공개 화면에 내려가지 않으므로 서버에서 service key로만 대조한다. */
const today = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const norm = (s: string) => {
  const t = String(s || '').trim().toLowerCase();
  const digits = t.replace(/\D/g, '');
  return t.includes('@') ? t.replace(/\s/g, '') : digits;   // 전화번호는 숫자만, 이메일은 소문자로 비교
};

export async function POST(req: Request) {
  if (!allow(`resv-cancel:${clientIp(req)}`, 8, 10 * 60 * 1000))
    return NextResponse.json({ error: '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.' }, { status: 429 });
  const b = await req.json().catch(() => ({}));
  const id = Number(b.id); const contact = String(b.contact || '');
  if (!id || !contact.trim()) return NextResponse.json({ error: '연락처를 입력해 주세요.' }, { status: 400 });

  const sb = serviceClient();
  const { data: r } = await sb.from('reservations').select('*').eq('id', id).maybeSingle();
  if (!r) return NextResponse.json({ error: '이미 취소되었거나 없는 예약입니다.' }, { status: 404 });
  if (r.date < today()) return NextResponse.json({ error: '지난 예약은 취소할 수 없습니다.' }, { status: 400 });
  const want = norm(r.contact); const got = norm(contact);
  if (!want || !got || want !== got)
    return NextResponse.json({ error: '예약할 때 적은 연락처와 다릅니다. 연락처가 기억나지 않으면 학과사무실(02-705-8474)로 문의해 주세요.' }, { status: 403 });

  const { error } = await sb.from('reservations').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidateTag('reservations'); revalidatePath('/ko/reservation'); revalidatePath('/en/reservation');

  const fac = facilities.find((f) => f.id === r.facility)?.ko || r.facility;
  const when = `${r.date} ${String(r.start_time).slice(0, 5)}~${String(r.end_time).slice(0, 5)}`;
  await notifyAdmin(`[화공생명공학과] 시설 예약 취소: ${fac} ${when}`,
    `<p>신청자가 홈페이지에서 예약을 취소했습니다.</p><table><tr><td>시설</td><td>${esc(fac)}</td></tr><tr><td>일시</td><td>${esc(when)}</td></tr><tr><td>신청자</td><td>${esc(r.user_name)}</td></tr><tr><td>연락처</td><td>${esc(r.contact)}</td></tr><tr><td>목적</td><td>${esc(r.purpose || '')}</td></tr><tr><td>상태</td><td>${r.status === 'approved' ? '승인 완료였음' : '승인 대기였음'}</td></tr></table>`).catch(() => {});
  return NextResponse.json({ ok: true });
}
