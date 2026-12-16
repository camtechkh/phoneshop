// shared helpers (client + server)
export const TZ = 'Asia/Phnom_Penh';

export function todayStr(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function addDays(d: string, n: number): string {
  const [y, m, dd] = d.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, dd + n));
  return t.toISOString().slice(0, 10);
}
export function addMonths(d: string, n: number): string {
  const [y, m, dd] = d.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const day = Math.min(dd, last);
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day)).toISOString().slice(0, 10);
}
export function monthStart(d: string) { return d.slice(0, 8) + '01'; }
export function monthEnd(d: string) {
  const [y, m] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
export function weekStart(d: string) {
  // Monday start
  const [y, m, dd] = d.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, dd)).getUTCDay() + 6) % 7;
  return addDays(d, -dow);
}
export function diffDays(a: string, b: string) {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  return Math.round((Date.UTC(pa[0], pa[1] - 1, pa[2]) - Date.UTC(pb[0], pb[1] - 1, pb[2])) / 86400000);
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_KH = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
export function fd(d?: string | null): string {
  if (!d) return '';
  const p = String(d).slice(0, 10).split('-');
  if (p.length !== 3) return String(d);
  return `${p[2]}-${MONTHS_EN[Number(p[1]) - 1]}-${p[0]}`;
}
export function fdKh(d?: string | null): string {
  if (!d) return '';
  const p = String(d).slice(0, 10).split('-');
  return `${Number(p[2])} ${MONTHS_KH[Number(p[1]) - 1]} ${p[0]}`;
}
export function r2(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }
export function money(n: any, sym = '$'): string {
  const v = Number(n) || 0;
  return sym + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function num(n: any, dp = 2): string {
  const v = Number(n) || 0;
  return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dp });
}
export function riel(n: any): string {
  return Math.round(Number(n) || 0).toLocaleString('en-US') + '៛';
}

export function lineAmount(l: { qty: number; price: number; discount?: number; free?: boolean }) {
  if (l.free) return 0;
  return r2((Number(l.qty) || 0) * (Number(l.price) || 0) * (1 - (Number(l.discount) || 0) / 100));
}

export type PayStatus = 'បង់គ្រប់' | 'បង់ខ្វះ' | 'មិនទាន់បង់';
export function payStatus(total: number, paid: number): PayStatus {
  if (total - paid <= 0.005) return 'បង់គ្រប់';
  if (paid > 0.005) return 'បង់ខ្វះ';
  return 'មិនទាន់បង់';
}

export const SCHED_STATUS = {
  paid: 'បានបង់',
  late: 'យឺត',
  today: 'ដល់ថ្ងៃ',
  soon: 'ជិតដល់',
  part: 'បង់ខ្វះ',
  wait: 'មិនទាន់ដល់',
};
export function schedStatus(due: string, amount: number, paid: number, today: string): string {
  const left = r2(amount - paid);
  if (left <= 0.005) return SCHED_STATUS.paid;
  if (due < today) return SCHED_STATUS.late;
  if (due === today) return SCHED_STATUS.today;
  if (diffDays(due, today) <= 7) return SCHED_STATUS.soon;
  if (paid > 0.005) return SCHED_STATUS.part;
  return SCHED_STATUS.wait;
}

export type Period = 'all' | 'today' | 'week' | 'month' | 'year' | 'range';
export function periodRange(p: string, from?: string, to?: string, today = todayStr()): [string, string] {
  switch (p) {
    case 'today': return [today, today];
    case 'week': return [weekStart(today), addDays(weekStart(today), 6)];
    case 'month': return [monthStart(today), monthEnd(today)];
    case 'year': return [today.slice(0, 4) + '-01-01', today.slice(0, 4) + '-12-31'];
    case 'range': return [from || '0001-01-01', to || '9999-12-31'];
    default: return ['0001-01-01', '9999-12-31'];
  }
}

// ===== ការបង់រំលោះ: ប្រភេទរយៈពេល + ថ្ងៃដក =====
export const FREQS: { k: string; label: string; days: number; unit: string }[] = [
  { k: 'day', label: 'រាល់ថ្ងៃ', days: 1, unit: 'ថ្ងៃ' },
  { k: 'week', label: 'រាល់សប្ដាហ៍', days: 7, unit: 'សប្ដាហ៍' },
  { k: '2week', label: 'រាល់ ២ សប្ដាហ៍', days: 14, unit: 'ដង (២សប្ដាហ៍)' },
  { k: 'month', label: 'រាល់ខែ', days: 30, unit: 'ខែ' },
  { k: 'custom', label: 'ចំនួនថ្ងៃតាមបង់', days: 0, unit: 'ដង' },
];
export function periodDays(freq: string, step: number) {
  const f = FREQS.find((x) => x.k === freq);
  return freq === 'custom' ? Math.max(1, Math.round(step) || 1) : (f?.days || 30);
}
/** ចំនួនខែសមមូល សម្រាប់គណនាការប្រាក់ (% ក្នុងមួយខែ) */
export function monthsEquiv(freq: string, step: number, n: number) {
  return freq === 'month' ? n : Math.round(((n * periodDays(freq, step)) / 30) * 100) / 100;
}
export function freqLabel(freq: string, step: number) {
  return freq === 'custom' ? `រាល់ ${periodDays(freq, step)} ថ្ងៃ` : FREQS.find((x) => x.k === freq)?.label || 'រាល់ខែ';
}
export function freqUnit(freq: string) { return FREQS.find((x) => x.k === freq)?.unit || 'ខែ'; }

