'use client';
import { ReactNode, useEffect, useState } from 'react';
import { useToasts } from '@/lib/client';
import { todayStr, periodRange } from '@/lib/util';

export function PageHead({ title, icon, children, sub }: { title: string; icon?: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 no-print">
      <div>
        <h1 className="text-xl font-bold text-brand-dark">{icon ? <span className="mr-1.5">{icon}</span> : null}{title}</h1>
        {sub ? <div className="text-sm text-slate-500">{sub}</div> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function Modal({ title, children, onClose, wide, footer }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 no-print" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`my-6 w-full ${wide ? 'max-w-4xl' : 'max-w-xl'} rounded-2xl bg-white shadow-2xl`}>
        <div className="flex items-center justify-between rounded-t-2xl bg-brand px-4 py-2.5 text-white">
          <div className="font-semibold">{title}</div>
          <button onClick={onClose} className="rounded px-2 text-xl leading-none hover:bg-white/20" aria-label="close">×</button>
        </div>
        <div className="p-4">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 rounded-b-2xl border-t bg-slate-50 px-4 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Field({ label, children, className = '', req }: { label: string; children: ReactNode; className?: string; req?: boolean }) {
  return (
    <label className={`block ${className}`}>
      <span className="lbl">{label}{req ? <span className="text-rose-500"> *</span> : null}</span>
      {children}
    </label>
  );
}

export function Select({ value, onChange, options, placeholder, className = '' }: { value: string; onChange: (v: string) => void; options: (string | { v: string; l: string })[]; placeholder?: string; className?: string }) {
  return (
    <select className={`inp ${className}`} value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.v, l = typeof o === 'string' ? o : o.l;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}

export function NumInput({ value, onChange, className = '', min, step = 'any', placeholder }: { value: number | string; onChange: (v: string) => void; className?: string; min?: number; step?: string; placeholder?: string }) {
  return <input type="number" inputMode="decimal" min={min} step={step} className={`inp text-right ${className}`} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onWheel={(e) => (e.target as HTMLInputElement).blur()} />;
}

const STATUS_CLR: Record<string, string> = {
  'បង់គ្រប់': 'bg-emerald-100 text-emerald-800', 'បានបង់': 'bg-emerald-100 text-emerald-800', 'បញ្ចប់': 'bg-emerald-100 text-emerald-800', 'គ្រប់គ្រាន់': 'bg-emerald-100 text-emerald-800', 'ប្រគល់ហើយ': 'bg-emerald-100 text-emerald-800', 'ជួសជុលរួច': 'bg-teal-100 text-teal-800',
  'បង់ខ្វះ': 'bg-amber-100 text-amber-800', 'ជិតដល់': 'bg-amber-100 text-amber-800', 'ជិតអស់': 'bg-amber-100 text-amber-800', 'កំពុងបង់': 'bg-sky-100 text-sky-800', 'កំពុងជួសជុល': 'bg-sky-100 text-sky-800', 'រង់ចាំគ្រឿងបន្លាស់': 'bg-orange-100 text-orange-800',
  'ដល់ថ្ងៃ': 'bg-orange-100 text-orange-800', 'មិនទាន់ដល់': 'bg-slate-100 text-slate-700',
  'មិនទាន់បង់': 'bg-rose-100 text-rose-800', 'យឺត': 'bg-rose-100 text-rose-800', 'អស់ស្ដុក': 'bg-rose-100 text-rose-800', 'បោះបង់': 'bg-slate-200 text-slate-700',
  'in': 'bg-emerald-100 text-emerald-800', 'sold': 'bg-slate-200 text-slate-700', 'stock': 'bg-emerald-100 text-emerald-800',
};
export function Badge({ text }: { text: string }) {
  const label = text === 'stock' ? 'ក្នុងស្ដុក' : text === 'sold' ? 'បានលក់' : text;
  return <span className={`chip ${STATUS_CLR[text] || 'bg-slate-100 text-slate-700'}`}>{label}</span>;
}

export function Stat({ label, value, sub, tone = 'blue', onClick }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'blue' | 'green' | 'red' | 'orange' | 'purple' | 'teal'; onClick?: () => void }) {
  const t = { blue: 'from-sky-500 to-blue-700', green: 'from-emerald-500 to-emerald-700', red: 'from-rose-500 to-rose-700', orange: 'from-amber-400 to-orange-600', purple: 'from-violet-500 to-purple-700', teal: 'from-teal-400 to-cyan-700' }[tone];
  return (
    <div onClick={onClick} className={`rounded-xl bg-gradient-to-br ${t} p-3.5 text-white shadow ${onClick ? 'cursor-pointer hover:brightness-105' : ''}`}>
      <div className="text-sm opacity-90">{label}</div>
      <div className="text-2xl font-bold leading-tight">{value}</div>
      {sub ? <div className="text-sm opacity-90">{sub}</div> : null}
    </div>
  );
}

export function Toasts() {
  const items = useToasts();
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 no-print">
      {items.map((t) => (
        <div key={t.id} className={`max-w-sm rounded-lg px-4 py-2.5 text-sm text-white shadow-lg ${t.kind === 'err' ? 'bg-rose-600' : 'bg-emerald-600'}`}>{t.msg}</div>
      ))}
    </div>
  );
}

export type Filter = { period: string; from: string; to: string; q: string };
export function useFilter(init: Partial<Filter> = {}) {
  const [f, setF] = useState<Filter>({ period: 'all', from: todayStr(), to: todayStr(), q: '', ...init });
  return [f, (p: Partial<Filter>) => setF((x) => ({ ...x, ...p }))] as const;
}

export const PERIODS: { v: string; l: string }[] = [
  { v: 'all', l: 'ទាំងអស់' }, { v: 'today', l: 'ថ្ងៃនេះ' }, { v: 'week', l: 'សប្ដាហ៍នេះ' }, { v: 'month', l: 'ខែនេះ' }, { v: 'year', l: 'ឆ្នាំនេះ' }, { v: 'range', l: 'ជ្រើសថ្ងៃ' },
];

export function FilterBar({ f, set, periods = PERIODS, search = true, children, searchPh = 'ស្វែងរក...' }: { f: Filter; set: (p: Partial<Filter>) => void; periods?: { v: string; l: string }[]; search?: boolean; children?: ReactNode; searchPh?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-2.5 no-print">
      {search ? (
        <div className="min-w-[180px] flex-1">
          <input className="inp" placeholder={'🔍 ' + searchPh} value={f.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
      ) : null}
      {periods.length ? (
        <div className="flex flex-wrap gap-1">
          {periods.map((p) => (
            <button key={p.v} onClick={() => set({ period: p.v })} className={`rounded-lg px-3 py-1.5 text-sm ${f.period === p.v ? 'bg-brand text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>{p.l}</button>
          ))}
        </div>
      ) : null}
      {f.period === 'range' ? (
        <div className="flex items-center gap-1">
          <input type="date" className="inp w-auto" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          <span>→</span>
          <input type="date" className="inp w-auto" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function periodLabel(f: Filter, periods = PERIODS) {
  if (f.period === 'range') return `${f.from} → ${f.to}`;
  if (f.period === 'all') return '';
  const [a, b] = periodRange(f.period);
  return `${periods.find((p) => p.v === f.period)?.l || ''} (${a}${a !== b ? ' → ' + b : ''})`;
}

export function Empty({ text = 'មិនមានទិន្នន័យ' }: { text?: string }) {
  return <div className="py-10 text-center text-slate-400">{text}</div>;
}

export function Confirm({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal title="បញ្ជាក់" onClose={onNo} footer={<><button className="btn btn-light" onClick={onNo}>បោះបង់</button><button className="btn btn-red" onClick={onYes}>យល់ព្រម</button></>}>
      <div className="py-2 text-base">{text}</div>
    </Modal>
  );
}
