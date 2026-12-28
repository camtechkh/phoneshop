'use client';
import { useState } from 'react';
import { act, api, bulkDelete, useData } from '@/lib/client';
import { Field, FilterBar, Modal, NumInput, PageHead, Select, periodLabel, useFilter } from '@/components/ui';
import { useSettings } from '@/components/Shell';
import { DataTable } from '@/components/DataTable';
import { fd, money, riel } from '@/lib/util';

export default function Payments() {
  const [f, set] = useFilter({ period: 'month' });
  const { me, lists } = useSettings();
  const isAdmin = me?.role === 'admin';
  const [ed, setEd] = useState<any>(null);
  const { data, loading, reload } = useData<any[]>('payments.list', { period: f.period, from: f.from, to: f.to, q: f.q });
  return (
    <div>
      <PageHead title="ប្រវត្តិការបង់ប្រាក់" icon="$" sub="ការបង់បន្ថែមលើវិក្កយបត្រជំពាក់ (Admin អាចកែ / លុប)" />
      <FilterBar f={f} set={set} />
      <DataTable bulk={!isAdmin ? undefined : { key: (r: any) => r.id, run: (rs: any[]) => bulkDelete(rs, 'payments.delete', (r: any) => ({ id: r.id }), reload) }} title="ប្រវត្តិការបង់ប្រាក់" sub={periodLabel(f)} rows={data || []} loading={loading} actions={isAdmin ? (r: any) => <button className="btn btn-blue !py-0.5" onClick={() => setEd({ id: r.id, amount: String(r.amount), amount_khr: String(r.amount_khr || 0), date: String(r.date).slice(0, 10), method: r.method, note: r.note })}>កែ</button> : undefined} cols={[
        { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) }, { key: 'type', label: 'ប្រភេទ', render: (r) => (r.type === 'sale' ? 'លក់' : 'ទិញ'), text: (r) => (r.type === 'sale' ? 'លក់' : 'ទិញ') },
        { key: 'inv_no', label: 'លេខវិក្កយបត្រ' }, { key: 'party', label: 'អតិថិជន / អ្នកផ្គត់ផ្គង់' },
        { key: 'amount', label: 'ចំនួន ($)', align: 'r', sum: true, render: (r) => money(r.amount), text: (r) => r.amount, fmt: (n) => money(n) },
        { key: 'amount_khr', label: 'ចំនួន (៛)', align: 'r', render: (r) => (r.amount_khr ? riel(r.amount_khr) : ''), text: (r) => r.amount_khr },
        { key: 'method', label: 'វិធីទូទាត់' }, { key: 'note', label: 'កំណត់ចំណាំ' },
      ]} />
      {ed ? (
        <Modal title="កែការទូទាត់" onClose={() => setEd(null)} footer={<><button className="btn btn-light" onClick={() => setEd(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('payments.update', ed), 'បានកែ')) { setEd(null); reload(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ចំនួន ($)"><NumInput value={ed.amount} onChange={(v) => setEd({ ...ed, amount: v })} /></Field>
            <Field label="ចំនួន (៛)"><NumInput value={ed.amount_khr} onChange={(v) => setEd({ ...ed, amount_khr: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={ed.date} onChange={(e) => setEd({ ...ed, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់"><Select value={ed.method} onChange={(v) => setEd({ ...ed, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
            <Field label="កំណត់ចំណាំ" className="col-span-2"><input className="inp" value={ed.note} onChange={(e) => setEd({ ...ed, note: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
