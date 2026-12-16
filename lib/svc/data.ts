import { q, tx } from '../db';
import { addDays, todayStr, r2, addMonths } from '../util';
import { createInvoice } from './invoices';
import { credit } from './credit';

const TABLES = ['lists', 'products', 'devices', 'suppliers', 'customers', 'invoices', 'invoice_lines', 'payments', 'contracts', 'schedule', 'repairs', 'stock_out', 'income', 'expense', 'staff', 'counters', 'images', 'product_variants'];
const TX_TABLES = ['payments', 'invoice_lines', 'invoices', 'devices', 'schedule', 'contracts', 'repairs', 'stock_out', 'income', 'expense', 'products', 'suppliers', 'customers', 'staff', 'counters', 'images', 'product_variants'];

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
    out.settings = await q(`SELECT * FROM settings WHERE key<>'pin' AND key<>'smtp_pass' AND key<>'bk_resend_key'`);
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

// ---------- ទិន្នន័យគម្រូ ----------
// [code, name, brand, category, model, cost, price, wholesale, min_stock, color, warranty, track_imei]
const P: any[] = [
  ['P001', 'iPhone 15', 'Apple', 'ទូរស័ព្ទ', '', 640, 729, 690, 2, 'ខ្មៅ', 12, true],
  ['P002', 'iPhone 14', 'Apple', 'ទូរស័ព្ទ', '', 520, 599, 565, 2, 'ខៀវ', 12, true],
  ['P003', 'Samsung Galaxy A55 5G', 'Samsung', 'ទូរស័ព្ទ', '8/256GB', 320, 389, 360, 2, 'ស្វាយ', 12, true],
  ['P004', 'Samsung Galaxy S24', 'Samsung', 'ទូរស័ព្ទ', '8/256GB', 610, 699, 660, 1, 'ខ្មៅ', 12, true],
  ['P005', 'Xiaomi Redmi Note 13', 'Xiaomi', 'ទូរស័ព្ទ', '8/256GB', 150, 189, 170, 3, 'ខៀវ', 12, true],
  ['P006', 'OPPO Reno 11', 'OPPO', 'ទូរស័ព្ទ', '8/256GB', 260, 319, 290, 2, 'ប្រាក់', 12, true],
  ['P007', 'Vivo Y36', 'Vivo', 'ទូរស័ព្ទ', '8/128GB', 135, 169, 150, 2, 'ស', 12, true],
  ['P008', 'iPad 10th Gen 64GB', 'Apple', 'ថេប្លេត', '64GB', 330, 399, 365, 1, 'ប្រាក់', 12, true],
  ['P009', 'Realme C55', 'Realme', 'ទូរស័ព្ទ', '6/128GB', 110, 159, 130, 2, 'ខ្មៅ', 12, true],
  ['P010', 'Tecno Spark 20', 'Tecno', 'ទូរស័ព្ទ', '8/128GB', 85, 129, 105, 3, 'បៃតង', 12, true],
  ['A001', 'AirPods Pro 2', 'Apple', 'កាស និងស្ព្រីកឺ', '', 180, 229, 205, 3, 'ស', 6, false],
  ['A002', 'ខ្សែសាក Type-C Anker', 'Anker', 'ឆ្នាំងសាក និងខ្សែ', '1m', 3, 6, 4.5, 20, '', 3, false],
  ['A003', 'ឆ្នាំងសាក 20W', 'Apple', 'ឆ្នាំងសាក និងខ្សែ', '20W', 12, 18, 15, 10, 'ស', 6, false],
  ['A004', 'ស្រោម iPhone 15', 'ទូទៅ', 'ស្រោម និងកញ្ចក់', '', 2, 5, 3.5, 20, '', 0, false],
  ['A005', 'កញ្ចក់ការពារអេក្រង់', 'ទូទៅ', 'ស្រោម និងកញ្ចក់', '', 1, 3, 2, 30, '', 0, false],
  ['A006', 'Power Bank 10000mAh', 'Xiaomi', 'Power Bank', '10000mAh', 14, 22, 18, 5, 'ខ្មៅ', 6, false],
  ['A007', 'កាសប៊្លូធូស Baseus', 'Baseus', 'កាស និងស្ព្រីកឺ', '', 12, 19, 15, 5, 'ខ្មៅ', 6, false],
  ['G001', 'អេក្រង់ iPhone 13 (គ្រឿងបន្លាស់)', 'Apple', 'គ្រឿងបន្លាស់', '', 75, 110, 95, 2, '', 0, false],
  ['G002', 'ថ្ម iPhone 11 (គ្រឿងបន្លាស់)', 'Apple', 'គ្រឿងបន្លាស់', '', 20, 35, 28, 3, '', 0, false],
  ['G003', 'អេក្រង់ Samsung A54 (គ្រឿងបន្លាស់)', 'Samsung', 'គ្រឿងបន្លាស់', '', 60, 95, 80, 2, '', 0, false],
];
// ជម្រើសពណ៌ / ទំហំ គម្រូ [ពណ៌, ទំហំ, ដើម, លក់, លក់ដុំ]
const VAR: Record<string, [string, string, string, number, number, number][]> = {
  P001: [['ខ្មៅ', '128GB', 'LL/A', 640, 729, 690], ['ខ្មៅ', '128GB', 'ZP/A', 650, 739, 700], ['ខ្មៅ', '256GB', 'LL/A', 700, 799, 750], ['ខ្មៅ', '256GB', 'ZP/A', 710, 809, 760], ['ស', '256GB', 'LL/A', 700, 799, 750], ['ស', '256GB', 'CH/A', 720, 819, 770], ['ខៀវ', '512GB', 'LL/A', 840, 949, 900], ['ខៀវ', '512GB', 'ZP/A', 855, 965, 915]],
  P002: [['ខៀវ', '128GB', 'LL/A', 520, 599, 565], ['ខៀវ', '128GB', 'ZP/A', 530, 609, 575], ['ស្វាយ', '128GB', 'LL/A', 520, 599, 565], ['ខៀវ', '256GB', 'LL/A', 590, 679, 640], ['ខៀវ', '256GB', 'CH/A', 600, 689, 650]],
  P005: [['ខៀវ', '8/256GB', '', 150, 189, 170], ['ខ្មៅ', '8/256GB', '', 150, 189, 170], ['បៃតង', '12/512GB', '', 190, 239, 215]],
};
const pickVar = (code: string, n: number) => { const l = VAR[code]; if (!l) return null; const v = l[n % l.length]; return { color: v[0], size: v[1], region: v[2], cost: v[3], price: v[4] }; };
const priceOf = (code: string) => P.find((x) => x[0] === code)![6] as number;
const costOf = (code: string) => P.find((x) => x[0] === code)![5] as number;
const isTrk = (code: string) => P.find((x) => x[0] === code)![11] as boolean;

