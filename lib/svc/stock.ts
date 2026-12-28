import { q, q1, tx } from '../db';
import { r2, todayStr } from '../util';

const STOCK_SQL = `
SELECT p.*,
  COALESCE((SELECT SUM(l.qty) FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE l.code=p.code AND i.type='buy'),0) AS in_qty,
  COALESCE((SELECT SUM(CASE WHEN l.free THEN 0 ELSE l.qty*l.price*(1-l.discount/100) END) FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE l.code=p.code AND i.type='buy'),0) AS in_amt,
  COALESCE((SELECT SUM(l.qty) FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE l.code=p.code AND i.type='sale'),0) AS sold_qty,
  COALESCE((SELECT SUM(s.qty) FROM stock_out s WHERE s.code=p.code),0) AS out_qty,
  COALESCE((SELECT json_agg(json_build_object('color',v.color,'size',v.size,'region',v.region,'cost',v.cost::float,'price',v.price::float,'wholesale',v.wholesale::float) ORDER BY v.color, v.size, v.region) FROM product_variants v WHERE v.product_code=p.code),'[]'::json) AS variants,
  /*THUMB*/ 0 AS photos
FROM products p`;

export function stockStatus(stock: number, min: number) {
  if (stock <= 0) return 'អស់ស្ដុក';
  if (stock <= min) return 'ជិតអស់';
  return 'គ្រប់គ្រាន់';
}

const THUMB_SQL = `COALESCE((SELECT thumb FROM images m WHERE m.owner_type='product' AND m.owner_id=p.code ORDER BY m.id LIMIT 1),'') AS thumb,
  (SELECT count(*)::int FROM images m WHERE m.owner_type='product' AND m.owner_id=p.code) AS photos`;
export async function productsWithStock(where = '', params: any[] = [], withThumb = false) {
  const sql = withThumb ? STOCK_SQL.replace('/*THUMB*/ 0 AS photos', THUMB_SQL) : STOCK_SQL;
  const rows = await q(`${sql} ${where} ORDER BY p.code`, params);
  // តម្លៃស្ដុក (ដើម) តាម FIFO: ទំនិញដែលចេញ (លក់/ដកចេញ) ត្រូវកាត់ពីឡូត៍ទិញចូលចាស់មុន
  // ឡូត៍ដែលនៅសល់ ត្រូវគិតតម្លៃទិញចូលពិតប្រាកដតាមកាលបរិច្ឆេទនីមួយៗ → ស្មើសរុបប្រវត្តិទិញចូល (បើមិនទាន់មានការចេញ)
  const codes = rows.map((r) => r.code);
  const lots = codes.length ? await q(
    `SELECT l.code, l.qty::float AS qty, (CASE WHEN l.free THEN 0 ELSE l.price*(1-l.discount/100) END)::float AS uc
     FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE i.type='buy' AND l.code = ANY($1) ORDER BY l.code, i.date, i.inv_no, l.id`, [codes]) : [];
  const byCode = new Map<string, { qty: number; uc: number }[]>();
  for (const l of lots) { if (!byCode.has(l.code)) byCode.set(l.code, []); byCode.get(l.code)!.push({ qty: l.qty, uc: l.uc }); }
  return rows.map((r) => {
    const stock = r2(r.in_qty - r.sold_qty - r.out_qty);
    let gone = Math.max(0, Number(r.sold_qty) + Number(r.out_qty)), value = 0, left = 0;
    for (const lot of byCode.get(r.code) || []) {
      let take = Math.min(lot.qty, gone); gone -= take;
      const rem = lot.qty - take; value += rem * lot.uc; left += rem;
    }
    if (stock > left + 0.0001) value += (stock - left) * Number(r.cost); // ស្ដុកដែលគ្មានវិក្កយបត្រទិញ (ឧ. ស្ដុកដើមគ្មានកំណត់ត្រា)
    if (stock <= 0) value = 0;
    const avg = stock > 0 ? value / stock : Number(r.cost);
    return { ...r, stock, avg_cost: r2(avg), status: stockStatus(stock, r.min_stock), value_cost: r2(value), value_sale: r2(stock * r.price) };
  });
}

function need(v: any, msg: string) {
  if (v === undefined || v === null || String(v).trim() === '') throw new Error(msg);
}

