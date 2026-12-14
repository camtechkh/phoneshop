'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

export default function Login() {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  useEffect(() => {
    api('auth.status').then((s: any) => { if (!s.needPin || s.authed) router.replace('/'); }).catch(() => {});
  }, [router]);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await api('auth.login', { pin }); router.replace('/'); router.refresh(); }
    catch (x: any) { setErr(x.message); setPin(''); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#143a5a] to-[#1d4f7a] p-4">
      <form onSubmit={go} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-1 text-center text-4xl">📱</div>
        <h1 className="font-moul mb-1 text-center text-lg text-brand-dark">ប្រព័ន្ធគ្រប់គ្រងហាងលក់ទូរស័ព្ទ</h1>
        <p className="mb-4 text-center text-sm text-slate-500">សូមបញ្ចូលលេខ PIN ដើម្បីចូលប្រើ</p>
        <input autoFocus type="password" inputMode="numeric" className="inp mb-3 text-center text-2xl tracking-[.5em]" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="••••" />
        {err ? <div className="mb-3 rounded-lg bg-rose-50 p-2 text-center text-sm text-rose-700">{err}</div> : null}
        <button disabled={busy || !pin} className="btn btn-blue w-full !py-2.5 text-base">ចូលប្រើ</button>
      </form>
    </div>
  );
}
