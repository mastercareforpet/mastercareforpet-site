-- Migration: Dynamic categories for both products and blog posts
-- Idempotent: safe to re-run multiple times on existing D1 databases.

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('product','post')),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','hidden')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(type, slug)
);

CREATE INDEX IF NOT EXISTS idx_categories_type_status ON categories(type, status, sort_order ASC, id ASC);

-- Seed 5 existing product categories
INSERT OR IGNORE INTO categories (type, slug, name, icon, sort_order, status) VALUES
  ('product', 'sua-tam-nuoc-hoa', 'Sữa tắm & Nước hoa', '🧴', 1, 'active'),
  ('product', 've-ran-tai-mat', 'Ve rận & Tai Mắt', '🛡️', 2, 'active'),
  ('product', 'hat-dinh-duong', 'Hạt & Dinh dưỡng', '🥣', 3, 'active'),
  ('product', 'banh-thuong-say-kho', 'Bánh thưởng & Sấy khô', '🥩', 4, 'active'),
  ('product', 'phu-kien', 'Phụ kiện', '🐾', 5, 'active');

-- Seed 3 existing post categories
INSERT OR IGNORE INTO categories (type, slug, name, icon, sort_order, status) VALUES
  ('post', 'tin-tuc', 'Tin tức', '', 1, 'active'),
  ('post', 'kien-thuc-ve-thu-cung', 'Kiến thức về thú cưng', '', 2, 'active'),
  ('post', 'bi-quyet-cham-soc', 'Bí quyết chăm sóc', '', 3, 'active');
