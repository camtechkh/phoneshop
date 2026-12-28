// shared (client + server): modules, roles, permission rules
export const MODULES: { k: string; l: string }[] = [
  { k: 'dashboard', l: 'ផ្ទាំងគ្រប់គ្រង' }, { k: 'sales', l: 'លក់ (POS) / ប្រវត្តិលក់' }, { k: 'buys', l: 'ទិញចូល' },
  { k: 'parties', l: 'អតិថិជន / អ្នកផ្គត់ផ្គង់' }, { k: 'stock', l: 'ស្ដុក / មុខទំនិញ / IMEI' }, { k: 'debts', l: 'ជំពាក់ / ការបង់ប្រាក់' },
  { k: 'installment', l: 'បង់រំលោះ / តាមទារ' }, { k: 'repair', l: 'ជួសជុល' }, { k: 'finance', l: 'ចំណូល / ចំណាយ' },
  { k: 'reports', l: 'របាយការណ៍' }, { k: 'closing', l: 'បិទបញ្ជី' }, { k: 'staff', l: 'បុគ្គលិក' },
  { k: 'settings', l: 'ការកំណត់ / បម្រុងទុក' }, { k: 'users', l: 'អ្នកប្រើ និងសិទ្ធិ' }, { k: 'edit', l: 'សិទ្ធិកែប្រែទិន្នន័យ' }, { k: 'delete', l: 'សិទ្ធិលុប' },
];
export const ALL_PERMS = MODULES.map((m) => m.k);
export const ROLES: { k: string; l: string }[] = [
  { k: 'admin', l: 'អ្នកគ្រប់គ្រងប្រព័ន្ធ (Admin)' }, { k: 'manager', l: 'អ្នកគ្រប់គ្រង' }, { k: 'seller', l: 'អ្នកលក់' },
  { k: 'technician', l: 'ជាងជួសជុល' }, { k: 'accountant', l: 'គណនេយ្យ' },
];
export const roleLabel = (k: string) => ROLES.find((r) => r.k === k)?.l || k;
export const DEFAULT_ROLE_PERMS: Record<string, string[]> = {
  admin: ALL_PERMS,
  manager: ALL_PERMS.filter((p) => p !== 'users'),
  seller: ['dashboard', 'sales', 'parties', 'debts', 'installment'],
  technician: ['dashboard', 'repair', 'edit'],
  accountant: ['dashboard', 'buys', 'debts', 'finance', 'reports', 'closing', 'edit'],
};

const PATHS: [string, string][] = [
  ['/sales', 'sales'], ['/history', 'sales'], ['/buys', 'buys'], ['/suppliers', 'parties'], ['/customers', 'parties'],
  ['/products', 'stock'], ['/stock', 'stock'], ['/devices', 'stock'], ['/stockout', 'stock'], ['/debts', 'debts'], ['/payments', 'debts'],
  ['/contracts', 'installment'], ['/schedule', 'installment'], ['/collect', 'installment'], ['/repairs', 'repair'],
  ['/income', 'finance'], ['/expense', 'finance'], ['/reports', 'reports'], ['/closing', 'closing'], ['/staff', 'staff'],
  ['/settings', 'settings'], ['/users', 'users'],
];
export function pathModule(path: string): string | null {
  if (path === '/') return 'dashboard';
  for (const [p, m] of PATHS) if (path === p || path.startsWith(p + '/')) return m;
  return null;
}

