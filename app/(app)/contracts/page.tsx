'use client';
import { bulkDelete } from '@/lib/client';
import Link from 'next/link';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { ContractModal } from '@/components/ContractModal';
import { fd, money } from '@/lib/util';

export default function Contracts() {
  const [f, set] = useFilter({ period: 'all' });
  const [st, setSt] = useState('');
  const { data, reload, loading } = useData<any[]>('contracts.list', { period: f.period, from: f.from, to: f.to, q: f.q, status: st || undefined });
  const [open, setOpen] = useState('');
  const rows = data || [];
  return (
    <div>
      <PageHead title="កិច្ចសន្យាបង់រំលោះ" icon="📝"><Link href="/contracts/new" className="btn btn-green">＋ កិច្ចសន្យាថ្មី</Link></PageHead>
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="កិច្ចសន្យា" value={rows.length} tone="blue" />
        <Stat label="សរុបត្រូវបង់" value={money(rows.reduce((s, r) => s + r.total, 0))} tone="teal" />
        <Stat label="បានបង់" value={money(rows.reduce((s, r) => s + r.paid, 0))} tone="green" />
        <Stat label="នៅខ្វះ" value={money(rows.reduce((s, r) => s + r.remain, 0))} tone="red" />
      </div>
      <FilterBar f={f} set={set} searchPh="លេខកិច្ចសន្យា ឈ្មោះ ទូរស័ព្ទ IMEI...">
        <div className="w-40"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['កំពុងបង់', 'យឺត', 'បញ្ចប់']} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.code, run: (rs: any[]) => bulkDelete(rs, 'contracts.delete', (r: any) => ({ code: r.code }), reload) }} title="កិច្ចសន្យាបង់រំលោះ" sub={periodLabel(f)} rows={rows} loading={loading} landscape onRowClick={(r) => setOpen(r.code)} cols={[
        { key: 'code', label: 'លេខកិច្ចសន្យា' }, { key: 'date', label: 'ថ្ងៃចុះកិច្ចសន្យា', render: (r) => fd(r.date), text: (r) => fd(r.date) },
        { key: 'customer', label: 'អតិថិជន' }, { key: 'phone', label: 'ទូរស័ព្ទ' }, { key: 'product_name', label: 'ទំនិញ' }, { key: 'imei', label: 'IMEI' },
        { key: 'price', label: 'តម្លៃលក់', align: 'r', render: (r) => money(r.price), text: (r) => r.price },
        { key: 'down', label: 'ប្រាក់កក់', align: 'r', render: (r) => money(r.down), text: (r) => r.down },
        { key: 'freq_label', label: 'ប្រភេទបង់' }, { key: 'months', label: 'ចំនួនដង', align: 'r' }, { key: 'monthly', label: 'បង់ម្ដង', align: 'r', render: (r) => money(r.monthly), text: (r) => r.monthly },
        { key: 'total', label: 'សរុបត្រូវបង់', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        { key: 'paid', label: 'បានបង់', align: 'r', sum: true, render: (r) => money(r.paid), text: (r) => r.paid, fmt: (n) => money(n) },
        { key: 'remain', label: 'នៅខ្វះ', align: 'r', sum: true, render: (r) => money(r.remain), text: (r) => r.remain, fmt: (n) => money(n) },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} actions={(r) => <button className="btn btn-blue !py-0.5" onClick={() => setOpen(r.code)}>មើល</button>} />
      {open ? <ContractModal code={open} onClose={() => setOpen('')} onChange={reload} /> : null}
    </div>
  );
}
