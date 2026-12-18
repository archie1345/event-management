import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "SUPER_ADMIN",
  "ADMIN",
  "PANITIA",
  "KONTINGEN",
]);

export const contingentStatusEnum = pgEnum("contingent_status", [
  "LOCKED",
  "PENDING_VERIFICATION",
  "UNLOCKED",
]);

export const genderEnum = pgEnum("gender", ["M", "F"]);

export const classGenderEnum = pgEnum("class_gender", ["M", "F", "MIXED"]);

export const disciplineEnum = pgEnum("discipline", [
  "KYORUGI",
  "POOMSAE_RECOGNIZED",
  "POOMSAE_FREESTYLE",
]);

export const levelEnum = pgEnum("competition_level", ["PRESTASI", "PEMULA"]);

export const ageCategoryEnum = pgEnum("age_category", [
  "PRA_CADET",
  "CADET",
  "JUNIOR",
  "SENIOR",
  "UNDER_17",
  "OVER_17",
  "OPEN",
]);

export const teamTypeEnum = pgEnum("team_type", [
  "INDIVIDUAL",
  "PAIR",
  "TEAM",
]);

export const pricingUnitEnum = pgEnum("pricing_unit", [
  "PER_ENTRY",
  "PER_ATHLETE",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "INCOMPLETE",
  "PENDING",
  "VERIFIED",
  "REJECTED",
]);

export const entryStatusEnum = pgEnum("entry_status", [
  "DRAFT",
  "AWAITING_PAYMENT",
  "PAID_LOCKED",
  "DISQUALIFIED",
]);

export const invoiceTypeEnum = pgEnum("invoice_type", [
  "CONTINGENT_REGISTRATION",
  "ATHLETE_BATCH",
  "DATA_REVISION",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "UNPAID",
  "WAITING_CONFIRMATION",
  "APPROVED",
  "REJECTED",
]);

export const weighInStatusEnum = pgEnum("weigh_in_status", [
  "NOT_CHECKED",
  "PASSED",
  "OVERWEIGHT",
  "UNDERWEIGHT",
  "MOVED_CLASS",
  "DISQUALIFIED",
]);

