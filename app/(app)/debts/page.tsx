'use client';
import { bulkDelete } from '@/lib/client';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, Stat, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import InvoiceModal from '@/components/InvoiceModal';
import { fd, money } from '@/lib/util';

export default function Debts() {
  const [f, set] = useFilter({ period: 'all' });
  const [type, setType] = useState('');
  const [st, setSt] = useState('');
  const { data, reload, loading } = useData<any[]>('debts.list', { type: type || undefined, status: st || undefined, q: f.q });
  const [open, setOpen] = useState('');
  const rows = data || [];
  const recv = rows.filter((r) => r.type === 'sale').reduce((s, r) => s + r.due, 0), pay = rows.filter((r) => r.type === 'buy').reduce((s, r) => s + r.due, 0);
  return (
    <div>
      <PageHead title="ជំពាក់" icon="⚖" sub="វិក្កយបត្រទិញ / លក់ ដែលនៅមិនទាន់បង់គ្រប់" />
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="ត្រូវទារពីអតិថិជន" value={money(recv)} tone="orange" />
        <Stat label="ត្រូវសងអ្នកផ្គត់ផ្គង់" value={money(pay)} tone="red" />
        <Stat label="ចំនួនវិក្កយបត្រ" value={rows.length} tone="blue" />
      </div>
      <FilterBar f={f} set={set} periods={[]}>
        <div className="w-40"><Select value={type} onChange={setType} placeholder="ទិញ + លក់" options={[{ v: 'sale', l: 'លក់ (អតិថិជន)' }, { v: 'buy', l: 'ទិញ (អ្នកផ្គត់ផ្គង់)' }]} /></div>
        <div className="w-40"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['បង់ខ្វះ', 'មិនទាន់បង់']} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.inv_no, run: (rs: any[]) => bulkDelete(rs, 'invoice.delete', (r: any) => ({ inv_no: r.inv_no }), reload) }} title="តារាងជំពាក់" rows={rows} loading={loading} landscape onRowClick={(r) => setOpen(r.inv_no)} cols={[
        { key: 'type', label: 'ប្រភេទ', render: (r) => (r.type === 'sale' ? 'លក់' : 'ទិញ'), text: (r) => (r.type === 'sale' ? 'លក់' : 'ទិញ') },
        { key: 'inv_no', label: 'លេខវិក្កយបត្រ' }, { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) },
        { key: 'party', label: 'អតិថិជន / អ្នកផ្គត់ផ្គង់' }, { key: 'phone', label: 'ទូរស័ព្ទ' },
        { key: 'total', label: 'សរុប', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        { key: 'paid', label: 'បានបង់', align: 'r', sum: true, render: (r) => money(r.paid), text: (r) => r.paid, fmt: (n) => money(n) },
        { key: 'due', label: 'នៅជំពាក់', align: 'r', sum: true, render: (r) => <b className="text-rose-700">{money(r.due)}</b>, text: (r) => r.due, fmt: (n) => money(n) },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} actions={(r) => <button className="btn btn-green !py-0.5" onClick={() => setOpen(r.inv_no)}>$ បង់</button>} />
      {open ? <InvoiceModal no={open} onClose={() => setOpen('')} onChange={reload} /> : null}
    </div>
  );
}
