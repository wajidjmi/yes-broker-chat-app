# Yes Broker — KT (Knowledge Transfer) Document

> **Kiske liye:** Naya developer, reviewer, ya koi bhi jo samajhna chahta hai ki ye project **kya hai, kaise bana,
> kya-kya use hua aur kyun**.
>
> **Kaise padhein:** Upar se neeche ek baar poora padho. Code chalana hai to pehle `README.md` follow karo, phir
> ye doc padhte hue code kholte jao — har section mein file ka path diya hai.
>
> **Ye doc zinda hai:** Har naye feature ke saath update hota hai. PDF dobara banane ke liye: `pnpm docs:pdf`
> (→ `docs/KT.pdf`). Last update: **2026-12-10** (UI designs final).

---

## 1. Project kya hai — ek nazar mein

**Yes Broker** ek real-estate platform hai jahan brokers, owners aur buyers:

1. **Leads / listings** daal sakte hain — kis area mein, kitne BHK, plot size, floor, road width, rate, rent/sale/resale,
   lat-long (map), photos, kisne post kiya, etc.
2. Aapas mein **WhatsApp jaisi real-time chat** kar sakte hain — jo kabhi na toote, net jaane pe bhi message kho na jaye.

Ek hi codebase se **Android, iPhone, Website** (aur baad mein Desktop) app banti hai.

### Abhi kya bana hua hai (status)

| Hissa                                      | Status       | Kahaan                                                   |
| ------------------------------------------ | ------------ | -------------------------------------------------------- |
| Monorepo, CI, lint, tests                  | ✅ Done      | root, `.github/workflows/ci.yml`                         |
| Shared validation (property, chat)         | ✅ Done      | `packages/schemas`                                       |
| Database schema (users, listings, chat)    | ✅ Done      | `packages/db`                                            |
| OTP login (dev mode: 123456)               | ✅ Done      | `apps/api/src/auth`                                      |
| Real-time 1:1 chat (ticks, typing, online) | ✅ Done      | `apps/chat-gateway`, `packages/chat-core`, `apps/mobile` |
| UI design (5 screens final)                | ✅ Done      | Design canvas — link `docs/DECISIONS.md` mein            |
| Listing post / search / map                | ⏳ Next      | Schema ready, API + screens baaki (design final)         |
| Photos in chat, push notifications         | ⏳ Baaki     | —                                                        |
| Website (Next.js), Desktop                 | ⏳ Baad mein | —                                                        |

Poora roadmap: `docs/PLAN.md`. Har decision ka "kyun": `docs/DECISIONS.md`.

---

## 2. Bada picture — Architecture

```
   +-------------+    +-------------+    +-------------+
   | Android app |    | iPhone app  |    | Web browser |   <-- ek hi Expo code
   +------+------+    +------+------+    +------+------+
          |                  |                  |
          +------------------+------------------+-----+
          |                                           |
          | HTTP (REST)                               | WebSocket (hamesha khula)
          |                                           |
          v                                           v
   +-------------+                           +-----------------+
   | API server  |                           | Chat Gateway    |  <-- sirf connections;
   | NestJS      |                           | 1 ... N copies  |      zyada users = aur copies
   | :4000       |                           | Socket.IO :4001 |
   +------+------+                           +----+--------+---+
          |                                       |        |
          |                                       |        v
          |                                       |  +-------------+
          |                                       |  | Redis       |  <-- kaun kis server pe,
          |                                       |  | pub/sub +   |      online / offline
          |                                       |  | presence    |
          |                                       |  +-------------+
          v                                       v
   +--------------------------------------------------------------+
   | PostgreSQL + PostGIS                                         |   <-- users, listings (lat/long)
   +--------------------------------------------------------------+       aur chat messages
```

**Do alag server kyun?**

- **API (NestJS, port 4000):** Normal request-response kaam — login, profile, chat list, purane messages laana.
  Stateless hai, kitni bhi copies chalao.
- **Chat Gateway (port 4001):** Har user ka ek **hamesha khula connection (WebSocket)**. Lakhs connections sambhalna
  alag tarah ka kaam hai, isliye alag process. Scale karna ho to bas aur copies chalao — **Redis** sabko jodta hai.

