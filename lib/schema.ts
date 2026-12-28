export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS settings(key text PRIMARY KEY, value text);
CREATE TABLE IF NOT EXISTS counters(name text PRIMARY KEY, val bigint NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS lists(
  kind text NOT NULL, value text NOT NULL, sort int NOT NULL DEFAULT 0, PRIMARY KEY(kind, value)
);
CREATE TABLE IF NOT EXISTS products(
  code text PRIMARY KEY,
  name text NOT NULL,
  brand text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  model text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT 'គ្រឿង',
  cost numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  wholesale numeric NOT NULL DEFAULT 0,
  min_stock numeric NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '',
  warranty int NOT NULL DEFAULT 0,
  track_imei boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS devices(
  imei text PRIMARY KEY,
  product_code text NOT NULL,
  status text NOT NULL DEFAULT 'stock',
  purchase_inv text NOT NULL DEFAULT '',
  sale_inv text NOT NULL DEFAULT '',
  contract text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS devices_prod ON devices(product_code, status);
CREATE TABLE IF NOT EXISTS suppliers(
  id serial PRIMARY KEY, name text UNIQUE NOT NULL, phone text NOT NULL DEFAULT '', address text NOT NULL DEFAULT '', note text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS customers(
  id serial PRIMARY KEY, name text UNIQUE NOT NULL, phone text NOT NULL DEFAULT '', address text NOT NULL DEFAULT '', note text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS invoices(
  inv_no text PRIMARY KEY,
  type text NOT NULL,
  date date NOT NULL,
  party text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  staff text NOT NULL DEFAULT '',
  method text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  rate numeric NOT NULL DEFAULT 4100,
  paid_init numeric NOT NULL DEFAULT 0,
  paid_init_khr numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoices_date ON invoices(type, date);
CREATE TABLE IF NOT EXISTS invoice_lines(
  id serial PRIMARY KEY,
  inv_no text NOT NULL REFERENCES invoices(inv_no) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  free boolean NOT NULL DEFAULT false,
  cost numeric NOT NULL DEFAULT 0,
  imeis text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS invoice_lines_inv ON invoice_lines(inv_no);
CREATE INDEX IF NOT EXISTS invoice_lines_code ON invoice_lines(code);
CREATE TABLE IF NOT EXISTS payments(
  id serial PRIMARY KEY,
  date date NOT NULL,
  type text NOT NULL,
  inv_no text NOT NULL REFERENCES invoices(inv_no) ON DELETE CASCADE,
  amount numeric NOT NULL DEFAULT 0,
  amount_khr numeric NOT NULL DEFAULT 0,
  method text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS contracts(
  code text PRIMARY KEY,
  date date NOT NULL,
  customer text NOT NULL,
  phone text NOT NULL DEFAULT '',
  id_no text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  guarantor text NOT NULL DEFAULT '',
  g_phone text NOT NULL DEFAULT '',
  product_code text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  imei text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0,
  down numeric NOT NULL DEFAULT 0,
  rate_pct numeric NOT NULL DEFAULT 0,
  months int NOT NULL DEFAULT 1,
  first_date date NOT NULL,
  total numeric NOT NULL DEFAULT 0,
  staff text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS schedule(
  id serial PRIMARY KEY,
  contract text NOT NULL REFERENCES contracts(code) ON DELETE CASCADE,
  no int NOT NULL,
  due date NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  paid_date date
);
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS freq text NOT NULL DEFAULT 'month';
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS step_days int NOT NULL DEFAULT 30;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS skip text NOT NULL DEFAULT '';
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS interest_kind text NOT NULL DEFAULT 'm';
CREATE TABLE IF NOT EXISTS product_variants(
  id serial PRIMARY KEY,
  product_code text NOT NULL,
  color text NOT NULL DEFAULT '',
  size text NOT NULL DEFAULT '',
  cost numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  wholesale numeric NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS product_variants_code ON product_variants(product_code);
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS region text NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS origin_code text NOT NULL DEFAULT '';
ALTER TABLE invoice_lines ADD COLUMN IF NOT EXISTS variant text NOT NULL DEFAULT '';
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS variant text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS contract_items(
  id serial PRIMARY KEY,
  contract text NOT NULL REFERENCES contracts(code) ON DELETE CASCADE,
  no int NOT NULL DEFAULT 1,
  product_code text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  variant text NOT NULL DEFAULT '',
  imei text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS contract_items_ct ON contract_items(contract, no);
INSERT INTO contract_items(contract,no,product_code,product_name,variant,imei,price)
  SELECT c.code,1,c.product_code,c.product_name,c.variant,c.imei,c.price FROM contracts c
  WHERE NOT EXISTS (SELECT 1 FROM contract_items i WHERE i.contract=c.code);
CREATE INDEX IF NOT EXISTS schedule_ct ON schedule(contract, no);
CREATE INDEX IF NOT EXISTS schedule_due ON schedule(due);
CREATE TABLE IF NOT EXISTS repairs(
  code text PRIMARY KEY,
  date date NOT NULL,
  customer text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  device text NOT NULL DEFAULT '',
  imei text NOT NULL DEFAULT '',
  issue text NOT NULL DEFAULT '',
  labor numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'កំពុងជួសជុល',
  date_out date,
  tech text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS stock_out(
  id serial PRIMARY KEY,
  date date NOT NULL,
  type text NOT NULL DEFAULT '',
  ref text NOT NULL DEFAULT '',
  code text NOT NULL,
  name text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  staff text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS stock_out_code ON stock_out(code);
CREATE TABLE IF NOT EXISTS income(
  id serial PRIMARY KEY,
  date date NOT NULL,
  category text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  method text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'manual',
  ref text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS expense(
  id serial PRIMARY KEY,
  date date NOT NULL,
  category text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  method text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'manual',
  ref text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS staff(
  id serial PRIMARY KEY,
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  start_date date,
  salary numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'កំពុងធ្វើការ',
  note text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS users(
  id serial PRIMARY KEY,
  username text UNIQUE NOT NULL,
  name text NOT NULL DEFAULT '',
  pw_hash text NOT NULL,
  role text NOT NULL DEFAULT 'seller',
  active boolean NOT NULL DEFAULT true,
  must_change boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login timestamptz
);
CREATE TABLE IF NOT EXISTS images(
  id serial PRIMARY KEY,
  owner_type text NOT NULL,
  owner_id text NOT NULL,
  label text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  thumb text NOT NULL DEFAULT '',
  data text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS images_owner ON images(owner_type, owner_id);
`;
