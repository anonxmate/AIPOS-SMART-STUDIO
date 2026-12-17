# Recovering a lost authenticator

Use this when someone who uses two-step sign-in has lost both their authenticator app and their backup codes. Try a backup code first: each works once and needs no operator.

There is deliberately no web page or API for this. It needs shell access to the server, so a stolen password or session cannot turn two-step sign-in off.

## Before you run it

1. **Confirm who is asking** through a channel an attacker is unlikely to control: in person, or a video call with someone who knows them. Do not rely on an email or chat message alone.
2. Note how you confirmed it; that goes in `--reason` and is kept in the audit log. Describe the check, not personal details (the reason also lands in shell history).
3. If the password may also be known to someone else, plan to change it at the same time: the reset does not change it.
4. Stop the app if the database is the local PGlite folder. It allows one process at a time; running the command while the app is up can fail or damage the data. With a Postgres `DATABASE_URL` the app can keep running.

## Run

```powershell
npm run auth:reset-mfa -- --email owner@example.com --reason "Phone lost; identity confirmed on a video call by <name>"
```

The command:

- removes the account's authenticator and backup codes;
- ends every signed-in session of that account;
- prints a one-time **re-enrolment code** (for example `K7QM-2XRP-H9TD`), shown only this once; the database keeps only its hash;
- writes `MFA_RESET_BY_OPERATOR` to the audit log with the operator's OS user name and the reason (never secrets or the code).

It uses `DATABASE_URL` when set, otherwise the local `.data/pglite` database.

## Afterwards

1. Start the app again if you stopped it.
2. Give the person the re-enrolment code **through the same channel you used to confirm who they are** (in person or on the video call). Never send it by email or chat: together with a stolen password it would be enough to take over the account.
3. They sign in with their password. Before they can see anything else they enter the code, scan a new QR code and confirm it. Whatever their role, they must replace the authenticator before using the studio.
4. They save the new backup codes somewhere safe and offline.
5. Check the audit log for `MFA_RESET_BY_OPERATOR`, then `MFA_REENROLMENT_COMPLETED`.

The code works for 24 hours and is cancelled after 5 wrong tries; each wrong try is logged as `MFA_REENROLMENT_CODE_REJECTED`. If it is lost, expires or is cancelled, run the command again: that issues a new code and the old one stops working. Many rejected tries on an account mean someone else may know its password: change it, then reset again. (Someone with the password can use up the 5 tries to cancel the code; that blocks recovery until the next reset but cannot take the account.)

## Why the code exists

Without it, anyone who knew the password could sign in after the reset and link **their own** authenticator before the real person did. With it, the password alone is not enough. First-time Owner setup is protected differently: it is only possible from the server itself, or with the setup token.

## Codes are off for now on the Owner's computer

The Owner asked on 16 December 2026 to leave two-step sign-in out while testing.

- `npm run dev` signs in with email and password alone. Only the computer running it can open the app.
- The password is the only lock: anyone who can use that computer and knows it can sign in.
- Nothing is changed in any account. `npm run dev:codes` brings the codes back and asks for a new sign-in.
- In production, or on a public address, codes are always on. Reset the Owner's authenticator (above) before the first deployment.
