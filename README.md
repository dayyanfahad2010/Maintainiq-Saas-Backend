# Hackathon_Project_Backend

## Setup

```bash
npm install
cp .env.example .env   # fill in your real MongoDB URI, JWT secret, Groq key, etc.
npm run start:dev
```

Server listens on `PORT` (default `8000`). CORS is currently whitelisted for `http://localhost:5173` and the deployed frontend URL in `src/app.js` — update that list if you deploy elsewhere.

## Fixes applied (see below)

The following bugs were found and fixed so the app works correctly end-to-end with the frontend:

1. **`signUp` never saved `role`.** Every new user had `role: undefined`, breaking every role-gated route. Now accepts an optional `role` in the request body (`"admin"` or `"technician"`), defaulting to `"technician"`.
2. **Admins couldn't see all issues.** `GET /api/issue` compared `req.user.role === "Admin"` against a lowercase enum (`"admin"`/`"technician"`), so it always fell through to "my issues only". Fixed the casing in both `issueController.js` and the duplicate implementation in `dashboardController.js`.
3. **`.populate(..., "name email")` on User references returned nothing for name.** The `User` schema only has `userName`, not `name`. Fixed all populates (`assignedTechnician`, `createdBy`, `technician`, `performedBy`) to select `userName` instead.
4. **`updateAsset` returned the controller function itself instead of the updated document** (`successRes(res, ..., updateAsset)` instead of `updatedAsset`) — a one-character typo that meant every asset edit response had no usable data.
5. **Auth cookies were unconditionally `secure: true, sameSite: "none"`**, which silently fails over plain `http://localhost` in local development (browsers drop `Secure` cookies without HTTPS) — this is what caused "logs out on every refresh": the login response looked successful, but the cookie never actually got stored, so the next `GET /api/auth/profile` (which runs on every page load) had no session to read and reported logged-out.

   The first fix made this conditional on `NODE_ENV === "production"`, but that's still fragile — it silently breaks again if `NODE_ENV` is ever unset or misconfigured. It's now derived directly from the request itself (`req.secure` / `x-forwarded-proto`, via a shared `getCookieOptions(req)` helper in `authController.js`), so it self-corrects for plain `http://localhost` in dev and HTTPS in production without needing an env var to be right. Added `app.set("trust proxy", 1)` in `app.js` so this also works correctly behind a reverse proxy (Render/Railway/Vercel). `logout`'s `clearCookie` call uses the same helper so it always matches whatever flags the cookie was actually set with.
6. **`POST /api/ai/triage` required login**, but the product spec runs AI triage during the public, unauthenticated QR-scan report flow. Removed `authMiddleware` from that route only; `POST /api/ai/maintenance-summary` is still staff-only, since only technicians log maintenance.
7. **A missing `GROQ_API_KEY` crashed the entire server on boot** (the Groq client was constructed at module load time). It's now constructed lazily on first use; if the key is missing, AI endpoints return a graceful `503` instead of taking down the whole app.
8. **Added `GET /api/users?role=technician`** (admin-only) so the frontend can show a real technician picker instead of asking admins to paste a raw MongoDB `_id` when assigning work.
9. Removed leftover `console.log` debugging statements from `authMiddleware.js`, `roleMiddleware.js`, and `errorMiddleware.js`, fixed `errorMiddleware` reporting `status: true` on errors (now `false`), and stopped `roleMiddleware`'s 403 response from leaking the decoded JWT payload back as the error `message`.
10. **`createHistory` was called but never imported** in `publicController.js`, `issueController.js`, and `maintenanceController.js` — every call to report an issue, assign a technician, change an issue's status, or create/update a maintenance record was throwing a `ReferenceError` and returning a 500. This was likely the single biggest blocker to a working demo. Fixed by adding the missing import in all three files.
11. **Evidence upload is now fully wired.** `multer` and the Cloudinary `uploadImages` util existed in the codebase but weren't attached to any route. Added `upload.array("evidence", 5)` (10MB/file, image or short video only) to:
    - `POST /api/public/assets/:assetCode/report` — evidence photos on the public QR report form
    - `POST /api/maintenance` and `PATCH /api/maintenance/:id` — repair evidence on the technician's maintenance record
    Both endpoints accept either multipart file uploads or a plain JSON array of already-hosted URLs, so the API still works for non-multipart clients.
