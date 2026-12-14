'use client';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { fd, money, num } from '@/lib/util';

export default function HistCust() {
  const [f, set] = useFilter({ period: 'month' });
  const { data, loading } = useData<any[]>('history.customer', { period: f.period, from: f.from, to: f.to, q: f.q });
  return (
    <div>
      <PageHead title="ប្រវត្តិអតិថិជន" icon="☺" sub="មុខទំនិញដែលអតិថិជនបានទិញ (ម្ដងមួយបន្ទាត់)" />
      <FilterBar f={f} set={set} searchPh="ឈ្មោះ ទូរស័ព្ទ ទំនិញ IMEI..." />
      <DataTable title="ប្រវត្តិអតិថិជន" sub={periodLabel(f)} rows={data || []} loading={loading} landscape cols={[
        { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) }, { key: 'party', label: 'អតិថិជន' }, { key: 'phone', label: 'ទូរស័ព្ទ' }, { key: 'inv_no', label: 'វិក្កយបត្រ' },
        { key: 'name', label: 'ទំនិញ' }, { key: 'imeis', label: 'IMEI' }, { key: 'qty', label: 'ចំនួន', align: 'r', render: (r) => num(r.qty), text: (r) => r.qty },
        { key: 'price', label: 'តម្លៃ', align: 'r', render: (r) => money(r.price), text: (r) => r.price },
        { key: 'amount', label: 'សរុប', align: 'r', sum: true, render: (r) => money(r.amount), text: (r) => r.amount, fmt: (n) => money(n) },
        { key: 'staff', label: 'អ្នកលក់' }, { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} />
    </div>
  );
}
