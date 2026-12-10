import {
  FEED_CATEGORY_FILTERS,
  pricePerSqft,
  toSqft,
  type CreateListing,
  type ListingCard,
  type ListingDetail,
  type ListingPhoto,
  type ListingsPage,
  type ListListingsQuery,
} from '@yes-broker/schemas';
import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../client';
import { listingMedia, listings, users, type Listing, type User } from '../schema';

type ListingRow = Listing & { posterName: string | null; posterRole: User['role'] };

const POINT = (lat: number, lng: number) =>
  sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;

/** Listing save karo (photos ke saath, ek transaction mein). Rate/sqft aur normalized area yahin bante hain. */
export async function createListing(
  db: Database,
  postedBy: string,
  input: CreateListing,
): Promise<ListingDetail> {
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(listings)
      .values({
        postedBy,
        listingType: input.listingType,
        propertyType: input.propertyType,
        title: input.title,
        description: input.description,
        bhk: input.bhk,
        areaValue: input.area.value,
        areaUnit: input.area.unit,
        areaKind: input.area.kind,
        areaSqft: toSqft(input.area.value, input.area.unit),
        pricePerSqft: pricePerSqft(input.price, input.area),
        plotLengthFt: input.plotDimensions?.lengthFt,
        plotWidthFt: input.plotDimensions?.widthFt,
        floor: input.floor,
        totalFloors: input.totalFloors,
        hasLift: input.hasLift,
        roadWidthFt: input.roadWidthFt,
        isCornerPlot: input.isCornerPlot,
        facing: input.facing,
        price: input.price,
        isNegotiable: input.isNegotiable,
        maintenanceMonthly: input.maintenanceMonthly,
        securityDeposit: input.securityDeposit,
        furnishing: input.furnishing,
        possession: input.possession,
        possessionDate: input.possessionDate,
        ownership: input.ownership,
        propertyAgeYears: input.propertyAgeYears,
        reraNumber: input.reraNumber,
        parkingCount: input.parkingCount,
        availableFrom: input.availableFrom,
        preferredTenants: input.preferredTenants,
        petsAllowed: input.petsAllowed,
        location: { x: input.location.lng, y: input.location.lat },
        address: input.location.address,
        locality: input.location.locality,
        city: input.location.city,
        pincode: input.location.pincode,
        landmark: input.location.landmark,
      })
      .returning({ id: listings.id });

    if (input.photos.length) {
      await tx.insert(listingMedia).values(
        input.photos.map((p, i) => ({
          listingId: row!.id,
          kind: 'photo' as const,
          url: p.url,
          width: p.width,
          height: p.height,
          sortOrder: i,
        })),
      );
    }
    return row!.id;
  });
  return (await getListing(db, id))!;
}

// ---------- Feed (keyset pagination: naye pehle) ----------

function encodeCursor(row: { createdAt: Date; id: string }): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  const [iso, id] = Buffer.from(cursor, 'base64url').toString().split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id };
}

/** LIKE ke special characters (% _) ko literal banao */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listListings(db: Database, query: ListListingsQuery): Promise<ListingsPage> {
  const filters: SQL[] = [eq(listings.status, 'active')];

  if (query.category) {
    const f = FEED_CATEGORY_FILTERS[query.category];
    if (f.listingTypes) filters.push(inArray(listings.listingType, [...f.listingTypes]));
    if (f.propertyTypes) filters.push(inArray(listings.propertyType, [...f.propertyTypes]));
  }
  if (query.city) filters.push(sql`lower(${listings.city}) = lower(${query.city})`);
  if (query.q) {
    const p = likePattern(query.q);
    filters.push(
      sql`(${listings.title} ilike ${p} or ${listings.locality} ilike ${p} or ${listings.city} ilike ${p})`,
    );
  }
  const near =
    query.lat !== undefined && query.lng !== undefined ? { lat: query.lat, lng: query.lng } : null;
  if (near) {
    filters.push(
      sql`ST_DWithin(${listings.location}::geography, ${POINT(near.lat, near.lng)}, ${query.radiusKm * 1000})`,
    );
  }
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;
  if (cursor) {
    filters.push(
      sql`(${listings.createdAt}, ${listings.id}) < (${cursor.createdAt}, ${cursor.id})`,
    );
  }

  const rows = await db
    .select({
      listing: listings,
      posterName: users.name,
      posterRole: users.role,
      distanceKm: near
        ? sql<number>`ST_Distance(${listings.location}::geography, ${POINT(near.lat, near.lng)}) / 1000`
        : sql<null>`null`,
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.postedBy))
    .where(and(...filters))
    .orderBy(desc(listings.createdAt), desc(listings.id))
    .limit(query.limit + 1);

  const page = rows.slice(0, query.limit);
  const photos = await photosFor(
    db,
    page.map((r) => r.listing.id),
  );
  return {
    items: page.map((r) =>
      toCard(
        { ...r.listing, posterName: r.posterName, posterRole: r.posterRole },
        photos.get(r.listing.id) ?? [],
        r.distanceKm === null ? null : Math.round(Number(r.distanceKm) * 10) / 10,
      ),
    ),
    nextCursor: rows.length > query.limit ? encodeCursor(page.at(-1)!.listing) : null,
  };
}