export const revisionStatusEnum = pgEnum("revision_status", [
  "AWAITING_PAYMENT",
  "WAITING_CONFIRMATION",
  "APPROVED",
  "REJECTED",
]);

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  location: text("location").notNull(),
  bankName: text("bank_name").notNull(),
  bankAccountNumber: text("bank_account_number").notNull(),
  bankAccountHolder: text("bank_account_holder").notNull(),
  contingentFee: integer("contingent_fee").notNull().default(250000),
  revisionFee: integer("revision_fee").notNull().default(75000),
  activeBatchName: text("active_batch_name").notNull().default("Batch 1"),
  registrationOpen: boolean("registration_open").notNull().default(true),
  finalDay: text("final_day"),
  zone: text("zone").notNull().default("Asia/Jakarta"),
  cutoff: text("cutoff").notNull().default("00:00"),
  suTransferOnly: boolean("su_transfer_only").notNull().default(false),
  allowExceptions: boolean("allow_exceptions").notNull().default(false),
  eventDateLabel: text("event_date_label").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  suspended: boolean("suspended").notNull().default(false),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("KONTINGEN"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const contingents = pgTable("contingents", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  ownerUserId: uuid("owner_user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  city: text("city").notNull(),
  province: text("province").notNull(),
  managerName: text("manager_name").notNull(),
  managerWhatsapp: text("manager_whatsapp").notNull(),
  status: contingentStatusEnum("status").notNull().default("LOCKED"),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const athletes = pgTable("athletes", {
  id: uuid("id").defaultRandom().primaryKey(),
  contingentId: uuid("contingent_id")
    .notNull()
    .references(() => contingents.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  gender: genderEnum("gender").notNull(),
  birthPlace: text("birth_place").notNull(),
  birthDate: text("birth_date").notNull(), // YYYY-MM-DD
  beltRank: text("belt_rank").notNull(),
  weightKg: real("weight_kg").notNull(),
  heightCm: real("height_cm").notNull(),
  photoKey: text("photo_key"),
  identityDocKey: text("identity_doc_key"), // Akta / KK / KTP
  beltCertKey: text("belt_cert_key"), // Sertifikat Sabuk / Geup / DAN
  docStatus: documentStatusEnum("doc_status").notNull().default("INCOMPLETE"),
  docAdminNote: text("doc_admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const competitionClasses = pgTable("competition_classes", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  searchLabel: text("search_label").notNull(),
  discipline: disciplineEnum("discipline").notNull(),
  level: levelEnum("level").notNull(),
  ageCategory: ageCategoryEnum("age_category").notNull(),
  gender: classGenderEnum("gender").notNull(),
  teamType: teamTypeEnum("team_type").notNull().default("INDIVIDUAL"),
  minAthletes: integer("min_athletes").notNull().default(1),
  maxAthletes: integer("max_athletes").notNull().default(1),
  minWeightKg: real("min_weight_kg"),
  maxWeightKg: real("max_weight_kg"),
  weightLabel: text("weight_label"), // e.g. "M-45 (Max 45.0 kg)"
  feeAmount: integer("fee_amount").notNull(),
  pricingUnit: pricingUnitEnum("pricing_unit")
    .notNull()
    .default("PER_ENTRY"),
  weighInScheduleAt: timestamp("weigh_in_schedule_at", { withTimezone: true }),
  weighInSessionLabel: text("weigh_in_session_label"),
  isActive: boolean("is_active").notNull().default(true),
});

export const invoices = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  contingentId: uuid("contingent_id")
    .notNull()
    .references(() => contingents.id, { onDelete: "cascade" }),
  type: invoiceTypeEnum("type").notNull(),
  totalAmount: integer("total_amount").notNull(),
  paymentProofKey: text("payment_proof_key"),
  senderAccountInfo: text("sender_account_info"),
  status: invoiceStatusEnum("status").notNull().default("UNPAID"),
  adminNote: text("admin_note"),
  verifiedByUserId: uuid("verified_by_user_id").references(() => users.id),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const competitionEntries = pgTable("competition_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  contingentId: uuid("contingent_id")
    .notNull()
    .references(() => contingents.id, { onDelete: "cascade" }),
  competitionClassId: uuid("competition_class_id")
    .notNull()
    .references(() => competitionClasses.id),
  teamName: text("team_name"),
  calculatedFee: integer("calculated_fee").notNull(),
  status: entryStatusEnum("status").notNull().default("DRAFT"),
  invoiceId: uuid("invoice_id").references(() => invoices.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const competitionEntryAthletes = pgTable("competition_entry_athletes", {
  id: uuid("id").defaultRandom().primaryKey(),
  entryId: uuid("entry_id")
    .notNull()
    .references(() => competitionEntries.id, { onDelete: "cascade" }),
  athleteId: uuid("athlete_id")
    .notNull()
    .references(() => athletes.id, { onDelete: "cascade" }),
});

export const revisionRequests = pgTable("revision_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  contingentId: uuid("contingent_id")
    .notNull()
    .references(() => contingents.id, { onDelete: "cascade" }),
  entryId: uuid("entry_id")
    .notNull()
    .references(() => competitionEntries.id, { onDelete: "cascade" }),
  targetClassId: uuid("target_class_id")
    .notNull()
    .references(() => competitionClasses.id),
  reason: text("reason").notNull(),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  status: revisionStatusEnum("status").notNull().default("AWAITING_PAYMENT"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const weighInLogs = pgTable("weigh_in_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  entryId: uuid("entry_id")
    .notNull()
    .references(() => competitionEntries.id, { onDelete: "cascade" }),
  athleteId: uuid("athlete_id")
    .notNull()
    .references(() => athletes.id, { onDelete: "cascade" }),
  scheduled: text("scheduled"),
  source: text("source"),
  measuredWeightKg: real("measured_weight_kg"),
  result: weighInStatusEnum("result").notNull().default("NOT_CHECKED"),
  notes: text("notes"),
  checkedByUserId: uuid("checked_by_user_id").references(() => users.id),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
});

export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id")
    .notNull()
    .references(() => events.id, { onDelete: "cascade" }),
  competitionClassId: uuid("competition_class_id")
    .notNull()
    .references(() => competitionClasses.id),
  arena: text("arena").notNull(),
  matchNumber: integer("match_number").notNull(),
  roundLabel: text("round_label").notNull(),
  blueEntryId: uuid("blue_entry_id").references(() => competitionEntries.id),
  redEntryId: uuid("red_entry_id").references(() => competitionEntries.id),
  scheduled: text("scheduled"),
  source: text("source"),
  published: boolean("published").notNull().default(false),
  blueFrom: uuid("blue_from"),
  redFrom: uuid("red_from"),
  winnerCorner: text("winner_corner"), // "BLUE" | "RED"
  scoreSummary: text("score_summary"),
});
