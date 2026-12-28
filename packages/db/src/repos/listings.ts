import {
  closedStatusesFor,
  FEED_CATEGORY_FILTERS,
  MAX_BHK_FILTER,
  pricePerSqft,
  toSqft,
  type CreateListing,
  type ListingCard,
  type ListingDetail,
  type ListingOffer,
  type ListingPhoto,
  type ListingType,
  type ListingsPage,
  type ListListingsQuery,
  type MyListing,
} from '@yes-broker/schemas';
import {
  and,
  arrayOverlaps,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Database } from '../client';
import {
  conversations,
  listingMedia,
  listingOffers,
  listingViews,
  listings,
  users,
  type Listing,
  type User,
} from '../schema';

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
    propertyTypes: input.propertyTypes,
    title: input.title,
    description: input.description ?? null,
    bhk: input.bhk ?? null,
    areaValue: input.area.value,
    areaUnit: input.area.unit,
    areaKind: input.area.kind,
    areaSqft: toSqft(input.area.value, input.area.unit),
    plotLengthFt: input.plotDimensions?.lengthFt ?? null,
    plotWidthFt: input.plotDimensions?.widthFt ?? null,
    floor: input.floor ?? null,
    totalFloors: input.totalFloors ?? null,
    hasLift: input.hasLift ?? null,
    roadWidthFt: input.roadWidthFt ?? null,
    isCornerPlot: input.isCornerPlot,
    facing: input.facing ?? null,
    isNegotiable: input.isNegotiable,
    maintenanceMonthly: input.maintenanceMonthly ?? null,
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

