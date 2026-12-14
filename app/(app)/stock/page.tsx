'use client';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, Stat, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { money, num } from '@/lib/util';

export default function StockPage() {
  const { data, loading } = useData<any[]>('products.list', {});
  const { lists } = useSettings();
  const [f, set] = useFilter({});
  const [cat, setCat] = useState('');
  const [st, setSt] = useState('');
  const rows = (data || []).filter((p) => (!cat || p.category === cat) && (!st || p.status === st) && (!f.q || `${p.code} ${p.name} ${p.brand}`.toLowerCase().includes(f.q.toLowerCase())));
  const vc = rows.reduce((s, r) => s + Math.max(0, r.value_cost), 0), vs = rows.reduce((s, r) => s + Math.max(0, r.value_sale), 0);
  return (
    <div>
      <PageHead title="ស្ដុកបច្ចុប្បន្ន" icon="▤" />
      <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="មុខទំនិញ" value={rows.length} tone="blue" />
        <Stat label="តម្លៃស្ដុក (ដើម)" value={money(vc)} tone="teal" />
        <Stat label="តម្លៃស្ដុក (លក់)" value={money(vs)} tone="green" />
        <Stat label="ជិតអស់ / អស់" value={`${rows.filter((r) => r.status === 'ជិតអស់').length} / ${rows.filter((r) => r.status === 'អស់ស្ដុក').length}`} tone="orange" />
      </div>
      <FilterBar f={f} set={set} periods={[]}>
        <div className="w-44"><Select value={cat} onChange={setCat} placeholder="ប្រភេទទាំងអស់" options={lists.category || []} /></div>
        <div className="w-40"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={['គ្រប់គ្រាន់', 'ជិតអស់', 'អស់ស្ដុក']} /></div>
      </FilterBar>
      <DataTable title="ស្ដុកបច្ចុប្បន្ន" rows={rows} loading={loading} landscape rowClass={(r) => (r.status === 'អស់ស្ដុក' ? 'bg-rose-50' : r.status === 'ជិតអស់' ? 'bg-amber-50' : '')} cols={[
        { key: 'code', label: 'កូដ' }, { key: 'name', label: 'ឈ្មោះមុខទំនិញ' }, { key: 'brand', label: 'ម៉ាក' }, { key: 'category', label: 'ប្រភេទ' }, { key: 'unit', label: 'ខ្នាត' },
        { key: 'in_qty', label: 'ចូល', align: 'r', render: (r) => num(r.in_qty), text: (r) => r.in_qty },
        { key: 'sold_qty', label: 'លក់ចេញ', align: 'r', render: (r) => num(r.sold_qty), text: (r) => r.sold_qty },
        { key: 'out_qty', label: 'កាត់ស្ដុក', align: 'r', render: (r) => num(r.out_qty), text: (r) => r.out_qty },
        { key: 'stock', label: 'ស្ដុក', align: 'r', sum: true, render: (r) => <b>{num(r.stock)}</b>, text: (r) => r.stock, fmt: (n) => num(n) },
        { key: 'min_stock', label: 'អប្បបរមា', align: 'r', render: (r) => num(r.min_stock), text: (r) => r.min_stock },
        { key: 'cost', label: 'តម្លៃដើម', align: 'r', render: (r) => money(r.cost), text: (r) => r.cost },
        { key: 'value_cost', label: 'តម្លៃស្ដុក (ដើម)', align: 'r', sum: true, render: (r) => money(r.value_cost), text: (r) => r.value_cost, fmt: (n) => money(n) },
        { key: 'value_sale', label: 'តម្លៃស្ដុក (លក់)', align: 'r', sum: true, render: (r) => money(r.value_sale), text: (r) => r.value_sale, fmt: (n) => money(n) },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
      ]} />
    </div>
  );
}
