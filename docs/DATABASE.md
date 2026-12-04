# NitiSheba — Database Design & Entity-Relationship Architecture

## 1. Engine & Integrity Notes
NitiSheba runs in the AI Studio Node.js runtime using built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON` and `WAL` journal mode enabled (`data/nitisheba.db`). The schema implements 15 core domain entities plus `sessions` and `platform_settings`, designed to map cleanly to PostgreSQL/Django ORM models when deployed externally.

---

## 2. Entity-Relationship Diagram (ER Diagram)

```text
+-------------------+       1:1       +---------------------+
| users             |---------------->| user_profiles       |
+-------------------+                 +---------------------+
| PK id             |       1:1       | PK id               |
| email (UNIQUE)    |--------+------->| FK user_id (UNIQUE) |
| role              |        |        | avatar_filename     |
| is_active         |        |        | email_verified      |
+-------------------+        |        +---------------------+
   |   |   |                 |
   |   |   +-----------------+---- 1:1 ---> [mediators] (user_id, verified_by)
   |   |
   |   +---- 1:N ----> [properties] (landlord_id)
   |                        | 1:N
   |                        v
   +---- 1:N --------> [agreements] (property_id, landlord_id, tenant_id, parent_agreement_id)
   |                        |
   |                        +---- 1:N ----> [payments] (agreement_id, recorded_by, verified_by)
   |                        |
   |                        +---- 1:N ----> [disputes] (agreement_id, filed_by, respondent_id, mediator_id)
   |                                            |
   |                                            +---- 1:N ----> [dispute_evidence] (dispute_id, uploaded_by)
   |                                            +---- 1:N ----> [mediation_sessions] (dispute_id, mediator_id)
   |                                            +---- 1:1 ----> [settlements] (dispute_id, mediator_id)
   |                                            +---- 1:1 ----> [conversations] (dispute_id, agreement_id, participant_one_id, participant_two_id, mediator_id)
   |                                                                | 1:N
   +---- 1:N --------------------------------------------------> [messages] (conversation_id, dispute_id, sender_id)
   |
   +---- 1:N ----> [notifications] (user_id)
   +---- 1:N ----> [audit_logs] (actor_id)
   +---- 1:N ----> [sessions] (user_id)

Standalone Tables:
- [legal_articles] (Guides, FAQs, Notice Templates; article_type, category, source_name, effective_date)
- [platform_settings] (setting_key PK, setting_value)
```

---

## 3. Core Entities (15+ Tables)

| # | Table | Primary Key | Key Foreign Keys & Constraints | Purpose |
|---|---|---|---|---|
| 1 | `users` | `id` | `email UNIQUE`, `role IN ('tenant','landlord','mediator','admin')` | Core identity & role assignment |
| 2 | `user_profiles` | `id` | `user_id UNIQUE FK -> users` | Address, city, occupation, avatar, email verification, password reset tokens |
| 3 | `mediators` | `id` | `user_id UNIQUE FK -> users`, `verified_by FK -> users` | Bar/panel credentials & verification workflow |
| 4 | `properties` | `id` | `landlord_id FK -> users` | Residential/commercial listings, rooms, floor area, rent & deposit |
| 5 | `agreements` | `id` | `property_id FK`, `landlord_id FK`, `tenant_id FK`, `parent_agreement_id FK` | Dual-confirmed lease contracts & renewal chain |
| 6 | `payments` | `id` | `agreement_id FK`, `recorded_by FK`, `verified_by FK` | Ledger-only rent & utility payment records |
| 7 | `disputes` | `id` | `agreement_id FK`, `filed_by FK`, `respondent_id FK`, `mediator_id FK` | 9-category dispute registry |
| 8 | `dispute_evidence` | `id` | `dispute_id FK`, `uploaded_by FK` | Private evidence file metadata mapped to confined disk files |
| 9 | `mediation_sessions` | `id` | `dispute_id FK`, `mediator_id FK` | Online video/audio/written mediation sessions & notes |
| 10 | `conversations` | `id` | `dispute_id FK`, `agreement_id FK`, `participant_one_id FK`, `participant_two_id FK`, `mediator_id FK` | Direct & case messaging channels |
| 11 | `messages` | `id` | `conversation_id FK`, `dispute_id FK`, `sender_id FK` | Timestamped thread messages, attachments, and `is_read` flags |
| 12 | `settlements` | `id` | `dispute_id UNIQUE FK`, `mediator_id FK` | Settlement proposals & dual acceptance (`tenant_accepted`, `landlord_accepted`) |
| 13 | `notifications` | `id` | `user_id FK -> users` | Bilingual in-app alerts & rent due reminders |
| 14 | `legal_articles` | `id` | `slug UNIQUE`, `article_type IN ('guide','faq','template')` | Bilingual Bangladesh tenancy rights, FAQs, and templates |
| 15 | `audit_logs` | `id` | `actor_id FK -> users` | Immutable governance trail for admin oversight |
| 16 | `sessions` | `token_hash` | `user_id FK -> users` | SHA-256 hashed Bearer session store |
| 17 | `platform_settings` | `setting_key` | — | Configurable governance defaults (default notice days, platform name, etc.) |
