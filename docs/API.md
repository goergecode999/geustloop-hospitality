# GuestLoop Hospitality Solutions — REST API Reference

Base URL: `http://localhost:3000` (or your self-hosted HTTPS domain via Nginx).
All protected endpoints require a valid signed HTTP-only `guestloop_session` cookie obtained via `POST /api/auth/login`.
Multi-tenant isolation is enforced automatically on every `/api/portal/*` route: tenant users are locked strictly to their own `organizationId`; any attempt to request another establishment returns `403 Forbidden`.

---

## 1. Health & Public Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Database connectivity, queue mode (`BULLMQ_REDIS` or `POSTGRES_DURABLE_FALLBACK`), global kill switch state, and entity counts. |
| `POST` | `/api/auth/login` | Authenticate with `{ email, password }`. Sets HTTP-only session cookie and logs `AUTH_LOGIN`. |
| `POST` | `/api/auth/logout` | Revokes active DB session and clears cookie. |
| `GET` | `/api/auth/me` | Returns authenticated user, organization summary, and RBAC permissions array. |
| `POST` | `/api/public/consultations` | Records a public consultation request from the website (`businessName`, `contactName`, `email`, `phone`, `propertyType`, `roomCount`, `message`). |
| `GET` | `/api/public/unsubscribe?token=...` | Looks up guest POPIA marketing consent status by unique unsubscribe token. |
| `POST` | `/api/public/unsubscribe` | Processes one-click POPIA marketing opt-out (`{ token, reason }`) and appends `ConsentRecord` + `AuditLog`. |

---

## 2. GuestLoop Administration Portal APIs (`/api/admin/*`)

Requires platform role (`SUPER_ADMIN`, `ADMIN_STAFF`, or `SUPPORT_AGENT`).

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | `admin:read` | Active guesthouses, MRR, operating expenses, outstanding payments, monthly profitability estimate, consultations, and recent audit logs. |
| `GET` | `/api/admin/clients` | `admin:read` | Lists all isolated accommodation tenants, staff counts, subscriptions, and available plans. |
| `POST` | `/api/admin/clients` | `admin:write` | Registers a new accommodation business, creates Owner login, assigns Starter/Growth/Premium plan, generates POPIA DPA, 6 default workflows, loyalty program & OTA adapters. |
| `GET` | `/api/admin/clients/:id` | `admin:read` | Full client profile, staff accounts, DPA text, and annual performance analytics. |
| `PATCH` | `/api/admin/clients/:id` | `admin:write` | Activate/suspend account, change package or custom monthly fee, update onboarding checklist or pause tenant outbound marketing. |
| `GET` | `/api/admin/subscriptions` | `admin:read` | Lists service packages (`STARTER`, `GROWTH`, `PREMIUM`), client contracts, and invoices. |
| `POST` | `/api/admin/subscriptions` | `admin:financials` | Actions: `CREATE_INVOICE`, `RECORD_PAYMENT`, `UPDATE_PLAN_FEE`, `UPDATE_INVOICE_STATUS`. |
| `GET` | `/api/admin/invoices/:id/pdf` | `admin:read` | Downloads printable South African Tax Invoice PDF (`application/pdf`). |
| `GET` | `/api/admin/financials` | `admin:financials` | MRR, 6-month revenue vs expenses breakdown, expense ledger, and monthly profitability estimate. |
| `POST` | `/api/admin/financials` | `admin:financials` | Records a manual recurring or once-off `BusinessExpense`. |
| `GET` | `/api/admin/staff` | `admin:staff` | Lists GuestLoop internal administrators and RBAC permission matrix. |
| `POST` | `/api/admin/staff` | `admin:staff` | Creates a new platform administrator/support account. |
| `GET` | `/api/admin/system` | `admin:system` | System diagnostics, DB counts, integration status, website consultation leads, error logs, and audit logs. |
| `PATCH` | `/api/admin/system` | `admin:kill_switch` | Actions: `TOGGLE_GLOBAL_KILL_SWITCH`, `RESOLVE_ERROR`, `UPDATE_CONSULTATION_STATUS`. |

---

## 3. Guesthouse Client Portal APIs (`/api/portal/*`)

