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

| Hissa                                      | Status       | Kahaan                                                       |
| ------------------------------------------ | ------------ | ------------------------------------------------------------ |
| Monorepo, CI, lint, tests                  | ✅ Done      | root, `.github/workflows/ci.yml`                             |
| Shared validation (property, chat)         | ✅ Done      | `packages/schemas`                                           |
| Database schema (users, listings, chat)    | ✅ Done      | `packages/db`                                                |
| OTP login (dev mode: 123456)               | ✅ Done      | `apps/api/src/auth`                                          |
| Real-time 1:1 chat (ticks, typing, online) | ✅ Done      | `apps/chat-gateway`, `packages/chat-core`, `apps/mobile`     |
| UI design (5 screens final)                | ✅ Done      | Design canvas — link `docs/DECISIONS.md` mein                |
| Home feed (design B) + bottom nav          | ✅ Done      | `apps/mobile/src/app/(tabs)`, `GET /v1/listings`             |
| Property post wizard (design A) + photos   | ✅ Done      | `apps/mobile/src/app/post.tsx`, `/v1/listings`, `/v1/media`  |
| Listing pe "Chat" (poster se chat)         | ✅ Done      | `POST /v1/conversations { listingId }`                       |
| Listing detail (design B)                  | ✅ Done      | `apps/mobile/src/app/listing/[id].tsx`                       |
| Search + filters + sort (design A)         | ✅ Done      | `(tabs)/search.tsx`, `GET /v1/listings`                      |
| Profile / My business (design C)           | ✅ Done      | `(tabs)/profile.tsx`, `/v1/me/listings`, status endpoint     |
| Listing edit (same wizard, pehle se bhara) | ✅ Done      | `post.tsx?edit=<id>`, `PUT /v1/listings/:id`                 |
| Chat mein photo (bhejo, poori screen)      | ✅ Done      | `chat-core` `sendImage`, `MessageBubble`, `chat/[id].tsx`    |
| Push notifications (code; build baaki)     | 🟡 Code      | `apps/chat-gateway/src/push.ts`, `src/notifications`         |
| Map pin + Home map view                    | ✅ Done      | `src/components/map`, `post.tsx`, `(tabs)/index.tsx`         |
| Rate limits + security fixes               | ✅ Done      | `packages/auth/src/rate-limit.ts`, `apps/api/src/rate-limit` |
| Privacy Policy + Terms (draft)             | 🟡 Draft     | `apps/mobile/src/legal`, `docs/legal/README.md`              |
| Account delete, Report, views dedup        | ✅ Done      | `DELETE /v1/me`, `POST /v1/reports`, `listing_views`         |
| Listing pe Call (number masking)           | 🟡 Dev mode  | `apps/api/src/calls`, `POST /v1/listings/:id/call`           |
| Website (Next.js), Desktop                 | ⏳ Baad mein | —                                                            |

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

Yahin **rate limiter** bhi hai (`rate-limit.ts`): `RedisRateLimiter` (Lua script: INCR + expiry ek atomic step,
sab servers ki ek ginti) aur `MemoryRateLimiter` (tests / bina Redis). Package ioredis pe depend nahi karta —
bas `eval()` wala object chahiye. API aur gateway dono yahi use karte hain (section 7.9).

### 5.4 `apps/api` — REST API (NestJS)

