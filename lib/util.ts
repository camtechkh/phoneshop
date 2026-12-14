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
