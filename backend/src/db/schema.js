import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------- enums

export const roleEnum = pgEnum("role", ["student", "admin"]);
export const trackEnum = pgEnum("track", ["bds", "mds"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);
export const otpPurposeEnum = pgEnum("otp_purpose", ["signup", "login", "reauth"]);
export const lessonTypeEnum = pgEnum("lesson_type", [
  "video",
  "notes",
  "mcq_set",
  "flashcards",
  "test",
]);
export const bdsCoverageEnum = pgEnum("bds_coverage", ["none", "own_year", "all"]);
export const billingEnum = pgEnum("billing", ["monthly", "annual"]);
export const orderStatusEnum = pgEnum("order_status", ["created", "paid", "failed", "refunded"]);
export const entitlementSourceEnum = pgEnum("entitlement_source", ["payment", "admin_grant"]);
export const entitlementStatusEnum = pgEnum("entitlement_status", ["active", "revoked"]);

// ---------------------------------------------------------------- identity

/**
 * Admin roles. `permissions` is a list of keys from src/lib/permissions.js
 * ("*" = everything). System roles can't be deleted; the owner role can't be edited.
 */
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  permissions: jsonb("permissions").notNull().default([]),
  system: boolean("system").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    role: roleEnum("role").notNull().default("student"),
    roleId: integer("role_id").references(() => roles.id, { onDelete: "restrict" }),
    track: trackEnum("track"),
    bdsYear: smallint("bds_year"),
    status: userStatusEnum("status").notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(sql`lower(${t.email})`),
    index("users_role_idx").on(t.role),
    index("users_track_idx").on(t.track, t.bdsYear),
    index("users_last_login_idx").on(t.lastLoginAt),
    index("users_created_idx").on(t.createdAt),
  ],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    purpose: otpPurposeEnum("purpose").notNull(),
    codeHash: text("code_hash").notNull(),
    payload: jsonb("payload"),
    attempts: smallint("attempts").notNull().default(0),
    ip: text("ip"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_email_idx").on(t.email, t.purpose, t.createdAt)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ip: text("ip"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    // Last time the user re-confirmed with an email code (step-up for exports).
    reauthedAt: timestamp("reauthed_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// ---------------------------------------------------------------- content

export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    track: trackEnum("track").notNull(),
    bdsYear: smallint("bds_year"),
    sort: integer("sort").notNull().default(0),
    published: boolean("published").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("courses_track_idx").on(t.track, t.bdsYear)],
);

export const subjects = pgTable(
  "subjects",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("subjects_course_idx").on(t.courseId)],
);

export const chapters = pgTable(
  "chapters",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("chapters_subject_idx").on(t.subjectId)],
);

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  storageKey: text("storage_key").notNull().unique(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  // Public files (website images) are served without login; lesson PDFs never are.
  public: boolean("public").notNull().default(false),
  createdAt: createdAt(),
});

/** Admin-edited website sections (see src/lib/siteSections.js). Missing keys use the site's defaults. */
export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

/** "What students say" on the landing page, managed in Admin → Website. */
export const testimonials = pgTable(
  "testimonials",
  {
    id: serial("id").primaryKey(),
    quote: text("quote").notNull(),
    name: text("name").notNull(),
    detail: text("detail").notNull().default(""),
    tag: text("tag").notNull().default(""),
    avatarFileId: uuid("avatar_file_id").references(() => files.id, { onDelete: "set null" }),
    avatarUrl: text("avatar_url"), // external photo (used by the original seed data)
    published: boolean("published").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("testimonials_sort_idx").on(t.published, t.sort)],
);

/**
 * `data` holds the type-specific fields:
 *   video:      { provider: "youtube"|"vimeo"|"bunny"|"url", url, durationSec }
 *   notes:      { fileId, pages }
 *   test:       { durationMin, negativeMarks }   (marks deducted per wrong answer)
 *   mcq_set / flashcards: {}
 */