| Method | Path                             | Kaam                                                                                                                                                                                                                                                                                                              | Login chahiye |
| ------ | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| GET    | `/health`                        | Server + DB theek hai? (load balancer ke liye)                                                                                                                                                                                                                                                                    | Nahi          |
| POST   | `/v1/auth/otp/request`           | OTP bhejo (dev mein console pe, code hamesha 123456)                                                                                                                                                                                                                                                              | Nahi          |
| POST   | `/v1/auth/otp/verify`            | OTP check → user banao/dhoondo → token do                                                                                                                                                                                                                                                                         | Nahi          |
| GET    | `/v1/me`                         | Mera profile                                                                                                                                                                                                                                                                                                      | Haan          |
| PATCH  | `/v1/me`                         | Naam / role update                                                                                                                                                                                                                                                                                                | Haan          |
| GET    | `/v1/conversations`              | Meri chat list (last message, unread count, peer)                                                                                                                                                                                                                                                                 | Haan          |
| POST   | `/v1/conversations`              | Chat shuru: `{ phone }` ya `{ listingId }` (listing ke poster se)                                                                                                                                                                                                                                                 | Haan          |
| GET    | `/v1/conversations/:id/messages` | Messages (`afterSeq` = sync, `beforeSeq` = purane, `limit`)                                                                                                                                                                                                                                                       | Haan (member) |
| GET    | `/v1/listings`                   | Feed / search: `category`, `city`, `q`, `lat`+`lng` (+`radiusKm`), `listingTypes`, `propertyTypes`, `bhk` (5 = 5+), `minPrice`/`maxPrice`, `minAreaSqft`/`maxAreaSqft`, `postedBy`, `readyToMove`, `sort` (newest / price_asc / price_desc), `cursor`, `limit`. Lists comma se (`bhk=2,3`). Pehle page pe `total` | Haan          |
| POST   | `/v1/listings`                   | Property post: `offers: [{ listingType, price, securityDeposit? }]`, `propertyTypes: [...]`, baaki fields + `photos`. Purana format (`listingType` + `price` + `propertyType`) bhi chalta hai                                                                                                                     | Haan          |
| GET    | `/v1/listings/:id`               | Ek listing ki poori detail (doosra user dekhe → views +1)                                                                                                                                                                                                                                                         | Haan          |
| PATCH  | `/v1/listings/:id/status`        | `{ status: active / sold / rented }` — sirf apni; sale → sold, rent → rented                                                                                                                                                                                                                                      | Haan (owner)  |
| PUT    | `/v1/listings/:id`               | Apni listing edit — poora form (POST jaisi validation), photos nayi list (pehli = cover). Status, views, post date same. Doosre ki 403                                                                                                                                                                            | Haan (owner)  |
| GET    | `/v1/me/listings`                | Meri listings (Live + Sold/Rented) + `viewsCount`, `leadsCount`                                                                                                                                                                                                                                                   | Haan          |
| POST   | `/v1/media`                      | Photo upload (multipart `file`) → `{ url: "/uploads/…" }`                                                                                                                                                                                                                                                         | Haan          |
| GET    | `/uploads/<file>`                | Upload hui photo (static)                                                                                                                                                                                                                                                                                         | Nahi          |

Important files:

- `src/config/env.ts` — environment variables validate. Galat config pe **app start hi nahi hoti**
  (production mein aadhi-chalti app se behtar). Production mein dev OTP allowed hi nahi.
- `src/auth/otp.provider.ts` — `OtpProvider` interface. Abhi `DevOtpProvider`. MSG91 lagana = sirf ek nayi class.
- `src/auth/auth.guard.ts` — `Authorization: Bearer <token>` check.
- `src/common/zod-validation.pipe.ts` — request body ko `packages/schemas` ke Zod schema se check karta hai.
- `src/media/media.storage.ts` — `MediaStorage` interface; abhi `LocalDiskMediaStorage` (`apps/api/uploads/`,
  env `UPLOAD_DIR`). S3 lagana = sirf nayi class. **Photo ke pehle bytes check** hote hain (JPG/PNG/WEBP) —
  client ka bataya type bharose layak nahi, isliye `.jpg` naam ki text/script file reject.
- `src/listings/listings.controller.ts` — feed / post / detail. DB logic `packages/db/src/repos/listings.ts` mein.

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
- `src/outbox-store.ts` — `OutboxStore` interface (load / add / remove) + memory wala (tests). Pending messages
  yahan save hote hain; app band karke kholo to `start()` unhe wapas screen pe daal ke bhejna shuru karta hai.
- `src/transport.ts` — Socket.IO connection (reconnect + jitter settings). Interface hai — kal kuch aur lagana ho to
  sirf ye file.

### 5.7 `apps/mobile` — Expo app

