import { and, eq, gt, lte } from "drizzle-orm";
import { entitlements, plans } from "../db/schema.js";

/** Courses a student's track can see. MDS students can also browse BDS courses for revision. */
export function canSeeCourse(user, course) {
  if (user.role === "admin") return true;
  if (!course.published) return false;
  if (user.track === "mds") return true;
  return course.track === "bds";
}

/** Whether one entitlement's plan covers a course and lesson type. */
function covers(entitlement, plan, course, lessonType) {
  if (!plan.unlocks.includes(lessonType)) return false;
  if (course.track === "mds") return plan.coversMds;
  if (plan.bdsCoverage === "all") return true;
  return plan.bdsCoverage === "own_year" && entitlement.bdsYear === course.bdsYear;
}

export async function activeEntitlements(db, userId, at = new Date()) {
  return db
    .select({ entitlement: entitlements, plan: plans })
    .from(entitlements)
    .innerJoin(plans, eq(plans.id, entitlements.planId))
    .where(
      and(
        eq(entitlements.userId, userId),
        eq(entitlements.status, "active"),
        lte(entitlements.startsAt, at),
        gt(entitlements.endsAt, at),
      ),
    );
}

/**
 * Builds the access checker for one user. The rule (docs/ARCHITECTURE.md §3.4):
 * a lesson is open if the course is visible to the user's track and either the
 * lesson is free or an active entitlement covers the course and lesson type.
 */
export async function loadAccess(db, user) {
  const active = user.role === "admin" ? [] : await activeEntitlements(db, user.id);
  const isAdmin = user.role === "admin";

  return {
    isPaid: active.length > 0,
    active,
    canSeeCourse: (course) => canSeeCourse(user, course),
    /** Paid coverage only (ignores the free flag). */
    covers: (course, lessonType) =>
      isAdmin || active.some(({ entitlement, plan }) => covers(entitlement, plan, course, lessonType)),
    canOpen(course, lesson) {
      if (isAdmin) return true;
      if (!canSeeCourse(user, course) || !lesson.published) return false;
      return lesson.isFree || this.covers(course, lesson.type);
    },
  };
}
