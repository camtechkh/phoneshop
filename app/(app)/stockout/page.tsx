'use client';
import { bulkDelete } from '@/lib/client';
import { useState } from 'react';
import { act, api, useData } from '@/lib/client';
import { Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, useFilter, periodLabel } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { fd, money, num, periodRange, todayStr } from '@/lib/util';

export default function StockOut() {
  const { lists } = useSettings();
  const [f, set] = useFilter({ period: 'month' });
  const [from, to] = periodRange(f.period, f.from, f.to);
  const { data, reload, loading } = useData<any[]>('stockout.list', { from, to });
  const { data: prods } = useData<any[]>('products.list', {});
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = (data || []).filter((r) => !f.q || `${r.type} ${r.ref} ${r.code} ${r.name} ${r.staff} ${r.note}`.toLowerCase().includes(f.q.toLowerCase()));
  const save = async () => { if (await act(() => api('stockout.add', edit), 'បានកាត់ស្ដុក')) { setEdit(null); reload(); } };
  return (
    <div>
      <PageHead title="កាត់ស្ដុក / គ្រឿងបន្លាស់" icon="↗" sub="កាត់ទំនិញចេញពីស្ដុក ដោយមិនមែនលក់ (ជួសជុល ខូច/បាត់ ប្រើផ្ទាល់ខ្លួន...)">
        <button className="btn btn-green" onClick={() => setEdit({ date: todayStr(), type: lists.so_type?.[2] || 'ផ្សេងៗ', code: '', qty: '1', ref: '', staff: '', note: '' })}>＋ កាត់ស្ដុក</button>
      </PageHead>
      <FilterBar f={f} set={set} />
      <DataTable bulk={{ key: (r: any) => r.id, run: (rs: any[]) => bulkDelete(rs, 'stockout.delete', (r: any) => ({ id: r.id }), reload) }} title="កាត់ស្ដុក" sub={periodLabel(f)} rows={rows} loading={loading} landscape cols={[
        { key: 'date', label: 'ថ្ងៃ', render: (r) => fd(r.date), text: (r) => fd(r.date) }, { key: 'type', label: 'ប្រភេទ' }, { key: 'ref', label: 'យោង' }, { key: 'code', label: 'កូដ' }, { key: 'name', label: 'ឈ្មោះទំនិញ' },
        { key: 'qty', label: 'ចំនួន', align: 'r', sum: true, render: (r) => num(r.qty), text: (r) => r.qty, fmt: (n) => num(n) },
        { key: 'cost', label: 'ថ្លៃដើម/ឯកតា', align: 'r', render: (r) => money(r.cost), text: (r) => r.cost },
        { key: 'price', label: 'តម្លៃលក់/ឯកតា', align: 'r', render: (r) => money(r.price), text: (r) => r.price },
        { key: 'tcost', label: 'ថ្លៃដើមសរុប', align: 'r', sum: true, render: (r) => money(r.qty * r.cost), text: (r) => r.qty * r.cost, fmt: (n) => money(n) },
        { key: 'staff', label: 'អ្នកធ្វើ' }, { key: 'note', label: 'ចំណាំ' },
      ]} actions={(r) => (r.type === 'បង់រំលោះ' || r.type === 'ជួសជុល' ? null : <button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button>)} />
      {edit ? (
        <Modal title="កាត់ស្ដុក" onClose={() => setEdit(null)} footer={<><button className="btn btn-light" onClick={() => setEdit(null)}>បោះបង់</button><button className="btn btn-green" onClick={save}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ថ្ងៃ"><input type="date" className="inp" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></Field>
            <Field label="ប្រភេទ"><Select value={edit.type} onChange={(v) => setEdit({ ...edit, type: v })} options={(lists.so_type || []).filter((x) => x !== 'បង់រំលោះ')} /></Field>
            <Field label="ទំនិញ" req className="col-span-2">
              <select className="inp" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })}>
                <option value="">— ជ្រើសទំនិញ —</option>
                {(prods || []).filter((p) => !p.track_imei).map((p) => <option key={p.code} value={p.code}>{p.code} · {p.name} (ស្ដុក {num(p.stock)})</option>)}
              </select>
            </Field>
            <Field label="ចំនួន" req><NumInput value={edit.qty} onChange={(v) => setEdit({ ...edit, qty: v })} /></Field>
            <Field label="យោង"><input className="inp" value={edit.ref} onChange={(e) => setEdit({ ...edit, ref: e.target.value })} /></Field>
            <Field label="អ្នកធ្វើ"><input className="inp" value={edit.staff} onChange={(e) => setEdit({ ...edit, staff: e.target.value })} /></Field>
            <Field label="ចំណាំ"><input className="inp" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text="លុបកំណត់ត្រានេះ (ស្ដុកនឹងត្រឡប់មកវិញ) ?" onNo={() => setDel(null)} onYes={async () => { if (await act(() => api('stockout.delete', { id: del.id }), 'បានលុប')) reload(); setDel(null); }} /> : null}
    </div>
  );
}
