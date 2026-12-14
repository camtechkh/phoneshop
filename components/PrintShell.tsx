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
export function PrintBar() {
  return (
    <div className="no-print mb-3 flex justify-end gap-2">
      <button className="btn btn-blue" onClick={() => window.print()}>🖨 បោះពុម្ព / រក្សាទុក PDF</button>
      <button className="btn btn-light" onClick={() => window.close()}>បិទ</button>
    </div>
  );
}
export const HC = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' } as React.CSSProperties;
export function PageBox({ size, children, width }: { size: string; children: ReactNode; width: string }) {
  return (
    <div className="mx-auto bg-white p-4 text-black" style={{ maxWidth: width }}>
      <style>{`@page { size: ${size}; margin: 10mm; } body{background:#fff}`}</style>
      {children}
    </div>
  );
}
