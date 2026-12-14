'use client';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { ContractModal } from '@/components/ContractModal';
import { fd, money } from '@/lib/util';

const CP = [{ v: 'all', l: 'ទាំងអស់' }, { v: 'today', l: 'ថ្ងៃនេះ' }, { v: 'week', l: 'សប្ដាហ៍នេះ' }, { v: 'month', l: 'ខែនេះ' }, { v: 'late', l: 'យឺតហើយ' }, { v: 'range', l: 'ជ្រើសថ្ងៃ' }];

export default function Collect() {
  const [f, set] = useFilter({ period: 'week' });
  const [st, setSt] = useState('');
  const { data, reload, loading } = useData<any[]>('collect.list', { period: f.period, from: f.from, to: f.to, q: f.q, status: st || undefined });
  const [open, setOpen] = useState('');
  const rows = data || [];
  const late = rows.filter((r) => r.status === 'យឺត');
  const lbl = CP.find((p) => p.v === f.period)?.l || '';
  return (
    <div>
      <PageHead title="តាមទារប្រាក់បង់រំលោះ" icon="☎" sub="បញ្ជីអតិថិជនដែលត្រូវបង់ — ព្រីន ឬ Excel ផ្ញើឲ្យបុគ្គលិកទាក់ទង" />
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="ចំនួនត្រូវតាម" value={rows.length} tone="blue" />
        <Stat label="ទឹកប្រាក់ត្រូវទារ" value={money(rows.reduce((s, r) => s + r.left, 0))} tone="orange" />
        <Stat label="យឺតហើយ" value={late.length} tone="red" />
        <Stat label="ទឹកប្រាក់យឺត" value={money(late.reduce((s, r) => s + r.left, 0))} tone="red" />
      </div>
      <FilterBar f={f} set={set} periods={CP} searchPh="ឈ្មោះ ទូរស័ព្ទ កិច្ចសន្យា អ្នកលក់...">
        <div className="w-40"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['យឺត', 'ដល់ថ្ងៃ', 'ជិតដល់', 'បង់ខ្វះ', 'មិនទាន់ដល់']} /></div>
      </FilterBar>
      <DataTable title="បញ្ជីតាមទារប្រាក់បង់រំលោះ" sub={`${lbl}${periodLabel(f, CP) ? ' · ' + periodLabel(f, CP) : ''}`} rows={rows} loading={loading} landscape onRowClick={(r) => setOpen(r.contract)}
        rowClass={(r) => (r.status === 'យឺត' ? 'bg-rose-50' : r.status === 'ដល់ថ្ងៃ' ? 'bg-orange-50' : '')} cols={[
          { key: 'due', label: 'ថ្ងៃកំណត់', render: (r) => fd(r.due), text: (r) => fd(r.due) }, { key: 'customer', label: 'អតិថិជន' },
          { key: 'phone', label: 'ទូរស័ព្ទ', render: (r) => <a className="text-sky-700 underline" href={`tel:${r.phone}`} onClick={(e) => e.stopPropagation()}>{r.phone}</a>, text: (r) => r.phone },
          { key: 'guarantor', label: 'អ្នកធានា' }, { key: 'g_phone', label: 'ទូរស័ព្ទអ្នកធានា' },
          { key: 'contract', label: 'កិច្ចសន្យា' }, { key: 'no', label: 'លើកទី', align: 'r' }, { key: 'product_name', label: 'ទំនិញ' },
          { key: 'left', label: 'ត្រូវទារ', align: 'r', sum: true, render: (r) => <b>{money(r.left)}</b>, text: (r) => r.left, fmt: (n) => money(n) },
          { key: 'late_days', label: 'យឺត(ថ្ងៃ)', align: 'r', render: (r) => r.late_days || '', text: (r) => r.late_days || '' },
          { key: 'staff', label: 'អ្នកលក់' },
          { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
        ]} />
      {open ? <ContractModal code={open} onClose={() => setOpen('')} onChange={reload} /> : null}
    </div>
  );
}
