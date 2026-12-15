'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import ImageManager, { ImageManagerHandle } from '@/components/ImageManager';
import { useRouter } from 'next/navigation';
import { act, api, useData } from '@/lib/client';
import { Field, Modal, NumInput, PageHead, Select } from '@/components/ui';
import { addDays, addMonths, buildDates, freqLabel, freqUnit, FREQS, money, monthsEquiv, num, periodDays, r2, SKIP_OPTS, todayStr } from '@/lib/util';
import { useSettings } from '@/components/Shell';

export default function NewContract() {
  const router = useRouter();
  const { data: prods } = useData<any[]>('products.list', {});
  const { data: custs } = useData<any[]>('customers.list', {});
  const { data: staff } = useData<any[]>('staff.list', {});
  const [v, setV] = useState<any>({ date: todayStr(), customer: '', phone: '', id_no: '', address: '', guarantor: '', g_phone: '', product_code: '', imei: '', price: '', down: '', rate_pct: '3', months: '6', freq: 'month', step_days: '10', skip: '', first_date: addMonths(todayStr(), 1), staff: '', note: '' });
  const [imeis, setImeis] = useState<string[]>([]);
  const [done, setDone] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const im = useRef<ImageManagerHandle>(null);
  const u = (k: string, x: any) => setV((o: any) => ({ ...o, [k]: x }));
  const prod = useMemo(() => (prods || []).find((p) => p.code === v.product_code), [prods, v.product_code]);
  useEffect(() => {
    if (prod) {
      u('price', String(prod.price));
      u('imei', '');
      if (prod.track_imei) api('devices.available', { code: prod.code }).then((r: any[]) => setImeis(r.map((x) => x.imei)));
      else setImeis([]);
    }
  }, [prod?.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const { s: st } = useSettings();
  useEffect(() => { u('first_date', v.freq === 'month' ? addMonths(v.date, 1) : addDays(v.date, periodDays(v.freq, Number(v.step_days)))); }, [v.date, v.freq, v.step_days]); // eslint-disable-line react-hooks/exhaustive-deps
  const price = Number(v.price) || 0, down = Number(v.down) || 0, rate = Number(v.rate_pct) || 0, months = Math.max(1, Math.round(Number(v.months) || 1));
  const step = Number(v.step_days) || 1, mEq = monthsEquiv(v.freq, step, months);
  const principal = Math.max(0, price - down), total = r2(principal * (1 + (rate / 100) * mEq)), monthly = r2(total / months);
  const skipSet = v.skip ? String(v.skip).split(',') : [];
  const toggleSkip = (k: string) => u('skip', (skipSet.includes(k) ? skipSet.filter((x) => x !== k) : [...skipSet, k]).join(','));
  const dates = useMemo(() => (v.first_date ? buildDates(v.first_date, Math.min(months, 400), v.freq, step, v.skip, st?.holidays) : []), [v.first_date, months, v.freq, step, v.skip, st?.holidays]);
  const save = async () => {
    setBusy(true);
    try { const r: any = await api('contracts.create', v); try { await im.current?.flush(r.code); } catch { (await import('@/lib/client')).toast('បង្កើតកិច្ចសន្យាហើយ ប៉ុន្តែរូបភាពមួយចំនួនបញ្ចូលមិនបាន', 'err'); } setDone(r); } catch (e: any) { (await import('@/lib/client')).toast(e.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHead title="កិច្ចសន្យាបង់រំលោះថ្មី" icon="📝"><button className="btn btn-light" onClick={() => router.push('/contracts')}>‹ ត្រឡប់</button></PageHead>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="card grid grid-cols-2 gap-3 lg:col-span-2">
          <div className="col-span-2 font-semibold text-brand-dark">ក. ព័ត៌មានអតិថិជន (អ្នកទិញ)</div>
          <Field label="ឈ្មោះអតិថិជន" req><input className="inp" list="cu" value={v.customer} onChange={(e) => {
            u('customer', e.target.value); const c = (custs || []).find((x) => x.name === e.target.value); if (c) { u('phone', c.phone); u('address', c.address); }
          }} /><datalist id="cu">{(custs || []).map((c) => <option key={c.id} value={c.name} />)}</datalist></Field>
          <Field label="ទូរស័ព្ទ" req><input className="inp" value={v.phone} onChange={(e) => u('phone', e.target.value)} /></Field>
          <Field label="អត្តសញ្ញាណប័ណ្ណ"><input className="inp" value={v.id_no} onChange={(e) => u('id_no', e.target.value)} /></Field>
          <Field label="អាសយដ្ឋាន"><input className="inp" value={v.address} onChange={(e) => u('address', e.target.value)} /></Field>
          <div className="col-span-2 mt-1 font-semibold text-brand-dark">ខ. ព័ត៌មានអ្នកធានា</div>
          <Field label="ឈ្មោះអ្នកធានា"><input className="inp" value={v.guarantor} onChange={(e) => u('guarantor', e.target.value)} /></Field>
          <Field label="ទូរស័ព្ទអ្នកធានា"><input className="inp" value={v.g_phone} onChange={(e) => u('g_phone', e.target.value)} /></Field>
          <div className="col-span-2 mt-1 font-semibold text-brand-dark">គ. ទំនិញ និងការទូទាត់</div>
          <Field label="ទំនិញ" req className="col-span-2">
            <select className="inp" value={v.product_code} onChange={(e) => u('product_code', e.target.value)}>
              <option value="">— ជ្រើសទំនិញ —</option>
              {(prods || []).map((p) => <option key={p.code} value={p.code}>{p.code} · {p.name} (ស្ដុក {num(p.stock)}) {money(p.price)}</option>)}
            </select>
          </Field>
          <Field label="IMEI / Serial" req={!!prod?.track_imei} className="col-span-2">
            {prod?.track_imei ? (
              <select className="inp" value={v.imei} onChange={(e) => u('imei', e.target.value)}>
                <option value="">— ជ្រើស IMEI ក្នុងស្ដុក —</option>
                {imeis.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            ) : <input className="inp" value={v.imei} onChange={(e) => u('imei', e.target.value)} />}
          </Field>
          <Field label="តម្លៃលក់ ($)"><NumInput value={v.price} onChange={(x) => u('price', x)} /></Field>
          <Field label="ប្រាក់កក់ ($)"><NumInput value={v.down} onChange={(x) => u('down', x)} /></Field>
          <Field label="ការប្រាក់ (% / ខែ)"><NumInput value={v.rate_pct} onChange={(x) => u('rate_pct', x)} /></Field>
          <Field label="ប្រភេទបង់">
            <select className="inp" value={v.freq} onChange={(e) => u('freq', e.target.value)}>
              {FREQS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}
            </select>
          </Field>
          {v.freq === 'custom' ? <Field label="បង់រាល់ប៉ុន្មានថ្ងៃម្ដង"><NumInput value={v.step_days} onChange={(x) => u('step_days', x)} /></Field> : null}
          <Field label={`ចំនួនដងបង់ (${freqUnit(v.freq)})`}><NumInput value={v.months} onChange={(x) => u('months', x)} /></Field>
          <div className="sm:col-span-2">
            <div className="mb-1 text-sm font-semibold text-slate-600">ថ្ងៃដក (មិនបង់) — ថ្ងៃដែលត្រូវនឹងថ្ងៃទាំងនេះ ទៅបង់ថ្ងៃបន្ទាប់</div>
            <div className="flex flex-wrap gap-4">
              {SKIP_OPTS.map((o) => <label key={o.k} className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={skipSet.includes(o.k)} onChange={() => toggleSkip(o.k)} />{o.label}</label>)}
              <span className="text-sm text-slate-500">{skipSet.length ? '' : 'បង់គ្រប់ថ្ងៃ (មិនដក)'}</span>
            </div>
          </div>
          <Field label="កាលបរិច្ឆេទចុះកិច្ចសន្យា"><input type="date" className="inp" value={v.date} onChange={(e) => u('date', e.target.value)} /></Field>
          <Field label="ថ្ងៃបង់ដំបូង"><input type="date" className="inp" value={v.first_date} onChange={(e) => u('first_date', e.target.value)} /></Field>
          <Field label="អ្នកលក់"><Select value={v.staff} onChange={(x) => u('staff', x)} placeholder="" options={(staff || []).map((x) => x.name)} /></Field>
          <Field label="កំណត់ចំណាំ"><input className="inp" value={v.note} onChange={(e) => u('note', e.target.value)} /></Field>
        </div>
        <div className="lg:col-span-2 lg:row-start-2"><ImageManager ref={im} type="contract" id={null} title="រូបអត្តសញ្ញាណប័ណ្ណ / រូបអតិថិជន" labels={['អត្តសញ្ញាណប័ណ្ណ (មុខ)', 'អត្តសញ្ញាណប័ណ្ណ (ក្រោយ)', 'រូបថតអតិថិជន', 'អ្នកធានា', 'ឯកសារផ្សេងៗ']} /></div>
        <div className="card h-fit space-y-2 lg:col-start-3 lg:row-start-1">
          <div className="font-semibold text-brand-dark">សង្ខេបការទូទាត់</div>
          <Row l="តម្លៃលក់" r={money(price)} /><Row l="ប្រាក់កក់" r={money(down)} /><Row l="ប្រាក់ដើមនៅសល់" r={money(principal)} />
          <Row l={`ការប្រាក់ ${rate}% × ${mEq} ខែ`} r={money(total - principal)} />
          <div className="border-t pt-2"><Row l="សរុបត្រូវបង់" r={money(total)} b /></div>
          <div className="rounded-lg bg-emerald-50 p-3 text-center text-emerald-800"><div className="text-sm">បង់ {freqLabel(v.freq, step)} · {months} ដង</div><div className="text-2xl font-bold">{money(monthly)}</div></div>
          {dates.length ? <div className="rounded-lg bg-slate-50 p-2 text-sm text-slate-600">បង់ដំបូង {dates[0]} → ចុងក្រោយ {dates[dates.length - 1]}</div> : null}
          <button className="btn btn-green w-full !py-2.5" disabled={busy} onClick={save}>💾 បង្កើតកិច្ចសន្យា</button>
        </div>
      </div>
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
