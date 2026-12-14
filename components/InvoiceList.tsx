'use client';
import { bulkDelete } from '@/lib/client';
import Link from 'next/link';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import InvoiceModal from '@/components/InvoiceModal';
import { fd, money, num } from '@/lib/util';

export default function InvoiceList({ kind }: { kind: 'sale' | 'buy' }) {
  const sale = kind === 'sale';
  const [f, set] = useFilter({ period: 'month' });
  const [st, setSt] = useState('');
  const { data, reload, loading } = useData<any[]>(sale ? 'sales.list' : 'buys.list', { period: f.period, from: f.from, to: f.to, q: f.q, status: st || undefined });
  const [open, setOpen] = useState('');
  const rows = data || [];
  const tot = rows.reduce((s, r) => s + r.total, 0), paid = rows.reduce((s, r) => s + r.paid, 0), due = rows.reduce((s, r) => s + r.due, 0), profit = rows.reduce((s, r) => s + r.profit, 0);
  return (
    <div>
      <PageHead title={sale ? 'ប្រវត្តិលក់' : 'ប្រវត្តិទិញចូល'} icon={sale ? '📄' : '📑'}>
        <Link href={sale ? '/sales/new' : '/buys/new'} className="btn btn-green">＋ {sale ? 'លក់ថ្មី' : 'ទិញចូលថ្មី'}</Link>
      </PageHead>
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="វិក្កយបត្រ" value={rows.length} tone="blue" />
        <Stat label="សរុប" value={money(tot)} tone="green" />
        <Stat label="បានបង់" value={money(paid)} tone="teal" />
        {sale ? <Stat label="ជំពាក់ / ចំណេញ" value={money(due)} sub={`ចំណេញ ${money(profit)}`} tone="orange" /> : <Stat label="ជំពាក់អ្នកផ្គត់ផ្គង់" value={money(due)} tone="orange" />}
      </div>
      <FilterBar f={f} set={set} searchPh="លេខវិក្កយបត្រ ឈ្មោះ ទូរស័ព្ទ...">
        <div className="w-40"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['បង់គ្រប់', 'បង់ខ្វះ', 'មិនទាន់បង់']} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.inv_no, run: (rs: any[]) => bulkDelete(rs, 'invoice.delete', (r: any) => ({ inv_no: r.inv_no }), reload) }} title={sale ? 'ប្រវត្តិលក់' : 'ប្រវត្តិទិញចូល'} sub={periodLabel(f)} rows={rows} loading={loading} landscape onRowClick={(r) => setOpen(r.inv_no)} cols={[
        { key: 'inv_no', label: 'លេខវិក្កយបត្រ' }, { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) },
        { key: 'party', label: sale ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់' }, { key: 'phone', label: 'ទូរស័ព្ទ' },
        { key: 'qty', label: 'ចំនួន', align: 'r', render: (r) => num(r.qty), text: (r) => r.qty },
        { key: 'total', label: 'សរុប', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        { key: 'paid', label: 'បានបង់', align: 'r', sum: true, render: (r) => money(r.paid), text: (r) => r.paid, fmt: (n) => money(n) },
        { key: 'due', label: 'ជំពាក់', align: 'r', sum: true, render: (r) => money(r.due), text: (r) => r.due, fmt: (n) => money(n) },
        ...(sale ? [{ key: 'profit', label: 'ចំណេញ', align: 'r' as const, sum: true, render: (r: any) => money(r.profit), text: (r: any) => r.profit, fmt: (n: number) => money(n) }] : []),
        { key: 'method', label: 'វិធីទូទាត់' }, { key: 'staff', label: sale ? 'អ្នកលក់' : 'អ្នកទទួល' },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} actions={(r) => (<button className="btn btn-blue !py-0.5" onClick={() => setOpen(r.inv_no)}>មើល</button>)} />
      {open ? <InvoiceModal no={open} onClose={() => setOpen('')} onChange={reload} /> : null}
    </div>
  );
}
