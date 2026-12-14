'use client';
import Link from 'next/link';
import { useData } from '@/lib/client';
import { PageHead, Stat, Badge } from '@/components/ui';
import { fd, money, num } from '@/lib/util';

function Bars({ data }: { data: { m: string; sales: number; buys: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.sales, d.buys]));
  const W = 720, H = 220, pad = 28, bw = (W - pad * 2) / data.length;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="w-full">
      {ticks.map((t) => {
        const y = H - t * (H - 10);
        return <g key={t}><line x1={pad} x2={W} y1={y} y2={y} stroke="#e2e8f0" /><text x={pad - 4} y={y + 3} fontSize="9" textAnchor="end" fill="#64748b">{num(max * t, 0)}</text></g>;
      })}
      {data.map((d, i) => {
        const x = pad + i * bw + 4;
        const h1 = (d.sales / max) * (H - 10), h2 = (d.buys / max) * (H - 10);
        return (
          <g key={d.m}>
            <rect x={x} y={H - h1} width={(bw - 8) / 2} height={h1} rx="2" fill="#1d4f7a"><title>{`លក់ ${d.m}: ${money(d.sales)}`}</title></rect>
            <rect x={x + (bw - 8) / 2} y={H - h2} width={(bw - 8) / 2} height={h2} rx="2" fill="#0ea5b7"><title>{`ទិញ ${d.m}: ${money(d.buys)}`}</title></rect>
            <text x={x + (bw - 8) / 2} y={H + 14} fontSize="9" textAnchor="middle" fill="#64748b">{d.m.slice(5)}/{d.m.slice(2, 4)}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Dashboard() {
  const { data: d, loading, error } = useData<any>('dash.summary', {});
  if (error) return <div className="card text-rose-600">{error}</div>;
  if (!d) return <div className="py-20 text-center text-slate-500">{loading ? 'កំពុងទាញទិន្នន័យ...' : ''}</div>;
  return (
    <div>
      <PageHead title="ផ្ទាំងគ្រប់គ្រង" icon="⌂" sub={`ថ្ងៃនេះ ${fd(d.today)}`} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="លក់ថ្ងៃនេះ" value={money(d.sales_today)} sub={`${d.sales_today_n} វិក្កយបត្រ`} tone="blue" />
        <Stat label="លក់ខែនេះ" value={money(d.sales_month)} sub={`ចំណេញដុល ${money(d.profit_month)}`} tone="green" />
        <Stat label="ត្រូវទារ (ជំពាក់អតិថិជន)" value={money(d.recv)} sub="វិក្កយបត្រលក់" tone="orange" />
        <Stat label="ត្រូវសង (អ្នកផ្គត់ផ្គង់)" value={money(d.pay)} sub="វិក្កយបត្រទិញ" tone="red" />
        <Stat label="ត្រូវបង់រំលោះថ្ងៃនេះ" value={d.due_today} sub={money(d.due_today_amt)} tone="purple" />
        <Stat label="បង់រំលោះយឺត" value={d.late_n} sub={money(d.late_amt)} tone="red" />
        <Stat label="តម្លៃស្ដុក (ដើម)" value={money(d.stock_value)} sub={`${d.products} មុខទំនិញ`} tone="teal" />
        <Stat label="ស្ដុកជិតអស់ / អស់" value={`${d.low} / ${d.out}`} sub={`កិច្ចសន្យាកំពុងបង់ ${d.contracts_active} · ជួសជុល ${d.repairs_open}`} tone="orange" />
      </div>
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-1 flex items-center justify-between"><div className="font-semibold">ការលក់ / ទិញ ១២ ខែចុងក្រោយ</div>
            <div className="flex gap-3 text-xs"><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#1d4f7a]" />លក់</span><span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-[#0ea5b7]" />ទិញ</span></div></div>
          <Bars data={d.months} />
        </div>
        <div className="card">
          <div className="mb-2 font-semibold">ទំនិញលក់ដាច់ ៣០ ថ្ងៃ</div>
          {d.top.length ? d.top.map((t: any, i: number) => (
            <div key={t.code} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-sm">
              <span><b className="mr-2 text-brand">{i + 1}</b>{t.name}</span><span className="text-slate-600">{num(t.qty)} · {money(t.amt)}</span>
            </div>
          )) : <div className="py-6 text-center text-slate-400">មិនទាន់មានទិន្នន័យ</div>}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card">
          <div className="mb-2 flex justify-between font-semibold"><span>ការលក់ថ្មីៗ</span><Link href="/sales" className="text-xs text-brand">មើលទាំងអស់ ›</Link></div>
          {d.recent.map((r: any) => (
            <div key={r.inv_no} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-sm">
              <span><b>{r.inv_no}</b> <span className="text-slate-500">{r.party}</span></span><span className="flex items-center gap-2">{money(r.total)} <Badge text={r.status} /></span>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="mb-2 flex justify-between font-semibold"><span>ត្រូវបង់ថ្ងៃនេះ</span><Link href="/collect" className="text-xs text-brand">តាមទារ ›</Link></div>
          {d.due_list.length ? d.due_list.map((r: any) => (
            <div key={r.id} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-sm">
              <span>{r.customer} <span className="text-slate-500">{r.phone}</span></span><span>{money(r.left)}</span>
            </div>
          )) : <div className="py-6 text-center text-slate-400">គ្មានអ្នកត្រូវបង់ថ្ងៃនេះ</div>}
        </div>
        <div className="card">
          <div className="mb-2 flex justify-between font-semibold"><span>ស្ដុកជិតអស់ / អស់</span><Link href="/stock" className="text-xs text-brand">មើលស្ដុក ›</Link></div>
          {d.low_list.length ? d.low_list.map((p: any) => (
            <div key={p.code} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-sm">
              <span>{p.name}</span><span className="flex items-center gap-2">{num(p.stock)} <Badge text={p.status} /></span>
            </div>
          )) : <div className="py-6 text-center text-slate-400">ស្ដុកគ្រប់គ្រាន់</div>}
        </div>
      </div>
    </div>
  );
}
