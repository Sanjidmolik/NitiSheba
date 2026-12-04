# Product Requirements Document (PRD) — NitiSheba (নীতিসেবা)

## 1. Document Control

| Field | Value |
| :--- | :--- |
| **Product Name** | NitiSheba (নীতিসেবা) |
| **Subtitle** | An Ethical Legal & Commercial Tenant-Landlord Rights and Dispute Resolution Portal |
| **Target Region** | Bangladesh (Residential & Commercial Tenancies) |
| **Languages** | English (`en`) and Bangla (`bn`) |
| **Version** | 1.0.0 |
| **Status** | Active Implementation Baseline |

---

## 2. Problem Statement & Vision

### 2.1 Market Context in Bangladesh
Residential and commercial renting across Dhaka, Chattogram, Sylhet, and other urban centers in Bangladesh frequently relies on informal verbal promises, handwritten receipts, and fragmented paper agreements. Both tenants and landlords face recurring structural friction:

- **Tenant Pain Points**: Unexpected mid-term rent increases, withheld security deposits without itemized deduction records, sudden eviction notices without statutory notice periods, unresolved utility or repair responsibilities, and missing payment receipts.
- **Landlord Pain Points**: Delayed or unpaid monthly rent, unrecorded property damage, unauthorized subletting, breach of commercial/residential use clauses, and lack of centralized tenant payment ledgers.
- **Systemic Gaps**: Legal awareness (including principles under the Premises Rent Control Act, 1991 and Bangladesh contract norms) is scattered and hard to understand; communication history is lost in informal messaging; formal litigation is costly and slow.

### 2.2 Product Vision
NitiSheba provides a neutral, bilingual, structured digital portal that brings **legal education**, **standardized rental agreements**, **rent ledger tracking**, **evidence-backed dispute filing**, and **structured online mediation** into a single accountable system.

---

## 3. Target User Personas & Roles

| Role | Code | Core Responsibilities & Needs |
| :--- | :--- | :--- |
| **Tenant** | `tenant` | Browse bilingual legal rights, review and confirm digital rental agreements, record rent payments, download PDF receipts/agreements, submit disputes with evidence, communicate in cases, and accept mediated settlements. |
| **Landlord** | `landlord` | Register residential/commercial properties, draft standardized rental agreements with registered tenants, verify tenant-logged rent payments, file or respond to disputes, upload evidence, and review settlements. |
| **Mediator** | `mediator` | Apply with professional credentials, undergo Admin verification, review assigned dispute files and private evidence, facilitate structured two-party dialogue, and issue formal settlement proposals. |
| **Administrator** | `admin` | Govern platform integrity, verify or suspend mediators, assign verified mediators to escalated disputes, publish/update bilingual legal articles, manage user account status, and monitor case analytics. |

---

## 4. Core Product Modules & Functional Requirements

| Req ID | Module | Requirement Summary | Priority |
| :--- | :--- | :--- | :--- |
| **FR-01** | Authentication & RBAC | Secure registration, login, logout, profile management, and strict server-side role-based access control across 4 roles. | P0 |
| **FR-02** | Bilingual Interface | Real-time English / Bangla UI switching across navigation, dashboards, forms, legal articles, and notifications. | P0 |
| **FR-03** | Know Your Rights | Searchable, categorized bilingual knowledge base covering security deposits, rent increases, eviction rules, repairs, utilities, commercial leases, and notice templates. | P0 |
| **FR-04** | Property Registry | Landlords create and manage residential/commercial properties (division, district, area, floor area, base rent, status). | P0 |
| **FR-05** | Rental Agreements | Guided residential/commercial agreement builder with dual-party confirmation workflow (`draft` -> `pending_tenant` -> `active`) and downloadable PDF export. | P0 |
| **FR-06** | Rent Ledger & Receipts | Monthly rent payment logging (`YYYY-MM`), landlord verification workflow, payment status tracking, and downloadable PDF rent receipts. | P0 |
| **FR-07** | Dispute Management | Category-tagged dispute submission, respondent notification, private evidence file uploads (PDF/images), timestamped case timeline, and PDF dispute summary export. | P0 |
| **FR-08** | Online Mediation | Admin assignment of verified mediators, three-party messaging thread, formal settlement term drafting, dual-party acceptance, and PDF settlement certificate export. | P0 |
| **FR-09** | Notifications | Role-scoped activity notifications for agreement invites, payment logs, dispute filings, case messages, and mediator assignments. | P1 |
| **FR-10** | Admin Governance | Mediator verification queue, dispute-to-mediator assignment console, legal knowledge CMS, user activation controls, and platform reporting. | P0 |

---

## 5. Non-Functional Requirements

1. **Security & Privacy**: No client-side-only access checks; every API route validates session identity and record ownership on the server. Private dispute evidence is never served from public static directories.
2. **Auditability**: Agreements, payments, dispute messages, and settlements preserve immutable timestamps and actor references.
3. **Accessibility & Responsiveness**: Full desktop (`1440px`), tablet, and mobile responsiveness with WCAG AA contrast (`>= 4.5:1`), clear focus rings, and readable Bangla (`Noto Sans Bengali`) and English (`Plus Jakarta Sans`) typography.
4. **Neutrality**: Platform copy, workflows, and mediator tools enforce strict procedural neutrality between tenants and landlords.
5. **Initial Scope Boundaries**: Initial release records rent payments and generates receipts without processing live financial gateway transactions (bKash/Nagad/SSLCommerz live checkout is planned for Phase 2); legal articles provide informational guidance and do not replace licensed legal counsel.

---

## 6. Success Metrics

- Dual-party agreement confirmation completion rate.
- Percentage of rent records verified with downloadable receipts.
- Median time from dispute submission to mediator assignment and settlement acceptance.
- Zero unauthorized cross-tenant or cross-case data exposure in API permission checks.
