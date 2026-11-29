# SocietyCare

**One Platform. Every Society. Every Maintenance Solution.**

SocietyCare is a multi-society maintenance management platform. Residents raise complaints, society admins assign skill-matched technicians, technicians update progress with photo evidence, admins verify the work, and residents track every step and leave feedback.

```
societycare/
├── server/            Express + TypeScript REST API, JWT auth, Socket.IO, uploads
│   ├── src/routes/    auth, complaints (workflow), societies, users, analytics…
│   ├── src/db/        storage adapter (local JSON demo database)
│   ├── src/seed.ts    deterministic demo data (2 societies, 19 users, ~70 complaints)
│   ├── data/db.json   persisted demo database (created on first run)
│   └── uploads/       uploaded photos
├── client/            React + TypeScript + Vite + Tailwind + React Query + Recharts
├── docs/API.md        REST API reference
└── docs/TESTING.md    functional testing report
```

---

## Quick start

Requires **Node.js 18+** (tested on Node 24).

```bash
cd societycare
npm run install:all          # installs root, server and client dependencies
cp server/.env.example server/.env   # then set JWT_SECRET to a long random string
npm run dev                  # starts API (:4000) and web app (:5173)
```

Open **http://localhost:5173**.

| Command | What it does |
|---|---|
| `npm run dev` | API + web app with hot reload |
| `npm --prefix server run dev` | API only → http://localhost:4000 |
| `npm --prefix client run dev` | Web app only → http://localhost:5173 (proxies `/api`, `/uploads`, `/socket.io` to :4000) |
| `npm run seed` | **Reset** the database to fresh demo data. Stop the API first. |
| `npm test` | API end-to-end test of the demo scenario + isolation (API must be running; it adds test complaints, so re-seed afterwards) |
| `npm run build` | Type-check and build server (`server/dist`) and client (`client/dist`) |
| `npm --prefix server start` | Run the built API; it also serves `client/dist` if present |

The database is created automatically on first start if `server/data/db.json` is missing.

---

## Demo accounts

All demo accounts use the password **`Demo@123`**. The login screen lists them as one-click buttons (only when `DEMO_MODE=true`).

| Role | Name | Email | Society |
|---|---|---|---|
| Super Admin | Vikram Malhotra | superadmin@societycare.in | All |
| Society Admin | Amit Sharma | amit.sharma@greenvalley.in | Green Valley Residency |
| Society Admin | Priya Sharma | priya.sharma@royalresidency.in | Royal Residency |
| Resident (A-204) | Neha Gupta | neha.gupta@greenvalley.in | Green Valley Residency |
| Resident (A-202) | Kavita Joshi | kavita.joshi@royalresidency.in | Royal Residency |
| Plumber | Rahul Kumar | rahul.kumar@greenvalley.in | Green Valley Residency |
| Electrician | Rohit Verma | rohit.verma@greenvalley.in | Green Valley Residency |

Other seeded accounts (same password): Green Valley residents `karan.malhotra@`, `sneha.reddy@`, `vikas.jain@`, `pooja.bansal@greenvalley.in`; technicians `suresh.yadav@` (Lift), `deepak.singh@` (General Maintenance); Royal Residency residents `arjun.nair@`, `manish.tiwari@`, `ritu.agarwal@royalresidency.in`; technicians `mohit.kumar@` (Plumber), `ankit.verma@` (Electrician), `rajesh.singh@royalresidency.in` (Housekeeping).

---

## Guided demo

Open **/guide** (linked from the login page and the sidebar). It lists each step with a "Sign in as" button that performs a real sign-out and sign-in.

**Scenario 1: Water leakage → Plumber**
1. Neha (Green Valley resident) → Raise Complaint → "Water Leakage in Bathroom", Water Leakage, High, "Continuous water leakage from the bathroom ceiling pipe.", attach a photo, submit.
2. Amit (GV admin) → open it → **Assign technician** → Rahul Kumar is recommended → assign.
3. Rahul (Plumber) → **Accept** → **Start work** → add a progress note with a *before* photo → **Mark resolved** with remarks and an *after* photo.
4. Amit → **Verify work**.
5. Neha → **Full tracking view** → rate the job. The complaint closes.

