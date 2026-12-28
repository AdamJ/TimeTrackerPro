# Self-Hosting on a Mac

Run Timetraked and its data on your own Mac (written for an M1 Mac mini) in Docker, and reach it from your other devices over Tailscale. Everything is in [`self-host/`](../self-host).

```text
iPhone, laptop ──Tailscale, HTTPS──> Mac ──> web (nginx) ──> the app
                                                         ├──> auth      (accounts)
                                                         ├──> rest      (REST API) ──> db (Postgres)
                                                         └──> functions (optional, AI reports)
```

This is Supabase's own software, cut down to what the app uses: Postgres, Auth, and the REST API. Studio, Realtime, Storage, and the log services are left out, and nginx does the job of Supabase's API gateway. The app and its API share one address, and only devices on your tailnet can open it. Together the containers use well under 1 GB of memory.

If you don't need accounts or AI reports, the single-user [SQL backend](SQL_BACKEND.md) is another way to keep data on your own database. It can't take over a hosted Supabase account's data, though.

## What you need

- Docker Desktop, set to start when you log in
- Tailscale on the Mac and on every device that will use the app, all in the same tailnet
- In the Tailscale admin console, on the DNS page: MagicDNS and HTTPS Certificates turned on
- In the Mac's System Settings, under Energy: no automatic sleep, and start up again after a power failure

Docker Desktop and the Tailscale app start only after someone logs in to the Mac. With FileVault on, that means typing the password after every restart.

## Set up

Find the Mac's full name in the Tailscale app or admin console. It looks like `mac-mini.tail1234.ts.net`.

```bash
git clone https://github.com/AdamJ/TimeTrackerPro.git
cd TimeTrackerPro/self-host
./manage.sh setup mac-mini.tail1234.ts.net
docker compose up -d --build
docker compose ps
```

`setup` writes `self-host/.env` with new secrets. Keep a copy of that file in your password manager. The first start downloads the images and creates the tables, so give it a few minutes. When `docker compose ps` lists `db`, `auth`, and `web` as healthy, turn on HTTPS:

```bash
tailscale serve --bg 8090
tailscale serve status
```

If the shell can't find `tailscale`, use `/Applications/Tailscale.app/Contents/MacOS/Tailscale`. Use `serve`, never `funnel`: `funnel` would put the app on the public internet.

Then either move your data over (next section) or start empty:

```bash
./manage.sh add-user you@example.com
```

Always open the app at its `https://…ts.net` address, also on the Mac itself. `http://localhost:8090` shows the app, but signing in doesn't work there.

On an iPhone, turn on Tailscale, open the address in Safari, and choose Share → Add to Home Screen. The Home Screen app you already have belongs to the old address, so remove it once the new one works.

## Move your data from hosted Supabase

This copies your account (same password) and everything in it. It only reads from the hosted project.

1. In the app on every device, check that it says **All changes saved**, then close it.
2. In the Supabase dashboard, press **Connect** and copy the **Session pooler** connection string. Put your database password in it. If the password has symbols such as `@` or `/`, they have to be percent-encoded.
3. Run this and paste the string when asked:

   ```bash
   ./manage.sh import-hosted
   ```

4. Compare the counts it prints with the hosted project, then sign in at the new address.

From then on, use only the new address. The hosted app and this one don't sync, so time logged in one never reaches the other. Running `import-hosted` again replaces everything here, including anything logged since. Keep the hosted project for a few weeks as a way back.

The copy is also saved in `self-host/backups/`. It holds your password hash and client details, as every backup does.

### The Mac and iOS apps

The packaged apps have the hosted address built in and keep using it. To use one with this server, it has to be built with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `self-host/.env`, and with your address added to `connect-src` in `src-tauri/tauri.conf.json`. Self-updates would replace that build with the hosted one. Installing the web app from the browser avoids all of this.

## AI reports (optional)

Writing the Weekly Report goes through Gemini, so that week's tasks and notes leave your Mac when you use it. To turn it on, edit `self-host/.env`:

```bash
GEMINI_API_KEY=your_key
COMPOSE_PROFILES=ai
```

Then run `docker compose up -d`. This adds one more container and a download of about 1 GB.

## Backups

The `backup` container keeps one file per day in `self-host/backups/`, refreshes today's file every hour, and deletes daily files after 30 days (`BACKUP_DAYS`). Check now and then that it works:

```bash
docker compose logs --tail 5 backup
```

These files are on the same disk as the database. Include the folder in Time Machine, or copy it to another machine, along with `.env`.

| To do | Run |
| --- | --- |
| Save a backup now | `./manage.sh backup` |
| Go back to a backup | `./manage.sh restore backups/timetraked-2027-01-15.sql.gz` |
| Move to another Mac | Set up there, then `restore` a backup copied from this one |

`restore` replaces everything, saves what was there first, and changes nothing if the file is damaged. Everyone signs in again afterwards. Close the app on every device before you start, so an open one can't save an older day over the restored one.

`docker compose down` keeps your data. `docker compose down -v` deletes the database.

## Updates

```bash
cd TimeTrackerPro/self-host
./manage.sh backup
git pull
docker compose up -d --build
```

This rebuilds the app and applies any new file in `supabase/migrations/`, each once. If one fails, the update stops there: see `docker compose logs schema`. The app may ask you to reload when it finds the new version.

The Supabase, nginx, and Node images are pinned in `compose.yaml` and `Dockerfile`. Move them up on purpose, to versions at least 30 days old, and take a backup first. A new major version of Postgres can't read the old one's files: back up, run `docker compose down -v`, change the version, start again, and restore.

## Accounts

Nobody can sign up from the app. There is no email server, so there are no reset emails either:

```bash
./manage.sh add-user someone@example.com
./manage.sh set-password someone@example.com
```

## Schema

A new database gets `supabase/schema.sql`, then the files in `supabase/migrations/` in order. Two things differ from running them all by hand:

- **`20260530_clients.sql` is skipped.** `schema.sql` already creates the same table and policies, so it would fail.
- **`self-host/db/planned-task-time.sql` is added.** `planned_tasks.time_entries` and `planned_tasks.time_spent` are in the hosted database, but no file in `supabase/` creates them, and board tasks can't be saved without them.

`db/apply-schema.sh` does this and records what it applied in `self_host.applied_files`. If a later change goes into both `schema.sql` and a new migration, write the migration so it can run twice (`IF NOT EXISTS`), or new installs will stop on it.

## When something is wrong

| What you see | What to check |
| --- | --- |
| The address doesn't open | Tailscale is on for both devices, and `tailscale serve status` lists port 8090 |
| The page opens, but signing in fails | `PUBLIC_URL` in `.env` is exactly the address you opened. After changing it, run `docker compose up -d --build` |
| A service isn't healthy | `docker compose logs <service>` |
| "AI service not configured" | The `ai` profile and `GEMINI_API_KEY` in `.env`, then `docker compose logs functions` |
