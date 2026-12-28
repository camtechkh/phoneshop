import { q, q1, tx, nextCode } from '../db';
import { r2, todayStr, addMonths, schedStatus, diffDays, addDays, periodRange, FREQS, periodDays, interestAmount, buildDates, freqLabel, freqUnit, rateText, findVariant, variantLabel } from '../util';
import { productsWithStock } from './stock';

const CT_SUM = `
SELECT c.*,
  (c.price - c.down) AS principal,
  COALESCE(s.paid,0) AS paid_sched,
  (c.total - COALESCE(s.paid,0)) AS remain,
  COALESCE(s.late,0)::int AS late_n,
  s.next_due
FROM contracts c
LEFT JOIN (
  SELECT contract, SUM(paid) paid,
    count(*) FILTER (WHERE amount-paid>0.005 AND due < $1::date) late,
    min(due) FILTER (WHERE amount-paid>0.005) next_due
  FROM schedule GROUP BY contract) s ON s.contract=c.code`;

function ctShape(r: any) {
  const remain = Math.max(0, r2(r.remain));
  const paid = r2(r.paid_sched);
  let status = 'កំពុងបង់';
  if (remain <= 0.005) status = 'បញ្ចប់';
  else if (r.late_n > 0) status = 'យឺត';
  return { ...r, remain, paid, principal: r2(r.principal), monthly: r2(r.total / Math.max(1, r.months)), freq_label: freqLabel(r.freq || 'month', r.step_days), rate_text: rateText(Number(r.rate_pct), r.interest_kind || 'm'), freq_unit: freqUnit(r.freq || 'month'), status };
}

async function incomeRow(c: any, date: string, category: string, description: string, amount: number, source: string, ref: string, method = '') {
  if (amount <= 0) return;
  await c.query(`INSERT INTO income(date,category,description,amount,method,source,ref) VALUES($1,$2,$3,$4,$5,$6,$7)`, [date, category, description, amount, method, source, ref]);
}

