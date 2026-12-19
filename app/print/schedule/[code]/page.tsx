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
        <div>តម្លៃ៖ {money(c.price)} · កក់ {money(c.down)}</div><div>ការប្រាក់៖ {c.rate_text} · បង់{c.freq_label} {c.months} ដង · សរុប {money(c.total)}</div>
      </div>
      {(() => {
        // ចំណាំ: ព្រីនឲ្យភ្ញៀវ → គ្មានជួរស្ថានភាព · បើមិនទាន់មានការបង់ → គ្មានជួរ បានបង់ / ថ្ងៃបង់
        const anyPaid = c.schedule.some((r: any) => Number(r.paid) > 0.005);
        const cell = 'border border-slate-400 px-1.5 py-1 text-center align-middle';
        const heads = ['លើកទី', 'ថ្ងៃកំណត់', 'ត្រូវបង់', ...(anyPaid ? ['បានបង់', 'ថ្ងៃបង់'] : []), 'នៅខ្វះ', 'ហត្ថលេខា'];
        return (
          <table className="w-full border-collapse text-[13px]" style={{ tableLayout: 'fixed' }}>
            <thead><tr>{heads.map((h) => <th key={h} className="border border-slate-500 bg-slate-200 px-1.5 py-1.5 text-center align-middle" style={HC}>{h}</th>)}</tr></thead>
            <tbody>
              {c.schedule.map((r: any) => (
                <tr key={r.id} style={{ height: '8mm' }}>
                  <td className={cell}>{r.no}</td>
                  <td className={cell}>{fd(r.due)}</td>
                  <td className={cell}>{money(r.amount)}</td>
                  {anyPaid ? <><td className={cell}>{r.paid ? money(r.paid) : ''}</td><td className={cell}>{r.paid_date ? fd(r.paid_date) : ''}</td></> : null}
                  <td className={cell}>{anyPaid ? (r.left > 0.005 ? money(r.left) : '') : money(r.amount)}</td>
                  <td className={cell} />
                </tr>
              ))}
              <tr className="font-bold" style={{ height: '8mm' }}>
                <td colSpan={2} className={cell}>សរុប</td>
                <td className={cell}>{money(c.schedule.reduce((t: number, r: any) => t + Number(r.amount), 0))}</td>
                {anyPaid ? <><td className={cell}>{money(c.paid)}</td><td className={cell} /></> : null}
                <td className={cell}>{money(anyPaid ? c.remain : c.total)}</td>
                <td className={cell} />
              </tr>
            </tbody>
          </table>
        );
      })()}
    </PageBox>
  );
}
