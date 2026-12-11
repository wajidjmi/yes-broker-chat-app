import {
  createListingSchema,
  hasResidentialUnit,
  isLandOnly,
  isRentalListing,
  LISTING_TYPE_LABELS,
  listingTypeIssues,
  suggestListingTitle,
  type AreaKind,
  type AreaUnit,
  type CreateListingInput,
  type Facing,
  type Furnishing,
  type ListingDetail,
  type ListingPhotoInput,
  type ListingType,
  type PropertyType,
} from '@yes-broker/schemas';
import type { PickedImage } from './media';

// Post property wizard ka data + har step ka validation. UI se alag — isliye bina screen ke test hota hai.
// Validation rules `@yes-broker/schemas` ke createListingSchema se aate hain (server bhi wahi chalata hai).

export const POST_STEPS = ['type', 'details', 'price', 'location', 'photos'] as const;
export type PostStep = (typeof POST_STEPS)[number];

export const POST_STEP_LABELS: Record<PostStep, string> = {
  type: 'Type',
  details: 'Details',
  price: 'Price',
  location: 'Location',
  photos: 'Photos',
};

export interface DraftPhoto {
  key: string;
  image: PickedImage;
  /** Upload ho chuki ho to */
  uploaded?: ListingPhotoInput;
}

export interface PostDraft {
  /** Multi-select, jis order mein chune (pehla = main offer) */
  listingTypes: ListingType[];
  propertyTypes: PropertyType[];
  bhk: number | null;
  areaValue: string;
  areaUnit: AreaUnit;
  areaKind: AreaKind;
  plotLengthFt: string;
  plotWidthFt: string;
  floor: string;
  totalFloors: string;
  facing: Facing | null;
  roadWidthFt: string;
  isCornerPlot: boolean;
  furnishing: Furnishing | null;
  /** Har listing type ki apni price / deposit (text, jaisa user ne likha) */
  prices: Partial<Record<ListingType, string>>;
  deposits: Partial<Record<ListingType, string>>;
  isNegotiable: boolean;
  maintenanceMonthly: string;
  lat: number | null;
  lng: number | null;
  address: string;
  locality: string;
  city: string;
  pincode: string;
  landmark: string;
  photos: DraftPhoto[];
  title: string;
  description: string;
  /**
   * Edit pe: woh fields jo wizard mein nahi hain (possession, RERA, parking…) — jaise the waise wapas bhejo,
   * warna save karte hi mit jaate.
   */
  extras: ListingExtras;
}

const EXTRA_FIELDS = [
  'hasLift',
  'possession',
  'possessionDate',
  'ownership',
  'propertyAgeYears',
  'reraNumber',
  'parkingCount',
  'availableFrom',
  'preferredTenants',
  'petsAllowed',
] as const;
export type ListingExtras = Partial<Pick<CreateListingInput, (typeof EXTRA_FIELDS)[number]>>;

export const emptyDraft = (): PostDraft => ({
  listingTypes: [],
  propertyTypes: [],
  bhk: null,
  areaValue: '',
  areaUnit: 'sqft',
  areaKind: 'super_built_up',
  plotLengthFt: '',
  plotWidthFt: '',
  floor: '',
  totalFloors: '',
  facing: null,
  roadWidthFt: '',
  isCornerPlot: false,
  furnishing: null,
  prices: {},
  deposits: {},
  isNegotiable: false,
  maintenanceMonthly: '',
  lat: null,
  lng: null,
  address: '',
  locality: '',
  city: '',
  pincode: '',
  landmark: '',
  photos: [],
  title: '',
  description: '',
  extras: {},
});

const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

