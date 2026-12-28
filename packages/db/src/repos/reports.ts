import type { ReportReason, ReportTarget } from '@yes-broker/schemas';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Database } from '../client';
import { reports } from '../schema';

export interface NewReport {
  reporterId: string;
  target: ReportTarget;
  reportedUserId: string;
  listingId?: string | null;
  conversationId?: string | null;
  reason: ReportReason;
  details?: string | null;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Report save karo. Same user ne same listing / chat ko 24 ghante mein pehle hi report kiya ho to
 * nayi row nahi (baar-baar dabane se ginti na badhe) — `duplicate: true`.
 */
export async function createReport(
  db: Database,
  input: NewReport,
): Promise<{ id: string; duplicate: boolean }> {
  const [existing] = await db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, input.reporterId),
        eq(reports.target, input.target),
        input.listingId
          ? eq(reports.listingId, input.listingId)
          : eq(reports.reportedUserId, input.reportedUserId),
        input.conversationId ? eq(reports.conversationId, input.conversationId) : undefined,
        gt(reports.createdAt, new Date(Date.now() - DAY)),
      ),
    )
    .limit(1);
  if (existing) return { id: existing.id, duplicate: true };

  const [row] = await db
    .insert(reports)
    .values({
      reporterId: input.reporterId,
      target: input.target,
      reportedUserId: input.reportedUserId,
      listingId: input.listingId ?? null,
      conversationId: input.conversationId ?? null,
      reason: input.reason,
      details: input.details?.trim() || null,
    })
    .returning({ id: reports.id });
  return { id: row!.id, duplicate: false };
}

/** Team ke liye: abhi dekhni wali reports (admin panel aane tak tests / scripts mein) */
export async function listOpenReports(db: Database) {
  return db
    .select()
    .from(reports)
    .where(and(eq(reports.status, 'open'), isNull(reports.resolvedAt)))
    .orderBy(reports.createdAt);
}
