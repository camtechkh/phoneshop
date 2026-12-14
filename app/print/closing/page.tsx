'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useData } from '@/lib/client';
import { HC, PageBox, PrintBar, usePrintReady, useShop } from '@/components/PrintShell';
import { fd, money, num } from '@/lib/util';

function Inner() {
  const sp = useSearchParams();
  const from = sp.get('from') || '', to = sp.get('to') || '';
  const { data: c } = useData<any>('closing.get', { from, to });
  const s = useShop();
  usePrintReady(!!c && !!s.shop_name);
  if (!c) return <div className="p-8 text-center text-slate-500">កំពុងផ្ទុក...</div>;
  const R = ({ l, v, b }: { l: string; v: any; b?: boolean }) => <div className={`flex justify-between border-b border-slate-200 py-0.5 ${b ? 'font-bold' : ''}`}><span>{l}</span><span>{v}</span></div>;
  return (
    <PageBox size="A4" width="210mm">
      <PrintBar />
      <div className="mb-2 flex items-center gap-3 border-b-2 border-slate-700 pb-2">
        {s.logo ? <img src={s.logo} alt="" className="h-12 w-12 object-contain" /> : null}
        <div><div className="font-moul text-base">{s.shop_name}</div><div className="text-xs">{s.address} · {s.phone}</div></div>
      </div>
      <h1 className="font-moul text-center text-base">របាយការណ៍បិទបញ្ជី</h1>
      <div className="mb-3 text-center text-sm">{from === to ? fd(from) : `${fd(from)} → ${fd(to)}`}</div>
      <div className="grid grid-cols-2 gap-4 text-[13px]">
        <div><div className="font-moul mb-1 text-sm">លក់</div>
          <R l="វិក្កយបត្រ" v={c.sales.count} /><R l="ចំនួនទំនិញ" v={num(c.sales.qty)} /><R l="ទឹកប្រាក់លក់" v={money(c.sales.total)} /><R l="ចំណេញ" v={money(c.sales.profit)} />
          <R l="ទទួលភ្លាមៗ" v={money(c.sales.recv_init)} /><R l="ទទួលបង់ជំពាក់" v={money(c.sales.recv_later)} /><R l="នៅជំពាក់" v={money(c.sales.due)} /></div>
        <div><div className="font-moul mb-1 text-sm">ទិញចូល</div>
          <R l="វិក្កយបត្រ" v={c.buys.count} /><R l="ចំនួនទំនិញចូល" v={num(c.buys.qty)} /><R l="ទឹកប្រាក់ទិញ" v={money(c.buys.total)} />
          <R l="បង់ភ្លាមៗ" v={money(c.buys.paid_init)} /><R l="បង់បន្ថែម" v={money(c.buys.paid_later)} /><R l="នៅជំពាក់" v={money(c.buys.due)} /><R l="កាត់ស្ដុក (ចំនួន)" v={num(c.stock_out.qty)} /></div>
        <div><div className="font-moul mb-1 text-sm">ចំណូលផ្សេងៗ</div>{c.income.map((x: any) => <R key={x.category} l={x.category} v={money(x.amt)} />)}<R l="សរុប" v={money(c.income_total)} b /></div>
        <div><div className="font-moul mb-1 text-sm">ចំណាយ</div>{c.expense.map((x: any) => <R key={x.category} l={x.category} v={money(x.amt)} />)}<R l="សរុប" v={money(c.expense_total)} b /></div>
      </div>
      <div className="my-3 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded border p-2">ប្រាក់ចូល<div className="text-lg font-bold">{money(c.cash_in)}</div></div>
        <div className="rounded border p-2">ប្រាក់ចេញ<div className="text-lg font-bold">{money(c.cash_out)}</div></div>
        <div className="rounded border p-2">សល់សុទ្ធ<div className="text-lg font-bold">{money(c.net)}</div></div>
      </div>
      {c.daily.length > 1 ? (
        <table className="w-full border-collapse text-[12px]">
          <thead><tr>{['កាលបរិច្ឆេទ', 'លក់', 'ទទួលប្រាក់', 'ទិញចូល', 'បង់ទិញ', 'ចំណូល', 'ចំណាយ', 'សុទ្ធ'].map((h) => <th key={h} className="border border-slate-500 bg-slate-200 px-1 py-0.5" style={HC}>{h}</th>)}</tr></thead>
          <tbody>{c.daily.map((r: any) => <tr key={r.date}><td className="border border-slate-400 px-1">{fd(r.date)}</td>{['sales', 'sale_recv', 'purchases', 'buy_paid', 'income', 'expense', 'net'].map((k) => <td key={k} className="border border-slate-400 px-1 text-right">{money(r[k])}</td>)}</tr>)}</tbody>
        </table>
      ) : null}
      <div className="mt-10 grid grid-cols-2 text-center text-sm"><div>អ្នកធ្វើរបាយការណ៍</div><div>អ្នកគ្រប់គ្រង</div></div>
    </PageBox>
  );
}
export default function PrintClosing() { return <Suspense><Inner /></Suspense>; }
