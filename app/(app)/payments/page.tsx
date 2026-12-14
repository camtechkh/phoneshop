'use client';
import { bulkDelete } from '@/lib/client';
import { useData } from '@/lib/client';
import { FilterBar, PageHead, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { fd, money, riel } from '@/lib/util';

export default function Payments() {
  const [f, set] = useFilter({ period: 'month' });
  const { data, loading, reload } = useData<any[]>('payments.list', { period: f.period, from: f.from, to: f.to, q: f.q });
  return (
    <div>
      <PageHead title="ប្រវត្តិការបង់ប្រាក់" icon="$" sub="ការបង់បន្ថែមលើវិក្កយបត្រជំពាក់" />
      <FilterBar f={f} set={set} />
      <DataTable bulk={{ key: (r: any) => r.id, run: (rs: any[]) => bulkDelete(rs, 'payments.delete', (r: any) => ({ id: r.id }), reload) }} title="ប្រវត្តិការបង់ប្រាក់" sub={periodLabel(f)} rows={data || []} loading={loading} cols={[
        { key: 'date', label: 'កាលបរិច្ឆេទ', render: (r) => fd(r.date), text: (r) => fd(r.date) }, { key: 'type', label: 'ប្រភេទ', render: (r) => (r.type === 'sale' ? 'លក់' : 'ទិញ'), text: (r) => (r.type === 'sale' ? 'លក់' : 'ទិញ') },
        { key: 'inv_no', label: 'លេខវិក្កយបត្រ' }, { key: 'party', label: 'អតិថិជន / អ្នកផ្គត់ផ្គង់' },
        { key: 'amount', label: 'ចំនួន ($)', align: 'r', sum: true, render: (r) => money(r.amount), text: (r) => r.amount, fmt: (n) => money(n) },
        { key: 'amount_khr', label: 'ចំនួន (៛)', align: 'r', render: (r) => (r.amount_khr ? riel(r.amount_khr) : ''), text: (r) => r.amount_khr },
        { key: 'method', label: 'វិធីទូទាត់' }, { key: 'note', label: 'កំណត់ចំណាំ' },
      ]} />
    </div>
  );
}