**Golden rule:** Gateway sirf connection sambhalta hai. Database ka saara logic `packages/db` mein hai, jise API aur
gateway dono use karte hain.

---

## 3. Tech stack — kya use hua aur KYUN

| Kya              | Tool                                                          | Kyun ye chuna                                                                                | Kya socha tha (alternative)                         |
| ---------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Language         | **TypeScript** (sab jagah)                                    | Ek language — app, server, shared code. Types se galtiyan compile time pe pakdi jaati hain   | Alag-alag languages = duplicate code                |
| Mobile + Web app | **Expo (React Native) SDK 58**                                | Ek code → Android + iOS + Web. Bina App Store ke Expo Go se phone pe test. OTA updates       | Flutter — Dart alag language, web SEO kharab        |
| Navigation       | **Expo Router**                                               | File = screen (`src/app/login.tsx` = login screen). Simple                                   | React Navigation manual setup                       |
| API server       | **NestJS 11**                                                 | Structure (modules, guards, DI) — team badhe to bhi code saaf rahe                           | Express (bahut khula, structure khud banana padta)  |
| Real-time        | **Socket.IO 4** + **Redis adapter**                           | Auto-reconnect, rooms, ack (callback) built-in. Redis se kai servers ek ho jaate hain        | Raw WebSocket (sab khud banana), paid (Pusher/Ably) |
| Database         | **PostgreSQL 17 + PostGIS**                                   | Reliable, transactions (chat order ke liye zaroori), PostGIS se "near me" (lat/long) search  | MongoDB (transactions/geo utne strong nahi)         |
| ORM              | **Drizzle**                                                   | SQL ke kareeb, TypeScript-first, PostGIS `geometry` column support                           | Prisma (PostGIS support kamzor)                     |
| Cache / presence | **Redis 7**                                                   | Bahut fast, online/offline count, servers ke beech message pahunchana                        | —                                                   |
| Validation       | **Zod 4**                                                     | Ek schema → validation **aur** TypeScript type dono. App aur server same rule use karte hain | Class-validator (sirf server)                       |
| Login token      | **JWT (jose)**                                                | Server ko session store nahi karna padta; API aur gateway dono verify kar lete hain          | Server-side sessions                                |
| Monorepo         | **pnpm workspaces + Turborepo**                               | Saare apps/packages ek repo mein, shared code `packages/*` mein, build cache se fast         | Alag repos (shared code copy-paste)                 |
| Tests            | **Vitest, Jest, Testing Library, Testcontainers, Playwright** | Har level pe test — function se le kar asli browser tak (section 9)                          | —                                                   |
| Local infra      | **Docker Compose**                                            | Ek command se Postgres + Redis — har developer ka setup same                                 | Har machine pe manually install                     |
| CI               | **GitHub Actions**                                            | Har push/PR pe saare tests apne aap                                                          | —                                                   |

**Versions jaan-boojh kar "latest se ek peeche":** TypeScript 5.9 (7 nahi), NestJS 11 (12 nahi) — decorators aur tooling
ki compatibility proven hai. Mobile app Expo ka apna TypeScript 6 use karti hai. (`docs/DECISIONS.md`)

---

## 4. Folder structure — kaun kya karta hai

```
yes-broker/
+-- apps/                       < chalne wali cheezein
|   +-- api/                    NestJS REST API (:4000)
|   +-- chat-gateway/           Socket.IO real-time server (:4001)
|   +-- mobile/                 Expo app — Android, iOS, Web (:8081)
+-- packages/                   < shared code (DRY — ek baar likho, har jagah use karo)
|   +-- schemas/                Enums + Zod validation + shared types
|   +-- db/                     Database schema, migrations, DB functions (repos)
|   +-- auth/                   JWT sign/verify
|   +-- api-client/             App se API call karne ka typed code
|   +-- chat-core/              App ka chat engine (UI se alag)
|   +-- config/                 Shared TypeScript settings
+-- docs/                       PLAN, DECISIONS, KT (ye doc)
+-- scripts/                    Helper scripts (jaise KT PDF banana)
+-- docker-compose.yml          Local Postgres + Redis
+-- .github/workflows/ci.yml    CI
```

**Dependency ka flow (kaun kise use karta hai):**