// ថ្ងៃបុណ្យជាតិកម្ពុជាដែលថ្ងៃថេរ (MM-DD)។ ថ្ងៃបុណ្យប្ដូរតាមឆ្នាំ (ចូលឆ្នាំ ពិធីបុណ្យភ្ជុំបិណ្ឌ អកអំបុក វិសាខបូជា ។ល។) បន្ថែមក្នុង «ការកំណត់»
export const FIXED_HOLIDAYS = ['01-01', '01-07', '03-08', '04-14', '04-15', '04-16', '05-01', '05-14', '06-18', '09-24', '10-15', '10-29', '11-09'];
export function parseHolidays(extra: string | undefined): Set<string> {
  return new Set((extra || '').split(/[\s,;]+/).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)));
}
export function isHoliday(d: string, extra: Set<string>) { return FIXED_HOLIDAYS.includes(d.slice(5)) || extra.has(d); }
export function dow(d: string) { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)).getUTCDay(); } // 0=អាទិត្យ 6=សៅរ៍

/** skip: 'sat,sun,hol' */
export function buildDates(first: string, n: number, freq: string, step: number, skip: string, extraHolidays?: string): string[] {
  const sk = new Set((skip || '').split(',').filter(Boolean));
  const ex = parseHolidays(extraHolidays);
  const bad = (d: string) => (sk.has('sun') && dow(d) === 0) || (sk.has('sat') && dow(d) === 6) || (sk.has('hol') && isHoliday(d, ex));
  const adj = (d: string) => { let x = d, g = 0; while (bad(x) && g++ < 60) x = addDays(x, 1); return x; };
  const out: string[] = [];
  const pd = periodDays(freq, step);
  if (freq === 'day' || freq === 'custom') {
    let cur = adj(first);
    for (let i = 0; i < n; i++) { out.push(cur); cur = adj(addDays(cur, pd)); }
  } else {
    for (let i = 0; i < n; i++) {
      let d = adj(freq === 'month' ? addMonths(first, i) : addDays(first, i * pd));
      if (out.length && d < out[out.length - 1]) d = out[out.length - 1];
      out.push(d);
    }
  }
  return out;
}
export const SKIP_OPTS: { k: string; label: string }[] = [
  { k: 'sat', label: 'ដកថ្ងៃសៅរ៍' }, { k: 'sun', label: 'ដកថ្ងៃអាទិត្យ' }, { k: 'hol', label: 'ដកថ្ងៃបុណ្យជាតិ' },
];

// ប្រភេទការប្រាក់: d=% ក្នុង១ថ្ងៃ w=% ក្នុង១សប្ដាហ៍ m=% ក្នុង១ខែ t=% សរុប a=ចំនួនលុយសរុប
export const IKINDS: { k: string; label: string }[] = [
  { k: 'd', label: '% ក្នុង ១ ថ្ងៃ' }, { k: 'w', label: '% ក្នុង ១ សប្ដាហ៍' }, { k: 'm', label: '% ក្នុង ១ ខែ' },
  { k: 't', label: '% សរុប (ម្ដងគត់)' }, { k: 'a', label: 'ចំនួនលុយ ($) សរុប' },
];
export function termDays(freq: string, step: number, n: number) { return n * periodDays(freq, step); }
/** ការប្រាក់សរុប ($) */
export function interestAmount(principal: number, rate: number, ik: string, freq: string, step: number, n: number) {
  const td = termDays(freq, step, n);
  if (ik === 'a') return Math.round(rate * 100) / 100;
  if (ik === 't') return Math.round(principal * rate) / 100;
  const units = ik === 'd' ? td : ik === 'w' ? td / 7 : (freq === 'month' ? n : td / 30);
  return Math.round(principal * (rate / 100) * units * 100) / 100;
}
export function rateText(rate: number, ik: string) {
  if (ik === 'a') return '$' + (Number(rate) || 0).toFixed(2) + ' សរុប';
  return `${rate}${IKINDS.find((x) => x.k === ik)?.label || '% ក្នុង ១ ខែ'}`;
}