export const stock = {
  'products.list': async () => productsWithStock('', [], true),
  'products.get': async (a: { code: string }) => (await productsWithStock('WHERE p.code=$1', [a.code]))[0] || null,
  'products.nextCode': async () => {
    const r = await q(`SELECT code FROM products WHERE code ~ '^P[0-9]+$' ORDER BY length(code) DESC, code DESC LIMIT 1`);
    const n = r[0] ? parseInt(r[0].code.slice(1), 10) + 1 : 1;
    return 'P' + String(n).padStart(3, '0');
  },
  'products.save': async (a: any) => {
    need(a.code, 'សូមបញ្ចូលលេខកូដ'); need(a.name, 'សូមបញ្ចូលឈ្មោះទំនិញ');
    const code = String(a.code).trim();
    const vals = [code, String(a.name).trim(), a.brand || '', a.category || '', a.model || '', a.unit || 'គ្រឿង', Number(a.cost) || 0, Number(a.price) || 0,
      Number(a.wholesale) || 0, Number(a.min_stock) || 0, a.color || '', Number(a.warranty) || 0, !!a.track_imei, a.note || '', String(a.origin || '').trim(), String(a.origin_code || '').trim().toUpperCase()];
    if (a.isNew) {
      if (await q1(`SELECT 1 FROM products WHERE code=$1`, [code])) throw new Error('លេខកូដនេះមានរួចហើយ');
      await q(`INSERT INTO products(code,name,brand,category,model,unit,cost,price,wholesale,min_stock,color,warranty,track_imei,note,origin,origin_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`, vals);
    } else {
      await q(`UPDATE products SET name=$2,brand=$3,category=$4,model=$5,unit=$6,cost=$7,price=$8,wholesale=$9,min_stock=$10,color=$11,warranty=$12,track_imei=$13,note=$14,origin=$15,origin_code=$16 WHERE code=$1`, vals);
    }
    // ជម្រើសពណ៌ / ទំហំ ដែលមានតម្លៃផ្សេងគ្នា (ជំនួសទាំងអស់)
    if (Array.isArray(a.variants)) {
      const seen = new Set<string>();
      const vs = a.variants.map((v: any) => ({ color: String(v.color || '').trim(), size: String(v.size || '').trim(), region: String(v.region || '').trim(), cost: Number(v.cost) || 0, price: Number(v.price) || 0, wholesale: Number(v.wholesale) || 0 }))
        .filter((v: any) => v.color || v.size || v.region);
      for (const v of vs) {
        const k = v.color.toLowerCase() + '|' + v.size.toLowerCase() + '|' + v.region.toLowerCase();
        if (seen.has(k)) throw new Error(`ជម្រើស «${[v.color, v.size, v.region].filter(Boolean).join(' · ')}» ស្ទួន`);
        seen.add(k);
      }
      await q(`DELETE FROM product_variants WHERE product_code=$1`, [code]);
      for (const v of vs) await q(`INSERT INTO product_variants(product_code,color,size,region,cost,price,wholesale) VALUES($1,$2,$3,$4,$5,$6,$7)`, [code, v.color, v.size, v.region, v.cost, v.price, v.wholesale]);
    }
    return true;
  },
  'products.delete': async (a: { code: string }) => {
    const u = await q1(`SELECT (SELECT count(*) FROM invoice_lines WHERE code=$1)+(SELECT count(*) FROM stock_out WHERE code=$1)+(SELECT count(*) FROM devices WHERE product_code=$1) c`, [a.code]);
    if (u.c > 0) throw new Error('មិនអាចលុបបាន ព្រោះទំនិញនេះមានប្រតិបត្តិការរួចហើយ');
    await q(`DELETE FROM images WHERE owner_type='product' AND owner_id=$1`, [a.code]);
    await q(`DELETE FROM product_variants WHERE product_code=$1`, [a.code]);
    await q(`DELETE FROM products WHERE code=$1`, [a.code]);
    return true;
  },
  'devices.list': async (a?: { code?: string; status?: string; q?: string }) => {
    const w: string[] = []; const p: any[] = [];
    if (a?.code) { p.push(a.code); w.push(`d.product_code=$${p.length}`); }
    if (a?.status) { p.push(a.status); w.push(`d.status=$${p.length}`); }
    if (a?.q) { p.push('%' + a.q.toLowerCase() + '%'); w.push(`(lower(d.imei) LIKE $${p.length} OR lower(pr.name) LIKE $${p.length})`); }
    return q(`SELECT d.*, pr.name AS product_name FROM devices d LEFT JOIN products pr ON pr.code=d.product_code ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY d.created_at DESC, d.imei LIMIT 2000`, p);
  },
  'devices.available': async (a: { code: string }) => q(`SELECT imei FROM devices WHERE product_code=$1 AND status='stock' ORDER BY imei`, [a.code]),
  'devices.lookup': async (a: { imei: string }) => {
    const d = await q1(`SELECT d.*, pr.name AS product_name FROM devices d LEFT JOIN products pr ON pr.code=d.product_code WHERE d.imei=$1`, [String(a.imei || '').trim()]);
    return d;
  },

  'suppliers.list': async () => q(`SELECT s.*, COALESCE((SELECT count(*) FROM invoices i WHERE i.type='buy' AND i.party=s.name),0)::int AS invoices FROM suppliers s ORDER BY name`),
  'suppliers.save': async (a: any) => {
    need(a.name, 'សូមបញ្ចូលឈ្មោះអ្នកផ្គត់ផ្គង់');
    const name = a.name.trim();
    if (a.id) {
      const old = await q1(`SELECT name FROM suppliers WHERE id=$1`, [a.id]);
      await q(`UPDATE suppliers SET name=$2,phone=$3,address=$4,note=$5 WHERE id=$1`, [a.id, name, a.phone || '', a.address || '', a.note || '']);
      if (old && old.name !== name) await q(`UPDATE invoices SET party=$2 WHERE type='buy' AND party=$1`, [old.name, name]);
    } else {
      if (await q1(`SELECT 1 FROM suppliers WHERE lower(name)=lower($1)`, [name])) throw new Error('អ្នកផ្គត់ផ្គង់នេះមានរួចហើយ');
      await q(`INSERT INTO suppliers(name,phone,address,note) VALUES($1,$2,$3,$4)`, [name, a.phone || '', a.address || '', a.note || '']);
    }
    return true;
  },
  'suppliers.delete': async (a: { id: number }) => { await q(`DELETE FROM suppliers WHERE id=$1`, [a.id]); return true; },

  'customers.list': async () =>
    q(`SELECT c.*, COALESCE((SELECT count(*) FROM invoices i WHERE i.type='sale' AND i.party=c.name),0)::int AS invoices FROM customers c ORDER BY name`),
  'customers.save': async (a: any) => {
    need(a.name, 'សូមបញ្ចូលឈ្មោះអតិថិជន');
    const name = a.name.trim();
    if (a.id) {
      const old = await q1(`SELECT name FROM customers WHERE id=$1`, [a.id]);
      await q(`UPDATE customers SET name=$2,phone=$3,address=$4,note=$5 WHERE id=$1`, [a.id, name, a.phone || '', a.address || '', a.note || '']);
      if (old && old.name !== name) await q(`UPDATE invoices SET party=$2 WHERE type='sale' AND party=$1`, [old.name, name]);
    } else {
      if (await q1(`SELECT 1 FROM customers WHERE lower(name)=lower($1)`, [name])) throw new Error('អតិថិជននេះមានរួចហើយ');
      await q(`INSERT INTO customers(name,phone,address,note) VALUES($1,$2,$3,$4)`, [name, a.phone || '', a.address || '', a.note || '']);
    }
    return true;
  },
  'customers.delete': async (a: { id: number }) => { await q(`DELETE FROM customers WHERE id=$1`, [a.id]); return true; },

  'staff.list': async () => q(`SELECT * FROM staff ORDER BY code`),
  'staff.save': async (a: any) => {
    need(a.name, 'សូមបញ្ចូលឈ្មោះបុគ្គលិក');
    if (a.id) {
      await q(`UPDATE staff SET name=$2,role=$3,phone=$4,start_date=$5,salary=$6,status=$7,note=$8 WHERE id=$1`,
        [a.id, a.name.trim(), a.role || '', a.phone || '', a.start_date || null, Number(a.salary) || 0, a.status || 'កំពុងធ្វើការ', a.note || '']);
    } else {
      const r = await q1(`SELECT COALESCE(max(substr(code,2)::int),0)+1 n FROM staff WHERE code ~ '^S[0-9]+$'`);
      await q(`INSERT INTO staff(code,name,role,phone,start_date,salary,status,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        ['S' + String(r.n).padStart(3, '0'), a.name.trim(), a.role || '', a.phone || '', a.start_date || null, Number(a.salary) || 0, a.status || 'កំពុងធ្វើការ', a.note || '']);
    }
    return true;
  },
  'staff.delete': async (a: { id: number }) => { await q(`DELETE FROM staff WHERE id=$1`, [a.id]); return true; },

  'stockout.list': async (a?: { from?: string; to?: string; type?: string }) => {
    const p: any[] = [a?.from || '0001-01-01', a?.to || '9999-12-31']; let w = '';
    if (a?.type) { p.push(a.type); w = ` AND type=$3`; }
    return q(`SELECT * FROM stock_out WHERE date BETWEEN $1 AND $2 ${w} ORDER BY date DESC, id DESC`, p);
  },
  'stockout.add': async (a: any) => {
    need(a.code, 'សូមជ្រើសទំនិញ');
    const qty = Number(a.qty);
    if (!(qty > 0)) throw new Error('ចំនួនត្រូវធំជាង 0');
    const p = (await productsWithStock('WHERE p.code=$1', [a.code]))[0];
    if (!p) throw new Error('រកមិនឃើញទំនិញ');
    if (p.stock < qty && !a.force) throw new Error(`ស្ដុកមិនគ្រប់ (មាន ${p.stock})`);
    if (p.track_imei) throw new Error('ទំនិញដែលតាមដាន IMEI ត្រូវកាត់តាមការលក់ ឬកិច្ចសន្យា');
    await q(`INSERT INTO stock_out(date,type,ref,code,name,qty,cost,price,staff,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [a.date || todayStr(), a.type || 'ផ្សេងៗ', a.ref || '', p.code, p.name, qty, p.cost, a.price !== undefined && a.price !== '' ? Number(a.price) : p.price, a.staff || '', a.note || '']);
    return true;
  },
  'stockout.delete': async (a: { id: number }) => {
    const r = await q1(`SELECT type FROM stock_out WHERE id=$1`, [a.id]);
    if (r?.type === 'បង់រំលោះ') throw new Error('កំណត់ត្រានេះមកពីកិច្ចសន្យាបង់រំលោះ — សូមលុបតាមកិច្ចសន្យា');
    await q(`DELETE FROM stock_out WHERE id=$1`, [a.id]); return true;
  },
};
