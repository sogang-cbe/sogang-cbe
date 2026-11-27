import type { SupabaseClient } from '@supabase/supabase-js';

/** 옛 홈페이지(chemeng.sogang.ac.kr)에 9월 백업 이후 올라온 글을 새 홈페이지로 가져온다(2026-11).
 *  도메인을 새 홈페이지로 옮기기 전까지만 쓸 수 있다 — 옮긴 뒤에는 옛 주소가 새 홈페이지를 가리킨다.
 *  글 식별자는 처음 이관 때와 같은 legacy_id('cbe:<게시판코드>:<idx>')를 쓰므로 두 번 들어가지 않는다. */
export const OLD_SITE = 'http://chemeng.sogang.ac.kr';

/** 공개 게시판만. 학과 교수 전용(05_03)·공문서(05_06)·재학생 소개(08_02)는 옮기지 않는다. */
export const LEGACY_SOURCES = [
  { page: '05_01', code: 'bbs04', board: 'research', name: '연구 및 학술 활동' },
  { page: '05_02', code: 'bbs05', board: 'seminar', name: '세미나' },
  { page: '05_04', code: 'bbs07', board: 'academic', name: '학사' },
  { page: '05_05', code: 'bbs08', board: 'scholarship', name: '취업/장학' },
  { page: '06_03', code: 'bbs10', board: 'gallery', name: '갤러리' },
] as const;
export type LegacySource = (typeof LEGACY_SOURCES)[number];

export type LegacyItem = { page: string; idx: number; board: string; boardName: string; title: string; date: string };

const decode = (s: string) =>
  s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const text = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 해외(Vercel)에서 옛 서버로 가는 요청은 가끔 응답 없이 멈춘다(2026-11-27 진단: 정상은 1초 안팎).
 *  그래서 짧게 끊고 여러 번 다시 시도한다 */
