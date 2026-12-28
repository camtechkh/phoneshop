import crypto from 'crypto';
import { cookies } from 'next/headers';
import { q, q1 } from './db';
import { ALL_PERMS, DEFAULT_ROLE_PERMS } from './perm';

export const COOKIE = 'ps_session';
const secret = () => process.env.SESSION_SECRET || crypto.createHash('sha256').update(process.env.DATABASE_URL || process.env.POSTGRES_URL || 'phoneshop').digest('hex');

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `s1$${salt}$${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
}
export function verifyPassword(pw: string, stored: string) {
  const [v, salt, h] = String(stored).split('$');
  if (v !== 's1' || !salt || !h) return false;
  const a = Buffer.from(crypto.scryptSync(pw, salt, 32).toString('hex')), b = Buffer.from(h);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type SessionUser = { id: number; username: string; name: string; role: string; perms: string[]; must_change: boolean };

let rpCache: { t: number; v: Record<string, string[]> } | null = null;
export function clearAuthCache() { rpCache = null; userCache.clear(); }
export async function rolePerms(): Promise<Record<string, string[]>> {
  if (rpCache && Date.now() - rpCache.t < 20000) return rpCache.v;
  const r = await q1(`SELECT value FROM settings WHERE key='role_perms'`);
  let saved: Record<string, string[]> = {};
  try { saved = r ? JSON.parse(r.value) : {}; } catch { /* */ }
  const out: Record<string, string[]> = {};
  // ផ្លាស់ប្ដូរសិទ្ធិ v2: មុននេះអ្នកដែលមានសិទ្ធិលុប អាចកែបាន → ផ្ដល់សិទ្ធិកែ ម្ដង ហើយចាំជារៀងរហូត
  const migrate = r && !(saved as any)._v;
  for (const k of Object.keys(DEFAULT_ROLE_PERMS)) {
    let p = Array.isArray(saved[k]) ? saved[k].filter((x) => ALL_PERMS.includes(x)) : DEFAULT_ROLE_PERMS[k];
    if (migrate && Array.isArray(saved[k]) && p.includes('delete') && !p.includes('edit')) p = [...p, 'edit'];
    out[k] = p;
  }
  if (migrate) {
    await q(`UPDATE settings SET value=$1 WHERE key='role_perms'`, [JSON.stringify({ ...out, _v: ['2'] })]).catch(() => {});
  }
  out.admin = ALL_PERMS;
  rpCache = { t: Date.now(), v: out };
  return out;
}

const userCache = new Map<number, { t: number; u: any }>();
let adminChecked = false;
export async function ensureAdmin() {
  if (adminChecked) return;
  const c = await q1(`SELECT count(*)::int n FROM users`);
  if (!c || c.n === 0) {
    await q(`INSERT INTO users(username,name,pw_hash,role,must_change) VALUES('admin','អ្នកគ្រប់គ្រង',$1,'admin',true) ON CONFLICT DO NOTHING`, [hashPassword('admin')]);
  }
  adminChecked = true;
}
export function resetAdminCheck() { adminChecked = false; }

const sign = (id: number, exp: number, pw: string) => crypto.createHmac('sha256', secret()).update(`${id}.${exp}.${pw.slice(-24)}`).digest('hex');
export function makeToken(u: { id: number; pw_hash: string }) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 14;
  return `${u.id}.${exp}.${sign(u.id, exp, u.pw_hash)}`;
}
export function setSessionCookie(u: { id: number; pw_hash: string }) {
  cookies().set(COOKIE, makeToken(u), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 14 });
}

export async function currentUser(): Promise<SessionUser | null> {
  const t = cookies().get(COOKIE)?.value;
  if (!t) return null;
  const [ids, exps, sig] = t.split('.');
  const id = Number(ids), exp = Number(exps);
  if (!id || !exp || exp < Date.now() || !sig) return null;
  await ensureAdmin();
  let hit = userCache.get(id);
  if (!hit || Date.now() - hit.t > 15000) { hit = { t: Date.now(), u: await q1(`SELECT * FROM users WHERE id=$1`, [id]) }; userCache.set(id, hit); }
  const u = hit.u;
  if (!u || !u.active) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(id, exp, u.pw_hash));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const rp = await rolePerms();
  return { id: u.id, username: u.username, name: u.name, role: u.role, perms: u.role === 'admin' ? ALL_PERMS : rp[u.role] || [], must_change: u.must_change };
}
