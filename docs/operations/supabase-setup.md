# Setting up Supabase for testing

For the Product Owner. It takes about ten minutes and needs no payment details on the free plan. Keys go only into the local `.env` file, which Git ignores. Never put them in chat, screenshots, code or GitHub.

## 1. Create the project

1. Sign in at https://supabase.com and create a new project. Choose a region near your users.
2. Save the database password in your password manager.

## 2. Create the file bucket

1. Open **Storage** and choose **New bucket**.
2. Name it `aipos-files`. Leave it **private**.
3. If the form offers a file size limit, set it to 50 MB. AIPOS refuses bigger files, but this stops them being sent at all.

## 3. Put the settings in `.env`

Open `.env` in the project folder (copy `.env.example` if there is none) and fill in:

| Setting | Where to find it |
|---|---|
| `SUPABASE_URL` | The **Connect** dialog: the project URL, such as `https://abcd.supabase.co` |
| `SUPABASE_SECRET_KEY` | **Settings → API Keys**: the **secret** key, which starts with `sb_secret_` |

The secret key can read and change everything in the project. Only the AIPOS server uses it. If it is ever exposed, replace it on the same page.

## 4. Check it

```powershell
npm run storage:check
```

It sends one small file through every step the app uses, confirms strangers cannot read it, and removes it. It ends with `Storage check passed.` If it stops, the line starting with `FAILED` says why.

## What changes

- New uploads go to Supabase. Files already on this machine stay here and **cannot be downloaded while Supabase is on**, because AIPOS uses one storage at a time. Upload again anything you need, or clear `SUPABASE_URL` to go back.
- The limit is 50 MB per file, matching the free plan. On a paid plan, raise `AIPOS_MAX_UPLOAD_MB` and the limit in Supabase.

Moving the database to Supabase is a separate step and comes with the test deployment.