```
src/
+-- app/                     < har file ek screen (Expo Router)
|   +-- _layout.tsx          Providers + Stack; logged in/out ke hisaab se screens (Stack.Protected)
|   +-- login.tsx            Number → OTP → naam
|   +-- (tabs)/_layout.tsx   Neeche ka nav: Home · + (post) · Chats (unread badge)
|   +-- (tabs)/index.tsx     Home B: location, search, Buy/Rent/Plot/Shop/PG, photo cards, Chat
|   +-- (tabs)/search.tsx    Search A: text + Filters sheet + active chips (✕) + count + sort
|   +-- (tabs)/chats.tsx     Chat list (+ chat button = number se nayi chat)
|   +-- (tabs)/profile.tsx   Profile C: profile card + % complete, Live / Sold-Rented, views/leads, Mark sold, Log out
|   +-- listing/[id].tsx     Listing B: photo grid + gallery, price, Chat · Map · Share, details, address
|   +-- edit-profile.tsx     Naam, role (Owner/Broker/Builder/Buyer), company
|   +-- post.tsx             Post A: 5 step wizard (Type, Details, Price, Location, Photos); `?edit=<id>` = edit mode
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
|   +-- listing-card.tsx     Feed ka photo card (price, rate/sqft, BHK, area, floor, Chat)
|   +-- listing-row.tsx      Search ki list row;  my-listing-row.tsx  Profile ki row (actions alag)
|   +-- filter-sheet.tsx     Poora filter panel;   photo-gallery.tsx   Full screen photos
|   +-- category-row.tsx, choice-chips.tsx (single + multi), step-progress.tsx, bottom-nav.tsx (5 tabs), city-picker.tsx
|   +-- app-header.tsx, avatar.tsx, form.tsx (TextField, Primary/SecondaryButton, SwitchRow)
+-- auth/auth-context.tsx    Login state, token save, API client
+-- chat/chat-context.tsx    ChatClient start/stop, useChatState()
+-- chat/outbox-store.ts     Phone: pending messages SQLite (expo-sqlite) mein; outbox-store.web.ts = localStorage
+-- lib/format.ts            Time, date, naam, initials
+-- lib/post-draft.ts        Wizard ka data + har step ka validation; listingToDraft (edit), makeCover (unit tested)
+-- lib/use-listings-feed.ts Feed: filters, pages (cursor), refresh — purana jawab late aaye to ignore
+-- lib/media.ts             Photo upload (web: File, phone: uri) + `/uploads/…` → poora link
+-- lib/places.ts            GPS location (+ phone pe address) aur city list
+-- lib/search-filters.ts    Filters → API query + active chips (unit tested)
+-- lib/listing-details.ts   Detail rows (sirf bhare fields) + Google Maps link
+-- lib/profile.ts           Profile % complete + "next" hint
+-- lib/share.ts             Share (web pe sirf jab browser support kare)
+-- lib/use-debounced.ts     Search box: ruk ke API call
+-- lib/token-storage.ts     Phone: SecureStore (encrypted). Web: sessionStorage (har tab alag user)
+-- config.ts                API/Chat URL — Expo ke hostUri se Mac ka IP apne aap
+-- theme.ts                 Saare rang aur spacing ek jagah
```

---

## 6. Database — tables aur kyun

| Table                  | Kya rakhta hai                                                                                    | Khaas baat                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `users`                | phone (unique, `+91…`), naam, role, verified, last_seen_at                                        | Login phone se                                                                             |
| `listings`             | Property ke ~40 fields (`property_types` list, BHK, area, floor, road, location…)                 | `location` = PostGIS point + GIST index → "near me"; `property_types` pe GIN index         |
| `listing_offers`       | Listing kis type mein + uski price: (listing_id, listing_type) → price, rate/sqft, deposit, order | Sale + Rent = 2 rows. Feed har listing ka match hone wala offer `JOIN LATERAL` se leta hai |
| `listing_media`        | Photos/video/floor plan URLs, order                                                               | Listing delete → media bhi                                                                 |
| `conversations`        | Chat; `last_seq`, `direct_key`, `listing_id`                                                      | `direct_key` unique → same do logon ki ek hi chat                                          |
| `conversation_members` | Kaun kis chat mein; `last_delivered_seq`, `last_read_seq`                                         | Ticks yahin se                                                                             |
| `messages`             | `seq`, sender, `client_msg_id`, type, body, payload (JSON)                                        | `(conversation_id, seq)` unique, `(sender_id, client_msg_id)` unique                       |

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

