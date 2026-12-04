# Local Setup

1. Install Node.js 24 LTS and npm.
2. Run `npm install` from the project root.
3. Copy `.env.example` to `.env`; set a strong `ADMIN_PASSCODE`.
4. Run `npm run dev` and open `http://localhost:3000`.
5. For production, run `npm run build`, then `npm start`.

SQLite is initialized automatically in `data/nitisheba.db`. Private uploads are written to `storage/private/`. Back up both before upgrades. Do not replace or delete these runtime folders when applying source updates.

Windows PowerShell, Command Prompt, Git Bash, macOS and Linux use the same npm commands.
