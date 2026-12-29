CREATE TYPE "public"."category_slug" AS ENUM('video-games', 'toys-figures', 'movies-tv', 'gaming-hardware', 'other-collectibles');--> statement-breakpoint
CREATE TYPE "public"."country_code" AS ENUM('AU', 'US', 'JP', 'UK');--> statement-breakpoint
CREATE TYPE "public"."currency_code" AS ENUM('AUD', 'USD', 'JPY', 'GBP');--> statement-breakpoint
CREATE TYPE "public"."relationship_type" AS ENUM('belongs_to_franchise', 'features_character', 'manufactured_by', 'part_of_series', 'related_to', 'sequel_to', 'prequel_to', 'based_on', 'compatible_with', 'same_product_different_edition');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('pending_review', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."source_type" AS ENUM('mock', 'api', 'manual', 'affiliate_feed');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('mock', 'community', 'verified');--> statement-breakpoint
CREATE TABLE "character_franchises" (
	"character_id" text NOT NULL,
	"franchise_id" text NOT NULL,
	CONSTRAINT "character_franchises_character_id_franchise_id_pk" PRIMARY KEY("character_id","franchise_id")
);
--> statement-breakpoint
CREATE TABLE "characters" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "characters_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "completed_sales" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"variant_id" text,
	"source_record_id" text,
	"sold_price" numeric(12, 2) NOT NULL,
	"shipping_price" numeric(12, 2),
	"currency" "currency_code" DEFAULT 'AUD' NOT NULL,
	"condition" text NOT NULL,
	"completeness" text NOT NULL,
	"sold_date" date NOT NULL,
	"source_name" text NOT NULL,
	"external_sale_id" text,
	"is_outlier" boolean DEFAULT false NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "completed_sales_sold_positive" CHECK ("completed_sales"."sold_price" > 0),
	CONSTRAINT "completed_sales_shipping_non_negative" CHECK ("completed_sales"."shipping_price" IS NULL OR "completed_sales"."shipping_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "franchise_relations" (
	"franchise_id" text NOT NULL,
	"related_franchise_id" text NOT NULL,
	"relation_label" text,
	CONSTRAINT "franchise_relations_franchise_id_related_franchise_id_pk" PRIMARY KEY("franchise_id","related_franchise_id"),
	CONSTRAINT "franchise_relations_no_self" CHECK ("franchise_relations"."franchise_id" <> "franchise_relations"."related_franchise_id")
);
--> statement-breakpoint
CREATE TABLE "franchises" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "franchises_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "item_characters" (
	"item_id" text NOT NULL,
	"character_id" text NOT NULL,
	CONSTRAINT "item_characters_item_id_character_id_pk" PRIMARY KEY("item_id","character_id")
);
--> statement-breakpoint
CREATE TABLE "item_franchises" (
	"item_id" text NOT NULL,
	"franchise_id" text NOT NULL,
	CONSTRAINT "item_franchises_item_id_franchise_id_pk" PRIMARY KEY("item_id","franchise_id")
);
--> statement-breakpoint
CREATE TABLE "item_images" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"variant_id" text,
	"url" text NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"source_record_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_relationships" (
	"id" text PRIMARY KEY NOT NULL,
	"source_item_id" text NOT NULL,
	"target_item_id" text NOT NULL,
	"type" "relationship_type" NOT NULL,
	"label" text,
	"source_record_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_relationships_no_self" CHECK ("item_relationships"."source_item_id" <> "item_relationships"."target_item_id")
);
--> statement-breakpoint
CREATE TABLE "item_variants" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"slug" text NOT NULL,
	"variant_name" text NOT NULL,
	"region" text NOT NULL,
	"edition" text,
	"packaging_type" text,
	"sku_or_barcode" text,
	"release_year" smallint,
	"variant_attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_variants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" "category_slug" NOT NULL,
	"subcategory" text NOT NULL,
	"manufacturer_id" text NOT NULL,
	"release_year" smallint NOT NULL,
	"region" text NOT NULL,
	"category_attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"source_record_id" text,
	"verification_status" "verification_status" DEFAULT 'mock' NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "manufacturers" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"website_url" text,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manufacturers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "market_estimate_tiers" (
	"id" text PRIMARY KEY NOT NULL,
	"market_estimate_id" text NOT NULL,
	"tier_label" text NOT NULL,
	"completeness_note" text DEFAULT '' NOT NULL,
	"estimated_median" numeric(12, 2) NOT NULL,
	"sample_count" integer DEFAULT 0 NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_estimates" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"variant_id" text,
	"currency" "currency_code" DEFAULT 'AUD' NOT NULL,
	"condition" text NOT NULL,
	"completeness" text NOT NULL,
	"estimated_low" numeric(12, 2) NOT NULL,
	"estimated_median" numeric(12, 2) NOT NULL,
	"estimated_high" numeric(12, 2) NOT NULL,
	"comparable_sales_count" integer DEFAULT 0 NOT NULL,
	"calculation_method" text DEFAULT 'mock_seed' NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_estimates_range_ordered" CHECK ("market_estimates"."estimated_low" <= "market_estimates"."estimated_median" AND "market_estimates"."estimated_median" <= "market_estimates"."estimated_high")
);
--> statement-breakpoint
CREATE TABLE "price_observations" (
	"id" text PRIMARY KEY NOT NULL,
	"listing_id" text NOT NULL,
	"asking_price" numeric(12, 2) NOT NULL,
	"shipping_price" numeric(12, 2),
	"currency" "currency_code" DEFAULT 'AUD' NOT NULL,
	"in_stock" boolean NOT NULL,
	"observed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_observations_asking_non_negative" CHECK ("price_observations"."asking_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "product_listings" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"variant_id" text,
	"retailer_id" text NOT NULL,
	"source_record_id" text,
	"external_listing_id" text,
	"title" text NOT NULL,
	"asking_price" numeric(12, 2) NOT NULL,
	"shipping_price" numeric(12, 2),
	"currency" "currency_code" DEFAULT 'AUD' NOT NULL,
	"condition" text NOT NULL,
	"completeness" text NOT NULL,
	"edition" text,
	"region" text NOT NULL,
	"in_stock" boolean DEFAULT true NOT NULL,
	"listing_url" text NOT NULL,
	"last_checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_listings_asking_non_negative" CHECK ("product_listings"."asking_price" >= 0),
	CONSTRAINT "product_listings_shipping_non_negative" CHECK ("product_listings"."shipping_price" IS NULL OR "product_listings"."shipping_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "retailers" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"country" "country_code" DEFAULT 'AU' NOT NULL,
	"website_url" text NOT NULL,
	"affiliate_network" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "retailers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "source_records" (
	"id" text PRIMARY KEY NOT NULL,
	"source_name" text NOT NULL,
	"source_type" "source_type" DEFAULT 'mock' NOT NULL,
	"external_id" text,
	"external_url" text,
	"raw_payload" jsonb,
	"verification_status" "verification_status" DEFAULT 'mock' NOT NULL,
	"review_status" "review_status" DEFAULT 'approved' NOT NULL,
	"is_mock_data" boolean DEFAULT false NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "character_franchises" ADD CONSTRAINT "character_franchises_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_franchises" ADD CONSTRAINT "character_franchises_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "completed_sales" ADD CONSTRAINT "completed_sales_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "completed_sales" ADD CONSTRAINT "completed_sales_variant_id_item_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."item_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "completed_sales" ADD CONSTRAINT "completed_sales_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "franchise_relations" ADD CONSTRAINT "franchise_relations_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "franchise_relations" ADD CONSTRAINT "franchise_relations_related_franchise_id_franchises_id_fk" FOREIGN KEY ("related_franchise_id") REFERENCES "public"."franchises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_characters" ADD CONSTRAINT "item_characters_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_characters" ADD CONSTRAINT "item_characters_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_franchises" ADD CONSTRAINT "item_franchises_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_franchises" ADD CONSTRAINT "item_franchises_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_variant_id_item_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."item_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_relationships" ADD CONSTRAINT "item_relationships_source_item_id_items_id_fk" FOREIGN KEY ("source_item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_relationships" ADD CONSTRAINT "item_relationships_target_item_id_items_id_fk" FOREIGN KEY ("target_item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_relationships" ADD CONSTRAINT "item_relationships_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_variants" ADD CONSTRAINT "item_variants_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_manufacturer_id_manufacturers_id_fk" FOREIGN KEY ("manufacturer_id") REFERENCES "public"."manufacturers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_estimate_tiers" ADD CONSTRAINT "market_estimate_tiers_market_estimate_id_market_estimates_id_fk" FOREIGN KEY ("market_estimate_id") REFERENCES "public"."market_estimates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_estimates" ADD CONSTRAINT "market_estimates_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_estimates" ADD CONSTRAINT "market_estimates_variant_id_item_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."item_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_observations" ADD CONSTRAINT "price_observations_listing_id_product_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."product_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_listings" ADD CONSTRAINT "product_listings_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_listings" ADD CONSTRAINT "product_listings_variant_id_item_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."item_variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_listings" ADD CONSTRAINT "product_listings_retailer_id_retailers_id_fk" FOREIGN KEY ("retailer_id") REFERENCES "public"."retailers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_listings" ADD CONSTRAINT "product_listings_source_record_id_source_records_id_fk" FOREIGN KEY ("source_record_id") REFERENCES "public"."source_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "character_franchises_franchise_idx" ON "character_franchises" USING btree ("franchise_id");--> statement-breakpoint
CREATE INDEX "characters_name_idx" ON "characters" USING btree ("name");--> statement-breakpoint
CREATE INDEX "completed_sales_item_date_idx" ON "completed_sales" USING btree ("item_id","sold_date");--> statement-breakpoint
CREATE UNIQUE INDEX "completed_sales_source_external_idx" ON "completed_sales" USING btree ("source_name","external_sale_id") WHERE "completed_sales"."external_sale_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "franchise_relations_related_idx" ON "franchise_relations" USING btree ("related_franchise_id");--> statement-breakpoint
CREATE INDEX "franchises_name_idx" ON "franchises" USING btree ("name");--> statement-breakpoint
CREATE INDEX "item_characters_character_idx" ON "item_characters" USING btree ("character_id","item_id");--> statement-breakpoint
CREATE INDEX "item_franchises_franchise_idx" ON "item_franchises" USING btree ("franchise_id","item_id");--> statement-breakpoint
CREATE INDEX "item_images_item_sort_idx" ON "item_images" USING btree ("item_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "item_relationships_unique_idx" ON "item_relationships" USING btree ("source_item_id","target_item_id","type");--> statement-breakpoint
CREATE INDEX "item_relationships_source_idx" ON "item_relationships" USING btree ("source_item_id");--> statement-breakpoint
CREATE INDEX "item_relationships_target_idx" ON "item_relationships" USING btree ("target_item_id");--> statement-breakpoint
CREATE INDEX "item_variants_item_idx" ON "item_variants" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "item_variants_sku_idx" ON "item_variants" USING btree ("sku_or_barcode");--> statement-breakpoint
CREATE INDEX "items_category_subcategory_idx" ON "items" USING btree ("category","subcategory");--> statement-breakpoint
CREATE INDEX "items_manufacturer_idx" ON "items" USING btree ("manufacturer_id");--> statement-breakpoint
CREATE INDEX "items_release_year_idx" ON "items" USING btree ("release_year");--> statement-breakpoint
CREATE INDEX "items_category_attributes_gin_idx" ON "items" USING gin ("category_attributes");--> statement-breakpoint
CREATE INDEX "manufacturers_name_idx" ON "manufacturers" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "market_estimate_tiers_estimate_label_idx" ON "market_estimate_tiers" USING btree ("market_estimate_id","tier_label");--> statement-breakpoint
CREATE INDEX "market_estimate_tiers_estimate_sort_idx" ON "market_estimate_tiers" USING btree ("market_estimate_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "market_estimates_scope_unique_idx" ON "market_estimates" USING btree ("item_id",COALESCE("variant_id", ''),"currency","condition","completeness");--> statement-breakpoint
CREATE INDEX "market_estimates_item_idx" ON "market_estimates" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "price_observations_listing_observed_idx" ON "price_observations" USING btree ("listing_id","observed_at");--> statement-breakpoint
CREATE INDEX "product_listings_item_stock_idx" ON "product_listings" USING btree ("item_id","in_stock");--> statement-breakpoint
CREATE INDEX "product_listings_retailer_idx" ON "product_listings" USING btree ("retailer_id");--> statement-breakpoint
CREATE INDEX "product_listings_currency_price_idx" ON "product_listings" USING btree ("currency","asking_price");--> statement-breakpoint
CREATE UNIQUE INDEX "product_listings_retailer_external_idx" ON "product_listings" USING btree ("retailer_id","external_listing_id") WHERE "product_listings"."external_listing_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "retailers_country_active_idx" ON "retailers" USING btree ("country","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "source_records_source_external_idx" ON "source_records" USING btree ("source_name","external_id") WHERE "source_records"."external_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "source_records_review_status_idx" ON "source_records" USING btree ("review_status");