import { pgTable, serial, text, numeric, boolean, timestamp, integer } from "drizzle-orm/pg-core";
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
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