**Pending messages app band hone pe bhi bachte hain:** har pending message phone mein (SQLite, web pe localStorage)
save hota hai, server ack pe hatta hai. App dobara khule → wapas 🕓 dikhta hai aur usi `clientMsgId` se jaata hai,
isliye agar pehle pahunch chuka tha to bhi duplicate nahi. Store kharab ho to chat memory se chalti rehti hai.

**Abhi ki kami:** Presence count server crash pe atak sakta hai (6 ghante mein expire) — baad mein heartbeat-based.

---

### 7.5 Property post ka safar (Post A wizard → Home B feed)

```
1. App: neeche "+" → post.tsx (5 step). Har "Next" pe lib/post-draft.ts → stepErrors():
   draft → createListingSchema (wahi Zod rules jo server pe) → sirf is step ke fields ke errors
   (Area khaali → "Enter the area", flat pe BHK nahi → "BHK is required for this property type")
2. Price step: "= ₹1.85 Cr · ₹11,212 / sqft" turant (formatPrice + pricePerSqft, packages/schemas)
3. Location: "Use my location" (expo-location; phone pe address bhi bhar deta hai) ya city chuno
4. Photos: expo-image-picker → "Post listing":
   a. Har photo POST /v1/media (FormData) → { url: "/uploads/<uuid>.jpg" }
      (jo upload ho chuki, retry pe dobara nahi)
   b. POST /v1/listings { ...fields, photos: [{ url }] }
5. Server (repos/listings.ts → createListing): ek transaction mein listing + listing_media,
   area_sqft aur price_per_sqft wahin bante hain, location PostGIS point
6. Home pe wapas → feed refresh → GET /v1/listings (naye pehle, 20-20 karke cursor se)
7. Doosra user card pe "Chat" → POST /v1/conversations { listingId } → us poster se chat
   (listing chat se judi rehti hai; apni listing pe "Your listing", Chat nahi)
```

**Feed ke filters** (`FEED_CATEGORY_FILTERS`, `packages/schemas/src/listing-view.ts`): Buy = sale/resale ghar,
Rent = rent/lease ghar, Plot = plot/agri land, Shop = shop/office/warehouse, PG = pg. Ek jagah define — app aur
server ka matlab kabhi alag nahi.

**Pagination:** offset nahi, **cursor** (`created_at` + `id`) — naye listings aate rahein to bhi page 2 mein
repeat ya miss nahi hota.

### 7.6 Push notification ka safar

```
1. Login → app (src/notifications/push-registration.tsx): Android channel "messages" → permission →
   Expo push token → PUT /v1/me/push-token { token, platform } → push_tokens table
   (ek phone = ek token; doosra user us phone pe login kare to token uska)
2. A message bhejta hai → gateway: ack + message:new (pehle jaisa) → PHIR alag se notifyOfflineMembers():
   B ka koi connection khula hai (Redis presence)? → haan: kuch nahi (B ko socket se mil gaya)
                                                  → nahi: B ke tokens → Expo push API (100-100 ke batch)
   Notification: title = A ka naam, body = messagePreview() ("📷 Photo" bhi), data = { conversationId }
3. Expo bole "DeviceNotRegistered" (app uninstall) → token DB se delete
4. B notification pe tap → app khulti hai → useLastNotificationResponse → /chat/<conversationId>
5. Logout → DELETE /v1/me/push-token (pehle, kyunki API ko login chahiye)
```

**Kahan nahi chalta (Expo ka rule, SDK 53+):** web pe nahi; **Android Expo Go mein nahi** — development build
chahiye; token ke liye EAS project ID chahiye (`eas init`). Ye na ho to app chupchaap bina push ke chalti hai
(`pushUnsupportedReason()`), chat pe koi asar nahi.

**Kyun gateway se seedha, queue nahi:** abhi 50 brokers — ek HTTP call kaafi. `PushSender` interface hai; scale pe
BullMQ worker wahi interface use karega, gateway sirf job daalega. Push fail ho to message nahi rukta (ack pehle).

### 7.7 Map (Leaflet + OpenStreetMap)

```
components/map/map-html.ts  → buildMapHtml(config): ek poora HTML page (Leaflet CDN se, OSM tiles)
components/map/map-view.tsx      → phone: react-native-webview (Expo Go mein bhi), baseUrl = API_URL
components/map/map-view.web.tsx  → web: <iframe srcdoc sandbox="allow-scripts"> (app ka token map tak nahi pahunchta)
Map → app: JSON message { source: 'yb-map', type: 'pin' | 'move' | 'ready' } → parseMapEvent()
```

