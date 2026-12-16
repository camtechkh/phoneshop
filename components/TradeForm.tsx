'use client';
import { useMemo, useState } from 'react';
import { act, api, toast, useData } from '@/lib/client';
import { Field, Modal, NumInput, PageHead, Select } from '@/components/ui';
import { useSettings } from '@/components/Shell';
import { findVariant, lineAmount, money, num, r2, riel, todayStr } from '@/lib/util';

type Line = { code: string; name: string; unit: string; qty: string; price: string; discount: string; free: boolean; track: boolean; imeis: string[]; imeiText: string; stock: number; cost: number; price2: number; variants: any[]; color: string; size: string };

export default function TradeForm({ kind }: { kind: 'sale' | 'buy' }) {
  const sale = kind === 'sale';
  const { s, lists } = useSettings();
  const rate = Number(s.rate) || 4100;
  const { data: prods, reload: reloadProds } = useData<any[]>('products.list', {});
  const { data: parties } = useData<any[]>(sale ? 'customers.list' : 'suppliers.list', {});
  const { data: staff } = useData<any[]>('staff.list', {});
  const [date, setDate] = useState(todayStr());
  const [party, setParty] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [staffName, setStaffName] = useState('');
  const [method, setMethod] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [q, setQ] = useState('');
  const [wholesale, setWholesale] = useState(false);
  const [payMode, setPayMode] = useState<'full' | 'custom'>('full');
  const [paid, setPaid] = useState('');
  const [paidKhr, setPaidKhr] = useState('');
  const [pick, setPick] = useState<{ idx: number; list: string[]; sel: string[] } | null>(null);
  const [done, setDone] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return (prods || []).filter((p) => `${p.code} ${p.name} ${p.brand} ${p.model}`.toLowerCase().includes(t)).slice(0, 8);
  }, [q, prods]);

  const add = (p: any) => {
    setQ('');
    setLines((ls) => {
      const hasV = (p.variants || []).length > 0;
      const i = ls.findIndex((l) => l.code === p.code);
      if (i >= 0 && !p.track_imei && !hasV) return ls.map((l, k) => (k === i ? { ...l, qty: String((Number(l.qty) || 0) + 1) } : l));
      const price = sale ? (wholesale && p.wholesale > 0 ? p.wholesale : p.price) : p.cost;
      return [...ls, { code: p.code, name: p.name, unit: p.unit, qty: p.track_imei ? '0' : '1', price: String(price), discount: '', free: false, track: p.track_imei, imeis: [], imeiText: '', stock: p.stock, cost: p.cost, price2: p.price, variants: p.variants || [], color: '', size: '' }];
    });
  };
  // ជ្រើសពណ៌ / ទំហំ → តម្លៃចេញស្វ័យប្រវត្តិ
  const pickVariant = (i: number, k: Partial<Pick<Line, 'color' | 'size'>>) => setLines((ls) => ls.map((l, x) => {
    if (x !== i) return l;
    let color = k.color ?? l.color, size = k.size ?? l.size;
    const colors = Array.from(new Set(l.variants.map((v) => v.color)));
    const sizesFor = (c: string) => Array.from(new Set(l.variants.filter((v) => v.color === c).map((v) => v.size)));
    if (k.color !== undefined && !sizesFor(color).includes(size)) size = sizesFor(color).length === 1 ? sizesFor(color)[0] : '';
    if (colors.length === 1) color = colors[0];
    const v = findVariant(l.variants, color, size);
    const nl = { ...l, color, size };
    if (v) { nl.price = String(sale ? (wholesale && v.wholesale > 0 ? v.wholesale : v.price) : (v.cost > 0 ? v.cost : l.cost)); nl.cost = v.cost > 0 ? v.cost : l.cost; }
    return nl;
  }));
  const upd = (i: number, k: Partial<Line>) => setLines((ls) => ls.map((l, x) => (x === i ? { ...l, ...k } : l)));
  const total = r2(lines.reduce((t, l) => t + lineAmount({ qty: Number(l.qty) || 0, price: Number(l.price) || 0, discount: Number(l.discount) || 0, free: l.free }), 0));
  const paidUsd = payMode === 'full' ? total : (Number(paid) || 0) + (Number(paidKhr) || 0) / rate;
  const due = Math.max(0, r2(total - paidUsd));

  const openPick = async (i: number) => {
    const l = lines[i];
    const list: any[] = await api('devices.available', { code: l.code });
    setPick({ idx: i, list: list.map((x) => x.imei), sel: l.imeis });
  };
  const applyPick = () => {
    if (!pick) return;
    upd(pick.idx, { imeis: pick.sel, qty: String(pick.sel.length) });
    setPick(null);
  };
  const setImeiText = (i: number, t: string) => {
    const arr = t.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    upd(i, { imeiText: t, imeis: arr, qty: String(arr.length) });
  };

  const reset = () => { setLines([]); setParty(''); setPhone(''); setAddress(''); setNote(''); setPaid(''); setPaidKhr(''); setPayMode('full'); setDate(todayStr()); };
  const save = async () => {
    if (!lines.length) return toast('សូមបន្ថែមទំនិញ', 'err');
    const bad = lines.find((l) => l.variants.length && !findVariant(l.variants, l.color, l.size));
    if (bad && sale) return toast(`សូមជ្រើសពណ៌ / ទំហំ របស់ «${bad.name}»`, 'err');
    setBusy(true);
    try {
      const r: any = await api(sale ? 'sales.create' : 'buys.create', {
        date, party: party.trim() || (sale ? 'អតិថិជនទូទៅ' : ''), phone, address, staff: staffName, method, note, pay_mode: payMode, paid: Number(paid) || 0, paid_khr: Number(paidKhr) || 0,
        lines: lines.map((l) => ({ code: l.code, qty: Number(l.qty) || 0, price: Number(l.price) || 0, discount: Number(l.discount) || 0, free: l.free, imeis: l.imeis, unit: l.unit, color: l.color, size: l.size })),
      });
      setDone(r);
      reset();
      reloadProds();
    } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHead title={sale ? 'លក់ (POS)' : 'ទិញចូល (ថែមស្ដុក)'} icon={sale ? '🧾' : '📥'}>
        <button className="btn btn-light" onClick={reset}>🗑 សម្អាត</button>
        <button className="btn btn-green !px-6 !py-2" disabled={busy || !lines.length} onClick={save}>💾 រក្សាទុក{sale ? ' ហើយព្រីន' : ''}</button>
      </PageHead>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-end gap-2">
            <div className="relative min-w-[220px] flex-1">
              <label className="lbl">ស្វែងរកទំនិញ (កូដ / ឈ្មោះ)</label>
              <input className="inp" autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) add(found[0]); }} placeholder="🔍 វាយឈ្មោះទំនិញ..." />
              {found.length ? (
                <div className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-white shadow-xl">
                  {found.map((p) => (
                    <button key={p.code} onClick={() => add(p)} className="flex w-full items-center justify-between border-b px-3 py-1.5 text-left text-sm hover:bg-sky-50">
                      <span className="flex items-center gap-2">{p.thumb ? <img src={p.thumb} alt="" className="h-9 w-9 rounded object-cover" /> : null}<span><b>{p.code}</b> {p.name}</span></span>
                      <span className="text-sm text-slate-500">{sale ? money(wholesale && p.wholesale > 0 ? p.wholesale : p.price) : money(p.cost)} · ស្ដុក {num(p.stock)}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {sale ? (
              <label className="flex items-center gap-1.5 pb-2 text-sm"><input type="checkbox" checked={wholesale} onChange={(e) => setWholesale(e.target.checked)} className="h-4 w-4" />តម្លៃលក់ដុំ</label>
            ) : null}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead><tr><th className="th">ទំនិញ</th><th className="th w-24 !text-right">ចំនួន</th><th className="th w-28 !text-right">{sale ? 'តម្លៃលក់' : 'តម្លៃដើម'}</th><th className="th w-20 !text-right">បញ្ចុះ%</th><th className="th w-14 !text-center">Free</th><th className="th w-28 !text-right">សរុប</th><th className="th w-10" /></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.code + i} className="align-top">
                    <td className="td">
                      <div className="font-medium">{l.name} <span className="text-sm text-slate-400">{l.code}</span></div>
                      {l.variants.length ? (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {Array.from(new Set(l.variants.map((v) => v.color))).filter(Boolean).length ? (
                            <select className="inp !w-auto !py-0.5" value={l.color} onChange={(e) => pickVariant(i, { color: e.target.value })}>
                              <option value="">— ពណ៌ —</option>
                              {Array.from(new Set(l.variants.map((v) => v.color))).filter(Boolean).map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                          ) : null}
                          {Array.from(new Set(l.variants.map((v) => v.size))).filter(Boolean).length ? (
                            <select className="inp !w-auto !py-0.5" value={l.size} onChange={(e) => pickVariant(i, { size: e.target.value })}>
                              <option value="">— ទំហំ —</option>
                              {Array.from(new Set(l.variants.filter((v) => !l.color || v.color === l.color).map((v) => v.size))).filter(Boolean).map((z) => <option key={z} value={z}>{z}</option>)}
                            </select>
                          ) : null}
                          {!findVariant(l.variants, l.color, l.size) ? <span className="text-sm text-amber-600">⚠ ជ្រើសពណ៌/ទំហំ</span> : null}
                        </div>
                      ) : null}
                      {sale && !l.track && l.stock < (Number(l.qty) || 0) ? <div className="text-sm text-rose-600">⚠ ស្ដុកមាន {num(l.stock)}</div> : null}
                      {l.track && sale ? (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <button className="btn btn-blue !py-0.5" onClick={() => openPick(i)}>ជ្រើស IMEI ({l.imeis.length})</button>
                          {l.imeis.map((m) => <span key={m} className="chip bg-sky-100 text-sky-800">{m}</span>)}
                        </div>
                      ) : null}
                      {l.track && !sale ? (
                        <textarea className="inp mt-1 !text-sm" rows={2} placeholder="IMEI / Serial (មួយបន្ទាត់ម្នាក់ ឬ ចន្លោះគ្នា)" value={l.imeiText} onChange={(e) => setImeiText(i, e.target.value)} />
                      ) : null}
                    </td>
                    <td className="td"><NumInput value={l.qty} min={0} onChange={(v) => !l.track && upd(i, { qty: v })} className={l.track ? 'bg-slate-100' : ''} /></td>
                    <td className="td"><NumInput value={l.price} onChange={(v) => upd(i, { price: v })} /></td>
                    <td className="td"><NumInput value={l.discount} onChange={(v) => upd(i, { discount: v })} /></td>
                    <td className="td text-center"><input type="checkbox" checked={l.free} onChange={(e) => upd(i, { free: e.target.checked })} className="h-4 w-4" /></td>
                    <td className="td text-right font-medium tabular-nums">{money(lineAmount({ qty: Number(l.qty) || 0, price: Number(l.price) || 0, discount: Number(l.discount) || 0, free: l.free }))}</td>
                    <td className="td"><button className="text-rose-600" onClick={() => setLines((ls) => ls.filter((_, x) => x !== i))}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!lines.length ? <div className="py-10 text-center text-slate-400">ស្វែងរក ហើយជ្រើសទំនិញខាងលើ</div> : null}
          </div>
        </div>
        <div className="space-y-3">
          <div className="card grid grid-cols-2 gap-2.5">
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label={sale ? 'អ្នកលក់' : 'អ្នកទទួល'}><Select value={staffName} onChange={setStaffName} placeholder="" options={(staff || []).map((x) => x.name)} /></Field>
            <Field label={sale ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់'} className="col-span-2" req={!sale}>
              <input className="inp" list="parties" value={party} placeholder={sale ? 'អតិថិជនទូទៅ' : ''} onChange={(e) => {
                setParty(e.target.value);
                const p = (parties || []).find((x) => x.name === e.target.value);
                if (p) { setPhone(p.phone); setAddress(p.address); }
              }} />
              <datalist id="parties">{(parties || []).map((p) => <option key={p.id} value={p.name} />)}</datalist>
            </Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
            <Field label="វិធីទូទាត់"><Select value={method} onChange={setMethod} placeholder="" options={lists.pay_method || []} /></Field>
            <Field label="អាសយដ្ឋាន" className="col-span-2"><input className="inp" value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
          </div>
          <div className="card">
            <div className="flex justify-between text-lg font-bold"><span>សរុប</span><span>{money(total)}</span></div>
            <div className="mb-2 text-right text-sm text-slate-500">{riel(total * rate)} (១$ = {num(rate)}៛)</div>
            <div className="mb-2 flex gap-1.5">
              <button className={`flex-1 rounded-lg py-1.5 text-sm ${payMode === 'full' ? 'bg-emerald-600 text-white' : 'border bg-white'}`} onClick={() => setPayMode('full')}>បង់គ្រប់</button>
              <button className={`flex-1 rounded-lg py-1.5 text-sm ${payMode === 'custom' ? 'bg-amber-500 text-white' : 'border bg-white'}`} onClick={() => setPayMode('custom')}>បង់ខ្លះ / ជំពាក់</button>
            </div>
            {payMode === 'custom' ? (
              <div className="grid grid-cols-2 gap-2">
                <Field label="បានបង់ ($)"><NumInput value={paid} onChange={setPaid} placeholder="0" /></Field>
                <Field label="បានបង់ (៛)"><NumInput value={paidKhr} onChange={setPaidKhr} placeholder="0" /></Field>
                <div className="col-span-2 flex justify-between rounded-lg bg-rose-50 px-3 py-1.5 text-rose-700"><span>នៅជំពាក់</span><b>{money(due)}</b></div>
              </div>
            ) : null}
            <Field label="កំណត់ចំណាំ" className="mt-2"><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
        </div>
      </div>
      {pick ? (
        <Modal title="ជ្រើស IMEI / Serial ដែលមានក្នុងស្ដុក" onClose={() => setPick(null)} footer={<><button className="btn btn-light" onClick={() => setPick(null)}>បោះបង់</button><button className="btn btn-green" onClick={applyPick}>យល់ព្រម ({pick.sel.length})</button></>}>
          {pick.list.length ? (
            <div className="grid max-h-80 gap-1 overflow-y-auto sm:grid-cols-2">
              {pick.list.map((m) => (
                <label key={m} className="flex items-center gap-2 rounded border px-2 py-1.5 text-sm hover:bg-sky-50">
                  <input type="checkbox" checked={pick.sel.includes(m)} onChange={(e) => setPick({ ...pick, sel: e.target.checked ? [...pick.sel, m] : pick.sel.filter((x) => x !== m) })} className="h-4 w-4" />{m}
                </label>
              ))}
            </div>
          ) : <div className="py-6 text-center text-rose-600">គ្មាន IMEI ក្នុងស្ដុកសម្រាប់ទំនិញនេះ — សូមទិញចូលជាមុន</div>}
        </Modal>
      ) : null}
      {done ? (
        <Modal title="បានរក្សាទុក" onClose={() => setDone(null)} footer={
          <>
            <button className="btn btn-light" onClick={() => setDone(null)}>បន្តថ្មី</button>
            <button className="btn btn-orange" onClick={() => window.open(`/print/invoice/${done.inv_no}?size=A5`, '_blank')}>🖨 ព្រីន A5</button>
            <button className="btn btn-blue" onClick={() => window.open(`/print/invoice/${done.inv_no}?size=A4`, '_blank')}>🖨 ព្រីន A4</button>
          </>}>
          <div className="py-2 text-center">
            <div className="text-4xl">✅</div>
            <div className="text-lg font-bold">{done.inv_no}</div>
            <div className="text-slate-600">សរុប {money(done.total)}</div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
