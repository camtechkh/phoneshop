'use client';
import { ReactNode, useMemo, useRef, useState } from 'react';
import { exportXlsx, printTable, toast } from '@/lib/client';
import { Empty, Confirm } from './ui';

export type Col<T> = {
  key: string;
  label: string;
  align?: 'l' | 'r' | 'c';
  w?: number;
  render?: (r: T, i: number) => ReactNode;
  text?: (r: T) => string | number; // export / print value
  sum?: boolean; // show total
  fmt?: (n: number) => string;
  noExport?: boolean;
};

export function DataTable<T extends Record<string, any>>({
  cols, rows, title, sub, actions, onRowClick, pageSize = 50, exportName, paper, landscape, rowClass, loading, emptyText, bulk,
}: {
  cols: Col<T>[]; rows: T[]; title: string; sub?: string; actions?: (r: T) => ReactNode; onRowClick?: (r: T) => void; pageSize?: number;
  exportName?: string; paper?: 'A4' | 'A5'; landscape?: boolean; rowClass?: (r: T) => string; loading?: boolean; emptyText?: string;
  bulk?: { key: (r: T) => string | number; run: (rows: T[]) => Promise<void>; can?: (r: T) => boolean };
}) {
  const [sel, setSel] = useState<Set<string | number>>(new Set());
  const [askDel, setAskDel] = useState(false);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ k: string; d: 1 | -1 } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const c = cols.find((x) => x.key === sort.k);
    const val = (r: T) => (c?.text ? c.text(r) : r[sort.k]);
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * sort.d;
      return String(x ?? '').localeCompare(String(y ?? '')) * sort.d;
    });
  }, [rows, sort, cols]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const view = sorted.slice(cur * pageSize, (cur + 1) * pageSize);
  const selectable = bulk ? view.filter((r) => !bulk.can || bulk.can(r)) : [];
  const allSel = selectable.length > 0 && selectable.every((r) => sel.has(bulk!.key(r)));
  const toggleAll = () => setSel((o) => { const n = new Set(o); if (allSel) selectable.forEach((r) => n.delete(bulk!.key(r))); else selectable.forEach((r) => n.add(bulk!.key(r))); return n; });
  const toggle = (r: T) => setSel((o) => { const n = new Set(o); const k = bulk!.key(r); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const chosen = bulk ? rows.filter((r) => sel.has(bulk.key(r))) : [];
  const ec = cols.filter((c) => !c.noExport);
  const cell = (c: Col<T>, r: T) => (c.text ? c.text(r) : r[c.key] ?? '');
  const sums = ec.map((c) => (c.sum ? rows.reduce((s, r) => s + (Number(cell(c, r)) || 0), 0) : null));
  const hasSum = sums.some((s) => s !== null);
  const footVals = hasSum ? ec.map((c, i) => (i === 0 && sums[i] === null ? 'សរុប' : sums[i] !== null ? (c.fmt ? c.fmt(sums[i] as number) : Math.round((sums[i] as number) * 100) / 100) : '')) : undefined;
  const matrix = () => rows.map((r) => ec.map((c) => cell(c, r)));
  const doPrint = () => {
    if (!rows.length) return toast('មិនមានទិន្នន័យ', 'err');
    printTable({
      title, sub, cols: ec.map((c) => c.label), rows: rows.map((r) => ec.map((c) => { const v = cell(c, r); return typeof v === 'number' && c.fmt ? c.fmt(v) : v; })),
      align: ec.map((c) => c.align || 'l'), foot: footVals as any, paper, landscape: landscape ?? ec.length > 6,
    });
  };
  const doXlsx = async () => {
    if (!rows.length) return toast('មិនមានទិន្នន័យ', 'err');
    await exportXlsx(exportName || title, ec.map((c) => c.label), matrix() as any, footVals as any);
  };
  const doImg = async () => {
    if (!box.current) return;
    const { toPng } = await import('html-to-image');
    const url = await toPng(box.current, { backgroundColor: '#fff', pixelRatio: 2 });
    const a = document.createElement('a');
    a.href = url; a.download = `${exportName || title}.png`; a.click();
  };
  return (
    <div className="card p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 no-print">
        <div className="text-sm text-slate-600">ចំនួន <b>{rows.length}</b> ជួរ{sub ? <span className="ml-2 text-slate-400">{sub}</span> : null}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {bulk && chosen.length ? (
            <>
              <span className="rounded-lg bg-rose-50 px-2 py-1 text-sm text-rose-700">បានជ្រើស <b>{chosen.length}</b></span>
              <button className="btn btn-red !py-1" onClick={() => setAskDel(true)}>🗑 លុបដែលបានជ្រើស</button>
              <button className="btn btn-light !py-1" onClick={() => setSel(new Set())}>បោះបង់ការជ្រើស</button>
            </>
          ) : null}
          <button className="btn btn-orange !py-1" onClick={doPrint}>🖨 បោះពុម្ព / PDF</button>
          <button className="btn btn-green !py-1" onClick={doXlsx}>📗 Excel</button>
          <button className="btn btn-blue !py-1" onClick={doImg}>🖼 រូបភាព</button>
        </div>
      </div>
      <div ref={box} className="overflow-x-auto bg-white">
        <table className="w-full min-w-max border-collapse">
          <thead>
            <tr>
              {bulk ? <th className="th no-print w-10 !px-2 text-center"><input type="checkbox" className="h-4 w-4 cursor-pointer" checked={allSel} onChange={toggleAll} title="ជ្រើសទាំងអស់ក្នុងទំព័រនេះ" /></th> : null}
              {cols.map((c) => (
                <th key={c.key} className={`th ${c.align === 'r' ? '!text-right' : c.align === 'c' ? '!text-center' : ''} cursor-pointer select-none`} style={c.w ? { minWidth: c.w } : undefined}
                  onClick={() => setSort((s) => (s?.k === c.key ? (s.d === 1 ? { k: c.key, d: -1 } : null) : { k: c.key, d: 1 }))}>
                  {c.label}{sort?.k === c.key ? (sort.d === 1 ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
              {actions ? <th className="th no-print">សកម្មភាព</th> : null}
            </tr>
          </thead>
          <tbody>
            {view.map((r, i) => (
              <tr key={i} className={`${onRowClick ? 'cursor-pointer' : ''} hover:bg-sky-50 ${rowClass ? rowClass(r) : i % 2 ? 'bg-slate-50/60' : ''}`} onClick={() => onRowClick?.(r)}>
                {bulk ? <td className="td no-print w-10 !px-2 text-center" onClick={(e) => e.stopPropagation()}>{!bulk.can || bulk.can(r) ? <input type="checkbox" className="h-4 w-4 cursor-pointer" checked={sel.has(bulk.key(r))} onChange={() => toggle(r)} /> : null}</td> : null}
                {cols.map((c) => (
                  <td key={c.key} className={`td ${c.align === 'r' ? 'text-right tabular-nums' : c.align === 'c' ? 'text-center' : ''}`}>
                    {c.render ? c.render(r, cur * pageSize + i) : String(r[c.key] ?? '')}
                  </td>
                ))}
                {actions ? <td className="td no-print whitespace-nowrap" onClick={(e) => e.stopPropagation()}>{actions(r)}</td> : null}
              </tr>
            ))}
            {hasSum && rows.length ? (
              <tr className="bg-brand-light font-semibold">
                {bulk ? <td className="td no-print" /> : null}
                {cols.map((c, ci) => {
                  const idx = ec.findIndex((x) => x.key === c.key);
                  const s = idx >= 0 ? sums[idx] : null;
                  return (
                    <td key={c.key} className={`td ${c.align === 'r' ? 'text-right tabular-nums' : ''}`}>
                      {ci === 0 && s === null ? 'សរុប' : s !== null ? (c.fmt ? c.fmt(s) : Math.round(s * 100) / 100) : ''}
                    </td>
                  );
                })}
                {actions ? <td className="td no-print" /> : null}
              </tr>
            ) : null}
          </tbody>
        </table>
        {!rows.length ? <Empty text={loading ? 'កំពុងទាញទិន្នន័យ...' : emptyText} /> : null}
      </div>
      {pages > 1 ? (
        <div className="flex items-center justify-center gap-2 border-t border-slate-100 py-2 text-sm no-print">
          <button className="btn btn-light !py-0.5" disabled={cur === 0} onClick={() => setPage(cur - 1)}>‹</button>
          <span>{cur + 1} / {pages}</span>
          <button className="btn btn-light !py-0.5" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>›</button>
        </div>
      ) : null}
        {askDel ? <Confirm text={`លុប ${chosen.length} កំណត់ត្រាដែលបានជ្រើស? មិនអាចត្រឡប់វិញបានទេ។`} onNo={() => setAskDel(false)} onYes={async () => { setAskDel(false); await bulk!.run(chosen); setSel(new Set()); }} /> : null}
    </div>
  );
}