- **Post wizard (Location):** GPS / city ke baad map pe pin — khiskao ya map pe tap karo → `lat/lng` draft mein.
  Map tab dobara banta hai jab location bahar se badle (`key`), pin khiskane pe nahi (warna loop).
- **Home → Map:** jitni listings load hui (feed), unke price pins (`compactPrice`: "₹1.95 Cr", "₹45k/mo");
  pin tap → neeche `ListingRow` preview → detail.
- **Listing detail:** Address ke neeche chhota map (zoom/drag band) + "Open in Google Maps".

**Kyun Google Maps / react-native-maps nahi:** web pe nahi chalta, API key + billing chahiye, aur naye SDK pe
development build. Leaflet phone (Expo Go) + browser dono pe ek hi code. **Dhyan:** OSM ke free tiles halke use
ke liye hain — beta ke baad `TILE_URL` paid provider (MapTiler / Stadia, key ke saath) pe. CARTO ab key maangta hai.

### 7.8 Call with number masking

```
Buyer detail pe "Call" → POST /v1/listings/:id/call
  → apni listing? 400 · band (sold/rented)? 409 · ek ghante mein 10 calls ho gayi? 429
  → CallProvider.connect({ from: buyer ka phone, to: poster ka phone })   ← number sirf server pe
  → call_requests table mein entry → app ko sirf { status, message } (number kabhi nahi)
```

- **Asli provider (Exotel / Knowlarity — "click to call"):** pehle buyer ke phone pe call, uthate hi poster se
  jodta hai. Dono ko provider ka virtual number dikhta hai. Ye sirf ek nayi class (`CallProvider`) hogi + env
  `CALL_PROVIDER`. Production mein `dev` provider allowed nahi (env check, OTP jaisa).
- **Abhi (dev):** koi call nahi lagti; app mein saaf message "Calling isn't set up yet (dev mode)…".
- **Limit kyun:** har masked call ka paisa lagta hai + spam rokna. `call_requests` aage broker ke leads / CRM mein.

### 7.9 Security + rate limits

**Rate limit kaise lagta hai (API):**

```
Request → [har IP: 600/min middleware] → AuthGuard (req.user) → RateLimitGuard (@RateLimit(...) wale rules)
  → rule.key(req): IP / user id / phone (phone schema se normalize — "98…" aur "+9198…" ek hi ginti)
  → limiter.hit("otp-request:phone:+91…", { limit, windowMs }) → zyada? 429 + Retry-After + English message
```

- Saari limits ek file mein: `apps/api/src/rate-limit/rules.ts`. Route pe `@RateLimit(RULES.upload)`.
- `@RateLimit` method pe lagta hai, isliye class ke `AuthGuard` ke **baad** chalta hai aur `req.user` milta hai.
- Localhost (dev / test) pe **IP wali** limits skip hoti hain, kyunki E2E ek computer se bahut users banata hai.
  Number aur user wali limits wahan bhi chalti hain (integration test: `apps/api/test/security.int.test.ts`).
- Load balancer ke peeche `TRUST_PROXY=1`, warna sab users ka IP load balancer ka dikhega aur sab ek saath ruk jayenge.
- **Chat gateway:** `message:send` pe 120/min/user, ginti Redis mein. Zyada hone pe ack `rate_limited` aata hai,
  aur chat-core use `internal` jaisa maanta hai: message outbox mein rehta hai aur backoff ke baad retry hota hai.

**Security review (2026-12-11) mein kya mila aur kya theek hua:**