```
schemas  <-- sab use karte hain
   ^
  db  <-- api, chat-gateway          auth <-- api, chat-gateway
   ^
api-client <-- chat-core <-- mobile
```

**Important:** Packages `dist/` folder (compiled code) se use hote hain. Isliye `packages/*` mein badlaav ke baad
`pnpm build` chahiye. (`pnpm dev`, `pnpm mobile` ye khud kar lete hain.)

---

## 5. Har package/app detail mein

### 5.1 `packages/schemas` — ek rule, har jagah

- `src/enums.ts` — saare options ek jagah: property types, listing types (sale/rent/…), area units, facing, message types…
  **Database ke enums bhi yahin se bante hain** — naya option ek jagah add karo, har jagah aa jaata hai.
- `src/listing.ts` — property ka validation. Example rules:
  - Flat/house ke liye BHK zaroori; plot mein BHK/floor nahi ho sakta
  - Floor, total floors se zyada nahi
  - Security deposit / tenant preference sirf rent/lease/PG mein
  - Under-construction ho to possession date zaroori
  - Lat/long India ke andar ho (ulta bharne ki galti pakadta hai)
- `src/area.ts` — sqft, sqm, sqyd, gaj, acre → sqft conversion, rate per sqft.
  **Bigha jaan-boojh kar nahi** — har state mein alag size.
- `src/common.ts` — Indian phone number normalize (`"+91 98765-43210"` → `"+919876543210"`), pincode.
- `src/message.ts`, `src/chat.ts` — chat message ka shape, socket events ke types (client aur server **same type**
  use karte hain, isliye mismatch compile time pe pakda jaata hai).

### 5.2 `packages/db` — database

- `src/schema/*.ts` — tables (section 6).
- `migrations/` — SQL files jo database pe lagti hain (`pnpm db:migrate`).
- `src/repos/chat.ts` — **chat ka dil** (section 7.3): message save, receipts, chat list.
- `src/repos/users.ts` — user create/find/update, last seen.
- `src/testing.ts` — tests ke liye asli PostGIS Docker container start karna.

### 5.3 `packages/auth`

JWT token banana (`sign`) aur check karna (`verify`). Secret kam se kam 32 characters. API login pe token deta hai,
gateway connect pe wahi token check karta hai.

### 5.4 `apps/api` — REST API (NestJS)

| Method | Path                             | Kaam                                                        | Login chahiye |
| ------ | -------------------------------- | ----------------------------------------------------------- | ------------- |
| GET    | `/health`                        | Server + DB theek hai? (load balancer ke liye)              | Nahi          |
| POST   | `/v1/auth/otp/request`           | OTP bhejo (dev mein console pe, code hamesha 123456)        | Nahi          |
| POST   | `/v1/auth/otp/verify`            | OTP check → user banao/dhoondo → token do                   | Nahi          |
| GET    | `/v1/me`                         | Mera profile                                                | Haan          |
| PATCH  | `/v1/me`                         | Naam / role update                                          | Haan          |
| GET    | `/v1/conversations`              | Meri chat list (last message, unread count, peer)           | Haan          |
| POST   | `/v1/conversations`              | Phone number se chat shuru karo                             | Haan          |
| GET    | `/v1/conversations/:id/messages` | Messages (`afterSeq` = sync, `beforeSeq` = purane, `limit`) | Haan (member) |

Important files:

- `src/config/env.ts` — environment variables validate. Galat config pe **app start hi nahi hoti**
  (production mein aadhi-chalti app se behtar). Production mein dev OTP allowed hi nahi.
- `src/auth/otp.provider.ts` — `OtpProvider` interface. Abhi `DevOtpProvider`. MSG91 lagana = sirf ek nayi class.
- `src/auth/auth.guard.ts` — `Authorization: Bearer <token>` check.
- `src/common/zod-validation.pipe.ts` — request body ko `packages/schemas` ke Zod schema se check karta hai.

### 5.5 `apps/chat-gateway` — real-time server

- `src/server.ts` — saare socket events (section 7).
- `src/presence.ts` — kaun online hai. Redis mein har user ke **connections ka count** (phone + web dono khule
  ho sakte hain). Count 0 → offline + "last seen" save.
