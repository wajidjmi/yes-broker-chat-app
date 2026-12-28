# 🏠 Yes Broker — Master Plan (App + Web + Desktop + Real-time Chat)

> **Status (2026-12-10):** Phase 0 (foundation) + local chat MVP ready — WhatsApp jaisi 1:1 chat local pe chal rahi hai.
> Phase 1 ki 5 screens ban gayi (Home, Search, Listing detail, Post, Profile) + chat (2026-12-10).
> Listing edit, pending messages, multi-select, chat mein photo, push notifications (code), map (pin + map view) aur Call (number masking, dev mode) ban gaye (2026-12-11).
> Rate limiting + security review ke fixes, Privacy Policy + Terms (draft) aur naam ka trademark check (2026-12-11) — risk mila, `docs/legal/README.md`.
> Account delete, Report (listing + chat) aur views ki dedup (din mein ek user = 1 view) (2026-12-11).
> Agla: naam ka faisla (lawyer), deploy + development build (push) + call provider.
>
> **Ye doc zinda hai:** har feature ke saath section 7 (Roadmap) ke checkbox update hote hain
> (`[x]` = done, `[~]` = aadha, `[ ]` = baaki). Kya bana aur kaise — `docs/KT.md` (PDF: `docs/KT.pdf`).
> Decisions — [DECISIONS.md](./DECISIONS.md). Chalana kaise hai — `README.md`.

---

## 1. Tech choice — React Native (Expo) vs Flutter

**✅ Final: React Native with Expo, TypeScript.**

Expo aur React Native alag-alag options nahi hain. Expo, React Native ko use karne ka aaj ka officially recommended tarika hai. Asli comparison **React Native (Expo) vs Flutter** ka hai.

| Point              | React Native (Expo)                                         | Flutter                                           |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------- |
| Language           | TypeScript, jo backend, web aur mobile teeno mein chalegi   | Dart, jo sirf app mein chalegi                    |
| Website SEO        | Next.js website se Google pe listings dikh sakti hain       | Flutter web canvas pe render hota hai, SEO kharab |
| Code sharing       | Types, validation, API client aur chat logic share hota hai | Web pe sharing kamzor                             |
| OTA updates        | Expo EAS Update se bina store review ke fix                 | Seedha nahi                                       |
| Developers (India) | Bahut aasaan milte hain                                     | Thoda kam                                         |
| Performance        | New Architecture ke baad chat app ke liye kaafi             | Thodi zyada smooth, farak nahi padega             |
| Libraries          | Sabse bada ecosystem                                        | Chhota                                            |

**Kyun:** Real estate listings ko Google pe dikhna chahiye, isliye website Next.js mein honi chahiye. Website React mein hai to app bhi React Native mein bana lo, kyunki ek language aur ek team se teeno platform ban jaate hain.

### Final stack

| Platform                   | Technology                                                    |
| -------------------------- | ------------------------------------------------------------- |
| Mobile (Android + iOS)     | Expo (React Native) + TypeScript                              |
| Website                    | Next.js (SEO-friendly listing pages)                          |
| Desktop                    | Tauri ya Electron, jo web ko wrap karega (sabse last)         |
| Backend API                | Node.js + NestJS (TypeScript)                                 |
| Chat server                | Alag Node.js WebSocket gateway (Socket.IO + Redis)            |
| Main DB                    | PostgreSQL + PostGIS (lat/long, "near me")                    |
| Search                     | Typesense / Meilisearch (bahut bada scale hone pe OpenSearch) |
| Cache / presence / pub-sub | Redis                                                         |
| Background jobs            | BullMQ, scale hone pe Kafka                                   |
| Media                      | AWS S3 + CloudFront CDN                                       |
| Push                       | FCM / APNs (Expo Notifications)                               |
| Maps                       | Google Maps SDK + Places API                                  |
| OTP                        | MSG91 / Twilio                                                |

---

## 2. Data model — Property / Lead fields

### Listing (Property)

- **Listing type:** Sale, Resale, Rent, Lease, PG/Co-living
- **Property type:** Flat, Builder Floor, Independent House, Villa, Plot, Shop, Office, Warehouse, Agricultural Land
- **Size:** BHK (1RK–5+), carpet / built-up / super area, plot size, length × width, unit (sqft, sq yard, gaj, acre, bigha)
- **Floor:** kaunsa floor, total floors, lift
- **Road:** road width (ft), corner plot, facing (East/North...), park facing
- **Price:** total, price/sqft (auto), negotiable, maintenance, security deposit (rent), brokerage
- **Details:** furnishing, property age, possession (ready / under construction + date), ownership (freehold/leasehold), RERA number, parking, power backup, water supply
- **Rent-specific:** available from, preferred tenant (family/bachelor/company), pets allowed
- **Location:** lat/long (map pin), address, locality/sector, city, pincode, landmark
- **Media:** photos, videos, floor plan, 360° (baad mein)
- **Posted by:** Owner / Broker / Builder, naam, phone, verified badge
- **Meta:** posted date, expiry, status (Active / Sold / Rented / Expired), views, leads count, duplicate detection

