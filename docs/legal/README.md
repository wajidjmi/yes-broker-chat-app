# Legal — Privacy Policy, Terms, naam (trademark)

> ⚠️ Ye lawyer ki salah nahi hai. Ye 2026-12-11 ki web search pe bani shuruaati report hai. Launch se pehle
> Indian trademark / IT-law lawyer se review zaroor karwana hai.

## 1. App mein kya hai (closed beta ke liye draft)

- **Privacy Policy** aur **Terms of Service** app ke andar hain: `apps/mobile/src/legal/documents.ts` (English, kyunki app ka UI hai).
  Screen: `/legal/privacy`, `/legal/terms`.
- Login screen pe likha hai "By continuing, you agree to our Terms of Service and Privacy Policy" (links ke saath).
  Profile ke neeche bhi dono links hain.
- Har page pe peeli patti: "Draft for the closed beta…", taaki kisi ko ye final legal text na lage.
- Text **DPDP Act 2023 + DPDP Rules 2025** aur **IT Act + Intermediary Rules 2021** ke hisaab se likha hai:
  - kaunsa data, kis kaam ke liye
  - consent kaise wapas lein
  - user ke rights (nominate karna bhi)
  - Data Protection Board ko shikayat
  - Grievance Officer (24 ghante mein acknowledge, 15 din mein hal)
  - mana content ki list (Rule 3(1)(b))
  - RERA number ki zimmedari posting karne wale ki
  - 18+ users hi
  - hum deal ke party nahi hain

### Launch se pehle bharna / karna hai (checklist)

| #   | Kaam                                                                                                                             | Kyun                                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | Company ka legal naam + registered address, **Grievance Officer ka naam, email, phone** → `documents.ts` mein `CONTACT` ki jagah | IT Rules 2021 + DPDP: ye publish karna zaroori hai                                      |
| 2   | Lawyer review (dono documents); "courts at the city of our registered office" mein city                                          | Draft generic hai                                                                       |
| 3   | **Account delete** — app ke andar button + ek web page/link (bina app ke request)                                                | Google Play + Apple dono ki shart; DPDP mein erasure ka haq. Abhi sirf "contact us" hai |
| 4   | Privacy Policy ka **public URL** (website pe) — Play Store / App Store form mein lagta hai                                       | Store listing ke liye                                                                   |
| 5   | Google Play **Data safety** form (upar ki data list se bharo)                                                                    | Play policy                                                                             |
| 6   | Consent record: user ne kis version ki Terms / Privacy maani, kab (`users` table mein `terms_version`, `accepted_at`)            | DPDP mein consent ka saboot data fiduciary pe hai                                       |
| 7   | RERA: project listings pe RERA number + state QR (Maharashtra, Kerala, UP, Gujarat…), broker ka agent RERA number field          | RERA Section 9 / 11(2); kuch states mein QR zaroori                                     |
| 8   | Saal mein ek baar users ko Terms / mana content ki yaad dilana (in-app notice)                                                   | IT Rules 2021                                                                           |
| 9   | "Report listing / user" button (abhi nahi hai)                                                                                   | Grievance + takedown 72 ghante                                                          |
| 10  | Data breach ka plan: Board + users ko bina deri, Board ko 72 ghante mein detailed report                                         | DPDP Rules (Rule 7)                                                                     |

**DPDP ki timeline:** Rules Nov 2025 mein notify hue. Notice, security, breach aur rights jaise zyaadatar duties
lagbhag **May 2027** se lagengi (18 mahine). Beta abhi se inhi ke hisaab se chal raha hai, taaki baad mein badalna na pade.

Sources:

- DPDP Rules (PIB): https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf
- Summary: https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/
- IT Rules grievance: https://nishithdesai.com/research-and-articles/hotline/technology-law-analysis/additional-compliances-for-intermediaries-under-recently-amended-intermediary-guidelines-8335
- Play account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
- Apple account deletion: https://developer.apple.com/support/offering-account-deletion-in-your-app

---

## 2. "Yes Broker" naam — trademark check (shuruaati)

### Kya mila

| Kya                                                   | Detail                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ⚠️ **yesbroker.in — chalta hua real-estate business** | https://www.yesbroker.in/ khud ko "One stop for all Real Estate Solutions" kehta hai, 13,000+ properties ka daawa. JustDial pe Gachibowli, Hyderabad (73 reviews). IndiaMART aur ZoomInfo pe bhi (11–50 log). Wahi naam, wahi kaam (real estate).                                   |
| Aur log jo "Yes Broker" use karte hain                | Gurugram rental Facebook page (`yesbrokerrealtors`), Pune agent page (12 saal purana daawa)                                                                                                                                                                                         |
| Play Store / App Store                                | "YesBroker" naam ka app nahi mila                                                                                                                                                                                                                                                   |
| Registered trademark "YES BROKER"                     | Aggregator sites pe nahi mila. **Pakka nahi**, kyunki IP India ka search form Google pe index nahi hota                                                                                                                                                                             |
| **NoBroker**                                          | Delhi High Court mein "NOTBROKER" ke khilaaf permanent injunction jeet chuka hai (naam milta-julta tha, domain bhi band hua): https://www.bananaip.com/intellepedia/nobroker-trademark-infringement-case-notbroker-india-judgment/ — yaani apna naam bachane ke liye case karta hai |
| **Yes Bank**                                          | Class 36 (finance + **real estate affairs**) mein "YES …" wale bahut marks hain (jaise YES PAY). Kisi real-estate naam ke khilaaf opposition ki khabar nahi mili                                                                                                                    |

### Risk: **MEDIUM–HIGH**

1. **Pehle se use karne wala (prior user):** yesbroker.in saalon se isi naam se real estate kar raha hai. India mein
   pehle use karne wala bina registration ke bhi "passing off" ka case jeet sakta hai, aur hamari TM application ka
   virodh (opposition) bhi kar sakta hai. **Ye sabse bada risk hai.**
2. "Yes Broker" seedha "NoBroker" ka ulta hai, aur NoBroker case karta hai.
3. Yes Bank ke "YES" marks Class 36 mein hain. Ye kam risk hai, par ho sakta hai.
4. "Broker" descriptive shabd hai, isliye naam kamzor hai aur doosron ko isse rokna mushkil hoga.

### Aage kya karein (order mein)

1. **IP India public search** khud karo: https://tmrsearch.ipindia.gov.in/estatus. Wordmark + phonetic dono:
   YESBROKER / YES BROKER / YES BROKERS. Classes **36, 35, 42, 9**. Yes Bank ke "YES" marks bhi Class 36 mein dekho.
2. yesbroker.in ka WHOIS (kab se hai) aur MCA (mca.gov.in) pe company naam check karo.
3. **Trademark lawyer se clearance opinion** (lagbhag ₹5–15k), branding pe paisa lagane se pehle.
4. Naam clear ho to TM-A file karo (startup / MSME fee ₹4,500 per class): Classes 36, 35, 42, 9. Domain + social handles bhi lo.
5. Saath mein **2–3 naye naam** shortlist karo, jaise koi bana hua (coined) shabd, aur unpe bhi yahi check chalao.
   **50-broker beta se pehle naam badalna sasta hai; launch ke baad bahut mehnga.**

Code mein naam badalna aasaan hai: app name (`apps/mobile/app.json`), UI text "Yes Broker", aur legal documents.
Package names (`@yes-broker/*`) andar ke hain, users ko nahi dikhte.
