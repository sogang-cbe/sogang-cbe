// 임시 진단: 옛 홈페이지(chemeng.sogang.ac.kr)에 이 리전에서 접속되는지 확인한다. 확인 후 지운다.
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export const preferredRegion = 'iad1';
const urls = ['http://chemeng.sogang.ac.kr/kor/sub/05_04.php?pageNo=1', 'http://chemeng.sogang.ac.kr/bbs/down.php?download=1&idx=3351', 'http://115.68.52.229/kor/index.php'];
export async function GET() {
  const out: any[] = [];
  for (const u of urls) {
    const t = Date.now();
    try {
      const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      const b = await r.arrayBuffer();
      out.push({ u, status: r.status, bytes: b.byteLength, ms: Date.now() - t });
    } catch (e: any) { out.push({ u, error: e?.cause?.code || e?.cause?.message || e?.message, ms: Date.now() - t }); }
  }
  return Response.json({ region: process.env.VERCEL_REGION, out });
}