### Requirement (Buyer/Tenant demand)

Jaise "Sector 45 mein 3BHK, 80 lakh tak". System isse matching listings ke saath auto-match karke dono ko notify karega.

### Broker CRM

- Lead pipeline: New → Contacted → Site Visit → Negotiation → Closed / Lost
- Follow-up reminders, notes, call logs
- Co-broking (broker se broker listing share)

### Admin Panel

Listing moderation, fake reports, user ban, analytics, subscriptions.

---

## 3. Chat — WhatsApp jaisi, kabhi na toote

### 3.1 Architecture

```
 Mobile / Web / Desktop
        │  (WebSocket - WSS)
        ▼
 Load Balancer (sticky nahi chahiye)
        │
 ┌──────┴───────┬──────────────┐
 Chat Gateway 1  Chat Gateway 2  Chat Gateway N   ← sirf connections
        │              │              │
        └──── Redis Pub/Sub + Presence ┘          ← user kis server pe hai
                       │
             Message Service ──► PostgreSQL (messages)
                       │
                  Queue (BullMQ) ──► Push / Media processing
```

**Golden rule:** Chat gateway sirf connection sambhalta hai. Business logic aur DB ka kaam alag service karti hai, isliye gateways 1 se 50 tak badhaana aasaan hai.

### 3.2 Dhyan rakhne wali baatein (aur kyun)

| #   | Cheez                           | Kya karna hai                                     | Kyun                                                                   |
| --- | ------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------- |
| 1   | Client-generated message ID     | Phone khud UUID/ULID banata hai                   | Retry hone pe message 2 baar na jaaye (idempotency)                    |
| 2   | Ack (✓ ✓✓ blue)                 | Sent → Received → Delivered → Read                | User ka bharosa, aur lost message ka pata chalta hai                   |
| 3   | Sequence number                 | Server har conversation mein 1, 2, 3... deta hai  | Order sahi rehta hai, aur gap dikhne pe missing message fetch hota hai |
| 4   | Offline-first                   | Phone mein SQLite (op-sqlite / WatermelonDB)      | Bina internet chat khule                                               |
| 5   | Outbox + retry                  | Local queue + exponential backoff                 | Basement/lift mein bheja message bhi lost nahi hoga                    |
| 6   | Optimistic UI                   | Message turant dikhao (clock icon)                | Fast feel                                                              |
| 7   | Auto reconnect + catch-up sync  | "last seq ke baad sab do"                         | Koi message miss nahi hota                                             |
| 8   | Heartbeat                       | Har 25-30 sec ping/pong                           | Dead connection jaldi pakda jaata hai                                  |
| 9   | Jitter on reconnect             | Random 0-5 sec delay                              | Thundering herd se bachav                                              |
| 10  | Presence/typing sirf Redis mein | DB mein nahi, throttle bhi karo                   | DB pe load nahi padta                                                  |
| 11  | Push notification               | Offline user ko FCM/APNs                          | App band ho tab bhi message ka pata chalta hai                         |
| 12  | Media alag upload               | Presigned URL se S3, chat mein sirf link          | Chat server slow nahi hota                                             |
| 13  | Cursor pagination               | 50-50 messages load                               | Lambi chat bhi fast khulti hai                                         |
| 14  | Multi-device sync               | Phone + web + desktop sabko message mile          | Desktop app ka asli fayda tabhi hai                                    |
| 15  | Security                        | WSS, short JWT + refresh, membership check        | Koi doosre ki chat nahi padh sakta                                     |
| 16  | Rate limit + spam               | Per user limit, block/report                      | Abuse se bachav                                                        |
| 17  | Graceful deploy                 | Connections dheere-dheere drain karo              | Deploy ke waqt chat nahi tootti                                        |
| 18  | Monitoring                      | Connections, p95/p99 latency, error rate + alerts | Problem user se pehle pata chalti hai                                  |

### 3.3 Real-estate chat features

- Listing pe "Chat with Owner/Broker", aur chat ke upar property card
- Listing card share (photo, price, BHK)
- Location share, site visit schedule
- Chat se seedha CRM lead entry
- Number masking (privacy)

### 3.4 Baad mein

Group chat, voice notes, edit/delete, reply/forward, E2E encryption (Signal protocol).

---

## 4. Scaling — lakhs users, slow ya break nahi

