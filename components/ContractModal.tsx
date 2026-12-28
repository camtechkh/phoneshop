'use client';
import Link from 'next/link';
import { useState } from 'react';
import ImageManager from '@/components/ImageManager';
import { act, api, useData } from '@/lib/client';
import { Badge, Confirm, Field, FilterBar, Modal, NumInput, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { FREQS, IKINDS, addDays, buildDates, fd, freqUnit, interestAmount, money, periodDays, r2, todayStr } from '@/lib/util';

export function ContractModal({ code, onClose, onChange }: { code: string; onClose: () => void; onChange: () => void }) {
  const { data: c, reload } = useData<any>('contracts.get', { code });
  const { lists, me } = useSettings();
  const isAdmin = me?.role === 'admin';
  const { data: pays, reload: reloadPays } = useData<any[]>('contracts.payments', { code });
  const { data: staff } = useData<any[]>('staff.list', {});
  const [info, setInfo] = useState<any>(null);
  const [terms, setTerms] = useState<any>(null);
  const [pe, setPe] = useState<any>(null);
  const [pd, setPd] = useState<any>(null);
  const [pay, setPay] = useState<any>(null);
  const [off, setOff] = useState<any>(null);
  const [del, setDel] = useState(false);
  if (!c) return null;
  const refresh = () => { reload(); reloadPays(); onChange(); };
  const openTerms = () => setTerms({ items: (c.items || []).map((i: any) => ({ id: i.id, name: i.variant ? `${i.product_name} (${i.variant})` : i.product_name, price: String(i.price) })), price: String(c.price), down: String(c.down), rate_pct: String(c.rate_pct), interest_kind: c.interest_kind || 'm', freq: c.freq || 'month', step_days: String(c.step_days || 30), months: String(c.months), first_date: (c.schedule.find((x: any) => !(x.paid > 0.005))?.due || todayStr()).slice(0, 10) });
  return (
    <Modal title={`កិច្ចសន្យា ${c.code}`} wide onClose={onClose} footer={
      <>
        {c.remain > 0 ? <button className="btn btn-green" onClick={() => setPay({ amount: String(c.schedule.find((s: any) => s.left > 0.005)?.left || ''), date: todayStr(), method: lists.pay_method?.[0] || '' })}>$ ទទួលប្រាក់</button> : null}
        {c.remain > 0 ? <button className="btn btn-orange" onClick={() => setOff({ amount: String(c.remain), date: todayStr(), method: lists.pay_method?.[0] || '' })}>💰 បង់ផ្ដាច់</button> : null}
        <Link className="btn btn-light" href={`/contracts/new?customer=${encodeURIComponent(c.customer)}`}>＋ កិច្ចសន្យាថ្មី (អតិថិជននេះ)</Link>
        <button className="btn btn-blue" onClick={() => window.open(`/print/contract/${code}`, '_blank')}>🖨 កិច្ចសន្យា</button>
        <button className="btn btn-orange" onClick={() => window.open(`/print/schedule/${code}`, '_blank')}>🖨 តារាងបង់រំលោះ</button>
        {isAdmin ? <button className="btn btn-light" onClick={() => setInfo({ customer: c.customer, phone: c.phone, id_no: c.id_no, address: c.address, guarantor: c.guarantor, g_phone: c.g_phone, staff: c.staff, note: c.note, date: String(c.date).slice(0, 10) })}>✏ កែព័ត៌មាន</button> : null}
        {isAdmin ? <button className="btn btn-light" onClick={openTerms}>⚙ កែលក្ខខណ្ឌ</button> : null}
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
          <thead><tr><th className="th">លើកទី</th><th className="th">ថ្ងៃកំណត់</th><th className="th !text-right">ត្រូវបង់</th><th className="th !text-right">បានបង់</th><th className="th">ថ្ងៃបង់</th><th className="th !text-right">យឺត(ថ្ងៃ)</th><th className="th">ស្ថានភាព</th></tr></thead>
          <tbody>
            {c.schedule.map((s: any) => (
              <tr key={s.id}><td className="td">{s.no}</td><td className="td">{fd(s.due)}</td><td className="td text-right">{money(s.amount)}</td><td className="td text-right">{s.paid ? money(s.paid) : ''}</td><td className="td">{fd(s.paid_date)}</td><td className="td text-right">{s.late_days || ''}</td><td className="td"><Badge text={s.status} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4">
        <div className="mb-1 font-head text-sm text-brand-dark">ប្រវត្តិទទួលប្រាក់ {isAdmin ? <span className="text-xs font-normal text-slate-500">(Admin អាចកែ / លុប — តារាងបង់គិតឡើងវិញស្វ័យប្រវត្តិ)</span> : null}</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px]">
            <thead><tr><th className="th">ថ្ងៃ</th><th className="th">ពិពណ៌នា</th><th className="th">វិធីទូទាត់</th><th className="th !text-right">ចំនួន</th>{isAdmin ? <th className="th" /> : null}</tr></thead>
            <tbody>
              {(pays || []).map((p) => (
                <tr key={p.id}><td className="td">{fd(p.date)}</td><td className="td">{p.description}</td><td className="td">{p.method}</td><td className="td text-right">{money(p.amount)}</td>
                  {isAdmin ? <td className="td whitespace-nowrap">{p.is_down ? <span className="text-xs text-slate-400">កែក្នុង «លក្ខខណ្ឌ»</span> : <><button className="btn btn-blue !py-0.5" onClick={() => setPe({ id: p.id, amount: String(p.amount), date: p.date, method: p.method })}>កែ</button> <button className="btn btn-red !py-0.5" onClick={() => setPd(p)}>លុប</button></>}</td> : null}</tr>
              ))}
              {!(pays || []).length ? <tr><td className="td text-center text-slate-400" colSpan={5}>មិនទាន់មានការទទួលប្រាក់</td></tr> : null}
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
      {info ? (
        <Modal title={`កែព័ត៌មាន ${c.code}`} onClose={() => setInfo(null)} footer={<><button className="btn btn-light" onClick={() => setInfo(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.update', { code, ...info }), 'បានរក្សាទុក')) { setInfo(null); refresh(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ឈ្មោះអតិថិជន" req><input className="inp" value={info.customer} onChange={(e) => setInfo({ ...info, customer: e.target.value })} /></Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></Field>
            <Field label="អត្តសញ្ញាណប័ណ្ណ"><input className="inp" value={info.id_no} onChange={(e) => setInfo({ ...info, id_no: e.target.value })} /></Field>
            <Field label="កាលបរិច្ឆេទចុះកិច្ចសន្យា"><input type="date" className="inp" value={info.date} onChange={(e) => setInfo({ ...info, date: e.target.value })} /></Field>
            <Field label="អាសយដ្ឋាន" className="col-span-2"><input className="inp" value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} /></Field>
            <Field label="អ្នកធានា"><input className="inp" value={info.guarantor} onChange={(e) => setInfo({ ...info, guarantor: e.target.value })} /></Field>
            <Field label="ទូរស័ព្ទអ្នកធានា"><input className="inp" value={info.g_phone} onChange={(e) => setInfo({ ...info, g_phone: e.target.value })} /></Field>
            <Field label="អ្នកលក់"><Select value={info.staff} onChange={(v) => setInfo({ ...info, staff: v })} placeholder="" options={(staff || []).map((x) => x.name)} /></Field>
            <Field label="កំណត់ចំណាំ"><input className="inp" value={info.note} onChange={(e) => setInfo({ ...info, note: e.target.value })} /></Field>
          </div>
        </Modal>
      ) : null}
      {terms ? (() => {
        const price = r2(terms.items.length ? terms.items.reduce((t: number, i: any) => t + (Number(i.price) || 0), 0) : Number(terms.price) || 0);
        const down = Number(terms.down) || 0, rate = Number(terms.rate_pct) || 0, months = Math.max(1, Math.round(Number(terms.months) || 1)), step = Number(terms.step_days) || 1;
        const total = r2(price - down + interestAmount(Math.max(0, price - down), rate, terms.interest_kind, terms.freq, step, months));
        const locked = c.schedule.filter((x: any) => x.paid > 0.005).length;
        const remain = r2(total - c.paid), cnt = months - locked;
        return (
          <Modal title={`កែលក្ខខណ្ឌកិច្ចសន្យា ${c.code}`} wide onClose={() => setTerms(null)} footer={<><button className="btn btn-light" onClick={() => setTerms(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.reschedule', { code, ...terms, items: terms.items.map((i: any) => ({ id: i.id, price: Number(i.price) })) }), 'បានកែលក្ខខណ្ឌ')) { setTerms(null); refresh(); } }}>រក្សាទុក</button></>}>
            <div className="mb-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">⚠ ប្រាក់ដែលបានបង់ហើយ ({money(c.paid)}) រក្សាទុកដដែល។ ប្រាក់នៅសល់ គិតឡើងវិញតាមលក្ខខណ្ឌថ្មី ហើយតារាងដែលមិនទាន់បង់ត្រូវបង្កើតឡើងវិញចាប់ពី «ថ្ងៃបង់បន្ទាប់»។</div>
            <div className="grid grid-cols-2 gap-3">
              {terms.items.map((i: any, k: number) => <Field key={i.id} label={`តម្លៃ: ${i.name}`} className="col-span-2"><NumInput value={i.price} onChange={(v) => setTerms({ ...terms, items: terms.items.map((x: any, j: number) => (j === k ? { ...x, price: v } : x)) })} /></Field>)}
              <Field label="ប្រាក់កក់ ($)"><NumInput value={terms.down} onChange={(v) => setTerms({ ...terms, down: v })} /></Field>
              <Field label={terms.interest_kind === 'a' ? 'ការប្រាក់ ($)' : 'ការប្រាក់ (%)'}><NumInput value={terms.rate_pct} onChange={(v) => setTerms({ ...terms, rate_pct: v })} /></Field>
              <Field label="ប្រភេទការប្រាក់"><select className="inp" value={terms.interest_kind} onChange={(e) => setTerms({ ...terms, interest_kind: e.target.value })}>{IKINDS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}</select></Field>
              <Field label="ប្រភេទបង់"><select className="inp" value={terms.freq} onChange={(e) => setTerms({ ...terms, freq: e.target.value })}>{FREQS.map((f) => <option key={f.k} value={f.k}>{f.label}</option>)}</select></Field>
              {terms.freq === 'custom' ? <Field label="ចំនួនថ្ងៃក្នុង ១ ដង"><NumInput value={terms.step_days} onChange={(v) => setTerms({ ...terms, step_days: v })} /></Field> : null}
              <Field label={`ចំនួនដងបង់សរុប (${freqUnit(terms.freq)})`}><NumInput value={terms.months} onChange={(v) => setTerms({ ...terms, months: v })} /></Field>
              <Field label="ថ្ងៃបង់បន្ទាប់ (ដងដែលមិនទាន់បង់)"><input type="date" className="inp" value={terms.first_date} onChange={(e) => setTerms({ ...terms, first_date: e.target.value })} /></Field>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-sm">
              <div className="rounded-lg bg-slate-50 p-2">តម្លៃលក់<br /><b>{money(price)}</b></div>
              <div className="rounded-lg bg-slate-50 p-2">សរុបថ្មី<br /><b>{money(total)}</b></div>
              <div className="rounded-lg bg-emerald-50 p-2">បានបង់<br /><b>{money(c.paid)}</b></div>
              <div className="rounded-lg bg-rose-50 p-2">នៅខ្វះថ្មី<br /><b>{money(Math.max(0, remain))}</b></div>
            </div>
            <div className="mt-2 text-sm text-slate-600">{remain > 0.005 ? (cnt >= 1 ? `បង់បន្ត ${cnt} ដង × ប្រហែល ${money(remain / cnt)}` : '⚠ ចំនួនដងត្រូវច្រើនជាងដងដែលបានបង់ហើយ') : remain < -0.005 ? '⚠ សរុបថ្មីតិចជាងប្រាក់ដែលបានបង់' : 'បង់គ្រប់ហើយ'}</div>
          </Modal>
        );
      })() : null}
      {pe ? (
        <Modal title="កែការទទួលប្រាក់" onClose={() => setPe(null)} footer={<><button className="btn btn-light" onClick={() => setPe(null)}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('contracts.payments.update', pe), 'បានកែ')) { setPe(null); refresh(); } }}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ចំនួន ($)"><NumInput value={pe.amount} onChange={(v) => setPe({ ...pe, amount: v })} /></Field>
            <Field label="កាលបរិច្ឆេទ"><input type="date" className="inp" value={pe.date} onChange={(e) => setPe({ ...pe, date: e.target.value })} /></Field>
            <Field label="វិធីទូទាត់" className="col-span-2"><Select value={pe.method} onChange={(v) => setPe({ ...pe, method: v })} placeholder="" options={lists.pay_method || []} /></Field>
          </div>
        </Modal>
      ) : null}
      {pd ? <Confirm text={`លុបការទទួលប្រាក់ ${money(pd.amount)} ថ្ងៃ ${fd(pd.date)} ? (តារាងបង់នឹងគិតឡើងវិញ)`} onNo={() => setPd(null)} onYes={async () => { await act(() => api('contracts.payments.delete', { id: pd.id }), 'បានលុប'); setPd(null); refresh(); }} /> : null}
      {del ? <Confirm text={`លុបកិច្ចសន្យា ${code} ? (តារាងបង់ និងប្រាក់ចូលពាក់ព័ន្ធ នឹងត្រូវលុប ស្ដុកត្រឡប់វិញ)`} onNo={() => setDel(false)} onYes={async () => { if (await act(() => api('contracts.delete', { code }), 'បានលុប')) { onChange(); onClose(); } setDel(false); }} /> : null}
    </Modal>
  );
}

