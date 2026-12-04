NitiSheba - Bilingual Rental Agreement PDF Update

This is a small, targeted patch for the existing project. It changes only:
- src/lib/pdf.ts (the rental agreement PDF layout and renderer)
- public/fonts/NotoSansBengali-Regular.ttf (bundled Bengali font)
- package.json and package-lock.json (html2canvas dependency)

It does NOT change the rental request, agreement creation, approval/confirmation,
renewal, termination, database, authentication, or email verification workflows.

INSTALLATION (Windows / VS Code)
1. Stop the frontend/backend development server (Ctrl+C in its terminal).
2. Make a backup copy of these existing files/folders:
   - src/lib/pdf.ts
   - package.json
   - package-lock.json
   - public/fonts/ (if it already exists)
3. Extract this ZIP into the root folder of your existing NitiSheba project.
   Allow the four paths in the ZIP to merge/replace the matching files.
   Do not replace the whole src, server, data, storage, or .env folders.
4. In the project terminal run:
      npm install
5. Start NitiSheba as usual and open an existing rental agreement.
6. Click Download PDF to test the new bilingual A4 agreement.

NOTES
- The PDF is rendered through the browser so Bengali glyph shaping works correctly.
- The document includes signature and witness spaces, but digital portal confirmation
  is shown separately and is not represented as a handwritten signature.
- This is a private agreement template, not a government-issued form or legal opinion.
  Parties should check applicable legal, stamp-duty and registration requirements.
