'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { ContractModal } from '@/components/ContractModal';
import { fd, money } from '@/lib/util';

export default function Schedule() {
  const [f, set] = useFilter({ period: 'month' });
  const [st, setSt] = useState('');
  const { data, reload, loading } = useData<any[]>('schedule.list', { period: f.period, from: f.from, to: f.to, q: f.q, status: st || undefined });
  const [open, setOpen] = useState('');
  return (
    <div>
      <PageHead title="តារាងបង់រំលោះ" icon="▦" sub="គ្រប់ការបង់រំលោះតាមថ្ងៃកំណត់"><Link href="/contracts/new" className="btn btn-green">＋ បន្ថែមថ្មី</Link></PageHead>
      <FilterBar f={f} set={set} searchPh="លេខកិច្ចសន្យា ឈ្មោះ ទូរស័ព្ទ...">
        <div className="w-44"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['បានបង់', 'យឺត', 'ដល់ថ្ងៃ', 'ជិតដល់', 'បង់ខ្វះ', 'មិនទាន់ដល់']} /></div>
      </FilterBar>
      <DataTable title="តារាងបង់រំលោះ" sub={periodLabel(f)} rows={data || []} loading={loading} landscape onRowClick={(r) => setOpen(r.contract)} cols={[
        { key: 'due', label: 'ថ្ងៃកំណត់', render: (r) => fd(r.due), text: (r) => fd(r.due) }, { key: 'contract', label: 'កិច្ចសន្យា' }, { key: 'no', label: 'លើកទី', align: 'r' },
        { key: 'customer', label: 'អតិថិជន' }, { key: 'phone', label: 'ទូរស័ព្ទ' }, { key: 'product_name', label: 'ទំនិញ' },
        { key: 'amount', label: 'ត្រូវបង់', align: 'r', sum: true, render: (r) => money(r.amount), text: (r) => r.amount, fmt: (n) => money(n) },
        { key: 'paid', label: 'បានបង់', align: 'r', sum: true, render: (r) => money(r.paid), text: (r) => r.paid, fmt: (n) => money(n) },
        { key: 'left', label: 'នៅខ្វះ', align: 'r', sum: true, render: (r) => money(r.left), text: (r) => r.left, fmt: (n) => money(n) },
        { key: 'late_days', label: 'យឺត(ថ្ងៃ)', align: 'r', render: (r) => r.late_days || '', text: (r) => r.late_days || '' },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} />
      {open ? <ContractModal code={open} onClose={() => setOpen('')} onChange={reload} /> : null}
    </div>
  );
}
