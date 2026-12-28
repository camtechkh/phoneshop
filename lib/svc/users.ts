import crypto from 'crypto';
import { cookies } from 'next/headers';
import { q, q1 } from '../db';
import { COOKIE, SessionUser, clearAuthCache, currentUser, ensureAdmin, hashPassword, resetAdminCheck, rolePerms, setSessionCookie, verifyPassword } from '../auth';
import { ALL_PERMS, DEFAULT_ROLE_PERMS, ROLES } from '../perm';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const need = (v: any, m: string) => { if (!String(v ?? '').trim()) throw new Error(m); };

const _svc = {
  'auth.login': async (a: { username: string; password: string }) => {
    await ensureAdmin();
    const un = String(a.username || '').trim().toLowerCase();
    const u = await q1(`SELECT * FROM users WHERE lower(username)=$1`, [un]);
    if (!u || !u.active || !verifyPassword(String(a.password || ''), u.pw_hash)) { await sleep(700); throw new Error('ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ'); }
    await q(`UPDATE users SET last_login=now() WHERE id=$1`, [u.id]);
    setSessionCookie(u);
    return true;
  },
  'auth.logout': async () => { cookies().delete(COOKIE); return true; },
  'auth.me': async (_a: any, u?: SessionUser) => u || null,
  'auth.changePassword': async (a: { old: string; password: string }, u?: SessionUser) => {
    if (!u) throw new Error('សូមចូលប្រើជាមុន');
    const row = await q1(`SELECT * FROM users WHERE id=$1`, [u.id]);
    if (!verifyPassword(String(a.old || ''), row.pw_hash)) throw new Error('ពាក្យសម្ងាត់ចាស់មិនត្រឹមត្រូវ');
    if (String(a.password || '').length < 4) throw new Error('ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៤ តួ');
    const h = hashPassword(a.password);
    await q(`UPDATE users SET pw_hash=$2, must_change=false WHERE id=$1`, [u.id, h]);
    setSessionCookie({ id: u.id, pw_hash: h });
    return true;
  },

  'users.list': async () => q(`SELECT id,username,name,role,active,must_change,created_at::text,last_login::text FROM users ORDER BY id`),
  'users.save': async (a: any, me?: SessionUser) => {
    need(a.username, 'សូមបញ្ចូលឈ្មោះអ្នកប្រើ'); need(a.name, 'សូមបញ្ចូលឈ្មោះបង្ហាញ');
    const un = String(a.username).trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(un)) throw new Error('ឈ្មោះអ្នកប្រើ: អក្សរអង់គ្លេស/លេខ ៣-៣០ តួ (a-z 0-9 . _ -)');
    if (!ROLES.some((r) => r.k === a.role)) throw new Error('តួនាទីមិនត្រឹមត្រូវ');
    const active = a.active !== false;
    if (me && me.role !== 'admin' && a.role === 'admin') throw new Error('មានតែ Admin ទេដែលអាចបង្កើត ឬកំណត់គណនី Admin');
    if (a.id) {
      const old = await q1(`SELECT * FROM users WHERE id=$1`, [a.id]);
      if (!old) throw new Error('រកមិនឃើញអ្នកប្រើ');
      if (me && me.role !== 'admin' && old.role === 'admin') throw new Error('មានតែ Admin ទេដែលអាចកែគណនី Admin');
      if (old.role === 'admin' && (a.role !== 'admin' || !active)) {
        const n = await q1(`SELECT count(*)::int n FROM users WHERE role='admin' AND active AND id<>$1`, [a.id]);
        if (n.n === 0) throw new Error('ត្រូវមាន Admin យ៉ាងតិចម្នាក់ដែលកំពុងប្រើ');
      }
      if (me && me.id === old.id && !active) throw new Error('មិនអាចបិទគណនីខ្លួនឯងបានទេ');
      await q(`UPDATE users SET username=$2,name=$3,role=$4,active=$5 WHERE id=$1`, [a.id, un, a.name.trim(), a.role, active]);
      if (a.password) {
        if (String(a.password).length < 4) throw new Error('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៤ តួ');
        await q(`UPDATE users SET pw_hash=$2, must_change=$3 WHERE id=$1`, [a.id, hashPassword(a.password), !(me && me.id === old.id)]);
      }
    } else {
      if (String(a.password || '').length < 4) throw new Error('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៤ តួ');
      await q(`INSERT INTO users(username,name,pw_hash,role,active,must_change) VALUES($1,$2,$3,$4,$5,true)`, [un, a.name.trim(), hashPassword(a.password), a.role, active]);
    }
    return true;
  },
  'users.delete': async (a: { id: number }, me?: SessionUser) => {
    if (me && me.id === a.id) throw new Error('មិនអាចលុបគណនីខ្លួនឯងបានទេ');
    const u = await q1(`SELECT * FROM users WHERE id=$1`, [a.id]);
    if (u?.role === 'admin' && me && me.role !== 'admin') throw new Error('មានតែ Admin ទេដែលអាចលុបគណនី Admin');
    if (u?.role === 'admin') {
      const n = await q1(`SELECT count(*)::int n FROM users WHERE role='admin' AND active AND id<>$1`, [a.id]);
      if (n.n === 0) throw new Error('មិនអាចលុប Admin ចុងក្រោយបានទេ');
    }
    await q(`DELETE FROM users WHERE id=$1`, [a.id]);
    return true;
  },
  'roles.get': async () => rolePerms(),
  'roles.save': async (a: { role: string; perms: string[] }) => {
    if (a.role === 'admin' || !DEFAULT_ROLE_PERMS[a.role]) throw new Error('មិនអាចកែតួនាទីនេះបានទេ');
    const all = await rolePerms();
    all[a.role] = (a.perms || []).filter((p) => ALL_PERMS.includes(p));
    await q(`INSERT INTO settings(key,value) VALUES('role_perms',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, [JSON.stringify({ ...all, _v: ['2'] })]);
    return true;
  },
};

const MUT = new Set(['auth.changePassword', 'users.save', 'users.delete', 'roles.save']);
export const usersSvc: Record<string, (a: any, u?: SessionUser) => Promise<any>> = Object.fromEntries(
  Object.entries(_svc).map(([k, f]) => [k, MUT.has(k) ? async (a: any, u?: SessionUser) => { const r = await (f as any)(a, u); clearAuthCache(); return r; } : f]),
) as any;
void currentUser;