// ជម្រើសពណ៌ / ទំហំ របស់ទំនិញ
export type Variant = { color: string; size: string; region: string; cost: number; price: number; wholesale: number };
type VKey = { color?: string; size?: string; region?: string };
export const variantLabel = (v?: VKey | null) => (v ? [v.color, v.size, v.region].filter(Boolean).join(' · ') : '');
export function findVariant(vs: Variant[] | undefined, color?: string, size?: string, region?: string) {
  return (vs || []).find((v) => (v.color || '') === (color || '') && (v.size || '') === (size || '') && (v.region || '') === (region || ''));
}
// កូដតំបន់ iPhone (ទូទៅ) — ប្រទេសលក់ដើម
export const REGIONS: [string, string][] = [
  ['LL/A', 'សហរដ្ឋអាមេរិក'], ['ZA/A', 'សិង្ហបុរី'], ['ZP/A', 'ហុងកុង / ម៉ាកាវ'], ['CH/A', 'ចិន'], ['J/A', 'ជប៉ុន'], ['KH/A', 'កូរ៉េខាងត្បូង'],
  ['TA/A', 'តៃវ៉ាន់'], ['ZD/A', 'អាល្លឺម៉ង់ / ស្វីស'], ['X/A', 'អូស្ត្រាលី'], ['B/A', 'អង់គ្លេស'], ['TH/A', 'ថៃ'], ['VN/A', 'វៀតណាម'], ['MY/A', 'ម៉ាឡេស៊ី'],
];
export const regionLabel = (code: string) => { const r = REGIONS.find(([c]) => c === code); return r ? `${r[0]} (${r[1]})` : code; };

// ប្រទេសកំណើតទំនិញ [ឈ្មោះ, កូដ ISO]
export const COUNTRIES: [string, string][] = [
  ['កម្ពុជា', 'KH'], ['ចិន', 'CN'], ['សហរដ្ឋអាមេរិក', 'US'], ['ថៃ', 'TH'], ['វៀតណាម', 'VN'], ['កូរ៉េខាងត្បូង', 'KR'], ['ជប៉ុន', 'JP'], ['ឥណ្ឌា', 'IN'],
  ['ឥណ្ឌូនេស៊ី', 'ID'], ['ម៉ាឡេស៊ី', 'MY'], ['សិង្ហបុរី', 'SG'], ['ហុងកុង', 'HK'], ['តៃវ៉ាន់', 'TW'], ['ហ្វីលីពីន', 'PH'], ['ឡាវ', 'LA'], ['មីយ៉ាន់ម៉ា', 'MM'],
  ['អាល្លឺម៉ង់', 'DE'], ['បារាំង', 'FR'], ['អង់គ្លេស', 'GB'], ['អ៊ីតាលី', 'IT'], ['អេស្ប៉ាញ', 'ES'], ['ហូឡង់', 'NL'], ['ស៊ុយអែត', 'SE'], ['ហ្វាំងឡង់', 'FI'],
  ['អូស្ត្រាលី', 'AU'], ['កាណាដា', 'CA'], ['ម៉ិកស៊ិក', 'MX'], ['ប្រេស៊ីល', 'BR'], ['ទួរគី', 'TR'], ['អាហ្រ្វិកខាងត្បូង', 'ZA'], ['ដូប៉ៃ (អារ៉ាប់រួម)', 'AE'], ['ហុងគ្រី', 'HU'],
];
export const countryCode = (name: string) => COUNTRIES.find(([n]) => n === name.trim())?.[1] || '';
export const originText = (p: { origin?: string; origin_code?: string }) => [p.origin, p.origin_code ? `(${p.origin_code})` : ''].filter(Boolean).join(' ');

// ជម្រើសតាមជាន់: ពណ៌ → ទំហំ → កូដប្រទេស (បង្ហាញតែជាន់ណាដែលមានទិន្នន័យ)
export type VSel = { color: string; size: string; region: string };
export const VDIMS: { k: keyof VSel; l: string }[] = [{ k: 'color', l: 'ពណ៌' }, { k: 'size', l: 'ទំហំ' }, { k: 'region', l: 'កូដប្រទេស' }];
export const variantDims = (vs: Variant[] | undefined) => VDIMS.filter((d) => (vs || []).some((v) => v[d.k]));
export function variantOptions(vs: Variant[], sel: VSel, dim: keyof VSel) {
  const others = VDIMS.filter((d) => d.k !== dim && sel[d.k]);
  return Array.from(new Set(vs.filter((v) => others.every((d) => v[d.k] === sel[d.k])).map((v) => v[dim]).filter(Boolean)));
}
// កែ sel បន្ទាប់ពីជ្រើសមួយ: លុបជាន់ដែលលែងត្រូវ · ជ្រើសស្វ័យប្រវត្តិបើសល់ម្ដង
export function narrowVariant(vs: Variant[], sel: VSel, changed?: keyof VSel): VSel {
  let s = { ...sel };
  for (let pass = 0; pass < 3; pass++) {
    for (const d of variantDims(vs)) {
      if (d.k === changed) continue;
      const opts = variantOptions(vs, s, d.k);
      if (s[d.k] && !opts.includes(s[d.k])) s[d.k] = '';
      if (!s[d.k] && opts.length === 1) s[d.k] = opts[0];
    }
  }
  return s;
}
export const matchVariant = (vs: Variant[], s: VSel) => findVariant(vs, s.color, s.size, s.region);
