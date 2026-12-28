import { q, q1, tx, nextCode, Q } from '../db';
import { lineAmount, payStatus, r2, todayStr, periodRange } from '../util';
import { findVariant, variantLabel } from '../util';
import { productsWithStock } from './stock';

export const INV_SUM = `
SELECT i.*,
  COALESCE(l.total,0) AS total, COALESCE(l.profit,0) AS profit, COALESCE(l.qty,0) AS qty, COALESCE(l.nlines,0)::int AS nlines,
  (i.paid_init + i.paid_init_khr / NULLIF(i.rate,0) + COALESCE(p.amt,0) + COALESCE(p.khr,0) / NULLIF(i.rate,0)) AS paid,
  COALESCE(p.last_pay, i.date) AS last_pay
FROM invoices i
LEFT JOIN (
  SELECT inv_no,
    SUM(CASE WHEN free THEN 0 ELSE qty*price*(1-discount/100) END) AS total,
    SUM(CASE WHEN free THEN 0 ELSE qty*price*(1-discount/100) END - qty*cost) AS profit,
    SUM(qty) AS qty, count(*) AS nlines
  FROM invoice_lines GROUP BY inv_no) l ON l.inv_no=i.inv_no
LEFT JOIN (SELECT inv_no, SUM(amount) AS amt, SUM(amount_khr) AS khr, max(date) AS last_pay FROM payments GROUP BY inv_no) p ON p.inv_no=i.inv_no`;

function shape(r: any) {
  const total = r2(r.total), paid = r2(r.paid);
  return { ...r, total, paid, profit: r2(r.profit), due: Math.max(0, r2(total - paid)), status: payStatus(total, paid) };
}

export async function listInvoices(type: 'sale' | 'buy', a: any = {}) {
  const [f, t] = periodRange(a.period || 'all', a.from, a.to);
  const rows = await q(`SELECT * FROM (${INV_SUM}) x WHERE type=$1 AND date BETWEEN $2 AND $3 ORDER BY date DESC, inv_no DESC`, [type, f, t]);
  let out = rows.map(shape);
  if (a.status) out = out.filter((r) => r.status === a.status);
  if (a.q) {
    const s = String(a.q).toLowerCase();
    out = out.filter((r) => `${r.inv_no} ${r.party} ${r.phone} ${r.staff} ${r.method}`.toLowerCase().includes(s));
  }
  return out;
}

export async function getInvoice(inv_no: string) {
  const r = await q1(`SELECT * FROM (${INV_SUM}) x WHERE inv_no=$1`, [inv_no]);
  if (!r) throw new Error('រកមិនឃើញវិក្កយបត្រ');
  const lines = await q(`SELECT * FROM invoice_lines WHERE inv_no=$1 ORDER BY id`, [inv_no]);
  const pays = await q(`SELECT * FROM payments WHERE inv_no=$1 ORDER BY date,id`, [inv_no]);
  return { ...shape(r), lines: lines.map((l) => ({ ...l, amount: lineAmount(l) })), payments: pays };
}

async function upsertParty(c: Q, type: string, name: string, phone: string, address: string) {
  if (!name) return;
  const t = type === 'sale' ? 'customers' : 'suppliers';
  await c.query(
    `INSERT INTO ${t}(name,phone,address) VALUES($1,$2,$3) ON CONFLICT(name) DO UPDATE SET phone=CASE WHEN EXCLUDED.phone<>'' THEN EXCLUDED.phone ELSE ${t}.phone END, address=CASE WHEN EXCLUDED.address<>'' THEN EXCLUDED.address ELSE ${t}.address END`,
    [name, phone || '', address || '']
  );
}

function cleanImeis(v: any): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  return String(v || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
}

