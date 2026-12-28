'use client';
import { useData } from '@/lib/client';
import { PageBox, PrintBar, usePrintReady, useShop } from '@/components/PrintShell';
import { useEffect, useState } from 'react';
import { fd, fdKh, money } from '@/lib/util';

// គ្រឿងលម្អ Tacteing លេខ 3: ប្រើ font Khmer OS Tacteing បើមានក្នុងកុំព្យូទ័រ បើគ្មានប្រើរូបភាពជំនួស
function Ornament() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const c = document.createElement('canvas').getContext('2d')!;
      const w = (f: string) => { c.font = `40px ${f}`; return c.measureText('3').width; };
      const a = w("'Khmer OS Tacteing', monospace"), b = w('monospace'), a2 = w("'Khmer OS Tacteing', serif"), b2 = w('serif');
      setOk(a !== b || a2 !== b2);
    } catch { setOk(false); }
  }, []);
  if (ok) return <div className="font-tacteing" style={{ fontSize: '32px' }}>3</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return ok === null ? <div style={{ height: 32 }} /> : <img src="/ornament.png" alt="" style={{ width: 300, margin: '0 auto' }} />;
}

export default function PrintContract({ params }: { params: { code: string } }) {
  const { data: c } = useData<any>('contracts.get', { code: decodeURIComponent(params.code) });
  const s = useShop();
  usePrintReady(!!c && !!s.shop_name);
  if (!c) return <div className="p-8 text-center text-slate-500">កំពុងផ្ទុក...</div>;
  const grace = s.grace_days || '3', pen = s.penalty_pct || '5';
  const B = ({ children }: { children: React.ReactNode }) => <b>{children}</b>;
  return (
    <PageBox size="A4" width="210mm">
      <PrintBar />
      <div className="text-center">
        <div className="font-muol text-base">ព្រះរាជាណាចក្រកម្ពុជា</div>
        <div className="font-muol text-sm">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
        <Ornament />
      </div>
      <h1 className="font-head my-3 text-center text-lg">កិច្ចព្រមព្រៀងសេវាកម្មបង់រំលោះ</h1>
      <div className="text-right text-sm">លេខកិច្ចសន្យា៖ <B>{c.code}</B> · ថ្ងៃទី {fdKh(c.date)}</div>
      <div className="mt-2 space-y-2 text-[14px] leading-7">
        <p><B>ក. ភាគីអ្នកលក់៖</B> {s.shop_name} · អាសយដ្ឋាន {s.address} · ទូរស័ព្ទ {s.phone}</p>
        <p><B>ខ. ភាគីអ្នកទិញ៖</B> ឈ្មោះ <B>{c.customer}</B> · អត្តសញ្ញាណប័ណ្ណលេខ {c.id_no || '........'} · ទូរស័ព្ទ {c.phone} · អាសយដ្ឋាន {c.address || '........'}</p>
        <p><B>គ. អ្នកធានា៖</B> ឈ្មោះ {c.guarantor || '........'} · ទូរស័ព្ទ {c.g_phone || '........'}</p>
        <p className="mt-2 text-sm font-bold">ភាគីទាំងពីរបានព្រមព្រៀងគ្នាតាមប្រការដូចខាងក្រោម៖</p>
        <p><B>ប្រការ ១៖</B> អ្នកលក់យល់ព្រមលក់ {(c.items || []).length > 1 ? <>ទំនិញចំនួន <B>{c.items.length}</B> គ្រឿង ដូចតទៅ៖</> : <><B>{c.product_name}</B>{c.imei ? ` (IMEI/Serial៖ ${c.imei})` : ''}</>} ក្នុងតម្លៃ <B>{money(c.price)}</B> ឲ្យអ្នកទិញតាមរបៀបបង់រំលោះ។</p>
        {(c.items || []).length > 1 ? <ol className="ml-8 list-decimal">{c.items.map((i: any) => <li key={i.id}>{i.variant ? `${i.product_name} (${i.variant})` : i.product_name}{i.imei ? ` · IMEI/Serial៖ ${i.imei}` : ''} · {money(i.price)}</li>)}</ol> : null}
        <p><B>ប្រការ ២៖</B> អ្នកទិញបានបង់ប្រាក់កក់ <B>{money(c.down)}</B> ហើយនៅសល់ប្រាក់ដើម <B>{money(c.price - c.down)}</B> បូកការប្រាក់ {c.rate_text} ដោយបង់{c.freq_label} ចំនួន {c.months} ដង។ សរុបត្រូវបង់ <B>{money(c.total)}</B>។</p>
        <p><B>ប្រការ ៣៖</B> អ្នកទិញយល់ព្រមបង់ម្ដងៗចំនួន <B>{money(c.monthly)}</B> ចំនួន {c.months} ដង ចាប់ពីថ្ងៃទី {fdKh(c.first_date)} តាមតារាងបង់ប្រាក់ភ្ជាប់។</p>
        <p><B>ប្រការ ៤៖</B> ករណីបង់យឺតជាង {grace} ថ្ងៃ អ្នកទិញយល់ព្រមបង់ប្រាក់ពិន័យ {pen}% នៃទឹកប្រាក់ត្រូវបង់ក្នុងខែនោះ។</p>
        <p><B>ប្រការ ៥៖</B> ទំនិញនេះនៅជាកម្មសិទ្ធិរបស់អ្នកលក់ រហូតដល់អ្នកទិញបង់ប្រាក់គ្រប់ចំនួន។ អ្នកទិញមិនអាចលក់ បញ្ចាំ ឬផ្ទេរទំនិញនេះឡើយ។</p>
        <p><B>ប្រការ ៦៖</B> ករណីអ្នកទិញមិនបង់ប្រាក់ ២ ខែជាប់គ្នា អ្នកលក់មានសិទ្ធិដកហូតទំនិញវិញ ហើយអ្នកធានាទទួលខុសត្រូវលើចំនួនទឹកប្រាក់នៅសល់។</p>
        <p><B>ប្រការ ៧៖</B> កិច្ចព្រមព្រៀងនេះធ្វើឡើងជាពីរច្បាប់ មានសារៈប្រយោជន៍ស្មើគ្នា ភាគីនីមួយៗរក្សាទុកមួយច្បាប់។</p>
      </div>
      <div className="mt-6 grid grid-cols-3 text-center text-[14px]" style={{ breakInside: 'avoid' }}>
        {['អ្នកលក់', 'អ្នកទិញ', 'អ្នកធានា'].map((x) => <div key={x}><div className="font-head text-sm">{x}</div><div className="mt-16 text-xs text-slate-500">(ហត្ថលេខា និងឈ្មោះ)</div></div>)}
      </div>
    </PageBox>
  );
}