| Layer         | Strategy                                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| API           | Stateless, Load Balancer ke peeche N servers, auto-scaling                                                      |
| Chat gateways | ~30-50k connections/server. 1 lakh online users ke liye 3-5 servers                                             |
| DB            | PgBouncer, indexes, read replicas, messages ka monthly partitioning. Crores messages hone pe ScyllaDB/Cassandra |
| Cache         | Hot data Redis mein                                                                                             |
| Search        | Alag engine (Typesense)                                                                                         |
| Heavy kaam    | Queue mein (image resize, push, matching)                                                                       |
| CDN           | Photos CloudFront se                                                                                            |
| Rate limit    | API + chat dono pe                                                                                              |
| HA            | Multi-AZ, auto failover, daily backups                                                                          |
| Infra         | Trial: Docker + AWS ECS (ya 1-2 VPS). Bada scale: Kubernetes (EKS)                                              |

**Rule:** Pehle din 10 lakh users ke liye mat banao, lekin architecture aisa rakho ki scale karna possible ho.

---

## 5. Code quality — Component-based, DRY, Tests

### 5.1 Monorepo (Turborepo + pnpm)

```
yes-broker/
├── apps/
│   ├── mobile/          # Expo app
│   ├── web/             # Next.js website
│   ├── desktop/         # Tauri
│   ├── api/             # NestJS backend
│   ├── chat-gateway/    # WebSocket server
│   └── admin/           # Admin panel
├── packages/
│   ├── schemas/         # Enums + Zod schemas + types (z.infer) — frontend + backend same rules
│   ├── db/              # Drizzle schema (PostGIS), migrations, DB client
│   ├── api-client/      # Shared API calls
│   ├── chat-core/       # Reconnect, outbox, ack, sync logic
│   ├── ui/              # Design tokens, common components
│   └── config/          # Shared TS config
└── docs/
```

**DRY:** Har rule sirf ek jagah likha jaata hai (jaise `packages/schemas`), aur app, web, backend teeno usi ko use karte hain.

### 5.2 Testing

| Type             | Tool                       | Kya                                    |
| ---------------- | -------------------------- | -------------------------------------- |
| Unit             | Vitest / Jest              | Functions, chat-core (retry, ordering) |
| Component        | RN Testing Library         | ListingCard, ChatBubble, Filters       |
| API integration  | Supertest + Testcontainers | Har endpoint, asli Postgres/Redis pe   |
| Chat integration | Multiple socket clients    | Delivery, ticks, reconnect sync        |
| E2E Mobile       | Maestro                    | Login → Post → Chat                    |
| E2E Web          | Playwright                 | Search, filters                        |
| Load             | k6 / Artillery             | Section 6 dekho                        |

**Tests ko updated kaise rakhein:**

- GitHub Actions CI har PR pe saare tests chalayega, fail hone pe merge block
- Husky pre-commit se lint + related tests
- Coverage threshold (80%) se kam hone pe CI fail
- Har feature uske test ke saath hi merge hoga

---

## 6. Bulk / Load testing

| Test            | Kya                           | Kyun                       |
| --------------- | ----------------------------- | -------------------------- |
| Baseline        | 100 users                     | Normal latency             |
| Ramp-up         | 1k → 10k → 50k → 1 lakh       | Slow hone ka point         |
| Soak            | 20k users, 4-8 ghante         | Memory leak                |
| Spike           | 0 se 30k users 1 min mein     | Ad campaign jaisa traffic  |
| Stress          | System todne tak load         | Asli limit                 |
| Reconnect storm | Ek gateway kill karo          | Bina message loss shift ho |
| Chaos           | Redis/DB failover             | Recovery                   |
| Data load       | 10 lakh fake listings (Faker) | Search ki speed            |

**Targets:** p99 delivery < 300ms, error rate < 0.1%, zero message loss.
Ek machine se ~50-60k connections hi bante hain, isliye bade test ke liye 3-5 machines (ya k6 Cloud) chahiye.

---

## 7. Roadmap — step by step

### Phase 0: Foundation (Week 1–2)

1. [ ] MVP features final
   - [~] Naam "Yes Broker": shuruaati trademark check ho gaya (2026-12-11) — **medium-high risk** (yesbroker.in already real estate mein; NoBroker). Lawyer clearance baaki — `docs/legal/README.md`
2. [x] Screens design (Figma ki jagah design canvas, 2026-12-10): Home B, Search A, Listing B, Post A, Profile C final — https://claude.ai/artifact/KVuExsHxvPRMP8DQrFvLQ7 (chat screens already bane hue)
3. [x] DB schema — `packages/db` (users, listings + PostGIS, listing_media, conversations, members, messages)
4. [x] Monorepo + CI + lint + tests setup (2026-12-08)
5. [ ] Accounts (Section 8)
6. [x] GitHub repo + `develop` branch + PR flow, README (local setup), KT doc + PDF (2026-12-10)