export async function listContracts(a: any = {}) {
  const today = todayStr();
  const [f, t] = periodRange(a.period || 'all', a.from, a.to, today);
  const rows = (await q(`SELECT * FROM (${CT_SUM}) x WHERE date BETWEEN $2 AND $3 ORDER BY date DESC, code DESC`, [today, f, t])).map(ctShape);
  let out = rows;
  if (a.status) out = out.filter((r) => r.status === a.status);
  if (a.q) out = out.filter((r) => `${r.code} ${r.customer} ${r.phone} ${r.imei} ${r.product_name} ${r.guarantor}`.toLowerCase().includes(String(a.q).toLowerCase()));
  return out;
}
async function applyTerms(c: any, a: any) {
    const ct = (await c.query(`SELECT * FROM contracts WHERE code=$1 FOR UPDATE`, [a.code])).rows[0];
    if (!ct) throw new Error('រកមិនឃើញកិច្ចសន្យា');
    const items = (await c.query(`SELECT * FROM contract_items WHERE contract=$1 ORDER BY no FOR UPDATE`, [a.code])).rows;
    const price = r2(items.length ? items.reduce((t: number, i: any) => t + Number(i.price), 0) : Number(a.price ?? ct.price));
    const down = Number(a.down ?? ct.down) || 0, rate = Number(a.rate_pct ?? ct.rate_pct) || 0;
    const freq = FREQS.some((f) => f.k === (a.freq ?? ct.freq)) ? String(a.freq ?? ct.freq) : 'month';
    const step = freq === 'custom' ? Math.round(Number(a.step_days ?? ct.step_days)) : periodDays(freq, 0);
    if (freq === 'custom' && !(step >= 1 && step <= 365)) throw new Error('ចំនួនថ្ងៃក្នុងមួយដងត្រូវនៅចន្លោះ 1 ដល់ 365');
    const ik = ['d', 'w', 'm', 't', 'a'].includes(a.interest_kind ?? ct.interest_kind) ? String(a.interest_kind ?? ct.interest_kind) : 'm';
    const months = Math.round(Number(a.months ?? ct.months));
    if (!(months >= 1 && months <= (freq === 'month' ? 60 : 400))) throw new Error('ចំនួនដងមិនត្រឹមត្រូវ');
    if (!(price > 0) || down < 0 || down >= price) throw new Error('ប្រាក់កក់ត្រូវតិចជាងតម្លៃលក់');
    if (rate < 0 || (ik !== 'a' && rate > 100) || (ik === 'a' && rate >= price)) throw new Error('ការប្រាក់មិនត្រឹមត្រូវ');
    const rows = (await c.query(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no FOR UPDATE`, [a.code])).rows;
    const locked = rows.filter((x: any) => Number(x.paid) > 0.005);
    const paidTotal = r2(locked.reduce((t: number, x: any) => t + Number(x.paid), 0));
    const total = r2(price - down + interestAmount(price - down, rate, ik, freq, step, months));
    const remain = r2(total - paidTotal);
    if (remain < -0.005) throw new Error(`សរុបថ្មី ($${total.toFixed(2)}) តិចជាងប្រាក់ដែលបានបង់ ($${paidTotal.toFixed(2)})`);
    const newCount = months - locked.length;
    if (remain > 0.005 && newCount < 1) throw new Error(`ចំនួនដងត្រូវច្រើនជាង ${locked.length} (ដែលបានបង់ហើយ)`);
    const firstUnpaid = rows.find((x: any) => Number(x.paid) <= 0.005);
    const first = a.first_date || (firstUnpaid ? String(firstUnpaid.due).slice(0, 10) : todayStr());
    // បិទជួរដែលបង់មួយផ្នែក ហើយលុបជួរមិនទាន់បង់ រួចបង្កើតជួរថ្មី
    for (const x of locked) if (Number(x.amount) !== Number(x.paid)) await c.query(`UPDATE schedule SET amount=paid WHERE id=$1`, [x.id]);
    await c.query(`DELETE FROM schedule WHERE contract=$1 AND paid<=0.005`, [a.code]);
    if (remain > 0.005) {
      const dates = buildDates(first, newCount, freq, step, '', '');
      const each = r2(remain / newCount);
      let left = remain;
      for (let i = 1; i <= newCount; i++) {
        const amt = i === newCount ? r2(left) : each;
        left = r2(left - amt);
        await c.query(`INSERT INTO schedule(contract,no,due,amount) VALUES($1,$2,$3,$4)`, [a.code, locked.length + i, dates[i - 1], amt]);
      }
    }
    const note = `កែលក្ខខណ្ឌ ${todayStr()} (សរុប $${Number(ct.total).toFixed(2)} → $${total.toFixed(2)})`;
    await c.query(`UPDATE contracts SET price=$2,down=$3,rate_pct=$4,interest_kind=$5,months=$6,freq=$7,step_days=$8,total=$9,
      first_date=$10,note=CASE WHEN note='' THEN $11 ELSE note || ' · ' || $11 END WHERE code=$1`,
      [a.code, price, down, rate, ik, months, freq, step, total, first, note]);
    // ប្រាក់កក់ក្នុងចំណូល
    const dep = (await c.query(`SELECT id FROM income WHERE source='inst' AND ref=$1 AND description LIKE '%(ប្រាក់កក់)'`, [a.code])).rows[0];
    if (dep && down > 0) await c.query(`UPDATE income SET amount=$2 WHERE id=$1`, [dep.id, down]);
    else if (dep) await c.query(`DELETE FROM income WHERE id=$1`, [dep.id]);
    else if (down > 0) await incomeRow(c, String(ct.date).slice(0, 10), 'បង់រំលោះ', `${a.code} ${ct.customer} (ប្រាក់កក់)`, down, 'inst', a.code);
    return { total, remain, paid: paidTotal };
}


// ទំនិញ: កែតម្លៃ / ប្តូរទំនិញ ជម្រើស IMEI (ស្ដុក និងឧបករណ៍ត្រូវកែតាម)
async function applyItems(c: any, a: any) {
  if (!Array.isArray(a.items)) return;
  const items = (await c.query(`SELECT * FROM contract_items WHERE contract=$1 ORDER BY no FOR UPDATE`, [a.code])).rows;
  const outs = (await c.query(`SELECT id FROM stock_out WHERE ref=$1 AND type='បង់រំលោះ' ORDER BY id`, [a.code])).rows;
  const ct = (await c.query(`SELECT * FROM contracts WHERE code=$1`, [a.code])).rows[0];
  for (let k = 0; k < items.length; k++) {
    const old = items[k];
    const inp = a.items.find((x: any) => Number(x.id) === old.id);
    if (!inp) continue;
    const price = inp.price === undefined ? Number(old.price) : Number(inp.price);
    if (!(price > 0)) throw new Error('តម្លៃទំនិញត្រូវធំជាង 0');
    const code = inp.product_code || old.product_code;
    const imei = inp.imei === undefined ? old.imei : String(inp.imei || '').trim();
    const sameProd = code === old.product_code && (inp.color === undefined || (`${inp.color || ''}|${inp.size || ''}|${inp.region || ''}` === `${old.variant}`.split(' · ').concat(['', '', '']).slice(0, 3).join('|') ));
    let name = old.product_name, vlabel = old.variant, cost: number | null = null;
    if (inp.product_code && (inp.product_code !== old.product_code || inp.color !== undefined)) {
      const prods = await productsWithStock('WHERE p.code=$1', [code]);
      const prod = prods[0];
      if (!prod) throw new Error('រកមិនឃើញទំនិញ');
      const vr = inp.color || inp.size || inp.region ? findVariant(prod.variants, inp.color, inp.size, inp.region) : undefined;
      if ((inp.color || inp.size || inp.region) && !vr) throw new Error(`«${prod.name}» មិនមានជម្រើសនេះទេ`);
      if (!vr && (prod.variants || []).length) throw new Error(`«${prod.name}»: សូមជ្រើសជម្រើស`);
      if (prod.track_imei && !imei) throw new Error(`«${prod.name}» ត្រូវមាន IMEI / Serial`);
      name = prod.name; vlabel = vr ? variantLabel(vr) : ''; cost = Number(prod.cost);
      if (code !== old.product_code && !prod.track_imei && prod.stock < 1) throw new Error(`ស្ដុក «${prod.name}» អស់`);
    }
    void sameProd;
    if (imei !== old.imei) {
      if (imei && (await c.query(`SELECT 1 FROM contract_items WHERE imei=$1 AND id<>$2`, [imei, old.id])).rows[0]) throw new Error(`IMEI / Serial ${imei} មានក្នុងកិច្ចសន្យាផ្សេងរួចហើយ`);
      if (old.imei) await c.query(`UPDATE devices SET status='stock', contract='' WHERE imei=$1 AND contract=$2`, [old.imei, a.code]);
      if (imei) {
        const d = (await c.query(`SELECT * FROM devices WHERE imei=$1 FOR UPDATE`, [imei])).rows[0];
        if (d) {
          if (d.product_code !== code) throw new Error(`IMEI ${imei} មិនមែនជារបស់ទំនិញដែលបានជ្រើសទេ`);
          if (d.status !== 'stock') throw new Error(`IMEI ${imei} ត្រូវបានលក់រួចហើយ`);
          await c.query(`UPDATE devices SET status='sold', contract=$2 WHERE imei=$1`, [imei, a.code]);
        } else if ((await productsWithStock('WHERE p.code=$1', [code]))[0]?.track_imei) throw new Error(`IMEI ${imei} មិនមានក្នុងស្ដុកទេ`);
      }
    } else if (code !== old.product_code && imei) {
      throw new Error('ប្តូរទំនិញ ត្រូវប្តូរ IMEI / Serial តាមដែរ');
    }
    await c.query(`UPDATE contract_items SET product_code=$2,product_name=$3,variant=$4,imei=$5,price=$6 WHERE id=$1`, [old.id, code, name, vlabel, imei, price]);
    if (outs[k]) {
      if (cost !== null) await c.query(`UPDATE stock_out SET code=$2,name=$3,cost=$4,price=$5 WHERE id=$1`, [outs[k].id, code, name, cost, price]);
      else await c.query(`UPDATE stock_out SET price=$2 WHERE id=$1`, [outs[k].id, price]);
    }
  }
  const fresh = (await c.query(`SELECT * FROM contract_items WHERE contract=$1 ORDER BY no`, [a.code])).rows;
  const names = fresh.map((i: any) => (i.variant ? `${i.product_name} (${i.variant})` : i.product_name));
  await c.query(`UPDATE contracts SET product_code=$2, product_name=$3, imei=$4, variant=$5, price=$6 WHERE code=$1`,
    [a.code, fresh[0]?.product_code || ct.product_code, fresh.length === 1 ? names[0] : names.join(' + '), fresh.map((i: any) => i.imei).filter(Boolean).join(', '), fresh.length === 1 ? fresh[0].variant : '', r2(fresh.reduce((t: number, i: any) => t + Number(i.price), 0))]);
}

// កែកិច្ចសន្យាទាំងមូលក្នុងម្ដង: ប្រវត្តិទទួលប្រាក់ → ព័ត៌មានអតិថិជន → ទំនិញ → លក្ខខណ្ឌ
async function editAll(c: any, a: any) {
  const ct = (await c.query(`SELECT * FROM contracts WHERE code=$1 FOR UPDATE`, [a.code])).rows[0];
  if (!ct) throw new Error('រកមិនឃើញកិច្ចសន្យា');
  // ១. ប្រវត្តិទទួលប្រាក់
  const edits: any[] = Array.isArray(a.payments) ? a.payments : [];
  if (edits.length) {
    await assertLedger(c, a.code);
    for (const e of edits) {
      const p = (await c.query(`SELECT * FROM income WHERE id=$1 AND source='inst' AND ref=$2 FOR UPDATE`, [e.id, a.code])).rows[0];
      if (!p || /\(ប្រាក់កក់\)$/.test(p.description)) continue;
      if (e.delete) { await c.query(`DELETE FROM income WHERE id=$1`, [p.id]); continue; }
      const amt = r2(Number(e.amount));
      if (!(amt > 0)) throw new Error('ចំនួនទទួលប្រាក់ត្រូវធំជាង 0');
      await c.query(`UPDATE income SET amount=$2,date=COALESCE($3::date,date),method=$4 WHERE id=$1`, [p.id, amt, e.date || null, e.method ?? p.method]);
    }
    await reapply(c, a.code);
  }
  // ២. ព័ត៌មានអតិថិជន
  if (a.customer !== undefined) {
    const customer = String(a.customer || '').trim();
    if (!customer) throw new Error('សូមបញ្ចូលឈ្មោះអតិថិជន');
    await c.query(`UPDATE contracts SET customer=$2,phone=$3,id_no=$4,address=$5,guarantor=$6,g_phone=$7,staff=$8,note=$9,date=COALESCE($10::date,date) WHERE code=$1`,
      [a.code, customer, a.phone || '', a.id_no || '', a.address || '', a.guarantor || '', a.g_phone || '', a.staff || '', a.note || '', a.date || null]);
    if (ct.customer !== customer) {
      await c.query(`UPDATE income SET description=replace(description,$2,$3) WHERE source='inst' AND ref=$1`, [a.code, ct.customer, customer]);
      await c.query(`UPDATE stock_out SET note=$2 WHERE ref=$1 AND type='បង់រំលោះ'`, [a.code, customer]);
    }
  }
  // ៣. ទំនិញ
  await applyItems(c, a);
  // ៤. លក្ខខណ្ឌ (តែបើមានការប្ដូរ)
  const cur = (await c.query(`SELECT * FROM contracts WHERE code=$1`, [a.code])).rows[0];
  const rows = (await c.query(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no`, [a.code])).rows;
  const nextDue = rows.find((x: any) => Number(x.paid) <= 0.005)?.due;
  const t = a.terms;
  let changed = false;
  if (t) {
    changed = Number(t.down) !== Number(cur.down) || Number(t.rate_pct) !== Number(cur.rate_pct) || t.interest_kind !== cur.interest_kind || t.freq !== cur.freq
      || Number(t.months) !== Number(cur.months) || (t.freq === 'custom' && Number(t.step_days) !== Number(cur.step_days))
      || (nextDue && t.first_date && String(nextDue).slice(0, 10) !== String(t.first_date).slice(0, 10));
  }
  const priceChanged = a.items && Number(cur.price) !== Number(ct.price);
  if (changed || priceChanged) return applyTerms(c, { code: a.code, ...(t || {}) });
  return { total: Number(cur.total) };
}

