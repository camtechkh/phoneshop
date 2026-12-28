'use client';
import { useState } from 'react';
import { act, api } from '@/lib/client';
import { Field, Modal, NumInput, Select } from '@/components/ui';
import { useSettings } from '@/components/Shell';
import { fd, money, todayStr } from '@/lib/util';

// កែប្រាក់ដែលបានប្រមូលក្នុងលើកមួយ — លើស/ខ្វះ ត្រូវបន្តទៅលើកបន្ទាប់
export function AdjustRow({ row, onClose, onDone }: { row: any; onClose: () => void; onDone: () => void }) {
  const { lists } = useSettings();
  const [v, setV] = useState({ paid: String(Number(row.paid) > 0.005 ? row.paid : row.amount), date: todayStr(), method: lists.pay_method?.[0] || '' });
  const X = Number(v.paid) || 0, diff = Math.round((Number(row.amount) - X) * 100) / 100;
  return (
    <Modal title={`កែលើកទី ${row.no} · ${row.contract}${row.customer ? ' · ' + row.customer : ''}`} onClose={onClose}
      footer={<><button className="btn btn-light" onClick={onClose}>បោះបង់</button><button className="btn btn-green" onClick={async () => { if (await act(() => api('schedule.adjust', { id: row.id, ...v }), 'បានកែ')) { onDone(); onClose(); } }}>រក្សាទុក</button></>}>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-slate-50 p-2 text-center text-sm">ត្រូវបង់ (ថ្ងៃ {fd(row.due)})<br /><b>{money(row.amount)}</b></div>
        <div className="rounded-lg bg-emerald-50 p-2 text-center text-sm">បានបង់ពីមុន<br /><b>{money(row.paid || 0)}</b></div>
        <Field label="ប្រាក់ដែលបានប្រមូលក្នុងលើកនេះ ($)"><NumInput value={v.paid} onChange={(x) => setV({ ...v, paid: x })} /></Field>
        <Field label="កាលបរិច្ឆេទប្រមូល"><input type="date" className="inp" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></Field>
        <Field label="វិធីទូទាត់" className="col-span-2"><Select value={v.method} onChange={(x) => setV({ ...v, method: x })} placeholder="" options={lists.pay_method || []} /></Field>
        <div className={`col-span-2 rounded-lg p-2 text-sm ${diff > 0.005 ? 'bg-amber-50 text-amber-800' : diff < -0.005 ? 'bg-sky-50 text-sky-800' : 'bg-slate-50 text-slate-600'}`}>
          {diff > 0.005 ? `ខ្វះ ${money(diff)} → បន្ថែមទៅលើកបន្ទាប់ (បើគ្មានលើកបន្ទាប់ នឹងបង្កើតលើកថ្មី)` : diff < -0.005 ? `លើស ${money(-diff)} → ដកចេញពីលើកបន្ទាប់` : 'ត្រូវតាមកំណត់ — គ្មានអ្វីផ្ទេរ'}
          <div className="mt-0.5 text-xs opacity-80">សរុបកិច្ចសន្យាមិនប្ដូរ។</div>
        </div>
      </div>
    </Modal>
  );
}
