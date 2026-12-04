# NitiSheba Complete Verification Setup

## Included verification flows

- Email ownership: 6-digit OTP, SHA-256 hash at rest, 10-minute expiry, maximum five attempts.
- Phone ownership: Bangladesh mobile number OTP, SHA-256 hash at rest, 5-minute expiry, maximum five attempts.
- Identity review: NID number and supporting document submitted privately for administrator review.
- Landlord review: property ownership or authorization document submitted privately for administrator review.
- Mediator review: professional credential submitted privately for administrator review.
- Admin queue: private document download, approve/reject, required rejection reason, audit log and in-app applicant notification.
- Verified landlord indicator is displayed in property details only after an administrator approves the landlord application.

## Development mode

1. Copy `.env.example` to `.env`.
2. Set a strong `ADMIN_PASSCODE` before first administrator setup.
3. Run `npm install` and `npm run dev`.
4. In non-production development mode, OTP endpoints return a preview code in the API response so the flow can be tested without external services.

## Live email delivery

Configure these variables in `.env`:

```env
RESEND_API_KEY=re_...
VERIFICATION_EMAIL_FROM=NitiSheba <no-reply@your-verified-domain.com>
```

Verify the sending domain/address with Resend. In production, email OTP requests fail closed with HTTP 503 if delivery is not configured or the provider rejects the request. No OTP is returned to the browser in production.

## Live SMS delivery

Configure Twilio Programmable Messaging:

```env
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1...
```

The user's profile phone number must be a Bangladesh number in `01XXXXXXXXX` or `+8801XXXXXXXXX` format. In production, SMS OTP requests fail closed if Twilio is not configured or rejects the message. No OTP is returned to the browser in production.

## Admin review workflow

1. Sign in using the administrator account.
2. Open the Admin panel and locate **Identity & Document Verification**.
3. Download each private document to inspect it.
4. Approve a valid application, or enter a clear rejection reason and reject it.
5. The applicant receives an in-app notification and sees the updated status in Profile Settings.

## Privacy and legal limitations

- Uploaded files are stored under `storage/private/verification`, outside public static assets. Do not move this folder into `public/` or expose it through static hosting.
- The admin-only document endpoint requires an authenticated administrator session.
- NID values are masked in the database after submission; the original supporting document remains private for administrator review.
- NitiSheba's document review is an internal platform review. It is not an automated Bangladesh Election Commission/NID database lookup and must not be represented as government identity verification.
- Restrict access to the server, database and private storage. Back them up securely and define a retention/deletion policy before production launch.