| Mila                                                                                  | Fix                                                                                 |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Listing se chat → chat list API mein dono ka **phone number** (masking toot rahi thi) | `listConversations`: listing wali chat mein `phone: null`; push title mein bhi nahi |
| `presence:query` se kisi bhi user ka online / last seen                               | Sirf `getPeerIds` (jinse chat hai)                                                  |
| Photo link mein koi bhi https URL (tracking pixel)                                    | `mediaUrlSchema` = sirf `/uploads/<naam>.jpg/png/webp`                              |
| `{ phone, listingId }` dono bhejo → kisi aur ki listing chat se jud jaati             | Schema: dono ek saath nahi                                                          |
| Kachra feed cursor (galat uuid / decimal) → 500                                       | `decodeCursor` uuid + safe integer check → pehla page                               |
| OTP pe koi limit nahi (6 digit guess ho sakta tha)                                    | Rate limits upar                                                                    |
| CORS sab ke liye, `X-Powered-By`, headers nahi; socket 1 MB message                   | `CORS_ORIGINS` env, nosniff / DENY / no-referrer / HSTS; socket 64 KB               |

Theek paaye gaye (dobara check mat karna):

- listing edit / status mein owner check
- messages / typing / receipt mein membership check
- SQL hamesha parameterized, LIKE escape
- upload mein bytes se type check, UUID naam, 10 MB
- map HTML escape, iframe sandbox
- token SecureStore / sessionStorage mein

**Abhi baaki:**

- refresh token (abhi 30 din ka access token)
- phone se chat shuru karne pe "ghost user" ban jaata hai, jo abhi sirf rate limit se ruka hai

**Legal:** Privacy Policy + Terms `apps/mobile/src/legal/documents.ts` mein hain (ek jagah, English), aur screen
`src/app/legal/[doc].tsx` pe dikhti hain. Ye screen `Stack.Protected` ke bahar hai taaki login se pehle bhi khule.
Launch se pehle ki checklist aur trademark report: `docs/legal/README.md`.

### 7.10 Account delete, Report, Views

**Account delete** (`DELETE /v1/me` → `deleteAccount()` in `packages/db/src/repos/users.ts`, ek transaction):

```
listings (offers, media, views, call_requests cascade) DELETE
push_tokens, call_requests (dono taraf), listing_views (main viewer) DELETE
users: phone = 'deleted:<id>', name/role/company = null, deleted_at = now()   ← row rehti hai
→ API: listing photos ki files hatao (jo kisi aur listing / chat photo mein use nahi ho rahi)
```

- Row kyun rehti hai: `messages.sender_id` aur `conversation_members.user_id` usi pe hain. Doosre ki chat
  history na toote, isliye wahan "Deleted account" dikhta hai (`peers[].deleted = true`, naam aur number null).
- Purana token: `AuthGuard` aur gateway ka `io.use` dono `isActiveUser()` check karte hain, isliye token turant 401 deta hai.
- Gateway `message:send`: chat ka doosra member deleted ho to `forbidden` "This account has been deleted".
  App mein input bar ki jagah note dikhta hai.
- Usi number se login: `upsertUserByPhone` ko woh number nahi milta (phone badal chuka hai), isliye naya user banta hai.
- Abhi khula: delete ke waqt agar socket already juda hai to woh reconnect tak juda rehta hai. App khud signOut
  karti hai, isliye asli case mein nahi hota.

**Report** (`POST /v1/reports`, table `reports`):

- Listing report → `reported_user_id` = poster. User report → **conversation id** bhejte hain, server doosra
  member nikalta hai, taaki koi kisi random user id ko report na kar sake.
- Ek hi cheez 24 ghante mein dobara report ho to nayi row nahi banti (jawab wahi "Thanks…").
- Rate limit: 20 reports/din.
- Team abhi SQL se dekhti hai, admin panel Phase 4 mein:
  `select * from reports where status = 'open' order by created_at;` (repo mein `listOpenReports`).
  Action ke baad `status = 'resolved' | 'dismissed'` aur `resolved_at` set karo.
- Auto-hide nahi kiya, warna competitor 3 report karke kisi ki listing hata deta.

**Views:** `recordListingView` ek SQL mein yeh karta hai:

- `listing_views (listing_id, viewer_id, day)` mein insert, `on conflict do nothing`
- nayi row bani tabhi `views_count + 1`
- din India ka hai (`now() at time zone 'Asia/Kolkata'`)

Ek saath 3 request aayein tab bhi count 1 hi badhta hai (primary key).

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

