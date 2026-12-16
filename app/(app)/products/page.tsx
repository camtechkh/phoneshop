'use client';
import { bulkDelete, toast } from '@/lib/client';
import { useRef, useState } from 'react';
import ImageManager, { ImageManagerHandle } from '@/components/ImageManager';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { COUNTRIES, REGIONS, countryCode, money, num, originText } from '@/lib/util';

const empty = { code: '', name: '', brand: '', category: '', model: '', unit: 'គ្រឿង', cost: '', price: '', wholesale: '', min_stock: '', color: '', warranty: '', track_imei: false, note: '', origin: '', origin_code: '', variants: [] as any[] };

const priceText = (r: any) => {
  const ps = (r.variants || []).map((v: any) => Number(v.price)).filter((x: number) => x > 0);
  if (!ps.length) return money(r.price);
  const a = Math.min(...ps), b = Math.max(...ps);
  return a === b ? money(a) : `${money(a)} – ${money(b)}`;
};

export default function Products() {
  const { data, reload, loading } = useData<any[]>('products.list', {});
  const { lists } = useSettings();
  const [f, set] = useFilter({});
  const [cat, setCat] = useState('');
  const [ctry, setCtry] = useState('');
  const [gen, setGen] = useState({ colors: '', sizes: '', regions: '' });
  const splitL = (t: string) => t.split(/[,،;\n]+/).map((x) => x.trim()).filter(Boolean);
  const genVariants = () => {
    const cs = splitL(gen.colors), zs = splitL(gen.sizes), rs = splitL(gen.regions);
    const C = cs.length ? cs : [''], Z = zs.length ? zs : [''], R = rs.length ? rs : [''];
    if (!cs.length && !zs.length && !rs.length) return toast('សូមវាយ ពណ៌ ទំហំ ឬកូដប្រទេស យ៉ាងតិចមួយ', 'err');
    const have = new Set((edit.variants || []).map((v: any) => `${v.color}|${v.size}|${v.region}`.toLowerCase()));
    const add: any[] = [];
    for (const c of C) for (const z of Z) for (const r of R) { const k = `${c}|${z}|${r}`.toLowerCase(); if (!have.has(k)) { have.add(k); add.push({ color: c, size: z, region: r, cost: edit.cost || 0, price: edit.price || 0, wholesale: edit.wholesale || 0 }); } }
    u('variants', [...(edit.variants || []), ...add]);
    toast(`បានបន្ថែម ${add.length} ជម្រើស — សូមកែតម្លៃនីមួយៗក្នុងតារាង`);
  };
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const rows = (data || []).filter((p) => (!cat || p.category === cat) && (!ctry || p.origin === ctry) && (!f.q || `${p.code} ${p.name} ${p.brand} ${p.model} ${p.color} ${p.origin} ${p.origin_code}`.toLowerCase().includes(f.q.toLowerCase())));
  const open = async (p?: any) => {
    if (p) setEdit({ ...p, isNew: false, variants: (p.variants || []).map((v: any) => ({ ...v })) });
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
        <div className="w-44"><Select value={ctry} onChange={setCtry} placeholder="ប្រទេសទាំងអស់" options={Array.from(new Set((data || []).map((p) => p.origin).filter(Boolean)))} /></div>
        <div className="w-44"><Select value={cat} onChange={setCat} placeholder="ប្រភេទទាំងអស់" options={lists.category || []} /></div>
      </FilterBar>
      <DataTable bulk={{ key: (r: any) => r.code, run: (rs: any[]) => bulkDelete(rs, 'products.delete', (r: any) => ({ code: r.code }), reload) }} title="បញ្ជីមុខទំនិញ" rows={rows} loading={loading} landscape cols={[
        { key: 'thumb', label: 'រូប', noExport: true, render: (r) => (r.thumb ? <img src={r.thumb} alt="" className="h-11 w-11 cursor-pointer rounded-lg border object-cover" onClick={(e) => { e.stopPropagation(); open(r); }} /> : <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-300">📷</div>) },
        { key: 'code', label: 'កូដ' }, { key: 'name', label: 'ឈ្មោះមុខទំនិញ' }, { key: 'brand', label: 'ម៉ាក' }, { key: 'category', label: 'ប្រភេទ' }, { key: 'model', label: 'ម៉ូដែល' }, { key: 'origin', label: 'ប្រទេស', render: (r) => originText(r), text: (r) => originText(r) },
        { key: 'unit', label: 'ខ្នាត' }, { key: 'cost', label: 'តម្លៃដើម', align: 'r', render: (r) => money(r.cost), text: (r) => r.cost },
        { key: 'price', label: 'តម្លៃលក់', align: 'r', render: (r) => priceText(r), text: (r) => priceText(r) },
        { key: 'variants', label: 'ជម្រើស', align: 'c', render: (r) => ((r.variants || []).length ? `${r.variants.length} ជម្រើស` : ''), text: (r) => ((r.variants || []).length ? `${r.variants.length}` : '') },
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
            <Field label="ប្រទេសកំណើត (រើស ឬវាយ)">
              <input className="inp" list="countries" value={edit.origin} placeholder="ឧ. ចិន" onChange={(e) => { const n = e.target.value; setEdit((o: any) => ({ ...o, origin: n, origin_code: countryCode(n) || o.origin_code })); }} />
              <datalist id="countries">{COUNTRIES.map(([n, c]) => <option key={c} value={n}>{c}</option>)}</datalist>
            </Field>
            <Field label="កូដប្រទេស (ឧ. CN)"><input className="inp uppercase" maxLength={6} value={edit.origin_code} placeholder="CN" onChange={(e) => u('origin_code', e.target.value.toUpperCase())} /></Field>
            <Field label="ការធានា (ខែ)"><NumInput value={edit.warranty} onChange={(v) => u('warranty', v)} /></Field>
            <label className="col-span-2 flex items-center gap-2 pt-5 text-sm md:col-span-3"><input type="checkbox" checked={edit.track_imei} onChange={(e) => u('track_imei', e.target.checked)} className="h-4 w-4" />តាមដាន IMEI / Serial (ទូរស័ព្ទ ថេប្លេត — លក់បានតែ IMEI ដែលមានក្នុងស្ដុក)</label>
            <Field label="កំណត់ចំណាំ" className="col-span-2 md:col-span-3"><input className="inp" value={edit.note} onChange={(e) => u('note', e.target.value)} /></Field>
          </div>
          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <div className="font-head text-sm text-brand-dark">🎨 ជម្រើសពណ៌ / ទំហំ / កូដប្រទេស និងតម្លៃ</div>
              <button type="button" className="btn btn-blue !py-0.5" onClick={() => u('variants', [...(edit.variants || []), { color: '', size: '', region: '', cost: edit.cost || 0, price: edit.price || 0, wholesale: edit.wholesale || 0 }])}>＋ បន្ថែមជម្រើស</button>
            </div>
            <div className="mb-2 text-sm text-slate-500">បង្កើតមុខទំនិញតែមួយ ហើយដាក់ពណ៌/ទំហំ/កូដប្រទេស នីមួយៗជាមួយតម្លៃរបស់វា។ ពេលលក់ ឬបង់រំលោះ ជ្រើសជម្រើស តម្លៃនឹងចេញស្វ័យប្រវត្តិ។ (ស្ដុករាប់រួមតាមមុខទំនិញ)</div>
            <datalist id="regions">{REGIONS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</datalist>
            <div className="mb-3 rounded-lg border border-dashed border-sky-300 bg-white p-2">
              <div className="mb-1 text-sm font-medium">⚡ បង្កើតជម្រើសច្រើនម្ដង (វាយចែកដោយ , រួចចុចបង្កើត — ប្រព័ន្ធផ្សំគ្រប់បែប)</div>
              <div className="grid gap-2 md:grid-cols-3">
                <input className="inp" value={gen.colors} placeholder="ពណ៌: ខ្មៅ, ស, ខៀវ" onChange={(e) => setGen({ ...gen, colors: e.target.value })} />
                <input className="inp" value={gen.sizes} placeholder="ទំហំ: 128GB, 256GB, 512GB" onChange={(e) => setGen({ ...gen, sizes: e.target.value })} />
                <input className="inp" value={gen.regions} placeholder="កូដប្រទេស: LL/A, ZP/A, CH/A" onChange={(e) => setGen({ ...gen, regions: e.target.value })} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="text-sm text-slate-500">កូដប្រទេសរហ័ស:</span>
                {REGIONS.map(([c, n]) => {
                  const on = splitL(gen.regions).includes(c);
                  return <button type="button" key={c} title={n} className={`rounded-full border px-2 py-0.5 text-sm ${on ? 'border-sky-600 bg-sky-600 text-white' : 'bg-white hover:bg-sky-50'}`} onClick={() => setGen({ ...gen, regions: (on ? splitL(gen.regions).filter((x) => x !== c) : [...splitL(gen.regions), c]).join(', ') })}>{c}</button>;
                })}
                <button type="button" className="btn btn-green !py-0.5 ml-auto" onClick={genVariants}>＋ បង្កើតជម្រើស</button>
              </div>
            </div>
            {(edit.variants || []).length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px]">
                  <thead><tr><th className="th">ពណ៌</th><th className="th">ទំហំ / ម៉ូដែល</th><th className="th">កូដប្រទេស</th><th className="th w-24 !text-right">ដើម</th><th className="th w-24 !text-right">លក់</th><th className="th w-24 !text-right">លក់ដុំ</th><th className="th w-10" /></tr></thead>
                  <tbody>
                    {edit.variants.map((v: any, i: number) => {
                      const sv = (k: string, x: any) => u('variants', edit.variants.map((o: any, j: number) => (j === i ? { ...o, [k]: x } : o)));
                      return (
                        <tr key={i}>
                          <td className="td"><input className="inp" value={v.color} placeholder="ឧ. ខ្មៅ" onChange={(e) => sv('color', e.target.value)} /></td>
                          <td className="td"><input className="inp" value={v.size} placeholder="ឧ. 256GB" onChange={(e) => sv('size', e.target.value)} /></td>
                          <td className="td"><input className="inp" list="regions" value={v.region || ''} placeholder="ឧ. LL/A" onChange={(e) => sv('region', e.target.value)} /></td>
                          <td className="td"><NumInput value={v.cost} onChange={(x) => sv('cost', x)} /></td>
                          <td className="td"><NumInput value={v.price} onChange={(x) => sv('price', x)} /></td>
                          <td className="td"><NumInput value={v.wholesale} onChange={(x) => sv('wholesale', x)} /></td>
                          <td className="td"><button type="button" className="text-rose-600" onClick={() => u('variants', edit.variants.filter((_: any, j: number) => j !== i))}>✕</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <div className="text-center text-sm text-slate-400">មិនទាន់មានជម្រើស (ទំនិញមានតម្លៃតែមួយ)</div>}
          </div>
          <div className="mt-3"><ImageManager ref={im} type="product" id={edit.isNew ? null : edit.code} title="រូបថតទំនិញ" /></div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុបទំនិញ «${del.name}» ?`} onNo={() => setDel(null)} onYes={async () => { if (await act(() => api('products.delete', { code: del.code }), 'បានលុប')) reload(); setDel(null); }} /> : null}
    </div>
  );
}
