# HUNTER SYSTEM: Premium AI Fitness RPG

A fitness tracker that works like an RPG. Real training, cardio, mobility, recovery and nutrition earn XP, levels, attribute growth, muscle levels and ranks (E → D → C → B → A → S → SS → NATIONAL). It is inspired by the "solo levelling" kind of progression fantasy, but all of its UI, names and art are original.

> **Note:** the attributes (STR, VIT, END, AGI, DISC) and muscle levels are game indicators. They are not clinical or scientifically validated measurements of physical ability. Calorie and macro targets are starting estimates for healthy adults, not medical advice.

---

## Quick start

Requirements: **Node.js 20 or newer** (tested on 22) and npm. You do not need a database server, because SQLite is embedded.

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET (see below)
npm run setup                 # creates the DB, exercise library and the demo hunter
npm run dev                   # http://localhost:3000
```

For production:

```bash
npm run build
npm start
```

On the login page, **"Explore the demo hunter"** opens a demo account with about 6 weeks of history. Or you can register your own account.

## Install it on your phone (Android / iPhone)

Hunter System is an installable web app (PWA). Once it's hosted over HTTPS, open it in Chrome on Android, then tap **⋮ → Install app** (or "Add to Home screen"). It gets its own icon, opens full-screen without the browser bar, and shows an offline screen if the connection drops. On iPhone, use Safari → Share → Add to Home Screen.

### Deploy on Railway (free plan, no credit card)

1. Push this project to a GitHub repository.
2. At <https://railway.com>, sign in with GitHub, then choose **New Project → Deploy from GitHub repo** and pick the repository. Railway builds it with the included `Dockerfile`.
3. On the service, **add a Volume mounted at `/data`**. The SQLite database, uploaded photos and the auto-generated session key live there. Without the volume, data is lost on every redeploy.
4. Open **Settings → Networking → Generate Domain**. Open that `https://….up.railway.app` address on your phone and install it.
5. Optional: add the variable `ANTHROPIC_API_KEY` to turn on SYSTEM AI.

`AUTH_SECRET` is optional in this setup. If it's missing in production, a random key is generated once and saved in `/data/.auth-secret`.

The same `Dockerfile` works on Fly.io, Render (paid plan with a disk) or any Docker host. Just mount persistent storage at `/data`.

### Android app (APK)

`mobile/` is a Capacitor shell that opens the hosted app in a native WebView (app id `com.cristianrt10.huntersystem`). Pushing changes under `mobile/` runs `.github/workflows/android.yml`, which builds a signed release APK and publishes it as the `android-latest` release (`HunterSystem.apk`). The APK loads the live server, so app updates reach the phone without reinstalling. Set the repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_ALIAS` for stable signing. Without them, each build uses a new key, so you'd have to uninstall before installing a newer APK.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `AUTH_SECRET` | Recommended | Signs the session cookie (HS256 JWT). Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. If it is missing, development uses a built-in secret, and production generates a random one and saves it next to the database. |
| `DATABASE_PATH` | No | SQLite file. Default: `./storage/hunter.db`. |
| `UPLOAD_DIR` | No | Private storage for progress photos and avatars. Default: `./storage/uploads`. |
| `ANTHROPIC_API_KEY` | For AI features | Turns on SYSTEM AI. See below. |
| `AI_MODEL` | No | Default: `claude-opus-5-5`. |
| `FOOD_DB_ONLINE` | No | Set to `false` to turn off the Open Food Facts search and barcode lookup. Default: on. |

## External services: what's real and what isn't

The app has two external services: the **Anthropic Claude API** (needs a key) and **Open Food Facts** (free, no key, used only for packaged-food search and barcodes). Claude powers:

- the SYSTEM AI chat (streamed, using your real profile, training, recovery and nutrition data),
- the AI training plan generator (saved as real routines),
- adapting today's workout to your energy, soreness, time and equipment,
- meal analysis from a photo and/or a description (it gives editable estimates and never saves without your review), including "fix it" corrections in plain words,
- meal ideas that fit the calories and macros you still have left today.

**Without `ANTHROPIC_API_KEY`, every AI surface clearly says "SYSTEM AI offline". No AI responses are simulated.** Everything else works fully offline:

- The workout builder, 4 split templates, active workout mode, PRs and history. Training extras: rule-based "today's target" (double progression), live PR pace, plate calculator, persistent rest timer with sound, keep-screen-on, reorder/remove exercises mid-workout, weekly volume guidance in the builder, a full history page with calendar, an all-time records page, per-exercise session logs and rep-max estimates, and muscle map views for levels, last-7-day sets and recovery.
- A food database of about 115 common foods (approximate USDA values per 100 g) searchable in English or Spanish, plus manual entry.
- Packaged-food search and barcode lookup through **Open Food Facts** (free, no key; crowd-sourced values shown with their brand and always editable). Camera barcode scanning uses the browser's BarcodeDetector (Chrome on Android); typing the number works everywhere.
- Dashboard recommendations. These are rule-based and labelled **"System analysis · rule-based"** so they are never mistaken for AI.

To get a key, sign in at <https://console.anthropic.com/>, open **Settings → API keys**, create a key and put it in `.env` as `ANTHROPIC_API_KEY=...`. Then restart the server. Each AI call is billed to that Anthropic account. Every request turns on Anthropic's server-side refusal fallback, so a declined request is retried on a fallback model instead of failing.

**Exercise videos:** no video URLs are invented. The library ships **without** videos. On any exercise you can attach a video you trust (YouTube or Vimeo `https` links are embedded). There is also a "Search YouTube" link, which is clearly a search and not a verified demo.

## Demo data vs real data

- The demo account is a separate user flagged `isDemo`. It has a random password, so the only way in is the demo button.
- While you use it, a banner at the top of every page marks it as demo.
- Its history was produced by the **real XP engine**, run day by day with simulated dates, so it follows the same rules as real users.
- `npm run db:demo` recreates it. Everyone who uses the demo shares it. To turn the demo off in production, delete the demo user or never run `db:demo`.

## Architecture

- **Next.js 16 (App Router) + React 19 + TypeScript**, Tailwind CSS v4, `motion` for animations, Recharts for charts, lucide icons.
- **Drizzle ORM + SQLite (better-sqlite3).** Migrations live in `drizzle/` and are applied automatically on first DB access. To switch to Postgres, port `src/lib/db/schema.ts` to `pg-core`.
- **Auth:** email and password (bcrypt), a signed JWT in an httpOnly, SameSite=Lax cookie, and a per-email login throttle.
- **All mutations are server actions** that validate their input with zod and check ownership of every record. They return `{ ok, events }`. The client plays the events as system notifications (XP, level up, rank up, PRs, achievements, missions).
- **Uploads** are checked by their magic bytes (JPEG, PNG or WebP, up to 6 MB). They are stored outside `public/` and served only to their owner by `/api/files/...`.

```
src/
  app/(auth)        login / register
  app/onboarding    6-step calibration wizard
  app/(app)         home, training, nutrition, missions, profile, ai
  app/actions       server actions (the only way data changes)
  app/api           AI chat stream, private file serving
  lib/game          XP engine, levels/ranks, missions, achievements, workout scoring
  lib/ai            Claude client, prompts, schemas, user context
  lib/data          exercise library, food DB, split templates
  lib/db            schema + connection
