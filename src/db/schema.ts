import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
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

export type EventLifecycleStatus = "DRAFT" | "READY" | "OPEN" | "DONE";

export type ContingentPermissionKey =
  | "registerAthlete"
  | "editAthlete"
  | "uploadAthleteDocs"
  | "registerOfficial"
  | "editOfficial"
  | "uploadOfficialDocs";

export type ContingentPermissions = Record<ContingentPermissionKey, boolean> &
  Record<string, boolean>;

export const DEFAULT_CONTINGENT_PERMISSIONS: Record<
  ContingentPermissionKey,
  boolean
> = {
  registerAthlete: true,
  editAthlete: true,
  uploadAthleteDocs: true,
  registerOfficial: true,
  editOfficial: true,
  uploadOfficialDocs: true,
};

export function resolveContingentPermissions(
  raw?: Record<string, boolean> | null,
): ContingentPermissions {
  return {
    ...DEFAULT_CONTINGENT_PERMISSIONS,
    ...(raw ?? {}),
  };
}

export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  status: text("status").notNull().default("DRAFT"), // DRAFT | READY | OPEN | DONE
  proposalKey: text("proposal_key"),
  posterKey: text("poster_key"),
  logoKey: text("logo_key"),
  description: text("description"),
  startDate: text("start_date"), // YYYY-MM-DD
  endDate: text("end_date"), // YYYY-MM-DD
  registrationStartDate: text("registration_start_date"), // YYYY-MM-DD
  registrationEndDate: text("registration_end_date"), // YYYY-MM-DD
  provinceCode: text("province_code"),
  province: text("province"),
  cityCode: text("city_code"),
  city: text("city"),
  districtCode: text("district_code"),
  district: text("district"),
  villageCode: text("village_code"),
  village: text("village"),
  venueAddress: text("venue_address"),
  location: text("location").notNull().default(""),
  bankName: text("bank_name").notNull().default(""),
  bankAccountNumber: text("bank_account_number").notNull().default(""),
  bankAccountHolder: text("bank_account_holder").notNull().default(""),
  contactPerson: text("contact_person"),
  contactPhone: text("contact_phone"),
  quotaPrestasi: integer("quota_prestasi"),
  quotaFestival: integer("quota_festival"),
  enableContingentFee: boolean("enable_contingent_fee").notNull().default(true),
  contingentFee: integer("contingent_fee").notNull().default(250000),
  differentLevelFees: boolean("different_level_fees").notNull().default(true),
  defaultClassFee: integer("default_class_fee").notNull().default(400000),
  prestasiClassFee: integer("prestasi_class_fee").notNull().default(450000),
  festivalClassFee: integer("festival_class_fee").notNull().default(375000),
  enableConditionalClassFee: boolean("enable_conditional_class_fee")
    .notNull()
    .default(true),
  forbidCrossDiscipline: boolean("forbid_cross_discipline")
    .notNull()
    .default(false),
  kyorugiOneClassPerAthlete: boolean("kyorugi_one_class_per_athlete")
    .notNull()
    .default(true),
  poomsaeLockDivision: boolean("poomsae_lock_division").notNull().default(true),
  kyorugiPrestasiOnePerTeamClass: boolean("kyorugi_prestasi_one_per_team_class")
    .notNull()
    .default(false),
  forbidDivisionDowngrade: boolean("forbid_division_downgrade")
    .notNull()
    .default(false),
  preventDuplicateIdentity: boolean("prevent_duplicate_identity")
    .notNull()
    .default(true),
  revisionFee: integer("revision_fee").notNull().default(75000),
  activeBatchName: text("active_batch_name").notNull().default("Batch 1"),
  registrationOpen: boolean("registration_open").notNull().default(true),
  finalDay: text("final_day"),
  zone: text("zone").notNull().default("Asia/Jakarta"),
  cutoff: text("cutoff").notNull().default("00:00"),
  unlockedUntil: timestamp("unlocked_until", { withTimezone: true }),
  transferPolicy: text("transfer_policy").notNull().default("BOTH_TEAMS"),
  allowExceptions: boolean("allow_exceptions").notNull().default(false),
  eventDateLabel: text("event_date_label").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").unique(),
  phone: text("phone"),
  suspended: boolean("suspended").notNull().default(false),
  permissions: jsonb("permissions")
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  preferredLocale: text("preferred_locale"),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("KONTINGEN"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const contingentProfiles = pgTable("contingent_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerUserId: uuid("owner_user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address").notNull().default(""),
  provinceCode: text("province_code"),
  province: text("province").notNull(),
  cityCode: text("city_code"),
  city: text("city").notNull(),
  districtCode: text("district_code"),
  district: text("district").notNull().default(""),
  villageCode: text("village_code"),
  village: text("village"),
  contactPerson: text("contact_person").notNull(),
  contactWhatsapp: text("contact_whatsapp").notNull(),
  contactEmail: text("contact_email"),
  logoKey: text("logo_key"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const contingents = pgTable(
  "contingents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: text("address").default(""),
    provinceCode: text("province_code"),
    province: text("province").notNull(),
    cityCode: text("city_code"),
    city: text("city").notNull(),
    districtCode: text("district_code"),
    district: text("district").default(""),
    contactEmail: text("contact_email"),
    managerName: text("manager_name").notNull(),
    managerWhatsapp: text("manager_whatsapp").notNull(),
    logoKey: text("logo_key"),
    statementLetterKey: text("statement_letter_key"),
    statementDocStatus: documentStatusEnum("statement_doc_status")
      .notNull()
      .default("INCOMPLETE"),
    recommendationLetterKey: text("recommendation_letter_key"),
    recommendationDocStatus: documentStatusEnum("recommendation_doc_status")
      .notNull()
      .default("INCOMPLETE"),
    docAdminNote: text("doc_admin_note"),
    adminOverrideOpen: boolean("admin_override_open").notNull().default(false),
    status: contingentStatusEnum("status").notNull().default("LOCKED"),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("contingents_owner_event_unique").on(
      table.ownerUserId,
      table.eventId,
    ),
  ],
);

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

export const masterAgeDivisions = pgTable("master_age_divisions", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  ageCategory: ageCategoryEnum("age_category").notNull().default("OPEN"),
  minAge: integer("min_age"),
  maxAge: integer("max_age"),
  minBirthYear: integer("min_birth_year"),
  maxBirthYear: integer("max_birth_year"),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const masterClassifications = pgTable("master_classifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  discipline: disciplineEnum("discipline").notNull().default("KYORUGI"),
  requiresWeight: boolean("requires_weight").notNull().default(true),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const masterCategories = pgTable("master_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  level: levelEnum("level").notNull().default("PRESTASI"),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const masterClasses = pgTable("master_classes", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  divisionId: uuid("division_id")
    .notNull()
    .references(() => masterAgeDivisions.id, { onDelete: "restrict" }),
  classificationId: uuid("classification_id")
    .notNull()
    .references(() => masterClassifications.id, { onDelete: "restrict" }),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => masterCategories.id, { onDelete: "restrict" }),
  gender: classGenderEnum("gender").notNull(),
  teamType: teamTypeEnum("team_type").notNull().default("INDIVIDUAL"),
  minAthletes: integer("min_athletes").notNull().default(1),
  maxAthletes: integer("max_athletes").notNull().default(1),
  hasWeightLimit: boolean("has_weight_limit").notNull().default(false),
  minWeightKg: real("min_weight_kg"),
  maxWeightKg: real("max_weight_kg"),
  weightLabel: text("weight_label"),
  defaultFee: integer("default_fee").notNull().default(450000),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const competitionClasses = pgTable(
  "competition_classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    masterClassId: uuid("master_class_id").references(() => masterClasses.id, {
      onDelete: "set null",
    }),
    code: text("code").notNull(),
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
    weighInScheduleAt: timestamp("weigh_in_schedule_at", {
      withTimezone: true,
    }),
    weighInSessionLabel: text("weigh_in_session_label"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("competition_classes_event_code_unique").on(
      table.eventId,
      table.code,
    ),
  ],
);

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

export const classWinners = pgTable(
  "class_winners",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    competitionClassId: uuid("competition_class_id").references(
      () => competitionClasses.id,
      { onDelete: "set null" },
    ),
    classCodeSnapshot: text("class_code_snapshot").notNull(),
    classLabelSnapshot: text("class_label_snapshot").notNull(),
    disciplineSnapshot: text("discipline_snapshot").notNull().default("KYORUGI"),
    levelSnapshot: text("level_snapshot").notNull().default("PRESTASI"),
    ageCategorySnapshot: text("age_category_snapshot")
      .notNull()
      .default("SENIOR"),
    genderSnapshot: text("gender_snapshot").notNull().default("M"),
    goldEntryId: uuid("gold_entry_id"),
    goldAthleteName: text("gold_athlete_name"),
    goldTeamName: text("gold_team_name"),
    silverEntryId: uuid("silver_entry_id"),
    silverAthleteName: text("silver_athlete_name"),
    silverTeamName: text("silver_team_name"),
    bronze1EntryId: uuid("bronze1_entry_id"),
    bronze1AthleteName: text("bronze1_athlete_name"),
    bronze1TeamName: text("bronze1_team_name"),
    bronze2EntryId: uuid("bronze2_entry_id"),
    bronze2AthleteName: text("bronze2_athlete_name"),
    bronze2TeamName: text("bronze2_team_name"),
    published: boolean("published").notNull().default(false),
    locked: boolean("locked").notNull().default(false),
    publishedByUserId: uuid("published_by_user_id").references(() => users.id),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    updatedByUserId: uuid("updated_by_user_id").references(() => users.id),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("class_winners_event_code_unique").on(
      table.eventId,
      table.classCodeSnapshot,
    ),
  ],
);

export const documentTemplates = pgTable("document_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: uuid("event_id").references(() => events.id, {
    onDelete: "cascade",
  }),
  sourceTemplateId: uuid("source_template_id"),
  kind: text("kind").notNull(), // ID_CARD | PIAGAM | SURAT
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  jabatan: text("jabatan").notNull().default("Atlet"), // Atlet | Coach | Ast. Coach | Official | Manajer | Pemenang | Semua
  scopeType: text("scope_type").notNull().default("DEFAULT"), // DEFAULT | CLASSIFICATION | CATEGORY | CLASS
  scopeValue: text("scope_value"),
  language: text("language").notNull().default("id"), // id | en
  status: text("status").notNull().default("DRAFT"), // DRAFT | READY
  widthPx: integer("width_px").notNull().default(420),
  heightPx: integer("height_px").notNull().default(594),
  showPhoto: boolean("show_photo").notNull().default(true),
  accentColor: text("accent_color").notNull().default("#2768e8"),
  backgroundKey: text("background_key"),
  layoutJson: jsonb("layout_json")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  updatedByUserId: uuid("updated_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipientUserId: uuid("recipient_user_id").references(() => users.id, {
    onDelete: "cascade",
  }),
  recipientRole: userRoleEnum("recipient_role"),
  eventId: uuid("event_id").references(() => events.id, {
    onDelete: "cascade",
  }),
  category: text("category").notNull().default("SYSTEM"),
  titleId: text("title_id").notNull(),
  titleEn: text("title_en").notNull(),
  bodyId: text("body_id").notNull(),
  bodyEn: text("body_en").notNull(),
  href: text("href"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