### Phase 1: Core App (Week 3–6)

1. [~] Phone OTP login + roles (Owner / Broker / Buyer) — login + naam ho gaya (dev OTP 123456); MSG91 + role select baaki
2. [~] Property post — 5 step wizard (design A), saare main fields, photos upload (local disk), location GPS / city (2026-12-10). Map pe exact pin (2026-12-11). Baaki: S3. Multi-select: ek listing Sale + Rent (alag price) aur kai property types (2026-12-11).
3. [x] Home feed (design B) + Search (design A): filters (type, BHK, budget, area, posted by, ready to move), sort, count (2026-12-10). Map view (price pins) 2026-12-11
4. [x] Listing detail (design B): photos + gallery, Chat · Map · Share, details (2026-12-10). Call button + number masking ka poora flow (dev provider, 2026-12-11). Baaki: asli call provider (Exotel / Knowlarity) account, report
5. [x] Profile (design C): my listings, views/leads, Mark sold/rented, edit profile (2026-12-10). Baaki: subscription
6. [x] Listing edit: wahi wizard pehle se bhara, photos hatao/jodo, "Make cover" (2026-12-10)

### Phase 2: Chat MVP (Week 5–9, Phase 1 ke saath parallel)

1. [x] Gateway + 1:1 text chat (2026-12-08, local)
2. [x] Ticks, online/typing, last seen
3. [x] Offline outbox + reconnect sync + gap fill; pending messages phone mein (SQLite / web localStorage) — app band karke kholo to bhi jaate hain (2026-12-10)
4. [~] Chat mein photo bhejna + poori screen pe dekhna (2026-12-11). Baaki: listing card share
5. [~] Push notifications — code ready: offline user ko notification, tap = wahi chat, logout pe band (2026-12-11). Baaki: `eas init` + development build (Android Expo Go mein push nahi chalta)
6. [x] Chat integration tests (2 gateways + Redis) + browser E2E (Playwright)

### Phase 3: Hardening + Beta (Week 9–11)

1. [ ] Load testing
2. [ ] Monitoring: Sentry + Grafana/Prometheus + alerts
3. [~] Security review + rate limiting (2026-12-11): OTP / upload / post / chat start / har IP pe limit (Redis, sab servers ki ek ginti), chat mein 120 messages/min, security headers, CORS env, listing chat mein number masking, presence sirf chat walon ko, bahar ke photo links band. Report button, account delete, view dedup bhi ho gaye (2026-12-11). Baaki: refresh token (abhi 30 din ka token), reports dekhne ka admin panel
4. [ ] **Closed beta: 50 asli brokers**, aur unke feedback se agla scope tay hoga

### Phase 4: Website + Desktop (Week 11–15)

Next.js website (SEO + web chat), Tauri desktop, Admin panel.

### Phase 5: Growth (beta feedback ke hisaab se)

Requirement matching, broker CRM, group chat, verified badges, Razorpay subscriptions, analytics.

> ⏱️ Timeline 2-3 developers ke hisaab se hai. Akele (AI ki madad se) ~1.5–2 guna time lagega.

---

## 8. Checklist — kya-kya chahiye

**Accounts:** Google Play ($25 one-time), Apple Developer ($99/saal), domain, AWS, Expo EAS, Google Maps API, Firebase, MSG91, GitHub, Sentry, Figma.

**Team (ideal):** 1 mobile, 1 backend, 1 web (ya full-stack), designer + QA part-time.

**Trial kharcha (rough):** ₹8k–25k/month.

**Legal:**

- [~] Privacy Policy + Terms (DPDP Act 2023 + IT Rules 2021) — app mein draft (2026-12-11). Launch se pehle: company + Grievance Officer details, lawyer review, account delete, consent record — checklist `docs/legal/README.md`
- [~] RERA: Terms mein poster ki zimmedari likhi hai; project listings pe RERA number + state QR field baaki
- [~] ⚠️ **Trademark check (2026-12-11, shuruaati):** **medium-high risk** — yesbroker.in naam se real estate business pehle se chal raha hai (Hyderabad), NoBroker ne "NotBroker" pe case jeeta hai, Yes Bank ke Class 36 "YES" marks. Lawyer clearance + IP India search + backup naam — `docs/legal/README.md`

---

## 9. Top 5 rules

1. Expo + Next.js + NestJS, sab TypeScript mein, ek monorepo.
2. Chat alag service ho, aur pehle din se message ID, ack, sequence, offline outbox, reconnect-sync banao.
3. Stateless servers + Redis pub/sub, taaki scale karna sirf servers badhaane ka kaam ho.
4. CI mein tests compulsory, aur launch se pehle load test.
5. Chhota shuru karo: MVP + 50 brokers beta, phir feedback ke hisaab se badhao.
