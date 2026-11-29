# SocietyCare REST API

Base URL: `http://localhost:4000/api`. Requests and responses are JSON unless an endpoint says multipart.
Authenticated endpoints need `Authorization: Bearer <token>`.
Errors come back as `{ "error": "message", "fields"?: { field: [msg] } }` with status 400 (validation), 401 (auth), 403 (role), 404 (not found or outside your scope) or 409 (invalid workflow transition).

Roles: `SUPER_ADMIN`, `SOCIETY_ADMIN`, `RESIDENT`, `TECHNICIAN`.

## Auth
| Method | Path | Role | Body / notes |
|---|---|---|---|
| POST | `/auth/login` | public | `{ email, password }` → `{ token, user, society }`. Rate limited. |
| GET | `/auth/me` | any | Current session `{ user, society }` |
| POST | `/auth/logout` | any | Stateless; the client discards the token |
| PUT | `/auth/profile` | any | `{ name?, phone? }` |
| PUT | `/auth/password` | any | `{ currentPassword, newPassword }` (min 8) |
| GET | `/auth/demo-accounts` | public | `{ enabled, accounts[] }`. Accounts are listed only when `DEMO_MODE` is on (never in production). |

## Complaints
Scope: Super Admin sees all complaints; Society Admin, their society's; Resident, their own; Technician, jobs currently assigned to them.

| Method | Path | Role | Body / notes |
|---|---|---|---|
| GET | `/complaints` | any | Query: `q, status (comma list), category, priority, societyId (super only), technicianId, assigned=false` |
| GET | `/complaints/meta` | any | Categories, category→specialisation map, statuses, priorities |
| GET | `/complaints/:id` | any (scoped) | Full complaint, with resident, technician and society attached. `:id` can also be the complaint code. |
| POST | `/complaints` | RESIDENT | **multipart**: `title, category, subcategory, description, priority, contactPhone, preferredVisitTime?, flat?` + `images[]` (≤ settings max, 5 MB each). Society, building and flat are taken from the resident's profile. |
| GET | `/complaints/:id/technicians` | SOCIETY_ADMIN, SUPER_ADMIN | Society technicians with `workload` and `recommended` flags |
| POST | `/complaints/:id/review` | SOCIETY_ADMIN | SUBMITTED → UNDER_REVIEW |
| POST | `/complaints/:id/assign` | SOCIETY_ADMIN | `{ technicianId, instructions? }`. Assigns or reassigns; status → ASSIGNED (pending acceptance) |
| PATCH | `/complaints/:id/priority` | SOCIETY_ADMIN | `{ priority, remarks? }` |
| POST | `/complaints/:id/remarks` | SOCIETY_ADMIN | `{ remarks }` |
| POST | `/complaints/:id/reject` | SOCIETY_ADMIN | `{ remarks }` (required) → REJECTED |
| POST | `/complaints/:id/verify` | SOCIETY_ADMIN | `{ remarks? }` RESOLVED → VERIFIED |
| POST | `/complaints/:id/rework` | SOCIETY_ADMIN | `{ remarks }` RESOLVED → IN_PROGRESS |
| POST | `/complaints/:id/close` | SOCIETY_ADMIN | VERIFIED → CLOSED |
| POST | `/complaints/:id/accept` | TECHNICIAN | ASSIGNED (pending) → ACCEPTED |
| POST | `/complaints/:id/decline` | TECHNICIAN | `{ remarks }` → UNDER_REVIEW, technician removed, admins notified |
| POST | `/complaints/:id/start` | TECHNICIAN | ACCEPTED or ON_HOLD → IN_PROGRESS |
| POST | `/complaints/:id/hold` | TECHNICIAN | `{ remarks }` IN_PROGRESS → ON_HOLD |
| POST | `/complaints/:id/progress` | TECHNICIAN | **multipart** `remarks?, kind (before/progress/after)` + `images[]` |
| POST | `/complaints/:id/resolve` | TECHNICIAN | **multipart** `remarks` + `images[]`. Needs at least one "after" photo (new or already uploaded). → RESOLVED |
| POST | `/complaints/:id/feedback` | RESIDENT (owner) | `{ rating 1-5, comment? }`. From VERIFIED this also closes the complaint. |
| POST | `/complaints/:id/reopen` | RESIDENT (owner) | `{ remarks }`. Only from RESOLVED, VERIFIED or CLOSED, within the reopen window, max 2 times. → SUBMITTED |

Every action appends a timeline event `{ status, action, by, at, remarks, images }`, creates notifications for the people involved, and emits `complaint:updated` over Socket.IO.

## Societies
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/societies` | SUPER_ADMIN (all), SOCIETY_ADMIN (own) | Includes `stats` |
| GET | `/societies/:id` | same scoping | |
| POST | `/societies` | SUPER_ADMIN | `{ name, code (2-5 letters), location, address?, buildings[], flats[], admin?: { name, email, phone, password } }` |
| PATCH | `/societies/:id` | SUPER_ADMIN | `{ name?, location?, address?, buildings?, flats?, active? }`. Deactivating blocks every member of the society. |
| GET | `/societies/:id/members` | scoped | |

## Users
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/users` | SUPER_ADMIN, SOCIETY_ADMIN (own society only) | Query `role, societyId, q`. Technicians include workload, completed jobs and rating. |
| POST | `/users` | SUPER_ADMIN (society admins and members), SOCIETY_ADMIN (residents and technicians of own society) | `{ name, email, phone, password, role, societyId?, building?, flat?, specialization? }` |
| PATCH | `/users/:id` | same | `{ name?, phone?, active?, specialization? }`. A technician with active jobs can't be deactivated. |

## Notifications, analytics, activity, settings
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/notifications` | any | `{ unread, items[] }` (latest 100, own only) |
| POST | `/notifications/:id/read` | any | |
| POST | `/notifications/read-all` | any | |
| GET | `/analytics` | any (scoped) | `?societyId=` (super only). Totals, byStatus, byCategory, byPriority, monthly, resolutionByCategory, technicianWorkload, societyComparison, highPriorityOpen |
| GET | `/activity` | SUPER_ADMIN, SOCIETY_ADMIN | `?limit=` |
| GET | `/settings` | any | |
| PUT | `/settings` | SUPER_ADMIN | `{ platformName, supportEmail, reopenWindowDays, maxImagesPerComplaint, slaHours: {LOW,MEDIUM,HIGH,EMERGENCY} }` |
| GET | `/health` | public | |

## Realtime (Socket.IO)
Connect to the API origin with `auth: { token }`. Sockets without a valid token are rejected. Each socket joins only its own user room.
Events sent to clients: `notification` (a notification object) and `complaint:updated` (`{ id, status }`).