- `src/main.ts` — start, Redis adapter, `/health`, **graceful shutdown** (band hote waqt chal rahe kaam khatam hone
  tak rukta hai, phir DB/Redis band).
- **Sirf WebSocket transport** (polling nahi) → load balancer pe "sticky sessions" ki zaroorat nahi.

### 5.6 `packages/chat-core` — app ka chat engine

UI se bilkul alag (koi React nahi) — isliye mobile, web, desktop sab share karenge, aur tests mein fake network
laga ke har situation test hoti hai.

- `src/client.ts` — `ChatClient`: send, outbox, retry, reconnect sync, receipts, typing, presence.
  UI isse `subscribe()` + `getState()` se judta hai (React ka `useSyncExternalStore`).
- `src/messages.ts` — pure functions: message list mein daalna (bina duplicate), gap detect, **ticks nikalna**.
- `src/transport.ts` — Socket.IO connection (reconnect + jitter settings). Interface hai — kal kuch aur lagana ho to
  sirf ye file.

### 5.7 `apps/mobile` — Expo app

```
src/
+-- app/                     < har file ek screen (Expo Router)
|   +-- _layout.tsx          Providers + Stack; logged in/out ke hisaab se screens (Stack.Protected)
|   +-- login.tsx            Number → OTP → naam
|   +-- index.tsx            Chat list (+ green button = new chat)
|   +-- new-chat.tsx         Number daal ke chat shuru
|   +-- chat/[id].tsx        Chat screen
+-- components/              < chhote reusable tukde
|   +-- message-bubble.tsx   Green/white bubble + time + ticks (+ failed pe retry)
|   +-- message-ticks.tsx    🕓 ✓ ✓✓ blue
|   +-- chat-input-bar.tsx   Message box + send (Enter = send on web)
|   +-- chat-list-item.tsx   List ki ek row (avatar, naam, last msg, unread)
|   +-- chat-header-title.tsx  Naam + online / typing… / last seen
|   +-- connection-banner.tsx  "Connecting…" jab net nahi
|   +-- day-separator.tsx    "Today" / "Yesterday"
|   +-- avatar.tsx, form.tsx
+-- auth/auth-context.tsx    Login state, token save, API client
+-- chat/chat-context.tsx    ChatClient start/stop, useChatState()
+-- lib/format.ts            Time, date, naam, initials
+-- lib/token-storage.ts     Phone: SecureStore (encrypted). Web: sessionStorage (har tab alag user)
+-- config.ts                API/Chat URL — Expo ke hostUri se Mac ka IP apne aap
+-- theme.ts                 Saare rang aur spacing ek jagah
```

---

## 6. Database — tables aur kyun

| Table                  | Kya rakhta hai                                                          | Khaas baat                                                                |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `users`                | phone (unique, `+91…`), naam, role, verified, last_seen_at              | Login phone se                                                            |
| `listings`             | Property ke ~45 fields (type, BHK, area, floor, road, price, location…) | `location` = PostGIS point (lng, lat, SRID 4326) + GIST index → "near me" |
| `listing_media`        | Photos/video/floor plan URLs, order                                     | Listing delete → media bhi                                                |
| `conversations`        | Chat; `last_seq`, `direct_key`, `listing_id`                            | `direct_key` unique → same do logon ki ek hi chat                         |
| `conversation_members` | Kaun kis chat mein; `last_delivered_seq`, `last_read_seq`               | Ticks yahin se                                                            |
| `messages`             | `seq`, sender, `client_msg_id`, type, body, payload (JSON)              | `(conversation_id, seq)` unique, `(sender_id, client_msg_id)` unique      |

**Paisa** `bigint` rupaye mein (crores fit ho). **Area** original unit + normalized `area_sqft` (filter/sort ke liye).

**Migration rule:** `pnpm db:generate` ke baad SQL file check karo — drizzle-kit PostGIS ka `4326` hata deta hai,
`geometry(point, 4326)` haath se likhna padta hai.

---

## 7. Chat kaise kaam karti hai — step by step

### 7.1 Login flow

```
App: number daala → POST /v1/auth/otp/request → (dev: console pe OTP, code 123456)
App: OTP daala    → POST /v1/auth/otp/verify  → user bana/mila → JWT token
App: token save (phone: SecureStore, web: sessionStorage)
App: chat gateway se connect (handshake mein token) → gateway token verify → user ka "room" join
```

