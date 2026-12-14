import crypto from 'crypto';
import { cookies } from 'next/headers';
import { q1 } from './db';

export const COOKIE = 'ps_session';
const secret = () => process.env.SESSION_SECRET || crypto.createHash('sha256').update((process.env.DATABASE_URL || process.env.POSTGRES_URL || 'phoneshop')).digest('hex');

export function hashPin(pin: string) {
  return crypto.createHash('sha256').update('phoneshop:' + pin).digest('hex');
}
export function signToken(pinHash: string) {
  return crypto.createHmac('sha256', secret()).update('ok:' + pinHash).digest('hex');
}

let cache: { t: number; hash: string } | null = null;
export async function currentPinHash(force = false): Promise<string> {
  if (!force && cache && Date.now() - cache.t < 5000) return cache.hash;
  const r = await q1(`SELECT value FROM settings WHERE key='pin'`);
  cache = { t: Date.now(), hash: r?.value || '' };
  return cache.hash;
}
export function clearPinCache() { cache = null; }

export async function isAuthed(): Promise<boolean> {
  const h = await currentPinHash();
  if (!h) return true; // no PIN set = open
  const c = cookies().get(COOKIE)?.value;
  if (!c) return false;
  const a = Buffer.from(c), b = Buffer.from(signToken(h));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