scripts/            seed + demo seed
drizzle/            SQL migrations
```

## XP and anti-farming rules (all enforced on the server)

- **Append-only XP ledger.** Every XP change is a row keyed by `(user, target, sourceKey)` with a unique index, so the same real-world event can never pay twice. Cached totals can always be rebuilt from the ledger.
- **Daily caps per source.** For example: cardio pays at most 60 hunter XP and 90 END a day, mobility pays at most 30 hunter XP and 60 AGI, and meal logging pays at most 12 DISC.
- **Workouts:**
  - Only the first 2 completed workouts per day are rewarded.
  - Sets logged faster than about 25 s each are discounted.
  - Muscle XP stops after 12 sets per muscle per session (junk volume is capped).
  - Workout XP has an upper bound.
- **PRs:** the first time you log an exercise sets your baseline. Only later beats count as PRs.
- **Deleting an activity** writes compensating negative XP, so delete and re-add earns nothing.
- **Missions:** progress is recomputed from your real data when you claim. Daily missions expire at the end of their day and weekly missions at the end of their week. A claim is an atomic status change.
- **Meals:** you can back-fill up to 14 days, but XP is only paid for today.
- **Safety by design:**
  - Rest days get a recovery mission instead of a training mission, and recovery check-ins keep your streak alive.
  - Calorie targets only use moderate deficits, with floors.
  - Nothing rewards extreme volume, dehydration, starvation or training through pain.
  - The AI is told to respect injuries and to suggest seeing a professional when that's appropriate.
- **Ranks never drop.** Each rank needs a level, a number of workouts, a longest streak *and* a minimum level on every attribute, so balance matters.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run setup` | Initialise the DB and create the demo hunter |
| `npm run db:seed` | Apply migrations and sync the exercise library (idempotent) |
| `npm run db:demo` | Recreate the demo hunter |
| `npm test` | Unit tests (levels, ranks, dates) and engine integration tests (anti-farming) |
| `npm run lint` | Type-check |

## Known limits and next steps

- In production the session cookie is `Secure`, so serve the app over HTTPS (http://localhost also works).
- Login throttling is in-memory. Move it to Redis if you run more than one instance.
- SQLite fits a single server. Use Postgres for multi-instance hosting.
- No password reset email yet, because no email provider is configured.
- The anatomical map is a stylised SVG, not a medical illustration.

## Idioma

Toda la interfaz está en español (es-ES): pantallas, misiones, logros, ejercicios, alimentos, notificaciones y errores de validación (zod con `z.locales.es()` en `src/lib/zod-es.ts`). SYSTEM AI responde en español gracias a `LANGUAGE_RULE` en `src/lib/ai/client.ts`. Las claves internas (slugs, `STR/VIT/END/AGI/DISC`, rangos E–Nacional) no cambian; los atributos se muestran como FUE · VIT · RES · AGI · DIS.
