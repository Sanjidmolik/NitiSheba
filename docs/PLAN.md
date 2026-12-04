# Development Roadmap & Milestones — NitiSheba (নীতিসেবা)

## 1. Controlled 9-Phase Engineering Roadmap

| Phase | Milestone | Implemented Deliverables | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Project Foundation** | Modular `/server/`, `/src/`, `/docs/`, `/tests/` directory hierarchy; all 15 Markdown specification documents; `.env.example`; `node:sqlite` database initialization (`PRAGMA foreign_keys = ON`); verified boot on port `3000`. | **Complete** |
| **Phase 2** | **UI/UX & Design System** | Civic Editorial design tokens (`DESIGN.md`); `Plus Jakarta Sans` + `Noto Sans Bengali` + `IBM Plex Mono` typography; bilingual `en`/`bn` dictionaries; 3-zone public navigation (`Home`, `Legal Rights`, `About`, `Contact`); responsive `WorkspaceLayout` and reusable `ConfirmDialog`. | **Complete** |
| **Phase 3** | **Authentication & RBAC** | Public registration (`tenant`, `landlord`, `mediator`), Admin first-run claim/passcode sign-in, `scrypt` password hashing, SHA-256 Bearer sessions, email verification, 30-minute password reset, rate limiting, role-scoped workspaces, and `user_profiles` + avatar vault. | **Complete** |
| **Phase 4** | **Core Management** | Landlord Property Registry (`residential` / `commercial`, search/filter/sort/pagination, agreement-linked delete guard), Dual-Party Rental Agreements (draft, confirm, renew, terminate), Rent Ledger & Verification (`recorded` -> `verified`, outstanding dues), and `jsPDF` Agreement & Receipt exports. | **Complete** |
| **Phase 5** | **Legal & Dispute Management** | Bilingual Legal Knowledge Base & Admin CMS (`legal_articles`), categorized Dispute Intake (`9` categories), status lifecycle tracking, private evidence vault (`storage/private/`, MIME & 5 MB checks, confined downloads), and PDF case summaries. | **Complete** |
| **Phase 6** | **Mediation & Communication** | Verified Mediator workspace, online mediation session scheduling (`online_video` / `audio_conference` / `written_review`), settlement proposal & dual Tenant+Landlord acceptance auto-resolving disputes, Settlement PDF certificates, 1:1 & 3-party messaging, and rent due notifications. | **Complete** |
| **Phase 7** | **Administration & Governance** | Admin governance console (`AdminGovernanceView`), user activation/suspension with confirmation dialogs, mediator verification workflow, neutral mediator assignment, Legal CMS management, live data distribution charts, `platform_settings`, and paginated `audit_logs`. | **Complete** |
| **Phase 8** | **Integration & Testing** | Full API wiring across all 13 frontend modules; automated integration, security, PDF/i18n verification suites (`/tests/integration/`, `/tests/security/`, `/tests/frontend/`); `PRAGMA foreign_key_check` & RBAC isolation checks; `tsc --noEmit` + `vite build`. | **Complete** |
| **Phase 9** | **Deployment Preparation** | Production build script (`npm run build`), production Express start (`npm run start`), security header & global error middleware, `.env.example` secret hygiene, and complete deployment documentation (`SETUP.md`, `INTEGRATIONS.md`, `AUTH_SECURITY.md`). | **Complete** |

---

## 2. Post-MVP Future Enhancements

1. **Managed Cloud Database & Storage**: Adapter swap to Supabase PostgreSQL and private Supabase Storage buckets with backend-signed URLs.
2. **External Transactional Email & SMS**: Automated SMTP/SMS alerts for monthly rent due reminders and mediation hearing schedules.
3. **Bangladesh Payment Gateways**: Optional integration with bKash, Nagad, or SSLCommerz for direct digital rent settlement.
4. **Verified e-KYC**: Automated National ID (NID) verification for landlords, tenants, and mediators.
