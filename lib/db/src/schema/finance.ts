import { pgTable, serial, text, numeric, boolean, timestamp, integer, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  merchant: text("merchant").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  category: text("category").notNull(),
  date: timestamp("date").notNull().defaultNow(),
  type: text("type").notNull().default("expense"),
  note: text("note"),
  isRecurring: boolean("is_recurring").default(false),
  tags: text("tags"),
  cardId: integer("card_id"),
  isShared: boolean("is_shared").default(false),
  groupId: integer("group_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true, createdAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactionsTable.$inferSelect;

export const goalsTable = pgTable("goals", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  targetAmount: numeric("target_amount", { precision: 10, scale: 2 }).notNull(),
  currentAmount: numeric("current_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  targetDate: timestamp("target_date").notNull(),
  priority: text("priority").notNull().default("medium"),
  emoji: text("emoji").notNull().default("🎯"),
  color: text("color"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertGoalSchema = createInsertSchema(goalsTable).omit({ id: true, createdAt: true });
export type InsertGoal = z.infer<typeof insertGoalSchema>;
export type Goal = typeof goalsTable.$inferSelect;

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  frequency: text("frequency").notNull().default("monthly"),
  nextBillingDate: timestamp("next_billing_date").notNull(),
  category: text("category").notNull(),
  logo: text("logo"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptionsTable).omit({ id: true, createdAt: true });
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptionsTable.$inferSelect;

export const budgetsTable = pgTable("budgets", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  monthlyIncome: numeric("monthly_income", { precision: 10, scale: 2 }).notNull().default("0"),
  categoryBudgetsJson: text("category_budgets_json"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const financeProfilesTable = pgTable("finance_profiles", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  monthlyIncome: numeric("monthly_income", { precision: 10, scale: 2 }).default("0"),
  hourlyWage: numeric("hourly_wage", { precision: 10, scale: 2 }).default("0"),
  hoursPerDay: numeric("hours_per_day", { precision: 4, scale: 1 }).default("8"),
  mode: text("mode").notNull().default("solo"),
  aiStyle: text("ai_style").notNull().default("supportive"),
  currency: text("currency").notNull().default("USD"),
  onboardingComplete: boolean("onboarding_complete").default(false),
  location: text("location"),
  bankName: text("bank_name"),
  notificationsEnabled: boolean("notifications_enabled").default(false),
  notificationToken: text("notification_token"),
  preferredName: text("preferred_name"),
  interests: text("interests"),
  referralSource: text("referral_source"),
  occupation: text("occupation"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const monthlyPaymentsTable = pgTable("monthly_payments", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull().default("💳"),
  category: text("category").notNull().default("other"),
  budgetLimit: numeric("budget_limit", { precision: 10, scale: 2 }).notNull().default("0"),
  color: text("color").default("#00D4A0"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertMonthlyPaymentSchema = createInsertSchema(monthlyPaymentsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMonthlyPayment = z.infer<typeof insertMonthlyPaymentSchema>;
export type MonthlyPayment = typeof monthlyPaymentsTable.$inferSelect;

export const cardsTable = pgTable("cards", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  nickname: text("nickname").notNull(),
  bank: text("bank").notNull(),
  type: text("type").notNull().default("debit"),
  last4: text("last_4"),
  color: text("color").notNull().default("#00D4A0"),
  emoji: text("emoji").notNull().default("💳"),
  creditLimit: numeric("credit_limit", { precision: 10, scale: 2 }),
  currentSpending: numeric("current_spending", { precision: 10, scale: 2 }).notNull().default("0"),
  income: numeric("income", { precision: 10, scale: 2 }),
  resetDay: integer("reset_day").notNull().default(1),
  dueDate: integer("due_date"),
  dueDateNotification: boolean("due_date_notification").notNull().default(true),
  lastResetAt: timestamp("last_reset_at").notNull().defaultNow(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCardSchema = createInsertSchema(cardsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCard = z.infer<typeof insertCardSchema>;
export type Card = typeof cardsTable.$inferSelect;

export const groupsTable = pgTable("groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  ownerId: text("owner_id").notNull(),
  emoji: text("emoji").notNull().default("👥"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertGroupSchema = createInsertSchema(groupsTable).omit({ id: true, createdAt: true });
export type InsertGroup = z.infer<typeof insertGroupSchema>;
export type Group = typeof groupsTable.$inferSelect;

export const groupMembersTable = pgTable("group_members", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull(),
  userId: text("user_id").notNull(),
  displayName: text("display_name"),
  avatarColor: text("avatar_color").notNull().default("#00D4A0"),
  role: text("role").notNull().default("member"),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
});
