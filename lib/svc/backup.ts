import nodemailer from 'nodemailer';
import * as XLSX from 'xlsx';
import { q } from '../db';

// ជួរសន្លឹក Excel (ឈ្មោះខ្មែរ) · រូបភាព និងអ្នកប្រើមិនរួមបញ្ចូល
const SHEETS: [string, string][] = [
  ['products', 'មុខទំនិញ'], ['product_variants', 'ពណ៌ និងទំហំ'], ['devices', 'IMEI'], ['suppliers', 'អ្នកផ្គត់ផ្គង់'], ['customers', 'អតិថិជន'],
  ['invoices', 'វិក្កយបត្រ'], ['invoice_lines', 'ទំនិញក្នុងវិក្កយបត្រ'], ['payments', 'ការទូទាត់'], ['contracts', 'កិច្ចសន្យាបង់រំលោះ'], ['schedule', 'តារាងបង់រំលោះ'],
  ['repairs', 'ជួសជុល'], ['stock_out', 'កាត់ស្ដុក'], ['income', 'ចំណូល'], ['expense', 'ចំណាយ'], ['staff', 'បុគ្គលិក'], ['lists', 'បញ្ជីជម្រើស'],
];
const SECRET = ['pin', 'role_perms', 'smtp_pass'];
const KEYS = ['bk_enabled', 'bk_email', 'bk_freq', 'bk_weekday', 'bk_monthday', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'smtp_from', 'bk_last', 'bk_provider', 'bk_resend_key'];

export async function bkConfig() {
  const rows = await q(`SELECT key,value FROM settings WHERE key = ANY($1)`, [KEYS]);
  const o: Record<string, string> = {};
  for (const r of rows) o[r.key] = r.value;
  return o;
}

export async function buildBackupXlsx() {
  const wb = XLSX.utils.book_new();
  let rowsTotal = 0;
  for (const [t, name] of SHEETS) {
    let rows: any[] = [];
    try { rows = await q(`SELECT * FROM ${t}`); } catch { rows = []; }
    rowsTotal += rows.length;
    const clean = rows.map((r) => { const o: any = {}; for (const k of Object.keys(r)) o[k] = r[k] instanceof Date ? r[k].toISOString() : (r[k] !== null && typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]); return o; });
    const ws = clean.length ? XLSX.utils.json_to_sheet(clean) : XLSX.utils.aoa_to_sheet([['(គ្មានទិន្នន័យ)']]);
    if (clean.length) ws['!cols'] = Object.keys(clean[0]).map((k) => ({ wch: Math.min(40, Math.max(8, k.length + 2)) }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  const st = (await q(`SELECT key,value FROM settings`)).filter((r) => !SECRET.includes(r.key) && !r.key.startsWith('bk_') && !r.key.startsWith('smtp_') && r.key !== 'logo');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(st), 'ការកំណត់');
  const buf: Buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return { buf, rowsTotal };
}

async function setKey(k: string, v: string) {
  await q(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, [k, v]);
}

export async function sendBackup(trigger: 'auto' | 'manual') {
  const c = await bkConfig();
  const to = String(c.bk_email || '').split(/[,;\s]+/).filter(Boolean);
  try {
    if (!to.length) throw new Error('មិនទាន់ដាក់ Email ទទួល');
    const useResend = (c.bk_provider || 'resend') === 'resend';
    if (useResend && !c.bk_resend_key) throw new Error('មិនទាន់ដាក់ Resend API Key');
    if (!useResend && (!c.smtp_host || !c.smtp_user || !c.smtp_pass)) throw new Error('មិនទាន់កំណត់ Email ផ្ញើ (SMTP)');
    const shop = (await q(`SELECT value FROM settings WHERE key='shop_name'`))[0]?.value || 'Phone Shop';
    const { buf, rowsTotal } = await buildBackupXlsx();
    const ict = new Date(Date.now() + 7 * 3600e3).toISOString();
    const day = ict.slice(0, 10);
    const text = `Backup ទិន្នន័យ ${shop}\nកាលបរិច្ឆេទ៖ ${ict.slice(0, 16).replace('T', ' ')} (ម៉ោងកម្ពុជា)\nចំនួនជួរទិន្នន័យ៖ ${rowsTotal}\n\n(ផ្ញើ${trigger === 'auto' ? 'ដោយស្វ័យប្រវត្តិ' : 'ដោយដៃ'} — ឯកសារ Excel ភ្ជាប់មកជាមួយ)`;
    if (useResend) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${c.bk_resend_key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: c.smtp_from || 'Phone Shop <onboarding@resend.dev>', to, subject: `Backup ${shop} · ${day}`, text, attachments: [{ filename: `phoneshop_backup_${day}.xlsx`, content: buf.toString('base64') }] }),
      });
      if (!res.ok) { const j: any = await res.json().catch(() => ({})); throw new Error(j?.message || `Resend HTTP ${res.status}`); }
    } else {
    const tr = nodemailer.createTransport({ host: c.smtp_host, port: Number(c.smtp_port) || 587, secure: Number(c.smtp_port) === 465, auth: { user: c.smtp_user, pass: c.smtp_pass } });
    await tr.sendMail({
      from: c.smtp_from || c.smtp_user, to: to.join(','), subject: `Backup ${shop} · ${day}`,
      text,
      attachments: [{ filename: `phoneshop_backup_${day}.xlsx`, content: buf }],
    });
    }
    await setKey('bk_last', `${ict.slice(0, 16).replace('T', ' ')} · បានផ្ញើ (${Math.round(buf.length / 1024)} KB, ${rowsTotal} ជួរ)`);
    return { ok: true, size: buf.length, rows: rowsTotal };
  } catch (e: any) {
    const msg = String(e?.message || e).slice(0, 200);
    await setKey('bk_last', `${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')} · បរាជ័យ: ${msg}`);
    throw new Error('ផ្ញើ backup មិនបាន៖ ' + msg);
  }
}

// ដល់ពេលផ្ញើឬនៅ? (គណនាតាមម៉ោងកម្ពុជា)
export function isDue(c: Record<string, string>, now = new Date(Date.now() + 7 * 3600e3)) {
  if (c.bk_enabled !== '1') return false;
  const f = c.bk_freq || 'daily';
  if (f === 'daily') return true;
  if (f === 'weekly') return now.getUTCDay() === (Number(c.bk_weekday) || 0);
  if (f === 'monthly') return now.getUTCDate() === (Number(c.bk_monthday) || 1);
  return false;
}

export const backup = {
  'backup.get': async () => {
    const c = await bkConfig();
    const { smtp_pass, bk_resend_key, ...rest } = c;
    return { ...rest, has_pass: smtp_pass ? '1' : '', has_key: bk_resend_key ? '1' : '' };
  },
  'backup.save': async (a: Record<string, string>) => {
    const keys = KEYS.filter((k) => k !== 'bk_last');
    for (const k of keys) {
      if (a[k] === undefined) continue;
      if ((k === 'smtp_pass' || k === 'bk_resend_key') && !a[k]) continue; // ទទេ = រក្សាពាក្យសម្ងាត់ចាស់
      await setKey(k, String(a[k]).trim());
    }
    return true;
  },
  'backup.send': async () => sendBackup('manual'),
};