Strictly scoped to the authenticated user's `organizationId`.

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/portal/dashboard` | `portal:dashboard` | Guesthouse KPIs, transparent revenue attribution, monthly series, recent enquiries, tasks & workflows. |
| `GET` | `/api/portal/guests` | `guests:read` | Search/filter guests (`search`, `consent`, `travellerType`, `vip`, `archived`). |
| `POST` | `/api/portal/guests` | `guests:write` | Creates guest, logs POPIA `ConsentRecord`, checks email/phone duplicates, and optionally records initial booking stay. |
| `GET` | `/api/portal/guests/:id` | `guests:read` | Full 360° guest profile (bookings, consent history, notes, communications, enquiries, feedback, loyalty). |
| `PATCH` | `/api/portal/guests/:id` | `guests:write` | Updates guest details, POPIA consent status, archive status, or appends a booking. |
| `DELETE` | `/api/portal/guests/:id?mode=anonymise\|hard` | `guests:delete` | POPIA erasure (anonymisation or permanent deletion) with audit trail. |
| `GET` | `/api/portal/guests/:id/dsar` | `guests:export` | POPIA Section 23 Data Subject Access Request JSON export. |
| `POST` | `/api/portal/guests/:id/notes` | `guests:write` | Appends a timestamped staff relationship note. |
| `GET` | `/api/portal/guests/import?format=csv\|xlsx` | `guests:export` | Exports full guest database to CSV or Excel `.xlsx`. |
| `POST` | `/api/portal/guests/import` | `guests:write` | Bulk imports guests via multipart CSV/XLSX upload, `csvText`, or JSON `rows[]` with duplicate matching and POPIA-safe consent defaults. |
| `GET` | `/api/portal/guests/duplicates` | `guests:read` | Scans tenant database for email & normalised South African telephone duplicate pairs. |
| `POST` | `/api/portal/guests/duplicates` | `guests:write` | Merges `{ primaryGuestId, duplicateGuestId }` transferring all stays, notes, points & consent while preserving `OPTED_OUT`. |
| `GET` | `/api/portal/segments` | `segments:manage` | Lists 12 system segments + custom segments with total & POPIA marketing-eligible guest counts. |
| `POST` | `/api/portal/segments` | `segments:manage` | Evaluates (`?preview=true`) or saves a custom rule-based guest segment. |
| `GET` | `/api/portal/communications` | `communications:read` | Lists templates, campaigns, communication logs, staff tasks, notifications, and integration mode flags. |
| `POST` | `/api/portal/communications` | `communications:send` | Actions: `SEND_DIRECT` (Email SMTP/Outbox or WhatsApp Cloud API / Click-to-Chat), `LOG_INBOUND`, `CREATE_TEMPLATE`, `CREATE_AND_LAUNCH_CAMPAIGN`, `TOGGLE_CAMPAIGN_PAUSE`, `CREATE_TASK`, `UPDATE_TASK_STATUS`, `MARK_NOTIFICATION_READ`. |
| `GET` | `/api/portal/workflows` | `workflows:read` | Lists all 6+ configured workflows, execution history, and emergency stop status. |
| `PATCH` | `/api/portal/workflows` | `workflows:manage` | Activates/pauses workflow, changes wait delay, channel, duplicate guard days, loyalty offer, and template copy. |
| `POST` | `/api/portal/workflows` | `workflows:manage` | Actions: `TRIGGER_FOR_GUEST`, `SCAN_DUE_CHECKOUTS`, `PROCESS_PENDING_RUNS`. |
| `GET` | `/api/portal/enquiries` | `enquiries:read` | Lists booking enquiries across all 7 statuses, status counts, and optional OTA/PMS adapters. |
| `POST` | `/api/portal/enquiries` | `enquiries:manage` | Actions: `CREATE_ENQUIRY` or `IMPORT_BOOKING_CSV`. |
| `PATCH` | `/api/portal/enquiries` | `enquiries:manage` | Updates enquiry status/quote/assignee, or passes `confirmDirectBooking` to explicitly create a real `Booking` record, award loyalty points, and schedule Post-Stay Follow-Up. |
| `GET` | `/api/portal/loyalty` | `loyalty:read` | Programme rules, rewards catalogue, issued/redeemed/expired ledger, and guest points leaderboard. |
| `PATCH` | `/api/portal/loyalty` | `loyalty:manage` | Updates loyalty points & milestone thresholds. |
| `POST` | `/api/portal/loyalty` | `loyalty:manage` | Actions: `CREATE_REWARD`, `ISSUE_REWARD`, `REDEEM_REWARD`, `EXPIRE_REWARD`. |
| `GET` | `/api/portal/feedback` | `feedback:manage` | Lists guest feedback, average rating, and complaint counts. |
| `POST` | `/api/portal/feedback` | `feedback:manage` | Logs feedback; ratings <= 3 automatically flag `isComplaint=true`, notify management, and create an urgent follow-up task. |
| `PATCH` | `/api/portal/feedback` | `feedback:manage` | Updates complaint follow-up status (`PENDING`, `IN_PROGRESS`, `RESOLVED`) and management notes. |
| `GET` / `POST` | `/api/portal/intelligence` | `intelligence:read` | Returns or refreshes AI / Rule-Based Customer Intelligence (RFM return likelihood, inactive cohorts, timing, complaint themes, monthly summary). |
| `GET` | `/api/portal/reports?period=monthly\|quarterly\|annual&format=json\|csv\|pdf` | `reports:export` | Returns analytics JSON or downloads styled PDF / CSV reports with transparent revenue attribution. |
| `GET` / `POST` | `/api/portal/staff` | `staff:manage` | Manages guesthouse staff accounts across Owner, GM, Receptionist, CRM Manager, and Marketing Admin plus activity logs. |
| `GET` / `PATCH` | `/api/portal/settings` | `settings:manage` | Manages property profile, OTA commission benchmark, POPIA DPA & Privacy Notice, retention days, WhatsApp mode, and tenant outbound pause switch. |