### 7.2 Socket events

| Direction    | Event            | Kaam                                                       |
| ------------ | ---------------- | ---------------------------------------------------------- |
| App → Server | `message:send`   | Message bhejo; server **ack** (callback) mein seq deta hai |
| App → Server | `receipt`        | "Mujhe mila" (delivered) / "Maine padha" (read)            |
| App → Server | `typing`         | Type kar raha hoon / ruk gaya                              |
| App → Server | `presence:query` | In users ka online/last seen batao                         |
| Server → App | `message:new`    | Naya message aaya                                          |
| Server → App | `receipt:update` | Saamne wale ne padha/paaya → ticks update                  |
| Server → App | `typing`         | Saamne wala type kar raha hai                              |
| Server → App | `presence`       | Koi online/offline hua                                     |

### 7.3 Ek message ka safar (sabse important)

Ramesh "Site visit kal?" bhejta hai Suresh ko:

```
1. Ramesh ka app (chat-core):
   - Naya clientMsgId (UUID) banata hai
   - Message turant screen pe 🕓 ke saath (optimistic UI)
   - Outbox (queue) mein daalta hai

2. Outbox → socket 'message:send' (10 sec timeout)
   - Net nahi / timeout → 1s, 2s, 4s… (max 30s) baad dobara (exponential backoff + jitter)
   - Same clientMsgId hi jaata hai → server duplicate nahi banayega

3. Gateway: validate (Zod) → Ramesh is chat ka member hai? → appendMessage()

4. appendMessage (packages/db/src/repos/chat.ts) — ek DB transaction:
   a. Conversation row LOCK (SELECT … FOR UPDATE) → is chat ke saare sends ek-ek karke
   b. Ye clientMsgId pehle aa chuka? → haan to wahi purana message wapas (duplicate nahi)
   c. last_seq + 1 → naya seq (1, 2, 3… bina gap)
   d. Message insert
   e. Ramesh ka apna read/delivered = ye seq

5. Gateway → Ramesh ko ack (seq ke saath) → Ramesh ke screen pe 🕓 → ✓
   Gateway → dono users ke "room" mein 'message:new' (Redis se har server tak)

6. Suresh ka app: message list mein (duplicate check) → chat khuli hai to 'receipt read', warna 'delivered'

7. Gateway: receipt save (seq sirf aage badhta hai — GREATEST) → Ramesh ko 'receipt:update'
   → Ramesh ke screen pe ✓✓ (delivered) → ✓✓ blue (read)
```

### 7.4 "Kabhi na toote" — har guarantee kaise milti hai

| Problem                                   | Hal                                                         | Code                              |
| ----------------------------------------- | ----------------------------------------------------------- | --------------------------------- |
| Retry pe same message do baar             | `clientMsgId` + DB unique `(sender_id, client_msg_id)`      | `appendMessage`                   |
| Do log ek saath bhejein → order kharab    | Conversation row lock + `seq`                               | `appendMessage`                   |
| Net gaya, message kho gaya                | Outbox + backoff retry, net aate hi flush                   | `chat-core/client.ts` `flush()`   |
| Net gaya, beech ke messages miss          | Reconnect pe "mere last seq ke baad sab do" (`afterSeq`)    | `syncAfterReconnect()`            |
| Seq 3 ke baad seedha 5 aaya               | Gap detect → beech wale API se laao                         | `hasGapBefore()` + `fetchAfter()` |
| Server restart pe sab ek saath reconnect  | Random delay (jitter, `randomizationFactor 0.5`)            | `transport.ts`                    |
| Server band hote waqt kaam adhoora        | Graceful shutdown — chal rahe handlers khatam hone tak wait | `server.ts` `close()`             |
| Kai servers — user A server 1, B server 2 | Redis adapter + har user ka room                            | `main.ts`, `userRoom()`           |
| "typing…" atak gaya (net gaya)            | 5 sec baad apne aap hat jaata hai                           | `onTyping()`                      |
| Har keystroke pe typing event             | 3 sec mein max ek                                           | `setTyping()`                     |
| Blue tick peeche chala jaye               | DB mein `GREATEST` — seq sirf aage                          | `markReceipt()`                   |
| Doosre ki chat padh le                    | Har event pe membership check, REST pe 403                  | `membersOf()`, controller         |