// កំណត់ត្រាប្រាក់ចូល (income) ត្រូវតែស្មើប្រាក់ដែលបានបង់ក្នុងតារាង ទើបអាចកែប្រវត្តិបាន
async function assertLedger(c: any, code: string) {
  const a = (await c.query(`SELECT COALESCE(SUM(amount),0) v FROM income WHERE source='inst' AND ref=$1 AND description NOT LIKE '%(ប្រាក់កក់)'`, [code])).rows[0];
  const b = (await c.query(`SELECT COALESCE(SUM(paid),0) v FROM schedule WHERE contract=$1`, [code])).rows[0];
  if (Math.abs(Number(a.v) - Number(b.v)) > 0.011) throw new Error('កំណត់ត្រាប្រាក់ចូល មិនត្រូវនឹងតារាងបង់ (ទិន្នន័យចាស់) — មិនអាចកែប្រវត្តិបានទេ');
}
// ចែកប្រាក់ទទួលទាំងអស់ទៅតារាងបង់ឡើងវិញ តាមលំដាប់កាលបរិច្ឆេទ
async function reapply(c: any, code: string) {
  const rows = (await c.query(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no FOR UPDATE`, [code])).rows;
  const pays = (await c.query(`SELECT amount::float AS amount, date::text AS date FROM income WHERE source='inst' AND ref=$1 AND description NOT LIKE '%(ប្រាក់កក់)' ORDER BY date, id`, [code])).rows;
  const paid = new Map<number, { p: number; d: string | null }>();
  for (const x of rows) paid.set(x.id, { p: 0, d: null });
  for (const pay of pays) {
    let left = r2(pay.amount);
    for (const x of rows) {
      const st = paid.get(x.id)!;
      const take = Math.min(left, r2(Number(x.amount) - st.p));
      if (take > 0.005) { st.p = r2(st.p + take); st.d = pay.date; left = r2(left - take); }
      if (left <= 0.005) break;
    }
    if (left > 0.005) throw new Error(`ប្រាក់ទទួលលើសនៅខ្វះសរុប (លើស $${left.toFixed(2)})`);
  }
  for (const x of rows) { const st = paid.get(x.id)!; await c.query(`UPDATE schedule SET paid=$2, paid_date=$3 WHERE id=$1`, [x.id, st.p, st.d]); }
}

export const credit = {
  'contracts.list': listContracts,
  'contracts.get': async (a: { code: string }) => {
    const today = todayStr();
    const r = await q1(`SELECT * FROM (${CT_SUM}) x WHERE code=$2`, [today, a.code]);
    if (!r) throw new Error('រកមិនឃើញកិច្ចសន្យា');
    const sch = await q(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no`, [a.code]);
    const s = await q1(`SELECT key,value FROM settings WHERE key='grace_days'`);
    const p = await q1(`SELECT value FROM settings WHERE key='penalty_pct'`);
    const items = await q(`SELECT * FROM contract_items WHERE contract=$1 ORDER BY no`, [a.code]);
    return {
      ...ctShape(r), items,
      grace_days: Number(s?.value ?? 3), penalty_pct: Number(p?.value ?? 5),
      schedule: sch.map((x) => ({ ...x, left: r2(x.amount - x.paid), status: schedStatus(x.due, x.amount, x.paid, today), late_days: x.amount - x.paid > 0.005 && x.due < today ? diffDays(today, x.due) : 0 })),
    };
  },
  'contracts.create': async (a: any) => {
    const customer = String(a.customer || '').trim();
    if (!customer || !String(a.phone || '').trim() || (!a.product_code && !(Array.isArray(a.items) && a.items.length))) throw new Error('សូមបំពេញ ឈ្មោះ ទូរស័ព្ទ និងទំនិញ');
    const months = Math.round(Number(a.months));
    const freq = FREQS.some((f) => f.k === a.freq) ? String(a.freq) : 'month';
    const step = freq === 'custom' ? Math.round(Number(a.step_days)) : periodDays(freq, 0);
    if (freq === 'custom' && !(step >= 1 && step <= 365)) throw new Error('ចំនួនថ្ងៃក្នុងមួយដងត្រូវនៅចន្លោះ 1 ដល់ 365');
    const ik = ['d', 'w', 'm', 't', 'a'].includes(a.interest_kind) ? String(a.interest_kind) : 'm';
    if (!(months >= 1 && months <= (freq === 'month' ? 60 : 400))) throw new Error(`ចំនួនដងត្រូវនៅចន្លោះ 1 ដល់ ${freq === 'month' ? 60 : 400}`);
    const down = Number(a.down) || 0, rate = Number(a.rate_pct) || 0;
    // ទំនិញច្រើនគ្រឿង: a.items = [{product_code,color,size,region,imei,price}] (ឬទំនិញតែមួយតាមវិធីចាស់)
    const rawItems: any[] = Array.isArray(a.items) && a.items.length ? a.items
      : [{ product_code: a.product_code, color: a.color, size: a.size, region: a.region, imei: a.imei, price: a.price }];
    if (rawItems.length > 20) throw new Error('ទំនិញច្រើនពេក (អតិបរមា ២០)');
    const items: { prod: any; vlabel: string; imei: string; price: number }[] = [];
    const need = new Map<string, number>();
    for (const it of rawItems) {
      if (!it.product_code) throw new Error('សូមជ្រើសទំនិញគ្រប់ជួរ');
      const prod = (await productsWithStock('WHERE p.code=$1', [it.product_code]))[0];
      if (!prod) throw new Error('រកមិនឃើញទំនិញ');
      const vr = it.color || it.size || it.region ? findVariant(prod.variants, it.color, it.size, it.region) : undefined;
      if ((it.color || it.size || it.region) && !vr) throw new Error(`«${prod.name}» មិនមានជម្រើសនេះទេ`);
      if (!vr && (prod.variants || []).length) throw new Error(`«${prod.name}»: សូមជ្រើសជម្រើស (ពណ៌ / ទំហំ / កូដប្រទេស)`);
      const imei = String(it.imei || '').trim();
      if (prod.track_imei && !imei) throw new Error(`«${prod.name}» ត្រូវមាន IMEI / Serial`);
      const ip = Number(it.price);
      if (!(ip > 0)) throw new Error(`«${prod.name}»: សូមបញ្ចូលតម្លៃ`);
      items.push({ prod, vlabel: vr ? variantLabel(vr) : '', imei, price: ip });
      need.set(prod.code, (need.get(prod.code) || 0) + 1);
    }
    const imeiList = items.map((i) => i.imei).filter(Boolean);
    if (new Set(imeiList).size !== imeiList.length) throw new Error('IMEI / Serial ស្ទួនក្នុងកិច្ចសន្យាតែមួយ');
    const price = r2(items.reduce((t, i) => t + i.price, 0));
    if (!(price > 0) || down < 0 || down >= price) throw new Error('ប្រាក់កក់ត្រូវតិចជាងតម្លៃលក់សរុប');
    if (rate < 0 || (ik !== 'a' && rate > 100) || (ik === 'a' && rate >= price)) throw new Error('ការប្រាក់មិនត្រឹមត្រូវ');
    for (const [code, n] of Array.from(need.entries())) {
      const pr = items.find((i) => i.prod.code === code)!.prod;
      if (!pr.track_imei && pr.stock < n && !a.force) throw new Error(`ស្ដុក «${pr.name}» មិនគ្រប់ (មាន ${pr.stock} ត្រូវការ ${n})`);
    }
    const prod = items[0].prod;
    const vlabel = items.length === 1 ? items[0].vlabel : '';
    const imei = imeiList.join(', ');
    const names = items.map((i) => (i.vlabel ? `${i.prod.name} (${i.vlabel})` : i.prod.name));
    const product_name = items.length === 1 ? names[0] : names.join(' + ');
    const date = a.date || todayStr();
    const first = a.first_date || (freq === 'month' ? addMonths(date, 1) : addDays(date, periodDays(freq, step)));
    const dates = buildDates(first, months, freq, step, '', '');
    return tx(async (c) => {
      for (const it of items) {
        if (!it.imei) continue;
        if ((await c.query(`SELECT 1 FROM contract_items WHERE imei=$1`, [it.imei])).rows[0]) throw new Error(`IMEI / Serial ${it.imei} មានក្នុងកិច្ចសន្យាមួយផ្សេងរួចហើយ`);
        const d = (await c.query(`SELECT * FROM devices WHERE imei=$1 FOR UPDATE`, [it.imei])).rows[0];
        if (it.prod.track_imei || d) {
          if (!d) throw new Error(`IMEI ${it.imei} មិនមានក្នុងស្ដុកទេ`);
          if (d.product_code !== it.prod.code) throw new Error(`IMEI ${it.imei} មិនមែនជារបស់ទំនិញដែលបានជ្រើសទេ`);
          if (d.status !== 'stock') throw new Error(`IMEI ${it.imei} ត្រូវបានលក់រួចហើយ`);
        }
      }
      const code = await nextCode(c, 'CT', 'CT-', 4);
      const total = r2(price - down + interestAmount(price - down, rate, ik, freq, step, months));
      await c.query(
        `INSERT INTO contracts(code,date,customer,phone,id_no,address,guarantor,g_phone,product_code,product_name,imei,price,down,rate_pct,months,first_date,total,staff,note,freq,step_days,skip,interest_kind,variant)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
        [code, date, customer, String(a.phone).trim(), a.id_no || '', a.address || '', a.guarantor || '', a.g_phone || '', prod.code, product_name, imei, price, down, rate, months, first, total, a.staff || '', a.note || '', freq, step, '', ik, vlabel]);
      const mo = r2(total / months);
      let left = total;
      for (let i = 1; i <= months; i++) {
        const amt = i === months ? r2(left) : mo;
        left = r2(left - amt);
        await c.query(`INSERT INTO schedule(contract,no,due,amount) VALUES($1,$2,$3,$4)`, [code, i, dates[i - 1], amt]);
      }
      let no = 0;
      for (const it of items) {
        no++;
        await c.query(`INSERT INTO contract_items(contract,no,product_code,product_name,variant,imei,price) VALUES($1,$2,$3,$4,$5,$6,$7)`,
          [code, no, it.prod.code, it.prod.name, it.vlabel, it.imei, it.price]);
        if (it.imei && (await c.query(`SELECT 1 FROM devices WHERE imei=$1`, [it.imei])).rows[0])
          await c.query(`UPDATE devices SET status='sold', contract=$2 WHERE imei=$1`, [it.imei, code]);
        await c.query(`INSERT INTO stock_out(date,type,ref,code,name,qty,cost,price,staff,note) VALUES($1,'បង់រំលោះ',$2,$3,$4,1,$5,$6,$7,$8)`,
          [date, code, it.prod.code, it.prod.name, it.prod.cost, it.price, a.staff || '', customer]);
      }
      await incomeRow(c, date, 'បង់រំលោះ', `${code} ${customer} (ប្រាក់កក់)`, down, 'inst', code);
      await c.query(`INSERT INTO customers(name,phone,address) VALUES($1,$2,$3) ON CONFLICT(name) DO NOTHING`, [customer, String(a.phone).trim(), a.address || '']);
      // ចម្លងរូបអត្តសញ្ញាណប័ណ្ណ / រូបអតិថិជន ពីកិច្ចសន្យាចាស់
      if (a.copy_images_from) {
        await c.query(`INSERT INTO images(owner_type,owner_id,label,name,thumb,data)
          SELECT 'contract',$1,label,name,thumb,data FROM images WHERE owner_type='contract' AND owner_id=$2 AND label NOT LIKE 'ឯកសារ%' ORDER BY id LIMIT 20`, [code, String(a.copy_images_from)]);
      }
      return { code, total, monthly: mo };
    });
  },
  // កែព័ត៌មានអតិថិជន / កិច្ចសន្យា (Admin) — មិនប៉ះពាល់លុយ
  'contracts.update': async (a: any) => {
    const customer = String(a.customer || '').trim();
    if (!customer) throw new Error('សូមបញ្ចូលឈ្មោះអតិថិជន');
    return tx(async (c) => {
      const old = (await c.query(`SELECT * FROM contracts WHERE code=$1 FOR UPDATE`, [a.code])).rows[0];
      if (!old) throw new Error('រកមិនឃើញកិច្ចសន្យា');
      await c.query(`UPDATE contracts SET customer=$2,phone=$3,id_no=$4,address=$5,guarantor=$6,g_phone=$7,staff=$8,note=$9,date=COALESCE($10::date,date) WHERE code=$1`,
        [a.code, customer, a.phone || '', a.id_no || '', a.address || '', a.guarantor || '', a.g_phone || '', a.staff || '', a.note || '', a.date || null]);
      if (old.customer !== customer) {
        await c.query(`UPDATE income SET description=replace(description,$2,$3) WHERE source='inst' AND ref=$1`, [a.code, old.customer, customer]);
        await c.query(`UPDATE stock_out SET note=$2 WHERE ref=$1 AND type='បង់រំលោះ'`, [a.code, customer]);
      }
      return true;
    });
  },
  // ប្រវត្តិទទួលប្រាក់បង់រំលោះ (រួមទាំងប្រាក់កក់)
  'contracts.payments': async (a: { code: string }) =>
    (await q(`SELECT id,date::text AS date,description,amount::float AS amount,method FROM income WHERE source='inst' AND ref=$1 ORDER BY date, id`, [a.code]))
      .map((r) => ({ ...r, is_down: /\(ប្រាក់កក់\)$/.test(r.description) })),
  'contracts.payments.update': async (a: { id: number; amount: number; date?: string; method?: string }) => tx(async (c) => {
    const p = (await c.query(`SELECT * FROM income WHERE id=$1 AND source='inst' FOR UPDATE`, [a.id])).rows[0];
    if (!p) throw new Error('រកមិនឃើញកំណត់ត្រា');
    if (/\(ប្រាក់កក់\)$/.test(p.description)) throw new Error('ប្រាក់កក់ កែតាមប៊ូតុង «កែលក្ខខណ្ឌ» ក្នុងកិច្ចសន្យា');
    const amt = r2(Number(a.amount));
    if (!(amt > 0)) throw new Error('សូមបញ្ចូលចំនួនទឹកប្រាក់');
    await assertLedger(c, p.ref);
    await c.query(`UPDATE income SET amount=$2,date=COALESCE($3::date,date),method=$4 WHERE id=$1`, [a.id, amt, a.date || null, a.method ?? p.method]);
    await reapply(c, p.ref);
    return true;
  }),
  'contracts.payments.delete': async (a: { id: number }) => tx(async (c) => {
    const p = (await c.query(`SELECT * FROM income WHERE id=$1 AND source='inst' FOR UPDATE`, [a.id])).rows[0];
    if (!p) throw new Error('រកមិនឃើញកំណត់ត្រា');
    if (/\(ប្រាក់កក់\)$/.test(p.description)) throw new Error('ប្រាក់កក់ កែតាមប៊ូតុង «កែលក្ខខណ្ឌ» ក្នុងកិច្ចសន្យា');
    await assertLedger(c, p.ref);
    await c.query(`DELETE FROM income WHERE id=$1`, [a.id]);
    await reapply(c, p.ref);
    return true;
  }),
  // កែលក្ខខណ្ឌ (Admin): ប្រាក់ដែលបានបង់ហើយរក្សាទុក · ប្រាក់នៅសល់ គិតឡើងវិញចាប់ពីពេលកែ
  // កែប្រាក់ដែលបានប្រមូលក្នុងលើកណាមួយ (Admin): លើស ឬខ្វះ ត្រូវបន្តទៅលើកបន្ទាប់ — សរុបកិច្ចសន្យាមិនប្ដូរ
  'schedule.adjust': async (a: { id: number; paid: number; date?: string; method?: string }) => tx(async (c) => {
    const t = (await c.query(`SELECT * FROM schedule WHERE id=$1 FOR UPDATE`, [a.id])).rows[0];
    if (!t) throw new Error('រកមិនឃើញលើកនេះ');
    const code = t.contract;
    const ct = (await c.query(`SELECT * FROM contracts WHERE code=$1 FOR UPDATE`, [code])).rows[0];
    const X = r2(Number(a.paid));
    if (!(X >= 0)) throw new Error('ចំនួនមិនត្រឹមត្រូវ');
    await assertLedger(c, code);
    const date = a.date || todayStr();
    const a0 = r2(Number(t.amount)), p0 = r2(Number(t.paid));
    const d = r2(X - p0);
    // ១. ប្រាក់ចូល: បន្ថែម ឬកាត់បន្ថយ ឲ្យស្មើប្រាក់ដែលបានប្រមូលក្នុងលើកនេះ
    if (d > 0.005) await incomeRow(c, date, 'បង់រំលោះ', `${code} ${ct.customer} (លើកទី ${t.no})`, d, 'inst', code, a.method || '');
    else if (d < -0.005) {
      let cut = -d;
      const ins = (await c.query(`SELECT id,amount FROM income WHERE source='inst' AND ref=$1 AND description NOT LIKE '%(ប្រាក់កក់)' ORDER BY date DESC, id DESC FOR UPDATE`, [code])).rows;
      for (const r of ins) {
        if (cut <= 0.005) break;
        const take = Math.min(cut, Number(r.amount));
        if (take >= Number(r.amount) - 0.005) await c.query(`DELETE FROM income WHERE id=$1`, [r.id]);
        else await c.query(`UPDATE income SET amount=amount-$2 WHERE id=$1`, [r.id, take]);
        cut = r2(cut - take);
      }
    }
    // ២. លើកនេះ: បិទតាមចំនួនដែលបានប្រមូល
    await c.query(`UPDATE schedule SET amount=$2, paid=$2, paid_date=$3 WHERE id=$1`, [t.id, X, X > 0 ? date : null]);
    // ៣. ផ្ទេរផ្នែកលើស/ខ្វះ ទៅលើកបន្ទាប់
    let carry = r2(a0 - X); // >0 ខ្វះ → បន្ថែមលើកបន្ទាប់ · <0 លើស → ដកពីលើកបន្ទាប់
    const next = (await c.query(`SELECT * FROM schedule WHERE contract=$1 AND no>$2 ORDER BY no FOR UPDATE`, [code, t.no])).rows;
    if (carry > 0.005) {
      if (next.length) await c.query(`UPDATE schedule SET amount=amount+$2 WHERE id=$1`, [next[0].id, carry]);
      else {
        const due = buildDates(String(t.due).slice(0, 10), 2, ct.freq || 'month', ct.step_days || 30, '', '')[1];
        await c.query(`INSERT INTO schedule(contract,no,due,amount) VALUES($1,$2,$3,$4)`, [code, t.no + 1, due, carry]);
      }
    } else if (carry < -0.005) {
      let ex = -carry;
      for (const r of next) {
        if (ex <= 0.005) break;
        const room = r2(Number(r.amount) - Number(r.paid));
        const cut = Math.min(ex, room);
        if (cut > 0.005) {
          const na = r2(Number(r.amount) - cut);
          if (na <= 0.005 && Number(r.paid) <= 0.005) await c.query(`DELETE FROM schedule WHERE id=$1`, [r.id]);
          else await c.query(`UPDATE schedule SET amount=$2 WHERE id=$1`, [r.id, na]);
          ex = r2(ex - cut);
        }
      }
      if (ex > 0.005) throw new Error(`ប្រាក់ប្រមូលលើសសរុបកិច្ចសន្យា (លើស $${ex.toFixed(2)})`);
    }
    if (X <= 0.005) await c.query(`DELETE FROM schedule WHERE id=$1`, [t.id]); // មិនបានប្រមូលអ្វីសោះ → ផ្ទេរទាំងស្រុងទៅលើកបន្ទាប់
    // ៤. លេខលើក និងចំនួនដង ឲ្យត្រឹមត្រូវ
    const all = (await c.query(`SELECT id FROM schedule WHERE contract=$1 ORDER BY no, id`, [code])).rows;
    for (let i = 0; i < all.length; i++) await c.query(`UPDATE schedule SET no=$2 WHERE id=$1`, [all[i].id, i + 1]);
    await c.query(`UPDATE contracts SET months=$2, note=CASE WHEN note='' THEN $3 ELSE note || ' · ' || $3 END WHERE code=$1`,
      [code, all.length, `កែលើកទី ${t.no} ${todayStr()} ($${a0.toFixed(2)} → $${X.toFixed(2)})`]);
    return { carry };
  }),
  'contracts.edit': async (a: any) => tx((c) => editAll(c, a)),
  'contracts.reschedule': async (a: any) => tx(async (c) => { await applyItems(c, a); return applyTerms(c, a); }),
  // អតិថិជនចាស់: បញ្ជីអតិថិជនមានកិច្ចសន្យា (ទិន្នន័យចុងក្រោយ) សម្រាប់បំពេញស្វ័យប្រវត្តិ
  'contracts.customers': async () =>
    q(`SELECT DISTINCT ON (c.customer) c.customer AS name, c.phone, c.id_no, c.address, c.guarantor, c.g_phone, c.code AS last_code,
         (SELECT count(*) FROM contracts x WHERE x.customer=c.customer)::int AS n
       FROM contracts c ORDER BY c.customer, c.date DESC, c.code DESC`),
  // ប្រវត្តិកិច្ចសន្យារបស់អតិថិជន (តាមឈ្មោះ ឬទូរស័ព្ទ)
  'contracts.history': async (a: { customer?: string; phone?: string }) => {
    const name = String(a.customer || '').trim(), phone = String(a.phone || '').trim();
    if (!name && !phone) return [];
    const rows = (await q(`SELECT * FROM (${CT_SUM}) x WHERE ($2<>'' AND lower(customer)=lower($2)) OR ($3<>'' AND phone=$3) ORDER BY date DESC, code DESC`, [todayStr(), name, phone])).map(ctShape);
    return rows;
  },
  // បង់ផ្ដាច់: បង់ទាំងអស់ម្ដង (អាចបញ្ចុះតម្លៃ ដោយបង់តិចជាងនៅខ្វះ)
  'contracts.payoff': async (a: { code: string; amount?: number; date?: string; method?: string }) => {
    return tx(async (c) => {
      const ct = (await c.query(`SELECT * FROM contracts WHERE code=$1 FOR UPDATE`, [a.code])).rows[0];
      if (!ct) throw new Error('រកមិនឃើញកិច្ចសន្យា');
      const rows = (await c.query(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no FOR UPDATE`, [a.code])).rows;
      const remain = r2(rows.reduce((s: number, x: any) => s + (x.amount - x.paid), 0));
      if (remain <= 0.005) throw new Error('កិច្ចសន្យានេះបង់គ្រប់ហើយ');
      const amt = r2(a.amount === undefined || a.amount === null || (a.amount as any) === '' ? remain : Number(a.amount));
      if (!(amt > 0) || amt > remain + 0.005) throw new Error(`ចំនួនមិនត្រឹមត្រូវ (នៅខ្វះ ${remain.toFixed(2)})`);
      const date = a.date || todayStr();
      const discount = r2(remain - amt);
      let left = amt;
      for (const x of rows) {
        const take = Math.min(left, r2(x.amount - x.paid));
        if (take > 0.005) { await c.query(`UPDATE schedule SET paid=$2, paid_date=$3 WHERE id=$1`, [x.id, r2(x.paid + take), date]); left = r2(left - take); }
      }
      if (discount > 0.005) {
        // បញ្ចុះតម្លៃ: ដកផ្នែកដែលមិនបង់ចេញពីតារាង និងសរុបកិច្ចសន្យា
        const fresh = (await c.query(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no`, [a.code])).rows;
        for (const x of fresh) {
          if (x.amount - x.paid > 0.005) {
            if (x.paid > 0.005) await c.query(`UPDATE schedule SET amount=paid WHERE id=$1`, [x.id]);
            else await c.query(`DELETE FROM schedule WHERE id=$1`, [x.id]);
          }
        }
        await c.query(`UPDATE contracts SET total=total-$2 WHERE code=$1`, [a.code, discount]);
      }
      const note = `បង់ផ្ដាច់ ${date}${discount > 0.005 ? ` (បញ្ចុះ $${discount.toFixed(2)})` : ''}`;
      await c.query(`UPDATE contracts SET note=CASE WHEN note='' THEN $2 ELSE note || ' · ' || $2 END WHERE code=$1`, [a.code, note]);
      await incomeRow(c, date, 'បង់រំលោះ', `${a.code} ${ct.customer} (បង់ផ្ដាច់)`, amt, 'inst', a.code, a.method || '');
      return { paid: amt, discount };
    });
  },
  'contracts.delete': async (a: { code: string }) => {
    await tx(async (c) => {
      await c.query(`UPDATE devices SET status='stock', contract='' WHERE contract=$1`, [a.code]);
      await c.query(`DELETE FROM stock_out WHERE ref=$1 AND type='បង់រំលោះ'`, [a.code]);
      await c.query(`DELETE FROM income WHERE source='inst' AND ref=$1`, [a.code]);
      await c.query(`DELETE FROM images WHERE owner_type='contract' AND owner_id=$1`, [a.code]);
      await c.query(`DELETE FROM contracts WHERE code=$1`, [a.code]);
    });
    return true;
  },
  'contracts.pay': async (a: { code: string; amount: number; date?: string; method?: string }) => {
    return tx(async (c) => {
      const ct = (await c.query(`SELECT * FROM contracts WHERE code=$1`, [a.code])).rows[0];
      if (!ct) throw new Error('រកមិនឃើញកិច្ចសន្យា');
      const rows = (await c.query(`SELECT * FROM schedule WHERE contract=$1 ORDER BY no FOR UPDATE`, [a.code])).rows;
      const remain = r2(rows.reduce((s, x) => s + (x.amount - x.paid), 0));
      const amt = r2(Number(a.amount));
      if (!(amt > 0) || amt > remain + 0.005) throw new Error(`ចំនួនមិនត្រឹមត្រូវ (នៅខ្វះ ${remain.toFixed(2)})`);
      const date = a.date || todayStr();
      let left = amt;
      for (const x of rows) {
        const take = Math.min(left, r2(x.amount - x.paid));
        if (take > 0.005) {
          await c.query(`UPDATE schedule SET paid=$2, paid_date=$3 WHERE id=$1`, [x.id, r2(x.paid + take), date]);
          left = r2(left - take);
          if (left <= 0.005) break;
        }
      }
      await incomeRow(c, date, 'បង់រំលោះ', `${a.code} ${ct.customer}`, amt, 'inst', a.code, a.method || '');
      return { paid: amt, remain: r2(remain - amt) };
    });
  },
  // monthly schedule rows (all contracts)
  'schedule.list': async (a: any = {}) => {
    const today = todayStr();
    const [f, t] = periodRange(a.period || 'all', a.from, a.to, today);
    const rows = await q(
      `SELECT s.*, c.customer, c.phone, c.g_phone, c.guarantor, c.product_name, c.imei, c.staff, c.freq, c.step_days FROM schedule s JOIN contracts c ON c.code=s.contract
       WHERE s.due BETWEEN $1 AND $2 ORDER BY s.due, s.contract, s.no`, [f, t]);
    let out = rows.map((x) => ({ ...x, left: r2(x.amount - x.paid), status: schedStatus(x.due, x.amount, x.paid, today), late_days: x.amount - x.paid > 0.005 && x.due < today ? diffDays(today, x.due) : 0 }));
    if (a.status) out = out.filter((r) => r.status === a.status);
    if (a.q) out = out.filter((r) => `${r.contract} ${r.customer} ${r.phone}`.toLowerCase().includes(String(a.q).toLowerCase()));
    return out;
  },
  // collection list: unpaid rows by due window
  'collect.list': async (a: any = {}) => {
    const today = todayStr();
    let f = '0001-01-01', t = '9999-12-31';
    switch (a.period) {
      case 'today': f = t = today; break;
      case 'week': f = today; t = addDays(today, 6); break;
      case 'month': f = today.slice(0, 8) + '01'; t = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0)).toISOString().slice(0, 10); break;
      case 'late': t = addDays(today, -1); break;
      case 'duenow': t = today; break; // ថ្ងៃនេះ + យឺត (មិនទាន់បង់មុនថ្ងៃនេះ)
      case 'range': f = a.from || f; t = a.to || t; break;
    }
    const rows = await q(
      `SELECT s.*, c.customer, c.phone, c.g_phone, c.guarantor, c.product_name, c.imei, c.staff, c.freq, c.step_days FROM schedule s JOIN contracts c ON c.code=s.contract
       WHERE ($3::boolean OR s.amount-s.paid>0.005) AND s.due BETWEEN $1 AND $2 ORDER BY s.due, s.contract, s.no`, [f, t, a.status === 'បានបង់']);
    let out = rows.map((x) => ({ ...x, freq_label: freqLabel(x.freq || 'month', x.step_days), left: r2(x.amount - x.paid), status: schedStatus(x.due, x.amount, x.paid, today), late_days: x.due < today ? diffDays(today, x.due) : 0 }));
    if (a.status) out = out.filter((r) => r.status === a.status);
    if (a.freq) out = out.filter((r) => (r.freq || 'month') === a.freq);
    if (a.staff) out = out.filter((r) => r.staff === a.staff);
    if (a.q) out = out.filter((r) => `${r.contract} ${r.customer} ${r.phone} ${r.g_phone} ${r.staff}`.toLowerCase().includes(String(a.q).toLowerCase()));
    return out;
  },

  // ---- repairs
  'repairs.list': async (a: any = {}) => {
    const [f, t] = periodRange(a.period || 'all', a.from, a.to);
    const rows = await q(
      `SELECT r.*, COALESCE((SELECT SUM(s.qty*s.price) FROM stock_out s WHERE s.type='ជួសជុល' AND s.ref=r.code),0) AS parts
       FROM repairs r WHERE r.date BETWEEN $1 AND $2 ORDER BY r.date DESC, r.code DESC`, [f, t]);
    let out = rows.map((r) => ({ ...r, parts: r2(r.parts), total: r2(r.labor + r.parts), left: r2(r.labor + r.parts - r.paid) }));
    if (a.status) out = out.filter((r) => r.status === a.status);
    if (a.q) out = out.filter((r) => `${r.code} ${r.customer} ${r.phone} ${r.device} ${r.imei} ${r.issue}`.toLowerCase().includes(String(a.q).toLowerCase()));
    return out;
  },
  'repairs.save': async (a: any) => {
    if (!String(a.customer || '').trim()) throw new Error('សូមបញ្ចូលឈ្មោះអតិថិជន');
    return tx(async (c) => {
      let code = a.code;
      const vals = [a.date || todayStr(), a.customer.trim(), a.phone || '', a.device || '', a.imei || '', a.issue || '', Number(a.labor) || 0, Number(a.paid) || 0,
        a.status || 'កំពុងជួសជុល', a.date_out || null, a.tech || '', a.note || ''];
      if (a.isNew || !code) {
        code = await nextCode(c, 'RP', 'RP-', 4);
        await c.query(`INSERT INTO repairs(code,date,customer,phone,device,imei,issue,labor,paid,status,date_out,tech,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`, [code, ...vals]);
      } else {
        await c.query(`UPDATE repairs SET date=$2,customer=$3,phone=$4,device=$5,imei=$6,issue=$7,labor=$8,paid=$9,status=$10,date_out=$11,tech=$12,note=$13 WHERE code=$1`, [code, ...vals]);
      }
      await syncRepairIncome(c, code);
      return { code };
    });
  },
  'repairs.delete': async (a: { code: string }) => {
    await tx(async (c) => {
      await c.query(`DELETE FROM income WHERE source='repair' AND ref=$1`, [a.code]);
      await c.query(`DELETE FROM stock_out WHERE type='ជួសជុល' AND ref=$1`, [a.code]);
      await c.query(`DELETE FROM repairs WHERE code=$1`, [a.code]);
    });
    return true;
  },
  'repairs.pay': async (a: { code: string; amount: number; date?: string }) => {
    return tx(async (c) => {
      const r = (await c.query(`SELECT * FROM repairs WHERE code=$1 FOR UPDATE`, [a.code])).rows[0];
      if (!r) throw new Error('រកមិនឃើញការជួសជុល');
      await c.query(`UPDATE repairs SET paid=paid+$2 WHERE code=$1`, [a.code, Number(a.amount)]);
      await syncRepairIncome(c, a.code, a.date);
      return true;
    });
  },
  'repairs.addPart': async (a: { code: string; product_code: string; qty: number; price?: number; staff?: string }) => {
    const p = (await productsWithStock('WHERE p.code=$1', [a.product_code]))[0];
    if (!p) throw new Error('រកមិនឃើញទំនិញ');
    const qty = Number(a.qty);
    if (!(qty > 0)) throw new Error('ចំនួនត្រូវធំជាង 0');
    if (p.stock < qty) throw new Error(`ស្ដុកមិនគ្រប់ (មាន ${p.stock})`);
    await q(`INSERT INTO stock_out(date,type,ref,code,name,qty,cost,price,staff,note) VALUES($1,'ជួសជុល',$2,$3,$4,$5,$6,$7,$8,'')`,
      [todayStr(), a.code, p.code, p.name, qty, p.cost, a.price !== undefined && a.price !== null ? Number(a.price) : p.price, a.staff || '']);
    return true;
  },
  'repairs.parts': async (a: { code: string }) => q(`SELECT * FROM stock_out WHERE type='ជួសជុល' AND ref=$1 ORDER BY id`, [a.code]),
};

async function syncRepairIncome(c: any, code: string, date?: string) {
  const r = (await c.query(`SELECT paid, customer FROM repairs WHERE code=$1`, [code])).rows[0];
  const posted = (await c.query(`SELECT COALESCE(SUM(amount),0) s FROM income WHERE source='repair' AND ref=$1`, [code])).rows[0].s;
  const diff = r2(r.paid - posted);
  if (diff > 0.005) await incomeRow(c, date || todayStr(), 'ជួសជុល', `${code} ${r.customer}`, diff, 'repair', code);
  else if (diff < -0.005) {
    // paid was reduced: remove auto income rows and re-post once
    await c.query(`DELETE FROM income WHERE source='repair' AND ref=$1`, [code]);
    await incomeRow(c, date || todayStr(), 'ជួសជុល', `${code} ${r.customer}`, r.paid, 'repair', code);
  }
}