12. **Added the business rule "next service date cannot be before the maintenance completion date"** to both `createMaintenance` and `updateMaintenance` — it existed in the spec but wasn't enforced anywhere.
13. Fixed `updateIssueStatus`'s history log, which previously always recorded `"Issue Resolved"` regardless of which status it was actually changed to.
14. **`User` model was registered under the wrong name**, causing every `.populate("assignedTechnician" | "createdBy" | "technician" | "performedBy", ...)` call to throw `"Schema hasn't been registered for model 'User'"`. `user.js` had `mongoose.model("users", userSchema)`, but `Asset.js`, `Issue.js`, `Maintenance.js`, and `History.js` all reference it as `ref: "User"`. Fixed by registering it as `mongoose.model("User", userSchema)` to match. **If you already have a MongoDB with real data from before this fix**, Mongoose was pluralizing `"users"` into a differently-named collection than intended — check your database's actual collection name and rename it to `users` if needed so existing accounts aren't orphaned.
15. **CORS was missing `PATCH` from allowed methods.** `corsOptions.methods` only listed `GET, POST, PUT, DELETE, OPTIONS` — but assigning a technician, updating issue status, editing an asset, and updating a maintenance record all use `PATCH`, so the browser's CORS preflight rejected every one of them before the request even reached the server. Added `PATCH` to the list.

## New: AI Predictive Health Analysis

Added `GET /api/ai/asset-health/:assetId` (staff-only) — pulls an asset's full issue and maintenance history and asks the AI for a predictive maintenance verdict: a 0–100 health score, failure probability, a remaining-useful-life estimate, recurring-failure-pattern detection, and a plain repair-vs-replace recommendation. Falls back gracefully (no AI call) when an asset has no issue history yet, and returns a `503` like the other AI endpoints if `GROQ_API_KEY` isn't configured.

## New: Analytics + Asset Chat (Tier 2)

- `GET /api/dashboard/admin/analytics` (admin-only) — aggregated data for the analytics dashboard: monthly maintenance cost (6mo trend), top 5 problematic assets by issue count, technician performance (resolved-issue counts), issues by category, issues by status, and an average issue-resolution-time estimate.
- `POST /api/ai/asset-chat/:assetId` (staff-only) — a focused AI assistant grounded in one asset's actual details, recent issues, and maintenance history; not a generic chatbot. Accepts `{ message, history }` and returns a plain reply.
- Fixed `getIssues` in `dashboardController.js` (the implementation actually wired to `GET /api/issue`) being declared without a `next` parameter while calling `next(error)` in its catch block — this would have thrown a `ReferenceError` on any query failure instead of returning a proper error response.

## New: Real-time updates + notifications (Tier 3)

- `server.js` now wraps the Express app in a plain `http.createServer` so Socket.IO can share the same port. No config changes needed — `npm run start:dev` still works the same way.
- **Socket.IO auth** (`src/socket.js`) reuses the same `token` cookie REST requests already send — no separate token/handshake to manage on the frontend. Every connected socket auto-joins `user:<id>` and, for org staff, `staff:<organizationId>` (or `platform` for the super_admin) — see the Multi-Organization section below for why these are tenant-scoped.
- **Live broadcasts to `staff:<organizationId>`** (no DB row, just a push): `issue:new` (public report submitted), `issue:statusUpdated`, `issue:assigned`, `maintenance:completed`. These drive the dashboard's real-time list refresh/toasts, scoped to one tenant.
- **Persisted, per-user notifications** (`Notification` model + `/api/notifications`): created whenever a technician is assigned an issue, an admin needs to review a new report, or maintenance wraps up. Delivered over the socket as `notification:new` and readable later via:
  - `GET /api/notifications` — most recent 50 + unread count
  - `GET /api/notifications/unread-count`
  - `PATCH /api/notifications/:id/read`
  - `PATCH /api/notifications/read-all`
