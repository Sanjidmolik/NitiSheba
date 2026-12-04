# NitiSheba — Modular System Architecture

## 1. Runtime Adaptation Notice
This applet runs in the Node.js v22 + Vite + Express container (where Python `pip` and `Django` are not installed). To preserve 100% of NitiSheba's architectural modularity, strict separation of concerns, and backend-enforced security without changing domain behavior, the backend uses modular Express routers under `/server/<module>/` paired with `node:sqlite`, while the frontend uses modular feature directories under `/src/modules/<module>/` and `/src/pages/<page>/`.

---

## 2. Modular Directory Tree

```text
/
├── docs/                           # 15 complete engineering & governance Markdown files
├── server.ts                       # Port-3000 HTTP entrypoint + Vite middleware WebSocket binding
├── server/                         # Modular backend domain apps
│   ├── app.ts                      # Express router composition, security headers & global error handler
│   ├── common/
│   │   ├── db.ts                   # SQLite schema (17 tables), audit helper, bilingual seed data
│   │   ├── notifications.ts        # Notification dispatch & serial number generators
│   │   ├── pagination.ts           # Reusable server-side pagination utility
│   │   ├── rateLimit.ts            # Sliding-window rate limiter for auth endpoints
│   │   └── storage.ts              # Confined private evidence, avatar, and attachment storage
│   ├── accounts/                   # Auth, Bearer sessions, password reset, email verification
│   ├── user_profiles/              # User profile CRUD & protected avatar upload/download
│   ├── properties/                 # Landlord property CRUD + historical agreement delete guard
│   ├── agreements/                 # Lease issuance, dual confirmation, renewal chain, termination
│   ├── payments/                   # Ledger-only rent recording, verification, monthly due check
│   ├── disputes/                   # 9-category disputes, dossier fetch, private evidence vault
│   ├── mediation/                  # Session scheduling, mediator notes, settlements, dual accept
│   ├── messaging/                  # Direct & case conversations, unread status, attachments
│   ├── notifications/              # Notification inbox, read state, monthly rent reminders
│   ├── legal_resources/            # Bilingual guides, FAQs, notice templates + Admin CMS
│   └── admin/                      # Role stats, mediator verification, assignment, audit logs, settings
├── src/
│   ├── components/common/          # Shared ConfirmDialog, MetricCard & EmptyState UI primitives
│   ├── layouts/                    # PublicLayout (3-zone header) & WorkspaceLayout
│   ├── pages/                      # Public Website: home/, about/, legal-awareness/, contact/
│   ├── modules/                    # 13 independent feature modules:
│   │   ├── authentication/
│   │   ├── tenant-dashboard/
│   │   ├── landlord-dashboard/
│   │   ├── mediator-dashboard/
│   │   ├── admin-dashboard/
│   │   ├── properties/
│   │   ├── rental-agreements/
│   │   ├── rent-management/
│   │   ├── disputes/
│   │   ├── mediation/
│   │   ├── messaging/
│   │   ├── notifications/
│   │   ├── legal-resources/
│   │   └── user-profiles/
│   ├── lib/                        # API client (in-memory Bearer store) & jsPDF export helpers
│   ├── i18n/                       # Full English & Bangla translation dictionary
│   └── types.ts                    # Shared domain TypeScript interfaces
└── tests/
    ├── frontend/                   # Bilingual dictionary parity & jsPDF output verification
    ├── integration/                # Automated RBAC & full multi-actor workflow test suites
    └── security/                   # Auth, escalation, IDOR, SQLi, XSS header & upload checks
```

---

## 3. Security Boundaries
1. **Server-Side RBAC**: Every mutation and sensitive read verifies the SHA-256 hashed Bearer token in `sessions` and checks role + resource ownership (`landlord_id`, `tenant_id`, `filed_by`, `respondent_id`, `mediator_id`, or `admin`).
2. **Confined Private Storage**: Evidence, avatars, and message attachments live outside public web roots under `storage/` and are streamed only after verifying authorization (`path.resolve` prefix confinement).
3. **Zero Client Token Persistence**: Bearer tokens are held in JavaScript memory (`src/lib/api.ts`) rather than `localStorage` or `sessionStorage`.
4. **Admin Bootstrap Safety**: No hardcoded admin passwords exist in source code or seed data. Administrators either configure `ADMIN_PASSCODE` or claim initial access once via `/api/auth/claim-admin`.
