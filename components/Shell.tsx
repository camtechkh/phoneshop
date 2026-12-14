'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, memo, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, toast, useData } from '@/lib/client';
import { Modal, Field, Toasts } from './ui';
import { pathModule, roleLabel } from '@/lib/perm';
import type { SessionUser } from '@/lib/auth';

type Settings = Record<string, string>;
const Ctx = createContext<{ s: Settings; reload: () => void; lists: Record<string, string[]>; reloadLists: () => void; me: SessionUser | null; can: (m: string) => boolean }>({ s: {}, reload: () => {}, lists: {}, reloadLists: () => {}, me: null, can: () => true });
export const useSettings = () => useContext(Ctx);

type NavItem = { href: string; label: string; icon: string };
const NAV: { g: string; icon: string; items: NavItem[] }[] = [
  { g: 'ទិញលក់', icon: '🛒', items: [
    { href: '/sales/new', label: 'លក់ (POS)', icon: '🧾' }, { href: '/sales', label: 'ប្រវត្តិលក់', icon: '📄' },
    { href: '/buys/new', label: 'ទិញចូល', icon: '📥' }, { href: '/buys', label: 'ប្រវត្តិទិញចូល', icon: '📑' },
    { href: '/suppliers', label: 'អ្នកផ្គត់ផ្គង់', icon: '🏭' }, { href: '/customers', label: 'អតិថិជន', icon: '👥' },
    { href: '/history/customers', label: 'ប្រវត្តិអតិថិជន', icon: '☺' }, { href: '/history/sellers', label: 'ប្រវត្តិអ្នកលក់', icon: '☻' },
  ] },
  { g: 'ស្ដុក', icon: '📦', items: [
    { href: '/products', label: 'មុខទំនិញ', icon: '📱' }, { href: '/stock', label: 'ស្ដុកបច្ចុប្បន្ន', icon: '▤' },
    { href: '/devices', label: 'IMEI / Serial', icon: '🔢' }, { href: '/stockout', label: 'កាត់ស្ដុក', icon: '↗' },
  ] },
  { g: 'ទូទាត់', icon: '💳', items: [{ href: '/debts', label: 'ជំពាក់', icon: '⚖' }, { href: '/payments', label: 'ប្រវត្តិការបង់ប្រាក់', icon: '$' }] },
  { g: 'បង់រំលោះ', icon: '🗓', items: [
    { href: '/contracts', label: 'កិច្ចសន្យា', icon: '📝' }, { href: '/schedule', label: 'តារាងបង់ប្រចាំខែ', icon: '▦' }, { href: '/collect', label: 'តាមទារប្រាក់', icon: '☎' },
  ] },
  { g: 'ជួសជុល', icon: '🛠', items: [{ href: '/repairs', label: 'ជួសជុលទូរស័ព្ទ', icon: '🛠' }] },
  { g: 'ចំណូលចំណាយ', icon: '💰', items: [{ href: '/income', label: 'ចំណូល', icon: '▲' }, { href: '/expense', label: 'ចំណាយ', icon: '▼' }] },
  { g: 'របាយការណ៍', icon: '📊', items: [{ href: '/reports', label: 'របាយការណ៍', icon: '📈' }, { href: '/closing', label: 'បិទបញ្ជី', icon: '☑' }] },
  { g: 'ការកំណត់', icon: '⚙', items: [{ href: '/staff', label: 'បុគ្គលិក', icon: '🧑' }, { href: '/users', label: 'អ្នកប្រើ & សិទ្ធិ', icon: '🔑' }, { href: '/settings', label: 'ការកំណត់', icon: '⚙' }] },
];

const Clock = memo(function Clock() {
  const [now, setNow] = useState('');
  useEffect(() => {
    const t = () => setNow(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ''));
    t(); const i = setInterval(t, 20000); return () => clearInterval(i);
  }, []);
  return <div className="hidden text-sm tabular-nums sm:block">{now}</div>;
});

function PasswordModal({ user, onClose }: { user: SessionUser; onClose: () => void }) {
  const router = useRouter();
  const [pw, setPw] = useState({ old: '', a: '', b: '' });
  return (
    <Modal title="ប្ដូរពាក្យសម្ងាត់" onClose={onClose} footer={<><button className="btn btn-light" onClick={onClose}>បោះបង់</button><button className="btn btn-green" onClick={async () => {
      if (pw.a !== pw.b) return toast('ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នា', 'err');
      try { await api('auth.changePassword', { old: pw.old, password: pw.a }); toast('បានប្ដូរពាក្យសម្ងាត់'); onClose(); router.refresh(); } catch (e: any) { toast(e.message, 'err'); }
    }}>រក្សាទុក</button></>}>
      <div className="mb-2 text-slate-600">គណនី៖ <b>{user.username}</b> ({user.name})</div>
      <div className="space-y-3">
        <Field label="ពាក្យសម្ងាត់ចាស់"><input type="password" autoFocus autoComplete="current-password" className="inp" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} /></Field>
        <Field label="ពាក្យសម្ងាត់ថ្មី (យ៉ាងតិច ៤ តួ)"><input type="password" autoComplete="new-password" className="inp" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></Field>
        <Field label="វាយម្ដងទៀត"><input type="password" autoComplete="new-password" className="inp" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 opacity-70 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}><path d="M9 6l6 6-6 6" /></svg>
  );
}

