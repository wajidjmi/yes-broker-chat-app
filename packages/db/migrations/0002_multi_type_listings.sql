CREATE TABLE "listing_offers" (
	"listing_id" uuid NOT NULL,
	"listing_type" "listing_type" NOT NULL,
	"price" bigint NOT NULL,
	"price_per_sqft" integer NOT NULL,
	"security_deposit" bigint,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "listing_offers_listing_id_listing_type_pk" PRIMARY KEY("listing_id","listing_type")
);
--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "property_types" "property_type"[];--> statement-breakpoint
ALTER TABLE "listing_offers" ADD CONSTRAINT "listing_offers_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listing_offers_type_price_idx" ON "listing_offers" USING btree ("listing_type","price");--> statement-breakpoint
CREATE INDEX "listings_property_types_gin" ON "listings" USING gin ("property_types");--> statement-breakpoint
-- Purani listings ka data naye format mein: ek offer (listing type + price) aur property_types = [property_type]
INSERT INTO "listing_offers" ("listing_id", "listing_type", "price", "price_per_sqft", "security_deposit", "sort_order")
SELECT "id", "listing_type", "price", "price_per_sqft", "security_deposit", 0 FROM "listings";--> statement-breakpoint
UPDATE "listings" SET "property_types" = ARRAY["property_type"];
