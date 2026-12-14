import { Pool, types, PoolClient } from 'pg';
import { SCHEMA_SQL } from './schema';

// dates as plain 'YYYY-MM-DD' strings, numerics as numbers
types.setTypeParser(1082, (v: string) => v);
types.setTypeParser(1700, (v: string) => parseFloat(v));
types.setTypeParser(20, (v: string) => parseInt(v, 10));

const g = globalThis as unknown as { __pool?: Pool; __ready?: Promise<void> };

export function dbUrl(): string {
  const e = process.env;
  const u = e.DATABASE_URL || e.POSTGRES_URL || e.POSTGRES_PRISMA_URL || e.DATABASE_URL_UNPOOLED || e.POSTGRES_URL_NON_POOLING || '';
  if (u) return u;
  const k = Object.keys(e).find((x) => /(DATABASE_URL|POSTGRES_URL)$/.test(x) && e[x]);
  return k ? String(e[k]) : '';
}

function makePool() {
  const url = dbUrl();
  if (!url) throw new Error('DATABASE_URL មិនទាន់កំណត់ (សូមដាក់ក្នុង Environment Variables ហើយ Redeploy)');
  const local = /localhost|127\.0\.0\.1/.test(url);
  return new Pool({
    connectionString: url,
    max: 10,
    keepAlive: true,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
}

export function pool(): Pool {
  if (!g.__pool) g.__pool = makePool();
  return g.__pool;
}

export async function ensureSchema() {
  if (!g.__ready) {
    g.__ready = (async () => {
      const c = await pool().connect();
      try {
        await c.query('BEGIN');
        try {
          await c.query('SELECT pg_advisory_xact_lock(7731)');
          await c.query(SCHEMA_SQL);
          await c.query('COMMIT');
        } catch (e) {
          await c.query('ROLLBACK').catch(() => {});
          throw e;
        }
      } finally {
        c.release();
      }
    })().catch((e) => {
      g.__ready = undefined;
      throw e;
    });
  }
  return g.__ready;
}

export type Q = { query: (text: string, params?: any[]) => Promise<{ rows: any[]; rowCount: number | null }> };

export async function q(text: string, params: any[] = []): Promise<any[]> {
  await ensureSchema();
  const r = await pool().query(text, params);
  return r.rows;
}

export async function q1(text: string, params: any[] = []): Promise<any | null> {
  const r = await q(text, params);
  return r[0] ?? null;
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function nextCode(c: Q, name: string, prefix: string, width: number): Promise<string> {
  const r = await c.query(
    `INSERT INTO counters(name,val) VALUES($1,1) ON CONFLICT(name) DO UPDATE SET val=counters.val+1 RETURNING val`,
    [name]
  );
  return prefix + String(r.rows[0].val).padStart(width, '0');
}
