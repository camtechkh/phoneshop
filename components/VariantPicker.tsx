'use client';
import { VSel, Variant, matchVariant, narrowVariant, regionLabel, variantDims, variantOptions } from '@/lib/util';

// dropdown ពណ៌ / ទំហំ / កូដប្រទេស (ចម្រាញ់តាមជាន់) · បន្ទាប់ពីជ្រើសគ្រប់ ទទួលបាន Variant ដើម្បីដាក់តម្លៃស្វ័យប្រវត្តិ
export function VariantPicker({ variants, value, onChange, compact }: { variants: Variant[]; value: VSel; onChange: (sel: VSel, match?: Variant) => void; compact?: boolean }) {
  const dims = variantDims(variants);
  if (!dims.length) return null;
  const pick = (k: keyof VSel, val: string) => {
    const sel = narrowVariant(variants, { ...value, [k]: val }, k);
    onChange(sel, matchVariant(variants, sel));
  };
  const m = matchVariant(variants, value);
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${compact ? 'mt-1' : ''}`}>
      {dims.map((d) => (
        <select key={d.k} className={`inp !w-auto ${compact ? '!py-0.5' : ''}`} value={value[d.k]} onChange={(e) => pick(d.k, e.target.value)}>
          <option value="">— {d.l} —</option>
          {variantOptions(variants, value, d.k).map((o) => <option key={o} value={o}>{d.k === 'region' ? regionLabel(o) : o}</option>)}
        </select>
      ))}
      {m ? <span className="chip bg-emerald-50 text-sm text-emerald-700">✓ ${m.price}</span> : <span className="text-sm text-amber-600">⚠ ជ្រើសឲ្យគ្រប់</span>}
    </div>
  );
}