/** Offers (Sale + Rent…) us order mein jaise user ne chune — pehla = main */
async function replaceOffers(tx: Tx, listingId: string, input: CreateListing) {
  await tx.delete(listingOffers).where(eq(listingOffers.listingId, listingId));
  await tx.insert(listingOffers).values(
    input.offers.map((o, i) => ({
      listingId,
      listingType: o.listingType,
      price: o.price,
      pricePerSqft: pricePerSqft(o.price, input.area),
      securityDeposit: o.securityDeposit ?? null,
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
    await replaceOffers(tx, row!.id, input);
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
    await replaceOffers(tx, listingId, input);
    await replacePhotos(tx, listingId, input.photos);
  });
  return { ok: true, listing: (await getListing(db, listingId))! };
}

// ---------- Feed / search (keyset pagination) ----------

type Sort = ListListingsQuery['sort'];

/** Cursor mein sort ka value + id — naye listings aate rahein to bhi agla page sahi */
function encodeCursor(sort: Sort, row: Listing, shownPrice: number): string {
  const value = sort === 'newest' ? row.createdAt.toISOString() : shownPrice;
  return Buffer.from(JSON.stringify({ s: sort, v: value, id: row.id })).toString('base64url');
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function decodeCursor(cursor: string, sort: Sort): { value: string | number; id: string } | null {
  try {
    const c = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as Record<string, unknown>;
    // Kachra cursor = pehla page (DB tak galat uuid / decimal jaata to 500 aata)
    if (c.s !== sort || typeof c.id !== 'string' || !UUID_RE.test(c.id)) return null;
    if (
      sort === 'newest'
        ? typeof c.v !== 'string' || Number.isNaN(Date.parse(c.v))
        : !Number.isSafeInteger(c.v)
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

/** Do lists ka common hissa (category "Buy" + filter "Sale" = sirf sale); undefined = koi rok nahi */
function intersect<T>(a?: readonly T[], b?: readonly T[]): readonly T[] | undefined {
  if (!a) return b;
  if (!b) return a;
  return a.filter((x) => b.includes(x));
}

/**
 * Har listing ka "dikhne wala offer": jo listing type + price filter se match kare, unme se pehla.
 * Koi offer match na kare to listing hi nahi aati (inner join lateral).
 */
function shownOffer(db: Database, query: ListListingsQuery) {
  const types = intersect(
    query.category ? FEED_CATEGORY_FILTERS[query.category].listingTypes : undefined,
    query.listingTypes,
  );
  const where: SQL[] = [eq(listingOffers.listingId, listings.id)];
  if (types) where.push(types.length ? inArray(listingOffers.listingType, [...types]) : sql`false`);
  if (query.minPrice !== undefined) where.push(gte(listingOffers.price, query.minPrice));
  if (query.maxPrice !== undefined) where.push(lte(listingOffers.price, query.maxPrice));
  return db
    .select({
      listingType: listingOffers.listingType,
      price: listingOffers.price,
      pricePerSqft: listingOffers.pricePerSqft,
      securityDeposit: listingOffers.securityDeposit,
    })
    .from(listingOffers)
    .where(and(...where))
    .orderBy(asc(listingOffers.sortOrder))
    .limit(1)
    .as('offer');
}

/** Listing ke filters (offer ke filters `shownOffer` mein) — page aur total count dono yahi use karte hain */
function feedFilters(query: ListListingsQuery) {
  const filters: SQL[] = [eq(listings.status, 'active')];

  const propertyTypes = intersect(
    query.category ? FEED_CATEGORY_FILTERS[query.category].propertyTypes : undefined,
    query.propertyTypes,
  );
  if (propertyTypes)
    filters.push(
      propertyTypes.length ? arrayOverlaps(listings.propertyTypes, [...propertyTypes]) : sql`false`,
    );
  if (query.bhk) {
    const exact = query.bhk.filter((b) => b < MAX_BHK_FILTER);
    const orMore = query.bhk.includes(MAX_BHK_FILTER);
    const parts = [
      ...(exact.length ? [inArray(listings.bhk, exact)] : []),
      ...(orMore ? [gte(listings.bhk, MAX_BHK_FILTER)] : []),
    ];
    filters.push(parts.length === 1 ? parts[0]! : or(...parts)!);
  }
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

type Offer = ReturnType<typeof shownOffer>;

const ORDER = (o: Offer): Record<Sort, SQL[]> => ({
  newest: [desc(listings.createdAt), desc(listings.id)],
  price_asc: [asc(o.price), asc(listings.id)],
  price_desc: [desc(o.price), desc(listings.id)],
});

function afterCursor(o: Offer, sort: Sort, c: { value: string | number; id: string }): SQL {
  if (sort === 'newest')
    return sql`(${listings.createdAt}, ${listings.id}) < (${new Date(c.value)}, ${c.id})`;
  if (sort === 'price_asc') return sql`(${o.price}, ${listings.id}) > (${c.value}, ${c.id})`;
  return sql`(${o.price}, ${listings.id}) < (${c.value}, ${c.id})`;
}

export async function listListings(db: Database, query: ListListingsQuery): Promise<ListingsPage> {
  const { filters, near } = feedFilters(query);
  const offer = shownOffer(db, query);
  const cursor = query.cursor ? decodeCursor(query.cursor, query.sort) : null;
  const pageFilters = cursor ? [...filters, afterCursor(offer, query.sort, cursor)] : filters;

  const [rows, total] = await Promise.all([
    db
      .select({
        listing: listings,
        offer: {
          listingType: offer.listingType,
          price: offer.price,
          pricePerSqft: offer.pricePerSqft,
          securityDeposit: offer.securityDeposit,
        },
        posterName: users.name,
        posterRole: users.role,
        distanceKm: near
          ? sql<number>`ST_Distance(${listings.location}::geography, ${POINT(near.lat, near.lng)}) / 1000`
          : sql<null>`null`,
      })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.postedBy))
      .innerJoinLateral(offer, sql`true`)
      .where(and(...pageFilters))
      .orderBy(...ORDER(offer)[query.sort])
      .limit(query.limit + 1),
    query.cursor
      ? Promise.resolve(null)
      : db
          .select({ n: sql<number>`count(*)::int` })
          .from(listings)
          .innerJoin(users, eq(users.id, listings.postedBy))
          .innerJoinLateral(offer, sql`true`)
          .where(and(...filters))
          .then(([r]) => r?.n ?? 0),
  ]);

  const page = rows.slice(0, query.limit);
  const ids = page.map((r) => r.listing.id);
  const [photos, offers] = await Promise.all([photosFor(db, ids), offersFor(db, ids)]);
  return {
    items: page.map((r) =>
      toCard(
        { ...r.listing, posterName: r.posterName, posterRole: r.posterRole },
        photos.get(r.listing.id) ?? [],
        offers.get(r.listing.id) ?? [],
        r.offer.listingType,
        r.distanceKm === null ? null : Math.round(Number(r.distanceKm) * 10) / 10,
      ),
    ),
    nextCursor:
      rows.length > query.limit
        ? encodeCursor(query.sort, page.at(-1)!.listing, page.at(-1)!.offer.price)
        : null,
    total,
  };
}

/** Detail khuli → views +1 (apni listing dekhne pe nahi) */
/**
 * Doosre user ne detail kholi → views +1, par ek user ek din (India ka din) mein sirf ek baar.
 * listing_views ki primary key dedup karti hai; nayi row bani tabhi count badhta hai (ek hi query, race-safe).
 */
export async function recordListingView(db: Database, listingId: string, viewerId: string) {
  await db.execute(sql`
    with seen as (
      insert into ${listingViews} (listing_id, viewer_id, day)
      select ${listings.id}, ${viewerId}, (now() at time zone 'Asia/Kolkata')::date
      from ${listings}
      where ${listings.id} = ${listingId} and ${listings.postedBy} <> ${viewerId}
      on conflict do nothing
      returning listing_id
    )
    update ${listings} set views_count = views_count + 1
    where ${listings.id} in (select listing_id from seen)`);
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
  const ids = rows.map((r) => r.listing.id);
  const [photos, offers] = await Promise.all([photosFor(db, ids), offersFor(db, ids)]);
  return rows.map((r) => ({
    ...toCard(
      { ...r.listing, posterName: r.posterName, posterRole: r.posterRole },
      photos.get(r.listing.id) ?? [],
      offers.get(r.listing.id) ?? [],
      null,
      null,
    ),
    viewsCount: r.listing.viewsCount,
    leadsCount: Number(r.leads),
  }));
}

export type UpdateStatusResult =
  | { ok: true; listing: ListingDetail }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'invalid' };

/** Sold / Rented / wapas Live. Sirf apni listing; sirf sale pe "rented" nahi, sirf rent pe "sold" nahi. */
export async function updateListingStatus(
  db: Database,
  userId: string,
  listingId: string,
  status: 'active' | 'sold' | 'rented',
): Promise<UpdateStatusResult> {
  const [row] = await db
    .select({ postedBy: listings.postedBy, status: listings.status })
    .from(listings)
    .where(eq(listings.id, listingId));
  if (!row || row.status === 'removed') return { ok: false, reason: 'not_found' };
  if (row.postedBy !== userId) return { ok: false, reason: 'forbidden' };
  const types = ((await offersFor(db, [listingId])).get(listingId) ?? []).map((o) => o.listingType);
  if (status !== 'active' && !closedStatusesFor(types).includes(status))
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
  const [photos, offers] = await Promise.all([photosFor(db, [id]), offersFor(db, [id])]);
  const l = row.listing;
  const card = toCard(
    { ...l, posterName: row.posterName, posterRole: row.posterRole },
    photos.get(id) ?? [],
    offers.get(id) ?? [],
    null,
    null,
  );
  return {
    ...card,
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
    securityDeposit:
      card.offers.find((o) => o.listingType === card.listingType)?.securityDeposit ?? null,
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
    photos: photos.get(id) ?? [],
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

async function offersFor(db: Database, ids: string[]): Promise<Map<string, ListingOffer[]>> {
  const map = new Map<string, ListingOffer[]>();
  if (!ids.length) return map;
  const rows = await db
    .select()
    .from(listingOffers)
    .where(inArray(listingOffers.listingId, ids))
    .orderBy(asc(listingOffers.sortOrder));
  for (const o of rows) {
    const list = map.get(o.listingId) ?? [];
    list.push({
      listingType: o.listingType,
      price: o.price,
      pricePerSqft: o.pricePerSqft,
      securityDeposit: o.securityDeposit,
    });
    map.set(o.listingId, list);
  }
  return map;
}

/** `shownType` = search mein match hua offer; null = pehla (main) */
function toCard(
  l: ListingRow,
  photos: ListingPhoto[],
  offers: ListingOffer[],
  shownType: ListingType | null,
  distanceKm: number | null,
): ListingCard {
  const shown = offers.find((o) => o.listingType === shownType) ?? offers[0]!;
  return {
    id: l.id,
    status: l.status,
    listingType: shown.listingType,
    offers,
    propertyType: l.propertyTypes[0]!,
    propertyTypes: l.propertyTypes,
    title: l.title,
    bhk: l.bhk,
    areaValue: l.areaValue,
    areaUnit: l.areaUnit,
    areaKind: l.areaKind,
    areaSqft: l.areaSqft,
    floor: l.floor,
    totalFloors: l.totalFloors,
    price: shown.price,
    pricePerSqft: shown.pricePerSqft,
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
