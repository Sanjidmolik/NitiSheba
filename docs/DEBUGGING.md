# Debugging Guide & Common Issues — NitiSheba (নীতিসেবা)

## 1. Common Issues & Resolutions

### Issue 1: `node:sqlite` Experimental Warning or Missing Database Directory
- **Symptom**: Warning in server logs or `ENOENT` when opening `data/nitisheba.db`.
- **Cause**: `data/` directory does not exist before `DatabaseSync` opens the SQLite file.
- **Fix**: `server/common/db.ts` executes `fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })` prior to instantiating `DatabaseSync`.

### Issue 2: Evidence Upload Fails with `400 Bad Request`
- **Symptom**: Uploading an attachment in Dispute Detail returns a validation error.
- **Cause**: File exceeds `5 MB` limit or MIME type is not one of `application/pdf`, `image/png`, `image/jpeg`, `image/webp`.
- **Fix**: Verify file extension and MIME type in `server/common/storage.ts` and ensure the frontend sends `FormData` with field name `file`.

### Issue 3: `403 Forbidden` on Agreement Confirmation or Payment Verification
- **Symptom**: User clicks Confirm Agreement or Verify Payment and gets `403`.
- **Cause**: Only the linked `tenant_id` can perform tenant confirmation, and only the linked `landlord_id` (or `admin`) can verify rent payments.
- **Fix**: Check active logged-in user role and confirm the user matches the `tenant_id` or `landlord_id` on the agreement record.

### Issue 4: Admin Login Blocked on Fresh Deployment
- **Symptom**: Operator tries to sign in as Admin before `ADMIN_PASSCODE` is set in `.env`.
- **Cause**: For security, NitiSheba never seeds a hardcoded Admin password.
- **Fix**: Set `ADMIN_PASSCODE` in environment secrets, OR use the inline **Claim Admin Access** one-time setup form inside the Sign-In modal when `bootstrap-status` reports `needsClaim: true`.

### Issue 5: Bangla Characters in `jsPDF` Exports
- **Note**: Standard built-in PDF fonts (`Helvetica`/`Times`) in `jsPDF` support ASCII/Latin scripts reliably without multi-megabyte font bundles. Therefore, NitiSheba's downloadable PDF generators format structured legal documents in crisp English with official serial numbers, while providing a native browser **Print / Save as PDF** option for full Unicode Bangla views.

### Issue 6: Port 3000 Already in Use
- **Fix**: Ensure only one `tsx server.ts` process is running; restart via `npm run dev`.
