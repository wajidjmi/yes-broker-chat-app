# Yes Broker — context for Claude

- Real estate leads + WhatsApp-jaisi real-time chat app. Mobile + web + desktop.
- Master plan: @docs/PLAN.md — confirmed decisions: @docs/DECISIONS.md — setup/commands: @README.md
- Stack (final): Expo + Next.js + NestJS, all TypeScript, Turborepo + pnpm monorepo. Chat = separate WebSocket gateway (Socket.IO + Redis).
- Approach: MVP + 50-broker closed beta first; scale features based on feedback.
- Code rules: component-based, DRY (shared logic in `packages/*`), every feature ships with tests; CI must pass.
- User prefers Hinglish (Roman Hindi + English) in replies and docs. **But all app UI text (buttons, labels, errors, placeholders, permission prompts, API/validation messages shown to users) must be English — never Hinglish.**
- Any new decision → add a row to docs/DECISIONS.md.
- Docs to keep in sync with every feature (same PR): `docs/PLAN.md` roadmap checkboxes + status line, `docs/KT.md` (how/what/why, Hinglish) then `pnpm docs:pdf` to regenerate `docs/KT.pdf`.
- README.md is the "how to run locally" guide (Hinglish, clone se chalane tak). Update it with every feature/command change: setup steps, kya try karein, troubleshooting.
- Git flow: `main` (stable) ← `develop` ← feature branches (`feature/…`, `fix/…`, `docs/…`). Never commit straight to main/develop; branch from develop and open a PR into develop.

## Gotchas

- Enums live once in `packages/schemas/src/enums.ts`; DB pgEnums are built from them.
- drizzle-kit drops PostGIS SRID — after `pnpm db:generate`, fix `geometry(point)` → `geometry(point, 4326)` in the SQL.
- `postgis/postgis` image is amd64-only → `platform: linux/amd64` in compose and `.withPlatform()` in tests (Apple Silicon).
- API tests use `unplugin-swc` (Vitest's esbuild can't emit decorator metadata for Nest DI).
- Workspace packages are consumed from `dist/` → turbo builds deps first (`^build`).
- Mobile = Expo SDK 58 (`apps/mobile/AGENTS.md`: check versioned Expo docs, don't trust memory). Use `pnpm expo install`. RNTL 14: `await render(...)` and `await fireEvent...`.
- Local run: `pnpm dev` (API :4000 + gateway :4001) + `pnpm mobile`/`pnpm web`. Dev OTP = 123456. App derives host from Expo `hostUri`.
- Web E2E: `pnpm --filter @yes-broker/mobile test:e2e` (needs backend + web running). Stack keeps old screens in DOM → filter `{ visible: true }`.
- Chat seq/idempotency logic lives in `packages/db/src/repos/chat.ts` (`appendMessage` locks the conversation row). Client engine: `packages/chat-core`; pending messages persist via its `OutboxStore` (app: `src/chat/outbox-store.ts` SQLite, `.web.ts` localStorage).