| Level                 | Tool                                | Kahaan                                          | Kya check hota hai                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | ----------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                  | Vitest                              | `packages/*/src/*.test.ts`                      | Validation rules, area conversion, chat engine (fake network)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Component             | Jest + React Native Testing Library | `apps/mobile/src/**/*.test.tsx`                 | Bubble, ticks, input bar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| API                   | Vitest + Supertest                  | `apps/api/test`                                 | Health, auth, conversations, 403                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Integration (asli DB) | Testcontainers (Docker)             | `packages/db/test`, `apps/*/test/*.int.test.ts` | 20 messages ek saath → seq gap-free; retry → duplicate nahi; **2 gateway servers + Redis** ke beech delivery; presence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| E2E (asli browser)    | Playwright                          | `apps/mobile/e2e`                               | (1) 2 users: login → chat → ✓✓ → blue → typing → reply → refresh. (2) Broker wizard se post (galat input errors, photo upload) → feed → buyer "Chat" → broker ko message (3) Search filters → detail → Chat; broker Profile mein views/leads → Mark sold → feed se gayab; buyer profile edit. Har page pe "nested button" HTML error guard (4) Chat server tak net nahi → message → page reload (app band) → message bacha → net aate hi ek hi baar pahuncha (5) Broker Profile se listing edit (price, cover photo) → RERA bacha → buyer ko nayi price (6) Layout: 360 / 820 / 1440px pe kata button, side scroll, error ki jagah (7) Sale + Rent, Flat + Builder Floor post → Buy mein sale price, Rent mein rent price → detail mein dono → Profile pe Mark sold + Mark rented → edit mein dono prices |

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

## 11. Naya feature kaise jodein — example: "chat mein photo bhejna" (aise hi bana)

1. **Schema** — `packages/schemas`: `image` message type pehle se tha. Link `mediaUrlSchema` (`common.ts`) se check
   hota hai — sirf apne server ka `/uploads/…` ya `https://` (listing photos bhi yahi use karti hain, DRY).
   `imagePayload()` + `messagePreview()` ("📷 Photo") — app, chat list aur aage push notification sab yahi use karenge.
2. **Upload** — wahi `POST /v1/media` jo listing photos ka hai (bytes se JPG/PNG/WEBP check). S3 aane pe presigned URL.
3. **DB** — `appendMessage` already `payload` mein image data save karta tha (`messageContent()`); test add kiya.
4. **chat-core** — `sendImage()` (outbox same), `retry()` ab text + photo dono ke liye (`resendInput`).
5. **UI** — `ChatInputBar` mein photo button (upload ke waqt spinner), `MessageBubble` mein photo (240px chaudai,
   lambai ratio se 140–320), tap = `PhotoGallery` poori screen. Upload fail → input ke upar laal line.
6. **E2E** — `e2e/chat-photo.spec.ts`: photo chuno → doosre ki chat list mein "📷 Photo" → tap = poori screen.
7. **Docs** — README "kya try karein", PLAN checkbox, KT, DECISIONS, `pnpm docs:pdf`.

**Kyun pehle upload, phir message:** message outbox mein sirf chhota JSON rehta hai. Photo (MBs) ko outbox mein rakhna
= phone ki storage + app restart pe file ka path kho sakta hai. Isliye net na ho to photo bhejna turant error deta hai
(text messages offline bhi queue hote hain).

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
- **Packages `dist/` se:** shared code badla → `pnpm build`. (API `pnpm dev` sirf `apps/api` dekhta hai —
  `packages/schemas` badla to `pnpm build` ke baad API restart karo.)
- **App ka saara UI text English mein** (buttons, labels, errors, placeholders, permission popups, server ke error
  messages jo app mein dikhte hain). Hinglish sirf docs aur comments mein.
- **Zod cross-field rules (superRefine) tab chalte hain jab baaki fields sahi hon** — isliye wizard mein pehle
  "Enter the area" dikhta hai, area bharne ke baad "BHK is required…".
- **Photo upload:** web pe picker `asset.file` (File) deta hai, phone pe sirf `uri` → `lib/media.ts` dono sambhalta hai.
  `reverseGeocodeAsync` web pe nahi chalta (sirf Android/iOS).
- **Edit pe data mat mitao:** wizard mein jo fields nahi (RERA, possession, parking, lift…) woh draft ke `extras`
  mein rehte hain aur wapas jaate hain. Server pe edit = poora form, khaali field = NULL.
