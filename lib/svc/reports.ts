import { q, q1, tx } from '../db';
import { r2, todayStr, periodRange, addDays, monthStart } from '../util';
import { INV_SUM, listInvoices } from './invoices';
import { productsWithStock } from './stock';
import { credit } from './credit';

const AMT = `CASE WHEN l.free THEN 0 ELSE l.qty*l.price*(1-l.discount/100) END`;

export const finance = {
  'income.list': async (a: any = {}) => fin('income', a),
  'expense.list': async (a: any = {}) => fin('expense', a),
  'income.save': async (a: any) => finSave('income', a),
  'expense.save': async (a: any) => finSave('expense', a),
  'income.delete': async (a: { id: number }) => finDel('income', a.id),
  'expense.delete': async (a: { id: number }) => finDel('expense', a.id),
};

async function fin(t: 'income' | 'expense', a: any) {
  const [f, to] = periodRange(a.period || 'all', a.from, a.to);
  const rows = await q(`SELECT * FROM ${t} WHERE date BETWEEN $1 AND $2 ORDER BY date DESC, id DESC`, [f, to]);
  let out = rows.map((r) => ({ ...r, amount: r2(r.amount) }));
  if (a.category) out = out.filter((r) => r.category === a.category);
  if (a.q) out = out.filter((r) => `${r.category} ${r.description} ${r.method} ${r.ref}`.toLowerCase().includes(String(a.q).toLowerCase()));
  return out;
}
async function finSave(t: 'income' | 'expense', a: any) {
  const amt = Number(a.amount);
  if (!(amt > 0)) throw new Error('សូមបញ្ចូលចំនួនទឹកប្រាក់');
  if (!a.category) throw new Error('សូមជ្រើសប្រភេទ');
  if (a.id) {
    const old = await q1(`SELECT source FROM ${t} WHERE id=$1`, [a.id]);
    if (old && old.source !== 'manual') throw new Error('កំណត់ត្រាស្វ័យប្រវត្តិ មិនអាចកែបានទេ');
    await q(`UPDATE ${t} SET date=$2,category=$3,description=$4,amount=$5,method=$6 WHERE id=$1`, [a.id, a.date, a.category, a.description || '', amt, a.method || '']);
  } else {
    await q(`INSERT INTO ${t}(date,category,description,amount,method,source,ref) VALUES($1,$2,$3,$4,$5,'manual','')`, [a.date || todayStr(), a.category, a.description || '', amt, a.method || '']);
  }
  return true;
}
async function finDel(t: 'income' | 'expense', id: number) {
  const old = await q1(`SELECT source FROM ${t} WHERE id=$1`, [id]);
  if (old && old.source !== 'manual') throw new Error('កំណត់ត្រាស្វ័យប្រវត្តិ ត្រូវលុបតាមឯកសារដើម (កិច្ចសន្យា / ការជួសជុល)');
  await q(`DELETE FROM ${t} WHERE id=$1`, [id]);
  return true;
}

async function tradeReport(type: 'sale' | 'buy', a: any) {
  const [f, t] = periodRange(a.period || 'all', a.from, a.to);
  const g = a.group || 'day';
  const keyExpr: Record<string, string> = {
    day: `i.date::text`, item: `l.code || ' ' || l.name`, party: `i.party`, method: `CASE WHEN i.method='' THEN '(គ្មាន)' ELSE i.method END`,
    inv: `i.inv_no`, staff: `CASE WHEN i.staff='' THEN '(គ្មាន)' ELSE i.staff END`,
  };
  const k = keyExpr[g] || keyExpr.day;
  const rows = await q(
    `SELECT ${k} AS k, count(DISTINCT i.inv_no)::int AS invoices, SUM(l.qty) AS qty, SUM(${AMT}) AS total, SUM(${AMT} - l.qty*l.cost) AS profit,
       min(i.date)::text AS d1
     FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE i.type=$1 AND i.date BETWEEN $2 AND $3
     AND ($4='' OR lower(i.party||' '||l.name||' '||i.inv_no) LIKE '%'||lower($4)||'%')
     GROUP BY 1 ORDER BY ${g === 'day' || g === 'inv' ? '1 DESC' : '5 DESC NULLS LAST'}`,
    [type, f, t, a.q || '']);
  return rows.map((r) => ({ ...r, qty: r2(r.qty), total: r2(r.total), profit: r2(r.profit) }));
}

