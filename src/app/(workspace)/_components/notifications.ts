import { and, desc, eq, isNull, or } from "drizzle-orm";
import { db, notifications } from "@/db";
import type { SessionPayload } from "@/lib/auth";

export function recentNotifications(session: SessionPayload) {
  return db.select({
    id: notifications.id, href: notifications.href,
    titleId: notifications.titleId, titleEn: notifications.titleEn,
    bodyId: notifications.bodyId, bodyEn: notifications.bodyEn,
  }).from(notifications)
    .where(or(eq(notifications.recipientUserId, session.userId), and(
      isNull(notifications.recipientUserId), eq(notifications.recipientRole, session.role),
    )))
    .orderBy(desc(notifications.createdAt), notifications.id)
    .limit(8);
}
