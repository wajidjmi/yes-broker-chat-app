import {
  closedStatusFor,
  FEED_CATEGORY_FILTERS,
  MAX_BHK_FILTER,
  pricePerSqft,
  toSqft,
  type CreateListing,
  type ListingCard,
  type ListingDetail,
  type ListingPhoto,
  type ListingsPage,
  type ListListingsQuery,
  type MyListing,
} from '@yes-broker/schemas';
import { and, asc, desc, eq, gte, inArray, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../client';
import { conversations, listingMedia, listings, users, type Listing, type User } from '../schema';

type ListingRow = Listing & { posterName: string | null; posterRole: User['role'] };

const POINT = (lat: number, lng: number) =>
  sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Input → table columns. Create aur edit dono yahi use karte hain.
 * Optional field khaali = NULL (edit pe purani value hat jaati hai — poora form hi nayi value hai).
 */
function listingColumns(input: CreateListing) {
  return {
    listingType: input.listingType,
    propertyType: input.propertyType,
    title: input.title,
    description: input.description ?? null,
    bhk: input.bhk ?? null,
    areaValue: input.area.value,
    areaUnit: input.area.unit,
    areaKind: input.area.kind,
    areaSqft: toSqft(input.area.value, input.area.unit),
    pricePerSqft: pricePerSqft(input.price, input.area),
    plotLengthFt: input.plotDimensions?.lengthFt ?? null,
    plotWidthFt: input.plotDimensions?.widthFt ?? null,
    floor: input.floor ?? null,
    totalFloors: input.totalFloors ?? null,
    hasLift: input.hasLift ?? null,
    roadWidthFt: input.roadWidthFt ?? null,
    isCornerPlot: input.isCornerPlot,
    facing: input.facing ?? null,
    price: input.price,
    isNegotiable: input.isNegotiable,
    maintenanceMonthly: input.maintenanceMonthly ?? null,
    securityDeposit: input.securityDeposit ?? null,
    furnishing: input.furnishing ?? null,
    possession: input.possession ?? null,
    possessionDate: input.possessionDate ?? null,
    ownership: input.ownership ?? null,
    propertyAgeYears: input.propertyAgeYears ?? null,
    reraNumber: input.reraNumber ?? null,
    parkingCount: input.parkingCount ?? null,
    availableFrom: input.availableFrom ?? null,
    preferredTenants: input.preferredTenants ?? null,
    petsAllowed: input.petsAllowed ?? null,
    location: { x: input.location.lng, y: input.location.lat },
    address: input.location.address,
    locality: input.location.locality,
    city: input.location.city,
    pincode: input.location.pincode,
    landmark: input.location.landmark ?? null,
  };
}

/** Photos us order mein (pehli = cover) — purani hata ke nayi list */
async function replacePhotos(tx: Tx, listingId: string, photos: CreateListing['photos']) {
  await tx
    .delete(listingMedia)
    .where(and(eq(listingMedia.listingId, listingId), eq(listingMedia.kind, 'photo')));
  if (!photos.length) return;
  await tx.insert(listingMedia).values(
    photos.map((p, i) => ({
      listingId,
      kind: 'photo' as const,
      url: p.url,
      width: p.width,
      height: p.height,
      sortOrder: i,
    })),
  );
}

/** Listing save karo (photos ke saath, ek transaction mein). Rate/sqft aur normalized area yahin bante hain. */
export async function createListing(
  db: Database,
  postedBy: string,
  input: CreateListing,
): Promise<ListingDetail> {
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(listings)
      .values({ postedBy, ...listingColumns(input) })
      .returning({ id: listings.id });
    await replacePhotos(tx, row!.id, input.photos);
    return row!.id;
  });
  return (await getListing(db, id))!;
}

export type UpdateListingResult =
  { ok: true; listing: ListingDetail } | { ok: false; reason: 'not_found' | 'forbidden' };

/** Apni listing edit: poora form dobara (wahi validation), photos nayi list. Status, views, post date same. */
export async function updateListing(
  db: Database,
  userId: string,
  listingId: string,
  input: CreateListing,
): Promise<UpdateListingResult> {
  const [row] = await db
    .select({ postedBy: listings.postedBy, status: listings.status })
    .from(listings)
    .where(eq(listings.id, listingId));
  if (!row || row.status === 'removed') return { ok: false, reason: 'not_found' };
  if (row.postedBy !== userId) return { ok: false, reason: 'forbidden' };
  await db.transaction(async (tx) => {
    await tx.update(listings).set(listingColumns(input)).where(eq(listings.id, listingId));
    await replacePhotos(tx, listingId, input.photos);
  });
  return { ok: true, listing: (await getListing(db, listingId))! };
}

// ---------- Feed / search (keyset pagination) ----------

type Sort = ListListingsQuery['sort'];

/** Cursor mein sort ka value + id — naye listings aate rahein to bhi agla page sahi */
function encodeCursor(sort: Sort, row: Listing): string {
  const value = sort === 'newest' ? row.createdAt.toISOString() : row.price;
  return Buffer.from(JSON.stringify({ s: sort, v: value, id: row.id })).toString('base64url');
}

function decodeCursor(cursor: string, sort: Sort): { value: string | number; id: string } | null {
  try {
    const c = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as Record<string, unknown>;
    if (c.s !== sort || typeof c.id !== 'string') return null;
    if (
      sort === 'newest'
        ? typeof c.v !== 'string' || Number.isNaN(Date.parse(c.v))
        : typeof c.v !== 'number'
    ) {
      return null;
    }
    return { value: c.v as string | number, id: c.id };
  } catch {
    return null;
  }
}

