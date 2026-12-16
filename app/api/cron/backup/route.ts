import { NextResponse } from 'next/server';
import { bkConfig, isDue, sendBackup } from '@/lib/svc/backup';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Vercel Cron ហៅរាល់ថ្ងៃ (vercel.json) · ផ្ញើតែពេលដល់កាលកំណត់ក្នុងការកំណត់
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') || '';
  const ua = req.headers.get('user-agent') || '';
  const ok = secret ? auth === `Bearer ${secret}` : ua.startsWith('vercel-cron/');
  if (!ok) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const c = await bkConfig();
    if (!isDue(c)) return NextResponse.json({ sent: false, reason: 'not due' });
    const r = await sendBackup('auto');
    return NextResponse.json({ sent: true, ...r });
  } catch (e: any) {
    return NextResponse.json({ sent: false, error: String(e?.message || e) }, { status: 500 });
  }
}
