# External Services & Integration Documentation — NitiSheba (নীতিসেবা)

## 1. Integration Philosophy

NitiSheba v1.0 deliberately avoids unnecessary external dependencies that increase operational complexity, expose secrets, or introduce brittle failure points. Every persistence, document-vault, notification, and PDF generation requirement runs deterministically behind modular adapter boundaries so external cloud services can be plugged in cleanly when scaling to multi-instance cloud deployment.

---

## 2. Active Runtime Modules & Boundaries

| Capability | Current v1.0 Implementation | Integration Boundary |
| :--- | :--- | :--- |
| **Relational Persistence** | Node.js built-in `node:sqlite` (`data/nitisheba.db`) with `WAL` mode and `PRAGMA foreign_keys = ON` | Encapsulated inside `/server/common/db.ts` using parameterized prepared statements across 15 relational tables. |
| **Private File Storage** | Local confined vault (`storage/private/`) powered by `Multer` (`/server/common/storage.ts`) | Validates MIME type, file extension, and size (`<= 5 MB` evidence, `<= 2 MB` avatars), renames files to UUIDs, and serves downloads exclusively after RBAC checks + path-confinement verification. |
| **PDF Document Generation** | Client-side deterministic PDF engine using `jsPDF` (`/src/lib/pdf.ts`) | Generates Rental Agreements, Official Rent Receipts, Rent History Reports, Dispute Dossier Summaries, and Mediation Settlement Certificates directly in the browser from verified API JSON payloads—requiring zero external PDF servers. |
| **Notifications & Verification Codes** | In-app notification inbox + token/code workflow (`/server/common/notifications.ts`, `/server/accounts/routes.ts`) | Stores alerts (`notifications`), email verification codes (`email_verification_tokens`), and 30-minute SHA-256 hashed password resets (`password_reset_tokens`) inside the relational database with clean hooks for external SMTP dispatch. |
| **Messaging** | Relational REST inbox (`/server/messaging/routes.ts`) | Persists 1:1 and 3-party case threads (`conversations` + `messages`) with unread tracking and authorized attachment downloads without requiring a separate WebSocket broker. |
| **Typography** | Google Fonts (`Plus Jakarta Sans`, `Noto Sans Bengali`, `IBM Plex Mono`) | Loaded via `<link>` in `index.html` for crisp bilingual Bangla and English typography. |

---

## 3. Target External Integrations (Production Scale-Up)

1. **Supabase PostgreSQL** (Database Adapter):
   - Replace the `node:sqlite` connection in `/server/common/db.ts` with a PostgreSQL client (`DATABASE_URL` via `process.env`) using the same relational schema and foreign-key constraints documented in `DATABASE.md`.
2. **Supabase Storage** (Private Document Buckets):
   - Swap `storage/private/` disk writes in `/server/common/storage.ts` to upload validated buffers to a private Supabase Storage bucket (`nitisheba-evidence`), generating short-lived signed URLs only after server-side RBAC verification (`getAuthorizedDispute`).
   - Do not expose service-role keys in frontend code or bypass backend authorization checks.
3. **Transactional Email Service** (Resend / SendGrid / SMTP):
   - Connect `server/accounts/routes.ts` (email verification + password reset) and `server/common/notifications.ts` (rent reminders + hearing notices) to an SMTP/API mail provider via `EMAIL_API_KEY` and `EMAIL_FROM` environment variables.
4. **Optional Realtime Messaging**:
   - Currently omitted to prevent unnecessary WebSocket connection overhead in single-server deployments. If instantaneous push updates are required in a later release, Socket.IO or Supabase Realtime can subscribe to `messages` and `notifications` channels scoped strictly to verified session users.
5. **Local Payment Gateways (bKash / Nagad / SSLCommerz)**:
   - Reserved for Phase 2 financial settlement; v1.0 remains strictly a verifiable rent ledger (`recorded` -> `verified`).
