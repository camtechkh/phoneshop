'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useData } from '@/lib/client';
import { HC, PageBox, PrintBar, usePrintReady, useShop } from '@/components/PrintShell';
import { fd, money, num, riel } from '@/lib/util';

function Inner({ params }: { params: { no: string } }) {
  const size = useSearchParams().get('size') === 'A4' ? 'A4' : 'A5';
  const { data: inv } = useData<any>('invoice.get', { inv_no: decodeURIComponent(params.no) });
  const s = useShop();
  usePrintReady(!!inv && !!s.shop_name);
  if (!inv) return <div className="p-8 text-center text-slate-500">កំពុងផ្ទុក...</div>;
  const sale = inv.type === 'sale';
  return (
    <PageBox size={size} width={size === 'A4' ? '210mm' : '148mm'} k="inv">
      <PrintBar k="inv" def={size} />
      <div className="flex items-center gap-3 border-b-2 border-slate-700 pb-2">
        {s.logo ? <img src={s.logo} alt="" className="h-14 w-14 object-contain" /> : null}
        <div className="flex-1 text-center">
          <div className="font-head text-lg">{s.shop_name}</div>
          <div className="text-xs">{s.address}{s.phone ? ' · ទូរស័ព្ទ ' + s.phone : ''}</div>
        </div>
        {s.logo ? <div className="w-14" /> : null}
      </div>
      <h1 className="font-head my-2 text-center text-base">{sale ? 'វិក្កយបត្រលក់' : 'វិក្កយបត្រទិញចូល'}</h1>
      <div className="mb-2 grid grid-cols-2 gap-x-4 text-[13px]">
        <div>លេខ៖ <b>{inv.inv_no}</b></div><div className="text-right">កាលបរិច្ឆេទ៖ {fd(inv.date)}</div>
        <div>{sale ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់'}៖ <b>{inv.party}</b></div><div className="text-right">ទូរស័ព្ទ៖ {inv.phone}</div>
        {inv.address ? <div className="col-span-2">អាសយដ្ឋាន៖ {inv.address}</div> : null}
        <div>{sale ? 'អ្នកលក់' : 'អ្នកទទួល'}៖ {inv.staff}</div><div className="text-right">វិធីទូទាត់៖ {inv.method}</div>
      </div>
      <table className="w-full border-collapse text-[13px]">
        <thead><tr>{['ល.រ', 'បរិយាយ', 'ចំនួន', 'តម្លៃ', 'បញ្ចុះ', 'សរុប'].map((h, i) => <th key={h} className={`border border-slate-500 bg-slate-200 px-1.5 py-1 ${i > 1 ? 'text-right' : 'text-center'}`} style={HC}>{h}</th>)}</tr></thead>
        <tbody>
          {inv.lines.map((l: any, i: number) => (
            <tr key={l.id} style={{ breakInside: 'avoid' }}>
              <td className="border border-slate-400 px-1.5 py-1 text-center">{i + 1}</td>
              <td className="border border-slate-400 px-1.5 py-1">{l.name}{l.imeis ? <div className="text-[11px] text-slate-600">IMEI: {l.imeis.split(',').join(', ')}</div> : null}</td>
              <td className="border border-slate-400 px-1.5 py-1 text-right">{num(l.qty)} {l.unit}</td>
              <td className="border border-slate-400 px-1.5 py-1 text-right">{money(l.price)}</td>
              <td className="border border-slate-400 px-1.5 py-1 text-right">{l.free ? 'Free' : l.discount ? l.discount + '%' : ''}</td>
              <td className="border border-slate-400 px-1.5 py-1 text-right">{money(l.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ml-auto mt-2 w-3/5 text-[13px]">
        <div className="flex justify-between border-b py-0.5 text-base font-bold"><span>សរុប</span><span>{money(inv.total)}</span></div>
        <div className="flex justify-between py-0.5 text-slate-600"><span>ជាប្រាក់រៀល</span><span>{riel(inv.total * inv.rate)}</span></div>
        <div className="flex justify-between py-0.5"><span>បានបង់</span><span>{money(inv.paid)}</span></div>
        {inv.due > 0 ? <div className="flex justify-between py-0.5 font-bold text-rose-700"><span>នៅជំពាក់</span><span>{money(inv.due)}</span></div> : null}
      </div>
      <div className="mt-8 grid grid-cols-2 text-center text-[13px]"><div>{sale ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់'}<div className="mt-10 border-t border-dotted border-slate-600 pt-1">ហត្ថលេខា</div></div><div>អ្នកលក់<div className="mt-10 border-t border-dotted border-slate-600 pt-1">ហត្ថលេខា</div></div></div>
      {s.inv_footer ? <div className="mt-4 text-center text-xs text-slate-600">{s.inv_footer}</div> : null}
    </PageBox>
  );
}

export default function PrintInvoice({ params }: { params: { no: string } }) { return <Suspense><Inner params={params} /></Suspense>; }