export async function createInvoice(type: 'sale' | 'buy', a: any) {
  if (!Array.isArray(a.lines) || a.lines.length === 0) throw new Error('សូមបន្ថែមទំនិញយ៉ាងតិច ១');
  const rateRow = await q1(`SELECT value FROM settings WHERE key='rate'`);
  const rate = Number(a.rate) || Number(rateRow?.value) || 4100;
  const date = a.date || todayStr();
  const party = String(a.party || '').trim();
  if (type === 'buy' && !party) throw new Error('សូមបញ្ចូលអ្នកផ្គត់ផ្គង់');

  // stock snapshot for sale validation
  const prods = await productsWithStock();
  const pm = new Map(prods.map((p) => [p.code, p]));
  const need = new Map<string, number>();
  for (const l of a.lines) {
    const p = pm.get(l.code);
    if (!p) throw new Error(`រកមិនឃើញទំនិញ ${l.code}`);
    const qty = Number(l.qty);
    if (!(qty > 0)) throw new Error(`ចំនួនរបស់ ${p.name} ត្រូវធំជាង 0`);
    need.set(l.code, (need.get(l.code) || 0) + qty);
  }
  if (type === 'sale' && !a.force) {
    for (const [code, n] of need) {
      const p = pm.get(code)!;
      if (p.stock < n) throw new Error(`ស្ដុក «${p.name}» មិនគ្រប់ (មាន ${p.stock} ត្រូវការ ${n})`);
    }
  }

  return tx(async (c) => {
    const inv_no = type === 'sale' ? await nextCode(c, 'SO', 'SO-', 5) : await nextCode(c, 'PI', 'PI-', 5);
    await c.query(
      `INSERT INTO invoices(inv_no,type,date,party,phone,address,staff,method,note,rate) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [inv_no, type, date, party, a.phone || '', a.address || '', a.staff || '', a.method || '', a.note || '', rate]
    );
    let total = 0;
    const seen = new Set<string>();
    const lineRows: any[] = [];
    for (const l of a.lines) {
      const p = pm.get(l.code)!;
      const qty = Number(l.qty);
      const price = Number(l.price) || 0;
      const disc = Math.min(100, Math.max(0, Number(l.discount) || 0));
      const free = !!l.free;
      const imeis = cleanImeis(l.imeis);
      if (p.track_imei) {
        if (imeis.length !== qty) throw new Error(`«${p.name}» ត្រូវការ IMEI / Serial ចំនួន ${qty} (បានបញ្ចូល ${imeis.length})`);
        for (const im of imeis) {
          if (seen.has(im)) throw new Error(`IMEI ${im} ស្ទួនក្នុងវិក្កយបត្រ`);
          seen.add(im);
          const d = (await c.query(`SELECT * FROM devices WHERE imei=$1 FOR UPDATE`, [im])).rows[0];
          if (type === 'sale') {
            if (!d) throw new Error(`រកមិនឃើញ IMEI ${im} ក្នុងស្ដុក`);
            if (d.product_code !== p.code) throw new Error(`IMEI ${im} មិនមែនជារបស់ «${p.name}» ទេ`);
            if (d.status !== 'stock') throw new Error(`IMEI ${im} ត្រូវបានលក់រួចហើយ`);
            await c.query(`UPDATE devices SET status='sold', sale_inv=$2 WHERE imei=$1`, [im, inv_no]);
          } else {
            if (d) throw new Error(`IMEI ${im} មានក្នុងប្រព័ន្ធរួចហើយ`);
            await c.query(`INSERT INTO devices(imei,product_code,status,purchase_inv) VALUES($1,$2,'stock',$3)`, [im, p.code, inv_no]);
          }
        }
      }
      // ជម្រើសពណ៌ / ទំហំ
      const vr = l.color || l.size || l.region ? findVariant(p.variants, l.color, l.size, l.region) : undefined;
      if ((l.color || l.size || l.region) && !vr) throw new Error(`មិនមានជម្រើស «${variantLabel(l)}» សម្រាប់ «${p.name}»`);
      const vlabel = vr ? variantLabel(vr) : '';
      const cost = type === 'sale' ? (vr && vr.cost > 0 ? vr.cost : p.cost) : price;
      await c.query(
        `INSERT INTO invoice_lines(inv_no,code,name,unit,qty,price,discount,free,cost,imeis,variant) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [inv_no, p.code, vlabel ? `${p.name} (${vlabel})` : p.name, l.unit || p.unit, qty, price, disc, free, cost, imeis.join(','), vlabel]
      );
      total += lineAmount({ qty, price, discount: disc, free });
      lineRows.push(p.code);
      if (type === 'buy' && price > 0 && !free) {
        if (vr) await c.query(`UPDATE product_variants SET cost=$3 WHERE product_code=$1 AND color=$2 AND size=$4 AND region=$5`, [p.code, vr.color, price, vr.size, vr.region]);
        else await c.query(`UPDATE products SET cost=$2 WHERE code=$1`, [p.code, price]);
      }
    }
    total = r2(total);
    let paid = 0, paidKhr = 0;
    if (a.pay_mode === 'custom') {
      paid = Math.max(0, Number(a.paid) || 0);
      paidKhr = Math.max(0, Number(a.paid_khr) || 0);
    } else paid = total;
    if (paid + paidKhr / rate > total + 0.005) throw new Error('ប្រាក់បង់លើសចំនួនសរុប');
    await c.query(`UPDATE invoices SET paid_init=$2, paid_init_khr=$3 WHERE inv_no=$1`, [inv_no, paid, paidKhr]);
    await upsertParty(c, type, party, a.phone || '', a.address || '');
    return { inv_no, total };
  });
}