**Abhi ki kami (pata hai, next mein):** Outbox **memory** mein hai — net nahi aur app hi band kar di to pending
messages jaayenge. Fix: phone mein SQLite (expo-sqlite) mein save. Presence count server crash pe atak sakta hai
(6 ghante mein expire) — baad mein heartbeat-based.

---

## 8. App ka state kaise chalta hai

```
AuthProvider (login state + API client)
   +-- ChatProvider (login hote hi ChatClient start, logout pe stop)
          +-- Screens → useChatState() → ChatClient ka state
                         → koi bhi badlaav (naya msg, tick, typing) → screen re-render
```

- **App background** mein gayi → `setAppActive(false)` → read (blue) receipt nahi bhejte.
- **Phone pe server ka address:** `config.ts` Expo ke `hostUri` (`192.168.x.x:8081`) se Mac ka IP nikalta hai →
  API `:4000`, chat `:4001`. Deploy ke baad `.env` mein `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_CHAT_URL`.
- **Web pe har tab alag user** (sessionStorage) — ek computer pe do users bana ke test.

---

## 9. Testing — kya, kahaan, kyun

| Level                 | Tool                                | Kahaan                                          | Kya check hota hai                                                                                                     |
| --------------------- | ----------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Unit                  | Vitest                              | `packages/*/src/*.test.ts`                      | Validation rules, area conversion, chat engine (fake network)                                                          |
| Component             | Jest + React Native Testing Library | `apps/mobile/src/**/*.test.tsx`                 | Bubble, ticks, input bar                                                                                               |
| API                   | Vitest + Supertest                  | `apps/api/test`                                 | Health, auth, conversations, 403                                                                                       |
| Integration (asli DB) | Testcontainers (Docker)             | `packages/db/test`, `apps/*/test/*.int.test.ts` | 20 messages ek saath → seq gap-free; retry → duplicate nahi; **2 gateway servers + Redis** ke beech delivery; presence |
| E2E (asli browser)    | Playwright                          | `apps/mobile/e2e`                               | 2 users: login → chat → ✓✓ → blue → typing → reply → refresh                                                           |

**Kaise chalayein:** `pnpm test` · `pnpm test:integration` (Docker chahiye) · `pnpm test:e2e` (backend + web chalu).

**Fake network (`chat-core/src/test-utils.ts`):** Test net band/slow/wapas kar sakta hai, server error de sakta hai —
isse retry, ordering, reconnect sync sab bina asli server ke test hote hain. Tests ne asli bug pakda tha:
gap fill galat seq se fetch kar raha tha.

**CI:** Har push/PR pe GitHub Actions — format, lint, typecheck, unit, build + integration (asli PostGIS + Redis).

---

## 10. Kaam karne ka tareeka (workflow)

1. `git checkout develop && git pull`
2. `git checkout -b feature/<naam>` (ya `fix/…`, `docs/…`)
3. Code + **tests** likho
4. **Docs update:** `README.md` (kaise chalana / kya try karein), `docs/PLAN.md` (roadmap checkbox),
   `docs/KT.md` (naya hissa samjhao) + `pnpm docs:pdf`, bada decision → `docs/DECISIONS.md`
5. Commit (Husky apne aap lint + format) → push → **PR `develop` mein** → CI green → merge
6. Release: `develop` → `main` PR

---

## 11. Naya feature kaise jodein — example: "chat mein photo bhejna"

1. **Schema** — `packages/schemas`: `image` message type pehle se hai (`MESSAGE_TYPES`, `sendMessageSchema`). Nayi
   type chahiye to `enums.ts` mein add → `pnpm db:generate` → migration check.
2. **Upload** — API mein presigned-URL endpoint (photo seedha storage pe, chat server pe bojh nahi) + test.
3. **DB** — `appendMessage` already `payload` mein image data save karta hai (`messageContent()`).
4. **chat-core** — `sendImage()` method (outbox same rahega) + unit test fake transport se.
5. **UI** — `MessageBubble` mein image render + component test.
6. **E2E** — Playwright mein photo bhejne ka step.
7. **Docs** — README "kya try karein", PLAN checkbox, KT section 5/7, `pnpm docs:pdf`.

