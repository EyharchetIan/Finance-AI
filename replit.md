# Workspace

## Overview

SmartMoney — AI-powered personal finance mobile app built as a pnpm monorepo. Features expense tracking, savings goals, AI financial coach (GPT-5.2 streaming), receipt scanner, monthly payment limits, AI discount finder, purchase evaluator, subscription detection, budget planning, full card wallet (credit/debit per-card spending profiles with auto-reset, payment due notifications), welcome tutorial with name + referral + occupation + interests capture, Replit authentication with forced login, spending personality analysis, "What if?" financial simulator, daily money tips, achievements & badges system, dashboard with SVG donut/bar charts, proactive AI insight cards, and enhanced goals/empty states.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **Mobile**: Expo / React Native (Expo Router v3)
- **AI**: OpenAI GPT-5.2 (Replit AI Integration) with SSE streaming + vision
- **Auth**: Replit OIDC (mobile via expo-auth-session + expo-secure-store)
- **Notifications**: expo-notifications
- **Location**: expo-location
- **Files**: expo-document-picker
- **Images**: expo-image-picker

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port via $PORT)
│   └── mobile/             # Expo React Native app
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Mobile App (`artifacts/mobile`)

### Auth Gate

Unauthenticated users are always redirected to `/login`. The `AuthRedirect` component in `_layout.tsx` monitors auth state and redirects appropriately. Login uses Replit OIDC.

### Screens

- `app/login.tsx` — Beautiful welcome/login screen (shown to all unauthenticated users)
- `app/(tabs)/index.tsx` — Dashboard (balance, health score, 5 quick actions: Add/Scan/Payments/Goals/Deals, goals preview, recent transactions)
- `app/(tabs)/transactions.tsx` — Transaction list with category filters, long-press to delete
- `app/(tabs)/goals.tsx` — Savings goals with progress, add funds modal, inline creation modal
- `app/(tabs)/ai.tsx` — AI Coach chat with SSE streaming, photo + file attachment support
- `app/(tabs)/more.tsx` — Profile, all tools menu, sign in/out
- `app/add-transaction.tsx` — Modal to add expense/income
- `app/purchase-evaluator.tsx` — AI purchase analysis modal
- `app/subscriptions.tsx` — Subscription tracker (auto-detects from recurring transactions)
- `app/budget.tsx` — Budget planner with category breakdown
- `app/onboarding.tsx` — 7-step setup: welcome → income → mode → AI style → notifications → location → bank
- `app/monthly-payments.tsx` — Monthly payment categories with spending limits and progress bars
- `app/receipt-scanner.tsx` — Camera/library → AI vision scan → auto-add to transactions
- `app/discounts.tsx` — AI discount finder based on spending patterns + location
- `app/ai-assistant.tsx` — Floating AI assistant modal (accessible from all tabs via sparkle button)
- `app/group.tsx` — Group collaboration screen (create group, join by code, shared feed, member list)

### Key Files

- `constants/colors.ts` — Dark navy (#0A1628) + emerald green (#00D4A0) theme
- `lib/auth.tsx` — Replit OIDC auth provider (expo-auth-session + secure store)
- `lib/api.ts` — API client + SSE streaming helper (transactions, goals, budget, monthly-payments, AI endpoints)
- `lib/query-client.ts` — React Query client + `getApiUrl()` helper
- `context/FinanceContext.tsx` — Central finance state (transactions, goals, budget)
- `components/FloatingAIButton.tsx` — Animated floating sparkle button visible on all tabs

## API Server (`artifacts/api-server`)

### Routes (all under `/api`)

- `GET /health` — Health check
- `GET /api/auth/user` — Current user (Replit auth)
- `GET/POST/DELETE /api/finance/transactions` — Transaction CRUD
- `GET/POST/PUT/DELETE /api/finance/goals` — Goals CRUD
- `GET /api/finance/subscriptions` — Subscription list
- `GET/POST /api/finance/budget` — Budget get/set
- `GET/POST /api/finance/profile` — Finance profile (income, mode, AI style, location, bank, notifications)
- `GET/POST/PUT/DELETE /api/finance/monthly-payments` — Monthly payment categories with limits
- `POST /api/finance/ai/chat` — SSE streaming AI chat (supports text + images/vision)
- `POST /api/finance/ai/purchase-evaluate` — Purchase evaluation
- `POST /api/finance/ai/scan-receipt` — Receipt scanner (image → JSON with merchant/amount/category/items)
- `POST /api/finance/ai/discounts` — AI discount finder (location + spending → 8 hyper-targeted deals)

## Data Accuracy Notes

- **Monthly spending** is always filtered to the **current calendar month** in both FinanceContext and the budget API route
- **Budget route** computes income from `budget.monthlyIncome` (if set by user) otherwise falls back to income transactions this month
- **Transaction delete** validates `userId` ownership before deleting (security fix)
- **Category budgets** stored as JSON in `budgets.categoryBudgetsJson` and merged into budget response
- **Net worth** (in FinanceContext) uses all-time transactions (intentional — not month-filtered)

## Database Schema (`lib/db`)

Tables: `users`, `sessions`, `conversations`, `messages`, `transactions`, `goals`, `subscriptions`, `budgets`, `finance_profiles`, `monthly_payments`

- `finance_profiles` has extra columns: `location`, `bank_name`, `notifications_enabled`, `notification_token`
- `monthly_payments`: id, userId, name, emoji, category, budgetLimit, color, isActive
- Push schema: `pnpm --filter @workspace/db run push`
- Config: `lib/db/drizzle.config.ts`

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` (composite: true). Root `tsconfig.json` lists all project references.

- **Always typecheck from root**: `pnpm run typecheck`
- **`emitDeclarationOnly`** — `.d.ts` only; bundling via esbuild/tsx/vite

## API URL Pattern

Mobile uses `EXPO_PUBLIC_DOMAIN` env var via `getApiUrl()` in `lib/query-client.ts`. API calls go to `https://${EXPO_PUBLIC_DOMAIN}/api/...`.

## Design

- Dark navy background (#0A1628) with emerald accent (#00D4A0)
- Inter font family (400/500/600/700)
- Fintech aesthetic: rounded cards, gradient badges, health score ring
- AI pill/badge throughout for visual consistency
