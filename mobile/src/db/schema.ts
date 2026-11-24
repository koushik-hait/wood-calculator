export const SCHEMA_V1_SQL = `
CREATE TABLE IF NOT EXISTS wood_species (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  default_rate_per_cft REAL NOT NULL DEFAULT 0,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK(is_favorite IN (0, 1))
);

CREATE TABLE IF NOT EXISTS lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'INR',
  total_cft REAL NOT NULL DEFAULT 0,
  total_cbm REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lots_created_at ON lots(created_at DESC);

CREATE TABLE IF NOT EXISTS lot_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lot_id INTEGER NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  calc_type TEXT NOT NULL CHECK(calc_type IN ('round_log', 'sawn_timber', 'standing_tree')),
  wood_species_id INTEGER REFERENCES wood_species(id) ON DELETE SET NULL,
  unit_system TEXT NOT NULL CHECK(unit_system IN ('imperial', 'metric')),
  length_ft REAL NOT NULL,
  girth_in REAL,
  width_in REAL,
  thickness_in REAL,
  taper_factor REAL NOT NULL DEFAULT 1.0 CHECK(taper_factor >= 0.70 AND taper_factor <= 1.00),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity >= 1),
  rate_per_cft REAL NOT NULL DEFAULT 0 CHECK(rate_per_cft >= 0),
  volume_cft REAL NOT NULL,
  amount REAL NOT NULL,
  input_source TEXT NOT NULL CHECK(input_source IN ('manual', 'voice')),
  raw_transcript TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lot_items_lot_id ON lot_items(lot_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
