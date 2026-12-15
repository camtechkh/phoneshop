'use client';
import { useState } from 'react';
import { useData } from '@/lib/client';
import { Badge, FilterBar, PageHead, Select, Stat, periodLabel, useFilter } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { fd, money, num } from '@/lib/util';

const TABS = [{ v: 'sales', l: 'របាយការណ៍លក់' }, { v: 'buys', l: 'របាយការណ៍ទិញចូល' }, { v: 'pl', l: 'ចំណេញ-ខាត' }, { v: 'stock', l: 'ស្ដុក' }, { v: 'debts', l: 'ជំពាក់តាមអ្នក' }];
const GROUPS = [{ v: 'day', l: 'តាមថ្ងៃ' }, { v: 'item', l: 'តាមទំនិញ' }, { v: 'party', l: 'តាមអតិថិជន/អ្នកផ្គត់ផ្គង់' }, { v: 'method', l: 'តាមវិធីទូទាត់' }, { v: 'inv', l: 'តាមវិក្កយបត្រ' }, { v: 'staff', l: 'តាមអ្នកលក់' }];

export default function Reports() {
  const [tab, setTab] = useState('sales');
  return (
    <div>
      <PageHead title="របាយការណ៍" icon="📈" />
      <div className="mb-3 flex flex-wrap gap-1.5 no-print">
        {TABS.map((t) => <button key={t.v} onClick={() => setTab(t.v)} className={`rounded-lg px-4 py-1.5 text-sm ${tab === t.v ? 'bg-brand text-white' : 'border bg-white hover:bg-slate-50'}`}>{t.l}</button>)}
      </div>
      {tab === 'sales' || tab === 'buys' ? <Trade key={tab} kind={tab} /> : tab === 'pl' ? <PL /> : tab === 'stock' ? <StockRep /> : <DebtRep />}
    </div>
  );
}

function Trade({ kind }: { kind: string }) {
  const [f, set] = useFilter({ period: 'month' });
  const [g, setG] = useState('day');
  const sale = kind === 'sales';
  const { data, loading } = useData<any[]>(sale ? 'report.sales' : 'report.buys', { period: f.period, from: f.from, to: f.to, q: f.q, group: g });
  const rows = data || [];
  const gl = GROUPS.find((x) => x.v === g)?.l || '';
  return (
    <>
      <FilterBar f={f} set={set}><div className="w-56"><Select value={g} onChange={setG} options={GROUPS.filter((x) => sale || x.v !== 'staff')} /></div></FilterBar>
      <div className="mb-3 grid grid-cols-3 gap-3">
        <Stat label="សរុប" value={money(rows.reduce((s, r) => s + r.total, 0))} tone="green" />
        <Stat label="ចំនួន" value={num(rows.reduce((s, r) => s + r.qty, 0))} tone="blue" />
        {sale ? <Stat label="ចំណេញ" value={money(rows.reduce((s, r) => s + r.profit, 0))} tone="teal" /> : <Stat label="វិក្កយបត្រ" value={rows.reduce((s, r) => s + r.invoices, 0)} tone="teal" />}
      </div>
      <DataTable title={`${sale ? 'របាយការណ៍លក់' : 'របាយការណ៍ទិញចូល'} ${gl}`} sub={periodLabel(f)} rows={rows} loading={loading} cols={[
        { key: 'k', label: gl.replace('តាម', ''), render: (r) => (g === 'day' ? fd(r.k) : r.k), text: (r) => (g === 'day' ? fd(r.k) : r.k) },
        { key: 'invoices', label: 'វិក្កយបត្រ', align: 'r', sum: true }, { key: 'qty', label: 'ចំនួន', align: 'r', sum: true, render: (r) => num(r.qty), text: (r) => r.qty, fmt: (n) => num(n) },
        { key: 'total', label: 'ទឹកប្រាក់', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        ...(sale ? [{ key: 'profit', label: 'ចំណេញ', align: 'r' as const, sum: true, render: (r: any) => money(r.profit), text: (r: any) => r.profit, fmt: (n: number) => money(n) }] : []),
      ]} />
    </>
  );
}

function PL() {
  const [f, set] = useFilter({ period: 'month' });
  const { data: d } = useData<any>('report.pl', { period: f.period, from: f.from, to: f.to });
  const Row = ({ l, v, b, c }: { l: string; v: number; b?: boolean; c?: string }) => <div className={`flex justify-between border-b py-1.5 ${b ? 'text-lg font-bold' : ''} ${c || ''}`}><span>{l}</span><span>{money(v)}</span></div>;
  return (
    <>
      <FilterBar f={f} set={set} search={false} periods={[{ v: 'today', l: 'ថ្ងៃនេះ' }, { v: 'week', l: 'សប្ដាហ៍នេះ' }, { v: 'month', l: 'ខែនេះ' }, { v: 'year', l: 'ឆ្នាំនេះ' }, { v: 'range', l: 'ជ្រើសថ្ងៃ' }]} />
      {d ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="card">
            <div className="mb-2 font-head text-sm text-brand-dark">សង្ខេប {fd(d.from)} → {fd(d.to)}</div>
            <Row l="ចំណូលពីការលក់" v={d.revenue} /><Row l="ថ្លៃដើមទំនិញលក់" v={-d.cogs} /><Row l="ចំណេញដុល" v={d.gross} b c="text-emerald-700" />
            <Row l="ចំណូលផ្សេងៗ (បង់រំលោះ ជួសជុល ...)" v={d.other_income} /><Row l="ចំណាយសរុប" v={-d.expense} />
            <Row l="ចំណេញសុទ្ធ" v={d.net} b c={d.net >= 0 ? 'text-emerald-700' : 'text-rose-700'} />
          </div>
          <div className="card">
            <div className="mb-1 font-semibold">ចំណូលតាមប្រភេទ</div>{d.income.map((x: any) => <div key={x.category} className="flex justify-between text-sm"><span>{x.category}</span><span>{money(x.amt)}</span></div>)}
            <div className="mb-1 mt-3 font-semibold">ចំណាយតាមប្រភេទ</div>{d.expenses.map((x: any) => <div key={x.category} className="flex justify-between text-sm"><span>{x.category}</span><span>{money(x.amt)}</span></div>)}
          </div>
        </div>
      ) : null}
    </>
  );
}

