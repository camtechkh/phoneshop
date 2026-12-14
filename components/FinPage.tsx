'use client';
import { bulkDelete } from '@/lib/client';
import { useState } from 'react';
import { act, api, useData } from '@/lib/client';
import { Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { fd, money, todayStr } from '@/lib/util';

const SRC: Record<string, string> = { manual: 'បញ្ចូលដោយដៃ', inst: 'បង់រំលោះ', repair: 'ជួសជុល', buy: 'ទិញចូល', sale: 'លក់' };

export default function FinPage({ kind }: { kind: 'income' | 'expense' }) {
  const inc = kind === 'income';
  const { lists } = useSettings();
  const [f, set] = useFilter({ period: 'month' });
  const [cat, setCat] = useState('');
  const { data, reload, loading } = useData<any[]>(`${kind}.list`, { period: f.period, from: f.from, to: f.to, q: f.q, category: cat || undefined });
  const [ed, setEd] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = data || [];
  const cats = inc ? lists.inc_cat || [] : lists.exp_cat || [];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const byCat: Record<string, number> = {};
  rows.forEach((r) => (byCat[r.category] = (byCat[r.category] || 0) + r.amount));
  const blank = () => ({ date: todayStr(), category: cats[0] || '', description: '', amount: '', method: lists.pay_method?.[0] || '' });
  return (
    <div>
      <PageHead title={inc ? 'ចំណូល' : 'ចំណាយ'} icon={inc ? '▲' : '▼'}><button className="btn btn-green" onClick={() => setEd(blank())}>＋ {inc ? 'ចំណូលថ្មី' : 'ចំណាយថ្មី'}</button></PageHead>
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label={inc ? 'ចំណូលសរុប' : 'ចំណាយសរុប'} value={money(total)} tone={inc ? 'green' : 'red'} />
        <Stat label="ចំនួនកំណត់ត្រា" value={rows.length} tone="blue" />
        {Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => <Stat key={k} label={k} value={money(v)} tone="teal" />)}
      </div>
      <FilterBar f={f} set={set}>
        <div className="w-44"><Select value={cat} onChange={setCat} placeholder="គ្រប់ប្រភេទ" options={cats} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.id, run: (rs: any[]) => bulkDelete(rs, `${kind}.delete`, (r: any) => ({ id: r.id }), reload), can: (r: any) => r.source === 'manual' }} title={inc ? 'តារាងចំណូល' : 'តារាងចំណាយ'} sub={periodLabel(f)} rows={rows} loading={loading} rowClass={(r) => (r.source !== 'manual' ? 'bg-slate-50' : '')}
        onRowClick={(r) => r.source === 'manual' && setEd({ ...r, date: String(r.date).slice(0, 10), amount: String(r.amount) })} cols={[
          { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) }, { key: 'category', label: 'ប្រភេទ' }, { key: 'description', label: 'ពិពណ៌នា' },
          { key: 'ref', label: 'យោង' }, { key: 'method', label: 'វិធីទូទាត់' }, { key: 'source', label: 'ប្រភព', render: (r) => SRC[r.source] || r.source, text: (r) => SRC[r.source] || r.source },
          { key: 'amount', label: 'ចំនួន ($)', align: 'r', sum: true, render: (r) => money(r.amount), text: (r) => r.amount, fmt: (n) => money(n) },
        ]} actions={(r) => r.source === 'manual' ? <div className="flex gap-1"><button className="btn btn-blue !py-0.5" onClick={() => setEd({ ...r, date: String(r.date).slice(0, 10), amount: String(r.amount) })}>កែ</button><button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button></div> : <span className="text-sm text-slate-400">ស្វ័យប្រវត្តិ</span>} />
      {ed ? (
        <Modal title={ed.id ? 'កែកំណត់ត្រា' : inc ? 'ចំណូលថ្មី' : 'ចំណាយថ្មី'} onClose={() => setEd(null)} footer={<><button className="btn btn-light" onClick={() => setEd(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api(`${kind}.save`, { ...ed, amount: Number(ed.amount) }), 'បានរក្សាទុក')) { setEd(null); reload(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={ed.date} onChange={(e) => setEd({ ...ed, date: e.target.value })} /></Field>
            <Field label="ប្រភេទ" req><Select value={ed.category} onChange={(v) => setEd({ ...ed, category: v })} options={cats} /></Field>
            <Field label="ចំនួន ($)" req><NumInput value={ed.amount} onChange={(v) => setEd({ ...ed, amount: v })} /></Field>
            <Field label="វិធីទូទាត់"><Select value={ed.method} onChange={(v) => setEd({ ...ed, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
            <Field label="ពិពណ៌នា" className="col-span-2"><input className="inp" value={ed.description} onChange={(e) => setEd({ ...ed, description: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text="លុបកំណត់ត្រានេះ?" onNo={() => setDel(null)} onYes={async () => { await act(() => api(`${kind}.delete`, { id: del.id }), 'បានលុប'); setDel(null); reload(); }} /> : null}
    </div>
  );
}
