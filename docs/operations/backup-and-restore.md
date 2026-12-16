# Backup and restore

A backup holds the whole database (accounts, access, content, audit log), every uploaded file, and the app's auth secret. Everything in it is encrypted.

## Once: choose a passphrase

1. Make up a long passphrase, at least 16 characters. Your password manager can generate one.
2. Save it **in your password manager first**. Without it a backup cannot be opened, by anyone.
3. Put it in `.env` as `AIPOS_BACKUP_PASSPHRASE`. Never put it in chat or Git.

## Make a backup

Stop AIPOS first if the database is the local one (no `DATABASE_URL`). A database on Supabase can be backed up while in use.

```powershell
npm run backup
```

It writes a folder under `.data/backups`, or under `AIPOS_BACKUP_DIR` if set. Before it reports success it restores the backup into a throwaway database in memory, compares every row and checks every file. A folder ending in `.unfinished` is not a backup.

**Copy the folder to another disk or account.** A backup on the same disk is lost with the disk.

Warnings list files that were missing or damaged in storage. The rest is still backed up.

To prove an old backup still works, which changes nothing:

```powershell
npm run backup:verify -- --from "D:\backups\aipos-2026-12-16T10-00-00-1a2b3c4d"
```

## Restore

A restore only writes into an **empty** database. It never overwrites, so it cannot make things worse.

1. Stop AIPOS.
2. Use the same version of AIPOS that made the backup. The command stops if it differs. Update afterwards.
3. Make room:
   - **This computer:** rename the `.data` folder, for example to `.data-old`. Do not delete it.
   - **Supabase or another server:** create a new, empty database and set `DATABASE_URL` to it. Set `BETTER_AUTH_SECRET` to the original value.
4. Set `AIPOS_BACKUP_PASSPHRASE` in `.env` and run:

```powershell
npm run backup:restore -- --from "D:\backups\aipos-2026-12-16T10-00-00-1a2b3c4d"
```

5. Start AIPOS. Everyone signs in again with their usual password and authenticator app.
6. Open a project, check the latest changes are there, and download one file.

If it stops halfway, the database is still empty. Fix the cause and run it again.

## Unfinished uploads

Uploads that were never finished leave files nothing points to. This lists those older than a day and changes nothing:

```powershell
npm run files:unlisted
```

There is no delete command on purpose. After an older backup is restored, files added since then look just the same, and deleting them could not be undone. If space runs short, check a file first, then remove it by hand from `.data/files` or the Supabase dashboard.

## Limits

- Nothing runs by itself yet. Make a backup before every update and after important work, until scheduled jobs exist (Stage 2).
- Old backups are never deleted automatically.
- Every backup copies every file again.
- The whole database is held in memory while backing up, which suits up to a few hundred MB.