export async function getListing(db: Database, id: string): Promise<ListingDetail | undefined> {
  const [row] = await db
    .select({ listing: listings, posterName: users.name, posterRole: users.role })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.postedBy))
    .where(eq(listings.id, id));
  if (!row) return undefined;
  const photos = (await photosFor(db, [id])).get(id) ?? [];
  const l = row.listing;
  return {
    ...toCard({ ...l, posterName: row.posterName, posterRole: row.posterRole }, photos, null),
    description: l.description,
    plotDimensions:
      l.plotLengthFt !== null && l.plotWidthFt !== null
        ? { lengthFt: l.plotLengthFt, widthFt: l.plotWidthFt }
        : null,
    hasLift: l.hasLift,
    roadWidthFt: l.roadWidthFt,
    isCornerPlot: l.isCornerPlot,
    facing: l.facing,
    maintenanceMonthly: l.maintenanceMonthly,
    securityDeposit: l.securityDeposit,
    furnishing: l.furnishing,
    possession: l.possession,
    possessionDate: l.possessionDate,
    ownership: l.ownership,
    propertyAgeYears: l.propertyAgeYears,
    reraNumber: l.reraNumber,
    parkingCount: l.parkingCount,
    availableFrom: l.availableFrom,
    preferredTenants: l.preferredTenants,
    petsAllowed: l.petsAllowed,
    address: l.address,
    pincode: l.pincode,
    landmark: l.landmark,
    photos,
  };
}

async function photosFor(db: Database, ids: string[]): Promise<Map<string, ListingPhoto[]>> {
  const map = new Map<string, ListingPhoto[]>();
  if (!ids.length) return map;
  const rows = await db
    .select()
    .from(listingMedia)
    .where(and(inArray(listingMedia.listingId, ids), eq(listingMedia.kind, 'photo')))
    .orderBy(asc(listingMedia.sortOrder));
  for (const m of rows) {
    const list = map.get(m.listingId) ?? [];
    list.push({ url: m.url, width: m.width, height: m.height });
    map.set(m.listingId, list);
  }
  return map;
}

function toCard(l: ListingRow, photos: ListingPhoto[], distanceKm: number | null): ListingCard {
  return {
    id: l.id,
    status: l.status,
    listingType: l.listingType,
    propertyType: l.propertyType,
    title: l.title,
    bhk: l.bhk,
    areaValue: l.areaValue,
    areaUnit: l.areaUnit,
    areaKind: l.areaKind,
    areaSqft: l.areaSqft,
    floor: l.floor,
    totalFloors: l.totalFloors,
    price: l.price,
    pricePerSqft: l.pricePerSqft,
    isNegotiable: l.isNegotiable,
    locality: l.locality,
    city: l.city,
    location: { lat: l.location.y, lng: l.location.x },
    coverPhoto: photos[0] ?? null,
    photoCount: photos.length,
    postedBy: { id: l.postedBy, name: l.posterName, role: l.posterRole },
    createdAt: l.createdAt.toISOString(),
    distanceKm,
  };
}
