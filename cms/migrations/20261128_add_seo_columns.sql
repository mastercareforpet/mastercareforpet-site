-- Migration: Bo sung cac cot SEO chuan WordPress (Yoast/RankMath) cho bang posts
ALTER TABLE posts ADD COLUMN cover_image_alt TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN focus_keyword TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN seo_title TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN meta_description TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN seo_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN readability_status TEXT NOT NULL DEFAULT 'ok';
