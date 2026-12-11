DROP INDEX "listings_price_idx";--> statement-breakpoint
DROP INDEX "listings_search_idx";--> statement-breakpoint
ALTER TABLE "listings" ALTER COLUMN "property_types" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "listings_search_idx" ON "listings" USING btree ("status","city");--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "listing_type";--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "property_type";--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "price";--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "price_per_sqft";--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "security_deposit";