- **Chips ka selected state:** web pe `aria-checked` prop (RN `accessibilityState` se web pe nahi banta) —
  screen reader aur Playwright `toBeChecked()` dono isi se.
- **Multi-select (Sale + Rent, Shop + Office):** listing ke offers `listing_offers` table mein. Search mein
  `listingTypes` / category aur price range **ek hi offer** pe lagte hain — card pe wahi offer dikhta hai
  (`listingType` / `price` = dikhne wala; saare `offers` mein). Price sort bhi usi se.
- **Purane app ka format** (`listingType`, `price`, `propertyType`) API `createListingRequestSchema` mein naye
  mein badal leti hai — phone pe purana bundle ho to bhi post na toote.
- **Type rules (Sale + Resale nahi, Plot + Flat nahi)** `listingTypeIssues()` mein — Zod ke cross-field rules
  tabhi chalte hain jab baaki fields valid hon, isliye wizard ka pehla step ise seedha chalata hai.
- **drizzle-kit rename prompt:** column hatao + naya banao ek saath → interactive sawaal (CI / script mein
  atak jaata hai). Do migrations banao: pehle add + data copy (0002), phir purane columns drop (0003).
  `test/migration-data.int.test.ts` purane data ko naye format mein jaate check karta hai.
- **Har screen size:** app ek column mein (max 720px, `app/_layout.tsx`) — desktop pe phailti nahi. `e2e/layout.spec.ts`
  360 / 820 / 1440px pe check karta hai: button ka text kinare se chipka/kata nahi, page side mein scroll nahi.
- **Form errors ek jaise:** `FieldError` (icon + laal text) hamesha usi input / chips ke theek neeche; input ki line
  aur label laal. Naya form banao to `TextField error=` / `Section error=` hi use karo, apna laal text nahi.
- **E2E ka alag tsconfig** (`e2e/tsconfig.json`, Node types) — app ke types mein Node globals nahi aate.
- **Demo data:** `pnpm db:seed` → `packages/db/src/seed/demo.ts` (3 demo users `+91900000000{1,2,3}`, 10 listings,
  alag-alag din). Photos `packages/db/seed/photos/<tag>-n.jpg` se API ke uploads folder mein copy hoti hain.
- **Button ke andar button nahi** (web pe galat HTML): card ka clickable hissa aur "Chat" / "Mark sold" buttons
  alag siblings. E2E har page ke console pe nazar rakhta hai — aisa error aaya to test fail.
- **React Native 0.88:** `StyleSheet.absoluteFillObject` hat gaya — `position: 'absolute'` + `top/right/bottom/left: 0`.
- **Sort + pages:** cursor mein sort ka value (date ya price) + id; doosre sort ka cursor aaye to ignore (pehla page).
- **Photos ka link** DB mein `/uploads/…` (relative) save hota hai, poora `http://<IP>:4000` nahi — Mac ka IP badle to
  bhi purani photos chalein. App `resolveMediaUrl()` se API_URL lagati hai.
- **Naya route (`src/app/...`) banaya to typecheck "not assignable to type '/' | …" bole:** typed routes ki file
  (`.expo/types/router.d.ts`) purani hai. Ek baar `pnpm mobile` chalao, file apne aap ban jaati hai.
- **429 local pe:** rate limit ki ginti Redis mein (`rl:*` keys) rehti hai, isliye `pnpm dev` restart se reset nahi hoti.
- **Supabase:** Session pooler URL (5432) + `?sslmode=no-verify` + `DATABASE_POOL_MAX=5`. Integration tests phir bhi Docker pe chalte hain.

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

1. **Naam ka faisla** — trademark lawyer (shuruaati check mein medium-high risk, `docs/legal/README.md`); legal details + account delete
2. Deploy (beta brokers ke liye) + development build (`eas init`, FCM / APNs keys) taaki push chale, photos S3 + CDN pe
3. Call provider (Exotel / Knowlarity) account + class, "Report fake listing"
4. Purani photos (edit mein hatai hui) disk se saaf karna — background job
5. Chat mein property card; map tiles paid provider pe (traffic badhne pe)
6. Load testing (k6) — 1k → 10k → 50k connections
7. Beta: 50 brokers

Detail: `docs/PLAN.md` section 7 (Roadmap).
