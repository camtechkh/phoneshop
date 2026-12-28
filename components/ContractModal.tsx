'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import ImageManager from '@/components/ImageManager';
import { VariantPicker } from '@/components/VariantPicker';
import { AdjustRow } from '@/components/AdjustRow';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { narrowVariant } from '@/lib/util';
import { FREQS, IKINDS, addDays, buildDates, fd, freqUnit, interestAmount, money, periodDays, r2, todayStr } from '@/lib/util';

export function ContractModal({ code, onClose, onChange, autoEdit }: { code: string; onClose: () => void; onChange: () => void; autoEdit?: boolean }) {
  const { data: c, reload } = useData<any>('contracts.get', { code });
  const { lists, me } = useSettings();
  const isAdmin = me?.role === 'admin';
  const { data: pays, reload: reloadPays } = useData<any[]>('contracts.payments', { code });
  const { data: staff } = useData<any[]>('staff.list', {});
  const { data: prods } = useData<any[]>('products.list', {});
  const [ed, setEd] = useState<any>(null);
  const [adj, setAdj] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState<any>(null);
  const [off, setOff] = useState<any>(null);
  const [del, setDel] = useState(false);
  const openRef = useRef<() => void>();
  const doneAuto = useRef(false);
  useEffect(() => { if (autoEdit && !doneAuto.current && c && pays && prods && openRef.current) { doneAuto.current = true; openRef.current(); } }, [autoEdit, c, pays, prods]);
  if (!c) return null;
  const refresh = () => { reload(); reloadPays(); onChange(); };
  const splitVar = (i: any) => { const parts = String(i.variant || '').split(' · '); const p = (prods || []).find((x) => x.code === i.product_code); const dims = ['color', 'size', 'region'].filter((k) => (p?.variants || []).some((v: any) => v[k])); const o: any = { color: '', size: '', region: '' }; dims.forEach((k, n) => { o[k] = parts[n] || ''; }); return o; };
  const first0 = String(c.schedule.find((x: any) => !(x.paid > 0.005))?.due || todayStr()).slice(0, 10);
  const openEdit = () => setEd({ first0,
    info: { customer: c.customer, phone: c.phone, id_no: c.id_no, address: c.address, guarantor: c.guarantor, g_phone: c.g_phone, staff: c.staff, note: c.note, date: String(c.date).slice(0, 10) },
    items: (c.items || []).map((i: any) => ({ id: i.id, product_code: i.product_code, ...splitVar(i), imei: i.imei, price: String(i.price), imeis: [] as string[] })),
    pays: (pays || []).filter((p) => !p.is_down).map((p) => ({ id: p.id, amount: String(p.amount), date: String(p.date).slice(0, 10), method: p.method, delete: false })),
    terms: { down: String(c.down), rate_pct: String(c.rate_pct), interest_kind: c.interest_kind || 'm', freq: c.freq || 'month', step_days: String(c.step_days || 30), months: String(c.months), first_date: String(c.schedule.find((x: any) => !(x.paid > 0.005))?.due || todayStr()).slice(0, 10) },
  });
  openRef.current = isAdmin ? openEdit : undefined;
  return (
    <Modal title={`កិច្ចសន្យា ${c.code}`} wide onClose={onClose} footer={
      <>
        {c.remain > 0 ? <button className="btn btn-green" onClick={() => setPay({ amount: String(c.schedule.find((s: any) => s.left > 0.005)?.left || ''), date: todayStr(), method: lists.pay_method?.[0] || '' })}>$ ទទួលប្រាក់</button> : null}
        {c.remain > 0 ? <button className="btn btn-orange" onClick={() => setOff({ amount: String(c.remain), date: todayStr(), method: lists.pay_method?.[0] || '' })}>💰 បង់ផ្ដាច់</button> : null}
        <Link className="btn btn-light" href={`/contracts/new?customer=${encodeURIComponent(c.customer)}`}>＋ កិច្ចសន្យាថ្មី (អតិថិជននេះ)</Link>
        <button className="btn btn-blue" onClick={() => window.open(`/print/contract/${code}`, '_blank')}>🖨 កិច្ចសន្យា</button>
        <button className="btn btn-orange" onClick={() => window.open(`/print/schedule/${code}`, '_blank')}>🖨 តារាងបង់រំលោះ</button>
        {isAdmin ? <button className="btn btn-light" onClick={openEdit}>✏ កែកិច្ចសន្យា</button> : null}
        <button className="btn btn-red" onClick={() => setDel(true)}>លុប</button>
      </>}>
      <div className="mb-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-3">
        <div><span className="text-slate-500">អតិថិជន៖</span> <b>{c.customer}</b></div><div><span className="text-slate-500">ទូរស័ព្ទ៖</span> {c.phone}</div><div><span className="text-slate-500">អត្តសញ្ញាណប័ណ្ណ៖</span> {c.id_no}</div>
        <div className="md:col-span-3"><span className="text-slate-500">អាសយដ្ឋាន៖</span> {c.address}</div>
        <div><span className="text-slate-500">អ្នកធានា៖</span> {c.guarantor}</div><div><span className="text-slate-500">ទូរស័ព្ទអ្នកធានា៖</span> {c.g_phone}</div><div><span className="text-slate-500">អ្នកលក់៖</span> {c.staff}</div>
        <div className="md:col-span-3"><span className="text-slate-500">ទំនិញ៖</span> {(c.items || []).length > 1 ? (c.items as any[]).map((i) => <div key={i.id} className="ml-3">{i.no}. {i.variant ? `${i.product_name} (${i.variant})` : i.product_name} · {money(i.price)}{i.imei ? ` · IMEI ${i.imei}` : ''}</div>) : c.product_name}</div><div><span className="text-slate-500">IMEI៖</span> {c.imei}</div><div><span className="text-slate-500">ថ្ងៃចុះកិច្ចសន្យា៖</span> {fd(c.date)}</div>
        <div><span className="text-slate-500">តម្លៃលក់៖</span> {money(c.price)}</div><div><span className="text-slate-500">ប្រាក់កក់៖</span> {money(c.down)}</div><div><span className="text-slate-500">ការប្រាក់៖</span> {c.rate_text} · បង់{c.freq_label} × {c.months} ដង</div>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg bg-slate-50 p-2"><div className="text-sm text-slate-500">សរុបត្រូវបង់</div><b>{money(c.total)}</b></div>
        <div className="rounded-lg bg-emerald-50 p-2"><div className="text-sm text-slate-500">បានបង់</div><b className="text-emerald-700">{money(c.paid)}</b></div>
        <div className="rounded-lg bg-rose-50 p-2"><div className="text-sm text-slate-500">នៅខ្វះ</div><b className="text-rose-700">{money(c.remain)}</b> <Badge text={c.status} /></div>
      </div>
      <div className="mb-3"><ImageManager type="contract" id={c.code} title="រូបអត្តសញ្ញាណប័ណ្ណ / រូបអតិថិជន" labels={['អត្តសញ្ញាណប័ណ្ណ (មុខ)', 'អត្តសញ្ញាណប័ណ្ណ (ក្រោយ)', 'រូបថតអតិថិជន', 'អ្នកធានា', 'ឯកសារផ្សេងៗ']} /></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px]">
          <thead><tr><th className="th">លើកទី</th><th className="th">ថ្ងៃកំណត់</th><th className="th !text-right">ត្រូវបង់</th><th className="th !text-right">បានបង់</th><th className="th">ថ្ងៃបង់</th><th className="th !text-right">យឺត(ថ្ងៃ)</th><th className="th">ស្ថានភាព</th>{isAdmin ? <th className="th" /> : null}</tr></thead>
          <tbody>
            {c.schedule.map((s: any) => (
              <tr key={s.id}><td className="td">{s.no}</td><td className="td">{fd(s.due)}</td><td className="td text-right">{money(s.amount)}</td><td className="td text-right">{s.paid ? money(s.paid) : ''}</td><td className="td">{fd(s.paid_date)}</td><td className="td text-right">{s.late_days || ''}</td><td className="td"><Badge text={s.status} /></td>{isAdmin ? <td className="td"><button className="btn btn-blue !py-0.5" onClick={() => setAdj({ ...s, contract: c.code, customer: c.customer })}>✏ កែ</button></td> : null}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4">
        <div className="mb-1 font-head text-sm text-brand-dark">ប្រវត្តិទទួលប្រាក់</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px]">
            <thead><tr><th className="th">ថ្ងៃ</th><th className="th">ពិពណ៌នា</th><th className="th">វិធីទូទាត់</th><th className="th !text-right">ចំនួន</th></tr></thead>
            <tbody>
              {(pays || []).map((p) => (
                <tr key={p.id}><td className="td">{fd(p.date)}</td><td className="td">{p.description}</td><td className="td">{p.method}</td><td className="td text-right">{money(p.amount)}</td>
                </tr>
              ))}
              {!(pays || []).length ? <tr><td className="td text-center text-slate-400" colSpan={4}>មិនទាន់មានការទទួលប្រាក់</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
      {off ? (
        <Modal title="បង់ផ្ដាច់ (បង់ទាំងអស់ម្ដង)" onClose={() => setOff(null)} footer={<><button className="btn btn-light" onClick={() => setOff(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.payoff', { code, ...off, amount: Number(off.amount) }), 'បានបង់ផ្ដាច់')) { setOff(null); refresh(); } }}>បញ្ជាក់បង់ផ្ដាច់</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-center text-rose-700">នៅខ្វះសរុប <b>{money(c.remain)}</b></div>
            <Field label="ចំនួនបង់ផ្ដាច់ ($)"><NumInput value={off.amount} onChange={(v) => setOff({ ...off, amount: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={off.date} onChange={(e) => setOff({ ...off, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់" className="col-span-2"><Select value={off.method} onChange={(v) => setOff({ ...off, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
            {Number(off.amount) < c.remain - 0.005 ? <div className="col-span-2 text-sm text-amber-700">បញ្ចុះតម្លៃ {money(c.remain - Number(off.amount || 0))} (ដកចេញពីតារាងបង់ដែលនៅសល់)</div> : null}
          </div>
        </Modal>
      ) : null}
      {pay ? (
        <Modal title="ទទួលប្រាក់បង់រំលោះ" onClose={() => setPay(null)} footer={<><button className="btn btn-light" onClick={() => setPay(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.pay', { code, ...pay, amount: Number(pay.amount) }), 'បានទទួលប្រាក់')) { setPay(null); refresh(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 rounded-lg bg-rose-50 p-2 text-center text-rose-700">នៅខ្វះសរុប <b>{money(c.remain)}</b></div>
            <Field label="ចំនួន ($)"><NumInput value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់" className="col-span-2"><Select value={pay.method} onChange={(v) => setPay({ ...pay, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
          </div>
        </Modal>
      ) : null}
      {ed ? (() => {
        const t = ed.terms;
        const price = r2(ed.items.reduce((x: number, i: any) => x + (Number(i.price) || 0), 0));
        const down = Number(t.down) || 0, rate = Number(t.rate_pct) || 0, months = Math.max(1, Math.round(Number(t.months) || 1)), step = Number(t.step_days) || 1;
        const total = r2(price - down + interestAmount(Math.max(0, price - down), rate, t.interest_kind, t.freq, step, months));
        const paidNew = r2(ed.pays.filter((p: any) => !p.delete).reduce((x: number, p: any) => x + (Number(p.amount) || 0), 0));
        const lockedN = ed.pays.filter((p: any) => !p.delete).length ? c.schedule.filter((x: any) => x.paid > 0.005).length : 0;
        const remain = r2(total - paidNew);
        const setT = (k: string, v: any) => setEd({ ...ed, terms: { ...ed.terms, [k]: v } });
        const setI = (k: string, v: any) => setEd({ ...ed, info: { ...ed.info, [k]: v } });
        const setIt = (n: number, patch: any) => setEd({ ...ed, items: ed.items.map((x: any, j: number) => (j === n ? { ...x, ...patch } : x)) });
        const pickProd = async (n: number, code: string) => {
          const p = (prods || []).find((x) => x.code === code); if (!p) return;
          const ns = narrowVariant(p.variants || [], { color: '', size: '', region: '' });
          const m0 = (p.variants || []).find((x: any) => (x.color || '') === ns.color && (x.size || '') === ns.size && (x.region || '') === ns.region);
          setIt(n, { product_code: code, ...ns, imei: '', imeis: [], price: String(m0 && (ns.color || ns.size || ns.region) ? m0.price : p.price) });
          if (p.track_imei) { const r: any[] = await api('devices.available', { code }); setIt(n, { imeis: r.map((x) => x.imei) }); }
        };
        const save = async () => {
          setBusy(true);
          const ok = await act(() => api('contracts.edit', {
            code, ...ed.info,
            items: ed.items.map((i: any) => ({ id: i.id, product_code: i.product_code, color: i.color, size: i.size, region: i.region, imei: i.imei, price: Number(i.price) })),
            payments: ed.pays.map((p: any) => ({ id: p.id, amount: Number(p.amount), date: p.date, method: p.method, delete: p.delete })),
            terms: { ...ed.terms, down, rate_pct: rate, months, step_days: step, first_date: ed.terms.first_date === ed.first0 ? '' : ed.terms.first_date },
          }), 'បានរក្សាទុកការកែកិច្ចសន្យា');
          setBusy(false);
          if (ok) { setEd(null); refresh(); }
        };
        return (
          <Modal title={`កែកិច្ចសន្យា ${c.code}`} wide onClose={() => setEd(null)} footer={<><button className="btn btn-light" onClick={() => setEd(null)}>បោះបង់</button><button className="btn btn-green" disabled={busy} onClick={save}>💾 រក្សាទុកទាំងអស់</button></>}>
            <div className="mb-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">⚠ ប្រាក់ដែលបានបង់ហើយ រក្សាទុកតាមប្រវត្តិទទួលប្រាក់ខាងក្រោម។ ប្រាក់នៅសល់ គិតឡើងវិញតាមលក្ខខណ្ឌថ្មី ហើយតារាងដែលមិនទាន់បង់ ត្រូវបង្កើតថ្មីចាប់ពី «ថ្ងៃបង់បន្ទាប់»។</div>
            <div className="mb-2 font-head text-sm text-brand-dark">១. ព័ត៌មានអតិថិជន</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ឈ្មោះអតិថិជន" req><input className="inp" value={ed.info.customer} onChange={(e) => setI('customer', e.target.value)} /></Field>
              <Field label="ទូរស័ព្ទ"><input className="inp" value={ed.info.phone} onChange={(e) => setI('phone', e.target.value)} /></Field>
              <Field label="អត្តសញ្ញាណប័ណ្ណ"><input className="inp" value={ed.info.id_no} onChange={(e) => setI('id_no', e.target.value)} /></Field>
              <Field label="កាលបរិច្ឆេទចុះកិច្ចសន្យា"><input type="date" className="inp" value={ed.info.date} onChange={(e) => setI('date', e.target.value)} /></Field>
              <Field label="អាសយដ្ឋាន" className="col-span-2"><input className="inp" value={ed.info.address} onChange={(e) => setI('address', e.target.value)} /></Field>
              <Field label="អ្នកធានា"><input className="inp" value={ed.info.guarantor} onChange={(e) => setI('guarantor', e.target.value)} /></Field>
              <Field label="ទូរស័ព្ទអ្នកធានា"><input className="inp" value={ed.info.g_phone} onChange={(e) => setI('g_phone', e.target.value)} /></Field>
              <Field label="អ្នកលក់"><Select value={ed.info.staff} onChange={(v) => setI('staff', v)} placeholder="" options={(staff || []).map((x) => x.name)} /></Field>
              <Field label="កំណត់ចំណាំ"><input className="inp" value={ed.info.note} onChange={(e) => setI('note', e.target.value)} /></Field>
            </div>
            <div className="mb-2 mt-4 font-head text-sm text-brand-dark">២. ទំនិញ</div>
            <div className="space-y-2">
              {ed.items.map((it: any, n: number) => {
                const p = (prods || []).find((x) => x.code === it.product_code);
                const vs: any[] = p?.variants || [];
                return (
                  <div key={it.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Field label={`ទំនិញទី ${n + 1}`} className="col-span-2">
                        <select className="inp" value={it.product_code} onChange={(e) => pickProd(n, e.target.value)}>
                          {(prods || []).map((x) => <option key={x.code} value={x.code}>{x.code} · {x.name}</option>)}
                        </select>
                      </Field>
                      {vs.length ? <div className="col-span-2"><VariantPicker variants={vs} value={{ color: it.color, size: it.size, region: it.region }} onChange={(sel, m) => setIt(n, { ...sel, ...(m ? { price: String(m.price) } : {}) })} /></div> : null}
                      <Field label="IMEI / Serial">
                        {p?.track_imei && it.imeis.length ? (
                          <select className="inp" value={it.imei} onChange={(e) => setIt(n, { imei: e.target.value })}>
                            <option value="">— ជ្រើស IMEI ក្នុងស្ដុក —</option>
                            {it.imei && !it.imeis.includes(it.imei) ? <option value={it.imei}>{it.imei}</option> : null}
                            {it.imeis.map((m: string) => <option key={m} value={m}>{m}</option>)}
                          </select>
                        ) : <input className="inp" value={it.imei} onChange={(e) => setIt(n, { imei: e.target.value })} />}
                      </Field>
                      <Field label="តម្លៃលក់ ($)"><NumInput value={it.price} onChange={(v) => setIt(n, { price: v })} /></Field>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mb-2 mt-4 font-head text-sm text-brand-dark">៣. ប្រវត្តិទទួលប្រាក់ (ប្រាក់កក់ កែក្នុងលក្ខខណ្ឌខាងក្រោម)</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px]">
                <thead><tr><th className="th">ថ្ងៃ</th><th className="th !text-right">ចំនួន ($)</th><th className="th">វិធីទូទាត់</th><th className="th !text-center">លុប</th></tr></thead>
                <tbody>
                  {ed.pays.map((pp: any, n: number) => (
                    <tr key={pp.id} className={pp.delete ? 'opacity-40' : ''}>
                      <td className="td"><input type="date" className="inp" value={pp.date} disabled={pp.delete} onChange={(e) => setEd({ ...ed, pays: ed.pays.map((x: any, j: number) => (j === n ? { ...x, date: e.target.value } : x)) })} /></td>
                      <td className="td"><NumInput value={pp.amount} onChange={(v) => setEd({ ...ed, pays: ed.pays.map((x: any, j: number) => (j === n ? { ...x, amount: v } : x)) })} /></td>
                      <td className="td"><Select value={pp.method} onChange={(v) => setEd({ ...ed, pays: ed.pays.map((x: any, j: number) => (j === n ? { ...x, method: v } : x)) })} placeholder="" options={lists.pay_method || []} /></td>
                      <td className="td text-center"><input type="checkbox" className="h-5 w-5" checked={pp.delete} onChange={(e) => setEd({ ...ed, pays: ed.pays.map((x: any, j: number) => (j === n ? { ...x, delete: e.target.checked } : x)) })} /></td>
                    </tr>
                  ))}
                  {!ed.pays.length ? <tr><td className="td text-center text-slate-400" colSpan={4}>មិនទាន់មានការទទួលប្រាក់</td></tr> : null}
                </tbody>
              </table>
            </div>
            <div className="mb-2 mt-4 font-head text-sm text-brand-dark">៤. លក្ខខណ្ឌបង់រំលោះ</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ប្រាក់កក់ ($)"><NumInput value={t.down} onChange={(v) => setT('down', v)} /></Field>
              <Field label={t.interest_kind === 'a' ? 'ការប្រាក់ ($)' : 'ការប្រាក់ (%)'}><NumInput value={t.rate_pct} onChange={(v) => setT('rate_pct', v)} /></Field>
              <Field label="ប្រភេទការប្រាក់"><select className="inp" value={t.interest_kind} onChange={(e) => setT('interest_kind', e.target.value)}>{IKINDS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}</select></Field>
              <Field label="ប្រភេទបង់"><select className="inp" value={t.freq} onChange={(e) => setT('freq', e.target.value)}>{FREQS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}</select></Field>
              {t.freq === 'custom' ? <Field label="ចំនួនថ្ងៃក្នុង ១ ដង"><NumInput value={t.step_days} onChange={(v) => setT('step_days', v)} /></Field> : null}
              <Field label={`ចំនួនដងបង់សរុប (${freqUnit(t.freq)})`}><NumInput value={t.months} onChange={(v) => setT('months', v)} /></Field>
              <Field label="ថ្ងៃបង់បន្ទាប់ (ដងដែលមិនទាន់បង់)"><input type="date" className="inp" value={t.first_date} onChange={(e) => setT('first_date', e.target.value)} /></Field>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-sm">
              <div className="rounded-lg bg-slate-50 p-2">តម្លៃលក់<br /><b>{money(price)}</b></div>
              <div className="rounded-lg bg-slate-50 p-2">សរុបថ្មី<br /><b>{money(total)}</b></div>
              <div className="rounded-lg bg-emerald-50 p-2">បានបង់<br /><b>{money(paidNew)}</b></div>
              <div className="rounded-lg bg-rose-50 p-2">នៅខ្វះថ្មី<br /><b>{money(Math.max(0, remain))}</b></div>
            </div>
            <div className="mt-2 text-sm text-slate-600">{remain < -0.005 ? '⚠ សរុបថ្មីតិចជាងប្រាក់ដែលបានបង់' : remain > 0.005 ? `បង់បន្ត ${Math.max(0, months - lockedN)} ដង` : 'បង់គ្រប់ហើយ'}</div>
          </Modal>
        );
      })() : null}
      {adj ? <AdjustRow row={adj} onClose={() => setAdj(null)} onDone={refresh} /> : null}
      {del ? <Confirm text={`លុបកិច្ចសន្យា ${code} ? (តារាងបង់ និងប្រាក់ចូលពាក់ព័ន្ធ នឹងត្រូវលុប ស្ដុកត្រឡប់វិញ)`} onNo={() => setDel(false)} onYes={async () => { if (await act(() => api('contracts.delete', { code }), 'បានលុប')) { onChange(); onClose(); } setDel(false); }} /> : null}
    </Modal>
  );
}

