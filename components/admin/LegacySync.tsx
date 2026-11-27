'use client';
import { useState } from 'react';
import { scanAction, importAction, finishAction } from '@/app/admin/legacy/actions';
import { LEGACY_SOURCES, type LegacyItem } from '@/lib/legacy-sync';

type Row = LegacyItem & { on: boolean; status?: string };
const key = (r: { page: string; idx: number }) => `${r.page}:${r.idx}`;

export default function LegacySync() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [pages, setPages] = useState(3);

  async function scan() {
    setBusy(true); setRows(null);
    const found: LegacyItem[] = []; const errs: string[] = [];
    for (const src of LEGACY_SOURCES) {
      setMsg(`옛 홈페이지 목록을 읽는 중… (${src.name})`);
      let r = await scanAction(pages, src.page);
      if (r.error) r = await scanAction(pages, src.page);   // 옛 서버가 가끔 응답하지 않아 한 번 더
      if (r.error) errs.push(`${src.name}: ${r.error}`); else found.push(...(r.items || []));
    }
    setBusy(false);
    found.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.idx - a.idx);
    setRows(found.map((it) => ({ ...it, on: true })));
    const head = found.length ? `새 홈페이지에 없는 글 ${found.length}건을 찾았습니다. 옮길 글을 고른 뒤 가져오기를 누르세요.` : '빠진 글이 없습니다.';
    setMsg(errs.length ? `${head} (읽지 못한 게시판 — 다시 눌러 주세요: ${errs.join(' / ')})` : head);
  }

  async function run() {
    if (!rows) return;
    const todo = rows.filter((r) => r.on && !r.status?.startsWith('완료'));
    setBusy(true);
    let ok = 0;
    for (const [i, r] of todo.entries()) {
      setMsg(`가져오는 중… (${i + 1}/${todo.length}) ${r.title}`);
      let res = await importAction(r.page, r.idx);
      if (res.error) res = await importAction(r.page, r.idx);   // 연결이 끊긴 경우 한 번 더
      const status = res.error ? `실패: ${res.error}` : res.skipped ? '완료(이미 있음)' : `완료 · 그림 ${res.images} · 첨부 ${res.files}`;
      if (!res.error) ok += 1;
      setRows((prev) => prev && prev.map((x) => (key(x) === key(r) ? { ...x, status } : x)));
    }
    await finishAction().catch(() => {});
    setBusy(false);
    setMsg(`${ok}/${todo.length}건을 옮겼습니다. 영문 번역은 관리자 화면이 자동으로 채웁니다.`);
  }

  const toggle = (r: Row) => setRows((prev) => prev && prev.map((x) => (key(x) === key(r) ? { ...x, on: !x.on } : x)));

  return (
    <div className="mt-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="text-[13px] text-sg-steel">게시판마다 앞에서
          <select value={pages} onChange={(e) => setPages(Number(e.target.value))} className="mx-1 border border-sg-line bg-white px-2 py-1" disabled={busy}>
            {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>쪽까지 확인
        </label>
        <button onClick={scan} disabled={busy} className="btn-ghost !px-4 !py-2 self-start">빠진 글 찾기</button>
        {rows && rows.length > 0 && <button onClick={run} disabled={busy} className="btn-primary !px-4 !py-2 self-start">선택한 글 가져오기</button>}
      </div>
      {msg && <p className="mt-4 text-[14px] break-keep">{msg}</p>}
      {rows && rows.length > 0 && (
        <ul className="mt-4 divide-y divide-sg-line border border-sg-line bg-white">
          {rows.map((r) => (
            <li key={key(r)} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 px-4 py-3 text-[14px]">
              <label className="flex items-start gap-3 flex-1 min-w-0">
                <input type="checkbox" checked={r.on} onChange={() => toggle(r)} disabled={busy} className="mt-1" />
                <span className="min-w-0">
                  <span className="text-[12px] text-sg-gray9 mr-2">{r.boardName} · {r.date}</span>
                  <a href={`http://chemeng.sogang.ac.kr/kor/sub/${r.page}.php?mode=view&idx=${r.idx}`} target="_blank" rel="noreferrer" className="break-keep hover:text-sg-cardinal">{r.title}</a>
                </span>
              </label>
              {r.status && <span className={`text-[12px] sm:shrink-0 ${r.status.startsWith('실패') ? 'text-sg-cardinal' : 'text-sg-steel'}`}>{r.status}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