export const lessons = pgTable(
  "lessons",
  {
    id: serial("id").primaryKey(),
    chapterId: integer("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    type: lessonTypeEnum("type").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    isFree: boolean("is_free").notNull().default(false),
    published: boolean("published").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    data: jsonb("data").notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("lessons_chapter_idx").on(t.chapterId),
    // Notes PDFs are looked up by the file they point at (file access checks, orphan cleanup).
    index("lessons_file_idx").on(sql`(${t.data}->>'fileId')`),
  ],
);

export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    stem: text("stem").notNull(),
    options: jsonb("options").notNull(), // string[4]
    answerIndex: smallint("answer_index").notNull(),
    explanation: text("explanation").notNull().default(""),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("questions_lesson_idx").on(t.lessonId)],
);

export const flashcards = pgTable(
  "flashcards",
  {
    id: serial("id").primaryKey(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    front: text("front").notNull(),
    backTitle: text("back_title").notNull(),
    backPoints: jsonb("back_points").notNull().default([]), // string[]
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("flashcards_lesson_idx").on(t.lessonId)],
);

// ---------------------------------------------------------------- progress

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    positionSec: integer("position_sec").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("lesson_progress_pk").on(t.userId, t.lessonId)],
);

export const questionAttempts = pgTable(
  "question_attempts",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    selectedIndex: smallint("selected_index"),
    correct: boolean("correct").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("question_attempts_user_idx").on(t.userId, t.createdAt)],
);

export const testAttempts = pgTable(
  "test_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    answers: jsonb("answers").notNull().default({}), // { [questionId]: selectedIndex }
    correct: integer("correct"),
    wrong: integer("wrong"),
    score: integer("score"), // percent, after negative marking, floored at 0
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (t) => [
    index("test_attempts_lesson_idx").on(t.lessonId, t.score),
    index("test_attempts_user_idx").on(t.userId, t.lessonId, t.submittedAt),
  ],
);

// ---------------------------------------------------------------- commerce

export const plans = pgTable("plans", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  blurb: text("blurb").notNull().default(""),
  bdsCoverage: bdsCoverageEnum("bds_coverage").notNull().default("none"),
  coversMds: boolean("covers_mds").notNull().default(false),
  unlocks: jsonb("unlocks").notNull(), // lesson types
  features: jsonb("features").notNull().default([]), // marketing bullets
  priceMonthly: integer("price_monthly").notNull(), // paise
  priceAnnual: integer("price_annual").notNull(), // paise
  popular: boolean("popular").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    planId: integer("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    billing: billingEnum("billing").notNull(),
    amount: integer("amount").notNull(), // paise
    currency: text("currency").notNull().default("INR"),
    bdsYear: smallint("bds_year"), // for own-year plans, the year being bought
    status: orderStatusEnum("status").notNull().default("created"),
    razorpayOrderId: text("razorpay_order_id").unique(),
    razorpayPaymentId: text("razorpay_payment_id"),
    failureReason: text("failure_reason"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_user_idx").on(t.userId),
    index("orders_status_idx").on(t.status, t.createdAt),
    index("orders_paid_idx").on(t.paidAt).where(sql`status = 'paid'`),
  ],
);

export const entitlements = pgTable(
  "entitlements",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: integer("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    source: entitlementSourceEnum("source").notNull(),
    bdsYear: smallint("bds_year"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: entitlementStatusEnum("status").notNull().default("active"),
    grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("entitlements_user_idx").on(t.userId, t.endsAt),
    uniqueIndex("entitlements_order_unique").on(t.orderId),
  ],
);

// ---------------------------------------------------------------- misc

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    interest: text("interest").notNull(),
    plan: text("plan"),
    createdAt: createdAt(),
  },
  (t) => [index("leads_created_idx").on(t.createdAt), index("leads_interest_idx").on(t.interest)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_entity_idx").on(t.entity, t.entityId)],
);
