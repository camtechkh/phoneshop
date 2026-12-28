import { NextResponse } from 'next/server';
import { REGISTRY } from '@/lib/rpc';
import { currentUser } from '@/lib/auth';
import { ADMIN_ONLY, actionModules, can, needsDelete, needsEdit } from '@/lib/perm';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'សំណើមិនត្រឹមត្រូវ' }, { status: 400 }); }
  const { action, arg } = body || {};
  try {
    const fn = REGISTRY[action];
    if (!fn) return NextResponse.json({ error: 'មិនស្គាល់សកម្មភាព ' + action }, { status: 404 });
    const open = action === 'auth.login' || action === 'auth.logout';
    const user = open ? null : await currentUser();
    if (!open) {
      if (action === 'auth.me') return NextResponse.json({ data: user });
      if (!user) return NextResponse.json({ error: 'សូមចូលប្រើជាមុន', code: 401 }, { status: 401 });
      if (!can(user.perms, actionModules(action, arg))) return NextResponse.json({ error: 'អ្នកគ្មានសិទ្ធិធ្វើសកម្មភាពនេះទេ', code: 403 }, { status: 403 });
      if (ADMIN_ONLY.has(action) && user.role !== 'admin') return NextResponse.json({ error: 'មានតែ Admin ទេដែលអាចធ្វើសកម្មភាពនេះ', code: 403 }, { status: 403 });
      if (needsEdit(action, arg) && !user.perms.includes('edit')) return NextResponse.json({ error: 'អ្នកគ្មានសិទ្ធិកែប្រែទិន្នន័យទេ', code: 403 }, { status: 403 });
      if (needsDelete(action) && !user.perms.includes('delete')) return NextResponse.json({ error: 'អ្នកគ្មានសិទ្ធិលុបទេ', code: 403 }, { status: 403 });
    }
    const out = await fn(arg ?? {}, user || undefined);
    return NextResponse.json({ data: out === undefined ? null : out });
  } catch (e: any) {
    const msg = e?.message || 'មានបញ្ហា';
    const friendly = /duplicate key/.test(msg) ? 'ទិន្នន័យស្ទួន (មានរួចហើយ)' : /violates foreign key/.test(msg) ? 'មិនអាចលុបបាន ព្រោះមានទិន្នន័យពាក់ព័ន្ធ' : msg;
    if (!/^[ក-៿]/.test(msg) && !/duplicate|violates/.test(msg)) console.error(action, e);
    return NextResponse.json({ error: friendly }, { status: 400 });
  }
}
