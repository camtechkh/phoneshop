'use client';
import { ReactNode, useEffect, useState } from 'react';
import { api } from '@/lib/client';

export function usePrintReady(ready: boolean) {
  useEffect(() => { if (ready) { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); } }, [ready]);
}
export function useShop() {
  const [s, setS] = useState<Record<string, string>>({});
  useEffect(() => { api('settings.get', {}).then(setS).catch(() => {}); }, []);
  return s;
}
// ជ្រើសក្រដាស A4 / A5 (ចងចាំក្នុង browser តាមប្រភេទឯកសារ)
export type Paper = 'A4' | 'A5';
export function usePaper(k = 'doc', def: Paper = 'A4'): [Paper, (p: Paper) => void] {
  const [paper, set] = useState<Paper>(def);
  useEffect(() => {
    const read = () => { try { const v = localStorage.getItem('ps_paper_' + k); if (v === 'A4' || v === 'A5') set(v); } catch { /* */ } };
    read();
    window.addEventListener('ps_paper', read);
    return () => window.removeEventListener('ps_paper', read);
  }, [k]);
  const change = (p: Paper) => { try { localStorage.setItem('ps_paper_' + k, p); } catch { /* */ } set(p); window.dispatchEvent(new Event('ps_paper')); };
  return [paper, change];
}
export function PaperSelect({ k = 'doc', def = 'A4' }: { k?: string; def?: Paper }) {
  const [paper, setPaper] = usePaper(k, def);
  return (
    <select className="inp !w-auto" value={paper} onChange={(e) => setPaper(e.target.value as Paper)} title="ក្រដាស">
      <option value="A4">ក្រដាស A4</option><option value="A5">ក្រដាស A5</option>
    </select>
  );
}
export function PrintBar({ k = 'doc', def = 'A4' }: { k?: string; def?: Paper }) {
  return (
    <div className="no-print mb-3 flex justify-end gap-2">
      <PaperSelect k={k} def={def} />
      <button className="btn btn-blue" onClick={() => window.print()}>🖨 បោះពុម្ព / រក្សាទុក PDF</button>
      <button className="btn btn-light" onClick={() => window.close()}>បិទ</button>
    </div>
  );
}
export const HC = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' } as React.CSSProperties;
export function PageBox({ size, children, width, k = 'doc' }: { size: string; children: ReactNode; width: string; k?: string }) {
  const [paper] = usePaper(k, size === 'A5' ? 'A5' : 'A4');
  const a5 = paper === 'A5';
  void width;
  return (
    <div className="mx-auto bg-white p-4 text-black" style={{ maxWidth: a5 ? '148mm' : '210mm', ...(a5 && k !== 'inv' ? ({ zoom: 0.78 } as React.CSSProperties) : {}) }}>
      <style>{`@page { size: ${paper}; margin: ${a5 ? 8 : 10}mm; } body{background:#fff}`}</style>
      {children}
    </div>
  );
}
