import {
  boolean, check, customType, index, integer, jsonb, numeric, pgEnum,
  pgTable, text, timestamp, uniqueIndex, uuid, varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// PostGIS-native types; geometry is ALWAYS created server-side from validated coordinates.
// In Phase 3 we will use parameterized ST_SetSRID(ST_MakePoint(...), 4326).
const geometryPoint = customType<{ data: string; driverData: string }>({
  dataType: () => "extensions.geometry(Point,4326)",
});
const geometryPolygon = customType<{ data: string; driverData: string }>({
  dataType: () => "extensions.geometry(Polygon,4326)",
});
const geometryMultiPolygon = customType<{ data: string; driverData: string }>({
  dataType: () => "extensions.geometry(MultiPolygon,4326)",
});

export const userRole = pgEnum("user_role", ["user", "police", "admin"]);
export const riskLevel = pgEnum("risk_level", ["low", "medium", "high", "critical"]);
export const reportCategory = pgEnum("report_category", [
  "harassment", "stalking", "assault", "poor_lighting", "isolated_area", "other",
]);
export const reportSeverity = pgEnum("report_severity", ["uneasy", "threatened", "dangerous"]);
export const timeOfDay = pgEnum("time_of_day", ["day", "night"]);
export const reportStatus = pgEnum("report_status", ["pending", "published", "rejected"]);
export const sosStatus = pgEnum("sos_status", ["active", "acknowledged", "resolved", "cancelled"]);
export const patrolStatus = pgEnum("patrol_status", ["planned", "assigned", "completed", "cancelled"]);
export const deliveryStatus = pgEnum("delivery_status", ["pending", "sent", "failed"]);
export const privacyRequestKind = pgEnum("privacy_request_kind", ["export", "delete"]);
export const privacyRequestStatus = pgEnum("privacy_request_status", ["pending", "processing", "complete", "failed"]);

// Better Auth uses this existing Phase 1 users table; role is never supplied by public callers.
export const users = pgTable("users", {
  id: text("id").primaryKey(), // compatible with Better Auth's string IDs
  name: text("name").notNull(),
  username: varchar("username", { length: 32 }),
  email: text("email").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRole("role").notNull().default("user"),
  phoneCiphertext: text("phone_ciphertext"),
  phoneNonce: text("phone_nonce"),
  reputation: integer("reputation").notNull().default(100),
  disabledAt: timestamp("disabled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("users_email_unique").on(sql`lower(${t.email})`),
  uniqueIndex("users_username_unique").on(sql`lower(${t.username})`),
  check("users_reputation_range", sql`${t.reputation} BETWEEN 0 AND 1000`),
]);

export const policeDepartments = pgTable("police_departments", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  coverage: geometryMultiPolygon("coverage"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const policeMemberships = pgTable("police_memberships", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  departmentId: uuid("department_id").notNull().references(() => policeDepartments.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("police_memberships_user_department_unique").on(t.userId, t.departmentId),
]);

// Six-character geohash IDs define publicly visible *areas*, not individual coordinates.
export const zones = pgTable("zones", {
  id: varchar("id", { length: 6 }).primaryKey(),
  boundary: geometryPolygon("boundary").notNull(),
  riskScore: numeric("risk_score", { precision: 12, scale: 4 }).notNull().default("0"),
  level: riskLevel("level").notNull().default("low"),
  lastCalculatedAt: timestamp("last_calculated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("zones_valid_geohash", sql`${t.id} ~ '^[0123456789bcdefghjkmnpqrstuvwxyz]{6}$'`),
  index("zones_risk_score_idx").on(t.riskScore),
]);

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  zoneId: varchar("zone_id", { length: 6 }).notNull().references(() => zones.id),
  exactLocation: geometryPoint("exact_location").notNull(), // NEVER part of public JSON
  category: reportCategory("category").notNull(),
  severity: reportSeverity("severity").notNull(),
  period: timeOfDay("period").notNull(),
  note: varchar("note", { length: 1000 }),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  status: reportStatus("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (t) => [
  index("reports_zone_time_idx").on(t.zoneId, t.createdAt),
  index("reports_user_time_idx").on(t.userId, t.createdAt),
  index("reports_status_time_idx").on(t.status, t.createdAt),
]);

export const reportConfirmations = pgTable("report_confirmations", {
  reportId: uuid("report_id").notNull().references(() => reports.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("report_confirmations_unique").on(t.reportId, t.userId)]);

export const trustedContacts = pgTable("trusted_contacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  phoneCiphertext: text("phone_ciphertext").notNull(),
  phoneNonce: text("phone_nonce").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("trusted_contacts_user_idx").on(t.userId)]);

export const sosAlerts = pgTable("sos_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientRequestId: uuid("client_request_id").notNull().unique(), // Idempotency key
  userId: text("user_id").notNull().references(() => users.id),
  departmentId: uuid("department_id").references(() => policeDepartments.id),
  currentLocation: geometryPoint("current_location").notNull(),
  status: sosStatus("status").notNull().default("active"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  lastLocationAt: timestamp("last_location_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
}, (t) => [
  index("sos_status_started_idx").on(t.status, t.startedAt),
  index("sos_department_status_idx").on(t.departmentId, t.status),
]);

export const sosLocationUpdates = pgTable("sos_location_updates", {
  id: uuid("id").defaultRandom().primaryKey(),
  sosId: uuid("sos_id").notNull().references(() => sosAlerts.id, { onDelete: "cascade" }),
  location: geometryPoint("location").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sos_location_time_idx").on(t.sosId, t.recordedAt)]);

export const policeApiKeys = pgTable("police_api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  departmentId: uuid("department_id").notNull().references(() => policeDepartments.id),
  name: varchar("name", { length: 100 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 16 }).notNull(),
  keyHash: text("key_hash").notNull().unique(), // SHA-256/HMAC digest, NEVER plaintext
  createdBy: text("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const webhookEndpoints = pgTable("webhook_endpoints", {
  id: uuid("id").defaultRandom().primaryKey(),
  departmentId: uuid("department_id").notNull().references(() => policeDepartments.id),
  url: text("url").notNull(),
  secretCiphertext: text("secret_ciphertext").notNull(),
  secretNonce: text("secret_nonce").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: uuid("id").defaultRandom().primaryKey(),
  endpointId: uuid("endpoint_id").notNull().references(() => webhookEndpoints.id),
  sosId: uuid("sos_id").notNull().references(() => sosAlerts.id),
  status: deliveryStatus("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lastErrorCode: varchar("last_error_code", { length: 80 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
}, (t) => [index("webhook_deliveries_status_idx").on(t.status, t.createdAt)]);

export const patrols = pgTable("patrols", {
  id: uuid("id").defaultRandom().primaryKey(),
  departmentId: uuid("department_id").notNull().references(() => policeDepartments.id),
  zoneId: varchar("zone_id", { length: 6 }).notNull().references(() => zones.id),
  assignedTo: text("assigned_to").references(() => users.id),
  status: patrolStatus("status").notNull().default("planned"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: text("actor_user_id").references(() => users.id),
  departmentId: uuid("department_id").references(() => policeDepartments.id),
  action: varchar("action", { length: 120 }).notNull(),
  resourceType: varchar("resource_type", { length: 80 }).notNull(),
  resourceId: text("resource_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_logs_department_time_idx").on(t.departmentId, t.createdAt)]);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  authSecret: text("auth_secret").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const privacyRequests = pgTable("privacy_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: privacyRequestKind("kind").notNull(),
  status: privacyRequestStatus("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});


// Better Auth core tables: explicit adapter mappings are defined in src/lib/auth.ts.
export const authSession = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("session_user_id_idx").on(t.userId)]);

export const authAccount = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  idToken: text("id_token"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("account_user_id_idx").on(t.userId),
  uniqueIndex("account_provider_identity_idx").on(t.providerId, t.accountId),
]);

export const authVerification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

// Single-use, hashed, expiring admin-provisioned police invitations.
export const policeInvites = pgTable("police_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  departmentId: uuid("department_id").notNull().references(() => policeDepartments.id),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  acceptedBy: text("accepted_by").references(() => users.id),
  invitedBy: text("invited_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("police_invites_email_idx").on(t.email)]);
