'use client';
import Link from 'next/link';
import { useState } from 'react';
import { act, api, printTable, useData } from '@/lib/client';
import { Badge, Confirm, FilterBar, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { ContractModal } from '@/components/ContractModal';
import { AdjustRow } from '@/components/AdjustRow';
import { useSettings } from '@/components/Shell';
import { FREQS, fd, money, todayStr } from '@/lib/util';

const CP = [{ v: 'duenow', l: 'ថ្ងៃនេះ + យឺត' }, { v: 'all', l: 'ទាំងអស់' }, { v: 'today', l: 'ថ្ងៃនេះ' }, { v: 'week', l: 'សប្ដាហ៍នេះ' }, { v: 'month', l: 'ខែនេះ' }, { v: 'late', l: 'យឺតហើយ' }, { v: 'range', l: 'ជ្រើសថ្ងៃ' }];

// ព្រីនបែងជាក្រុម: ត្រូវបង់ថ្ងៃនេះ / យឺត (មិនទាន់បង់មុនថ្ងៃនេះ) / ជិតដល់
function printGrouped(rows: any[], period: string, lbl: string) {
  const today = todayStr();
  const cols = ['ថ្ងៃកំណត់', 'អតិថិជន', 'ទូរស័ព្ទ', 'កិច្ចសន្យា', 'លើកទី', 'ប្រភេទបង់', 'ទំនិញ', 'ត្រូវទារ ($)', 'យឺត(ថ្ងៃ)', 'អ្នកលក់'];
  const line = (r: any) => [fd(r.due), r.customer, r.phone, r.contract, r.no, r.freq_label, r.product_name, r.left.toFixed(2), r.late_days || '', r.staff];
  const sum = (a: any[]) => a.reduce((s, r) => s + r.left, 0);
  const foot = (a: any[]) => ['', 'សរុប', '', '', '', '', '', sum(a).toFixed(2), '', ''];
  const groups = [
    { title: `ត្រូវបង់ថ្ងៃនេះ (${fd(today)})`, list: rows.filter((r) => r.due === today) },
    { title: 'យឺត — មិនទាន់បង់មុនថ្ងៃនេះ', list: rows.filter((r) => r.due < today) },
    { title: 'ជិតដល់ (ក្រោយថ្ងៃនេះ)', list: rows.filter((r) => r.due > today) },
  ].filter((g, i) => i < 2 || g.list.length);
  printTable({
    title: 'បញ្ជីអតិថិជនត្រូវបង់រំលោះ', sub: `ថ្ងៃទី ${fd(today)} · ${lbl}`, cols, rows: [], landscape: true,
    align: ['l', 'l', 'l', 'l', 'r', 'l', 'l', 'r', 'r', 'l'],
    sections: groups.map((g) => ({ title: g.title, rows: g.list.map(line), foot: g.list.length ? foot(g.list) : undefined })),
    grand: ['', 'សរុបទាំងអស់ (' + rows.length + ')', '', '', '', '', '', sum(rows).toFixed(2), '', ''],
  });
}

// បញ្ជីអ្នកយឺត/ជំពាក់ ១ ជួរ = ១ កិច្ចសន្យា · A4 បញ្ឈរ
async function printLateList(staff: string, freq: string) {
  const today = todayStr();
  const rows: any[] = await api('collect.list', { period: 'late', staff: staff || undefined, freq: freq || undefined });
  const by = new Map<string, any>();
  for (const r of rows) {
    const g = by.get(r.contract) || { customer: r.customer, phone: r.phone, contract: r.contract, n: 0, owed: 0, days: 0, since: r.due, staff: r.staff };
    g.n++; g.owed += r.left; g.days = Math.max(g.days, r.late_days || 0); if (r.due < g.since) g.since = r.due;
    by.set(r.contract, g);
  }
  const list = Array.from(by.values()).sort((a, b) => b.days - a.days);
  printTable({
    title: 'បញ្ជីអតិថិជនយឺត / ជំពាក់បង់រំលោះ', sub: `ថ្ងៃទី ${fd(today)}${staff ? ' · អ្នកលក់ ' + staff : ''} · ${list.length} នាក់`,
    cols: ['អតិថិជន', 'ទូរស័ព្ទ', 'កិច្ចសន្យា', 'យឺត(ដង)', 'យឺត(ថ្ងៃ)', 'ជំពាក់ ($)', 'អ្នកលក់'],
    rows: list.map((g) => [g.customer, g.phone, g.contract, g.n, g.days, g.owed.toFixed(2), g.staff]),
    align: ['l', 'l', 'l', 'r', 'r', 'r', 'l'],
    foot: ['សរុប', '', '', list.reduce((s, g) => s + g.n, 0), '', list.reduce((s, g) => s + g.owed, 0).toFixed(2), ''],
    paper: 'A4', landscape: false,
  });
}

export default function Collect() {
  const [f, set] = useFilter({ period: 'duenow' });
  const [st, setSt] = useState('');
  const [fq, setFq] = useState('');
  const [sf, setSf] = useState('');
  const { data: staff } = useData<any[]>('staff.list', {});
  const { data, reload, loading } = useData<any[]>('collect.list', { period: f.period, from: f.from, to: f.to, q: f.q, status: st || undefined, freq: fq || undefined, staff: sf || undefined });
  const [open, setOpen] = useState('');
  const [editCode, setEditCode] = useState('');
  const [adj, setAdj] = useState<any>(null);
  const [delC, setDelC] = useState<any>(null);
  const { me, can } = useSettings();
  const rows = data || [];
  const late = rows.filter((r) => r.status === 'យឺត');
  const lbl = (CP.find((p) => p.v === f.period)?.l || '') + (sf ? ` · អ្នកលក់ ${sf}` : '');
  return (
    <div>
      <PageHead title="តារាងអតិថិជនបង់ប្រាក់" icon="☎" sub="បញ្ជីអតិថិជនដែលត្រូវបង់ — ព្រីន ឬ Excel ផ្ញើឲ្យបុគ្គលិកទាក់ទង">
        <Link href="/contracts/new" className="btn btn-green">＋ បន្ថែមថ្មី</Link>
        <button className="btn btn-red" onClick={() => printLateList(sf, fq)}>🖨 បញ្ជីអ្នកយឺត (A4 បញ្ឈរ)</button>
        <button className="btn btn-blue" onClick={() => printGrouped(rows, f.period, lbl)}>🖨 ព្រីនបែងជាក្រុម (ថ្ងៃនេះ + យឺត)</button>
      </PageHead>
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="ចំនួនត្រូវតាម" value={rows.length} tone="blue" />
        <Stat label="ទឹកប្រាក់ត្រូវទារ" value={money(rows.reduce((s, r) => s + r.left, 0))} tone="orange" />
        <Stat label="យឺតហើយ" value={late.length} tone="red" />
        <Stat label="ទឹកប្រាក់យឺត" value={money(late.reduce((s, r) => s + r.left, 0))} tone="red" />
      </div>
      <FilterBar f={f} set={set} periods={CP} searchPh="ឈ្មោះ ទូរស័ព្ទ កិច្ចសន្យា អ្នកលក់...">
        <div className="w-48"><Select value={fq} onChange={setFq} placeholder="ប្រភេទបង់ទាំងអស់" options={FREQS.map((x) => ({ v: x.k, l: x.label }))} /></div>
        <div className="w-48"><Select value={sf} onChange={setSf} placeholder="អ្នកលក់ទាំងអស់" options={(staff || []).map((x) => x.name)} /></div>
        <div className="w-40"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['យឺត', 'ដល់ថ្ងៃ', 'ជិតដល់', 'បង់ខ្វះ', 'មិនទាន់ដល់', 'បានបង់']} /></div>
      </FilterBar>
      <DataTable title="តារាងអតិថិជនបង់ប្រាក់" sub={`${lbl}${periodLabel(f, CP) ? ' · ' + periodLabel(f, CP) : ''}`} rows={rows} loading={loading} landscape onRowClick={(r) => setOpen(r.contract)}
        actions={(r) => (
          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
            {me?.role === 'admin' ? <button className="btn btn-blue !py-0.5" onClick={() => setAdj(r)}>✏ កែលើកនេះ</button> : null}
            {me?.role === 'admin' ? <button className="btn btn-light !py-0.5" onClick={() => setEditCode(r.contract)}>កិច្ចសន្យា</button> : null}
            {can('delete') ? <button className="btn btn-red !py-0.5" onClick={() => setDelC(r)}>🗑 លុប</button> : null}
          </div>
        )}
        rowClass={(r) => (r.status === 'យឺត' ? 'bg-rose-50' : r.status === 'ដល់ថ្ងៃ' ? 'bg-orange-50' : '')} cols={[
          { key: 'due', label: 'ថ្ងៃកំណត់', render: (r) => fd(r.due), text: (r) => fd(r.due) }, { key: 'customer', label: 'អតិថិជន' },
          { key: 'phone', label: 'ទូរស័ព្ទ', render: (r) => <a className="text-sky-700 underline" href={`tel:${r.phone}`} onClick={(e) => e.stopPropagation()}>{r.phone}</a>, text: (r) => r.phone },
          { key: 'guarantor', label: 'អ្នកធានា' }, { key: 'g_phone', label: 'ទូរស័ព្ទអ្នកធានា' },
          { key: 'contract', label: 'កិច្ចសន្យា' }, { key: 'no', label: 'លើកទី', align: 'r' }, { key: 'freq_label', label: 'ប្រភេទបង់' }, { key: 'product_name', label: 'ទំនិញ' },
          { key: 'left', label: 'ត្រូវទារ', align: 'r', sum: true, render: (r) => <b>{money(r.left)}</b>, text: (r) => r.left, fmt: (n) => money(n) },
          { key: 'late_days', label: 'យឺត(ថ្ងៃ)', align: 'r', render: (r) => r.late_days || '', text: (r) => r.late_days || '' },
          { key: 'staff', label: 'អ្នកលក់' },
          { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
        ]} />
      {open ? <ContractModal code={open} onClose={() => setOpen('')} onChange={reload} /> : null}
      {adj ? <AdjustRow row={adj} onClose={() => setAdj(null)} onDone={reload} /> : null}
      {editCode ? <ContractModal code={editCode} autoEdit onClose={() => setEditCode('')} onChange={reload} /> : null}
      {delC ? <Confirm text={`លុបកិច្ចសន្យា ${delC.contract} (${delC.customer}) ទាំងមូល ? តារាងបង់ ប្រាក់ចូលពាក់ព័ន្ធ និងរូបភាព នឹងត្រូវលុបទាំងអស់ ហើយទំនិញត្រឡប់ចូលស្ដុកវិញ។`} onNo={() => setDelC(null)} onYes={async () => { await act(() => api('contracts.delete', { code: delC.contract }), 'បានលុបកិច្ចសន្យា'); setDelC(null); reload(); }} /> : null}
    </div>
  );
}
