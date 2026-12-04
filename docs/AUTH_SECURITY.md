# NitiSheba — Authentication & Security Architecture

## 1. Authentication & Password Security
- **Password Hashing**: `crypto.scryptSync` with per-user 16-byte random salt (`salt:hash`) and `crypto.timingSafeEqual` verification (`server/common/db.ts`). No plaintext passwords are ever stored.
- **Bearer Sessions**: Login, registration, email verification, and password reset generate 256-bit random tokens hashed with SHA-256 before persistence in `sessions` (`expires_at` 7 days). Tokens reside strictly in JS memory (`src/lib/api.ts`), never `localStorage` or `sessionStorage`.
- **Admin Bootstrap Protection**: Zero hardcoded admin passwords exist in source code or seed scripts. Administrators use `ADMIN_PASSCODE` or claim access once via `/api/auth/claim-admin`. Public `/api/auth/register` rejects `role === 'admin'` with `403`.

## 2. Authorization & Object-Level Permissions
- Every protected route requires `authenticateBearer` and verifies `req.user.is_active === 1`.
- **Role Guards (`requireRole`)**: Enforces `landlord`, `tenant`, `mediator`, and `admin` boundaries on every endpoint. Never trusts role claims from request payloads.
- **Object-Level Isolation**:
  - Properties: Only owning `landlord_id` or `admin` can edit/delete; deletion blocked (`409`) when agreements exist.
  - Agreements & Payments: Accessible only to the agreement's `landlord_id`, `tenant_id`, or `admin`.
  - Disputes, Evidence, Mediation & Messages: `getAuthorizedDispute` and `isConversationMember` strictly verify `filed_by`, `respondent_id`, assigned `mediator_id`, or `admin`, returning `403` to outsiders.

## 3. Input, File, Rate-Limit & Transport Protections
- **SQL Injection Protection**: 100% parameterized `node:sqlite` queries (`?` placeholders).
- **XSS & Header Hardening**: React JSX auto-escaping (zero `dangerouslySetInnerHTML`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `app.disable('x-powered-by')`.
- **CSRF Mitigation**: Authentication uses explicit `Authorization: Bearer` headers rather than ambient cookies, preventing cross-site request forgery.
- **File Upload Validation & Private Storage**: `multer` enforces strict MIME allowlists (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`) and size caps (`5 MB` evidence/attachments, `2 MB` avatars). Files are saved with randomized UUID names under `storage/` outside static web roots and streamed via `resolveConfinedFile()` (`path.resolve` prefix check).
- **Rate Limiting & Safe Errors**: `createRateLimiter` protects login, registration, admin auth, and password reset routes (`429 Retry-After`). Global error middleware suppresses internal stack traces from JSON responses.
- **Audit Logging**: All account, property, agreement, payment, dispute, settlement, and admin governance mutations record actor ID, action, entity, and timestamp in `audit_logs`.

## 4. Complete User Verification
- Email OTP codes are stored as SHA-256 hashes, expire after 10 minutes, and allow at most five attempts. Configure `RESEND_API_KEY` and `VERIFICATION_EMAIL_FROM` for live delivery. In non-production development only, the API returns a preview code.
- Phone OTP codes are stored as hashes, expire after 5 minutes, and allow at most five attempts. Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` for live SMS. Development preview codes are never returned in production.
- Identity, landlord/property authorization, and mediator credential applications accept PDF/JPG/PNG/WEBP documents up to 5 MB. Documents are stored under private storage, never in public static assets.
- Only administrators can list applications, view private documents, and approve/reject. Rejection requires a reason. Every submission and review is audit-logged and the applicant receives an in-app notification.
- Mediator verification cannot be granted from the legacy mediator action unless an approved credential-document application exists.
- NitiSheba document review is an internal platform review; it does not query or certify records against a government NID database. The platform must not claim government identity verification without an authorized integration.
