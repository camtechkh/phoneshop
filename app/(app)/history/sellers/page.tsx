'use client';
import { useData } from '@/lib/client';
import { FilterBar, PageHead, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { money, num } from '@/lib/util';

export default function HistSellers() {
  const [f, set] = useFilter({ period: 'month' });
  const { data, loading } = useData<any[]>('report.sales', { period: f.period, from: f.from, to: f.to, q: f.q, group: 'staff' });
  return (
    <div>
      <PageHead title="ប្រវត្តិអ្នកលក់" icon="☻" sub="ការលក់សរុបតាមបុគ្គលិកអ្នកលក់" />
      <FilterBar f={f} set={set} />
      <DataTable title="ប្រវត្តិអ្នកលក់" sub={periodLabel(f)} rows={data || []} loading={loading} cols={[
        { key: 'k', label: 'អ្នកលក់' }, { key: 'invoices', label: 'វិក្កយបត្រ', align: 'r', sum: true }, { key: 'qty', label: 'ចំនួនលក់', align: 'r', sum: true, render: (r) => num(r.qty), text: (r) => r.qty, fmt: (n) => num(n) },
        { key: 'total', label: 'ទឹកប្រាក់លក់', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        { key: 'profit', label: 'ចំណេញ', align: 'r', sum: true, render: (r) => money(r.profit), text: (r) => r.profit, fmt: (n) => money(n) },
      ]} />
    </div>
  );
}
