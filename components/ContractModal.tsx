'use client';
import Link from 'next/link';
import { useState } from 'react';
import ImageManager from '@/components/ImageManager';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { fd, money, todayStr } from '@/lib/util';

export function ContractModal({ code, onClose, onChange }: { code: string; onClose: () => void; onChange: () => void }) {
  const { data: c, reload } = useData<any>('contracts.get', { code });
  const { lists } = useSettings();
  const [pay, setPay] = useState<any>(null);
  const [off, setOff] = useState<any>(null);
  const [del, setDel] = useState(false);
  if (!c) return null;
  const refresh = () => { reload(); onChange(); };
  return (
    <Modal title={`កិច្ចសន្យា ${c.code}`} wide onClose={onClose} footer={
      <>
        {c.remain > 0 ? <button className="btn btn-green" onClick={() => setPay({ amount: String(c.schedule.find((s: any) => s.left > 0.005)?.left || ''), date: todayStr(), method: lists.pay_method?.[0] || '' })}>$ ទទួលប្រាក់</button> : null}
        {c.remain > 0 ? <button className="btn btn-orange" onClick={() => setOff({ amount: String(c.remain), date: todayStr(), method: lists.pay_method?.[0] || '' })}>💰 បង់ផ្ដាច់</button> : null}
        <Link className="btn btn-light" href={`/contracts/new?customer=${encodeURIComponent(c.customer)}`}>＋ កិច្ចសន្យាថ្មី (អតិថិជននេះ)</Link>
        <button className="btn btn-blue" onClick={() => window.open(`/print/contract/${code}`, '_blank')}>🖨 កិច្ចសន្យា</button>
        <button className="btn btn-orange" onClick={() => window.open(`/print/schedule/${code}`, '_blank')}>🖨 តារាងបង់រំលោះ</button>
        <button className="btn btn-red" onClick={() => setDel(true)}>លុប</button>
      </>}>
      <div className="mb-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-3">
        <div><span className="text-slate-500">អតិថិជន៖</span> <b>{c.customer}</b></div><div><span className="text-slate-500">ទូរស័ព្ទ៖</span> {c.phone}</div><div><span className="text-slate-500">អត្តសញ្ញាណប័ណ្ណ៖</span> {c.id_no}</div>
        <div className="md:col-span-3"><span className="text-slate-500">អាសយដ្ឋាន៖</span> {c.address}</div>
        <div><span className="text-slate-500">អ្នកធានា៖</span> {c.guarantor}</div><div><span className="text-slate-500">ទូរស័ព្ទអ្នកធានា៖</span> {c.g_phone}</div><div><span className="text-slate-500">អ្នកលក់៖</span> {c.staff}</div>
        <div><span className="text-slate-500">ទំនិញ៖</span> {c.product_name}</div><div><span className="text-slate-500">IMEI៖</span> {c.imei}</div><div><span className="text-slate-500">ថ្ងៃចុះកិច្ចសន្យា៖</span> {fd(c.date)}</div>
        <div><span className="text-slate-500">តម្លៃលក់៖</span> {money(c.price)}</div><div><span className="text-slate-500">ប្រាក់កក់៖</span> {money(c.down)}</div><div><span className="text-slate-500">ការប្រាក់៖</span> {c.rate_text} · បង់{c.freq_label} × {c.months} ដង</div>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg bg-slate-50 p-2"><div className="text-sm text-slate-500">សរុបត្រូវបង់</div><b>{money(c.total)}</b></div>
        <div className="rounded-lg bg-emerald-50 p-2"><div className="text-sm text-slate-500">បានបង់</div><b className="text-emerald-700">{money(c.paid)}</b></div>
        <div className="rounded-lg bg-rose-50 p-2"><div className="text-sm text-slate-500">នៅខ្វះ</div><b className="text-rose-700">{money(c.remain)}</b> <Badge text={c.status} /></div>
      </div>
      <div className="mb-3"><ImageManager type="contract" id={c.code} title="រូបអត្តសញ្ញាណប័ណ្ណ / រូបអតិថិជន" labels={['អត្តសញ្ញាណប័ណ្ណ (មុខ)', 'អត្តសញ្ញាណប័ណ្ណ (ក្រោយ)', 'រូបថតអតិថិជន', 'អ្នកធានា', 'ឯកសារផ្សេងៗ']} /></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px]">
          <thead><tr><th className="th">លើកទី</th><th className="th">ថ្ងៃកំណត់</th><th className="th !text-right">ត្រូវបង់</th><th className="th !text-right">បានបង់</th><th className="th">ថ្ងៃបង់</th><th className="th !text-right">យឺត(ថ្ងៃ)</th><th className="th">ស្ថានភាព</th></tr></thead>
          <tbody>
            {c.schedule.map((s: any) => (
              <tr key={s.id}><td className="td">{s.no}</td><td className="td">{fd(s.due)}</td><td className="td text-right">{money(s.amount)}</td><td className="td text-right">{s.paid ? money(s.paid) : ''}</td><td className="td">{fd(s.paid_date)}</td><td className="td text-right">{s.late_days || ''}</td><td className="td"><Badge text={s.status} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {off ? (
        <Modal title="បង់ផ្ដាច់ (បង់ទាំងអស់ម្ដង)" onClose={() => setOff(null)} footer={<><button className="btn btn-light" onClick={() => setOff(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.payoff', { code, ...off, amount: Number(off.amount) }), 'បានបង់ផ្ដាច់')) { setOff(null); refresh(); } }}>បញ្ជាក់បង់ផ្ដាច់</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-center text-rose-700">នៅខ្វះសរុប <b>{money(c.remain)}</b></div>
            <Field label="ចំនួនបង់ផ្ដាច់ ($)"><NumInput value={off.amount} onChange={(v) => setOff({ ...off, amount: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={off.date} onChange={(e) => setOff({ ...off, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់" className="col-span-2"><Select value={off.method} onChange={(v) => setOff({ ...off, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
            {Number(off.amount) < c.remain - 0.005 ? <div className="col-span-2 text-sm text-amber-700">បញ្ចុះតម្លៃ {money(c.remain - Number(off.amount || 0))} (ដកចេញពីតារាងបង់ដែលនៅសល់)</div> : null}
          </div>
        </Modal>
      ) : null}
      {pay ? (
        <Modal title="ទទួលប្រាក់បង់រំលោះ" onClose={() => setPay(null)} footer={<><button className="btn btn-light" onClick={() => setPay(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.pay', { code, ...pay, amount: Number(pay.amount) }), 'បានទទួលប្រាក់')) { setPay(null); refresh(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-center text-rose-700">នៅខ្វះសរុប <b>{money(c.remain)}</b></div>
            <Field label="ចំនួន ($)"><NumInput value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់" className="col-span-2"><Select value={pay.method} onChange={(v) => setPay({ ...pay, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុបកិច្ចសន្យា ${code} ? (តារាងបង់ និងប្រាក់ចូលពាក់ព័ន្ធ នឹងត្រូវលុប ស្ដុកត្រឡប់វិញ)`} onNo={() => setDel(false)} onYes={async () => { if (await act(() => api('contracts.delete', { code }), 'បានលុប')) { onChange(); onClose(); } setDel(false); }} /> : null}
    </Modal>
  );
}

