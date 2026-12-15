'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { fd, todayStr } from '@/lib/util';
import { PaperSelect, usePaper } from '@/components/PrintShell';

type P = { title: string; sub?: string; cols: string[]; rows: (string | number)[][]; align?: string[]; foot?: (string | number)[]; paper?: 'A4' | 'A5'; landscape?: boolean; sections?: { title: string; rows: (string | number)[][]; foot?: (string | number)[] }[]; grand?: (string | number)[] };
const HC = { WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' } as React.CSSProperties;

export default function PrintTable() {
  const [p, setP] = useState<P | null>(null);
  const [s, setS] = useState<Record<string, string>>({});
  const [paper] = usePaper('tbl', 'A4');
  const [land, setLand] = useState(false);
  useEffect(() => { try { setLand(localStorage.getItem('ps_orient_tbl') === 'L'); } catch { /* */ } }, []);
  useEffect(() => {
    try { setP(JSON.parse(sessionStorage.getItem('ps_print_table') || 'null')); } catch { /* */ }
    api('settings.get', {}).then(setS).catch(() => {});
  }, []);
  useEffect(() => {
    if (p && s.shop_name) setTimeout(() => window.print(), 400);
  }, [p, s.shop_name]);
  if (!p) return <div className="p-8 text-center text-slate-500">មិនមានទិន្នន័យសម្រាប់បោះពុម្ព</div>;
  const a5 = paper === 'A5';
  const size = paper + (land ? ' landscape' : '');
  const widthMm = (a5 ? (land ? 210 : 148) : land ? 297 : 210);
  const base = p.cols.length > 10 ? 9.5 : p.cols.length > 7 ? 10.5 : 12;
  const fs = a5 ? Math.max(8, base - 2) : base;
  return (
    <div className="mx-auto bg-white p-4 text-black" style={{ maxWidth: `${widthMm}mm` }}>
      <style>{`@page { size: ${size}; margin: ${a5 ? 8 : 12}mm; } body{background:#fff}`}</style>
      <div className="no-print mb-3 flex justify-end gap-2">
        <PaperSelect k="tbl" />
        <select className="inp !w-auto" value={land ? 'L' : 'P'} onChange={(e) => { const v = e.target.value === 'L'; setLand(v); try { localStorage.setItem('ps_orient_tbl', v ? 'L' : 'P'); } catch { /* */ } }}>
          <option value="P">បញ្ឈរ</option><option value="L">ផ្ដេក</option>
        </select>
        <button className="btn btn-blue" onClick={() => window.print()}>🖨 បោះពុម្ព / រក្សាទុក PDF</button>
        <button className="btn btn-light" onClick={() => window.close()}>បិទ</button>
      </div>
      <div className="mb-3 flex items-center gap-3 border-b-2 border-brand pb-2">
        {s.logo ? <img src={s.logo} alt="" className="h-14 w-14 object-contain" /> : null}
        <div className="flex-1">
          <div className="font-head text-base text-brand-dark">{s.shop_name}</div>
          <div className="text-xs text-slate-600">{s.address} {s.phone ? '· ' + s.phone : ''}</div>
        </div>
        <div className="text-right text-xs text-slate-500">កាលបរិច្ឆេទ៖ {fd(todayStr())}</div>
      </div>
      <h1 className="font-head mb-1 text-center text-base">{p.title}</h1>
      {p.sub ? <div className="mb-2 text-center text-xs text-slate-600">{p.sub}</div> : null}
      {(p.sections && p.sections.length ? p.sections : [{ title: '', rows: p.rows, foot: p.foot }]).map((sec, si) => (
        <div key={si} className={si ? 'mt-4' : ''}>
          {sec.title ? <div className="border border-slate-400 bg-slate-700 px-2 py-1 text-center font-bold text-white" style={HC}>{sec.title} ({sec.rows.length})</div> : null}
          <table className="w-full border-collapse" style={{ fontSize: fs }}>
            <thead>
              <tr>
                <th className="border border-slate-400 bg-[#1d4f7a] px-1.5 py-1 text-white" style={HC}>ល.រ</th>
                {p.cols.map((c, i) => <th key={i} className="border border-slate-400 bg-[#1d4f7a] px-1.5 py-1 text-white" style={HC}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {sec.rows.length === 0 ? <tr><td colSpan={p.cols.length + 1} className="border border-slate-300 px-1.5 py-2 text-center text-slate-500">គ្មាន</td></tr> : null}
              {sec.rows.map((r, i) => (
                <tr key={i} style={{ breakInside: 'avoid' }}>
                  <td className="border border-slate-300 px-1.5 py-0.5 text-center">{i + 1}</td>
                  {r.map((v, j) => <td key={j} className={`border border-slate-300 px-1.5 py-0.5 ${p.align?.[j] === 'r' ? 'text-right' : p.align?.[j] === 'c' ? 'text-center' : ''}`}>{String(v ?? '')}</td>)}
                </tr>
              ))}
              {sec.foot ? (
                <tr className="font-bold" style={{ background: '#e8f1f8', ...HC }}>
                  <td className="border border-slate-400 px-1.5 py-1" />
                  {sec.foot.map((v, j) => <td key={j} className={`border border-slate-400 px-1.5 py-1 ${p.align?.[j] === 'r' ? 'text-right' : ''}`}>{String(v ?? '')}</td>)}
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ))}
      {p.grand ? (
        <table className="mt-3 w-full border-collapse" style={{ fontSize: fs }}><tbody>
          <tr className="font-bold" style={{ background: '#d7e8f5', ...HC }}>
            <td className="border border-slate-400 px-1.5 py-1" />
            {p.grand.map((v, j) => <td key={j} className={`border border-slate-400 px-1.5 py-1 ${p.align?.[j] === 'r' ? 'text-right' : ''}`}>{String(v ?? '')}</td>)}
          </tr>
        </tbody></table>
      ) : null}
      <div className="mt-8 grid grid-cols-3 text-center text-xs text-slate-600" style={{ breakInside: 'avoid' }}>
        <div>អ្នករៀបចំ<div className="mt-10">........................</div></div><div />
        <div>អ្នកត្រួតពិនិត្យ<div className="mt-10">........................</div></div>
      </div>
    </div>
  );
}
