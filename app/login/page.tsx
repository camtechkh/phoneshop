'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

export default function Login() {
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await api('auth.login', { username: u, password: p }); router.replace('/'); router.refresh(); }
    catch (x: any) { setErr(x.message); setP(''); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#143a5a] to-[#1d4f7a] p-4">
      <form onSubmit={go} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-1 text-center text-4xl">📱</div>
        <h1 className="font-head mb-1 text-center text-xl text-brand-dark">ប្រព័ន្ធគ្រប់គ្រងហាងលក់ទូរស័ព្ទ</h1>
        <p className="mb-4 text-center text-slate-500">សូមចូលប្រើដោយគណនីរបស់អ្នក</p>
        <label className="lbl">ឈ្មោះអ្នកប្រើ</label>
        <input autoFocus autoComplete="username" className="inp mb-3" value={u} onChange={(e) => setU(e.target.value)} placeholder="admin" />
        <label className="lbl">ពាក្យសម្ងាត់</label>
        <div className="relative mb-3">
          <input type={show ? 'text' : 'password'} autoComplete="current-password" className="inp pr-12" value={p} onChange={(e) => setP(e.target.value)} placeholder="••••••" />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-slate-500">{show ? 'លាក់' : 'មើល'}</button>
        </div>
        {err ? <div className="mb-3 rounded-lg bg-rose-50 p-2 text-center text-rose-700">{err}</div> : null}
        <button disabled={busy || !u || !p} className="btn btn-blue w-full !py-2.5">ចូលប្រើ</button>
        <div className="mt-3 text-center"><Link href="/forgot" className="text-sky-700 underline">ភ្លេចពាក្យសម្ងាត់?</Link></div>
        <div className="mt-3 rounded-lg bg-slate-50 p-2 text-center text-sm text-slate-500">លើកដំបូង៖ ឈ្មោះ <b>admin</b> · ពាក្យសម្ងាត់ <b>admin</b></div>
      </form>
    </div>
  );
}
