import { pgEnum } from 'drizzle-orm/pg-core';
import {
  AREA_KINDS,
  AREA_UNITS,
  CONVERSATION_KINDS,
  FACINGS,
  FURNISHINGS,
  LISTING_STATUSES,
  LISTING_TYPES,
  MEDIA_KINDS,
  MESSAGE_TYPES,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  OWNERSHIP_TYPES,
  POSSESSION_STATUSES,
  PROPERTY_TYPES,
  TENANT_PREFERENCES,
  USER_ROLES,
} from '@yes-broker/schemas';

// Values @yes-broker/schemas se aati hain — validation aur DB kabhi out-of-sync nahi honge
export const userRole = pgEnum('user_role', USER_ROLES);
export const listingType = pgEnum('listing_type', LISTING_TYPES);
export const propertyType = pgEnum('property_type', PROPERTY_TYPES);
export const areaUnit = pgEnum('area_unit', AREA_UNITS);
export const areaKind = pgEnum('area_kind', AREA_KINDS);
export const facing = pgEnum('facing', FACINGS);
export const furnishing = pgEnum('furnishing', FURNISHINGS);
export const possessionStatus = pgEnum('possession_status', POSSESSION_STATUSES);
export const ownershipType = pgEnum('ownership_type', OWNERSHIP_TYPES);
export const tenantPreference = pgEnum('tenant_preference', TENANT_PREFERENCES);
export const listingStatus = pgEnum('listing_status', LISTING_STATUSES);
export const mediaKind = pgEnum('media_kind', MEDIA_KINDS);
export const conversationKind = pgEnum('conversation_kind', CONVERSATION_KINDS);
export const messageType = pgEnum('message_type', MESSAGE_TYPES);
export const reportReason = pgEnum('report_reason', REPORT_REASONS);
export const reportTarget = pgEnum('report_target', REPORT_TARGETS);
export const reportStatus = pgEnum('report_status', REPORT_STATUSES);
