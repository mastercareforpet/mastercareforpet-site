-- Migration: Per-user encrypted Google Gemini API key and preferred model
-- Note: SQLite ALTER TABLE ADD COLUMN does not support IF NOT EXISTS; run once per D1 database.

ALTER TABLE users ADD COLUMN gemini_api_key_enc TEXT;
ALTER TABLE users ADD COLUMN gemini_key_mask TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN gemini_model TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN gemini_key_updated_at TEXT;