export async function closing(from: string, to: string) {
  const rate = 1;
  void rate;
  const sales = (await listInvoices('sale', { period: 'range', from, to }));
  const buys = (await listInvoices('buy', { period: 'range', from, to }));
  const initPaid = async (type: string) => (await q1(`SELECT COALESCE(SUM(paid_init + paid_init_khr/NULLIF(rate,0)),0) s FROM invoices WHERE type=$1 AND date BETWEEN $2 AND $3`, [type, from, to])).s;
  const laterPaid = async (type: string) => (await q1(`SELECT COALESCE(SUM(amount + amount_khr/NULLIF((SELECT rate FROM invoices i WHERE i.inv_no=payments.inv_no),0)),0) s FROM payments WHERE type=$1 AND date BETWEEN $2 AND $3`, [type, from, to])).s;
  const inc = await q(`SELECT category, SUM(amount) amt, count(*)::int n FROM income WHERE date BETWEEN $1 AND $2 GROUP BY category ORDER BY 2 DESC`, [from, to]);
  const exp = await q(`SELECT category, SUM(amount) amt, count(*)::int n FROM expense WHERE date BETWEEN $1 AND $2 GROUP BY category ORDER BY 2 DESC`, [from, to]);
  const so = await q1(`SELECT COALESCE(SUM(qty),0) q, count(*)::int n FROM stock_out WHERE date BETWEEN $1 AND $2`, [from, to]);
  const salesQty = sales.reduce((s, x) => s + x.qty, 0), buyQty = buys.reduce((s, x) => s + x.qty, 0);
  const sTotal = r2(sales.reduce((s, x) => s + x.total, 0)), bTotal = r2(buys.reduce((s, x) => s + x.total, 0));
  const sProfit = r2(sales.reduce((s, x) => s + x.profit, 0));
  const rS1 = r2(await initPaid('sale')), rS2 = r2(await laterPaid('sale'));
  const rB1 = r2(await initPaid('buy')), rB2 = r2(await laterPaid('buy'));
  const incTotal = r2(inc.reduce((s, x) => s + x.amt, 0)), expTotal = r2(exp.reduce((s, x) => s + x.amt, 0));
  const cashIn = r2(rS1 + rS2 + incTotal), cashOut = r2(rB1 + rB2 + expTotal);
  // daily
  const days: Record<string, any> = {};
  const d = (k: string) => (days[k] ||= { date: k, sales: 0, sale_recv: 0, purchases: 0, buy_paid: 0, income: 0, expense: 0 });
  for (const s of sales) { d(s.date).sales += s.total; d(s.date).sale_recv += r2(s.paid_init + s.paid_init_khr / s.rate); }
  for (const s of buys) { d(s.date).purchases += s.total; d(s.date).buy_paid += r2(s.paid_init + s.paid_init_khr / s.rate); }
  for (const r of await q(`SELECT date::text dt, SUM(amount + amount_khr/NULLIF((SELECT rate FROM invoices i WHERE i.inv_no=payments.inv_no),0)) a, type FROM payments WHERE date BETWEEN $1 AND $2 GROUP BY 1,3`, [from, to]))
    r.type === 'sale' ? (d(r.dt).sale_recv += r.a) : (d(r.dt).buy_paid += r.a);
  for (const r of await q(`SELECT date::text dt, SUM(amount) a FROM income WHERE date BETWEEN $1 AND $2 GROUP BY 1`, [from, to])) d(r.dt).income += r.a;
  for (const r of await q(`SELECT date::text dt, SUM(amount) a FROM expense WHERE date BETWEEN $1 AND $2 GROUP BY 1`, [from, to])) d(r.dt).expense += r.a;
  const daily = Object.values(days).sort((a: any, b: any) => (a.date < b.date ? 1 : -1)).map((x: any) => ({
    ...x, sales: r2(x.sales), sale_recv: r2(x.sale_recv), purchases: r2(x.purchases), buy_paid: r2(x.buy_paid), income: r2(x.income), expense: r2(x.expense),
    net: r2(x.sale_recv + x.income - x.buy_paid - x.expense),
  }));
  return {
    from, to,
    sales: { count: sales.length, qty: salesQty, total: sTotal, profit: sProfit, recv_init: rS1, recv_later: rS2, due: r2(sales.reduce((s, x) => s + x.due, 0)) },
    buys: { count: buys.length, qty: buyQty, total: bTotal, paid_init: rB1, paid_later: rB2, due: r2(buys.reduce((s, x) => s + x.due, 0)) },
    income: inc.map((x) => ({ ...x, amt: r2(x.amt) })), income_total: incTotal,
    expense: exp.map((x) => ({ ...x, amt: r2(x.amt) })), expense_total: expTotal,
    stock_out: { qty: r2(so.q), n: so.n },
    cash_in: cashIn, cash_out: cashOut, net: r2(cashIn - cashOut), daily,
  };
}

