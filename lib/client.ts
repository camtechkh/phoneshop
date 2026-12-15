'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export async function api<T = any>(action: string, arg?: any): Promise<T> {
  const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, arg }) });
  let j: any = {};
  try { j = await r.json(); } catch { /* ignore */ }
  if (!r.ok) {
    if (r.status === 401 && j.code === 401 && typeof location !== 'undefined') location.href = '/login';
    throw new Error(j.error || 'មានបញ្ហា');
  }
  return j.data as T;
}

type Toast = { id: number; msg: string; kind: 'ok' | 'err' };
const listeners = new Set<(t: Toast) => void>();
let tid = 1;
export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  listeners.forEach((l) => l({ id: tid++, msg, kind }));
}
export function useToasts() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    const l = (t: Toast) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((y) => y.id !== t.id)), t.kind === 'err' ? 6000 : 2800);
    };
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return items;
}

export function useData<T = any>(action: string | null, arg?: any, initial?: T) {
  const [data, setData] = useState<T | undefined>(initial);
  const [loading, setLoading] = useState(!!action);
  const [error, setError] = useState('');
  const key = JSON.stringify([action, arg]);
  const seq = useRef(0);
  const run = useCallback(async () => {
    if (!action) return;
    const my = ++seq.current;
    setLoading(true);
    try {
      const d = await api<T>(action, arg);
      if (my === seq.current) { setData(d); setError(''); }
    } catch (e: any) {
      if (my === seq.current) setError(e.message);
    } finally {
      if (my === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { run(); }, [run]);
  return { data, loading, error, reload: run, setData };
}

export async function act(fn: () => Promise<any>, okMsg?: string): Promise<boolean> {
  try {
    await fn();
    if (okMsg) toast(okMsg);
    return true;
  } catch (e: any) {
    toast(e.message || 'មានបញ្ហា', 'err');
    return false;
  }
}

export function printTable(opts: { title: string; sub?: string; cols: string[]; rows: (string | number)[][]; align?: ('l' | 'r' | 'c')[]; foot?: (string | number)[]; paper?: 'A4' | 'A5'; landscape?: boolean; sections?: { title: string; rows: (string | number)[][]; foot?: (string | number)[] }[]; grand?: (string | number)[] }) {
  sessionStorage.setItem('ps_print_table', JSON.stringify(opts));
  window.open('/print/table', '_blank');
}

export async function exportXlsx(name: string, cols: string[], rows: (string | number)[][], foot?: (string | number)[]) {
  const XLSX = await import('xlsx');
  const aoa: any[][] = [cols, ...rows];
  if (foot) aoa.push(foot);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = cols.map((c, i) => {
    let w = String(c).length * 1.6;
    for (const r of rows.slice(0, 200)) w = Math.max(w, String(r[i] ?? '').length * 1.3);
    return { wch: Math.min(48, Math.max(9, Math.ceil(w))) };
  });
  ws['!freeze'] = { xSplit: 0, ySplit: 1 } as any;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 28).replace(/[\\/?*[\]:]/g, ' ') || 'Sheet1');
  XLSX.writeFile(wb, `${name}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function bulkDelete<T>(rows: T[], action: string, arg: (r: T) => any, reload: () => void) {
  let ok = 0, fail = 0, last = '';
  for (const r of rows) {
    try { await api(action, arg(r)); ok++; } catch (e: any) { fail++; last = e.message; }
  }
  reload();
  if (fail) toast(`លុបបាន ${ok} · បរាជ័យ ${fail}${last ? ' (' + last + ')' : ''}`, 'err');
  else toast(`បានលុប ${ok} កំណត់ត្រា`);
}
