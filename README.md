# NitiSheba (নীতিসেবা)

A bilingual tenant–landlord rights, property, rental-agreement and dispute-resolution portal for Bangladesh.

## Technology

- Frontend: React 19, TypeScript, Vite and Tailwind CSS
- Backend: Node.js, Express and TypeScript
- Database: SQLite (`node:sqlite`)
- File uploads: private local storage

## Requirements

- Node.js 24 LTS recommended (Node.js 22.13+ with `node:sqlite` may also work)
- npm 10+

## Quick start (Windows, macOS and Linux)

1. Extract this folder.
2. Open a terminal in the project folder.
3. Install packages:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env` and set a strong `ADMIN_PASSCODE` (recommended before first run).
5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000

The SQLite database is created automatically in `data/` on first start. Uploaded files are stored under `storage/private/`. These folders are intentionally excluded from the source ZIP and Git so personal data and uploads are not overwritten or published.

## Production build

```bash
npm install
npm run build
npm start
```

The production server serves the built frontend and API on port 3000 by default. Set `PORT` in `.env` to change it.

## Useful commands

- `npm run dev` — start the development server
- `npm run lint` — TypeScript check
- `npm run build` — create the production frontend build
- `npm start` — run the production server
- `npm run clean` — remove generated build and coverage output

## Main user flows

- Tenant and landlord registration/login
- Landlord property listings with photo gallery and contact information
- Tenant rental requests; landlord acceptance or rejection
- Dual-confirmed rental agreements and PDF recordkeeping
- Rent records, disputes, mediation, messaging and notifications
- Admin governance and user management

## Data and security notes

- Never commit `.env`, `data/`, or uploaded files from `storage/`.
- Back up `data/nitisheba.db` and `storage/private/` together before upgrades.
- Do not delete the database or storage folders when updating application source files.
- Agreement PDFs are recordkeeping documents and do not replace legal advice or statutory registration where applicable.


## Quick Start (Windows)

Open this folder in VS Code. The `package.json` file is in this folder (not in a nested subfolder).

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

Before production, configure a strong `ADMIN_PASSCODE`, Resend email delivery and Twilio SMS delivery in `.env`. See `docs/VERIFICATION_SETUP.md` for the complete verification configuration and administrator review workflow.

**Keep private runtime data:** do not delete or replace your existing `data/`, `storage/`, or `.env` when applying source updates. Never publish the private storage folder.