export async function addPayment(a: any) {
  return tx(async (c) => {
    const inv = (await c.query(`SELECT * FROM (${INV_SUM}) x WHERE inv_no=$1`, [a.inv_no])).rows[0];
    if (!inv) throw new Error('រកមិនឃើញវិក្កយបត្រ');
    const s = shape(inv);
    const amt = Math.max(0, Number(a.amount) || 0), khr = Math.max(0, Number(a.amount_khr) || 0);
    const eq = amt + khr / inv.rate;
    if (eq <= 0) throw new Error('សូមបញ្ចូលចំនួនទឹកប្រាក់');
    if (eq > s.due + 0.01) throw new Error(`ចំនួនលើសប្រាក់ជំពាក់ (${s.due.toFixed(2)})`);
    await c.query(`INSERT INTO payments(date,type,inv_no,amount,amount_khr,method,note) VALUES($1,$2,$3,$4,$5,$6,$7)`,
      [a.date || todayStr(), inv.type, a.inv_no, amt, khr, a.method || '', a.note || 'បង់បន្ថែម']);
    return true;
  });
}

export async function deleteInvoice(inv_no: string) {
  return tx(async (c) => {
    const inv = (await c.query(`SELECT * FROM invoices WHERE inv_no=$1`, [inv_no])).rows[0];
    if (!inv) return true;
    if (inv.type === 'sale') {
      await c.query(`UPDATE devices SET status='stock', sale_inv='' WHERE sale_inv=$1`, [inv_no]);
    } else {
      const sold = (await c.query(`SELECT imei FROM devices WHERE purchase_inv=$1 AND status<>'stock' LIMIT 1`, [inv_no])).rows[0];
      if (sold) throw new Error(`មិនអាចលុបបាន ព្រោះ IMEI ${sold.imei} ត្រូវបានលក់ហើយ`);
      await c.query(`DELETE FROM devices WHERE purchase_inv=$1`, [inv_no]);
    }
    await c.query(`DELETE FROM invoices WHERE inv_no=$1`, [inv_no]);
    return true;
  });
}

