# Decisions Log

Confirmed decisions, newest first. Koi decision badle to yahan nayi entry add karo (purani mat mitao).

| Date       | Decision                                                                                                       | Why                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 2026-12-08 | **Local-first trial: koi App Store / AWS nahi.** Phone pe Expo Go, browser mein Expo web, DB/Redis Docker mein | Jaldi feedback, zero cost; store/AWS tab jab beta brokers ko dena ho                                                   |
| 2026-12-08 | **Chat UI = WhatsApp jaisa** (green header, bubbles, ✓/✓✓/blue ticks, typing, online/last seen)                | Brokers already WhatsApp use karte hain — kuch naya seekhna nahi padega                                                |
| 2026-12-08 | **Dev OTP: hamesha 123456, SMS nahi.** Production mein dev provider allowed hi nahi (env check)                | Local testing bina SMS cost; MSG91 baad mein sirf ek class                                                             |
| 2026-12-08 | **Chat gateway sirf WebSocket transport** (polling nahi) + Redis adapter                                       | Load balancer pe sticky sessions nahi chahiye; N gateways ek Redis se jude                                             |
| 2026-12-08 | **Web pe token sessionStorage mein** (har tab alag user); phone pe SecureStore                                 | Ek computer pe do users bana ke chat test kar sako                                                                     |
| 2026-12-08 | **Mobile app TypeScript 6 (Expo SDK 58 template)**; baaki packages TS 5.9                                      | Expo ka apna pinned version; backend tooling 5.9 pe stable                                                             |
| 2026-12-08 | **Development start — Phase 0 (Foundation)**                                                                   | User ne "start karo" bola                                                                                              |
| 2026-12-08 | **Area units: sqft, sqm, sqyd, gaj, acre.** Bigha abhi nahi                                                    | Bigha har state mein alag size ka hota hai; galat conversion se galat rate/sqft dikhega                                |
| 2026-12-08 | **Types alag package nahi — `packages/schemas` mein Zod schema se `z.infer`**                                  | Type aur validation rule ek hi jagah; dono kabhi out-of-sync nahi honge (DRY)                                          |
| 2026-12-08 | **DB enums `@yes-broker/schemas` ke arrays se bante hain**                                                     | Naya option (jaise property type) ek jagah add karo → validation, DB, app sab mein aa jaata hai                        |
| 2026-12-08 | **Drizzle ORM** (Prisma nahi)                                                                                  | PostGIS `geometry` column native support, SQL ke kareeb, TypeScript-first                                              |
| 2026-12-08 | **Tooling versions: TypeScript 5.9, NestJS 11, Vitest 3, Zod 4, pnpm 10** (latest majors nahi)                 | TS 7 / Nest 12 bahut naye hain; decorators aur tooling ki compatibility proven versions pe safe hai. Baad mein upgrade |
| 2026-12-08 | **Chat ordering: per-conversation `seq` + `(sender_id, client_msg_id)` unique**                                | Order kabhi galat nahi; retry pe duplicate message DB level pe hi ruk jaata hai                                        |
| 2026-12-08 | **Expo (React Native) + Next.js + NestJS, sab TypeScript mein, ek monorepo**                                   | Ek language se mobile, web aur desktop teeno; shared types/validation/chat-core; Next.js se listings ka SEO            |
| 2026-12-08 | **Chhota shuru karo: MVP + 50 brokers ka closed beta**, phir feedback ke hisaab se badhao                      | Pehle din bade scale pe paisa/time waste na ho; asli users se scope tay ho                                             |

## Open (abhi decide karna hai)

- Desktop: Tauri ya Electron
- Search engine: Typesense ya Meilisearch
- Hosting jab beta brokers ko dena ho: AWS ECS ya VPS
- Offline mein bheje messages app band hone pe bhi bachein (expo-sqlite outbox) — abhi memory mein
- "Yes Broker" naam ka trademark check
- Bigha support (state-wise conversion table) — beta brokers se poochna
