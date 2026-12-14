'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client';

export default function Forgot() {
  const [v, setV] = useState({ key: '', username: 'admin', password: '', password2: '' });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.password !== v.password2) return setMsg({ ok: false, t: 'ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នា' });
    setBusy(true); setMsg(null);
    try { await api('auth.forgot', { key: v.key, username: v.username, password: v.password }); setMsg({ ok: true, t: 'បានកំណត់ពាក្យសម្ងាត់ថ្មីរួចរាល់ — សូមចូលប្រើឥឡូវ' }); }
    catch (x: any) { setMsg({ ok: false, t: x.message }); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#143a5a] to-[#1d4f7a] p-4">
      <form onSubmit={go} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h1 className="font-head mb-1 text-center text-xl text-brand-dark">ភ្លេចពាក្យសម្ងាត់ (Reset)</h1>
        <p className="mb-3 text-center text-sm text-slate-500">ត្រូវការ <b>កូដសង្គ្រោះ (ADMIN_RESET_KEY)</b> ដែលម្ចាស់ប្រព័ន្ធបានកំណត់ក្នុង Environment Variables នៅ Vercel</p>
        <div className="space-y-3">
          <div><label className="lbl">កូដសង្គ្រោះ ADMIN_RESET_KEY</label><input type="password" className="inp" value={v.key} onChange={(e) => setV({ ...v, key: e.target.value })} /></div>
          <div><label className="lbl">ឈ្មោះអ្នកប្រើដែលត្រូវ Reset</label><input className="inp" value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} /></div>
          <div><label className="lbl">ពាក្យសម្ងាត់ថ្មី</label><input type="password" className="inp" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} /></div>
          <div><label className="lbl">វាយពាក្យសម្ងាត់ថ្មីម្ដងទៀត</label><input type="password" className="inp" value={v.password2} onChange={(e) => setV({ ...v, password2: e.target.value })} /></div>
        </div>
        {msg ? <div className={`mt-3 rounded-lg p-2 text-center ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{msg.t}</div> : null}
        <button disabled={busy || !v.key || !v.password} className="btn btn-orange mt-3 w-full !py-2.5">កំណត់ពាក្យសម្ងាត់ថ្មី</button>
        <div className="mt-3 text-center"><Link href="/login" className="text-sky-700 underline">‹ ត្រឡប់ទៅចូលប្រើ</Link></div>
        <div className="mt-3 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">របៀបកំណត់កូដ៖ Vercel → Project → Settings → Environment Variables → បន្ថែម <b>ADMIN_RESET_KEY</b> = កូដសម្ងាត់របស់អ្នក → Redeploy។</div>
      </form>
    </div>
  );
}
