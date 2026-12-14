import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { REGISTRY } from '@/lib/rpc';
import { isAuthed, currentPinHash, hashPin, signToken, COOKIE } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'សំណើមិនត្រឹមត្រូវ' }, { status: 400 }); }
  const { action, arg } = body || {};
  try {
    if (action === 'auth.login') {
      const h = await currentPinHash(true);
      if (!h) return NextResponse.json({ data: true });
      if (hashPin(String(arg?.pin ?? '')) !== h) return NextResponse.json({ error: 'PIN មិនត្រឹមត្រូវ' }, { status: 401 });
      cookies().set(COOKIE, signToken(h), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 });
      return NextResponse.json({ data: true });
    }
    if (action === 'auth.logout') {
      cookies().delete(COOKIE);
      return NextResponse.json({ data: true });
    }
    if (action === 'auth.status') {
      const h = await currentPinHash(true);
      return NextResponse.json({ data: { needPin: !!h, authed: await isAuthed() } });
    }
    if (!(await isAuthed())) return NextResponse.json({ error: 'សូមចូលប្រើដោយ PIN', code: 401 }, { status: 401 });
    const fn = REGISTRY[action];
    if (!fn) return NextResponse.json({ error: 'មិនស្គាល់សកម្មភាព ' + action }, { status: 404 });
    const out = await fn(arg ?? {});
    return NextResponse.json({ data: out === undefined ? null : out });
  } catch (e: any) {
    const msg = e?.message || 'មានបញ្ហា';
    const friendly = /duplicate key/.test(msg) ? 'ទិន្នន័យស្ទួន (មានរួចហើយ)' : /violates foreign key/.test(msg) ? 'មិនអាចលុបបាន ព្រោះមានទិន្នន័យពាក់ព័ន្ធ' : msg;
    if (!/^[ក-៿]/.test(msg) && !/duplicate|violates/.test(msg)) console.error(action, e);
    return NextResponse.json({ error: friendly }, { status: 400 });
  }
}
