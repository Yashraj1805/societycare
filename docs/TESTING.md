# SocietyCare: Functional Testing Report

**Date:** 29 Nov 2026 · **Environment:** Windows 11, Node 24.18, Chrome (headless), local JSON storage, API on :4000, Vite dev server on :5173.

## 1. Automated API end-to-end test: `npm test`
Runs `server/src/e2e-test.ts` against the running API. **Result: 40 passed, 0 failed.**

| Area | Checks |
|---|---|
| Authentication | Wrong password rejected (401) · protected API rejects a missing token · session restored via `/auth/me` |
| Scenario 1 (steps 1–14) | Resident creates "Water Leakage in Bathroom" (High, A-204) with a photo · ID matches `SC-GVR-YYYY-NNNN` · admin sees it · Plumber recommended, Electrician not · admin assigns Rahul Kumar · Rahul notified · accept → In Progress → progress note + before photo → resolve with after photo · admin verifies · timeline contains Submitted / Assigned / Accepted / In Progress / Resolved / Verified · resident feedback 5/5 closes it · duplicate feedback rejected · resident received assigned, accepted, started, resolved and verified notifications |
| Workflow guards | Can't resolve before accepting (409) · can't resolve without an after photo (400) · resident can't raise a complaint for another flat (403) |
| Multi-tenant isolation | Royal Residency admin can't read or assign a Green Valley complaint (404) · RR admin's complaint list contains only `SC-RR-*` · RR resident sees only own complaints · RR admin's user directory has no GV users · RR admin sees only their own society · residents can't list societies (403) · another GV resident can't read Neha's complaint (404) · an unassigned technician can't read the job (404) |
| Scenario 2 (electricity) | Electrician recommended first · technician *declines* → back to Under Review · admin reassigns to Rohit Verma · Rohit accepts → starts → resolves |
| Analytics / search | Analytics total equals the complaint count · Super Admin analytics covers both societies · free-text search · status + category filters |

## 2. Browser end-to-end test (real UI, headless Chrome)
A Puppeteer script drove the actual React UI through the full client scenario. **Result: all steps passed.**

1. Login form validation shown for empty fields.
2. One-click **Green Valley Resident** demo login → `/resident`.
3. Raise Complaint form: category tile, subcategory, title, description, **High** priority, photo upload → submitted, redirected to the detail page showing `SC-GVR-2026-00xx`.
4. Logout through the account menu (token cleared) → login as **Green Valley Admin** → Assign dialog shows Rahul Kumar as *Recommended* with his workload → assigned with instructions.
5. Login as **Plumber** → Accept → Start work → progress note + *before* photo → Mark resolved with remarks and *after* photo.
6. Admin → Verify work (with remarks).
7. Resident → Full tracking view → 5-star feedback → timeline shows "Resident feedback received – complaint closed".
8. **Royal Residency Admin** opening the Green Valley complaint URL sees "Complaint not found". Visiting `/admin` redirects to `/society` (role guard).
9. Super Admin: dashboard, societies, create society, admins, all complaints, analytics, settings and society detail pages all render. **Page reload keeps the session.**
10. Society Admin: complaints, assignments, technicians, residents and reports render.
11. **Mobile (390 px)**: no horizontal page overflow on any role's dashboard or list pages (checked per page).

Console: no JavaScript errors. The single 404 is the expected response to step 8.

## 3. Administration API checks (scripted, 15/15 passed)
Super admin creates a society plus its admin account · duplicate society code rejected (409) · the new admin can log in · the society admin adds a technician and a resident · a society admin **cannot** create admin accounts (403) · deactivating a resident blocks their login · an admin cannot modify another society's user (404) · deactivating a society blocks existing sessions (401) and new logins (403) · reactivating restores access · settings update works for the super admin and is refused (403) for anyone else.

## 4. Build checks
- `tsc --noEmit` passes for server and client (strict mode).
- `npm run build` produces `server/dist` and `client/dist` without errors.

## 5. Manual / visual review
Screens were reviewed from screenshots at 1440 px and 390 px. Issues found and fixed during testing:
- The status-donut legend lost its labels in narrow cards. Fixed by stacking the legend under the chart and letting labels truncate.
- Cards in grids overflowed on phones because long titles stopped them shrinking. Fixed by adding `min-w-0` to cards and job cards.
- Logout sent its API call after the token had been cleared, producing a 401. Fixed by sending the call first.

## 6. Not covered
- Socket.IO live push: implemented, but no test asserts that events arrive.
- The UI forms for creating societies and adding or deactivating users were rendered and screenshotted but not submitted in the browser test. The API behind them is covered in section 3.
- Load and performance testing; browsers other than Chrome.