**Scenario 2: Electricity → Electrician.** A seeded complaint, "Power fluctuation in kitchen sockets" (Karan, A-101), is waiting in Amit's Assignments queue. Assign it to Rohit Verma, then sign in as Rohit and work it through. The demo also covers technician *decline → reassign*, *on hold*, *send back for rework*, *reject* and *reopen*.

---

## Features

**Roles and access**
- Four separate experiences (Super Admin, Society Admin, Resident, Technician), each with its own navigation and route guards.
- JWT authentication: bcrypt password hashing, rate-limited login, session kept across page refreshes, logout, password change.
- **Society-level data isolation is enforced on the server**: every complaint, user, society and analytics query is scoped by role and society. Requests for records outside your scope return 404, so another society's IDs can't even be confirmed. Deactivating a user or a whole society takes effect on their next request.

**Complaint workflow**
- Statuses: Submitted → Under Review → Assigned → Accepted → In Progress ⇄ On Hold → Resolved → Verified → Closed, plus Rejected.
- Transitions are validated on the server. A job can't be resolved before it is accepted, and resolving requires an "after" photo.
- Complaint IDs in the format `SC-GVR-2026-0001`, numbered per society per year.
- Image uploads: JPG/PNG/WEBP/GIF, 5 MB each, stored under random file names.
- Full timeline that records who did what and when, with remarks and evidence photos. Separate admin and technician remark logs.
- **Assignment**: technicians are filtered by the expertise the category needs (Water Leakage → Plumber, Electricity → Electrician, Lift → Lift Technician, Housekeeping → Housekeeping…) and show their current workload. Admins can add instructions and reassign. Technicians can accept or decline.
- Residents give a 1–5 star rating (which closes the complaint) and can reopen within a configurable window (max 2 times).
- SLA targets per priority, with SLA indicators and breach counts.

**Notifications.** Generated for submission, review, assignment, acceptance or decline, work start, hold, progress, resolution, verification, rework, closure, reopening and feedback. Unread count and read state are stored per user, and updates are pushed live over **Socket.IO** (with 30-second polling as a fallback).

**Analytics.** Every figure is computed from the stored complaints on each request: complaints by category and status, monthly trend, average resolution time (overall and per category), technician workload and performance, society comparison, priority mix, open high-priority complaints, satisfaction, and SLA breaches. Complaint lists can be exported to CSV.

**UX.** Responsive from 390 px phones to wide desktops. Loading skeletons, empty and error states, confirmation dialogs, toasts (shown only after the API confirms success), search and filters, and a photo lightbox.

---

## Configuration (`server/.env`)

| Variable | Default | Notes |
|---|---|---|
| `PORT` | 4000 | API port |
| `JWT_SECRET` | — | **Required in production.** In development a fixed local secret is used if it is missing. |
| `JWT_EXPIRES_IN` | 7d | |
| `CLIENT_ORIGIN` | http://localhost:5173 | CORS / Socket.IO origins, comma-separated |
| `DB_DRIVER` | json | Storage adapter (see below) |
| `DEMO_MODE` | true | Shows the demo-account panel. Always **off** when `NODE_ENV=production`. |
| `MEDIA_DRIVER` | local | Photos are stored in `server/uploads` |

---

## Local demo mode: what is and isn't "real"

MongoDB and Cloudinary credentials weren't available in this environment, so the demo runs in a **documented local mode**:

- **Database**: `server/src/db/store.ts` keeps the dataset in memory and writes it atomically to `server/data/db.json` after every change. All reads and writes go through the API, so nothing is faked in the UI, and data survives page refreshes and server restarts.
- **Media**: uploads are saved to `server/uploads/` and served from `/uploads/...`.

