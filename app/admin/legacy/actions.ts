'use server';
import { createClient } from '@/lib/supabase-server';
import { serviceClient } from '@/lib/vault';
import { refreshPosts } from '@/lib/refresh';
import { scanLegacy, importLegacy, type LegacyItem } from '@/lib/legacy-sync';

async function admin() {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('unauthorized');
  const { data: ok } = await sb.rpc('is_admin');
  if (!ok) throw new Error('forbidden');
}

/** 옛 홈페이지에서 새 홈페이지에 없는 글 목록을 찾는다 */
export async function scanAction(pages: number, page: string): Promise<{ items?: LegacyItem[]; error?: string }> {
  try { await admin(); return { items: await scanLegacy(serviceClient(), Math.min(Math.max(pages || 3, 1), 10), page) }; }
  catch (e: any) { return { error: e?.message || String(e) }; }
}

/** 글 하나를 가져온다(한 번에 하나씩 — 서버 시간 제한 안에 끝나도록) */
export async function importAction(page: string, idx: number): Promise<{ id?: number; skipped?: boolean; images?: number; files?: number; error?: string }> {
  try { await admin(); return await importLegacy(serviceClient(), page, idx); }
  catch (e: any) { return { error: e?.message || String(e) }; }
}

export async function finishAction() { await admin(); refreshPosts(); }
