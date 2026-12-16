// shared (client + server): modules, roles, permission rules
export const MODULES: { k: string; l: string }[] = [
  { k: 'dashboard', l: 'ផ្ទាំងគ្រប់គ្រង' }, { k: 'sales', l: 'លក់ (POS) / ប្រវត្តិលក់' }, { k: 'buys', l: 'ទិញចូល' },
  { k: 'parties', l: 'អតិថិជន / អ្នកផ្គត់ផ្គង់' }, { k: 'stock', l: 'ស្ដុក / មុខទំនិញ / IMEI' }, { k: 'debts', l: 'ជំពាក់ / ការបង់ប្រាក់' },
  { k: 'installment', l: 'បង់រំលោះ / តាមទារ' }, { k: 'repair', l: 'ជួសជុល' }, { k: 'finance', l: 'ចំណូល / ចំណាយ' },
  { k: 'reports', l: 'របាយការណ៍' }, { k: 'closing', l: 'បិទបញ្ជី' }, { k: 'staff', l: 'បុគ្គលិក' },
  { k: 'settings', l: 'ការកំណត់ / បម្រុងទុក' }, { k: 'users', l: 'អ្នកប្រើ និងសិទ្ធិ' }, { k: 'delete', l: 'សិទ្ធិលុប' },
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
  technician: ['dashboard', 'repair'],
  accountant: ['dashboard', 'buys', 'debts', 'finance', 'reports', 'closing'],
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
export function needsDelete(action: string) {
  if (action.startsWith('images.')) return false;
  return /\.delete$/.test(action) || /^data\.(reset|import|sample)$/.test(action);
}
export function can(perms: string[], mods: string[] | null) {
  return mods === null || mods.some((m) => perms.includes(m));
}
