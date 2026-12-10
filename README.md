# Yes Broker

Real estate leads + real-time chat platform for brokers, owners and buyers.
Mobile (Android/iOS), Website, aur Desktop app.

**Status:** Local trial — WhatsApp jaisi 1:1 chat poori local machine pe chalti hai (koi App Store / AWS nahi).

## Docs

- [docs/PLAN.md](docs/PLAN.md) — Full master plan (tech stack, data model, chat architecture, scaling, testing, roadmap)
- [docs/DECISIONS.md](docs/DECISIONS.md) — Confirmed decisions aur open questions

## Structure

```
apps/
  api/            NestJS REST API — OTP login (dev), profile, conversations, message history
  chat-gateway/   Real-time chat server (Socket.IO + Redis) — N copies chala sakte ho
  mobile/         Expo app (Android, iOS, Web) — login, chat list, WhatsApp jaisi chat screen
packages/
  schemas/        Enums + Zod validation + shared types (chat events bhi)
  db/             Drizzle schema (PostgreSQL + PostGIS), migrations, repos (chat logic)
  auth/           JWT sign/verify (API + gateway share karte hain)
  api-client/     Typed REST client (app ke liye)
  chat-core/      Client chat engine: optimistic send, outbox + retry, reconnect sync, ticks
  config/         Shared tsconfig
```

## Local pe chalana (bina App Store / AWS ke)

Sab kuch aapke Mac pe chalta hai: Docker mein database, Node mein server, aur app phone pe **Expo Go** se ya browser mein.

### Ek baar ka setup

Zaroori: Node 24 (`.nvmrc`), Docker Desktop.

```bash
corepack enable                 # pnpm activate (package.json ka version)
pnpm install
cp .env.example .env
pnpm db:up                      # Postgres (PostGIS) + Redis Docker mein
pnpm build
pnpm db:migrate
```

### Roz chalana — 2 terminal

```bash
# Terminal 1: backend (API :4000 + chat gateway :4001)
pnpm db:up && pnpm dev

# Terminal 2: app
pnpm mobile                     # QR code dikhega
```

**Phone pe (Android / iPhone):**

1. Phone pe **Expo Go** app install karo (Play Store / App Store se — free).
2. Phone aur Mac **same Wi-Fi** pe hon.
3. Android: Expo Go mein QR scan karo. iPhone: Camera app se QR scan karo.
4. macOS "node ko incoming connections allow karein?" pooche to **Allow**.
5. Login: apna number → OTP **123456** (local mein SMS nahi jaata) → naam.

App khud Mac ka IP pakad leti hai (Expo ke `hostUri` se) — kuch configure nahi karna.

**Browser mein (sabse aasaan test):** terminal 2 mein `w` dabao ya `pnpm web` → http://localhost:8081.
Har browser **tab alag user** hai — do tab kholo, do alag numbers se login karo, aur aapas mein chat karo.

**Do log, do phone:** dono same Wi-Fi pe Expo Go se QR scan karein, alag numbers se login karein. Chat shuru karne ke liye `+` dabao aur doosre ka number daalo.

## Roz ke commands

| Command                 | Kya karta hai                                              |
| ----------------------- | ---------------------------------------------------------- |
| `pnpm dev`              | API + chat gateway (watch mode)                            |
| `pnpm mobile`           | Expo dev server (phone ke liye QR)                         |
| `pnpm web`              | App browser mein                                           |
| `pnpm test`             | Saare unit tests (schemas, chat-core, API, components…)    |
| `pnpm test:integration` | Asli PostGIS + Redis (Docker) pe DB, API aur gateway tests |
| `pnpm lint`             | ESLint                                                     |
| `pnpm typecheck`        | TypeScript check                                           |
| `pnpm format`           | Prettier se formatting                                     |
| `pnpm db:generate`      | Schema badalne ke baad nayi migration                      |
| `pnpm db:migrate`       | Migrations DB pe lagata hai                                |
| `pnpm db:down`          | Docker containers band                                     |

**Browser E2E (Playwright):** backend + `pnpm web` chalte hue —
`pnpm --filter @yes-broker/mobile test:e2e` (do users login → chat → ticks → typing → reply).

## Rules

- Har feature uske tests ke saath merge hoga; CI (GitHub Actions) pass hona zaroori hai.
- Commit se pehle Husky + lint-staged lint/format chalata hai.
- Naya enum/option → `packages/schemas/src/enums.ts` mein add karo, phir `pnpm db:generate`.
- Migration generate hone ke baad SQL check karo — PostGIS columns pe SRID 4326 hona chahiye
  (drizzle-kit ise drop kar deta hai, haath se add karna padta hai).
- App mein naya package: `pnpm expo install <pkg>` (apps/mobile ke andar) — SDK-compatible version.