- **Email** rides alongside the in-app notification for anything worth interrupting someone's inbox for (technician assignment, admin new-issue alert) via a new generic `sendNotificationEmail()` in `sendEmail.js` (kept separate from the OTP-specific `sendEmail()` used by password reset). The original public reporter — who has no account — gets a plain email instead of an in-app notification when their issue is resolved.
- All notification/email/broadcast calls are fire-and-forget and swallow their own errors internally, so a flaky mail server or a momentarily-down socket layer can never fail the underlying request (reporting an issue, assigning a technician, logging maintenance).
- No new environment variables — this reuses `JWT_SCRET_KEY` (socket auth) and `PORTAL_EMAIL`/`PORTAL_PASSWORD` (notification emails), which were already required for Tier 1/2.

## New: Multi-Organization (multi-tenant SaaS)

MaintainIQ is no longer single-tenant. Every workspace is now scoped to an `Organization`, and one organization can never see another's data.

**Roles** (`User.role`): `super_admin` (platform owner, not tied to any organization), `admin` (an organization's own admin — assets, users, technicians, reports), `technician` (assigned work only). The public QR-report flow needs no account at all, so there's no "employee" role in the DB — anyone who scans a QR code and submits the form is that fourth tier by definition.

**How an organization gets created:**
- **Self-serve**: signing up with role `admin` and an `organizationName` creates a brand-new `Organization` (with an auto-generated URL-safe `slug`/code) and makes that user its first admin — this is the SaaS entry point, no platform involvement needed.
- **Technician join**: signing up with role `technician` requires an `organizationCode` (the slug their admin shares with them) to join that existing workspace. An admin can also add technicians directly via `POST /api/users` (admin-only, forces the new user into the admin's own organization — never client-settable).
- **Platform-provisioned**: the super_admin can also create an organization directly via `POST /api/organizations`, for manually onboarding a client.

**The one-time super_admin bootstrap**: `POST /api/auth/bootstrap-super-admin` (`{ userName, email, password }`) creates the platform owner account. It's intentionally reachable without auth — but it checks whether a `super_admin` already exists first and refuses (`403`) if one does, so it's a one-shot: the very first person to call it becomes the permanent platform owner, and it's a dead route after that. Run this once against your deployed API before anyone else signs up.

**Data isolation**: `organization` is now a required field on `Asset`, `Issue`, `Maintenance`, `History`, and `Notification`. Every controller query is filtered by `req.user.organization` (taken from the JWT, set at login) — assets, issues, maintenance records, history, dashboard summaries, and analytics aggregations all scope to the caller's own tenant. Cross-tenant lookups (e.g. assigning a technician who isn't in your organization) are rejected. `assetCode` is the one thing that stays globally unique across tenants, on purpose — it's what lets the public `/scan/:assetCode` QR flow resolve an asset with no organization in the URL; a reported issue then inherits `organization` from the asset it's filed against.

**Real-time isolation**: the Socket.IO `staff` room from Tier 3 is now `staff:<organizationId>` — without this, every tenant's dashboard would see every other tenant's live issue/maintenance activity. `notifyAdmins()` and `broadcastStaff()` both now require an explicit `organization` argument for the same reason; there's no "notify all admins" or "broadcast to everyone" left in the codebase.

**Suspending / deleting a tenant** (`PATCH /api/organizations/:id/suspend|activate`, `DELETE /api/organizations/:id`, all super_admin-only): suspending is checked at login, so it blocks anyone in that org from starting a new session; a session issued before the suspension stays valid until its normal 3h expiry, since token revocation isn't tracked per-session. Deleting is a hard, cascading delete of that organization's users, assets, issues, maintenance, history, and notifications — there's no undo, which is why the frontend gates it behind a confirmation dialog.

**Known follow-up**: there's no dedicated "manage technicians" admin UI page yet (the `POST /api/users` endpoint exists and works — it just isn't wired into a frontend page yet). Today, technicians join a workspace by entering the organization's code at signup.

# Maintainiq-Saas-Backend