Har layer apni jagah, har layer ka apna test — yahi **component-based + DRY** ka matlab hai.

---

## 12. Gotchas (in pe time waste mat karna)

- **pnpm nahi mila:** `corepack enable`. pnpm update **mat** karo (project pnpm 10 pe).
- **Mac M-chip + PostGIS:** official image sirf amd64 → compose mein `platform: linux/amd64`, tests mein
  `.withPlatform()`. Docker mein Rosetta on rakho.
- **NestJS tests:** Vitest ka esbuild decorator metadata nahi banata → `unplugin-swc` lagaya hai.
- **Expo SDK 58:** purani yaad pe bharosa mat karo, versioned docs padho (`apps/mobile/AGENTS.md`).
  Naya package `pnpm expo install`. Testing Library 14 mein `await render()` / `await fireEvent…`.
- **iOS 26 header:** SDK 58 mein default transparent → humne `headerTransparent: false` lagaya.
- **Web pe message bubble ka time overlap:** normal spaces collapse hote hain → non-breaking spaces (` `).
- **Playwright + Expo web:** Stack purani screens DOM mein rakhta hai → `filter({ visible: true })`.
- **Packages `dist/` se:** shared code badla → `pnpm build`.

---

## 13. Shabdkosh (Glossary)

| Shabd               | Matlab (aasaan bhasha mein)                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------- |
| Monorepo            | Saare apps aur shared code ek hi Git repo mein                                              |
| WebSocket           | Server aur app ke beech hamesha khula connection — server khud message "push" kar sakta hai |
| Gateway             | Woh server jo ye connections sambhalta hai                                                  |
| Redis pub/sub       | Ek server ka message baaki saare servers tak pahunchane ka tareeka                          |
| Idempotency         | Ek kaam do baar ho jaye (retry) to bhi result ek hi baar wala                               |
| `clientMsgId`       | Phone ka banaya message ID — retry pe server pehchaan leta hai                              |
| `seq` (sequence)    | Har chat mein message number 1, 2, 3… — order aur missing message pakadne ke liye           |
| Ack                 | Server ka "haan, mil gaya" jawab                                                            |
| Outbox              | Bhejne wale messages ki queue — net aane tak rukti hai                                      |
| Exponential backoff | Retry ke beech ka gap badhta jaata hai: 1s, 2s, 4s…                                         |
| Jitter              | Thoda random delay — taaki lakhs users ek hi second pe retry na karein                      |
| Optimistic UI       | Server ke jawab se pehle hi screen pe dikha dena                                            |
| Presence            | Online / offline / last seen                                                                |
| Receipt             | Delivered (✓✓) / Read (blue) ki khabar                                                      |
| Graceful shutdown   | Server band hone se pehle chal raha kaam poora karna                                        |
| Migration           | Database mein table/column badalne ki SQL file                                              |
| PostGIS             | Postgres ka add-on — lat/long, distance, "near me"                                          |
| JWT                 | Login token — server sign karta hai, baad mein verify                                       |
| Zod schema          | Data ka rule (kaun field, kaisa) — validation + TypeScript type dono                        |
| CI                  | Har push pe apne aap chalne wale checks (GitHub Actions)                                    |
| Testcontainers      | Test ke liye asli database Docker mein start karna                                          |
| E2E                 | End-to-end — asli browser mein user jaisa test                                              |
| Expo Go             | Phone app jisme hamari app bina App Store ke chal jaati hai (development ke liye)           |

---

## 14. Aage kya (next steps)

1. Outbox ko phone mein save karna (expo-sqlite) — app band hone pe bhi pending messages bachein
2. Chat mein photo + property card
3. Phase 1: property post (saare fields + photos + map pin), feed, filters, "near me", listing detail —
   final designs: Home B (photo cards), Search A (list + chips), Listing B (WhatsApp info style),
   Post A (step-by-step wizard), Profile C (business dashboard)
4. Push notifications (development build)
5. Load testing (k6) — 1k → 10k → 50k connections
6. Beta: 50 brokers

Detail: `docs/PLAN.md` section 7 (Roadmap).