Everything else (JWT auth, authorization, workflow rules, notifications, Socket.IO, analytics) is the production code path.

---

## Hosted demo on Vercel

The repo deploys to Vercel as-is (`vercel.json`):
- The client is built to `client/dist` and served as a static SPA.
- `api/index.ts` runs the same Express app as a serverless function for every `/api/*` request.
- **Data**: `DB_DRIVER=redis` stores the dataset in **Upstash Redis** (free tier, via the Vercel Marketplace), as one gzip-compressed document. Each request reads the latest copy and writes changes back before responding, so every serverless instance sees the same data. Demo data is seeded automatically the first time the database is empty.
- **Photos**: `MEDIA_DRIVER=blob` uploads to **Vercel Blob**. The browser compresses photos to at most 1600 px before upload, which keeps requests under Vercel's 4.5 MB body limit.
- **Live updates**: Socket.IO needs a long-running server, so on Vercel the client polls every 15 seconds instead (`VITE_REALTIME=false`).

Project environment variables: `JWT_SECRET` (sensitive), `DB_DRIVER=redis`, `MEDIA_DRIVER=blob`, `DEMO_MODE=true` (hosted demo only), `VITE_REALTIME=false`. `KV_REST_API_URL`, `KV_REST_API_TOKEN` and `BLOB_READ_WRITE_TOKEN` are added automatically when the storage is connected.

To reset the hosted demo data (for example after a rehearsal):
```bash
vercel env pull .env.vercel --environment production   # git-ignored; contains secrets
cd server && npx tsx --env-file=../.env.vercel src/seed-cli.ts
```
Or delete the `societycare:db` key in the Upstash console; the next request re-seeds.

## Known limitations

- **Single-process storage.** The JSON adapter is meant for demos: one API instance, a small dataset, and the whole file is rewritten on every save. Use MongoDB before going live.
- **Redis adapter (Vercel) is last-write-wins.** It stores the whole dataset as one document, so if two people save at the same instant, one change can be lost. That's fine for a demo, not for production traffic.
- **Mongo / Cloudinary adapters are not included.** They are the next step (see Production) and have not been written or tested.
- **Uploaded images are public to anyone who has the URL.** File names are random UUIDs, so they can't be guessed, but they aren't behind authentication. Production should use signed Cloudinary/S3 URLs.
- JWTs are stateless: "logout" discards the token in the browser, and a stolen token stays valid until it expires (deactivating the account blocks it straight away). Consider refresh tokens plus a deny-list.
- No email/SMS/push notifications (out of scope); notifications are in-app only.
- No password-reset-by-email flow; admins set temporary passwords.
- The demo's seeded images are SVG placeholders.

---

## Production deployment

1. **Database**: implement a MongoDB adapter behind the same `getDb/save` boundary (or move routes to Mongoose models: `Society`, `User`, `Complaint` with embedded `timeline`, `Notification`, `ActivityLog`, `Counter`). Add indexes on `societyId`, `residentId`, `technicianId`, `status` and `createdAt`. Use an atomic `findOneAndUpdate` on `Counter` for complaint IDs.
2. **Media**: upload to Cloudinary (or S3) and store only the returned URLs. Use signed or private delivery.
3. **Secrets**: a strong `JWT_SECRET`, `NODE_ENV=production` (this turns demo mode off), and `CLIENT_ORIGIN` set to the real domain.
4. **Build and run**: `npm run build`, then `node server/dist/index.js` behind HTTPS (nginx / a managed load balancer). The API serves `client/dist`, or host the client on a CDN.
5. **Scale-out**: Socket.IO needs the Redis adapter when running more than one API instance.
6. **Operations**: structured logging, error tracking, backups, and rate limiting at the edge.
7. **Mobile**: the REST API plus Socket.IO are client-agnostic, so a React Native app can reuse them. Store the JWT in secure storage.

See **docs/API.md** for the API and **docs/TESTING.md** for the test report.