const SUP: [string, string, string][] = [
  ['ក្រុមហ៊ុន ចែកចាយទូរស័ព្ទ ភ្នំពេញ', '023 111 222', 'ភ្នំពេញ'], ['Mobile Plus Wholesale', '012 888 999', 'ភ្នំពេញ'], ['Accessory Hub Cambodia', '096 777 666', 'ភ្នំពេញ'],
  ['Apple Premium Reseller', '023 222 111', 'ភ្នំពេញ'], ['Samsung Distributor KH', '023 333 222', 'ភ្នំពេញ'], ['Xiaomi Store Cambodia', '012 444 111', 'ភ្នំពេញ'],
  ['OPPO Vivo Trading', '011 555 222', 'ភ្នំពេញ'], ['Realme Cambodia', '010 666 333', 'ភ្នំពេញ'], ['Tecno Infinix Supply', '015 777 444', 'ភ្នំពេញ'],
  ['iPad Tablet Center', '069 888 555', 'ភ្នំពេញ'], ['Anker Official Dealer', '012 999 666', 'ភ្នំពេញ'], ['Baseus Cambodia', '097 111 777', 'ភ្នំពេញ'],
  ['Case & Glass Wholesale', '098 222 888', 'ភ្នំពេញ'], ['Power Bank Depot', '081 333 999', 'ភ្នំពេញ'], ['AirPods Import Co.', '077 444 000', 'ភ្នំពេញ'],
  ['Charger King', '092 555 121', 'ភ្នំពេញ'], ['Audio Zone Wholesale', '085 666 232', 'ភ្នំពេញ'], ['ហាងគ្រឿងបន្លាស់ ទួលគោក', '012 777 343', 'ទួលគោក'],
  ['Spare Parts Hub', '096 888 454', 'ភ្នំពេញ'], ['ហាងគ្រឿងបន្លាស់ ផ្សារថ្មី', '017 999 565', 'ផ្សារថ្មី'],
];
const SN = ['ចាន់', 'ជា', 'ហេង', 'គឹម', 'វ៉ន', 'យូ', 'សុខ', 'ពៅ', 'ឈួន', 'លី', 'ស៊ន', 'ហ៊ុន', 'ទេព', 'ម៉ម', 'រឿន', 'សៅ', 'ឡុង', 'អ៊ុំ', 'នួន', 'ប៊ុន'];
const GM = ['ដារ៉ា', 'សុភាព', 'សុខា', 'ស្រីនាង', 'សុភ័ក្ត្រ', 'ស្រីលក្ខណ៍', 'វណ្ណៈ', 'សុណ្ណារ៉ា', 'សុផល', 'ម៉េងហួត', 'វណ្ណា', 'សៃលា', 'ចន្ទ្រា', 'សុវណ្ណ', 'ពិសិដ្ឋ', 'គន្ធា', 'ម៉ាលីន', 'សំអាត', 'បូរ៉ា', 'ធីតា'];
const NAMES: string[] = Array.from({ length: 40 }, (_, i) => `${i % 2 === 0 ? 'លោក' : 'អ្នកស្រី'} ${SN[i % 20]} ${GM[(i * 7 + (i >= 20 ? 3 : 0)) % 20]}`);
const PH = (i: number) => `0${['12', '85', '96', '97', '69', '77', '10', '81'][i % 8]} ${String(100 + ((i * 37) % 900))} ${String(100 + ((i * 91) % 900))}`;

