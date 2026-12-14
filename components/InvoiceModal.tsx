'use client';
import { useState } from 'react';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, Modal, NumInput, Select } from '@/components/ui';
import { useSettings } from '@/components/Shell';
import { fd, money, num, riel, todayStr } from '@/lib/util';

export default function InvoiceModal({ no, onClose, onChange }: { no: string; onClose: () => void; onChange: () => void }) {
  const { data: inv, reload } = useData<any>('invoice.get', { inv_no: no });
  const { s, lists } = useSettings();
  const [pay, setPay] = useState<any>(null);
  const [del, setDel] = useState(false);
  if (!inv) return null;
  const sale = inv.type === 'sale';
  const refresh = () => { reload(); onChange(); };
  const doPay = async () => {
    if (await act(() => api('invoice.pay', { inv_no: no, ...pay }), 'បានទទួលប្រាក់')) { setPay(null); refresh(); }
  };
  return (
    <Modal title={`${sale ? 'វិក្កយបត្រលក់' : 'វិក្កយបត្រទិញ'} ${inv.inv_no}`} onClose={onClose} wide footer={
      <>
        {inv.due > 0 ? <button className="btn btn-green" onClick={() => setPay({ date: todayStr(), amount: String(inv.due), amount_khr: '', method: lists.pay_method?.[0] || '' })}>$ {sale ? 'ទទួលប្រាក់' : 'បង់ប្រាក់'}</button> : null}
        <button className="btn btn-orange" onClick={() => window.open(`/print/invoice/${no}?size=A5`, '_blank')}>🖨 A5</button>
        <button className="btn btn-blue" onClick={() => window.open(`/print/invoice/${no}?size=A4`, '_blank')}>🖨 A4</button>
        <button className="btn btn-red" onClick={() => setDel(true)}>លុប</button>
      </>}>
      <div className="mb-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-3">
        <div><span className="text-slate-500">កាលបរិច្ឆេទ៖</span> {fd(inv.date)}</div>
        <div><span className="text-slate-500">{sale ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់'}៖</span> <b>{inv.party}</b></div>
        <div><span className="text-slate-500">ទូរស័ព្ទ៖</span> {inv.phone}</div>
        <div><span className="text-slate-500">អាសយដ្ឋាន៖</span> {inv.address}</div>
        <div><span className="text-slate-500">{sale ? 'អ្នកលក់' : 'អ្នកទទួល'}៖</span> {inv.staff}</div>
        <div><span className="text-slate-500">វិធីទូទាត់៖</span> {inv.method}</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead><tr><th className="th">ទំនិញ</th><th className="th !text-right">ចំនួន</th><th className="th !text-right">តម្លៃ</th><th className="th !text-right">បញ្ចុះ</th><th className="th !text-right">សរុប</th></tr></thead>
          <tbody>
            {inv.lines.map((l: any) => (
              <tr key={l.id}>
                <td className="td">{l.name}{l.imeis ? <div className="text-xs text-slate-500">IMEI: {l.imeis.split(',').join(', ')}</div> : null}</td>
                <td className="td text-right">{num(l.qty)} {l.unit}</td><td className="td text-right">{money(l.price)}</td>
                <td className="td text-right">{l.free ? 'Free' : l.discount ? l.discount + '%' : ''}</td><td className="td text-right">{money(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <div className="mb-1 text-sm font-semibold">ការបង់ប្រាក់</div>
          <div className="text-sm">បង់ដំបូង៖ {money(inv.paid_init)}{inv.paid_init_khr ? ` + ${riel(inv.paid_init_khr)}` : ''}</div>
          {inv.payments.map((p: any) => (
            <div key={p.id} className="flex items-center justify-between text-sm">
              <span>{fd(p.date)} · {money(p.amount)}{p.amount_khr ? ` + ${riel(p.amount_khr)}` : ''} {p.method} <span className="text-slate-400">{p.note}</span></span>
              <button className="text-xs text-rose-600" onClick={async () => { if (confirm('លុបការបង់នេះ?')) { await act(() => api('payments.delete', { id: p.id })); refresh(); } }}>លុប</button>
            </div>
          ))}
        </div>
        <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-right">
          <div>សរុប៖ <b>{money(inv.total)}</b> <span className="text-xs text-slate-500">({riel(inv.total * inv.rate)})</span></div>
          <div>បានបង់៖ <b className="text-emerald-700">{money(inv.paid)}</b></div>
          <div>នៅជំពាក់៖ <b className="text-rose-700">{money(inv.due)}</b> <Badge text={inv.status} /></div>
          {sale ? <div className="text-xs text-slate-500">ចំណេញ៖ {money(inv.profit)}</div> : null}
        </div>
      </div>
      {pay ? (
        <Modal title={sale ? 'ទទួលប្រាក់' : 'បង់ប្រាក់'} onClose={() => setPay(null)} footer={<><button className="btn btn-light" onClick={() => setPay(null)}>បោះបង់</button><button className="btn btn-green" onClick={doPay}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-center text-rose-700">នៅជំពាក់ <b>{money(inv.due)}</b></div>
            <Field label="ចំនួន ($)"><NumInput value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} /></Field>
            <Field label="ចំនួន (៛)"><NumInput value={pay.amount_khr} onChange={(v) => setPay({ ...pay, amount_khr: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់"><Select value={pay.method} onChange={(v) => setPay({ ...pay, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុបវិក្កយបត្រ ${no} ? (ស្ដុក និង IMEI នឹងត្រឡប់ទៅដើមវិញ)`} onNo={() => setDel(false)} onYes={async () => { if (await act(() => api('invoice.delete', { inv_no: no }), 'បានលុប')) { onChange(); onClose(); } setDel(false); }} /> : null}
    </Modal>
  );
}
