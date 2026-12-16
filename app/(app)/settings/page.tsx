'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { act, api, toast } from '@/lib/client';
import { Confirm, Field, NumInput, PageHead } from '@/components/ui';
import { useSettings } from '@/components/Shell';

const LABELS: Record<string, string> = {
  category: 'ប្រភេទទំនិញ', brand: 'ម៉ាក', unit: 'ខ្នាត', exp_cat: 'ប្រភេទចំណាយ', inc_cat: 'ប្រភេទចំណូល',
  pay_method: 'វិធីទូទាត់', position: 'តួនាទីបុគ្គលិក', repair_status: 'ស្ថានភាពជួសជុល', so_type: 'ប្រភេទកាត់ស្ដុក',
};

export default function Settings() {
  const { s, reload, lists, reloadLists } = useSettings();
  const router = useRouter();
  const [v, setV] = useState<Record<string, string> | null>(null);
  const f = v || s;
  const u = (k: string, x: string) => setV({ ...f, [k]: x });
  const [cf, setCf] = useState<string>('');
  const [busy, setBusy] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const bakRef = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState(() => { try { return localStorage.getItem('ps_size') || '17'; } catch { return '17'; } });
  const pickSize = (z: string) => { setSize(z); try { localStorage.setItem('ps_size', z); } catch { /* */ } document.documentElement.style.fontSize = z + 'px'; };
  const [bk, setBk] = useState<Record<string, string>>({});
  const [bkPass, setBkPass] = useState('');
  const [bkKey, setBkKey] = useState('');
  const loadBk = () => api('backup.get', {}).then(setBk).catch(() => {});
  useEffect(() => { loadBk(); }, []);
  const ub = (k: string, x: string) => setBk((o) => ({ ...o, [k]: x }));
  const saveBk = async () => { if (await act(() => api('backup.save', { ...bk, smtp_pass: bkPass, bk_resend_key: bkKey }), 'បានរក្សាទុកការកំណត់ Backup')) { setBkPass(''); setBkKey(''); loadBk(); } };
  const sendBk = async () => {
    setBusy('bk');
    try { await api('backup.save', { ...bk, smtp_pass: bkPass, bk_resend_key: bkKey }); setBkPass(''); setBkKey(''); const r: any = await api('backup.send', {}); toast(`បានផ្ញើ Backup ទៅ Email (${r.rows} ជួរ)`); } catch (e: any) { toast(e.message, 'err'); }
    setBusy(''); loadBk();
  };
  const [newItem, setNewItem] = useState<Record<string, string>>({});

  const save = async () => { if (await act(() => api('settings.save', f), 'បានរក្សាទុក')) { setV(null); reload(); } };
  const logo = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 300, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        u('logo', c.toDataURL('image/png'));
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(file);
  };
  const backup = async () => {
    const d = await api('data.export', {});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' }));
    a.download = `phoneshop_backup_${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try { const d = JSON.parse(await file.text()); if (await act(() => api('data.import', d), 'បានស្ដារទិន្នន័យ')) { reload(); reloadLists(); } } catch { toast('ឯកសារមិនត្រឹមត្រូវ', 'err'); }
  };
  const listOp = async (fn: () => Promise<any>) => { if (await act(fn)) reloadLists(); };

  return (
    <div>
      <PageHead title="ការកំណត់" icon="⚙"><button className="btn btn-green !px-6" onClick={save} disabled={!v}>💾 រក្សាទុក</button></PageHead>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card grid grid-cols-2 gap-3">
          <div className="col-span-2 font-head text-sm text-brand-dark">ព័ត៌មានហាង</div>
          <Field label="ឈ្មោះហាង" className="col-span-2"><input className="inp" value={f.shop_name || ''} onChange={(e) => u('shop_name', e.target.value)} /></Field>
          <Field label="អាសយដ្ឋាន" className="col-span-2"><input className="inp" value={f.address || ''} onChange={(e) => u('address', e.target.value)} /></Field>
          <Field label="ទូរស័ព្ទ"><input className="inp" value={f.phone || ''} onChange={(e) => u('phone', e.target.value)} /></Field>
          <Field label="អត្រាប្ដូរប្រាក់ (៛ ក្នុង ១$)"><NumInput value={f.rate || ''} onChange={(x) => u('rate', x)} /></Field>
          <Field label="ថ្ងៃអនុគ្រោះ (មុនគិតពិន័យ)"><NumInput value={f.grace_days || ''} onChange={(x) => u('grace_days', x)} /></Field>
          <Field label="ពិន័យយឺត (%)"><NumInput value={f.penalty_pct || ''} onChange={(x) => u('penalty_pct', x)} /></Field>
          <Field label="ពាក្យខាងក្រោមវិក្កយបត្រ" className="col-span-2"><textarea className="inp" rows={2} value={f.inv_footer || ''} onChange={(e) => u('inv_footer', e.target.value)} /></Field>
          <div className="col-span-2 flex items-center gap-3">
            {f.logo ? <img src={f.logo} alt="" className="h-16 w-16 rounded border object-contain" /> : <div className="flex h-16 w-16 items-center justify-center rounded border text-sm text-slate-400">គ្មានឡូហ្គោ</div>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => logo(e.target.files?.[0])} />
            <button className="btn btn-blue" onClick={() => fileRef.current?.click()}>ជ្រើសឡូហ្គោ</button>
            {f.logo ? <button className="btn btn-light" onClick={() => u('logo', '')}>លុប</button> : null}
          </div>
        </div>
        <div className="space-y-3">
          <div className="card">
            <div className="mb-2 font-head text-sm text-brand-dark">ម៉ូតអក្សរ និងទំហំអក្សរ</div>
            <div className="mb-2 flex flex-wrap gap-2">
              {[['15', 'តូច'], ['17', 'កណ្ដាល'], ['19', 'ធំ'], ['21', 'ធំខ្លាំង']].map(([z, l]) => (
                <button key={z} onClick={() => pickSize(z)} className={`rounded-lg px-4 py-1.5 ${size === z ? 'bg-brand text-white' : 'border bg-white hover:bg-slate-50'}`}>{l}</button>
              ))}
            </div>
            <div className="rounded-lg border bg-slate-50 p-3">
              <div className="font-head text-base">ហាងលក់ទូរស័ព្ទ ខេមធិច — ចំណងជើង (Khmer OS Muol Light)</div>
              <div>អក្សរធម្មតា (Khmer OS Battambang)៖ កខគឃងចឆជឈញ ០១២៣៤៥៦៧៨៩ — ជើងអក្សរ ក្រុង ស្រ្តី ខ្ញុំ ប្រព័ន្ធ</div>
              <div className="font-bold">អក្សរដិត៖ វិក្កយបត្រលក់ $1,234.50 · Invoice SO-00001</div>
            </div>
          </div>
          <div className="card">
            <div className="mb-2 font-head text-sm text-brand-dark">ទិន្នន័យ</div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-blue" onClick={backup}>⬇ បម្រុងទុក (JSON)</button>
              <input ref={bakRef} type="file" accept=".json" hidden onChange={(e) => restore(e.target.files?.[0])} />
              <button className="btn btn-green" onClick={() => bakRef.current?.click()}>⬆ ស្ដារពីឯកសារ</button>
            </div>
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <div className="mb-2 font-medium">ទិន្នន័យគម្រូ (ស្ដុក ទិញលក់ ចំណូលចំណាយ បង់រំលោះ ជំពាក់ អតិថិជន ជួសជុល)</div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-green" onClick={() => setCf('sample')}>⬇ ទាញទិន្នន័យគម្រូ</button>
                <button className="btn btn-red" onClick={() => setCf('reset')}>🗑 លុបទិន្នន័យគម្រូ / លុបទាំងអស់</button>
              </div>
              <div className="mt-2">ចំណាំ៖ ទាំងពីរប៊ូតុងនឹងជំនួស/លុបទិន្នន័យទាំងអស់ក្នុងប្រព័ន្ធ។ សូមបម្រុងទុកជាមុនបើមានទិន្នន័យពិត។</div>
            </div>
          </div>
        </div>
        <div className="card lg:col-span-2">
          <div className="mb-2 font-head text-sm text-brand-dark">📧 Backup ស្វ័យប្រវត្តិទៅ Email (ឯកសារ Excel គ្រប់តារាង)</div>
          <label className="mb-3 flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={bk.bk_enabled === '1'} onChange={(e) => ub('bk_enabled', e.target.checked ? '1' : '0')} /> បើក Backup ស្វ័យប្រវត្តិ</label>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Email ទទួល Backup (ច្រើនបាន ចែកដោយ ,)" className="md:col-span-3"><input className="inp" value={bk.bk_email || ''} placeholder="you@gmail.com" onChange={(e) => ub('bk_email', e.target.value)} /></Field>
            <Field label="ផ្ញើរៀងរាល់">
              <select className="inp" value={bk.bk_freq || 'daily'} onChange={(e) => ub('bk_freq', e.target.value)}>
                <option value="daily">រាល់ថ្ងៃ</option><option value="weekly">រាល់សប្ដាហ៍</option><option value="monthly">រាល់ខែ</option>
              </select>
            </Field>
            {(bk.bk_freq || 'daily') === 'weekly' ? (
              <Field label="ថ្ងៃក្នុងសប្ដាហ៍">
                <select className="inp" value={bk.bk_weekday || '0'} onChange={(e) => ub('bk_weekday', e.target.value)}>
                  {['អាទិត្យ', 'ច័ន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'].map((d, i) => <option key={i} value={i}>{d}</option>)}
                </select>
              </Field>
            ) : null}
            {bk.bk_freq === 'monthly' ? (
              <Field label="ថ្ងៃទីក្នុងខែ">
                <select className="inp" value={bk.bk_monthday || '1'} onChange={(e) => ub('bk_monthday', e.target.value)}>
                  {Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
              </Field>
            ) : null}
            <div className="self-end pb-2 text-sm text-slate-500">⏰ ផ្ញើនៅម៉ោង 00:00 (ពាក់កណ្ដាលអធ្រាត្រ ម៉ោងកម្ពុជា)</div>
          </div>
          <div className="mt-3 rounded-lg border bg-slate-50 p-3">
            <div className="mb-2 flex flex-wrap gap-2 text-sm">
              <button type="button" className={`rounded-lg px-3 py-1 ${(bk.bk_provider || 'resend') === 'resend' ? 'bg-brand text-white' : 'border bg-white'}`} onClick={() => ub('bk_provider', 'resend')}>⚡ ងាយ (Resend — ដាក់ Key តែមួយ)</button>
              <button type="button" className={`rounded-lg px-3 py-1 ${bk.bk_provider === 'smtp' ? 'bg-brand text-white' : 'border bg-white'}`} onClick={() => ub('bk_provider', 'smtp')}>⚙ កម្រិតខ្ពស់ (SMTP / Gmail)</button>
            </div>
            {(bk.bk_provider || 'resend') === 'resend' ? (
              <div>
                <Field label={`Resend API Key${bk.has_key ? ' (មានរួចហើយ — ទុកទទេបើមិនប្ដូរ)' : ''}`}><input type="password" className="inp" value={bkKey} placeholder="re_xxxxxxxx" autoComplete="new-password" onChange={(e) => setBkKey(e.target.value)} /></Field>
                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-slate-600">
                  <li>ចុះឈ្មោះឥតគិតថ្លៃនៅ <b>resend.com</b> (ប្រើ Email ដែលចង់ទទួល Backup)</li>
                  <li>ចូល <b>API Keys → Create API Key</b> រួចចម្លង Key (re_...) មកដាក់ខាងលើ</li>
                  <li>ដាក់ Email ដដែលនោះក្នុងប្រអប់ «Email ទទួល» រួចចុច ផ្ញើសាកល្បង</li>
                </ol>
                <div className="mt-1 text-sm text-slate-500">ចំណាំ៖ គ្មានដែន (domain) ផ្ទាល់ខ្លួន Resend អនុញ្ញាតឲ្យផ្ញើតែទៅ Email ដែលបានចុះឈ្មោះប៉ុណ្ណោះ — គ្រប់គ្រាន់សម្រាប់ Backup។</div>
              </div>
            ) : (
              <div>
                <div className="mb-2 text-sm font-medium">Email សម្រាប់ផ្ញើ (SMTP) — ឧទាហរណ៍ Gmail</div>
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="SMTP Host"><input className="inp" value={bk.smtp_host || ''} placeholder="smtp.gmail.com" onChange={(e) => ub('smtp_host', e.target.value)} /></Field>
                  <Field label="Port"><input className="inp" value={bk.smtp_port || ''} placeholder="587" onChange={(e) => ub('smtp_port', e.target.value)} /></Field>
                  <Field label="ឈ្មោះអ្នកផ្ញើ (From)"><input className="inp" value={bk.smtp_from || ''} placeholder="Phone Shop <you@gmail.com>" onChange={(e) => ub('smtp_from', e.target.value)} /></Field>
                  <Field label="Email / Username"><input className="inp" value={bk.smtp_user || ''} placeholder="you@gmail.com" onChange={(e) => ub('smtp_user', e.target.value)} /></Field>
                  <Field label={`ពាក្យសម្ងាត់ App Password${bk.has_pass ? ' (មានរួចហើយ — ទុកទទេបើមិនប្ដូរ)' : ''}`} className="md:col-span-2"><input type="password" className="inp" value={bkPass} autoComplete="new-password" onChange={(e) => setBkPass(e.target.value)} /></Field>
                </div>
                <div className="mt-2 text-sm text-slate-500">Gmail៖ បើក 2-Step Verification រួចបង្កើត «App Password» (myaccount.google.com/apppasswords) ហើយប្រើវាជាពាក្យសម្ងាត់។</div>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="btn btn-green" onClick={saveBk}>💾 រក្សាទុកការកំណត់ Backup</button>
            <button className="btn btn-blue" disabled={busy === 'bk'} onClick={sendBk}>{busy === 'bk' ? 'កំពុងផ្ញើ...' : '📤 ផ្ញើ Backup សាកល្បងឥឡូវ'}</button>
            {bk.bk_last ? <span className="text-sm text-slate-600">ចុងក្រោយ៖ {bk.bk_last}</span> : null}
          </div>
        </div>
        {Object.entries(LABELS).map(([kind, label]) => (
          <div key={kind} className="card">
            <div className="mb-2 font-head text-sm text-brand-dark">{label}</div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {(lists[kind] || []).map((it) => (
                <span key={it} className="chip bg-slate-100 !py-1 text-sm">
                  {it}
                  <button className="ml-1.5 text-sky-700" title="ប្ដូរឈ្មោះ" onClick={() => { const n = prompt('ឈ្មោះថ្មី', it); if (n && n !== it) listOp(() => api('lists.rename', { kind, old: it, value: n })); }}>✎</button>
                  <button className="ml-1 text-rose-600" title="លុប" onClick={() => { if (confirm(`លុប "${it}" ?`)) listOp(() => api('lists.remove', { kind, value: it })); }}>✕</button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input className="inp" placeholder="បន្ថែមថ្មី..." value={newItem[kind] || ''} onChange={(e) => setNewItem({ ...newItem, [kind]: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { listOp(() => api('lists.add', { kind, value: newItem[kind] })); setNewItem({ ...newItem, [kind]: '' }); } }} />
              <button className="btn btn-green" onClick={() => { listOp(() => api('lists.add', { kind, value: newItem[kind] })); setNewItem({ ...newItem, [kind]: '' }); }}>＋</button>
            </div>
          </div>
        ))}
      </div>
      {busy ? <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50"><div className="rounded-xl bg-white px-8 py-6 text-lg shadow-2xl">⏳ {busy}</div></div> : null}
      {cf ? <Confirm text={cf === 'reset' ? 'លុបទិន្នន័យគម្រូ / ទិន្នន័យទាំងអស់ក្នុងប្រព័ន្ធ? មិនអាចត្រឡប់វិញបានទេ!' : 'ទាញទិន្នន័យគម្រូ? ទិន្នន័យដែលមានស្រាប់នឹងត្រូវជំនួស!'} onNo={() => setCf('')} onYes={async () => {
        const c = cf; setCf('');
        if (c === 'reset') {
          if (await act(() => api('data.reset', {}), 'បានលុបទិន្នន័យទាំងអស់ — ប្រព័ន្ធទទេ')) { reload(); reloadLists(); router.refresh(); }
        } else {
          setBusy('កំពុងទាញទិន្នន័យគម្រូ 1/6 ...');
          try {
            for (let i = 1; i <= 6; i++) { setBusy(`កំពុងទាញទិន្នន័យគម្រូ ${i}/6 ...`); await api('data.sample', { step: i }); }
            const n: any[] = await api('products.list', {});
            toast(`បានបញ្ចូលទិន្នន័យគម្រូ (${n.length} មុខទំនិញ) — សូមមើលក្នុង ស្ដុក ទិញលក់ ...`);
            reload(); reloadLists(); router.refresh();
          } catch (e: any) { toast('ទាញទិន្នន័យគម្រូមិនបាន៖ ' + (e.message || e), 'err'); }
          setBusy('');
        }
      }} /> : null}
    </div>
  );
}