async function loadSample(step: number) {
  const today = todayStr();
  const d0 = (d: number) => addDays(today, -d);
  const take = async (code: string, n: number): Promise<string[]> => (await q(`SELECT imei FROM devices WHERE product_code=$1 AND status='stock' ORDER BY imei LIMIT $2`, [code, n])).map((r) => r.imei);

  if (step === 1) {
    await resetAll();
    for (const p of P) await q(`INSERT INTO products(code,name,brand,category,model,cost,price,wholesale,min_stock,color,warranty,track_imei) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, p);
    const ORG: Record<string, [string, string]> = { P001: ['ចិន', 'CN'], P002: ['ចិន', 'CN'], P003: ['វៀតណាម', 'VN'], P004: ['វៀតណាម', 'VN'], P005: ['ចិន', 'CN'], P006: ['ចិន', 'CN'], P007: ['ឥណ្ឌា', 'IN'], P008: ['ចិន', 'CN'], P009: ['ចិន', 'CN'], P010: ['ចិន', 'CN'],
      A001: ['ចិន', 'CN'], A002: ['ចិន', 'CN'], A003: ['វៀតណាម', 'VN'], A004: ['ចិន', 'CN'], A005: ['ចិន', 'CN'], A006: ['ចិន', 'CN'], A007: ['ចិន', 'CN'], G001: ['ចិន', 'CN'], G002: ['ចិន', 'CN'], G003: ['កូរ៉េខាងត្បូង', 'KR'] };
    for (const [code, o] of Object.entries(ORG)) await q(`UPDATE products SET origin=$2, origin_code=$3 WHERE code=$1`, [code, o[0], o[1]]);
    for (const [code, vs] of Object.entries(VAR)) for (const v of vs) await q(`INSERT INTO product_variants(product_code,color,size,region,cost,price,wholesale) VALUES($1,$2,$3,$4,$5,$6,$7)`, [code, ...v]);
    for (const x of SUP) await q(`INSERT INTO suppliers(name,phone,address) VALUES($1,$2,$3)`, x);
    for (const x of [['S001', 'សុខា', 'អ្នកគ្រប់គ្រង', '012 111 222', 450], ['S002', 'វិបុល', 'អ្នកលក់', '012 222 333', 250], ['S003', 'រតនា', 'ជាងជួសជុល', '012 333 444', 300], ['S004', 'ស្រីនាង', 'គណនេយ្យ', '012 444 555', 280]])
      await q(`INSERT INTO staff(code,name,role,phone,start_date,salary) VALUES($1,$2,$3,$4,$5,$6)`, [...x.slice(0, 4), d0(400), x[4]]);
  }

  // ២. ទិញចូល ២២ វិក្កយបត្រ (ទូរស័ព្ទ ១០ · គ្រឿងបន្លាស់/គ្រឿងបន្ថែម ៧ · គ្រឿងបន្លាស់ជួសជុល ៣ · ចម្រុះ ២)
  if (step === 2) {
    let seed = 1;
    const buy = async (d: number, si: number, lines: [string, number][], paidFrac = 1) => {
      const ls = lines.map(([code, qty]) => ({ code, qty, price: costOf(code), imeis: isTrk(code) ? imeiGen(seed++, qty) : [] }));
      const total = ls.reduce((t, l) => t + l.qty * l.price, 0);
      await createInvoice('buy', { date: d0(d), party: SUP[si][0], phone: SUP[si][1], staff: 'សុខា', method: 'ABA', lines: ls, pay_mode: paidFrac >= 1 ? 'full' : 'custom', paid: paidFrac >= 1 ? 0 : r2(total * paidFrac) });
    };
    for (let i = 0; i < 10; i++) await buy(90 - i * 3, i, [[`P${String(i + 1).padStart(3, '0')}`, 6]], i % 4 === 3 ? 0.5 : 1);
    const acc: [string, number][] = [['A001', 6], ['A002', 40], ['A003', 20], ['A004', 40], ['A005', 60], ['A006', 12], ['A007', 12]];
    for (let i = 0; i < 7; i++) await buy(58 - i * 3, 10 + i, [acc[i]], i === 2 ? 0 : 1);
    for (let i = 0; i < 3; i++) await buy(32 - i * 5, 17 + i, [[`G00${i + 1}`, 10]], i === 1 ? 0.5 : 1);
    await buy(10, 3, [['A001', 3], ['A006', 6]]);
    await buy(4, 12, [['G001', 5], ['G002', 5]], 0);
  }

  // ៣. លក់ ២០ វិក្កយបត្រ
  if (step === 3) {
    const sale = async (d: number, ni: number, items: [string, number][], mode: 'full' | 'custom' = 'full', paid = 0, method = 'សាច់ប្រាក់') => {
      const lines: any[] = [];
      for (const [code, qty] of items) {
        const pv = pickVar(code, ni);
        lines.push({ code, qty, price: pv ? pv.price : priceOf(code), color: pv?.color, size: pv?.size, region: pv?.region, imeis: isTrk(code) ? await take(code, qty) : [] });
      }
      await createInvoice('sale', { date: d0(d), party: NAMES[ni], phone: PH(ni), address: 'ភ្នំពេញ', staff: ni % 2 ? 'វិបុល' : 'សុខា', method, lines, pay_mode: mode, paid });
    };
    const S: [number, number, [string, number][], 'full' | 'custom', number, string][] = [
      [38, 0, [['P001', 1], ['A004', 1], ['A005', 1]], 'full', 0, 'សាច់ប្រាក់'],
      [35, 1, [['P002', 1], ['A003', 1]], 'custom', 300, 'ABA'],
      [32, 2, [['P003', 1], ['A005', 1]], 'full', 0, 'Wing'],
      [29, 3, [['P004', 1], ['A004', 1]], 'custom', 400, 'ACLEDA'],
      [27, 4, [['P005', 1], ['A002', 1]], 'full', 0, 'សាច់ប្រាក់'],
      [25, 5, [['P006', 1]], 'custom', 100, 'ABA'],
      [22, 6, [['P007', 1], ['A005', 1]], 'full', 0, 'សាច់ប្រាក់'],
      [20, 7, [['P008', 1]], 'full', 0, 'ធនាគារ'],
      [18, 8, [['P009', 1], ['A004', 1]], 'full', 0, 'Wing'],
      [15, 9, [['P010', 1], ['A002', 1]], 'custom', 50, 'សាច់ប្រាក់'],
      [14, 10, [['A001', 1]], 'full', 0, 'ABA'],
      [12, 11, [['A006', 2], ['A002', 3]], 'full', 0, 'សាច់ប្រាក់'],
      [10, 12, [['A007', 1], ['A005', 2]], 'full', 0, 'Wing'],
      [9, 13, [['A003', 2], ['A002', 2]], 'full', 0, 'សាច់ប្រាក់'],
      [7, 14, [['A001', 1]], 'custom', 100, 'ABA'],
      [6, 15, [['A004', 3], ['A005', 3]], 'full', 0, 'សាច់ប្រាក់'],
      [4, 16, [['A006', 1], ['A007', 1]], 'full', 0, 'ACLEDA'],
      [3, 17, [['G001', 1]], 'full', 0, 'សាច់ប្រាក់'],
      [1, 18, [['A002', 2], ['A003', 1]], 'custom', 0, 'សាច់ប្រាក់'],
      [0, 19, [['A005', 2], ['A004', 1]], 'full', 0, 'សាច់ប្រាក់'],
    ];
    for (const [d, ni, items, mode, paid, m] of S) await sale(d, ni, items, mode, paid, m);
  }

  // ៤. បង់រំលោះ ២០ អតិថិជន (ទូទាត់ផ្ដាច់ · ដល់ថ្ងៃនេះ · ជិតដល់ · យឺត · មិនទាន់ដល់ ...)
  if (step === 4) {
    // [ថ្ងៃចុះកិច្ចសន្យា, ឈ្មោះ, ទំនិញ, កក់, ការប្រាក់, ដង, freq, ik, step, ថ្ងៃទី១ (ថ្ងៃមុន), បានបង់ប៉ុន្មានដង]
    const C: [number, number, string, number, number, number, string, string, number, number, number][] = [
      [150, 20, 'P001', 300, 3, 3, 'month', 'm', 30, 120, 3],   // បង់ផ្ដាច់
      [140, 21, 'P002', 200, 2, 6, 'month', 'm', 30, 110, 6],   // បង់ផ្ដាច់
      [100, 22, 'P003', 100, 3, 6, 'month', 'm', 30, 70, 2],    // យឺត ១ ដង
      [90, 23, 'P004', 250, 2, 9, 'month', 'm', 30, 60, 2],     // ត្រូវបង់ថ្ងៃនេះ
      [70, 24, 'P005', 50, 3, 6, 'month', 'm', 30, 40, 1],      // យឺត ១ ដង
      [60, 25, 'P006', 80, 3, 6, 'month', 'm', 30, 30, 0],      // យឺត មិនទាន់បង់
      [45, 26, 'P007', 40, 4, 6, 'month', 'm', 30, 15, 0],      // យឺត ១៥ ថ្ងៃ
      [30, 27, 'P008', 90, 2, 6, 'month', 'm', 30, 0, 0],       // ត្រូវបង់ថ្ងៃនេះ
      [20, 28, 'P009', 30, 3, 6, 'month', 'm', 30, -3, 0],      // ជិតដល់ (៣ ថ្ងៃ)
      [15, 29, 'P010', 20, 3, 4, 'month', 'm', 30, -10, 0],     // មិនទាន់ដល់
      [150, 30, 'P001', 400, 2, 6, 'month', 'm', 30, -27, 0],   // ទើបចុះ មិនទាន់ដល់
      [56, 31, 'P002', 150, 1, 8, 'week', 'w', 7, 49, 5],       // បង់ប្រចាំសប្ដាហ៍ យឺត
      [40, 32, 'P003', 100, 0.1, 10, 'week', 'd', 7, 28, 4],    // ប្រាក់ថ្ងៃ ត្រូវបង់ថ្ងៃនេះ
      [35, 33, 'P004', 200, 12, 6, 'custom', 't', 10, 25, 2],   // ១០ ថ្ងៃម្ដង ការប្រាក់សរុប
      [25, 34, 'P005', 60, 15, 4, 'month', 'a', 30, -5, 0],     // ការប្រាក់ជាលុយ
      [80, 35, 'P006', 120, 3, 6, 'month', 'm', 30, 50, 6],     // បង់ផ្ដាច់មុនកំណត់
      [12, 36, 'P007', 70, 3, 6, 'month', 'm', 30, -18, 0],     // មិនទាន់ដល់
      [200, 37, 'P008', 150, 2, 12, 'month', 'm', 30, 170, 5],  // យឺត ១ ដង
      [180, 38, 'P009', 20, 3, 6, 'month', 'm', 30, 150, 1],    // យឺតខ្លាំង
      [5, 39, 'P010', 0, 3, 3, 'month', 'm', 30, -25, 0],       // ទើបចុះ
    ];
    for (const [sd, ni, code, down, rate, months, freq, ik, stp, firstD, payN] of C) {
      const im = isTrk(code) ? (await take(code, 1))[0] : '';
      const pv = pickVar(code, ni);
      const cprice = pv ? pv.price : priceOf(code);
      const r: any = await credit['contracts.create']({
        date: d0(sd), customer: NAMES[ni], phone: PH(ni), id_no: `0${10 + (ni % 20)} ${100 + ni * 7} ${200 + ni * 11}`, address: 'ភូមិត្រពាំងថ្លឹង សង្កាត់ច្បារអំពៅ ភ្នំពេញ',
        guarantor: NAMES[(ni + 5) % 40], g_phone: PH(ni + 3), product_code: code, imei: im, price: cprice, color: pv?.color, size: pv?.size, region: pv?.region, down, rate_pct: rate, months, freq, step_days: stp,
        interest_kind: ik, first_date: addDays(today, -firstD), staff: ni % 2 ? 'វិបុល' : 'សុខា',
      });
      if (payN >= months) await credit['contracts.payoff']({ code: r.code, date: d0(Math.max(0, firstD - 5)) });
      else if (payN > 0) await credit['contracts.pay']({ code: r.code, amount: r2(r.monthly * payN), date: d0(Math.max(0, firstD - 2)), method: 'សាច់ប្រាក់' });
    }
  }

  // ៥. ជួសជុល ២០ record
  if (step === 5) {
    // [ថ្ងៃ, ឈ្មោះ, ឧបករណ៍, បញ្ហា, ថ្លៃជាង, បានបង់, ស្ថានភាព, គ្រឿងបន្លាស់]
    const R: [number, number, string, string, number, number, string, string][] = [
      [45, 20, 'iPhone 13', 'ប្ដូរអេក្រង់', 15, 125, 'ប្រគល់ហើយ', 'G001'],
      [42, 1, 'iPhone 11', 'ប្ដូរថ្ម', 8, 43, 'ប្រគល់ហើយ', 'G002'],
      [40, 2, 'Samsung A54', 'ប្ដូរអេក្រង់បែក', 20, 115, 'ប្រគល់ហើយ', 'G003'],
      [36, 3, 'iPhone 12', 'ជួសជុលរន្ធសាក', 12, 12, 'ប្រគល់ហើយ', ''],
      [33, 4, 'Redmi Note 11', 'ទូរស័ព្ទមិនបើក', 10, 10, 'ប្រគល់ហើយ', ''],
      [30, 5, 'OPPO A57', 'ដំឡើងកម្មវិធីឡើងវិញ', 5, 5, 'ប្រគល់ហើយ', ''],
      [27, 6, 'iPhone 11', 'ប្ដូរថ្ម', 8, 43, 'ប្រគល់ហើយ', 'G002'],
      [24, 7, 'Vivo Y21', 'ឡើងទឹក', 18, 18, 'ប្រគល់ហើយ', ''],
      [20, 8, 'iPhone 13', 'ប្ដូរអេក្រង់', 15, 0, 'ជួសជុលរួច', 'G001'],
      [18, 9, 'Samsung A54', 'ប្ដូរអេក្រង់', 20, 50, 'ជួសជុលរួច', 'G003'],
      [15, 10, 'iPad 9', 'ប្ដូរកញ្ចក់ទុយអាល់', 25, 0, 'ជួសជុលរួច', ''],
      [14, 11, 'iPhone XR', 'ប្ដូរថ្ម', 8, 20, 'ជួសជុលរួច', 'G002'],
      [10, 12, 'Realme 9', 'ឡើងទឹក', 20, 0, 'កំពុងជួសជុល', ''],
      [8, 13, 'iPhone 12 Pro', 'ជួសជុលមុខងារសំឡេង', 14, 0, 'កំពុងជួសជុល', ''],
      [6, 14, 'Tecno Spark 10', 'ទូរស័ព្ទបិទដោយខ្លួនឯង', 10, 5, 'កំពុងជួសជុល', ''],
      [4, 15, 'Huawei P30', 'ជួសជុល Board', 30, 0, 'កំពុងជួសជុល', ''],
      [7, 16, 'iPhone 13 Pro', 'ប្ដូរអេក្រង់ OLED', 25, 30, 'រង់ចាំគ្រឿងបន្លាស់', ''],
      [5, 17, 'Samsung S21', 'ប្ដូរកាមេរ៉ា', 22, 0, 'រង់ចាំគ្រឿងបន្លាស់', ''],
      [2, 18, 'Infinix Hot 30', 'ប្ដូរថ្ម', 8, 0, 'រង់ចាំគ្រឿងបន្លាស់', ''],
      [12, 19, 'Nokia C21', 'មិនអាចជួសជុលបាន', 0, 0, 'បោះបង់', ''],
    ];
    for (const [d, ni, dev, issue, labor, paid, status, part] of R) {
      const r: any = await credit['repairs.save']({
        isNew: true, date: d0(d), customer: NAMES[ni % 40], phone: PH(ni), device: dev, issue, labor, paid, status, tech: 'រតនា',
        date_out: status === 'ប្រគល់ហើយ' ? d0(Math.max(0, d - 3)) : '',
      });
      if (part) await credit['repairs.addPart']({ code: r.code, product_code: part, qty: 1, staff: 'រតនា' });
    }
  }

  // ៦. ចំណូល ចំណាយ ... (យ៉ាងតិច ២០ record)
  if (step === 6) {
    const E: [number, string, string, number][] = [];
    for (let m = 0; m < 3; m++) {
      E.push([85 - m * 30, 'ឈ្នួលហាង', `ឈ្នួលហាងខែទី ${3 - m}`, 400]);
      E.push([84 - m * 30, 'ប្រាក់ខែបុគ្គលិក', 'ប្រាក់ខែបុគ្គលិក ៤ នាក់', 1280]);
      E.push([80 - m * 30, 'ទឹកភ្លើង', 'ទឹក ភ្លើង', 70 + m * 8]);
      E.push([78 - m * 30, 'អ៊ីនធឺណិត', 'Wi-Fi ប្រចាំខែ', 25]);
    }
    E.push([50, 'ផ្សព្វផ្សាយ', 'Facebook Ads', 40], [34, 'ផ្សព្វផ្សាយ', 'បោះពុម្ពប័ណ្ណផ្សព្វផ្សាយ', 25], [26, 'ដឹកជញ្ជូន', 'ថ្លៃដឹកទំនិញពីឃ្លាំង', 12], [18, 'ទិញសម្ភារៈ', 'ក្រដាសព្រីន និងស្ទីកគ័រ', 18],
      [11, 'ដឹកជញ្ជូន', 'ថ្លៃដឹកទំនិញ', 15], [7, 'ផ្សព្វផ្សាយ', 'Facebook Ads', 40], [3, 'ចំណាយផ្សេងៗ', 'ទឹកផឹក និងកាហ្វេភ្ញៀវ', 9], [1, 'ទិញសម្ភារៈ', 'ឧបករណ៍ជួសជុល (ឈុតទួណឺវីស)', 22]);
    for (const [d, cat, desc, amt] of E) await q(`INSERT INTO expense(date,category,description,amount,method) VALUES($1,$2,$3,$4,'សាច់ប្រាក់')`, [d0(d), cat, desc, amt]);
    const I: [number, string, string, number][] = [
      [80, 'ចំណូលផ្សេងៗ', 'កម្រៃពីការបញ្ជូនលុយ', 18], [75, 'លក់គ្រឿងបន្លាស់', 'លក់ថ្មជំនួសដោយផ្ទាល់', 35], [70, 'ចំណូលផ្សេងៗ', 'សេវាដំឡើងកម្មវិធី', 10], [65, 'លក់គ្រឿងបន្លាស់', 'លក់ខ្សែសាក', 12],
      [60, 'ចំណូលផ្សេងៗ', 'សេវាផ្ទេរទិន្នន័យ', 8], [55, 'លក់គ្រឿងបន្លាស់', 'លក់កញ្ចក់ការពារ ៥ សន្លឹក', 15], [50, 'ចំណូលផ្សេងៗ', 'សេវាដោះសោទូរស័ព្ទ', 20], [45, 'លក់គ្រឿងបន្លាស់', 'លក់ស្រោម ៣ ដុំ', 15],
      [40, 'ចំណូលផ្សេងៗ', 'កម្រៃពីការបញ្ជូនលុយ', 22], [36, 'ចំណូលផ្សេងៗ', 'សេវាសម្អាតទូរស័ព្ទ', 6], [32, 'លក់គ្រឿងបន្លាស់', 'លក់ឆ្នាំងសាក', 18], [28, 'ចំណូលផ្សេងៗ', 'សេវាបន្ថែម Contact', 4],
      [24, 'ចំណូលផ្សេងៗ', 'កម្រៃបញ្ចូលទឹកប្រាក់ទូរស័ព្ទ', 14], [21, 'លក់គ្រឿងបន្លាស់', 'លក់ថ្មជំនួសដោយផ្ទាល់', 35], [17, 'ចំណូលផ្សេងៗ', 'សេវាដំឡើងកម្មវិធី', 10], [13, 'ចំណូលផ្សេងៗ', 'កម្រៃពីការបញ្ជូនលុយ', 25],
      [10, 'លក់គ្រឿងបន្លាស់', 'លក់កាសប៊្លូធូស', 19], [8, 'ចំណូលផ្សេងៗ', 'សេវាផ្ទេរទិន្នន័យ', 8], [5, 'ចំណូលផ្សេងៗ', 'កម្រៃបញ្ចូលទឹកប្រាក់ទូរស័ព្ទ', 16], [3, 'លក់គ្រឿងបន្លាស់', 'លក់ខ្សែសាក', 12],
      [2, 'ចំណូលផ្សេងៗ', 'សេវាសម្អាតទូរស័ព្ទ', 6], [0, 'ចំណូលផ្សេងៗ', 'កម្រៃពីការបញ្ជូនលុយ', 20],
    ];
    for (const [d, cat, desc, amt] of I) await q(`INSERT INTO income(date,category,description,amount,method,source) VALUES($1,$2,$3,$4,'សាច់ប្រាក់','manual')`, [d0(d), cat, desc, amt]);
    for (const [d, code, nm, qty, type, note] of [[16, 'A004', 'ស្រោម iPhone 15', 2, 'ខូច/បាត់', 'ខូចពេលដឹក'], [9, 'A005', 'កញ្ចក់ការពារអេក្រង់', 3, 'ប្រើផ្ទាល់ខ្លួន', 'ដាក់បង្ហាញក្នុងហាង'], [4, 'A006', 'Power Bank 10000mAh', 1, 'ផ្សេងៗ', 'ជូនអតិថិជន VIP']] as [number, string, string, number, string, string][])
      await q(`INSERT INTO stock_out(date,type,ref,code,name,qty,cost,price,staff,note) VALUES($1,$2,'',$3,$4,$5,$6,$7,'សុខា',$8)`, [d0(d), type, code, nm, qty, costOf(code), priceOf(code), note]);
    await q(`INSERT INTO settings(key,value) VALUES('sample_loaded','1') ON CONFLICT(key) DO UPDATE SET value='1'`);
  }
  void addMonths;
}