export default function Shell({ children, user }: { children: ReactNode; user: SessionUser }) {
  const path = usePathname();
  const router = useRouter();
  const { data: boot, reload: reloadBoot } = useData<{ settings: Settings; lists: Record<string, string[]> }>('app.boot', {});
  const s = boot?.settings;
  const lists = boot?.lists;
  const reload = reloadBoot;
  const reloadLists = reloadBoot;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [side, setSide] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const can = (m: string) => user.perms.includes(m);
  const nav = NAV.map((n) => ({ ...n, items: n.items.filter((i) => can(pathModule(i.href) || 'dashboard')) })).filter((n) => n.items.length);
  const ctx = useMemo(() => ({ s: s || {}, reload, lists: lists || {}, reloadLists, me: user, can }), [s, lists, reload, user]); // eslint-disable-line react-hooks/exhaustive-deps
  const mod = pathModule(path);
  const denied = !!mod && !can(mod);
  useEffect(() => { try { const z = localStorage.getItem('ps_size'); if (z) document.documentElement.style.fontSize = z + 'px'; } catch { /* */ } }, []);
  useEffect(() => {
    const g = nav.find((n) => n.items.some((i) => path === i.href || (i.href !== '/' && path.startsWith(i.href + '/'))));
    if (g) setOpen((o) => ({ ...o, [g.g]: true }));
    setSide(false);
  }, [path]);
  const active = (h: string) => path === h;
  const logout = async () => { await api('auth.logout'); router.push('/login'); router.refresh(); };
  return (
    <Ctx.Provider value={ctx}>
      <div className="flex min-h-screen">
        {side ? <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSide(false)} /> : null}
        <aside className={`fixed inset-y-0 left-0 z-40 w-60 overflow-y-auto bg-[#1b3f63] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 no-print ${side ? 'translate-x-0' : '-translate-x-full'}`}>
          <Link href="/" className="block border-b border-white/10 px-4 py-3">
            <div className="font-head text-sm leading-relaxed">📱 {s?.shop_name || 'Phone Shop'}</div>
          </Link>
          <nav className="p-2 text-sm">
            {can('dashboard') ? <Link href="/" className={`mb-1 flex items-center gap-2.5 rounded-lg px-3 py-2 ${active('/') ? 'bg-sky-500 text-white' : 'hover:bg-white/10'}`}><span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/10">⌂</span>ផ្ទាំងគ្រប់គ្រង</Link> : null}
            {nav.map((n) => (
              <div key={n.g} className="mb-1">
                <button onClick={() => setOpen((o) => ({ ...o, [n.g]: !o[n.g] }))} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 font-medium hover:bg-white/10 ${open[n.g] ? 'bg-white/5' : ''}`}>
                  <span className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/10 text-base">{n.icon}</span>{n.g}</span><Chevron open={!!open[n.g]} />
                </button>
                {open[n.g] ? (
                  <div className="ml-3 border-l border-white/15 pl-2">
                    {n.items.map((i) => (
                      <Link key={i.href} href={i.href} className={`my-0.5 flex items-center gap-2 rounded-lg px-3 py-1.5 ${active(i.href) ? 'bg-sky-500 text-white' : 'text-white/90 hover:bg-white/10'}`}>
                        <span className="w-4 text-center text-sm">{i.icon}</span>{i.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            <button onClick={logout} className="mt-3 flex w-full items-center gap-2.5 rounded-lg bg-rose-700/90 px-3 py-2 text-left hover:bg-rose-700"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15">⏻</span>ចាកចេញ</button>
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-brand px-3 py-2 text-white shadow no-print">
            <div className="flex items-center gap-2">
              <button className="rounded px-2 py-0.5 text-xl lg:hidden" onClick={() => setSide(true)} aria-label="menu">☰</button>
              <div className="font-head text-sm sm:text-base">{s?.shop_name || ''}</div>
            </div>
            <div className="flex items-center gap-3">
              <Clock />
              <button onClick={() => setPwOpen(true)} className="rounded-lg bg-white/15 px-3 py-1 text-left text-sm leading-tight hover:bg-white/25" title="ប្ដូរពាក្យសម្ងាត់">
                <div className="font-medium">👤 {user.name}</div><div className="text-[0.7rem] opacity-80">{roleLabel(user.role)}</div>
              </button>
            </div>
          </header>
          <main className="p-3 sm:p-4">
            {user.must_change ? <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 no-print"><span>⚠ អ្នកកំពុងប្រើពាក្យសម្ងាត់លំនាំដើម សូមប្ដូរជាថ្មីដើម្បីសុវត្ថិភាព</span><button className="btn btn-orange" onClick={() => setPwOpen(true)}>ប្ដូរឥឡូវ</button></div> : null}
            {denied ? (
              <div className="mx-auto mt-10 max-w-md rounded-2xl bg-white p-8 text-center shadow">
                <div className="text-5xl">🔒</div><h1 className="mt-2 text-lg text-rose-700">អ្នកគ្មានសិទ្ធិចូលទំព័រនេះទេ</h1>
                <p className="mt-1 text-slate-500">សូមទាក់ទងអ្នកគ្រប់គ្រងប្រព័ន្ធ</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">{nav.flatMap((n) => n.items).slice(0, 4).map((i) => <Link key={i.href} href={i.href} className="btn btn-blue">{i.icon} {i.label}</Link>)}</div>
              </div>
            ) : children}
          </main>
        </div>
      </div>
      {pwOpen ? <PasswordModal user={user} onClose={() => setPwOpen(false)} /> : null}
      <Toasts />
    </Ctx.Provider>
  );
}