/** LIKE ke special characters (% _) ko literal banao */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Saare filters (cursor ke bina) — page aur total count dono yahi use karte hain */
function feedFilters(query: ListListingsQuery) {
  const filters: SQL[] = [eq(listings.status, 'active')];

  if (query.category) {
    const f = FEED_CATEGORY_FILTERS[query.category];
    if (f.listingTypes) filters.push(inArray(listings.listingType, [...f.listingTypes]));
    if (f.propertyTypes) filters.push(inArray(listings.propertyType, [...f.propertyTypes]));
  }
  if (query.listingTypes) filters.push(inArray(listings.listingType, query.listingTypes));
  if (query.propertyTypes) filters.push(inArray(listings.propertyType, query.propertyTypes));
  if (query.bhk) {
    const exact = query.bhk.filter((b) => b < MAX_BHK_FILTER);
    const orMore = query.bhk.includes(MAX_BHK_FILTER);
    const parts = [
      ...(exact.length ? [inArray(listings.bhk, exact)] : []),
      ...(orMore ? [gte(listings.bhk, MAX_BHK_FILTER)] : []),
    ];
    filters.push(parts.length === 1 ? parts[0]! : or(...parts)!);
  }
  if (query.minPrice !== undefined) filters.push(gte(listings.price, query.minPrice));
  if (query.maxPrice !== undefined) filters.push(lte(listings.price, query.maxPrice));
  if (query.minAreaSqft !== undefined) filters.push(gte(listings.areaSqft, query.minAreaSqft));
  if (query.maxAreaSqft !== undefined) filters.push(lte(listings.areaSqft, query.maxAreaSqft));
  if (query.postedBy) filters.push(inArray(users.role, query.postedBy));
  if (query.readyToMove) filters.push(eq(listings.possession, 'ready_to_move'));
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
  return { filters, near };
}

const ORDER: Record<Sort, SQL[]> = {
  newest: [desc(listings.createdAt), desc(listings.id)],
  price_asc: [asc(listings.price), asc(listings.id)],
  price_desc: [desc(listings.price), desc(listings.id)],
};

function afterCursor(sort: Sort, c: { value: string | number; id: string }): SQL {
  if (sort === 'newest')
    return sql`(${listings.createdAt}, ${listings.id}) < (${new Date(c.value)}, ${c.id})`;
  if (sort === 'price_asc') return sql`(${listings.price}, ${listings.id}) > (${c.value}, ${c.id})`;
  return sql`(${listings.price}, ${listings.id}) < (${c.value}, ${c.id})`;
}

export async function listListings(db: Database, query: ListListingsQuery): Promise<ListingsPage> {
  const { filters, near } = feedFilters(query);
  const cursor = query.cursor ? decodeCursor(query.cursor, query.sort) : null;
  const pageFilters = cursor ? [...filters, afterCursor(query.sort, cursor)] : filters;

  const [rows, total] = await Promise.all([
    db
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
      .where(and(...pageFilters))
      .orderBy(...ORDER[query.sort])
      .limit(query.limit + 1),
    query.cursor
      ? Promise.resolve(null)
      : db
          .select({ n: sql<number>`count(*)::int` })
          .from(listings)
          .innerJoin(users, eq(users.id, listings.postedBy))
          .where(and(...filters))
          .then(([r]) => r?.n ?? 0),
  ]);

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
    nextCursor: rows.length > query.limit ? encodeCursor(query.sort, page.at(-1)!.listing) : null,
    total,
  };
}

/** Detail khuli → views +1 (apni listing dekhne pe nahi) */
export async function recordListingView(db: Database, listingId: string, viewerId: string) {
  await db
    .update(listings)
    .set({ viewsCount: sql`${listings.viewsCount} + 1` })
    .where(and(eq(listings.id, listingId), ne(listings.postedBy, viewerId)));
}

/** Profile C: meri saari listings (removed chhod ke), views + leads (is listing se shuru hui chats) */
export async function listMyListings(db: Database, userId: string): Promise<MyListing[]> {
  const rows = await db
    .select({
      listing: listings,
      posterName: users.name,
      posterRole: users.role,
      leads: sql<number>`(select count(*)::int from ${conversations} where ${conversations.listingId} = ${listings.id})`,
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.postedBy))
    .where(and(eq(listings.postedBy, userId), ne(listings.status, 'removed')))
    .orderBy(desc(listings.createdAt))
    .limit(200);
  const photos = await photosFor(
    db,
    rows.map((r) => r.listing.id),
  );
  return rows.map((r) => ({
    ...toCard(
      { ...r.listing, posterName: r.posterName, posterRole: r.posterRole },
      photos.get(r.listing.id) ?? [],
      null,
    ),
    viewsCount: r.listing.viewsCount,
    leadsCount: Number(r.leads),
  }));
}

export type UpdateStatusResult =
  | { ok: true; listing: ListingDetail }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'invalid' };

/** Sold / Rented / wapas Live. Sirf apni listing; sale pe "rented" nahi, rent pe "sold" nahi. */
export async function updateListingStatus(
  db: Database,
  userId: string,
  listingId: string,
  status: 'active' | 'sold' | 'rented',
): Promise<UpdateStatusResult> {
  const [row] = await db
    .select({
      postedBy: listings.postedBy,
      listingType: listings.listingType,
      status: listings.status,
    })
    .from(listings)
    .where(eq(listings.id, listingId));
  if (!row || row.status === 'removed') return { ok: false, reason: 'not_found' };
  if (row.postedBy !== userId) return { ok: false, reason: 'forbidden' };
  if (status !== 'active' && status !== closedStatusFor(row.listingType))
    return { ok: false, reason: 'invalid' };
  await db.update(listings).set({ status }).where(eq(listings.id, listingId));
  return { ok: true, listing: (await getListing(db, listingId))! };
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
