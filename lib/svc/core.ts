import { q, q1, tx } from '../db';
import { hashPin, signToken, clearPinCache, currentPinHash } from '../auth';
import { cookies } from 'next/headers';
import { COOKIE } from '../auth';

export const DEFAULT_LISTS: Record<string, string[]> = {
  category: ['ទូរស័ព្ទ', 'ថេប្លេត', 'កាស និងស្ព្រីកឺ', 'ឆ្នាំងសាក និងខ្សែ', 'ស្រោម និងកញ្ចក់', 'Power Bank', 'ឧបករណ៍ផ្សេងៗ', 'គ្រឿងបន្លាស់'],
  brand: ['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Vivo', 'Realme', 'Huawei', 'Honor', 'Infinix', 'Tecno', 'Anker', 'Baseus', 'Hoco', 'Remax', 'ទូទៅ'],
  unit: ['គ្រឿង', 'ដុំ', 'ឈុត', 'ប្រអប់', 'សន្លឹក'],
  exp_cat: ['ឈ្នួលហាង', 'ប្រាក់ខែបុគ្គលិក', 'ទឹកភ្លើង', 'អ៊ីនធឺណិត', 'ដឹកជញ្ជូន', 'ផ្សព្វផ្សាយ', 'ទិញសម្ភារៈ', 'ចំណាយផ្សេងៗ'],
  inc_cat: ['បង់រំលោះ', 'ជួសជុល', 'លក់គ្រឿងបន្លាស់', 'ប្រាក់កក់', 'ចំណូលផ្សេងៗ'],
  pay_method: ['សាច់ប្រាក់', 'ABA', 'Wing', 'ACLEDA', 'ធនាគារ'],
  position: ['អ្នកគ្រប់គ្រង', 'អ្នកលក់', 'ជាងជួសជុល', 'អ្នកស្តុក', 'គណនេយ្យ'],
  repair_status: ['កំពុងជួសជុល', 'រង់ចាំគ្រឿងបន្លាស់', 'ជួសជុលរួច', 'ប្រគល់ហើយ', 'បោះបង់'],
  so_type: ['ជួសជុល', 'បង់រំលោះ', 'ខូច/បាត់', 'ប្រើផ្ទាល់ខ្លួន', 'ផ្សេងៗ'],
};
export const LIST_LABELS: Record<string, string> = {
  category: 'ប្រភេទទំនិញ', brand: 'ម៉ាក', unit: 'ខ្នាត', exp_cat: 'ប្រភេទចំណាយ', inc_cat: 'ប្រភេទចំណូល',
  pay_method: 'វិធីទូទាត់', position: 'តួនាទីបុគ្គលិក', repair_status: 'ស្ថានភាពជួសជុល', so_type: 'ប្រភេទកាត់ស្ដុក',
};

export const DEFAULT_SETTINGS: Record<string, string> = {
  shop_name: 'ហាងលក់ទូរស័ព្ទ ខេមធិច',
  address: 'ភ្នំពេញ',
  phone: '012 345 678',
  rate: '4100',
  grace_days: '3',
  penalty_pct: '5',
  logo: '',
  inv_footer: 'សូមអរគុណ! ទំនិញទិញរួចមិនអាចប្ដូរ ឬសងប្រាក់វិញបានទេ លើកលែងតែមានការធានា។',
  sample_loaded: '0',
};

let inited = false;
async function ensureDefaults() {
  if (inited) return;
  const n = await q1(`SELECT count(*)::int c FROM lists`);
  if (!n || n.c === 0) {
    for (const [kind, arr] of Object.entries(DEFAULT_LISTS)) {
      for (let i = 0; i < arr.length; i++) {
        await q(`INSERT INTO lists(kind,value,sort) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, [kind, arr[i], i]);
      }
    }
  }
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await q(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT DO NOTHING`, [k, v]);
  }
  inited = true;
}

export async function getSettings(): Promise<Record<string, string>> {
  await ensureDefaults();
  const rows = await q(`SELECT key,value FROM settings`);
  const o: Record<string, string> = {};
  for (const r of rows) o[r.key] = r.value;
  const hasPin = !!o.pin;
  delete o.pin;
  return { ...o, has_pin: hasPin ? '1' : '0' };
}

export const core = {
  'settings.get': async () => getSettings(),
  'settings.save': async (a: Record<string, string>) => {
    const allowed = ['shop_name', 'address', 'phone', 'rate', 'grace_days', 'penalty_pct', 'logo', 'inv_footer'];
    for (const k of allowed) {
      if (a[k] !== undefined) await q(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, [k, String(a[k])]);
    }
    return getSettings();
  },
  'auth.setPin': async (a: { pin: string; old?: string }) => {
    const cur = await currentPinHash(true);
    if (cur && hashPin(a.old || '') !== cur) throw new Error('PIN ចាស់មិនត្រឹមត្រូវ');
    if (!a.pin) {
      await q(`DELETE FROM settings WHERE key='pin'`);
      clearPinCache();
      return { ok: true, pin: false };
    }
    if (!/^\d{4,12}$/.test(a.pin)) throw new Error('PIN ត្រូវជាលេខ ៤ ដល់ ១២ ខ្ទង់');
    const h = hashPin(a.pin);
    await q(`INSERT INTO settings(key,value) VALUES('pin',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, [h]);
    clearPinCache();
    cookies().set(COOKIE, signToken(h), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 });
    return { ok: true, pin: true };
  },
  'lists.get': async (a?: { kind?: string }) => {
    await ensureDefaults();
    const rows = a?.kind
      ? await q(`SELECT kind,value FROM lists WHERE kind=$1 ORDER BY sort,value`, [a.kind])
      : await q(`SELECT kind,value FROM lists ORDER BY kind,sort,value`);
    const o: Record<string, string[]> = {};
    for (const r of rows) (o[r.kind] ||= []).push(r.value);
    return o;
  },
  'lists.add': async (a: { kind: string; value: string }) => {
    const v = (a.value || '').trim();
    if (!v) throw new Error('សូមបញ្ចូលឈ្មោះ');
    const m = await q1(`SELECT COALESCE(max(sort),0)+1 s FROM lists WHERE kind=$1`, [a.kind]);
    await q(`INSERT INTO lists(kind,value,sort) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, [a.kind, v, m.s]);
    return true;
  },
  'lists.rename': async (a: { kind: string; old: string; value: string }) => {
    const v = (a.value || '').trim();
    if (!v) throw new Error('សូមបញ្ចូលឈ្មោះ');
    await tx(async (c) => {
      await c.query(`UPDATE lists SET value=$3 WHERE kind=$1 AND value=$2`, [a.kind, a.old, v]);
      const map: Record<string, [string, string][]> = {
        category: [['products', 'category']], brand: [['products', 'brand']], unit: [['products', 'unit'], ['invoice_lines', 'unit']],
        exp_cat: [['expense', 'category']], inc_cat: [['income', 'category']],
        pay_method: [['invoices', 'method'], ['payments', 'method'], ['income', 'method'], ['expense', 'method']],
        position: [['staff', 'role']], repair_status: [['repairs', 'status']], so_type: [['stock_out', 'type']],
      };
      for (const [t, col] of map[a.kind] || []) await c.query(`UPDATE ${t} SET ${col}=$2 WHERE ${col}=$1`, [a.old, v]);
    });
    return true;
  },
  'lists.remove': async (a: { kind: string; value: string }) => {
    await q(`DELETE FROM lists WHERE kind=$1 AND value=$2`, [a.kind, a.value]);
    return true;
  },
};