// null = any logged-in user; otherwise any-of modules
const COMMON = new Set(['products.list', 'products.get', 'products.nextCode', 'customers.list', 'suppliers.list', 'staff.list', 'lists.get', 'settings.get', 'app.boot', 'devices.available', 'devices.lookup']);
const RULES: [RegExp, string[]][] = [
  [/^sales\./, ['sales']], [/^buys\./, ['buys']], [/^invoice\./, ['sales', 'buys', 'debts']], [/^payments\./, ['debts', 'sales', 'buys']], [/^debts\./, ['debts']],
  [/^history\./, ['sales']], [/^(products|devices|stockout)\./, ['stock']], [/^(suppliers|customers)\./, ['parties']],
  [/^(contracts|schedule|collect)\./, ['installment']], [/^repairs\./, ['repair']], [/^(income|expense)\./, ['finance']],
  [/^report\./, ['reports']], [/^closing\./, ['closing']], [/^dash\./, ['dashboard']], [/^staff\./, ['staff']],
  [/^(settings|lists|data|backup)\./, ['settings']], [/^(users|roles)\./, ['users']],
];
export function actionModules(action: string, arg?: any): string[] | null {
  if (action.startsWith('auth.')) return null;
  if (action.startsWith('images.')) {
    const t = arg?.type;
    return t === 'product' ? ['stock'] : t === 'contract' ? ['installment'] : ['stock', 'installment'];
  }
  if (COMMON.has(action)) return null;
  for (const [re, m] of RULES) if (re.test(action)) return m;
  return ['users']; // unknown: admin only
}
// សកម្មភាពកែតម្លៃលុយ / ទិន្នន័យសំខាន់ — មានតែ Admin (អ្នកគ្រប់គ្រងប្រព័ន្ធ) ប៉ុណ្ណោះ
export const ADMIN_ONLY = new Set([
  'contracts.update', 'contracts.edit', 'schedule.adjust', 'contracts.reschedule', 'contracts.payments.update', 'contracts.payments.delete',
  'payments.update', 'payments.delete', 'data.reset', 'data.import', 'data.sample',
]);
// ការកែ (មិនមែនបង្កើតថ្មី): *.update ឬ *.save ដែលមាន id / code ហើយមិនមែន isNew
export function needsEdit(action: string, arg?: any) {
  if (action.startsWith('images.')) return false;
  if (/\.update$/.test(action) || action === 'lists.rename') return true;
  if (/\.save$/.test(action) && !/^(settings|roles|users|backup)\./.test(action)) return !arg?.isNew && !!(arg?.id || arg?.code);
  return false;
}
// តារាងសង្ខេបសិទ្ធិតាមប្រភេទទិន្នន័យ (សម្រាប់បង្ហាញក្នុងទំព័រសិទ្ធិ)
export const DATA_RULES: { l: string; m: string; edit: 'perm' | 'admin' | 'no'; del: 'perm' | 'admin' | 'no'; note?: string }[] = [
  { l: 'វិក្កយបត្រលក់', m: 'sales', edit: 'no', del: 'perm', note: 'កែមិនបាន — លុបរួចបង្កើតថ្មី' },
  { l: 'វិក្កយបត្រទិញចូល', m: 'buys', edit: 'no', del: 'perm', note: 'លុបមិនបានបើ IMEI លក់ហើយ' },
  { l: 'ប្រវត្តិទូទាត់វិក្កយបត្រ', m: 'debts', edit: 'admin', del: 'admin' },
  { l: 'មុខទំនិញ', m: 'stock', edit: 'perm', del: 'perm', note: 'លុបមិនបានបើមានប្រតិបត្តិការ' },
  { l: 'ដកស្ដុកចេញ', m: 'stock', edit: 'no', del: 'perm', note: 'កំណត់ត្រាបង់រំលោះ លុបតាមកិច្ចសន្យា' },
  { l: 'អតិថិជន / អ្នកផ្គត់ផ្គង់', m: 'parties', edit: 'perm', del: 'perm' },
  { l: 'កិច្ចសន្យាបង់រំលោះ (ព័ត៌មាន/លក្ខខណ្ឌ)', m: 'installment', edit: 'admin', del: 'perm', note: 'កែលក្ខខណ្ឌ គិតលុយថ្មីចាប់ពីពេលកែ' },
  { l: 'ប្រវត្តិទទួលប្រាក់បង់រំលោះ', m: 'installment', edit: 'admin', del: 'admin', note: 'ប្រាក់ត្រូវគិតឡើងវិញក្នុងតារាង' },
  { l: 'ការជួសជុល', m: 'repair', edit: 'perm', del: 'perm' },
  { l: 'ចំណូល / ចំណាយ (ដៃ)', m: 'finance', edit: 'perm', del: 'perm', note: 'កំណត់ត្រាស្វ័យប្រវត្តិ កែ/លុបមិនបាន' },
  { l: 'បុគ្គលិក', m: 'staff', edit: 'perm', del: 'perm' },
  { l: 'អ្នកប្រើ / សិទ្ធិ', m: 'users', edit: 'perm', del: 'perm', note: 'គណនី Admin កែបានតែ Admin' },
  { l: 'កំណត់ / បញ្ជីជម្រើស', m: 'settings', edit: 'perm', del: 'perm' },
  { l: 'លុបទិន្នន័យគម្រូ / Reset / Import', m: 'settings', edit: 'admin', del: 'admin' },
];
export function needsDelete(action: string) {
  if (action.startsWith('images.')) return false;
  return /\.delete$/.test(action) || /^data\.(reset|import|sample)$/.test(action);
}
export function can(perms: string[], mods: string[] | null) {
  return mods === null || mods.some((m) => perms.includes(m));
}
