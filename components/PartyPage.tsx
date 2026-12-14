'use client';
import { bulkDelete } from '@/lib/client';
import { useState } from 'react';
import { act, api, useData } from '@/lib/client';
import { Confirm, Field, FilterBar, Modal, PageHead, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';

export default function PartyPage({ kind }: { kind: 'suppliers' | 'customers' }) {
  const sup = kind === 'suppliers';
  const { data, reload, loading } = useData<any[]>(`${kind}.list`, {});
  const [f, set] = useFilter({});
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = (data || []).filter((r) => !f.q || `${r.name} ${r.phone} ${r.address}`.toLowerCase().includes(f.q.toLowerCase()));
  const title = sup ? 'អ្នកផ្គត់ផ្គង់' : 'អតិថិជន';
  const save = async () => { if (await act(() => api(`${kind}.save`, edit), 'បានរក្សាទុក')) { setEdit(null); reload(); } };
  return (
    <div>
      <PageHead title={title} icon={sup ? '🏭' : '👥'}><button className="btn btn-green" onClick={() => setEdit({ name: '', phone: '', address: '', note: '' })}>＋ បន្ថែម</button></PageHead>
      <FilterBar f={f} set={set} periods={[]} />
      <DataTable bulk={{ key: (r: any) => r.id, run: (rs: any[]) => bulkDelete(rs, `${kind}.delete`, (r: any) => ({ id: r.id }), reload) }} title={`បញ្ជី${title}`} rows={rows} loading={loading} cols={[
        { key: 'name', label: 'ឈ្មោះ' }, { key: 'phone', label: 'ទូរស័ព្ទ' }, { key: 'address', label: 'អាសយដ្ឋាន' },
        { key: 'invoices', label: 'វិក្កយបត្រ', align: 'r' }, { key: 'note', label: 'កំណត់ចំណាំ' },
      ]} actions={(r) => (<><button className="btn btn-blue !py-0.5" onClick={() => setEdit(r)}>កែ</button>{' '}<button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button></>)} />
      {edit ? (
        <Modal title={edit.id ? `កែ${title}` : `បន្ថែម${title}`} onClose={() => setEdit(null)} footer={<><button className="btn btn-light" onClick={() => setEdit(null)}>បោះបង់</button><button className="btn btn-green" onClick={save}>រក្សាទុក</button></>}>
          <div className="grid gap-3">
            <Field label="ឈ្មោះ" req><input className="inp" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="អាសយដ្ឋាន"><input className="inp" value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
            <Field label="កំណត់ចំណាំ"><input className="inp" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុប «${del.name}» ?`} onNo={() => setDel(null)} onYes={async () => { if (await act(() => api(`${kind}.delete`, { id: del.id }), 'បានលុប')) reload(); setDel(null); }} /> : null}
    </div>
  );
}