/** Edit: server ki listing → wizard ka draft (photos pehle se "uploaded") */
export function listingToDraft(l: ListingDetail): PostDraft {
  const extras: Record<string, unknown> = {};
  for (const f of EXTRA_FIELDS) if (l[f] !== null) extras[f] = l[f];
  return {
    listingTypes: l.offers.map((o) => o.listingType),
    propertyTypes: l.propertyTypes,
    bhk: l.bhk,
    areaValue: str(l.areaValue),
    areaUnit: l.areaUnit,
    areaKind: l.areaKind,
    plotLengthFt: str(l.plotDimensions?.lengthFt),
    plotWidthFt: str(l.plotDimensions?.widthFt),
    floor: str(l.floor),
    totalFloors: str(l.totalFloors),
    facing: l.facing,
    roadWidthFt: str(l.roadWidthFt),
    isCornerPlot: l.isCornerPlot,
    furnishing: l.furnishing,
    prices: Object.fromEntries(l.offers.map((o) => [o.listingType, str(o.price)])),
    deposits: Object.fromEntries(
      l.offers
        .filter((o) => o.securityDeposit !== null)
        .map((o) => [o.listingType, str(o.securityDeposit)]),
    ),
    isNegotiable: l.isNegotiable,
    maintenanceMonthly: str(l.maintenanceMonthly),
    lat: l.location.lat,
    lng: l.location.lng,
    address: l.address,
    locality: l.locality,
    city: l.city,
    pincode: l.pincode,
    landmark: l.landmark ?? '',
    photos: l.photos.map((p, i) => {
      const uploaded = {
        url: p.url,
        ...(p.width && { width: p.width }),
        ...(p.height && { height: p.height }),
      };
      return {
        key: `saved-${i}-${p.url}`,
        // image.uri relative (/uploads/…) — screen resolveMediaUrl se poora link banati hai
        image: { uri: p.url, width: p.width ?? 0, height: p.height ?? 0 },
        uploaded,
      };
    }),
    title: l.title,
    description: l.description ?? '',
    extras: extras as ListingExtras,
  };
}

/** Is photo ko cover (pehli) banao — baaki ka order same */
export function makeCover(photos: DraftPhoto[], key: string): DraftPhoto[] {
  const photo = photos.find((p) => p.key === key);
  return photo ? [photo, ...photos.filter((p) => p.key !== key)] : photos;
}

export const MIN_PHOTOS = 1;

