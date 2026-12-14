'use client';
// Hooks សំខាន់ៗសម្រាប់ប្រើក្នុងប្រព័ន្ធទាំងមូល
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, toast } from '@/lib/client';
import { useSettings } from '@/components/Shell';

/** useDebounce — ពន្យារតម្លៃ (ស្វែងរក) កុំឲ្យ filter រាល់តួអក្សរ */
export function useDebounce<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** useLocalStorage — រក្សាតម្លៃក្នុង browser (ទំហំអក្សរ ។ល។) */
export function useLocalStorage<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(init);
  useEffect(() => { try { const s = localStorage.getItem(key); if (s != null) setV(JSON.parse(s)); } catch { /* */ } }, [key]);
  const set = useCallback((n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* */ } }, [key]);
  return [v, set];
}

/** useCan — ពិនិត្យសិទ្ធិអ្នកប្រើ: const can = useCan(); can('sales') */
export function useCan() { return useSettings().can; }
/** useMe — អ្នកប្រើបច្ចុប្បន្ន */
export function useMe() { return useSettings().me; }

/** useAction — ហៅ RPC មួយ មាន busy (ការពារចុចពីរដង) + toast ជោគជ័យ/បរាជ័យ
 *  const [save, busy] = useAction('products.save', 'បានរក្សាទុក');  await save(data) */
export function useAction<A = any, R = any>(action: string, okMsg?: string): [(arg?: A) => Promise<R | undefined>, boolean] {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = useCallback(async (arg?: A) => {
    if (lock.current) return undefined;
    lock.current = true; setBusy(true);
    try { const r = await api<R>(action, arg); if (okMsg) toast(okMsg); return r; }
    catch (e: any) { toast(e.message || 'មានបញ្ហា', 'err'); return undefined; }
    finally { lock.current = false; setBusy(false); }
  }, [action, okMsg]);
  return [run, busy];
}

/** useSelection — ធីករើសជួរក្នុងតារាង (លុបច្រើន) */
export function useSelection<T>(rows: T[], keyOf: (r: T) => string | number) {
  const [sel, setSel] = useState<Set<string | number>>(new Set());
  const keys = useMemo(() => rows.map(keyOf), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSel((s) => new Set([...s].filter((k) => keys.includes(k)))); }, [keys]);
  const toggle = useCallback((k: string | number) => setSel((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }), []);
  const all = keys.length > 0 && keys.every((k) => sel.has(k));
  const toggleAll = useCallback(() => setSel(all ? new Set() : new Set(keys)), [all, keys]);
  const clear = useCallback(() => setSel(new Set()), []);
  return { selected: rows.filter((r) => sel.has(keyOf(r))), sel, toggle, toggleAll, all, clear, count: sel.size };
}

/** useDisclosure — បើក/បិទ modal */
export function useDisclosure(init = false) {
  const [open, setOpen] = useState(init);
  return { open, show: useCallback(() => setOpen(true), []), hide: useCallback(() => setOpen(false), []), toggle: useCallback(() => setOpen((o) => !o), []) };
}

/** useMoney — ទ្រង់ទ្រាយលុយតាម settings (ដុល្លារ/រៀល) */
export function useMoney() {
  const { s } = useSettings();
  const rate = Number(s?.rate) || 4100;
  return useMemo(() => ({
    rate,
    usd: (n: number) => '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    khr: (n: number) => Math.round(Number(n) || 0).toLocaleString('en-US') + ' ៛',
    toKhr: (usd: number) => Math.round((Number(usd) || 0) * rate),
  }), [rate]);
}

/** useOnline — ស្ថានភាពអ៊ីនធឺណិត */
export function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(navigator.onLine);
    const a = () => setOn(true), b = () => setOn(false);
    window.addEventListener('online', a); window.addEventListener('offline', b);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b); };
  }, []);
  return on;
}
