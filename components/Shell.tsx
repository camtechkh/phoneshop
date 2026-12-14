'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api, useData } from '@/lib/client';
import { Toasts } from './ui';

type Settings = Record<string, string>;
const Ctx = createContext<{ s: Settings; reload: () => void; lists: Record<string, string[]>; reloadLists: () => void }>({ s: {}, reload: () => {}, lists: {}, reloadLists: () => {} });
export const useSettings = () => useContext(Ctx);

const NAV: { g: string; icon: string; items: { href: string; label: string; icon: string }[] }[] = [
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
  { g: 'ការកំណត់', icon: '⚙', items: [{ href: '/staff', label: 'បុគ្គលិក', icon: '🧑' }, { href: '/settings', label: 'ការកំណត់', icon: '⚙' }] },
];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { data: s, reload } = useData<Settings>('settings.get', {});
  const { data: lists, reload: reloadLists } = useData<Record<string, string[]>>('lists.get', {});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [side, setSide] = useState(false);
  useEffect(() => { try { const z = localStorage.getItem('ps_size'); if (z) document.documentElement.style.fontSize = z + 'px'; } catch { /* */ } }, []);
  const [now, setNow] = useState('');
  useEffect(() => {
    const t = () => setNow(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(',', ''));
    t(); const i = setInterval(t, 1000); return () => clearInterval(i);
  }, []);
  useEffect(() => {
    const g = NAV.find((n) => n.items.some((i) => path === i.href || (i.href !== '/' && path.startsWith(i.href + '/'))));
    if (g) setOpen((o) => ({ ...o, [g.g]: true }));
    setSide(false);
  }, [path]);
  const active = (h: string) => path === h;
  const logout = async () => { await api('auth.logout'); router.push('/login'); router.refresh(); };
  return (
    <Ctx.Provider value={{ s: s || {}, reload, lists: lists || {}, reloadLists }}>
      <div className="flex min-h-screen">
        {side ? <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSide(false)} /> : null}
        <aside className={`fixed inset-y-0 left-0 z-40 w-60 overflow-y-auto bg-[#1b3f63] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 no-print ${side ? 'translate-x-0' : '-translate-x-full'}`}>
          <Link href="/" className="block border-b border-white/10 px-4 py-3">
            <div className="font-moul text-sm leading-relaxed">📱 {s?.shop_name || 'Phone Shop'}</div>
          </Link>
          <nav className="p-2 text-sm">
            <Link href="/" className={`mb-1 flex items-center gap-2 rounded-lg px-3 py-2 ${active('/') ? 'bg-sky-500 text-white' : 'hover:bg-white/10'}`}>⌂ ផ្ទាំងគ្រប់គ្រង</Link>
            {NAV.map((n) => (
              <div key={n.g} className="mb-1">
                <button onClick={() => setOpen((o) => ({ ...o, [n.g]: !o[n.g] }))} className="flex w-full items-center justify-between rounded-lg px-3 py-2 font-medium hover:bg-white/10">
                  <span>{n.icon} {n.g}</span><span className="text-sm opacity-70">{open[n.g] ? '▼' : '►'}</span>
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
            {s?.has_pin === '1' ? <button onClick={logout} className="mt-2 w-full rounded-lg bg-rose-700 px-3 py-2 text-left hover:bg-rose-800">⏻ ចាកចេញ</button> : null}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-brand px-3 py-2 text-white shadow no-print">
            <div className="flex items-center gap-2">
              <button className="rounded px-2 py-0.5 text-xl lg:hidden" onClick={() => setSide(true)} aria-label="menu">☰</button>
              <div className="font-moul text-sm sm:text-base">{s?.shop_name || ''}</div>
            </div>
            <div className="text-sm tabular-nums sm:text-sm">{now}</div>
          </header>
          <main className="p-3 sm:p-4">{children}</main>
        </div>
      </div>
      <Toasts />
    </Ctx.Provider>
  );
}
