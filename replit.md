# Workspace

## Overview

SmartMoney — AI-powered personal finance mobile app built as a pnpm monorepo. Features expense tracking, savings goals, AI financial coach (GPT-5.2 streaming), purchase evaluator, subscription detection, and budget planning.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **Mobile**: Expo / React Native (Expo Router v3)
- **AI**: OpenAI GPT-5.2 (Replit AI Integration) with SSE streaming
- **Auth**: Replit OIDC (mobile via expo-auth-session + expo-secure-store)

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

### Screens

- `app/(tabs)/index.tsx` — Dashboard (balance, health score, quick actions, goals preview, recent transactions)
- `app/(tabs)/transactions.tsx` — Transaction list with category filters, long-press to delete
- `app/(tabs)/goals.tsx` — Savings goals with progress, add funds modal, inline creation modal
- `app/(tabs)/ai.tsx` — AI Coach chat with SSE streaming from GPT-5.2
- `app/(tabs)/more.tsx` — Profile, tools menu, sign in/out
- `app/add-transaction.tsx` — Modal to add expense/income
- `app/purchase-evaluator.tsx` — AI purchase analysis modal
- `app/subscriptions.tsx` — Subscription tracker (auto-detects from recurring transactions)
- `app/budget.tsx` — Budget planner with category breakdown
- `app/onboarding.tsx` — 3-step profile setup (income, mode, AI personality)

### Key Files

- `constants/colors.ts` — Dark navy (#0A1628) + emerald green (#00D4A0) theme
- `lib/auth.tsx` — Replit OIDC auth provider (expo-auth-session + secure store)
- `lib/api.ts` — API client + SSE streaming helper
- `lib/query-client.ts` — React Query client + `getApiUrl()` helper
- `context/FinanceContext.tsx` — Central finance state (transactions, goals, budget)

## API Server (`artifacts/api-server`)

### Routes (all under `/api`)

- `GET /health` — Health check
- `GET /api/auth/user` — Current user (Replit auth)
- `GET/POST/DELETE /api/finance/transactions` — Transaction CRUD
- `GET/POST/PUT/DELETE /api/finance/goals` — Goals CRUD
- `GET /api/finance/subscriptions` — Subscription list
- `GET/POST /api/finance/budget` — Budget get/set
- `GET/POST /api/finance/profile` — Finance profile
- `POST /api/finance/ai/chat` — SSE streaming AI chat
- `POST /api/finance/ai/purchase-evaluate` — Purchase evaluation

## Database Schema (`lib/db`)

Tables: `users`, `sessions`, `conversations`, `messages`, `transactions`, `goals`, `subscriptions`, `budgets`, `finance_profiles`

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
