'use client';
import { bulkDelete } from '@/lib/client';
import { useState } from 'react';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { fd, money, todayStr } from '@/lib/util';

const blank = () => ({ isNew: true, date: todayStr(), customer: '', phone: '', device: '', imei: '', issue: '', labor: '', paid: '', status: 'កំពុងជួសជុល', date_out: '', tech: '', note: '' });

export default function Repairs() {
  const { lists } = useSettings();
  const [f, set] = useFilter({ period: 'all' });
  const [st, setSt] = useState('');
  const { data, reload, loading } = useData<any[]>('repairs.list', { period: f.period, from: f.from, to: f.to, q: f.q, status: st || undefined });
  const { data: staff } = useData<any[]>('staff.list', {});
  const { data: prods } = useData<any[]>('products.list', {});
  const [ed, setEd] = useState<any>(null);
  const [parts, setParts] = useState<{ code: string; list: any[] } | null>(null);
  const [part, setPart] = useState<any>({ product_code: '', qty: '1', price: '' });
  const [pay, setPay] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = data || [];
  const loadParts = async (code: string) => setParts({ code, list: await api('repairs.parts', { code }) });
  const save = async () => {
    if (await act(() => api('repairs.save', { ...ed, labor: Number(ed.labor) || 0, paid: Number(ed.paid) || 0 }), 'បានរក្សាទុក')) { setEd(null); reload(); }
  };
  return (
    <div>
      <PageHead title="ជួសជុលទូរស័ព្ទ" icon="🛠"><button className="btn btn-green" onClick={() => setEd(blank())}>＋ ទទួលជួសជុលថ្មី</button></PageHead>
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="ចំនួន" value={rows.length} tone="blue" />
        <Stat label="កំពុងជួសជុល" value={rows.filter((r) => ['កំពុងជួសជុល', 'រង់ចាំគ្រឿងបន្លាស់'].includes(r.status)).length} tone="orange" />
        <Stat label="ទឹកប្រាក់សរុប" value={money(rows.reduce((s, r) => s + r.total, 0))} tone="teal" />
        <Stat label="នៅខ្វះ" value={money(rows.reduce((s, r) => s + r.left, 0))} tone="red" />
      </div>
      <FilterBar f={f} set={set} searchPh="លេខ ឈ្មោះ ទូរស័ព្ទ ឧបករណ៍...">
        <div className="w-44"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={lists.repair_status || []} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.code, run: (rs: any[]) => bulkDelete(rs, 'repairs.delete', (r: any) => ({ code: r.code }), reload) }} title="ជួសជុលទូរស័ព្ទ" sub={periodLabel(f)} rows={rows} loading={loading} landscape onRowClick={(r) => setEd({ ...r, isNew: false, labor: String(r.labor), paid: String(r.paid), date_out: r.date_out || '' })} cols={[
        { key: 'code', label: 'លេខ' }, { key: 'date', label: 'ថ្ងៃទទួល', render: (r) => fd(r.date), text: (r) => fd(r.date) }, { key: 'customer', label: 'អតិថិជន' }, { key: 'phone', label: 'ទូរស័ព្ទ' },
        { key: 'device', label: 'ឧបករណ៍' }, { key: 'issue', label: 'បញ្ហា' },
        { key: 'labor', label: 'ថ្លៃជួស', align: 'r', sum: true, render: (r) => money(r.labor), text: (r) => r.labor, fmt: (n) => money(n) },
        { key: 'parts', label: 'គ្រឿងបន្លាស់', align: 'r', sum: true, render: (r) => money(r.parts), text: (r) => r.parts, fmt: (n) => money(n) },
        { key: 'total', label: 'សរុប', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        { key: 'paid', label: 'បានបង់', align: 'r', sum: true, render: (r) => money(r.paid), text: (r) => r.paid, fmt: (n) => money(n) },
        { key: 'left', label: 'នៅខ្វះ', align: 'r', sum: true, render: (r) => money(r.left), text: (r) => r.left, fmt: (n) => money(n) },
        { key: 'tech', label: 'ជាង' }, { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} actions={(r) => (
        <div className="flex gap-1">
          <button className="btn btn-blue !py-0.5" onClick={() => { setPart({ product_code: '', qty: '1', price: '' }); loadParts(r.code); }}>គ្រឿងបន្លាស់</button>
          {r.left > 0 ? <button className="btn btn-green !py-0.5" onClick={() => setPay({ code: r.code, amount: String(r.left), date: todayStr(), left: r.left })}>$</button> : null}
          <button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button>
        </div>)} />
      {ed ? (
        <Modal title={ed.isNew ? 'ទទួលជួសជុលថ្មី' : `កែ ${ed.code}`} wide onClose={() => setEd(null)} footer={<><button className="btn btn-light" onClick={() => setEd(null)}>បោះបង់</button><button className="btn btn-green" onClick={save}>រក្សាទុក</button></>}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="ថ្ងៃទទួល"><input type="date" className="inp" value={ed.date} onChange={(e) => setEd({ ...ed, date: e.target.value })} /></Field>
            <Field label="ថ្ងៃប្រគល់"><input type="date" className="inp" value={ed.date_out || ''} onChange={(e) => setEd({ ...ed, date_out: e.target.value })} /></Field>
            <Field label="ឈ្មោះអតិថិជន" req><input className="inp" value={ed.customer} onChange={(e) => setEd({ ...ed, customer: e.target.value })} /></Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={ed.phone} onChange={(e) => setEd({ ...ed, phone: e.target.value })} /></Field>
            <Field label="ឧបករណ៍ (ម៉ាក / ម៉ូដែល)"><input className="inp" value={ed.device} onChange={(e) => setEd({ ...ed, device: e.target.value })} /></Field>
            <Field label="IMEI"><input className="inp" value={ed.imei} onChange={(e) => setEd({ ...ed, imei: e.target.value })} /></Field>
            <Field label="បញ្ហា" className="md:col-span-2"><input className="inp" value={ed.issue} onChange={(e) => setEd({ ...ed, issue: e.target.value })} /></Field>
            <Field label="ថ្លៃជួសជុល ($)"><NumInput value={ed.labor} onChange={(v) => setEd({ ...ed, labor: v })} /></Field>
            <Field label="បានបង់ ($)"><NumInput value={ed.paid} onChange={(v) => setEd({ ...ed, paid: v })} /></Field>
            <Field label="ស្ថានភាព"><Select value={ed.status} onChange={(v) => setEd({ ...ed, status: v })} options={lists.repair_status || []} /></Field>
            <Field label="ជាង"><Select value={ed.tech} onChange={(v) => setEd({ ...ed, tech: v })} placeholder="" options={(staff || []).map((x) => x.name)} /></Field>
            <Field label="កំណត់ចំណាំ" className="md:col-span-2"><input className="inp" value={ed.note} onChange={(e) => setEd({ ...ed, note: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
      {parts ? (
        <Modal title={`គ្រឿងបន្លាស់ ${parts.code}`} onClose={() => { setParts(null); reload(); }}>
          <div className="mb-3 grid grid-cols-6 items-end gap-2">
            <Field label="ទំនិញ" className="col-span-3"><select className="inp" value={part.product_code} onChange={(e) => { const p = (prods || []).find((x) => x.code === e.target.value); setPart({ ...part, product_code: e.target.value, price: p ? String(p.price) : '' }); }}>
              <option value="">— ជ្រើស —</option>{(prods || []).filter((p) => !p.track_imei).map((p) => <option key={p.code} value={p.code}>{p.name} (ស្ដុក {p.stock})</option>)}
            </select></Field>
            <Field label="ចំនួន"><NumInput value={part.qty} onChange={(v) => setPart({ ...part, qty: v })} /></Field>
            <Field label="តម្លៃ"><NumInput value={part.price} onChange={(v) => setPart({ ...part, price: v })} /></Field>
            <button className="btn btn-green" onClick={async () => { if (await act(() => api('repairs.addPart', { code: parts.code, product_code: part.product_code, qty: Number(part.qty), price: Number(part.price) }), 'បានបន្ថែម')) loadParts(parts.code); }}>＋</button>
          </div>
          <table className="w-full"><thead><tr><th className="th">ទំនិញ</th><th className="th !text-right">ចំនួន</th><th className="th !text-right">តម្លៃ</th><th className="th !text-right">សរុប</th></tr></thead>
            <tbody>{parts.list.map((p) => <tr key={p.id}><td className="td">{p.name}</td><td className="td text-right">{p.qty}</td><td className="td text-right">{money(p.price)}</td><td className="td text-right">{money(p.qty * p.price)}</td></tr>)}</tbody></table>
          {!parts.list.length ? <div className="py-4 text-center text-slate-400">មិនទាន់មានគ្រឿងបន្លាស់</div> : null}
        </Modal>
      ) : null}
      {pay ? (
        <Modal title={`ទទួលប្រាក់ ${pay.code}`} onClose={() => setPay(null)} footer={<><button className="btn btn-light" onClick={() => setPay(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('repairs.pay', { code: pay.code, amount: Number(pay.amount), date: pay.date }), 'បានទទួលប្រាក់')) { setPay(null); reload(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-center text-rose-700">នៅខ្វះ <b>{money(pay.left)}</b></div>
            <Field label="ចំនួន ($)"><NumInput value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុបការជួសជុល ${del.code} ?`} onNo={() => setDel(null)} onYes={async () => { await act(() => api('repairs.delete', { code: del.code }), 'បានលុប'); setDel(null); reload(); }} /> : null}
    </div>
  );
}
