# Yes Broker

Real estate leads + WhatsApp jaisi real-time chat — brokers, owners aur buyers ke liye.
Ek hi code se **Android, iPhone, Website** (aur baad mein Desktop) app.

> **Abhi kya chal raha hai (status):** Local trial. Login (OTP, spam se bachne ke liye rate limit), Privacy Policy + Terms (draft), **property post karna** (5 step, photos ke saath),
> **Home feed** (photo cards, Buy/Rent/Plot/Shop/PG, search, city / "mere paas"), **Listing detail**, **Search**
> (filters + sort), **Profile / My business** (views, leads, Mark sold) aur listing pe **Chat** —
> WhatsApp jaisi real-time chat (✓ / ✓✓ / blue ticks, "typing…", online / last seen).
> Sab kuch aapke apne computer pe chalta hai — **koi App Store, AWS ya paid service nahi chahiye.**
>
> Ye README har naye feature ke saath update hoti hai. Kuch kaam na kare to pehle
> [Dikkat aaye to](#dikkat-aaye-to-troubleshooting) section dekho.

## Docs (padhne layak)

| Doc                                           | Kya hai                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| **README.md** (ye)                            | Local pe kaise chalana hai — clone se lekar                                      |
| [docs/KT.md](docs/KT.md) · [PDF](docs/KT.pdf) | KT doc — kya bana, kaise bana, kya use hua aur **kyun** (naye developer ke liye) |
| [docs/PLAN.md](docs/PLAN.md)                  | Poora master plan + roadmap (kya ho gaya ✅, kya baaki)                          |
| [docs/DECISIONS.md](docs/DECISIONS.md)        | Har bada decision aur uski wajah                                                 |

---

## Fatafat (jo pehle se setup kar chuke hain)

```bash
# Terminal 1 — backend
pnpm db:up && pnpm dev

# Terminal 2 — app
pnpm mobile        # phir "w" dabao (browser) ya phone se QR scan karo
```

Login: koi bhi 10 digit number → OTP **123456** → naam.

---

## Pehli baar: clone se chalane tak (step by step)

### Step 1 — Ye cheezein computer pe honi chahiye

| Cheez               | Kyun chahiye                                   | Kaise check karein  | Kahaan se milega                                                                 |
| ------------------- | ---------------------------------------------- | ------------------- | -------------------------------------------------------------------------------- |
| **Git**             | Code download (clone) karne ke liye            | `git --version`     | Mac pe already hota hai / https://git-scm.com                                    |
| **Node.js 24**      | Saara code (server + app) isi pe chalta hai    | `node -v` → `v24.x` | **nvm** se lo (neeche Step 3)                                                    |
| **Docker Desktop**  | Database (Postgres) aur Redis isme chalte hain | `docker info`       | https://www.docker.com/products/docker-desktop — install karke **app open karo** |
| **Expo Go** (phone) | Phone pe app chalane ke liye (optional)        | —                   | Play Store / App Store se free                                                   |

> Mac (Apple M1/M2/M3/M4) pe: Docker Desktop → Settings → General → **"Use Rosetta for x86/amd64 emulation"**
> on rakho. Hamara database image amd64 ka hai, Rosetta se tez chalta hai.

### Step 2 — Code clone karo

```bash
git clone git@github.com:wajidjmi/yes-broker-chat-app.git
cd yes-broker-chat-app
```

> SSH key set nahi hai to HTTPS se: `git clone https://github.com/wajidjmi/yes-broker-chat-app.git`

**Aage ke saare commands isi folder ke andar chalane hain.**

### Step 3 — Sahi Node version (24) lagao

```bash
# nvm nahi hai to pehle install karo: https://github.com/nvm-sh/nvm#installing-and-updating
nvm install        # .nvmrc file padh ke Node 24 install karta hai
nvm use
node -v            # v24.x.x aana chahiye
```

### Step 4 — pnpm on karo (package manager)

```bash
corepack enable
pnpm -v            # 10.x aana chahiye
```

> pnpm "Update available 10.x → 12.x" bole to **ignore karo** — project pnpm 10 pe set hai, update mat karna.

### Step 5 — Packages install karo

```bash
pnpm install
```

> "Ignored build scripts: @parcel/watcher" jaisi warning aaye to ignore karo — iske bina sab chalta hai.

### Step 6 — Settings file (.env) banao

```bash
cp .env.example .env
```

Local ke liye isme kuch badalna nahi hai. (`.env` git mein nahi jaati — har computer pe apni.)

### Step 7 — Database start karo

Pehle **Docker Desktop app khuli honi chahiye** (menu bar mein whale icon). Phir:

```bash
pnpm db:up
```

Pehli baar images download hongi (2–5 minute). Check karo:

```bash
docker compose ps      # postgres aur redis dono "healthy" hone chahiye
```

### Step 8 — Build + database tables banao

```bash
pnpm build
pnpm db:migrate        # "Migrations applied ✔" aana chahiye
pnpm db:seed           # 10 demo listings (Buy, Rent, Plot, Shop, PG) — app khaali na dikhe
```

> Demo listings ki photos `packages/db/seed/photos/` se aati hain (naam: `flat-1.jpg`, `shop-1.jpg`… —
> wahan ki README dekho). Folder khaali ho to listings bina photo ke banti hain. Dobara chalao to purani
> demo listings hat ke nayi banti hain. E2E tests ne feed bhar di ho to: `pnpm db:seed -- --hide-e2e`.

**Setup ho gaya! 🎉** Ab neeche "Roz chalana" follow karo.

---

## Roz chalana (har baar)

Do terminal chahiye. Dono mein project folder ke andar raho.

### Terminal 1 — Backend (API + chat server)

```bash
pnpm db:up             # database (agar band hai)
pnpm dev
```

Ye dikhna chahiye:

```
[chat] gateway listening on 0.0.0.0:4001
Nest application successfully started
```

Is terminal ko **chalne do**, band mat karo.

### Terminal 2 — App

```bash
pnpm mobile
```

QR code aayega. Ab teen tareeke:

#### A) Browser mein (sabse aasaan)

1. Terminal 2 mein **`w`** dabao → browser mein http://localhost:8081 khulega (pehli baar 20–40 sec).
2. Login: number (jaise `9876543210`) → **Send OTP** → OTP **`123456`** → **Verify** → naam → **Get started**.
3. **Naya browser tab** kholo → http://localhost:8081 → **doosre number** se login (jaise `9123456789`).
   Har tab ek **alag user** hai.
4. Pehle tab mein neeche beech ka **+** → property post karo (Type → Details → Price → Location → Photos).
   Location ke liye **Use my location** ya city chuno (browser mein GPS na mile to), phir map pe pin khiskao. Photo: koi bhi JPG/PNG. Aakhir mein **Post listing**.
5. Doosre tab mein Home pe woh listing dikhegi → **Chat** dabao → message bhejo (**Send**).
6. Pehle tab mein **Chats** tab pe message aa jayega (unread badge), reply karo — ticks ✓ → ✓✓ → **blue**.

#### B) Phone pe (Expo Go)

1. Phone aur computer **same Wi-Fi** pe hon.
2. **Android:** Expo Go app kholo → "Scan QR code". **iPhone:** normal Camera app se QR scan karo.
3. Mac pe "node ko incoming connections allow karein?" popup aaye to **Allow**.
4. Login same tarah: number → OTP `123456` → naam.

App khud computer ka IP pakad leti hai — kuch configure nahi karna.

#### C) Do log, do phone

Dono same Wi-Fi pe QR scan karein, alag numbers se login karein, phir ek doosre ka number daal ke chat.

### Band karna

- Dono terminals mein **`Ctrl + C`**
- Database bhi band karna ho: `pnpm db:down` (data safe rehta hai, agli baar `pnpm db:up` pe wapas)

---

## Naya code aaya? (`git pull` ke baad)

```bash
git pull
pnpm install           # naye packages
pnpm build             # shared packages dobara build
pnpm db:migrate        # naye database tables/columns
```

> ⚠️ Migration ke baad purani branch (jaise purana `develop`) ka `pnpm dev` naye database pe nahi chalega —
> hamesha latest code + `pnpm db:migrate` saath rakho.

Phir "Roz chalana" wale steps.

---

## Kya-kya try kar sakte ho (abhi ke features)

| Feature               | Kaise test karein                                                                                                                                                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real-time message     | Do tab/phone, ek se bhejo — doosre pe turant                                                                                                                                                                                                                                      |
| Ticks ✓ ✓✓ blue       | Bhejo → doosra user chat kholega to blue                                                                                                                                                                                                                                          |
| "typing…"             | Ek taraf type karo (bhejo mat) — doosre ke header mein "typing…"                                                                                                                                                                                                                  |
| Online / last seen    | Ek tab band karo — doosre mein "last seen today at …"                                                                                                                                                                                                                             |
| Net jaane pe          | Terminal 1 mein `Ctrl+C` → app mein "Connecting…" → message bhejo (🕓) → `pnpm dev` → apne aap chala jaata hai                                                                                                                                                                    |
| Unread badge          | Chat list pe raho, doosra message bheje — green number dikhega                                                                                                                                                                                                                    |
| Purani chat           | Page refresh karo — saari chat server se wapas                                                                                                                                                                                                                                    |
| Property post         | Neeche **+** → 5 step (**Next** / **Back**). Galat bharo (jaise area khaali) → error ("Enter the area"); price daalte hi "= ₹1.85 Cr · ₹11,212 / sqft"                                                                                                                            |
| Photos                | Photos step → Add → 1–20 photos; pehli = cover. Feed card pe dikhegi                                                                                                                                                                                                              |
| Home feed             | Buy / Rent / Plot / Shop / PG dabao (dobara dabao = hatao), search box mein area/title, upar location → city / "Mere paas"                                                                                                                                                        |
| Listing detail        | Kisi bhi card pe tap → photos (tap = full screen), price, Chat · Map · Share, saari details, address                                                                                                                                                                              |
| Search                | Neeche **Search** → text + **Filters** (Buy/Rent/PG, type, BHK, budget, area, posted by, ready to move, sort) → "N properties found"; chip pe ✕ = filter hatao                                                                                                                    |
| Profile               | Neeche **Profile** → apni listings (Live / Sold / Rented), har listing ke views + leads, **Mark sold / Mark rented / Make live again**, **Edit** profile (role, company), **Log out**                                                                                             |
| Listing edit          | Profile mein listing ke neeche **Edit** (ya apni listing ki detail pe **Edit listing**) → wahi 5 step, pehle se bhara → kuch badlo → **Save changes**. Photos pe **Make cover** = woh pehli photo ban jaati hai                                                                   |
| Sale + Rent ek saath  | Post karte waqt pehle step mein kai type chun sakte ho (Sale + Rent, Shop + Office). Price step pe har ek ki alag price (rent pe deposit). Home pe Buy mein sale ki price dikhegi, Rent mein rent ki; card pe "Also for Rent: …". Profile mein "Mark sold" aur "Mark rented" dono |
| Listing se chat       | Doosre user ki listing pe **Chat** → seedha us broker/owner se chat. Apni listing pe "Aapki listing" dikhta hai                                                                                                                                                                   |
| Chat mein photo       | Chat kholo → message box ke left mein 🖼 button → photo chuno → bhej di (pehle upload hoti hai, isliye net chahiye). Doosre ki chat list mein "📷 Photo"; photo pe tap = poori screen                                                                                              |
| Push notification     | ⚠️ Browser aur **Android Expo Go mein nahi chalta** (Expo ka rule). Chahiye: `eas init` (Expo account) + development build — neeche "Push notifications test karna" dekho. Code ready hai: app band ho to naye message ki notification, tap = wahi chat                           |
| Map                   | **Home** pe search box ke right mein **Map** → listings ke price pins → pin tap = neeche card → detail. **Post** ke Location step mein GPS / city ke baad map pe pin khiskao (ya map pe tap) = exact jagah. Detail pe Address ke neeche chhota map. Map ke liye internet chahiye  |
| Rate limit (spam rok) | Login pe ek hi number se 6 baar **Send OTP** → "Too many OTP requests for this number. Please try again in 15 minutes." (localhost pe IP wali limit band hai, number wali chalti hai). Galat OTP 10 baar → sahi OTP bhi 15 min tak nahi chalega                                   |
| Report                | Doosre ki listing ki detail ke sabse neeche **Report this listing** → reason chuno → **Send report** → "Report sent". Chat mein upar right ka 🚩 = **Report user**. "Something else" pe 10 akshar likhna zaroori                                                                  |
| Account delete        | Profile ke neeche **Delete account** → `DELETE` likho → **Delete my account** → login screen. Listings + photos + number mit jaate hain; doosre ki chat mein "Deleted account" dikhta hai aur reply band. Usi number se login = naya khaali account                               |
| Views                 | Ek user ek din mein listing kitni bhi baar khole, view 1 hi ginta hai (Profile mein views). Apne view nahi gine jaate                                                                                                                                                             |
| Privacy / Terms       | Login screen pe neeche "By continuing, you agree to our **Terms of Service** and **Privacy Policy**" → tap = poora page. Profile ke neeche bhi dono links                                                                                                                         |
| Call (number masking) | Doosre ki listing ki detail pe **Call** → abhi dev mode: koi asli call nahi, message aata hai ki live app mein hum aapko call karke owner se jodenge (dono ke number chhupe). Ek ghante mein 10 se zyada nahi                                                                     |
| Offline message       | Chat kholo → Wi-Fi band karo (ya API/gateway band) → message bhejo (🕓) → app band karke kholo → message abhi bhi 🕓 → net wapas → apne aap chala jaata hai (✓✓)                                                                                                                  |

---

### Push notifications test karna (ek baar ka setup)

Push ke liye asli phone + **development build** chahiye (Expo Go Android mein push band hai, web pe hota hi nahi).

```bash
npm i -g eas-cli && eas login          # Expo account (free)
cd apps/mobile && eas init             # app.json mein EAS project ID aa jaata hai
eas build --profile development --platform android   # APK banta hai, phone pe install karo
```

Android ke liye Firebase (FCM V1) key Expo dashboard mein daalni hoti hai; iPhone ke liye Apple Developer account ($99/saal).
Phir: phone pe login → app band karo → doosre user se message bhejo → notification → tap = wahi chat.
Push band karna ho (jaise offline kaam): `.env` mein `PUSH_ENABLED=false`.

### Database Supabase pe (optional — Docker ki jagah)

Haan, local Docker Postgres ki jagah **Supabase** ka free Postgres chal jaata hai: `pnpm dev`, `pnpm db:migrate`,
`pnpm db:seed` aur browser E2E ke liye. Code mein kuch nahi badalna, sirf `.env`.

1. supabase.com pe project banao, region **Mumbai (ap-south-1)** chuno, kyunki paas hai to tez chalega.
2. PostGIS: kuch nahi karna. Pehli migration khud `CREATE EXTENSION postgis` chalati hai.
   Error aaye to Dashboard → Database → Extensions → **postgis** on karo.
3. Dashboard → **Connect** → **Session pooler** wala URL copy karo (port **5432**).
   Direct connection mat lo, woh sirf IPv6 pe chalta hai. Transaction pooler (6543) bhi mat lo,
   kyunki chat ke transactions aur migrations ke liye session mode chahiye.
4. `.env` mein:

   ```bash
   DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=no-verify
   DATABASE_POOL_MAX=5        # free plan ke kam connections: API 5 + chat 5
   ```

   Password mein `@ # /` jaise characters hon to unhe URL-encode karo (`@` → `%40`).
   `sslmode=no-verify` = connection encrypted hai, par certificate check nahi hota. Trial ke liye theek hai.
   Production mein Supabase ka CA certificate download karke `?sslrootcert=/path/prod-ca-2021.crt&sslmode=verify-full` lagao.

5. `pnpm db:migrate && pnpm db:seed`, phir `pnpm dev`.

Dhyan rakhne wali baatein:

- **Redis Supabase mein nahi hai.** Chat server ke liye Redis chahiye: `pnpm db:up` (sirf Redis bhi chalega), ya
  Upstash ka free Redis (`REDIS_URL=rediss://…`).
- `pnpm test:integration` **Supabase use nahi karta.** Woh har baar Docker mein naya, khaali DB banata hai, taaki
  tests ek doosre ka data na bigaadein. Isliye integration tests ke liye Docker chahiye hi.
- Photos abhi bhi aapke computer pe (`apps/api/uploads`) rehti hain, Supabase pe nahi.
- Ek Supabase DB pe do developer `pnpm db:migrate` alag-alag branches se na chalayein, warna schema aage-peeche ho jayega.
  Har developer apna project banaye.

## Tests chalana

| Command                 | Kya check karta hai                                    | Kya chahiye                |
| ----------------------- | ------------------------------------------------------ | -------------------------- |
| `pnpm test`             | Unit tests (validation, chat engine, API, app screens) | Kuch nahi                  |
| `pnpm test:integration` | Asli database + Redis pe (DB, API, chat server)        | Docker chalu               |
| `pnpm test:e2e`         | Asli browser mein 2 users chat karte hain (Playwright) | Backend + `pnpm web` chalu |
| `pnpm lint`             | Code style / galtiyan                                  | —                          |
| `pnpm typecheck`        | TypeScript errors                                      | —                          |

- Integration tests pehli baar slow (Docker images download + Mac pe emulation ~1 min) — baad mein tez.
- E2E pehli baar se pehle ek baar: `pnpm --filter @yes-broker/mobile exec playwright install chromium-headless-shell`
- GitHub pe har push/PR pe CI apne aap lint + typecheck + unit + integration tests chalata hai.

---

## Dikkat aaye to (Troubleshooting)

| Problem                                                                   | Hal                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm: command not found`                                                 | `corepack enable` chalao (Step 4). Phir bhi na mile to terminal band karke naya kholo.                                                                                                                                                                      |
| `node -v` 24 nahi hai                                                     | `nvm install && nvm use`                                                                                                                                                                                                                                    |
| `Cannot connect to the Docker daemon`                                     | Docker Desktop app open karo, whale icon "running" hone tak ruko, phir `pnpm db:up`                                                                                                                                                                         |
| `no matching manifest for linux/arm64`                                    | Docker Desktop updated rakho + Rosetta setting on (Step 1 note)                                                                                                                                                                                             |
| `port is already allocated` / `EADDRINUSE` (5432, 6379, 4000, 4001, 8081) | Wo port koi aur use kar raha hai. Dekho: `lsof -i :4000` (port badal ke). Purana terminal band karo ya `kill <PID>`                                                                                                                                         |
| `Port 5432` busy — computer pe pehle se Postgres chal raha hai            | Us Postgres ko band karo (`brew services stop postgresql`) ya docker-compose.yml mein port badlo                                                                                                                                                            |
| `Invalid environment variables` (API/gateway start nahi hua)              | `.env` file nahi hai → `cp .env.example .env`                                                                                                                                                                                                               |
| `relation "users" does not exist`                                         | `pnpm db:migrate` chalao                                                                                                                                                                                                                                    |
| App: "Server se connect nahi ho paaya"                                    | Terminal 1 (`pnpm dev`) chal raha hai? Browser mein http://localhost:4000/health → `{"status":"ok"}` aana chahiye                                                                                                                                           |
| Phone pe app khuli par login/chat nahi chalti                             | Phone aur Mac same Wi-Fi pe? Mac firewall popup pe "Allow" kiya? Office/public Wi-Fi kabhi devices ko block karta hai — mobile hotspot try karo                                                                                                             |
| Phone pe QR scan pe kuch nahi hota                                        | Expo Go app updated hai? Terminal 2 mein "Using Expo Go" likha ho (nahi to `s` dabao)                                                                                                                                                                       |
| Phone pe listing ki photo nahi dikhti                                     | Photo API se aati hai (`http://<Mac ka IP>:4000/uploads/…`). Phone aur Mac same Wi-Fi pe? Mac firewall pe "Allow"?                                                                                                                                          |
| "Location ki permission nahi mili"                                        | Phone settings → Expo Go → Location allow karo, ya location step pe city chuno                                                                                                                                                                              |
| Photo upload pe "Sirf JPG, PNG ya WEBP"                                   | HEIC / GIF nahi chalti — phone camera settings mein "Most compatible" (JPG) karo ya doosri photo chuno                                                                                                                                                      |
| "Too many OTP requests" / "Too many attempts"                             | Rate limit (spam se bachav), message mein likha hai kitni der baad. Local pe jaldi reset karna ho: `docker compose exec redis redis-cli --scan --pattern 'rl:*'` se keys dekho, phir `docker compose exec redis redis-cli del <key>`                        |
| Supabase: `self-signed certificate in certificate chain`                  | URL ke end mein `?sslmode=no-verify` lagao (upar "Database Supabase pe" dekho)                                                                                                                                                                              |
| Supabase: `Max client connections reached` / `ENOTFOUND db.…supabase.co`  | `.env` mein `DATABASE_POOL_MAX=5` rakho. ENOTFOUND aaye to Direct ki jagah **Session pooler** wala URL lo                                                                                                                                                   |
| Notification nahi aati                                                    | Browser / Android Expo Go mein push nahi chalta — development build chahiye (upar "Push notifications test karna"). Phone settings → Yes Broker → Notifications on? App khuli ho (chat server se judi) to notification nahi aati — message seedha chat mein |
| Map khaali / grey dikhta hai                                              | Map ke tiles internet se aate hain (OpenStreetMap) — net check karo. Office network `tile.openstreetmap.org` ya `cdnjs.cloudflare.com` block karta ho to mobile hotspot try karo                                                                            |
| "Connecting…" banner hatta nahi                                           | Chat server (4001) band hai — Terminal 1 dekho                                                                                                                                                                                                              |
| Code badla par app mein purana dikh raha hai                              | `pnpm build` phir Terminal 2 mein `Ctrl+C` → `pnpm mobile`                                                                                                                                                                                                  |
| Database bilkul saaf (reset) karna hai                                    | `docker compose down -v` (⚠️ saara local data delete) → `pnpm db:up` → `pnpm db:migrate`                                                                                                                                                                    |

---

## Project ka structure

```
apps/
  api/            NestJS REST API — OTP login, profile, listings, photo upload, conversations    (port 4000)
                  Photos local disk pe: apps/api/uploads/ (git mein nahi; baad mein S3)
  chat-gateway/   Real-time chat server (Socket.IO + Redis) — N copies chala sakte ho           (port 4001)
  mobile/         Expo app (Android, iOS, Web) — Home feed, Post property, Chats      (port 8081)
                  src/app/(tabs)/ = Home + Chats (neeche nav), src/app/post.tsx = wizard
packages/
  schemas/        Enums + Zod validation + shared types (chat events bhi) — ek rule, har jagah
  db/             Drizzle schema (PostgreSQL + PostGIS), migrations, chat ka DB logic
  auth/           Login token (JWT) — API aur chat server dono use karte hain
  api-client/     App se API call karne ka typed code
  chat-core/      App ka chat engine: turant dikhana, retry, reconnect sync, ticks
  config/         Shared TypeScript settings
docs/
  KT.md / KT.pdf  KT doc — kya, kaise, kyun
  PLAN.md         Poora master plan + roadmap
  DECISIONS.md    Kaunsa decision kyun liya
scripts/
  md-to-pdf.mjs   Markdown doc → PDF (pnpm docs:pdf)
```

Local services:

| Kya         | Kahaan                                     |
| ----------- | ------------------------------------------ |
| App (web)   | http://localhost:8081                      |
| API         | http://localhost:4000                      |
| Chat server | ws://localhost:4001                        |
| Postgres    | localhost:5432 (user/pass/db: `yesbroker`) |
| Redis       | localhost:6379                             |

---

## Saare commands

| Command                 | Kya karta hai                                             |
| ----------------------- | --------------------------------------------------------- |
| `pnpm dev`              | API + chat server (code badalte hi restart)               |
| `pnpm mobile`           | App ka dev server (phone ke liye QR, browser ke liye `w`) |
| `pnpm web`              | Seedha browser mein app                                   |
| `pnpm db:up`            | Postgres + Redis start (Docker)                           |
| `pnpm db:down`          | Postgres + Redis band (data safe)                         |
| `pnpm db:migrate`       | Database tables banao/update karo                         |
| `pnpm db:generate`      | Schema badalne ke baad nayi migration file banao          |
| `pnpm db:seed`          | Demo listings (`-- --hide-e2e` = E2E test listings hatao) |
| `pnpm build`            | Saare packages build                                      |
| `pnpm test`             | Unit tests                                                |
| `pnpm test:integration` | Asli DB + Redis wale tests                                |
| `pnpm test:e2e`         | Browser E2E (2 users chat)                                |
| `pnpm lint`             | ESLint                                                    |
| `pnpm typecheck`        | TypeScript check                                          |
| `pnpm format`           | Code formatting (Prettier)                                |
| `pnpm docs:pdf`         | `docs/KT.md` se `docs/KT.pdf` dobara banao                |

---

## Code likhne walon ke liye rules

- Har feature **apne tests ke saath** merge hoga. GitHub CI pass hona zaroori hai.
- Commit se pehle Husky apne aap lint + format chalata hai.
- Naya dropdown option / enum → sirf `packages/schemas/src/enums.ts` mein add karo, phir `pnpm db:generate`.
- Migration banne ke baad SQL check karo — PostGIS column pe `geometry(point, 4326)` hona chahiye
  (drizzle-kit `4326` hata deta hai, haath se lagana padta hai).
- App mein naya package: `apps/mobile` ke andar `pnpm expo install <package>` (SDK ke hisaab se sahi version).
- Naya feature ya naya command aaya → **ye README update karo** (kaise chalana hai + kya try karein + nayi dikkatein).

### Branch aur PR ka tareeka

- `main` = stable code. `develop` = roz ka kaam yahan merge hota hai.
- Har naya kaam `develop` se nayi branch: `feature/...`, `fix/...`, `docs/...`

```bash
git checkout develop && git pull
git checkout -b feature/chat-photos      # apna kaam
# ... code + tests ...
git push -u origin feature/chat-photos
```

- GitHub pe Pull Request **`develop` mein** banao → CI green → merge.
- Release ke waqt `develop` → `main` PR.
- Koi bada decision liya → `docs/DECISIONS.md` mein ek line.
- Har feature ke saath (usi PR mein): `docs/PLAN.md` roadmap checkbox, `docs/KT.md` mein naya hissa samjhao,
  phir `pnpm docs:pdf` (pehli baar: `pnpm exec playwright install chromium-headless-shell`).
