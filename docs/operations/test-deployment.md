# Test deployment on Vercel and Supabase

**Status: prepared, never run.** Nothing here has been tried on a real Vercel or Supabase account. Each deployment needs the Owner's approval. Pushing to GitHub never deploys: `vercel.json` turns that off.

Keys go into Vercel's settings page or the local `.env`, never into chat, screenshots, code or GitHub.

## How it runs

- `npm run build:vercel` writes `.vercel/output`: the web files for Vercel's CDN, and one function that runs the same Express app as `server.ts` (`server/vercel.ts`).
- The function serves the page itself, because Vercel's CDN would send it without our security headers.
- A request may take at most 60 seconds.

## 1. Supabase

1. Finish `docs/operations/supabase-setup.md` first. `npm run storage:check` must pass.
2. Turn the **Data API** off in its settings. AIPOS does not use it. Every table also has row-level security with no policies, so nothing can be read if it is turned on again by mistake.
3. In **Connect**, copy the **transaction pooler** address (port 6543). If the password has special characters, percent-encode them.
4. In the database settings, download the server's root certificate.

## 2. Vercel

1. Create a project from this repository. Choose a function region near the Supabase region.
2. Check the plan: the free Hobby plan is meant for personal, non-commercial use.
3. Add these settings for the **Production** environment only, so a preview can never reach the same data:

| Setting | Value |
|---|---|
| `DATABASE_URL` | The transaction pooler address |
| `DATABASE_CA_CERT` | The whole text of the certificate file |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | As in `.env` |
| `BETTER_AUTH_URL` | The public address, such as `https://aipos-test.vercel.app` |
| `BETTER_AUTH_SECRET` | A new random text of at least 32 characters, not the local one. Keep it in the password manager: without it, saved authenticators stop working |
| `AIPOS_SETUP_TOKEN` | A random text, needed once to create the Owner |

Leave `TRUST_PROXY_HOPS` and `NODE_ENV` out; the Vercel build sets both. Leave AI provider keys out until spending is approved.

## 3. Deploy, only after the Owner approves

```powershell
npx vercel deploy --prod
```

The first start creates the tables. The database begins with DEMO data. To bring real data across, restore a backup into the empty database **before** the first start (`docs/operations/backup-and-restore.md`), and use the `BETTER_AUTH_SECRET` the backup came from.

## 4. Check from outside

1. `/api/health` answers, and the page opens on a direct address such as `/projects/x`.
2. Create the Owner with the setup token and link an authenticator. Then remove `AIPOS_SETUP_TOKEN` and deploy again.
3. Four wrong passwords within ten seconds: the fourth is refused with "too many requests". From a phone on mobile data, sign-in still works at that moment. This proves visitors are told apart.
4. Upload a file, download it, and confirm that its address does not open in a private window without signing in.
5. The page's reply has a `Content-Security-Policy` header.
6. The Data API refuses to list tables.

If a page says AIPOS could not start, the reason is in Vercel's function log.
