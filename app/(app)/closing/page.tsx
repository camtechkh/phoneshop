'use client';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { PageHead, Stat } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { addDays, fd, money, num, todayStr } from '@/lib/util';

export default function Closing() {
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());
  const { data: c } = useData<any>('closing.get', { from, to });
  const pick = (k: string) => {
    const t = todayStr();
    if (k === 'today') { setFrom(t); setTo(t); }
    else if (k === 'yday') { setFrom(addDays(t, -1)); setTo(addDays(t, -1)); }
    else if (k === 'week') { setFrom(addDays(t, -6)); setTo(t); }
    else if (k === 'month') { setFrom(t.slice(0, 8) + '01'); setTo(t); }
  };
  const R = ({ l, v, b, c }: { l: string; v: any; b?: boolean; c?: string }) => <div className={`flex justify-between border-b py-1 text-sm ${b ? 'text-base font-bold' : ''} ${c || ''}`}><span>{l}</span><span>{v}</span></div>;
  return (
    <div>
      <PageHead title="បិទបញ្ជី" icon="☑" sub="សង្ខេបចូល-ចេញ ចំណូល-ចំណាយ ក្នុងថ្ងៃ ឬរយៈពេលជ្រើស">
        <button className="btn btn-orange" onClick={() => window.open(`/print/closing?from=${from}&to=${to}`, '_blank')}>🖨 ព្រីន / PDF</button>
      </PageHead>
      <div className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-xl border bg-white p-2.5">
        {[['today', 'ថ្ងៃនេះ'], ['yday', 'ម្សិលមិញ'], ['week', '៧ ថ្ងៃ'], ['month', 'ខែនេះ']].map(([k, l]) => <button key={k} className="rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50" onClick={() => pick(k)}>{l}</button>)}
        <input type="date" className="inp w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /><span>→</span><input type="date" className="inp w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {c ? (
        <>
          <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="ប្រាក់ចូល" value={money(c.cash_in)} tone="green" /><Stat label="ប្រាក់ចេញ" value={money(c.cash_out)} tone="red" />
            <Stat label="សល់សុទ្ធ" value={money(c.net)} tone="blue" /><Stat label="ចំណេញពីការលក់" value={money(c.sales.profit)} tone="teal" />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="card"><div className="mb-1 font-head text-sm text-brand-dark">លក់</div>
              <R l="វិក្កយបត្រ" v={c.sales.count} /><R l="ចំនួនទំនិញ" v={num(c.sales.qty)} /><R l="ទឹកប្រាក់លក់" v={money(c.sales.total)} />
              <R l="ទទួលភ្លាមៗ" v={money(c.sales.recv_init)} /><R l="ទទួលបន្ថែម (បង់ជំពាក់)" v={money(c.sales.recv_later)} /><R l="នៅជំពាក់" v={money(c.sales.due)} c="text-rose-700" /></div>
            <div className="card"><div className="mb-1 font-head text-sm text-brand-dark">ទិញចូល</div>
              <R l="វិក្កយបត្រ" v={c.buys.count} /><R l="ចំនួនទំនិញចូល" v={num(c.buys.qty)} /><R l="ទឹកប្រាក់ទិញ" v={money(c.buys.total)} />
              <R l="បង់ភ្លាមៗ" v={money(c.buys.paid_init)} /><R l="បង់បន្ថែម" v={money(c.buys.paid_later)} /><R l="នៅជំពាក់" v={money(c.buys.due)} c="text-rose-700" />
              <R l="កាត់ស្ដុក (ចំនួន)" v={num(c.stock_out.qty)} /></div>
            <div className="card"><div className="mb-1 font-head text-sm text-brand-dark">ចំណូល-ចំណាយផ្សេងៗ</div>
              {c.income.map((x: any) => <R key={'i' + x.category} l={'▲ ' + x.category} v={money(x.amt)} />)}<R l="ចំណូលសរុប" v={money(c.income_total)} b c="text-emerald-700" />
              {c.expense.map((x: any) => <R key={'e' + x.category} l={'▼ ' + x.category} v={money(x.amt)} />)}<R l="ចំណាយសរុប" v={money(c.expense_total)} b c="text-rose-700" /></div>
          </div>
          <div className="mt-3">
            <DataTable title="បិទបញ្ជីតាមថ្ងៃ" sub={`${fd(from)} → ${fd(to)}`} rows={c.daily} landscape cols={[
              { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) },
              ...[['sales', 'លក់'], ['sale_recv', 'ទទួលប្រាក់'], ['purchases', 'ទិញចូល'], ['buy_paid', 'បង់ទិញ'], ['income', 'ចំណូល'], ['expense', 'ចំណាយ'], ['net', 'សុទ្ធ']].map(([k, l]) => ({ key: k, label: l, align: 'r' as const, sum: true, render: (r: any) => money(r[k]), text: (r: any) => r[k], fmt: (n: number) => money(n) })),
            ]} />
          </div>
        </>
      ) : null}
    </div>
  );
}