export const invoices = {
  'sales.list': (a: any) => listInvoices('sale', a),
  'buys.list': (a: any) => listInvoices('buy', a),
  'invoice.get': (a: { inv_no: string }) => getInvoice(a.inv_no),
  'sales.create': (a: any) => createInvoice('sale', a),
  'buys.create': (a: any) => createInvoice('buy', a),
  'invoice.delete': (a: { inv_no: string }) => deleteInvoice(a.inv_no),
  'invoice.pay': (a: any) => addPayment(a),
  // កែការទូទាត់វិក្កយបត្រ (Admin): មិនឲ្យសរុបបានបង់លើសសរុបវិក្កយបត្រ
  'payments.update': async (a: { id: number; amount: number; amount_khr?: number; date?: string; method?: string; note?: string }) => tx(async (c) => {
    const p = (await c.query(`SELECT * FROM payments WHERE id=$1 FOR UPDATE`, [a.id])).rows[0];
    if (!p) throw new Error('រកមិនឃើញកំណត់ត្រា');
    const amt = Math.max(0, Number(a.amount) || 0), khr = Math.max(0, Number(a.amount_khr ?? p.amount_khr) || 0);
    if (amt + khr <= 0) throw new Error('សូមបញ្ចូលចំនួនទឹកប្រាក់');
    await c.query(`UPDATE payments SET amount=$2,amount_khr=$3,date=COALESCE($4::date,date),method=$5,note=$6 WHERE id=$1`,
      [a.id, amt, khr, a.date || null, a.method ?? p.method, a.note ?? p.note]);
    const inv = (await c.query(`SELECT * FROM (${INV_SUM}) x WHERE inv_no=$1`, [p.inv_no])).rows[0];
    const s = shape(inv);
    if (s.paid > s.total + 0.01) throw new Error(`ចំនួនបានបង់លើសសរុបវិក្កយបត្រ (${s.total.toFixed(2)})`);
    return true;
  }),
  'payments.delete': async (a: { id: number }) => { await q(`DELETE FROM payments WHERE id=$1`, [a.id]); return true; },
  'payments.list': async (a: any = {}) => {
    const [f, t] = periodRange(a.period || 'all', a.from, a.to);
    const rows = await q(
      `SELECT p.*, i.party FROM payments p JOIN invoices i ON i.inv_no=p.inv_no WHERE p.date BETWEEN $1 AND $2 ORDER BY p.date DESC, p.id DESC`, [f, t]);
    return a.q ? rows.filter((r) => `${r.inv_no} ${r.party} ${r.method} ${r.note}`.toLowerCase().includes(String(a.q).toLowerCase())) : rows;
  },
  'debts.list': async (a: any = {}) => {
    const rows = (await q(`SELECT * FROM (${INV_SUM}) x ORDER BY date DESC, inv_no DESC`)).map(shape).filter((r) => r.due > 0.005);
    let out = rows;
    if (a.type) out = out.filter((r) => r.type === a.type);
    if (a.status) out = out.filter((r) => r.status === a.status);
    if (a.q) out = out.filter((r) => `${r.inv_no} ${r.party} ${r.phone}`.toLowerCase().includes(String(a.q).toLowerCase()));
    return out;
  },
  'history.customer': async (a: any = {}) => {
    const [f, t] = periodRange(a.period || 'all', a.from, a.to);
    const rows = await q(
      `SELECT i.date, i.party, i.phone, i.address, i.staff, i.inv_no, l.code, l.name, l.unit, l.qty, l.price, l.discount, l.free,
        CASE WHEN l.free THEN 0 ELSE l.qty*l.price*(1-l.discount/100) END AS amount, l.imeis
       FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE i.type='sale' AND i.date BETWEEN $1 AND $2 ORDER BY i.date DESC, i.inv_no DESC, l.id`, [f, t]);
    const invs = new Map((await listInvoices('sale', { period: a.period, from: a.from, to: a.to })).map((x) => [x.inv_no, x.status]));
    let out = rows.map((r) => ({ ...r, status: invs.get(r.inv_no) || '', amount: r2(r.amount) }));
    if (a.q) out = out.filter((r) => `${r.party} ${r.phone} ${r.inv_no} ${r.name} ${r.staff} ${r.imeis}`.toLowerCase().includes(String(a.q).toLowerCase()));
    return out;
  },
};
