import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Enquiries and expressions of interest are private records, never group listings.
export const communityRecords = sqliteTable("community_records", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  kind: text("kind").notNull(),
  data: text("data").notNull(),
  createdAt: integer("created_at").notNull(),
  syncedAt: integer("synced_at"),
}, (table) => [index("community_records_owner_idx").on(table.userId)]);

// Legacy guest plans remain stored; current routes use authenticated member IDs.
export const savedRoadmaps = sqliteTable("saved_roadmaps", {
  userId: text("user_id").primaryKey(),
  plan: text("plan").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Small rolling counters for anonymous write abuse control. Keys are hashed.
export const requestLimits = sqliteTable("request_limits", {
  key: text("key").primaryKey(),
  windowStart: integer("window_start").notNull(),
  count: integer("count").notNull(),
});

export const members = sqliteTable("members", {
  id: text("id").primaryKey(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  recoveryHash: text("recovery_hash").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [uniqueIndex("members_username_idx").on(table.username)]);

export const memberSessions = sqliteTable("member_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  memberId: text("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [index("member_sessions_member_idx").on(table.memberId)]);

export const learningGroups = sqliteTable("learning_groups", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().references(() => members.id),
  title: text("title").notNull(),
  topic: text("topic").notNull(),
  goal: text("goal").notNull(),
  description: text("description").notNull(),
  level: text("level").notNull(),
  capacity: integer("capacity").notNull(),
  weeklyHours: integer("weekly_hours").notNull(),
  availability: text("availability").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [index("learning_groups_owner_idx").on(table.ownerId)]);

export const groupMemberships = sqliteTable("group_memberships", {
  groupId: text("group_id").notNull().references(() => learningGroups.id, { onDelete: "cascade" }),
  memberId: text("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  joinedAt: integer("joined_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.groupId, table.memberId] }),
  index("group_memberships_member_idx").on(table.memberId),
]);
