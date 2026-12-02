import { eq, sql } from "drizzle-orm";
import { LOGIN_LOCK_MINUTES, LOGIN_MAX_ATTEMPTS } from "@/lib/business-rules";
import { db } from "@/lib/db/client";
import { users, type User } from "@/lib/db/schema";

export function isLocked(user: User, now = new Date()): boolean {
  return user.lockedUntil !== null && user.lockedUntil > now;
}

/** Counts a failed login; the LOGIN_MAX_ATTEMPTS-th consecutive failure locks the user. */
export async function recordFailedLogin(userId: string) {
  await db
    .update(users)
    .set({
      failedLoginCount: sql`CASE WHEN ${users.failedLoginCount} + 1 >= ${LOGIN_MAX_ATTEMPTS}
        THEN 0 ELSE ${users.failedLoginCount} + 1 END`,
      lockedUntil: sql`CASE WHEN ${users.failedLoginCount} + 1 >= ${LOGIN_MAX_ATTEMPTS}
        THEN now() + make_interval(mins => ${LOGIN_LOCK_MINUTES}) ELSE NULL END`,
    })
    .where(eq(users.id, userId));
}

/** A successful login resets the failure counter. */
export async function resetLoginFailures(userId: string) {
  await db
    .update(users)
    .set({ failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, userId));
}