/** 2026-11-27 옛 서버에서 맥으로 받아 둔 사본(public/legacy-snapshot). 해외에서 옛 서버 접속이 끊길 때 쓴다 */
const SNAP_BASE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || 'sogang-cbe.vercel.app'}/legacy-snapshot/`;
const snapKey = (url: string) => url.replace(OLD_SITE, '').replace(/[^A-Za-z0-9]/g, '_');
async function snapshot(url: string): Promise<Response | null> {
  try {
    const r = await fetch(SNAP_BASE + snapKey(url), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return r.ok ? r : null;
  } catch { return null; }
}

async function grab(url: string): Promise<Response> {
  const isList = /pageNo=/.test(url);
  // 글·첨부는 바뀌지 않으니 사본부터, 목록은 새 글이 있을 수 있으니 옛 서버부터 본다
  if (!isList) { const s = await snapshot(url); if (s) return s; }
  let last: any;
  for (let i = 0; i < (isList ? 2 : 5); i++) {
    try {
      return await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(i < 3 ? 6000 : 9000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
          Referer: `${OLD_SITE}/kor/index.php`, Accept: '*/*', Connection: 'close',
        },
      });
    } catch (e: any) { last = e; await new Promise((r) => setTimeout(r, 300)); }
  }
  if (isList) { const s = await snapshot(url); if (s) return s; }
  const c = last?.cause;
  throw new Error(`옛 홈페이지 연결 실패(${c?.code || c?.message || last?.message || 'fetch failed'}): ${url.replace(OLD_SITE, '')}`);
}

async function get(url: string): Promise<string> {
  const r = await grab(url);
  if (!r.ok) throw new Error(`옛 홈페이지 응답 ${r.status}: ${url}`);
  return r.text();
}

/** 목록 한 쪽에서 글 번호·제목·날짜를 읽는다 */
function parseList(html: string, src: LegacySource): LegacyItem[] {
  const out: LegacyItem[] = [];
  for (const m of html.matchAll(/<tr[\s\S]*?<\/tr>/g)) {
    const row = m[0];
    const idx = row.match(/mode=view&(?:amp;)?idx=(\d+)/);
    if (!idx) continue;
    const a = row.match(/<a[^>]*idx=\d+[^>]*>([\s\S]*?)<\/a>/);
    const date = row.match(/(20\d\d-\d\d-\d\d)/);
    out.push({ page: src.page, idx: Number(idx[1]), board: src.board, boardName: src.name, title: text(a ? a[1] : row), date: date ? date[1] : '' });
  }
  // 갤러리처럼 표가 아닌 목록
  if (!out.length) {
    for (const m of html.matchAll(/<a[^>]*href="[^"]*mode=view&(?:amp;)?idx=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
      const t = text(m[2]);
      if (!t || out.some((o) => o.idx === Number(m[1]))) continue;
      const date = m[2].match(/(20\d\d[-.]\d\d[-.]\d\d)/);
      out.push({ page: src.page, idx: Number(m[1]), board: src.board, boardName: src.name, title: t.replace(/20\d\d[-.]\d\d[-.]\d\d/, '').replace(/\s*\|[^|]*$/, '').trim(), date: date ? date[1].replace(/\./g, '-') : '' });
    }
  }
  return out;
}

/** 새 홈페이지에 아직 없는 옛 글을 찾는다. pages: 게시판마다 앞에서부터 몇 쪽까지 볼지 */
export async function scanLegacy(sb: SupabaseClient, pages = 3, only?: string): Promise<LegacyItem[]> {
  const missing: LegacyItem[] = [];
  for (const src of LEGACY_SOURCES) {
    if (only && src.page !== only) continue;
    const seen = new Map<number, LegacyItem>();
    for (let p = 1; p <= pages; p++) {
      const items = parseList(await get(`${OLD_SITE}/kor/sub/${src.page}.php?pageNo=${p}`), src);
      items.forEach((it) => { if (!seen.has(it.idx)) seen.set(it.idx, it); });
    }
    const list = [...seen.values()];
    if (!list.length) continue;
    const ids = list.map((it) => `cbe:${src.code}:${it.idx}`);
    const { data: have } = await sb.from('posts').select('legacy_id').in('legacy_id', ids);
    const haveIds = new Set((have || []).map((r: any) => r.legacy_id));
    // 같은 제목의 글이 새 홈페이지에 이미 있으면(직접 올렸거나 옛 사이트에 두 번 올라간 글) 건너뛴다
    const dates = list.map((it) => it.date).filter(Boolean).sort();
    const since = dates[0] ? `${dates[0]}T00:00:00+09:00` : '2026-01-01';
    const { data: recent } = await sb.from('posts').select('title_ko').eq('board', src.board).gte('created_at', since);
    const titles = new Set((recent || []).map((r: any) => norm(r.title_ko || '')));
    const picked = new Set<string>();
    for (const it of list.sort((a, b) => b.idx - a.idx)) {
      if (haveIds.has(`cbe:${src.code}:${it.idx}`)) continue;
      const key = norm(it.title);
      if (titles.has(key) || picked.has(key)) continue;
      picked.add(key);
      missing.push(it);
    }
  }
  return missing.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.idx - a.idx);
}

const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp' };

/** 옛 글 하나를 가져와 새 홈페이지에 넣는다. 본문 속 그림과 첨부파일은 새 저장소로 옮긴다 */
export async function importLegacy(sb: SupabaseClient, page: string, idx: number) {
  const src = LEGACY_SOURCES.find((s) => s.page === page);
  if (!src) throw new Error('옮기지 않는 게시판입니다.');
  const legacyId = `cbe:${src.code}:${idx}`;
  const { data: dup } = await sb.from('posts').select('id').eq('legacy_id', legacyId).maybeSingle();
  if (dup) return { id: dup.id as number, skipped: true };

  const html = await get(`${OLD_SITE}/kor/sub/${page}.php?mode=view&idx=${idx}`);
  const title = text((html.match(/<span class="tit">([\s\S]*?)<\/span>/) || [])[1] || '');
  if (!title) throw new Error(`글을 읽지 못했습니다 (${page} #${idx})`);
  const date = (html.match(/<span class="date">\s*(20\d\d-\d\d-\d\d)/) || [])[1] || '';
  const author = text((html.match(/<dt>작성자 :<\/dt>\s*<dd>([\s\S]*?)<\/dd>/) || [])[1] || '') || '화공생명공학과';
  let body = (html.match(/id="b_content">([\s\S]*?)<\/div>\s*<\/div>\s*<div class="paging">/) || [])[1] || '';
  body = body.trim();

  const prefix = `posts/legacy/${src.code}-${idx}`;
  const upload = async (path: string, data: ArrayBuffer | Buffer, type: string) => {
    const { error } = await sb.storage.from('media').upload(path, data, { upsert: true, contentType: type || 'application/octet-stream' });
    if (error) throw new Error(`파일 저장 실패: ${error.message}`);
    return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
  };

  // 1) 본문에 박혀 있는 그림(data:image/…;base64)과 옛 서버의 그림을 새 저장소로
  const images: { url: string }[] = [];
  let n = 0;
  const srcs = [...body.matchAll(/<img[^>]+src="([^"]+)"/gi)].map((m) => m[1]);
  for (const s of srcs) {
    n += 1;
    let url = '';
    const b64 = s.match(/^data:(image\/[\w+.-]+);base64,([\s\S]+)$/i);
    if (b64) {
      const type = b64[1].toLowerCase();
      url = await upload(`${prefix}/img${n}.${EXT[type] || 'png'}`, Buffer.from(b64[2].replace(/\s/g, ''), 'base64'), type);
    } else if (/^(https?:)?\/\/(www\.)?chemeng\.sogang\.ac\.kr\//i.test(s) || s.startsWith('/')) {
      const abs = s.startsWith('/') && !s.startsWith('//') ? `${OLD_SITE}${s}` : s.replace(/^(https?:)?\/\//, 'http://');
      const r = await grab(abs);
      if (!r.ok) continue;
      let type = (r.headers.get('content-type') || '').split(';')[0];
      if (!type.startsWith('image/')) { const e = (abs.split('?')[0].split('.').pop() || '').toLowerCase(); type = e === 'png' ? 'image/png' : e === 'gif' ? 'image/gif' : e === 'webp' ? 'image/webp' : 'image/jpeg'; }
      url = await upload(`${prefix}/img${n}.${EXT[type] || (abs.split('.').pop() || 'jpg').toLowerCase().slice(0, 4)}`, await r.arrayBuffer(), type);
    } else continue;
    body = body.split(s).join(url);
    images.push({ url });
  }
  // 옛 편집기의 글꼴 지정은 새 사이트 글꼴과 섞이지 않게 뺀다
  body = body.replace(/font-family:[^;"]*;?/gi, '').replace(/<font face="[^"]*">/gi, '<font>').replace(/ style=""/g, '');

  // 2) 첨부파일
  const attachments: { name: string; url: string; size: number }[] = [];
  const area = html.slice(html.indexOf('board_view'), html.indexOf('btn_area'));
  const links = [...area.matchAll(/href="[^"]*down\.php\?download=(\d+)&(?:amp;)?idx=\d+"[^>]*>([\s\S]*?)<\/a>/g)];
  for (const [, no, label] of links) {
    const name = text(label) || `첨부${no}`;
    const r = await grab(`${OLD_SITE}/bbs/down.php?download=${no}&idx=${idx}`);
    if (!r.ok) continue;
    const buf = await r.arrayBuffer();
    if (!buf.byteLength) continue;
    const ext = (name.match(/\.([A-Za-z0-9]{1,5})$/) || [])[1]?.toLowerCase() || 'bin';
    const type = (r.headers.get('content-type') || '').split(';')[0];
    const url = await upload(`${prefix}/file${no}.${ext}`, buf, type);
    attachments.push({ name, url, size: buf.byteLength });
  }

  const excerpt = text(body).slice(0, 180);
  const row: any = {
    board: src.board, title_ko: title, content_ko: body, excerpt_ko: excerpt, author,
    thumbnail_url: images[0]?.url || null, images: src.board === 'gallery' ? images : [], attachments,
    published: true, legacy_id: legacyId,
    created_at: date ? `${date}T09:00:00+09:00` : new Date().toISOString(),
  };
  const { data, error } = await sb.from('posts').insert(row).select('id').single();
  if (error) throw new Error(error.message);
  return { id: data.id as number, skipped: false, images: images.length, files: attachments.length };
}
