'use client';
import { bulkDelete } from '@/lib/client';
import { useState } from 'react';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { fd, money } from '@/lib/util';

export default function Staff() {
  const { data, reload, loading } = useData<any[]>('staff.list', {});
  const { lists } = useSettings();
  const [f, set] = useFilter({});
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = (data || []).filter((r) => !f.q || `${r.code} ${r.name} ${r.role} ${r.phone}`.toLowerCase().includes(f.q.toLowerCase()));
  const save = async () => { if (await act(() => api('staff.save', edit), 'បានរក្សាទុក')) { setEdit(null); reload(); } };
  const u = (k: string, v: any) => setEdit((e: any) => ({ ...e, [k]: v }));
  return (
    <div>
      <PageHead title="បុគ្គលិក" icon="🧑"><button className="btn btn-green" onClick={() => setEdit({ name: '', role: lists.position?.[0] || '', phone: '', start_date: '', salary: '', status: 'កំពុងធ្វើការ', note: '' })}>＋ បន្ថែមបុគ្គលិក</button></PageHead>
      <FilterBar f={f} set={set} periods={[]} />
      <DataTable bulk={{ key: (r: any) => r.id, run: (rs: any[]) => bulkDelete(rs, 'staff.delete', (r: any) => ({ id: r.id }), reload) }} title="បញ្ជីបុគ្គលិក" rows={rows} loading={loading} cols={[
        { key: 'code', label: 'កូដ' }, { key: 'name', label: 'ឈ្មោះបុគ្គលិក' }, { key: 'role', label: 'តួនាទី' }, { key: 'phone', label: 'ទូរស័ព្ទ' },
        { key: 'start_date', label: 'ថ្ងៃចូលធ្វើការ', render: (r) => fd(r.start_date), text: (r) => fd(r.start_date) },
        { key: 'salary', label: 'ប្រាក់ខែ', align: 'r', sum: true, render: (r) => money(r.salary), text: (r) => r.salary, fmt: (n) => money(n) },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status === 'កំពុងធ្វើការ' ? 'គ្រប់គ្រាន់' : 'បោះបង់'} />, text: (r) => r.status }, { key: 'note', label: 'កំណត់ចំណាំ' },
      ]} actions={(r) => (<><button className="btn btn-blue !py-0.5" onClick={() => setEdit({ ...r, start_date: r.start_date || '' })}>កែ</button>{' '}<button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button></>)} />
      {edit ? (
        <Modal title={edit.id ? 'កែបុគ្គលិក' : 'បន្ថែមបុគ្គលិក'} onClose={() => setEdit(null)} footer={<><button className="btn btn-light" onClick={() => setEdit(null)}>បោះបង់</button><button className="btn btn-green" onClick={save}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ឈ្មោះ" req className="col-span-2"><input className="inp" value={edit.name} onChange={(e) => u('name', e.target.value)} /></Field>
            <Field label="តួនាទី"><Select value={edit.role} onChange={(v) => u('role', v)} placeholder="" options={lists.position || []} /></Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={edit.phone} onChange={(e) => u('phone', e.target.value)} /></Field>
            <Field label="ថ្ងៃចូលធ្វើការ"><input type="date" className="inp" value={edit.start_date || ''} onChange={(e) => u('start_date', e.target.value)} /></Field>
            <Field label="ប្រាក់ខែ ($)"><NumInput value={edit.salary} onChange={(v) => u('salary', v)} /></Field>
            <Field label="ស្ថានភាព"><Select value={edit.status} onChange={(v) => u('status', v)} options={['កំពុងធ្វើការ', 'ឈប់ធ្វើការ']} /></Field>
            <Field label="កំណត់ចំណាំ"><input className="inp" value={edit.note} onChange={(e) => u('note', e.target.value)} /></Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុប «${del.name}» ?`} onNo={() => setDel(null)} onYes={async () => { if (await act(() => api('staff.delete', { id: del.id }), 'បានលុប')) reload(); setDel(null); }} /> : null}
    </div>
  );
}
