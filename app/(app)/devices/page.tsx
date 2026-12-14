'use client';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';

export default function Devices() {
  const [f, set] = useFilter({});
  const [st, setSt] = useState('');
  const { data, loading } = useData<any[]>('devices.list', { status: st || undefined, q: f.q });
  return (
    <div>
      <PageHead title="IMEI / Serial" icon="🔢" sub="IMEI នីមួយៗមានតែមួយគត់ ហើយលក់បានតែពេលមានក្នុងស្ដុក" />
      <FilterBar f={f} set={set} periods={[]} searchPh="IMEI ឬឈ្មោះទំនិញ...">
        <div className="w-44"><Select value={st} onChange={setSt} placeholder="ស្ថានភាពទាំងអស់" options={[{ v: 'stock', l: 'ក្នុងស្ដុក' }, { v: 'sold', l: 'បានលក់' }]} /></div>
      </FilterBar>
      <DataTable title="បញ្ជី IMEI / Serial" rows={data || []} loading={loading} cols={[
        { key: 'imei', label: 'IMEI / Serial' }, { key: 'product_code', label: 'កូដ' }, { key: 'product_name', label: 'ទំនិញ' },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => (r.status === 'stock' ? 'ក្នុងស្ដុក' : 'បានលក់') },
        { key: 'purchase_inv', label: 'វិក្កយបត្រទិញ' }, { key: 'sale_inv', label: 'វិក្កយបត្រលក់' }, { key: 'contract', label: 'កិច្ចសន្យា' },
      ]} />
    </div>
  );
}
