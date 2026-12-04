# NitiSheba — Testing Strategy & Automated Verification

## 1. Test Architecture

NitiSheba separates verification across four layers matching the modular `/tests/` hierarchy:
1. **`tests/frontend/`** — Bilingual dictionary parity (`en` vs `bn`) and client-side `jsPDF` generation checks (`Agreement`, `Rent Receipt`, `Rent History`, `Dispute Summary`, `Settlement Certificate`).
2. **`tests/integration/`** — End-to-end API, database foreign-key integrity, and full multi-actor workflows across Properties, Agreements, Payments, Disputes, Evidence Vault, Mediation, Messaging, Notifications, and Admin Governance.
3. **`tests/security/`** — Security regression suite covering authentication failures, session revocation on logout, role escalation blocks, object-level broken access control (IDOR), SQL injection neutralization, XSS/header hardening, and multipart upload validation / path traversal rejection.
4. **Static Verification & Production Build** — `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`).

---

## 2. Section 12 Coverage Matrix

| Domain | Required Scenarios | Automated Coverage |
| :--- | :--- | :--- |
| **Authentication** | Registration, Login, Logout, Password Reset, Invalid Credentials (`401`), Role Permissions (`403`) | `tests/integration/rbac_and_modules.mjs`, `tests/integration/full_workflow.mjs`, `tests/security/security_tests.mjs` |
| **Properties** | Add property, Edit property, Delete property, Historical agreement guard (`409`), Unauthorized access (`403`/`404`) | `tests/integration/rbac_and_modules.mjs`, `tests/integration/full_workflow.mjs`, `tests/security/security_tests.mjs` |
| **Agreements** | Create agreement, Renew/Update agreement, Tenant approval (`active`), PDF generation, Unauthorized access (`403`) | `tests/integration/full_workflow.mjs`, `tests/security/security_tests.mjs`, `tests/frontend/pdf_and_i18n_check.ts` |
| **Rent Management** | Create payment record, Invalid payment amount (`400`), Payment history & filtering, Landlord verification, Receipt PDF | `tests/integration/full_workflow.mjs`, `tests/frontend/pdf_and_i18n_check.ts` |
| **Disputes** | Submit dispute, Upload private evidence (`PDF`/`PNG`), Download authorized evidence (`200`), View status, Unauthorized access (`403`) | `tests/integration/full_workflow.mjs`, `tests/security/security_tests.mjs` |
| **Mediation** | Assign verified mediator, View assigned cases, Schedule session & update status, Propose & dual-accept settlement -> `resolved` | `tests/integration/full_workflow.mjs`, `tests/integration/rbac_and_modules.mjs` |
| **Messaging** | Send direct & case messages, View authorized conversations + unread tracking, Block outsider read (`403`) | `tests/integration/rbac_and_modules.mjs`, `tests/integration/full_workflow.mjs`, `tests/security/security_tests.mjs` |
| **Security** | Security headers (`nosniff`, `Referrer-Policy`, no `X-Powered-By`), SQL injection neutralization, XSS header/JSON safety, File upload validation (reject disallowed MIME/extension), Broken access control, Role escalation | `tests/security/security_tests.mjs`, `tests/integration/rbac_and_modules.mjs` |

---

## 3. Running All Checks

With the server running on `http://localhost:3000`:

```bash
npm run lint
npm run build
npx tsx tests/frontend/pdf_and_i18n_check.ts
npx tsx tests/security/security_tests.mjs
node tests/integration/rbac_and_modules.mjs
node tests/integration/full_workflow.mjs
```
