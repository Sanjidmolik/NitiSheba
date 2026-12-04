# NitiSheba — REST API Specification

All endpoints are mounted under `/api` via modular routers in `/server/`. Authenticated routes require `Authorization: Bearer <token>`.

## Global Conventions (Section 10)
- **Pagination**: Collection endpoints (`GET /api/properties`, `GET /api/agreements`, `GET /api/payments`, `GET /api/disputes`) accept `?page=1&limit=25` (max `limit=100`) and include `{ pagination: { page, limit, total, totalPages } }` alongside the primary resource array.
- **Search, Filtering & Sorting**: List routes support case-insensitive `?q=` search, status/type filters (`?status=`, `?property_type=`, `?category=`), and sorting where applicable (`?sort=rent_asc|rent_desc`).
- **Validation & Safe Errors**: All `POST`/`PATCH` routes validate required fields and allowed enums, returning `400`/`403`/`404`/`409` JSON error payloads without exposing stack traces.
- **Rate Limiting**: Sensitive authentication routes enforce sliding-window rate limits and return `429 Too Many Requests` when exceeded.

## 1. Accounts & Auth (`/server/accounts/routes.ts`)
- `GET /api/auth/bootstrap-status` — Returns `{ needsClaim, hasEnvPasscode }`
- `POST /api/auth/claim-admin` — First-run Administrator setup (only when no admin exists; rate-limited)
- `POST /api/auth/admin-login` — Admin sign-in via passcode or `ADMIN_PASSCODE` (rate-limited)
- `POST /api/auth/register` — Public registration for `tenant`, `landlord`, `mediator` (never `admin`; rate-limited)
- `POST /api/auth/login` — Email + password sign-in (`scrypt`; rate-limited)
- `POST /api/auth/demo-signin` — Sample sign-in (`tenant`, `landlord`, `mediator` only)
- `POST /api/auth/logout` — Revokes current Bearer token
- `GET /api/auth/me` — Current user & mediator profile
- `POST /api/auth/password-reset/request` — Issues 30-minute reset code (rate-limited)
- `POST /api/auth/password-reset/confirm` — Resets password & revokes sessions (rate-limited)
- `POST /api/auth/verify-email/request` — Issues 6-digit verification code
- `POST /api/auth/verify-email/confirm` — Marks `email_verified = 1`
- `GET /api/users/lookup?email=...` — Active tenant/landlord lookup

## 2. User Profiles (`/server/user_profiles/routes.ts`)
- `GET /api/profile` — Returns `user` and `user_profiles` record
- `PATCH /api/profile` — Updates name, phone, NID, language, address, city, occupation, emergency contact, bio
- `POST /api/profile/avatar` — Multipart image upload (`avatar`, PNG/JPG/WEBP <= 2 MB)
- `GET /api/profile/avatar/:filename` — Protected confined avatar stream

## 3. Properties (`/server/properties/routes.ts`)
- `GET /api/properties` — Role-scoped listing supporting `?q=`, `?status=`, `?property_type=`, `?sort=rent_asc|rent_desc`, `?page=`, `?limit=` and returning `{ properties, pagination }`
- `POST /api/properties` — Landlord registration (`residential` | `commercial`)
- `PATCH /api/properties/:id` — Landlord owner or Admin update
- `DELETE /api/properties/:id` — Landlord owner or Admin delete (returns `409` if agreements exist)

## 4. Rental Requests (`/server/rental_requests/routes.ts`)
- `GET /api/rental-requests` — Tenant sees their own requests; landlord sees requests for their properties; Admin sees all.
- `POST /api/rental-requests` — Tenant applies to an available property with an optional move-in date and message.
- `PATCH /api/rental-requests/:id/respond` — Owning Landlord accepts or declines a pending request and may include a response.
- `PATCH /api/rental-requests/:id/cancel` — Tenant cancels their own pending request.
- A tenant cannot create duplicate pending/accepted requests for the same property. Landlord approval does not create a contract; the landlord must still prepare an agreement and the tenant must confirm it.

