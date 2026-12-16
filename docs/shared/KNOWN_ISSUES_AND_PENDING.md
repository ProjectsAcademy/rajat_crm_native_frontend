# Known Issues, Pending Work and Baselines

Keep this list current: add what you discover, remove what you finish (and
mention the removal in WORK_LOG.md). "Status as of" dates matter — re-check
anything older than a few weeks.

## A. Pending work (status as of 2026-10-22)

1. **Production release of 2026-10-28** (WHATSAPP_AUTOMATION_PLAN.md step 0.1):
   - Backend: first release PR #15 (`750c73b`; `npx prisma migrate status`
     on the server: 27 migrations, schema up to date), then a second release
     the same evening with `dev_01` up to `b52be0d` (recipient allow-list,
     custom reminder interval); owner confirmed the deploy. Production
     WhatsApp set up the same day (A.3, A.5).
   - Frontend: `main` at `e8a7185` (PR #11) holds everything on `dev_01` up
     to `dbc44dd`. Still to do: the production APK from that commit
     (`eas build --platform android --profile production`; the build page
     on expo.dev shows the commit) and installing it on the team's phones.
   - Production database backup taken 2026-10-28 (INFRASTRUCTURE_AND_DEPLOY.md
     §4).
   - Verify with `git fetch && git log --oneline origin/main..origin/dev_01`
     in each repo before acting; these refs may be stale.
2. **RBAC is in shadow mode.** `RBAC_ENFORCE=false` (denials only logged as
   `[rbac-shadow]`) and `RBAC_STRICT=false` (legacy-access users keep full
   access) in the development `.env`; production values not recorded here.
   Plan: give every real user a group in Admin, watch `[rbac-shadow]` lines in
   `pm2 logs`, then set `RBAC_ENFORCE=true`, and `RBAC_STRICT=true` only when
   no user relies on legacy access. New key `ledger` must be granted to groups
   that should see the customer ledger.
   2026-10-29: production Admin shows three active users — the super admin,
   one Legacy Access user, one user in a "Calendar & Revenue" group — all
   others disabled. Before enforcing, the forms' pickers were found to call
   other modules (an order form lists customers, items, projects, vendors);
   fixed the same day with readers (ARCHITECTURE.md "Permissions (RBAC)").
   Next: `RBAC_ENFORCE=true` on dev with a limited test user, then
   production. Dev: five role test cases passed (owner, 2026-10-29). The
   client then asked for per-action control (CRUD per module, WhatsApp /
   print buttons per user): PERMISSIONS_PLAN.md — direction agreed the
   same day: full freedom, the client builds roles and groups from Admin.
   **Permissions v2 built the same day** (P1–P6, on `dev_01`): per-action
   catalog, roles and groups, deny, conditions, hidden fields, audit log,
   every button gated. Release: backend first — its migration turns every
   existing group into a role of the same name, so nobody's access changes
   — then the app. Then on dev: build roles in Admin, test with limited
   users, `RBAC_ENFORCE=true`; then production. `RBAC_STRICT=true` only
   when no user relies on Legacy Access.
3. **WhatsApp invoice sending** (manual button) — status as of 2026-10-28:
   **working on the dev server.** Template `invoice_share` is APPROVED
   (Utility, `en`, Document header + 4 body variables — matches
   `sendInvoiceTemplate`); the first number +91 97550 63737 (now the dev
   number) is `CONNECTED`, quality GREEN, messaging limit `TIER_250`; the
   production number +91 96859 03733 was added 2026-10-28 (IDs in
   INFRASTRUCTURE_AND_DEPLOY.md "WhatsApp Business (Meta) setup"). The owner sent a real invoice from the
   dev app to their own number on 2026-10-28 and confirmed the PDF and text.
   Billing is a prepaid INR balance (₹100 loaded; Indian cards are not
   accepted — keep it topped up). Production (2026-10-28): Chromium checked,
   `.env` set with the production number; still to do: one test send from
   the production app once the app is released.
   **Other templates (code on `dev_01` since 2026-10-28, FEATURES.md "WhatsApp
   messages to customers"):** `order_confirmation`, `payment_received`,
   `payment_reminder` approved (owner, 2026-10-28); real sends not tested
   yet. An unapproved template's send fails with the "not approved yet"
   message. `account_statement`
   was submitted without a Document header: submit `account_statement_pdf`
   (same body, Document header) and delete `account_statement`. After
   approval: test each one to the owner's own number (backend released
   2026-10-28), then set `WHATSAPP_REMINDERS_ENABLED=true` on production
   only.
   Server memory: ~954 MB RAM, only ~320–440 MB available and ~1 GB of swap
   already in use with all hosted apps running. One send at a time is fine;
   any bulk/automatic sending must be queued (one Chromium at a time) or move
   to a bigger server (every send starts its own Chromium).
4. **WhatsApp automation plan** (agreed 2026-10-28): 17 steps, built one at a
   time — status and open decisions in WHATSAPP_AUTOMATION_PLAN.md.
5. **WhatsApp bot — on production since 2026-10-28** with its own number
   +91 96859 03733 (webhook override → `prod-api`, bot enabled there). The
   first number +91 97550 63737 stays on the dev server (the app's callback
   URL → `dev-api`) for tests with dev data; real customers must be given the
   production number (INFRASTRUCTURE_AND_DEPLOY.md "WhatsApp bot webhook").
   The dev server sends from a real number, so its `.env` must set
   `WHATSAPP_ALLOWED_RECIPIENTS` (set on the dev server 2026-10-28 with three
   test numbers; checked by the owner: a listed number gets the menu, another
   number gets the "test number" reply). First production test
   ("hi" from a number saved on a production customer): pending. Still to
   verify with real data on a phone: the list menu (pending amount, orders,
   invoices → PDF, payment history, statement PDF, our items). No admin
   screen for the `whatsapp_messages` log yet.
6. **Web hosting details unknown** — see INFRASTRUCTURE_AND_DEPLOY.md §3. Owner
   to record host, branches and build process.
7. **Not tested on physical devices**: the customer ledger (2026-10-04) and
   vendor work (2026-10-22) were tested on web (desktop and 390 px width)
   with synthetic data only.
8. **Object storage migrated to Oracle Cloud (OCI) buckets (status as of
   2026-12-16):** Storage moved off self-hosted MinIO to OCI Object Storage
   (`ap-mumbai-1`, endpoint
   `https://bmecmr683ldg.compat.objectstorage.ap-mumbai-1.oraclecloud.com`, prod
   bucket `pk-setu-cdgi-bucket`, dev bucket `pk-setu-dev-cdgi-bucket`, private
   ACL; see INFRASTRUCTURE_AND_DEPLOY.md §5). Still to check/align in code &
   server `.env`s: `src/lib/minio.ts` and `.env.example` currently read
   `MINIO_*` env vars (bare hostname, no explicit `region` / `S3_*` names),
   whereas the OCI migration config uses `S3_ACCESS_KEY`, `S3_SECRET_KEY`,
   `S3_REGION`, `S3_BUCKET_NAME`, `S3_ENDPOINT`, `S3_ACL=private`,
   `S3_SKIP_BUCKET_INIT=true`; also verify `fileUrlToKey()` bucket-prefix
   stripping if old DB rows still reference legacy MinIO bucket names.

## B. Tech debt and real bugs (not fixed yet)

1. Numbers/codes still generated as `count()+1`: vendors (`VEND`), inventory
   items (`ITEM`), purchases (`PUR-MMMYY-`), projects (`PRJ-MMMYY-`), tenders
   (`TND-MMMYY-`). Each collides permanently once a record has been deleted
   (HTTP 400 "already exists"). This exact bug stopped all new customers in
   production on 2026-10-27 (fixed for customers, see WORK_LOG); use the same
   "highest existing number + 1, retry on clash" fix for these. The vendor
   case already has a test marked `todo` in `test/auth-and-codes.test.ts`:
   remove the `todo` with the fix, and add the same test for the others.
2. Invoice number generation exists twice: `nextInvoiceNo` (invoices.ts) and
   `nextInvoiceNoTx` (orders.ts). Keep identical or merge into one helper.
3. Invoice and statement templates exist twice (frontend `utils/invoiceHtml.ts`
   / `utils/ledgerHtml.ts`, backend `src/utils/invoicePdf.ts` /
   `src/utils/statementPdf.ts`). Must be kept in sync by hand.
4. `cors({ origin: '*' })` — open CORS; consider restricting to the app
   origins.
5. Automated tests cover only part of the backend (as of 2026-10-27, list in
   LOCAL_DEV_AND_TESTING.md §4): not yet HR, purchases/stock, estimates,
   invoice CRUD, tenders/projects, media, calendar, admin, RBAC enforcement
   or PDF rendering. The frontend has no automated tests; UI is verified by
   hand. Nothing runs the tests on push yet (no CI job).
6. Detail screens opened from another module's stack (for example an order
   opened from a customer) may have no back button on native; the ledger
   detail screen has a fallback back button, other modules do not.