/** "1,85,00,000" / " 40 " → number; khaali → undefined */
export function parseNumber(text: string): number | undefined {
  const cleaned = text.replace(/[,\s₹]/g, '');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

const text = (s: string) => (s.trim() ? s.trim() : undefined);

/** Draft → server ka input. Jo fields is property type pe laagu nahi, woh nahi bhejte. */
export function draftToInput(
  draft: PostDraft,
  photos: ListingPhotoInput[] = [],
): CreateListingInput {
  const land = isLandOnly(draft.propertyTypes);
  const residential = hasResidentialUnit(draft.propertyTypes);
  const length = parseNumber(draft.plotLengthFt);
  const width = parseNumber(draft.plotWidthFt);

  return {
    ...draft.extras,
    offers: draft.listingTypes.map((t) => ({
      listingType: t,
      price: parseNumber(draft.prices[t] ?? '') as number,
      securityDeposit: isRentalListing(t) ? parseNumber(draft.deposits[t] ?? '') : undefined,
    })),
    propertyTypes: draft.propertyTypes,
    title: text(draft.title) ?? suggestedTitle(draft),
    description: text(draft.description),
    bhk: residential && draft.bhk !== null ? draft.bhk : undefined,
    area: {
      value: parseNumber(draft.areaValue) as number,
      unit: draft.areaUnit,
      kind: land ? 'plot' : draft.areaKind,
    },
    plotDimensions:
      land && length !== undefined && width !== undefined
        ? { lengthFt: length, widthFt: width }
        : undefined,
    floor: land ? undefined : parseNumber(draft.floor),
    totalFloors: land ? undefined : parseNumber(draft.totalFloors),
    roadWidthFt: parseNumber(draft.roadWidthFt),
    isCornerPlot: land ? draft.isCornerPlot : false,
    facing: draft.facing ?? undefined,
    furnishing: residential ? (draft.furnishing ?? undefined) : undefined,
    isNegotiable: draft.isNegotiable,
    maintenanceMonthly: land ? undefined : parseNumber(draft.maintenanceMonthly),
    location: {
      lat: draft.lat as number,
      lng: draft.lng as number,
      address: draft.address.trim(),
      locality: draft.locality.trim(),
      city: draft.city.trim(),
      pincode: draft.pincode.trim(),
      landmark: text(draft.landmark),
    },
    photos,
  };
}

export function suggestedTitle(draft: PostDraft): string {
  const [propertyType] = draft.propertyTypes;
  if (!propertyType) return '';
  return suggestListingTitle({
    propertyType,
    bhk: hasResidentialUnit(draft.propertyTypes) ? draft.bhk : null,
    areaValue: parseNumber(draft.areaValue) ?? null,
    areaUnit: draft.areaUnit,
    locality: draft.locality,
  });
}

/** Kis step mein kaunse fields (error key ka pehla hissa) */
const STEP_FIELDS: Record<PostStep, string[]> = {
  type: ['listingTypes', 'propertyTypes'],
  details: [
    'bhk',
    'area',
    'plotDimensions',
    'floor',
    'totalFloors',
    'roadWidthFt',
    'facing',
    'furnishing',
    'isCornerPlot',
  ],
  price: ['price', 'deposit', 'isNegotiable', 'maintenanceMonthly'],
  location: ['location'],
  photos: ['photos', 'title', 'description'],
};

/** Server ka path (offers.1.price) → screen ki key (price.rent); `offers` khud = listing type chuno */
function errorKey(path: PropertyKey[], draft: PostDraft): string {
  if (path[0] === 'offers') {
    if (path.length === 1) return 'listingTypes';
    const type = draft.listingTypes[Number(path[1])];
    return `${path[2] === 'securityDeposit' ? 'deposit' : 'price'}.${type}`;
  }
  return path.map(String).join('.');
}

/** Listing type ke hisaab se price ka label — ek hi type ho to seedha "Price" / "Monthly rent" */
export function priceLabel(type: ListingType, multiple: boolean): string {
  const base: Record<ListingType, string> = {
    sale: multiple ? 'Sale price' : 'Price',
    resale: multiple ? 'Resale price' : 'Price',
    rent: 'Monthly rent',
    lease: 'Lease rent / month',
    pg: 'PG rent / month (per bed)',
  };
  return `${base[type]} (₹)`;
}

export const depositLabel = (type: ListingType, multiple: boolean) =>
  `${multiple ? `${LISTING_TYPE_LABELS[type]} security deposit` : 'Security deposit'} (₹, optional)`;

/** Zod ke technical errors ki jagah aasaan English hint (jahan schema ka apna message nahi hai) */
const FIELD_HINTS: Record<string, string> = {
  listingTypes: 'Choose at least one: Sale, Rent, PG…',
  propertyTypes: 'Choose at least one property type',
  'area.value': 'Enter the area',
  totalFloors: 'Enter total floors in the building',
  roadWidthFt: 'Enter a valid road width (ft)',
  price: 'Enter the price (numbers only, e.g. 18500000)',
  deposit: 'Deposit must be a number',
  maintenanceMonthly: 'Maintenance must be a number',
  'location.lat': 'Set a location: tap "Use my location" or pick a city',
  'location.lng': 'Set a location: tap "Use my location" or pick a city',
  'location.address': 'Enter the address (at least 5 characters)',
  'location.locality': 'Enter the locality / sector',
  'location.city': 'Enter the city',
  title: 'Title must be at least 10 characters',
};

/** Ek step ke errors: `{ "area.value": "Area daalo", … }`. Khaali = step theek hai. */
export function stepErrors(
  draft: PostDraft,
  step: PostStep,
  photos: ListingPhotoInput[] = [],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const result = createListingSchema.safeParse(draftToInput(draft, photos));
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = errorKey(issue.path, draft);
      const head = key.split('.')[0]!;
      if (!STEP_FIELDS[step].includes(head) || errors[key]) continue;
      // Schema ke custom messages rakho, baaki ke liye aasaan hint
      errors[key] =
        issue.code === 'custom'
          ? issue.message
          : (FIELD_HINTS[key] ?? FIELD_HINTS[head] ?? issue.message);
    }
  }
  if (step === 'type') {
    // Ye rules poore form ke valid hone ka intezaar nahi karte
    const typeErrors = listingTypeIssues(draft.listingTypes, draft.propertyTypes);
    if (typeErrors.listingTypes) errors.listingTypes = typeErrors.listingTypes;
    if (typeErrors.propertyTypes) errors.propertyTypes = typeErrors.propertyTypes;
  }
  if (step === 'photos' && draft.photos.length < MIN_PHOTOS) {
    errors.photos = `Add at least ${MIN_PHOTOS} photo — listings with photos get more leads`;
  }
  return errors;
}
