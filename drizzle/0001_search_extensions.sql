-- Enable trigram similarity extension for typo-tolerant cross-category search.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint

-- Full-text search index over core item text fields.
CREATE INDEX IF NOT EXISTS "items_fts_gin_idx"
  ON "items"
  USING gin (
    to_tsvector(
      'english',
      coalesce("name", '') || ' ' || coalesce("subcategory", '') || ' ' || coalesce("description", '')
    )
  );--> statement-breakpoint

-- Trigram indexes for fuzzy partial matching across items, franchises, characters, manufacturers, and listings.
CREATE INDEX IF NOT EXISTS "items_name_trgm_idx"
  ON "items" USING gin ("name" gin_trgm_ops);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "franchises_name_trgm_idx"
  ON "franchises" USING gin ("name" gin_trgm_ops);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "characters_name_trgm_idx"
  ON "characters" USING gin ("name" gin_trgm_ops);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "manufacturers_name_trgm_idx"
  ON "manufacturers" USING gin ("name" gin_trgm_ops);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "product_listings_title_trgm_idx"
  ON "product_listings" USING gin ("title" gin_trgm_ops);
