import { z } from 'zod';
import type { ReportReason } from './enums';

// "Report" — listing pe (fake, bik chuki…) ya chat mein user pe (spam, gaali…)

export const LISTING_REPORT_REASONS = [
  'fake',
  'not_available',
  'wrong_details',
  'duplicate',
  'fraud',
  'other',
] as const satisfies readonly ReportReason[];

export const USER_REPORT_REASONS = [
  'spam',
  'abusive',
  'fraud',
  'impersonation',
  'other',
] as const satisfies readonly ReportReason[];

/** App mein dikhne wale (English) */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake: 'Fake listing or photos',
  not_available: 'Already sold or rented',
  wrong_details: 'Wrong price or details',
  duplicate: 'Duplicate listing',
  spam: 'Spam or unwanted messages',
  abusive: 'Abusive or offensive',
  impersonation: 'Pretending to be someone else',
  fraud: 'Fraud or asking for money',
  other: 'Something else',
};

export const REPORT_DETAILS_MAX = 1000;
/** "Something else" chuna to likhna zaroori — warna team ko pata hi nahi chalega kya galat hai */
export const REPORT_OTHER_MIN = 10;

const details = z
  .string()
  .trim()
  .max(REPORT_DETAILS_MAX, 'Please keep it under 1000 characters')
  .optional();

export const createReportSchema = z
  .discriminatedUnion('target', [
    z.object({
      target: z.literal('listing'),
      listingId: z.uuid(),
      reason: z.enum(LISTING_REPORT_REASONS, 'Choose a reason'),
      details,
    }),
    // User ka id nahi — chat ka id; server khud doosra member nikalta hai (koi bhi random user report na ho)
    z.object({
      target: z.literal('user'),
      conversationId: z.uuid(),
      reason: z.enum(USER_REPORT_REASONS, 'Choose a reason'),
      details,
    }),
  ])
  .superRefine((r, ctx) => {
    if (r.reason === 'other' && (r.details?.length ?? 0) < REPORT_OTHER_MIN) {
      ctx.addIssue({
        code: 'custom',
        path: ['details'],
        message: 'Tell us what is wrong (at least 10 characters)',
      });
    }
  });
export type CreateReport = z.output<typeof createReportSchema>;

export interface ReportResponse {
  message: string;
}