## 5. Rental Agreements (`/server/agreements/routes.ts`)
- `GET /api/agreements` — Party-scoped agreements with property & party metadata, supporting `?q=`, `?status=`, `?page=`, `?limit=` and returning `{ agreements, pagination }`
- `POST /api/agreements` — Landlord drafts agreement (`pending_tenant`)
- `POST /api/agreements/:id/confirm` — Tenant confirms -> `active` and marks property `occupied`
- `POST /api/agreements/:id/renew` — Landlord issues child agreement (`parent_agreement_id`)
- `POST /api/agreements/:id/terminate` — Marks agreement `terminated` and frees property

## 6. Rent Management (`/server/payments/routes.ts`)
- `GET /api/payments` — Returns `{ payments, outstanding, pagination }` (ledger-only), supporting `?q=`, `?status=`, `?page=`, `?limit=`
- `POST /api/payments` — Tenant or Landlord records monthly payment (`recorded` or `verified`)
- `POST /api/payments/:id/verify` — Landlord or Admin marks receipt `verified`

## 7. Disputes & Private Evidence (`/server/disputes/routes.ts`)
- `GET /api/disputes` — Scoped by complainant/respondent/assigned mediator/admin, supporting `?q=`, `?status=`, `?category=`, `?page=`, `?limit=` and returning `{ disputes, pagination }`
- `GET /api/disputes/:id` — Returns `{ dispute, messages, evidence, sessions, settlement }` (403 for outsiders)
- `POST /api/disputes` — Creates categorized dispute (`unpaid_rent`, `security_deposit`, `rent_increase`, `eviction_notice`, `maintenance`, `property_damage`, `utility_billing`, `contract_breach`, `other`)
- `PATCH /api/disputes/:id/status` — Status update (mediators/admins only for `in_mediation`/`resolved`)
- `POST /api/disputes/:id/evidence` — Multipart private upload (`file`, PDF/PNG/JPG/WEBP <= 5 MB)
- `GET /api/evidence/:id/download` — Confined authorized download (403 for non-participants)

## 8. Online Mediation (`/server/mediation/routes.ts`)
- `GET /api/mediation/sessions` — Role-scoped mediation sessions
- `POST /api/disputes/:id/sessions` — Verified Mediator or Admin schedules session
- `PATCH /api/mediation/sessions/:id` — Assigned Mediator or Admin updates status & notes
- `POST /api/disputes/:id/settlement` — Verified Mediator proposes settlement terms
- `POST /api/settlements/:id/accept` — Tenant & Landlord dual acceptance; finalizes & resolves dispute

## 9. Messaging (`/server/messaging/routes.ts`)
- `GET /api/conversations` — Participant-scoped inbox with unread counts
- `POST /api/conversations` — Starts direct conversation
- `GET /api/conversations/:id/messages` — Reads thread & marks unread incoming messages read
- `POST /api/conversations/:id/messages` — Sends message + optional multipart `attachment`
- `POST /api/disputes/:id/messages` — Posts message on dispute thread
- `GET /api/messages/:id/attachment` — Authorized attachment download

## 10. Notifications (`/server/notifications/routes.ts`)
- `GET /api/notifications` — User notifications
- `PATCH /api/notifications/:id/read` — Mark single read
- `POST /api/notifications/read-all` — Mark all read
- `POST /api/notifications/rent-reminders` — Landlord/Admin sends monthly rent due reminders

## 11. Legal Resources (`/server/legal_resources/routes.ts`)
- `GET /api/legal-articles` — Filter by `article_type`, `category`, `q`
- `POST /api/legal-articles` — Admin CMS create
- `PATCH /api/legal-articles/:id` — Admin CMS update
- `DELETE /api/legal-articles/:id` — Admin CMS delete

## 12. Admin Governance (`/server/admin/routes.ts`)
- `GET /api/admin/overview` — Role KPIs, users, mediators, disputes, `auditLogs`, `settings`
- `PATCH /api/admin/mediators/:id/verify` — Verify or suspend mediator
- `POST /api/admin/disputes/:id/assign-mediator` — Neutral assignment of verified mediator
- `PATCH /api/admin/users/:id/status` — Activate or suspend non-admin accounts
- `PATCH /api/admin/settings` — Update `platform_settings`