7. `WebTopNav` previously overflowed horizontally when the web app was used
   at phone width; resolved on 2026-10-27 with a responsive hamburger drawer
   when width < 768px.
8. List screens other than Orders load one request with `limit: 100` (or
   200) and have no paging, so rows past the newest 100 are only reachable
   through search (customers, invoices, estimates, vendors, stock movements,
   attendance, ...). Orders got 20-per-page paging on 2026-10-27; copy that
   pattern (`app/(app)/orders/index.tsx`) when a module grows past 100, and
   give its backend `orderBy` a unique tie-breaker (`id`) first — sorting
   only by `createdAt` repeats/skips rows across pages for imported batches.
9. Creating or editing a tender with a title longer than 200 characters (or
   a tender no. / work order no. longer than 100) fails with "Internal server
   error": Prisma `P2000`, `tenders.title` is `VARCHAR(200)` and the app's
   form has no limit. Seen in the production log (code from before
   2026-09-18). Fix: a clear 400 message, or wider columns (additive
   migration).
10. The employee form (`components/EmployeeFormSheet.tsx`) sends
    `undefined` for an emptied Email, Address, Aadhar or PAN, so clearing one
    of them in edit mode keeps the old value. Phone was fixed on 2026-10-29
    (it decides the WhatsApp staff menu); the others are untouched.
