import {
  AREA_KIND_LABELS,
  AREA_UNIT_LABELS,
  bhkLabel,
  FACING_LABELS,
  floorLabel,
  formatIndianNumber,
  formatPrice,
  FURNISHING_LABELS,
  isRentalListing,
  LISTING_TYPE_LABELS,
  OWNERSHIP_LABELS,
  POSSESSION_LABELS,
  PROPERTY_TYPE_LABELS,
  TENANT_PREFERENCE_LABELS,
  type ListingDetail,
} from '@yes-broker/schemas';

export interface DetailRow {
  label: string;
  value: string;
}

const rupees = (n: number) => `₹${formatIndianNumber(n)}`;

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()}`;
};

/** Listing B ki "Details" list — sirf jo bhara hai, WhatsApp info jaisi label / value rows */
export function detailRows(l: ListingDetail): DetailRow[] {
  const rows: (DetailRow | null)[] = [
    {
      label: 'Type',
      value: `${l.propertyTypes.map((t) => PROPERTY_TYPE_LABELS[t]).join(', ')} · ${l.offers.map((o) => LISTING_TYPE_LABELS[o.listingType]).join(', ')}`,
    },
    // Sale + Rent: har ek ki price alag (ek hi ho to upar badi price kaafi hai)
    ...(l.offers.length > 1
      ? l.offers.map((o) => ({
          label: `${LISTING_TYPE_LABELS[o.listingType]} price`,
          value:
            formatPrice(o.price, o.listingType) +
            (o.securityDeposit ? ` · Deposit ${rupees(o.securityDeposit)}` : ''),
        }))
      : []),
    l.bhk !== null ? { label: 'Rooms', value: bhkLabel(l.bhk) } : null,
    {
      label: 'Area',
      value:
        `${formatIndianNumber(l.areaValue)} ${AREA_UNIT_LABELS[l.areaUnit]}` +
        (l.areaKind !== 'plot' ? ` (${AREA_KIND_LABELS[l.areaKind].toLowerCase()})` : '') +
        (isRentalListing(l.listingType) ? '' : ` · ${rupees(l.pricePerSqft)}/sqft`),
    },
    l.plotDimensions
      ? {
          label: 'Plot size',
          value: `${l.plotDimensions.lengthFt} × ${l.plotDimensions.widthFt} ft`,
        }
      : null,
    l.floor !== null
      ? {
          label: 'Floor',
          value: `${floorLabel(l.floor, l.totalFloors)}${l.hasLift ? ' · Lift' : ''}`,
        }
      : null,
    l.facing ? { label: 'Facing', value: FACING_LABELS[l.facing] } : null,
    l.roadWidthFt
      ? { label: 'Road', value: `${l.roadWidthFt} ft${l.isCornerPlot ? ' · Corner plot' : ''}` }
      : null,
    !l.roadWidthFt && l.isCornerPlot ? { label: 'Corner plot', value: 'Yes' } : null,
    l.furnishing ? { label: 'Furnishing', value: FURNISHING_LABELS[l.furnishing] } : null,
    l.possession
      ? {
          label: 'Possession',
          value:
            POSSESSION_LABELS[l.possession] +
            (l.possessionDate ? ` · ${shortDate(l.possessionDate)}` : ''),
        }
      : null,
    l.ownership ? { label: 'Ownership', value: OWNERSHIP_LABELS[l.ownership] } : null,
    l.propertyAgeYears !== null
      ? { label: 'Property age', value: `${l.propertyAgeYears} years` }
      : null,
    l.parkingCount !== null ? { label: 'Parking', value: `${l.parkingCount}` } : null,
    l.maintenanceMonthly
      ? { label: 'Maintenance', value: `${rupees(l.maintenanceMonthly)}/month` }
      : null,
    l.offers.length === 1 && l.securityDeposit
      ? { label: 'Deposit', value: rupees(l.securityDeposit) }
      : null,
    l.availableFrom ? { label: 'Available from', value: shortDate(l.availableFrom) } : null,
    l.preferredTenants?.length
      ? {
          label: 'Preferred tenants',
          value: l.preferredTenants.map((t) => TENANT_PREFERENCE_LABELS[t]).join(', '),
        }
      : null,
    l.petsAllowed !== null
      ? { label: 'Pets', value: l.petsAllowed ? 'Allowed' : 'Not allowed' }
      : null,
    l.reraNumber ? { label: 'RERA', value: l.reraNumber } : null,
    { label: 'Negotiable', value: l.isNegotiable ? 'Yes' : 'No' },
  ];
  return rows.filter((r): r is DetailRow => r !== null);
}

/** Google Maps link — phone pe Maps app, web pe browser */
export const mapsUrl = (l: Pick<ListingDetail, 'location'>) =>
  `https://www.google.com/maps/search/?api=1&query=${l.location.lat},${l.location.lng}`;