export const reports = {
  'report.sales': (a: any) => tradeReport('sale', a),
  'report.buys': (a: any) => tradeReport('buy', a),
  'report.stock': async () => productsWithStock(),
  'report.debts': async (a: any = {}) => {
    const rows = (await q(`SELECT * FROM (${INV_SUM}) x`)).map((r) => {
      const total = r2(r.total), paid = r2(r.paid);
      return { ...r, total, paid, due: Math.max(0, r2(total - paid)) };
    });
    const m = new Map<string, any>();
    for (const r of rows) {
      if (a.type && r.type !== a.type) continue;
      const k = r.type + '|' + r.party;
      const o = m.get(k) || { type: r.type, party: r.party, phone: r.phone, invoices: 0, total: 0, paid: 0, due: 0 };
      o.invoices++; o.total += r.total; o.paid += r.paid; o.due += r.due;
      m.set(k, o);
    }
    return [...m.values()].map((o) => ({ ...o, total: r2(o.total), paid: r2(o.paid), due: r2(o.due) })).filter((o) => o.due > 0.005).sort((a, b) => b.due - a.due);
  },
  'report.pl': async (a: any) => {
    const [f, t] = periodRange(a.period || 'month', a.from, a.to);
    const c = await closing(f, t);
    const cogs = r2(c.sales.total - c.sales.profit);
    return { from: f, to: t, revenue: c.sales.total, cogs, gross: c.sales.profit, other_income: c.income_total, expense: c.expense_total, net: r2(c.sales.profit + c.income_total - c.expense_total), income: c.income, expenses: c.expense };
  },
  'closing.get': async (a: { from: string; to: string }) => closing(a.from, a.to),
  'dash.summary': async () => {
    const today = todayStr();
    const ms = monthStart(today);
    const sTod = await closing(today, today);
    const sMon = await closing(ms, today);
    const debts = (await q(`SELECT * FROM (${INV_SUM}) x`)).map((r) => ({ type: r.type, due: Math.max(0, r2(r.total - r.paid)) }));
    const recv = r2(debts.filter((d) => d.type === 'sale').reduce((s, d) => s + d.due, 0));
    const pay = r2(debts.filter((d) => d.type === 'buy').reduce((s, d) => s + d.due, 0));
    const prods = await productsWithStock();
    const low = prods.filter((p) => p.status === 'ជិតអស់').length, out = prods.filter((p) => p.status === 'អស់ស្ដុក').length;
    const stockValue = r2(prods.reduce((s, p) => s + Math.max(0, p.value_cost), 0));
    const due = await credit['collect.list']({ period: 'today' });
    const late = await credit['collect.list']({ period: 'late' });
    const repairs = await q1(`SELECT count(*)::int n FROM repairs WHERE status IN ('កំពុងជួសជុល','រង់ចាំគ្រឿងបន្លាស់')`);
    const ctActive = await q1(`SELECT count(*)::int n FROM contracts c WHERE EXISTS(SELECT 1 FROM schedule s WHERE s.contract=c.code AND s.amount-s.paid>0.005)`);
    const months: { m: string; sales: number; buys: number }[] = [];
    const start = (() => { const [y, m] = today.split('-').map(Number); return new Date(Date.UTC(y, m - 12, 1)).toISOString().slice(0, 7); })();
    const mrows = await q(
      `SELECT to_char(i.date,'YYYY-MM') m, i.type, SUM(${AMT}) a FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no WHERE i.date >= $1::date GROUP BY 1,2`, [start + '-01']);
    for (let k = 11; k >= 0; k--) {
      const [y, m] = today.split('-').map(Number);
      const key = new Date(Date.UTC(y, m - 1 - k, 1)).toISOString().slice(0, 7);
      months.push({
        m: key,
        sales: r2(mrows.filter((r) => r.m === key && r.type === 'sale').reduce((s, r) => s + r.a, 0)),
        buys: r2(mrows.filter((r) => r.m === key && r.type === 'buy').reduce((s, r) => s + r.a, 0)),
      });
    }
    const top = await q(
      `SELECT l.code, l.name, SUM(l.qty) qty, SUM(${AMT}) amt FROM invoice_lines l JOIN invoices i ON i.inv_no=l.inv_no
       WHERE i.type='sale' AND i.date >= $1::date GROUP BY 1,2 ORDER BY 3 DESC LIMIT 5`, [addDays(today, -29)]);
    const recent = (await listInvoices('sale', {})).slice(0, 8);
    return {
      today, sales_today: sTod.sales.total, sales_today_n: sTod.sales.count, sales_month: sMon.sales.total, profit_month: sMon.sales.profit,
      income_month: sMon.income_total, expense_month: sMon.expense_total, buys_month: sMon.buys.total,
      recv, pay, low, out, stock_value: stockValue, products: prods.length,
      due_today: due.length, due_today_amt: r2(due.reduce((s: number, x: any) => s + x.left, 0)),
      late_n: late.length, late_amt: r2(late.reduce((s: number, x: any) => s + x.left, 0)),
      repairs_open: repairs.n, contracts_active: ctActive.n,
      months, top: top.map((t: any) => ({ ...t, qty: r2(t.qty), amt: r2(t.amt) })), recent, due_list: due.slice(0, 8),
      low_list: prods.filter((p) => p.status !== 'គ្រប់គ្រាន់').slice(0, 8),
    };
  },
};
