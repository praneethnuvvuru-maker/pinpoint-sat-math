# Pinpoint SAT Math

SAT Math diagnostic, personalized review, practice scheduling and checkout previews.

[Live site](https://pinpoint-sat-math.ribbedbarracuda128.chatgpt.site)

## Local development

Use Node.js 24 and Bash. No npm packages are required.

```sh
npm run build
npm run validate
node scripts/test.mjs
node scripts/course-test.mjs
npm run dev -- --port 5173
```

Open http://localhost:5173. Rebuild and restart after editing source files. The development server uses an in-memory SQLite database.

## Project layout

- `web/` contains the user interface and practice logic.
- `worker/` handles account synchronization, sharing and interest votes.
- `supabase/` contains SQL for accounts and reviews.
- `scripts/` contains build, development and test utilities.

The published build locks paid features and displays disabled payment previews. No payment gateway is connected. The production deployment uses a D1 binding named DB and external configuration for SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PREVIEW_OWNER and REPORT_SERVICE_KEY. Keep credentials out of version control. The parent report service is a separate project.

Source snapshot from Sites commit `ae86518dbe71d8d07dd877042070f82c13921906`.
