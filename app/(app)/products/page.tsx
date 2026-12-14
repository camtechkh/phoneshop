'use client';
import { bulkDelete } from '@/lib/client';
import { useRef, useState } from 'react';
import ImageManager, { ImageManagerHandle } from '@/components/ImageManager';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { money, num } from '@/lib/util';

const empty = { code: '', name: '', brand: '', category: '', model: '', unit: 'គ្រឿង', cost: '', price: '', wholesale: '', min_stock: '', color: '', warranty: '', track_imei: false, note: '' };

export default function Products() {
  const { data, reload, loading } = useData<any[]>('products.list', {});
  const { lists } = useSettings();
  const [f, set] = useFilter({});
  const [cat, setCat] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = (data || []).filter((p) => (!cat || p.category === cat) && (!f.q || `${p.code} ${p.name} ${p.brand} ${p.model} ${p.color}`.toLowerCase().includes(f.q.toLowerCase())));
  const open = async (p?: any) => {
    if (p) setEdit({ ...p, isNew: false });
    else setEdit({ ...empty, code: await api('products.nextCode'), unit: lists.unit?.[0] || 'គ្រឿង', isNew: true });
  };
  const im = useRef<ImageManagerHandle>(null);
  const save = async () => {
    if (await act(async () => { await api('products.save', edit); if (edit.isNew) await im.current?.flush(edit.code); }, 'បានរក្សាទុក')) { setEdit(null); reload(); }
  };
  const u = (k: string, v: any) => setEdit((e: any) => ({ ...e, [k]: v }));
  return (
    <div>
      <PageHead title="មុខទំនិញ" icon="📱"><button className="btn btn-green" onClick={() => open()}>＋ បន្ថែមទំនិញ</button></PageHead>
      <FilterBar f={f} set={set} periods={[]} searchPh="កូដ ឈ្មោះ ម៉ាក ម៉ូដែល...">
        <div className="w-44"><Select value={cat} onChange={setCat} placeholder="ប្រភេទទាំងអស់" options={lists.category || []} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.code, run: (rs: any[]) => bulkDelete(rs, 'products.delete', (r: any) => ({ code: r.code }), reload) }} title="បញ្ជីមុខទំនិញ" rows={rows} loading={loading} landscape cols={[
        { key: 'thumb', label: 'រូប', noExport: true, render: (r) => (r.thumb ? <img src={r.thumb} alt="" className="h-11 w-11 cursor-pointer rounded-lg border object-cover" onClick={(e) => { e.stopPropagation(); open(r); }} /> : <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-300">📷</div>) },
        { key: 'code', label: 'កូដ' }, { key: 'name', label: 'ឈ្មោះមុខទំនិញ' }, { key: 'brand', label: 'ម៉ាក' }, { key: 'category', label: 'ប្រភេទ' }, { key: 'model', label: 'ម៉ូដែល' },
        { key: 'unit', label: 'ខ្នាត' }, { key: 'cost', label: 'តម្លៃដើម', align: 'r', render: (r) => money(r.cost), text: (r) => r.cost },
        { key: 'price', label: 'តម្លៃលក់', align: 'r', render: (r) => money(r.price), text: (r) => r.price },
        { key: 'wholesale', label: 'លក់ដុំ', align: 'r', render: (r) => money(r.wholesale), text: (r) => r.wholesale },
        { key: 'stock', label: 'ស្ដុក', align: 'r', render: (r) => num(r.stock), text: (r) => r.stock },
        { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
        { key: 'track_imei', label: 'IMEI', align: 'c', render: (r) => (r.track_imei ? '✔' : ''), text: (r) => (r.track_imei ? 'បាទ' : '') },
        { key: 'warranty', label: 'ធានា(ខែ)', align: 'r' },
      ]} actions={(r) => (
        <>
          <button className="btn btn-blue !py-0.5" onClick={() => open(r)}>កែ</button>{' '}
          <button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button>
        </>
      )} />
      {edit ? (
        <Modal title={edit.isNew ? 'បន្ថែមទំនិញ' : 'កែទំនិញ'} onClose={() => setEdit(null)} wide footer={<><button className="btn btn-light" onClick={() => setEdit(null)}>បោះបង់</button><button className="btn btn-green" onClick={save}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Field label="លេខកូដ" req><input className="inp" value={edit.code} disabled={!edit.isNew} onChange={(e) => u('code', e.target.value)} /></Field>
            <Field label="ឈ្មោះមុខទំនិញ" req className="md:col-span-2"><input className="inp" value={edit.name} onChange={(e) => u('name', e.target.value)} /></Field>
            <Field label="ម៉ាក"><Select value={edit.brand} onChange={(v) => u('brand', v)} placeholder="" options={lists.brand || []} /></Field>
            <Field label="ប្រភេទ"><Select value={edit.category} onChange={(v) => u('category', v)} placeholder="" options={lists.category || []} /></Field>
            <Field label="អង្គចងចាំ / ម៉ូដែល"><input className="inp" value={edit.model} onChange={(e) => u('model', e.target.value)} /></Field>
            <Field label="ខ្នាត"><Select value={edit.unit} onChange={(v) => u('unit', v)} options={lists.unit || ['គ្រឿង']} /></Field>
            <Field label="តម្លៃដើម ($)"><NumInput value={edit.cost} onChange={(v) => u('cost', v)} /></Field>
            <Field label="តម្លៃលក់ ($)"><NumInput value={edit.price} onChange={(v) => u('price', v)} /></Field>
            <Field label="តម្លៃលក់ដុំ ($)"><NumInput value={edit.wholesale} onChange={(v) => u('wholesale', v)} /></Field>
            <Field label="ស្ដុកអប្បបរមា"><NumInput value={edit.min_stock} onChange={(v) => u('min_stock', v)} /></Field>
            <Field label="ពណ៌"><input className="inp" value={edit.color} onChange={(e) => u('color', e.target.value)} /></Field>
            <Field label="ការធានា (ខែ)"><NumInput value={edit.warranty} onChange={(v) => u('warranty', v)} /></Field>
            <label className="col-span-2 flex items-center gap-2 pt-5 text-sm md:col-span-3"><input type="checkbox" checked={edit.track_imei} onChange={(e) => u('track_imei', e.target.checked)} className="h-4 w-4" />តាមដាន IMEI / Serial (ទូរស័ព្ទ ថេប្លេត — លក់បានតែ IMEI ដែលមានក្នុងស្ដុក)</label>
            <Field label="កំណត់ចំណាំ" className="col-span-2 md:col-span-3"><input className="inp" value={edit.note} onChange={(e) => u('note', e.target.value)} /></Field>
          </div>
          <div className="mt-3"><ImageManager ref={im} type="product" id={edit.isNew ? null : edit.code} title="រូបថតទំនិញ" /></div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុបទំនិញ «${del.name}» ?`} onNo={() => setDel(null)} onYes={async () => { if (await act(() => api('products.delete', { code: del.code }), 'បានលុប')) reload(); setDel(null); }} /> : null}
    </div>
  );
}
