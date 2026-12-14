import { q, tx } from '../db';
import { addDays, todayStr, r2, addMonths } from '../util';
import { createInvoice } from './invoices';
import { credit } from './credit';

const TABLES = ['lists', 'products', 'devices', 'suppliers', 'customers', 'invoices', 'invoice_lines', 'payments', 'contracts', 'schedule', 'repairs', 'stock_out', 'income', 'expense', 'staff', 'counters', 'images'];
const TX_TABLES = ['payments', 'invoice_lines', 'invoices', 'devices', 'schedule', 'contracts', 'repairs', 'stock_out', 'income', 'expense', 'products', 'suppliers', 'customers', 'staff', 'counters', 'images'];

export async function resetAll() {
  await tx(async (c) => {
    await c.query(`TRUNCATE ${TX_TABLES.join(',')} RESTART IDENTITY CASCADE`);
    await c.query(`INSERT INTO settings(key,value) VALUES('sample_loaded','0') ON CONFLICT(key) DO UPDATE SET value='0'`);
  });
}

export const data = {
  'data.export': async () => {
    const out: Record<string, any[]> = {};
    for (const t of TABLES) out[t] = await q(`SELECT * FROM ${t}`);
    out.settings = await q(`SELECT * FROM settings WHERE key<>'pin'`);
    return { app: 'phoneshop', version: 1, exported_at: new Date().toISOString(), tables: out };
  },
  'data.import': async (a: { tables: Record<string, any[]> }) => {
    if (!a?.tables || typeof a.tables !== 'object') throw new Error('ឯកសារ backup មិនត្រឹមត្រូវ');
    await tx(async (c) => {
      await c.query(`TRUNCATE ${TX_TABLES.join(',')},lists RESTART IDENTITY CASCADE`);
      await c.query(`DELETE FROM settings WHERE key<>'pin'`);
      const order = ['settings', ...TABLES];
      for (const t of order) {
        const rows = a.tables[t];
        if (!Array.isArray(rows) || rows.length === 0) continue;
        if (t === 'settings') {
          for (const r of rows) if (r.key !== 'pin') await c.query(`INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, [r.key, r.value]);
          continue;
        }
        await c.query(`INSERT INTO ${t} SELECT * FROM jsonb_populate_recordset(NULL::${t}, $1::jsonb)`, [JSON.stringify(rows)]);
      }
      for (const [t] of [['invoice_lines'], ['payments'], ['schedule'], ['stock_out'], ['income'], ['expense'], ['staff'], ['suppliers'], ['customers']]) {
        await c.query(`SELECT setval(pg_get_serial_sequence('${t}','id'), COALESCE((SELECT max(id) FROM ${t}),0)+1, false)`);
      }
    });
    return true;
  },
  'data.reset': async () => { await resetAll(); return true; },
  'data.sample': async (a: { step?: number } = {}) => { await loadSample(a.step || 1); return true; },
};

function imeiGen(seed: number, n: number) {
  return Array.from({ length: n }, (_, i) => '3569' + String(38035000 + seed * 100 + i).padStart(11, '0'));
}

async function loadSample(step: number) {
  if (step === 1) await resetAll();
  const today = todayStr();
  const P: any[] = [
    ['P001', 'iPhone 15 128GB', 'Apple', 'ទូរស័ព្ទ', '128GB', 640, 729, 690, 2, 'ខ្មៅ', 12, true],
    ['P002', 'iPhone 14 128GB', 'Apple', 'ទូរស័ព្ទ', '128GB', 520, 599, 565, 2, 'ខៀវ', 12, true],
    ['P003', 'Samsung Galaxy A55 5G', 'Samsung', 'ទូរស័ព្ទ', '8/256GB', 320, 389, 360, 2, 'ស្វាយ', 12, true],
    ['P004', 'Samsung Galaxy S24', 'Samsung', 'ទូរស័ព្ទ', '8/256GB', 610, 699, 660, 1, 'ខ្មៅ', 12, true],
    ['P005', 'Xiaomi Redmi Note 13', 'Xiaomi', 'ទូរស័ព្ទ', '8/256GB', 150, 189, 170, 3, 'ខៀវ', 12, true],
    ['P006', 'OPPO Reno 11', 'OPPO', 'ទូរស័ព្ទ', '8/256GB', 260, 319, 290, 2, 'ប្រាក់', 12, true],
    ['P007', 'Vivo Y36', 'Vivo', 'ទូរស័ព្ទ', '8/128GB', 135, 169, 150, 2, 'ស', 12, true],
    ['P008', 'iPad 10th Gen 64GB', 'Apple', 'ថេប្លេត', '64GB', 330, 399, 365, 1, 'ប្រាក់', 12, true],
    ['A001', 'AirPods Pro 2', 'Apple', 'កាស និងស្ព្រីកឺ', '', 180, 229, 205, 3, 'ស', 6, false],
    ['A002', 'ខ្សែសាក Type-C Anker', 'Anker', 'ឆ្នាំងសាក និងខ្សែ', '1m', 3, 6, 4.5, 20, '', 3, false],
    ['A003', 'ឆ្នាំងសាក 20W', 'Apple', 'ឆ្នាំងសាក និងខ្សែ', '20W', 12, 18, 15, 10, 'ស', 6, false],
    ['A004', 'ស្រោម iPhone 15', 'ទូទៅ', 'ស្រោម និងកញ្ចក់', '', 2, 5, 3.5, 20, '', 0, false],
    ['A005', 'កញ្ចក់ការពារអេក្រង់', 'ទូទៅ', 'ស្រោម និងកញ្ចក់', '', 1, 3, 2, 30, '', 0, false],
    ['A006', 'Power Bank 10000mAh', 'Xiaomi', 'Power Bank', '10000mAh', 14, 22, 18, 5, 'ខ្មៅ', 6, false],
    ['A007', 'កាសប៊្លូធូស Baseus', 'Baseus', 'កាស និងស្ព្រីកឺ', '', 12, 19, 15, 5, 'ខ្មៅ', 6, false],
    ['G001', 'អេក្រង់ iPhone 13 (គ្រឿងបន្លាស់)', 'Apple', 'គ្រឿងបន្លាស់', '', 75, 110, 95, 2, '', 0, false],
    ['G002', 'ថ្ម iPhone 11 (គ្រឿងបន្លាស់)', 'Apple', 'គ្រឿងបន្លាស់', '', 20, 35, 28, 3, '', 0, false],
  ];
  if (step === 1) {
  for (const p of P) {
    await q(`INSERT INTO products(code,name,brand,category,model,cost,price,wholesale,min_stock,color,warranty,track_imei) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11]]);
  }
  for (const s of [['ក្រុមហ៊ុន ចែកចាយទូរស័ព្ទ ភ្នំពេញ', '023 111 222', 'ភ្នំពេញ'], ['Mobile Plus Wholesale', '012 888 999', 'ភ្នំពេញ'], ['Accessory Hub Cambodia', '096 777 666', 'ភ្នំពេញ']])
    await q(`INSERT INTO suppliers(name,phone,address) VALUES($1,$2,$3)`, s);
  for (const s of [['S001', 'សុខា', 'អ្នកគ្រប់គ្រង', '012 111 222', 450], ['S002', 'វិបុល', 'អ្នកលក់', '012 222 333', 250], ['S003', 'រតនា', 'ជាងជួសជុល', '012 333 444', 300], ['S004', 'ស្រីនាង', 'គណនេយ្យ', '012 444 555', 280]])
    await q(`INSERT INTO staff(code,name,role,phone,start_date,salary) VALUES($1,$2,$3,$4,$5,$6)`, [...s.slice(0, 4), addDays(today, -400), s[4]]);

  const imeiOf: Record<string, string[]> = {};
  const buy = async (d: number, party: string, ph: string, lines: [string, number, number][], paidAll = true) => {
    const ls = lines.map(([code, qty, price], i) => {
      const trk = P.find((p) => p[0] === code)![11];
      const ims = trk ? imeiGen(Object.keys(imeiOf).length * 10 + i + d, qty) : [];
      imeiOf[code] = [...(imeiOf[code] || []), ...ims];
      return { code, qty, price, imeis: ims };
    });
    await createInvoice('buy', { date: addDays(today, -d), party, phone: ph, staff: 'សុខា', method: 'ABA', lines: ls, pay_mode: paidAll ? 'full' : 'custom', paid: 0 });
  };
  await buy(60, 'ក្រុមហ៊ុន ចែកចាយទូរស័ព្ទ ភ្នំពេញ', '023 111 222', [['P001', 6, 640], ['P002', 4, 520], ['P003', 5, 320], ['P004', 2, 610], ['P008', 2, 330]]);
  await buy(45, 'Mobile Plus Wholesale', '012 888 999', [['P005', 8, 150], ['P006', 4, 260], ['P007', 5, 135]], false);
  await buy(30, 'Accessory Hub Cambodia', '096 777 666', [['A001', 6, 180], ['A002', 40, 3], ['A003', 20, 12], ['A004', 40, 2], ['A005', 60, 1], ['A006', 12, 14], ['A007', 12, 12], ['G001', 4, 75], ['G002', 8, 20]]);

  }
  const take = async (code: string, n: number): Promise<string[]> => (await q(`SELECT imei FROM devices WHERE product_code=$1 AND status='stock' ORDER BY imei LIMIT $2`, [code, n])).map((r) => r.imei);
  const sale = async (d: number, cu: string, ph: string, staff: string, lines: any[], mode: 'full' | 'custom' = 'full', paid = 0, method = 'សាច់ប្រាក់') => {
    for (const l of lines) if (P.find((p) => p[0] === l.code)![11]) l.imeis = await take(l.code, l.qty);
    await createInvoice('sale', { date: addDays(today, -d), party: cu, phone: ph, address: 'ភ្នំពេញ', staff, method, lines, pay_mode: mode, paid });
  };
  const ln = (code: string, qty: number, price: number, extra: any = {}) => {
    const trk = P.find((p) => p[0] === code)![11];
    void trk;
    return { code, qty, price, imeis: [] as string[], ...extra };
  };
  if (step === 2) {
  await sale(28, 'លោក ចាន់ ដារ៉ា', '012 600 700', 'វិបុល', [ln('P001', 1, 729), ln('A004', 1, 5), ln('A005', 1, 3)]);
  await sale(26, 'អ្នកស្រី ជា សុភាព', '081 555 666', 'វិបុល', [ln('P003', 1, 389), ln('A003', 1, 18)], 'custom', 200, 'ABA');
  await sale(22, 'លោក ហេង សុខា', '097 222 333', 'សុខា', [ln('P005', 2, 189), ln('A002', 2, 6)]);
  await sale(20, 'អ្នកស្រី គឹម ស្រីនាង', '023 456 789', 'វិបុល', [ln('A001', 1, 229, { discount: 5 })], 'full', 0, 'Wing');
  await sale(17, 'លោក វ៉ន សុភ័ក្ត្រ', '092 100 200', 'សុខា', [ln('P002', 1, 599), ln('A007', 1, 19)]);
  await sale(14, 'អ្នកស្រី យូ ស្រីលក្ខណ៍', '069 987 123', 'វិបុល', [ln('P006', 1, 319)], 'custom', 100, 'ABA');
  await sale(11, 'លោក សុខ វណ្ណៈ', '010 321 654', 'សុខា', [ln('A006', 2, 22), ln('A002', 3, 6), ln('A005', 3, 3, { free: true })]);
  await sale(8, 'លោក ពៅ សុណ្ណារ៉ា', '077 321 654', 'វិបុល', [ln('P007', 1, 169), ln('A004', 1, 5)]);
  await sale(5, 'អ្នកស្រី ឈួន សុផល', '015 888 111', 'សុខា', [ln('P004', 1, 699)], 'custom', 300, 'ACLEDA');
  await sale(3, 'លោក លី ម៉េងហួត', '012 909 808', 'វិបុល', [ln('P005', 1, 189), ln('A003', 1, 18)]);
  await sale(1, 'អ្នកស្រី ស៊ន សុខា', '012 765 432', 'សុខា', [ln('P008', 1, 399)]);
  await sale(0, 'អតិថិជនទូទៅ', '', 'វិបុល', [ln('A002', 2, 6), ln('A005', 2, 3), ln('A004', 1, 5)]);

  }
  if (step === 3) {
  const ct = async (d: number, cu: string, ph: string, idn: string, g: string, gp: string, code: string, price: number, down: number, rate: number, months: number, firstD: number, payN: number) => {
    const im = (await take(code, 1))[0];
    const r: any = await credit['contracts.create']({
      date: addDays(today, -d), customer: cu, phone: ph, id_no: idn, address: 'ភូមិត្រពាំងថ្លឹង សង្កាត់ច្បារអំពៅ ភ្នំពេញ', guarantor: g, g_phone: gp,
      product_code: code, imei: im, price, down, rate_pct: rate, months, first_date: addDays(today, -firstD), staff: 'សុខា',
    });
    if (payN > 0) await credit['contracts.pay']({ code: r.code, amount: r2(r.monthly * payN), date: addDays(today, -Math.max(0, firstD - 2)) });
  };
  await ct(75, 'លោក ស៊ន វណ្ណា', '098 777 888', '010 123 456', 'អ្នកស្រី ស៊ន សុខា', '012 765 432', 'P001', 729, 292, 2, 9, 45, 2);
  await ct(40, 'អ្នកស្រី គឹម ស្រីនាង', '023 456 789', '020 654 321', 'លោក គឹម សុភា', '011 222 333', 'P003', 389, 120, 2.5, 6, 10, 0);
  await ct(10, 'លោក ហ៊ុន សៃលា', '085 666 777', '030 111 222', 'អ្នកស្រី ហ៊ុន ចន្ថា', '092 333 444', 'P005', 189, 60, 3, 6, -20, 0);

  const rp = async (d: number, cu: string, ph: string, dev: string, issue: string, labor: number, paid: number, status: string, tech: string) => {
    await credit['repairs.save']({ isNew: true, date: addDays(today, -d), customer: cu, phone: ph, device: dev, issue, labor, paid, status, tech });
  };
  await rp(12, 'លោក ស៊ន វណ្ណា', '098 777 888', 'iPhone 13', 'ប្ដូរអេក្រង់', 15, 100, 'ប្រគល់ហើយ', 'រតនា');
  await credit['repairs.addPart']({ code: 'RP-0001', product_code: 'G001', qty: 1, staff: 'រតនា' });
  await rp(4, 'អ្នកស្រី ជា សុភាព', '081 555 666', 'iPhone 11', 'ប្ដូរថ្ម', 8, 0, 'កំពុងជួសជុល', 'រតនា');
  await credit['repairs.addPart']({ code: 'RP-0002', product_code: 'G002', qty: 1, staff: 'រតនា' });
  await rp(1, 'លោក សុខ វណ្ណៈ', '010 321 654', 'Samsung A54', 'ចូលទឹក', 20, 0, 'រង់ចាំគ្រឿងបន្លាស់', 'រតនា');

  }
  if (step === 4) {
  const exp: [number, string, string, number][] = [[28, 'ឈ្នួលហាង', 'ឈ្នួលហាងខែនេះ', 400], [27, 'ប្រាក់ខែបុគ្គលិក', 'ប្រាក់ខែបុគ្គលិក ៤ នាក់', 1280], [20, 'ទឹកភ្លើង', 'ទឹក ភ្លើង', 85], [15, 'អ៊ីនធឺណិត', 'Wi-Fi ប្រចាំខែ', 25], [6, 'ផ្សព្វផ្សាយ', 'Facebook Ads', 40], [2, 'ដឹកជញ្ជូន', 'ថ្លៃដឹកទំនិញ', 12]];
  for (const [d, cat, desc, amt] of exp) await q(`INSERT INTO expense(date,category,description,amount,method) VALUES($1,$2,$3,$4,'សាច់ប្រាក់')`, [addDays(today, -d), cat, desc, amt]);
  await q(`INSERT INTO income(date,category,description,amount,method,source) VALUES($1,'ចំណូលផ្សេងៗ','កម្រៃពីការបញ្ជូនលុយ',18,'សាច់ប្រាក់','manual')`, [addDays(today, -9)]);
  for (const [d, code, nm, qty, cost, price, type, note] of [[16, 'A004', 'ស្រោម iPhone 15', 2, 2, 5, 'ខូច/បាត់', 'ខូចពេលដឹក'], [9, 'A005', 'កញ្ចក់ការពារអេក្រង់', 3, 1, 3, 'ប្រើផ្ទាល់ខ្លួន', 'ដាក់បង្ហាញក្នុងហាង'], [4, 'A006', 'Power Bank 10000mAh', 1, 14, 22, 'ផ្សេងៗ', 'ជូនអតិថិជន VIP']] as [number, string, string, number, number, number, string, string][])
    await q(`INSERT INTO stock_out(date,type,ref,code,name,qty,cost,price,staff,note) VALUES($1,$2,'',$3,$4,$5,$6,$7,'សុខា',$8)`, [addDays(today, -d), type, code, nm, qty, cost, price, note]);
  for (const [d, cat, desc, amt] of [[21, 'លក់គ្រឿងបន្លាស់', 'លក់ថ្មជំនួសដោយផ្ទាល់', 35], [13, 'ចំណូលផ្សេងៗ', 'សេវាដំឡើងកម្មវិធី', 12], [3, 'ចំណូលផ្សេងៗ', 'កម្រៃពីការបញ្ជូនលុយ', 22]] as [number, string, string, number][])
    await q(`INSERT INTO income(date,category,description,amount,method,source) VALUES($1,$2,$3,$4,'សាច់ប្រាក់','manual')`, [addDays(today, -d), cat, desc, amt]);
  await q(`INSERT INTO expense(date,category,description,amount,method) VALUES($1,'ទិញសម្ភារៈ','ក្រដាសព្រីន និងស្ទីកគ័រ',18,'សាច់ប្រាក់')`, [addDays(today, -7)]);
  await q(`INSERT INTO settings(key,value) VALUES('sample_loaded','1') ON CONFLICT(key) DO UPDATE SET value='1'`);
  }
  void addMonths;
}