11. `group_permissions` (the pre-v2 table: group → module keys) is no longer
    read since permissions v2 (2026-10-29); migration `20261029140000_roles`
    copied it into roles. It stays on purpose: (a) RULES.md 3 — migrations
    are additive; (b) while a deploy runs, the old process still reads it
    until pm2 restarts; (c) rollback — if v2 had to be reverted, the
    previous backend would find its data unchanged (as of the release; role
    changes made after it are not written back). Drop it in a cleanup
    migration once both servers have run v2 for a few weeks.
12. An app build from before permissions v2 shows every button of a module
    to limited users; the server refuses with a message. Fix: the new APK
    right after the backend release (owner's plan, 2026-10-29).

## C. Looks wrong but is intended

- **"Only records they created" never matches records from before
  2026-10-29**: `created_by_id` was added that day, older rows have none.
  A role with that condition cannot edit old records — by design (nobody
  can say who made them).

- **Frontend TypeScript baseline: 85 errors** from `npx tsc --noEmit` (as of
  2026-10-22). All are TS2769 caused by the mandated
  `Platform.select({ web: { outlineStyle: 'none' } })` pattern. Metro does not
  type-check, the app runs fine. A change is fine if the count does not go up;
  never "fix" the pattern. Backend `tsc --noEmit` must be 0 errors.
- Dashboard "Outstanding" ≠ customer ledger balance when there are
  adjustments, opening balances, advances or cancelled orders (different
  definitions, see ARCHITECTURE.md "Money flow").
- Invoices do not appear in the customer ledger (decision 2026-10-04).
- Some order payments have payment mode "other" and the note "Imported
  balance (actual payment date not recorded)" — created by the ledger
  migration for old imported orders.
- `[rbac-shadow] deny ...` log lines are expected while RBAC is in shadow mode.
- Receipts cannot be edited, only deleted and re-entered (keeps order
  allocations consistent).
- nginx sites for the CRM are HTTP-only (Cloudflare Flexible TLS).

## D. Open questions for the owner

- Current web hosting (see A.6).
- Should vendor work costs feed a vendor payable / profit report later?