function StockRep() {
  const { data, loading } = useData<any[]>('report.stock', {});
  const rows = data || [];
  return (
    <DataTable title="របាយការណ៍ស្ដុក" rows={rows} loading={loading} cols={[
      { key: 'code', label: 'កូដ' }, { key: 'name', label: 'ទំនិញ' }, { key: 'category', label: 'ប្រភេទ' },
      { key: 'in_qty', label: 'ទិញចូល', align: 'r', sum: true, render: (r) => num(r.in_qty), text: (r) => r.in_qty, fmt: (n) => num(n) },
      { key: 'sold_qty', label: 'លក់ចេញ', align: 'r', sum: true, render: (r) => num(r.sold_qty), text: (r) => r.sold_qty, fmt: (n) => num(n) },
      { key: 'stock', label: 'ស្ដុក', align: 'r', sum: true, render: (r) => num(r.stock), text: (r) => r.stock, fmt: (n) => num(n) },
      { key: 'cost', label: 'តម្លៃដើម', align: 'r', render: (r) => money(r.cost), text: (r) => r.cost },
      { key: 'value_cost', label: 'តម្លៃស្ដុក', align: 'r', sum: true, render: (r) => money(r.value_cost), text: (r) => r.value_cost, fmt: (n) => money(n) },
      { key: 'status', label: 'ស្ថានភាព', render: (r) => <Badge text={r.status} />, text: (r) => r.status },
    ]} />
  );
}

function DebtRep() {
  const [type, setType] = useState('');
  const { data, loading } = useData<any[]>('report.debts', { type: type || undefined });
  return (
    <>
      <div className="mb-3 w-56"><Select value={type} onChange={setType} placeholder="ទិញ + លក់" options={[{ v: 'sale', l: 'អតិថិជន' }, { v: 'buy', l: 'អ្នកផ្គត់ផ្គង់' }]} /></div>
      <DataTable title="ជំពាក់តាមអ្នក" rows={data || []} loading={loading} cols={[
        { key: 'type', label: 'ប្រភេទ', render: (r) => (r.type === 'sale' ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់'), text: (r) => (r.type === 'sale' ? 'អតិថិជន' : 'អ្នកផ្គត់ផ្គង់') },
        { key: 'party', label: 'ឈ្មោះ' }, { key: 'phone', label: 'ទូរស័ព្ទ' }, { key: 'invoices', label: 'វិក្កយបត្រ', align: 'r' },
        { key: 'total', label: 'សរុប', align: 'r', sum: true, render: (r) => money(r.total), text: (r) => r.total, fmt: (n) => money(n) },
        { key: 'paid', label: 'បានបង់', align: 'r', sum: true, render: (r) => money(r.paid), text: (r) => r.paid, fmt: (n) => money(n) },
        { key: 'due', label: 'ជំពាក់', align: 'r', sum: true, render: (r) => money(r.due), text: (r) => r.due, fmt: (n) => money(n) },
      ]} />
    </>
  );
}
