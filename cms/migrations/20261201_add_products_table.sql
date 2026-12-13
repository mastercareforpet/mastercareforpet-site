-- Migration: add products table for staff/admin editable product catalog
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'phu-kien',
  price_int INTEGER NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT 'MasterCare For Pet',
  pack TEXT NOT NULL DEFAULT 'Tiêu chuẩn chính hãng',
  pet TEXT NOT NULL DEFAULT 'Chó & Mèo',
  origin TEXT NOT NULL DEFAULT 'Chính hãng — Giao hàng toàn quốc',
  description_html TEXT NOT NULL DEFAULT '',
  seo_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','hidden')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_cat_status ON products(category, status, sort_order ASC, id ASC);
