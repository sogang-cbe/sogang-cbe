'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** 공개 달력의 예약 한 건 — 누르면 내용과 「예약 취소」 칸이 열린다(2026-12-07).
 *  예약할 때 적은 연락처를 넣어야 취소된다. */
export default function ReservationItem({ id, cls, label, purpose, past, ko }: { id: number; cls: string; label: React.ReactNode; purpose?: string | null; past: boolean; ko: boolean }) {
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function cancel() {
    if (!confirm(ko ? '이 예약을 취소할까요? 취소하면 되돌릴 수 없습니다.' : 'Cancel this booking? This cannot be undone.')) return;
    setBusy(true); setMsg('');
    const r = await fetch('/api/reservations/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, contact }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(j.error || (ko ? '취소하지 못했습니다.' : 'Could not cancel.')); return; }
    setMsg(ko ? '취소되었습니다.' : 'Cancelled.');
    setTimeout(() => { setOpen(false); router.refresh(); }, 600);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${cls} w-full text-left hover:text-sg-cardinal cursor-pointer`}>{label}</button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ backgroundColor: 'rgba(26,26,26,.45)' }} onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm bg-white border border-sg-line p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <p className="text-[15px] font-semibold break-keep">{label}</p>
            {purpose && <p className="mt-1 text-[13px] text-sg-gray11 break-keep">{purpose}</p>}
            {past ? (
              <p className="mt-4 text-[13px] text-sg-gray9">{ko ? '지난 예약은 취소할 수 없습니다.' : 'Past bookings cannot be cancelled.'}</p>
            ) : (
              <div className="mt-4">
                <label className="text-[13px]">{ko ? '예약 취소 — 신청할 때 적은 연락처' : 'Cancel — the contact you entered when booking'}
                  <input value={contact} onChange={(e) => setContact(e.target.value)} className="input mt-1" placeholder={ko ? '이메일 또는 전화' : 'Email or phone'} />
                </label>
                <div className="mt-3 flex flex-col sm:flex-row gap-2">
                  <button type="button" onClick={cancel} disabled={busy || !contact.trim()} className="btn-primary !px-4 !py-2">{busy ? '…' : ko ? '예약 취소' : 'Cancel booking'}</button>
                  <button type="button" onClick={() => setOpen(false)} className="btn-ghost !px-4 !py-2">{ko ? '닫기' : 'Close'}</button>
                </div>
              </div>
            )}
            {msg && <p className="mt-3 text-[13px] text-sg-cardinal break-keep">{msg}</p>}
          </div>
        </div>
      )}
    </>
  );
}
