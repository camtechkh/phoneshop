'use client';
import { useData } from '@/lib/client';
import { HC, PageBox, PrintBar, usePrintReady, useShop } from '@/components/PrintShell';
import { fd, money } from '@/lib/util';

export default function PrintSchedule({ params }: { params: { code: string } }) {
  const { data: c } = useData<any>('contracts.get', { code: decodeURIComponent(params.code) });
  const s = useShop();
  usePrintReady(!!c && !!s.shop_name);
  if (!c) return <div className="p-8 text-center text-slate-500">កំពុងផ្ទុក...</div>;
  return (
    <PageBox size="A4" width="210mm">
      <PrintBar />
      <div className="mb-2 flex items-center gap-3 border-b-2 border-slate-700 pb-2">
        {s.logo ? <img src={s.logo} alt="" className="h-12 w-12 object-contain" /> : null}
        <div><div className="font-head text-base">{s.shop_name}</div><div className="text-xs">{s.address} · {s.phone}</div></div>
      </div>
      <h1 className="font-head mb-2 text-center text-base">តារាងបង់ប្រាក់រំលោះ</h1>
      <div className="mb-2 grid grid-cols-2 gap-x-4 text-[13px]">
        <div>កិច្ចសន្យា៖ <b>{c.code}</b></div><div>ថ្ងៃចុះកិច្ចសន្យា៖ {fd(c.date)}</div>
        <div>អតិថិជន៖ <b>{c.customer}</b></div><div>ទូរស័ព្ទ៖ {c.phone}</div>
        <div>ទំនិញ៖ {c.product_name}</div><div>IMEI៖ {c.imei}</div>
        <div>តម្លៃ៖ {money(c.price)} · កក់ {money(c.down)}</div><div>ការប្រាក់៖ {c.rate_pct}% /ខែ · បង់{c.freq_label} {c.months} ដង · សរុប {money(c.total)}</div>
      </div>
      <table className="w-full border-collapse text-[13px]">
        <thead><tr>{['លើកទី', 'ថ្ងៃកំណត់', 'ត្រូវបង់', 'បានបង់', 'ថ្ងៃបង់', 'នៅខ្វះ', 'ស្ថានភាព', 'ហត្ថលេខា'].map((h) => <th key={h} className="border border-slate-500 bg-slate-200 px-1.5 py-1" style={HC}>{h}</th>)}</tr></thead>
        <tbody>
          {c.schedule.map((r: any) => (
            <tr key={r.id}><td className="border border-slate-400 px-1.5 py-1.5 text-center">{r.no}</td><td className="border border-slate-400 px-1.5">{fd(r.due)}</td>
              <td className="border border-slate-400 px-1.5 text-right">{money(r.amount)}</td><td className="border border-slate-400 px-1.5 text-right">{r.paid ? money(r.paid) : ''}</td>
              <td className="border border-slate-400 px-1.5">{fd(r.paid_date)}</td><td className="border border-slate-400 px-1.5 text-right">{r.left > 0.005 ? money(r.left) : ''}</td>
              <td className="border border-slate-400 px-1.5 text-center">{r.status}</td><td className="border border-slate-400 px-1.5 w-24" /></tr>
          ))}
          <tr className="font-bold"><td colSpan={2} className="border border-slate-400 px-1.5 py-1 text-right">សរុប</td><td className="border border-slate-400 px-1.5 text-right">{money(c.total)}</td><td className="border border-slate-400 px-1.5 text-right">{money(c.paid)}</td><td className="border border-slate-400" /><td className="border border-slate-400 px-1.5 text-right">{money(c.remain)}</td><td colSpan={2} className="border border-slate-400" /></tr>
        </tbody>
      </table>
    </PageBox>
  );
}
