'use client';
import { useState } from 'react';
import { act, api, bulkDelete, useData } from '@/lib/client';
import { Badge, Confirm, Field, Modal, PageHead, Select } from '@/components/ui';
import { DataTable } from '@/components/DataTable';
import { useSettings } from '@/components/Shell';
import { DATA_RULES, MODULES, ROLES, roleLabel } from '@/lib/perm';

const blank = () => ({ id: 0, username: '', name: '', role: 'seller', active: true, password: '' });

export default function Users() {
  const { me } = useSettings();
  const [tab, setTab] = useState<'users' | 'roles' | 'rules'>('users');
  const { data, reload, loading } = useData<any[]>('users.list', {});
  const { data: rp, reload: reloadRp } = useData<Record<string, string[]>>('roles.get', {});
  const [ed, setEd] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const [show, setShow] = useState(false);
  const save = async () => { if (await act(() => api('users.save', ed), 'បានរក្សាទុក')) { setEd(null); reload(); } };
  const toggle = async (role: string, perm: string, on: boolean) => {
    const cur = rp?.[role] || [];
    const next = on ? [...cur, perm] : cur.filter((x) => x !== perm);
    if (await act(() => api('roles.save', { role, perms: next }))) reloadRp();
  };
  return (
    <div>
      <PageHead title="អ្នកប្រើ និងសិទ្ធិ" icon="🔑" sub="បង្កើតគណនី កំណត់តួនាទី និងសិទ្ធិចូលប្រើមុខងារនីមួយៗ">
        {tab === 'users' ? <button className="btn btn-green" onClick={() => { setShow(false); setEd(blank()); }}>＋ អ្នកប្រើថ្មី</button> : null}
      </PageHead>
      <div className="mb-3 flex gap-1.5">
        {([['users', 'អ្នកប្រើ'], ['roles', 'សិទ្ធិតាមតួនាទី'], ['rules', 'ក្បួនកែ / លុបទិន្នន័យ']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-1.5 ${tab === k ? 'bg-brand text-white' : 'border bg-white hover:bg-slate-50'}`}>{l}</button>)}
      </div>
      {tab === 'users' ? (
        <DataTable title="បញ្ជីអ្នកប្រើ" rows={data || []} loading={loading}
          bulk={{ key: (r: any) => r.id, can: (r: any) => r.id !== me?.id, run: (rs: any[]) => bulkDelete(rs, 'users.delete', (r: any) => ({ id: r.id }), reload) }}
          onRowClick={(r) => setEd({ ...r, password: '' })}
          cols={[
            { key: 'username', label: 'ឈ្មោះអ្នកប្រើ' }, { key: 'name', label: 'ឈ្មោះបង្ហាញ' },
            { key: 'role', label: 'តួនាទី', render: (r) => roleLabel(r.role), text: (r) => roleLabel(r.role) },
            { key: 'active', label: 'ស្ថានភាព', render: (r) => <Badge text={r.active ? 'បានបង់' : 'បោះបង់'} />, text: (r) => (r.active ? 'ប្រើបាន' : 'បិទ') },
            { key: 'last_login', label: 'ចូលចុងក្រោយ', render: (r) => (r.last_login ? r.last_login.slice(0, 16) : '—'), text: (r) => (r.last_login || '').slice(0, 16) },
          ]}
          actions={(r) => <div className="flex gap-1"><button className="btn btn-blue !py-0.5" onClick={() => setEd({ ...r, password: '' })}>កែ / Reset</button>{r.id !== me?.id ? <button className="btn btn-red !py-0.5" onClick={() => setDel(r)}>លុប</button> : null}</div>} />
      ) : tab === 'rules' ? (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[640px]">
            <thead><tr><th className="th">ទិន្នន័យ</th><th className="th !text-center">មើល / បន្ថែម</th><th className="th !text-center">កែ</th><th className="th !text-center">លុប</th><th className="th">កំណត់ចំណាំ</th></tr></thead>
            <tbody>
              {DATA_RULES.map((r, i) => {
                const lab = (k: string) => (k === 'perm' ? null : k === 'admin' ? 'Admin ប៉ុណ្ណោះ' : 'មិនអាច');
                const m = MODULES.find((x) => x.k === r.m)?.l;
                return (
                  <tr key={r.l} className={i % 2 ? 'bg-slate-50/60' : ''}>
                    <td className="td font-medium">{r.l}</td>
                    <td className="td text-center text-xs">សិទ្ធិ «{m}»</td>
                    <td className="td text-center text-xs">{lab(r.edit) ? <span className={r.edit === 'admin' ? 'text-amber-700' : 'text-slate-400'}>{lab(r.edit)}</span> : 'សិទ្ធិ «កែប្រែ»'}</td>
                    <td className="td text-center text-xs">{lab(r.del) ? <span className={r.del === 'admin' ? 'text-amber-700' : 'text-slate-400'}>{lab(r.del)}</span> : 'សិទ្ធិ «លុប»'}</td>
                    <td className="td text-sm text-slate-500">{r.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="border-t p-3 text-sm text-slate-500">តួនាទីណាដែលមានសិទ្ធិ «កែប្រែ» / «លុប» ត្រូវបានកំណត់ក្នុងផ្ទាំង «សិទ្ធិតាមតួនាទី»។ «Admin ប៉ុណ្ណោះ» = មិនអាចផ្ដល់ឲ្យតួនាទីផ្សេងបាន។</div>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[640px]">
            <thead><tr><th className="th">មុខងារ</th>{ROLES.map((r) => <th key={r.k} className="th !text-center">{r.l}</th>)}</tr></thead>
            <tbody>
              {MODULES.map((m, i) => (
                <tr key={m.k} className={i % 2 ? 'bg-slate-50/60' : ''}>
                  <td className="td font-medium">{m.l}</td>
                  {ROLES.map((r) => (
                    <td key={r.k} className="td text-center">
                      <input type="checkbox" className="h-5 w-5 cursor-pointer" disabled={r.k === 'admin'} checked={r.k === 'admin' || !!rp?.[r.k]?.includes(m.k)} onChange={(e) => toggle(r.k, m.k, e.target.checked)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t p-3 text-sm text-slate-500">Admin មានសិទ្ធិគ្រប់យ៉ាង (មិនអាចកែ)។ ការផ្លាស់ប្ដូរមានប្រសិទ្ធភាពភ្លាមៗ។ «សិទ្ធិលុប» គ្រប់គ្រងប៊ូតុងលុប និងលុបទិន្នន័យ។</div>
        </div>
      )}
      {ed ? (
        <Modal title={ed.id ? `កែអ្នកប្រើ ${ed.username}` : 'អ្នកប្រើថ្មី'} onClose={() => setEd(null)} footer={<><button className="btn btn-light" onClick={() => setEd(null)}>បោះបង់</button><button className="btn btn-green" onClick={save}>រក្សាទុក</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ឈ្មោះអ្នកប្រើ (a-z 0-9)" req><input className="inp" value={ed.username} onChange={(e) => setEd({ ...ed, username: e.target.value })} /></Field>
            <Field label="ឈ្មោះបង្ហាញ" req><input className="inp" value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} /></Field>
            <Field label="តួនាទី"><Select value={ed.role} onChange={(v) => setEd({ ...ed, role: v })} options={ROLES.map((r) => ({ v: r.k, l: r.l }))} /></Field>
            <Field label="ស្ថានភាព"><Select value={ed.active ? '1' : '0'} onChange={(v) => setEd({ ...ed, active: v === '1' })} options={[{ v: '1', l: 'ប្រើបាន' }, { v: '0', l: 'បិទគណនី' }]} /></Field>
            <Field label={ed.id ? 'ពាក្យសម្ងាត់ថ្មី (ទុកទទេ = មិនប្ដូរ / Reset)' : 'ពាក្យសម្ងាត់'} className="col-span-2" req={!ed.id}>
              <div className="relative"><input type={show ? 'text' : 'password'} className="inp pr-14" value={ed.password} onChange={(e) => setEd({ ...ed, password: e.target.value })} /><button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-slate-500" onClick={() => setShow(!show)}>{show ? 'លាក់' : 'មើល'}</button></div>
            </Field>
          </div>
        </Modal>
      ) : null}
      {del ? <Confirm text={`លុបអ្នកប្រើ «${del.username}» ?`} onNo={() => setDel(null)} onYes={async () => { await act(() => api('users.delete', { id: del.id }), 'បានលុប'); setDel(null); reload(); }} /> : null}
    </div>
  );
}
