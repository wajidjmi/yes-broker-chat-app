-- PostGIS: lat/long aur "near me" search ke liye (drizzle-kit ise khud nahi likhta)
CREATE EXTENSION IF NOT EXISTS postgis;--> statement-breakpoint
CREATE TYPE "public"."area_kind" AS ENUM('carpet', 'built_up', 'super_built_up', 'plot');--> statement-breakpoint
CREATE TYPE "public"."area_unit" AS ENUM('sqft', 'sqm', 'sqyd', 'gaj', 'acre');--> statement-breakpoint
CREATE TYPE "public"."conversation_kind" AS ENUM('direct');--> statement-breakpoint
CREATE TYPE "public"."facing" AS ENUM('north', 'south', 'east', 'west', 'north_east', 'north_west', 'south_east', 'south_west');--> statement-breakpoint
CREATE TYPE "public"."furnishing" AS ENUM('unfurnished', 'semi_furnished', 'fully_furnished');--> statement-breakpoint
CREATE TYPE "public"."listing_status" AS ENUM('draft', 'active', 'sold', 'rented', 'expired', 'removed');--> statement-breakpoint
CREATE TYPE "public"."listing_type" AS ENUM('sale', 'resale', 'rent', 'lease', 'pg');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('photo', 'video', 'floor_plan');--> statement-breakpoint
CREATE TYPE "public"."message_type" AS ENUM('text', 'image', 'listing_card', 'location');--> statement-breakpoint
CREATE TYPE "public"."ownership_type" AS ENUM('freehold', 'leasehold', 'cooperative_society', 'power_of_attorney');--> statement-breakpoint
CREATE TYPE "public"."possession_status" AS ENUM('ready_to_move', 'under_construction');--> statement-breakpoint
CREATE TYPE "public"."property_type" AS ENUM('flat', 'builder_floor', 'independent_house', 'villa', 'plot', 'shop', 'office', 'warehouse', 'agricultural_land');--> statement-breakpoint
CREATE TYPE "public"."tenant_preference" AS ENUM('family', 'bachelor_male', 'bachelor_female', 'company');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('owner', 'broker', 'builder', 'buyer');--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"name" text,
	"role" "user_role",
	"company_name" text,
	"avatar_url" text,
	"is_verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "listing_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"kind" "media_kind" NOT NULL,
	"url" text NOT NULL,
	"width" integer,
	"height" integer,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"posted_by" uuid NOT NULL,
	"status" "listing_status" DEFAULT 'active' NOT NULL,
	"listing_type" "listing_type" NOT NULL,
	"property_type" "property_type" NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"bhk" smallint,
	"area_value" double precision NOT NULL,
	"area_unit" "area_unit" NOT NULL,
	"area_kind" "area_kind" NOT NULL,
	"area_sqft" double precision NOT NULL,
	"plot_length_ft" double precision,
	"plot_width_ft" double precision,
	"floor" smallint,
	"total_floors" smallint,
	"has_lift" boolean,
	"road_width_ft" double precision,
	"is_corner_plot" boolean DEFAULT false NOT NULL,
	"facing" "facing",
	"price" bigint NOT NULL,
	"price_per_sqft" integer NOT NULL,
	"is_negotiable" boolean DEFAULT false NOT NULL,
	"maintenance_monthly" bigint,
	"security_deposit" bigint,
	"furnishing" "furnishing",
	"possession" "possession_status",
	"possession_date" date,
	"ownership" "ownership_type",
	"property_age_years" smallint,
	"rera_number" text,
	"parking_count" smallint,
	"available_from" date,
	"preferred_tenants" "tenant_preference"[],
	"pets_allowed" boolean,
	"location" geometry(point, 4326) NOT NULL,
	"address" text NOT NULL,
	"locality" text NOT NULL,
	"city" text NOT NULL,
	"pincode" text NOT NULL,
	"landmark" text,
	"views_count" integer DEFAULT 0 NOT NULL,
	"leads_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversation_members" (
	"conversation_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"last_delivered_seq" bigint DEFAULT 0 NOT NULL,
	"last_read_seq" bigint DEFAULT 0 NOT NULL,
	"muted_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversation_members_conversation_id_user_id_pk" PRIMARY KEY("conversation_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "conversation_kind" DEFAULT 'direct' NOT NULL,
	"listing_id" uuid,
	"direct_key" text,
	"last_seq" bigint DEFAULT 0 NOT NULL,
	"last_message_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_direct_key_unique" UNIQUE("direct_key")
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"seq" bigint NOT NULL,
	"sender_id" uuid NOT NULL,
	"client_msg_id" uuid NOT NULL,
	"type" "message_type" NOT NULL,
	"body" text,
	"payload" jsonb,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_conversation_seq_uq" UNIQUE("conversation_id","seq"),
	CONSTRAINT "messages_sender_client_msg_uq" UNIQUE("sender_id","client_msg_id")
);
--> statement-breakpoint
ALTER TABLE "listing_media" ADD CONSTRAINT "listing_media_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_posted_by_users_id_fk" FOREIGN KEY ("posted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_members" ADD CONSTRAINT "conversation_members_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_members" ADD CONSTRAINT "conversation_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listing_media_listing_idx" ON "listing_media" USING btree ("listing_id","sort_order");--> statement-breakpoint
CREATE INDEX "listings_location_gist" ON "listings" USING gist ("location");--> statement-breakpoint
CREATE INDEX "listings_search_idx" ON "listings" USING btree ("status","city","listing_type","property_type");--> statement-breakpoint
CREATE INDEX "listings_city_locality_idx" ON "listings" USING btree ("city","locality");--> statement-breakpoint
CREATE INDEX "listings_price_idx" ON "listings" USING btree ("price");--> statement-breakpoint
CREATE INDEX "listings_posted_by_idx" ON "listings" USING btree ("posted_by");--> statement-breakpoint
CREATE INDEX "listings_created_at_idx" ON "listings" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "conversation_members_user_idx" ON "conversation_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "conversations_last_message_idx" ON "conversations" USING btree ("last_message_at");