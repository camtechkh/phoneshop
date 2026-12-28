'use client';
import { VariantPicker } from '@/components/VariantPicker';
import { narrowVariant } from '@/lib/util';
import { useEffect, useMemo, useRef, useState } from 'react';
import ImageManager, { ImageManagerHandle } from '@/components/ImageManager';
import { useRouter } from 'next/navigation';
import { act, api, useData } from '@/lib/client';
import { Field, Modal, NumInput, PageHead, Select } from '@/components/ui';
import { addDays, addMonths, buildDates, freqLabel, freqUnit, FREQS, IKINDS, interestAmount, money, num, periodDays, r2, todayStr } from '@/lib/util';

export default function NewContract() {
  const router = useRouter();
  const { data: prods } = useData<any[]>('products.list', {});
  const { data: custs } = useData<any[]>('customers.list', {});
  const { data: staff } = useData<any[]>('staff.list', {});
  const { data: old } = useData<any[]>('contracts.customers', {});
  const [hist, setHist] = useState<any[]>([]);
  const [v, setV] = useState<any>({ date: todayStr(), customer: '', phone: '', id_no: '', address: '', guarantor: '', g_phone: '', product_code: '', color: '', size: '', region: '', imei: '', price: '', down: '', rate_pct: '3', months: '6', freq: 'month', step_days: '10', interest_kind: 'm', first_date: addMonths(todayStr(), 1), staff: '', note: '' });
  const blankItem = () => ({ product_code: '', color: '', size: '', region: '', imei: '', price: '', imeis: [] as string[] });
  const [items, setItems] = useState<any[]>([blankItem()]);
  const [done, setDone] = useState<any>(null);
  const [help, setHelp] = useState(false);
  const [copyImg, setCopyImg] = useState(true);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const im = useRef<ImageManagerHandle>(null);
  const oldC = useMemo(() => (old || []).find((x) => x.name.toLowerCase() === v.customer.trim().toLowerCase()), [old, v.customer]);
  const fillOld = (name: string) => {
    const c = (old || []).find((x) => x.name === name);
    if (!c) return;
    setV((o: any) => ({ ...o, customer: c.name, phone: c.phone, id_no: c.id_no, address: c.address, guarantor: c.guarantor, g_phone: c.g_phone }));
  };
  useEffect(() => {
    const qn = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('customer') : '';
    if (qn && old && !v.customer) { setPick(qn); fillOld(qn); }
  }, [old]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const n = v.customer.trim();
    if (!n) { setHist([]); return; }
    const t = setTimeout(() => { api('contracts.history', { customer: n }).then((r: any) => setHist(r || [])).catch(() => setHist([])); }, 350);
    return () => clearTimeout(t);
  }, [v.customer]);
  const u = (k: string, x: any) => setV((o: any) => ({ ...o, [k]: x }));
  const setItem = (i: number, patch: any) => setItems((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const pickProduct = async (i: number, code: string) => {
    const p = (prods || []).find((x) => x.code === code);
    if (!p) { setItem(i, { ...blankItem() }); return; }
    const ns = narrowVariant(p.variants || [], { color: '', size: '', region: '' });
    const m0 = (p.variants || []).find((x: any) => (x.color || '') === ns.color && (x.size || '') === ns.size && (x.region || '') === ns.region);
    setItem(i, { product_code: code, ...ns, imei: '', imeis: [], price: String(m0 && (ns.color || ns.size || ns.region) ? m0.price : p.price) });
    if (p.track_imei) { const r: any[] = await api('devices.available', { code }); setItem(i, { imeis: r.map((x) => x.imei) }); }
  };
  useEffect(() => { u('first_date', v.freq === 'month' ? addMonths(v.date, 1) : addDays(v.date, periodDays(v.freq, Number(v.step_days)))); }, [v.date, v.freq, v.step_days]); // eslint-disable-line react-hooks/exhaustive-deps
  const price = r2(items.reduce((t, x) => t + (Number(x.price) || 0), 0)), down = Number(v.down) || 0, rate = Number(v.rate_pct) || 0, months = Math.max(1, Math.round(Number(v.months) || 1));
  const step = Number(v.step_days) || 1;
  const principal = Math.max(0, price - down), interest = interestAmount(principal, rate, v.interest_kind, v.freq, step, months), total = r2(principal + interest), monthly = r2(total / months);
  const dates = useMemo(() => (v.first_date ? buildDates(v.first_date, Math.min(months, 400), v.freq, step, '', '') : []), [v.first_date, months, v.freq, step]);
  const save = async () => {
    setBusy(true);
    try { const r: any = await api('contracts.create', { ...v, items: items.map(({ imeis, ...x }) => ({ ...x, price: Number(x.price) || 0 })), copy_images_from: copyImg && oldC ? oldC.last_code : '' }); try { await im.current?.flush(r.code); } catch { (await import('@/lib/client')).toast('បង្កើតកិច្ចសន្យាហើយ ប៉ុន្តែរូបភាពមួយចំនួនបញ្ចូលមិនបាន', 'err'); } setDone(r); } catch (e: any) { (await import('@/lib/client')).toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHead title="កិច្ចសន្យាបង់រំលោះថ្មី" icon="📝"><button className="btn btn-light" onClick={() => router.push('/contracts')}>‹ ត្រឡប់</button></PageHead>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="card grid grid-cols-2 gap-3 lg:col-span-2">
          <div className="col-span-2 font-head text-sm text-brand-dark">ក. ព័ត៌មានអតិថិជន (អ្នកទិញ)</div>
          {(old || []).length ? (
            <Field label="👤 អតិថិជនចាស់ (ជ្រើសដើម្បីបំពេញព័ត៌មានស្វ័យប្រវត្តិ)" className="col-span-2">
              <select className="inp" value={pick} onChange={(e) => { setPick(e.target.value); fillOld(e.target.value); }}>
                <option value="">— អតិថិជនថ្មី / ជ្រើសអតិថិជនចាស់ —</option>
                {(old || []).map((c) => <option key={c.name} value={c.name}>{c.name} · {c.phone} ({c.n} កិច្ចសន្យា)</option>)}
              </select>
            </Field>
          ) : null}
          {oldC ? (
            <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={copyImg} onChange={(e) => setCopyImg(e.target.checked)} /> ចម្លងរូបអត្តសញ្ញាណប័ណ្ណ / រូបអតិថិជន ពីកិច្ចសន្យាចាស់ ({oldC.last_code})</label>
          ) : null}
          <Field label="ឈ្មោះអតិថិជន" req><input className="inp" list="cu" value={v.customer} onChange={(e) => {
            u('customer', e.target.value); const c = (custs || []).find((x) => x.name === e.target.value); if (c) { u('phone', c.phone); u('address', c.address); }
          }} /><datalist id="cu">{(custs || []).map((c) => <option key={c.id} value={c.name} />)}</datalist></Field>
          <Field label="ទូរស័ព្ទ" req><input className="inp" value={v.phone} onChange={(e) => u('phone', e.target.value)} /></Field>
          <Field label="អត្តសញ្ញាណប័ណ្ណ"><input className="inp" value={v.id_no} onChange={(e) => u('id_no', e.target.value)} /></Field>
          <Field label="អាសយដ្ឋាន"><input className="inp" value={v.address} onChange={(e) => u('address', e.target.value)} /></Field>
          <div className="col-span-2 mt-1 font-head text-sm text-brand-dark">ខ. ព័ត៌មានអ្នកធានា</div>
          <Field label="ឈ្មោះអ្នកធានា"><input className="inp" value={v.guarantor} onChange={(e) => u('guarantor', e.target.value)} /></Field>
          <Field label="ទូរស័ព្ទអ្នកធានា"><input className="inp" value={v.g_phone} onChange={(e) => u('g_phone', e.target.value)} /></Field>
          <div className="col-span-2 mt-1 font-head text-sm text-brand-dark">គ. ទំនិញ និងការទូទាត់</div>
          <div className="col-span-2 space-y-2">
            {items.map((it, i) => {
              const p = (prods || []).find((x) => x.code === it.product_code);
              const vs: any[] = p?.variants || [];
              const taken = items.filter((_, k) => k !== i).map((x) => x.imei).filter(Boolean);
              return (
                <div key={i} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2">
                  <div className="mb-1 flex items-center justify-between text-sm font-medium text-brand-dark">ទំនិញទី {i + 1}{items.length > 1 ? <button type="button" className="text-rose-600" onClick={() => setItems((l) => l.filter((_, k) => k !== i))}>✕ ដកចេញ</button> : null}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="ទំនិញ" req className="col-span-2">
                      <select className="inp" value={it.product_code} onChange={(e) => pickProduct(i, e.target.value)}>
                        <option value="">— ជ្រើសទំនិញ —</option>
                        {(prods || []).map((x) => <option key={x.code} value={x.code}>{x.code} · {x.name} (ស្ដុក {num(x.stock)}) {money(x.price)}</option>)}
                      </select>
                    </Field>
                    {vs.length ? (
                      <div className="col-span-2">
                        <div className="mb-1 text-sm">ជម្រើស (ពណ៌ / ទំហំ / កូដប្រទេស) <span className="text-rose-500">*</span></div>
                        <VariantPicker variants={vs} value={{ color: it.color, size: it.size, region: it.region }} onChange={(sel, m) => setItem(i, { ...sel, ...(m ? { price: String(m.price) } : {}) })} />
                      </div>
                    ) : null}
                    <Field label="IMEI / Serial" req={!!p?.track_imei}>
                      {p?.track_imei ? (
                        <select className="inp" value={it.imei} onChange={(e) => setItem(i, { imei: e.target.value })}>
                          <option value="">— ជ្រើស IMEI ក្នុងស្ដុក —</option>
                          {it.imeis.filter((m: string) => !taken.includes(m)).map((m: string) => <option key={m} value={m}>{m}</option>)}
                        </select>
                      ) : <input className="inp" value={it.imei} onChange={(e) => setItem(i, { imei: e.target.value })} />}
                    </Field>
                    <Field label="តម្លៃលក់ ($)"><NumInput value={it.price} onChange={(x) => setItem(i, { price: x })} /></Field>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center justify-between">
              <button type="button" className="btn btn-light" onClick={() => setItems((l) => [...l, blankItem()])}>＋ បន្ថែមទំនិញមួយទៀត (អតិថិជនតែម្នាក់ ទិញច្រើនគ្រឿង)</button>
              <div className="text-sm">តម្លៃលក់សរុប <b className="text-base">{money(price)}</b></div>
            </div>
          </div>
          <Field label="ប្រាក់កក់ ($)"><NumInput value={v.down} onChange={(x) => u('down', x)} /></Field>
          <Field label={v.interest_kind === 'a' ? 'ការប្រាក់ ($)' : 'ការប្រាក់ (%)'}><NumInput value={v.rate_pct} onChange={(x) => u('rate_pct', x)} /></Field>
          <Field label="ប្រភេទការប្រាក់">
            <select className="inp" value={v.interest_kind} onChange={(e) => u('interest_kind', e.target.value)}>
              {IKINDS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}
            </select>
          </Field>
          <Field label="ប្រភេទបង់">
            <select className="inp" value={v.freq} onChange={(e) => u('freq', e.target.value)}>
              {FREQS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}
            </select>
          </Field>
          {v.freq === 'custom' ? <Field label="ចំនួនថ្ងៃក្នុង ១ ដង (បង់រាល់ប៉ុន្មានថ្ងៃម្ដង)"><NumInput value={v.step_days} onChange={(x) => u('step_days', x)} /></Field> : null}
          <Field label={`ចំនួនដងបង់ (${freqUnit(v.freq)})`}><NumInput value={v.months} onChange={(x) => u('months', x)} /></Field>
          <div className="col-span-2"><button type="button" className="text-sky-700 underline" onClick={() => setHelp(true)}>ពន្យល់ពីប្រភេទការប្រាក់ និងប្រភេទបង់ (ចុចទីនេះ)</button></div>
          <Field label="កាលបរិច្ឆេទចុះកិច្ចសន្យា"><input type="date" className="inp" value={v.date} onChange={(e) => u('date', e.target.value)} /></Field>
          <Field label="ថ្ងៃបង់ដំបូង"><input type="date" className="inp" value={v.first_date} onChange={(e) => u('first_date', e.target.value)} /></Field>
          <Field label="អ្នកលក់"><Select value={v.staff} onChange={(x) => u('staff', x)} placeholder="" options={(staff || []).map((x) => x.name)} /></Field>
          <Field label="កំណត់ចំណាំ"><input className="inp" value={v.note} onChange={(e) => u('note', e.target.value)} /></Field>
        </div>
        <div className="lg:col-span-2 lg:row-start-2"><ImageManager ref={im} type="contract" id={null} title="រូបអត្តសញ្ញាណប័ណ្ណ / រូបអតិថិជន" labels={['អត្តសញ្ញាណប័ណ្ណ (មុខ)', 'អត្តសញ្ញាណប័ណ្ណ (ក្រោយ)', 'រូបថតអតិថិជន', 'អ្នកធានា', 'ឯកសារផ្សេងៗ']} /></div>
        <div className="card h-fit space-y-2 lg:col-start-3 lg:row-start-1">
          <div className="font-head text-sm text-brand-dark">សង្ខេបការទូទាត់</div>
          <Row l="តម្លៃលក់" r={money(price)} /><Row l="ប្រាក់កក់" r={money(down)} /><Row l="ប្រាក់ដើមនៅសល់" r={money(principal)} />
          <Row l={`ការប្រាក់ (${v.interest_kind === 'a' ? '$' + rate : rate + (IKINDS.find((x) => x.k === v.interest_kind)?.label || '')})`} r={money(total - principal)} />
          <div className="border-t pt-2"><Row l="សរុបត្រូវបង់" r={money(total)} b /></div>
          <div className="rounded-lg bg-emerald-50 p-3 text-center text-emerald-800"><div className="text-sm">បង់ {freqLabel(v.freq, step)} · {months} ដង</div><div className="text-2xl font-bold">{money(monthly)}</div></div>
          {dates.length ? <div className="rounded-lg bg-slate-50 p-2 text-sm text-slate-600">បង់ដំបូង {dates[0]} → ចុងក្រោយ {dates[dates.length - 1]}</div> : null}
          <button className="btn btn-green w-full !py-2.5" disabled={busy} onClick={save}>💾 បង្កើតកិច្ចសន្យា</button>
        </div>
      </div>
      {help ? (
        <Modal title="ពន្យល់ពីប្រភេទការប្រាក់ និងប្រភេទបង់" onClose={() => setHelp(false)} footer={<button className="btn btn-blue" onClick={() => setHelp(false)}>យល់ហើយ</button>}>
          <div className="space-y-3 text-[0.95rem] leading-relaxed">
            <div className="rounded-lg bg-slate-50 p-3">ប្រាក់ដើម = តម្លៃលក់ − ប្រាក់កក់។ សរុបត្រូវបង់ = ប្រាក់ដើម + ការប្រាក់។ បង់ម្ដងៗ = សរុប ÷ ចំនួនដងបង់។</div>
            <div>
              <div className="font-bold text-brand-dark">ប្រភេទការប្រាក់</div>
              <ul className="ml-5 list-disc space-y-1">
                <li><b>% ក្នុង ១ ថ្ងៃ / ១ សប្ដាហ៍ / ១ ខែ</b>៖ ការប្រាក់ = ប្រាក់ដើម × % × រយៈពេលសរុប (រាប់ជាថ្ងៃ / សប្ដាហ៍ / ខែ តាមប្រភេទដែលជ្រើស)។ ឧ. ប្រាក់ដើម $900, ១% ក្នុង ១ ថ្ងៃ, ១០ ថ្ងៃ → ការប្រាក់ $90។</li>
                <li><b>% សរុប (ម្ដងគត់)</b>៖ ការប្រាក់ = ប្រាក់ដើម × % ម្ដងគត់ មិនគិតរយៈពេល។ ឧ. ១០% × $900 = $90។</li>
                <li><b>ចំនួនលុយ ($) សរុប</b>៖ ការប្រាក់ជាលុយថេរ មិនគិតរយៈពេល។ ឧ. $50 → សរុបត្រូវបង់ $950។</li>
              </ul>
            </div>
            <div>
              <div className="font-bold text-brand-dark">ប្រភេទបង់</div>
              <ul className="ml-5 list-disc space-y-1">
                <li><b>រាល់ថ្ងៃ</b> រាល់ ១ ថ្ងៃ · <b>រាល់សប្ដាហ៍</b> រាល់ ៧ ថ្ងៃ · <b>រាល់ ២ សប្ដាហ៍</b> រាល់ ១៤ ថ្ងៃ · <b>រាល់ខែ</b> ថ្ងៃដដែលរាល់ខែ។</li>
                <li><b>ចំនួនថ្ងៃតាមបង់</b>៖ កំណត់ចំនួនថ្ងៃរវាងការបង់ពីរដងដោយខ្លួនឯង រួចវាយក្នុងប្រអប់ «ចំនួនថ្ងៃក្នុង ១ ដង»។ ឧ. វាយ ១០ → បង់រាល់ ១០ ថ្ងៃម្ដង។</li>
                <li><b>ចំនួនដងបង់</b>៖ ចំនួនដងសរុបដែលត្រូវបង់។ រយៈពេលសរុប = ចំនួនដង × ប្រភេទបង់ (ឧ. រាល់សប្ដាហ៍ × ៨ ដង = ៥៦ ថ្ងៃ)។</li>
                <li><b>ថ្ងៃបង់ដំបូង</b>៖ ជ្រើសដោយខ្លួនឯង ហើយថ្ងៃបន្តបន្ទាប់រាប់ពីថ្ងៃនោះ។</li>
              </ul>
            </div>
          </div>
        </Modal>
      ) : null}
      {hist.length ? (
        <div className="card mt-3">
          <div className="mb-2 font-head text-sm text-brand-dark">📜 ប្រវត្តិកិច្ចសន្យារបស់ {v.customer} ({hist.length})</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead><tr><th className="th">កិច្ចសន្យា</th><th className="th">ថ្ងៃ</th><th className="th">ទំនិញ</th><th className="th !text-right">សរុប</th><th className="th !text-right">បានបង់</th><th className="th !text-right">នៅខ្វះ</th><th className="th">ស្ថានភាព</th></tr></thead>
              <tbody>{hist.map((h) => (
                <tr key={h.code}><td className="td">{h.code}</td><td className="td">{h.date}</td><td className="td">{h.product_name}</td><td className="td text-right">{money(h.total)}</td><td className="td text-right">{money(h.paid)}</td><td className="td text-right">{money(h.remain)}</td><td className="td">{h.status}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      ) : null}
      {done ? (
        <Modal title="បានបង្កើតកិច្ចសន្យា" onClose={() => router.push('/contracts')} footer={
          <>
            <button className="btn btn-light" onClick={() => router.push('/contracts')}>បិទ</button>
            <button className="btn btn-orange" onClick={() => window.open(`/print/schedule/${done.code}`, '_blank')}>🖨 តារាងបង់</button>
            <button className="btn btn-blue" onClick={() => window.open(`/print/contract/${done.code}`, '_blank')}>🖨 កិច្ចសន្យា</button>
          </>}>
          <div className="py-2 text-center"><div className="text-4xl">✅</div><div className="text-lg font-bold">{done.code}</div><div>បង់ម្ដង {money(done.monthly)} · សរុប {money(done.total)}</div></div>
        </Modal>
      ) : null}
      <span className="hidden">{act.name}</span>
    </div>
  );
}
function Row({ l, r, b }: { l: string; r: string; b?: boolean }) {
  return <div className={`flex justify-between text-sm ${b ? 'text-base font-bold' : ''}`}><span className="text-slate-600">{l}</span><span>{r}</span></div>;
}
