# First-time Render setup: storage, Google sign-in, and UptimeRobot

This guide configures the existing TrainTrace services without changing Render
from the Free plan. It assumes the Render services are named `traintrace-api` and
`traintrace-web`, as in `render.yaml`.

## What this setup changes

Render Free's local filesystem is temporary. Files can disappear when a service
restarts, redeploys, or spins down. The app therefore uses **Neon Postgres** for
records and **Neon Object Storage** for checkpoints, reports, plots, and other
artifacts. Render `/tmp` is only a working cache.

Local development still uses SQLite. A Render deployment is configured to refuse
startup if the hosted database or artifact storage is missing, rather than quietly
writing new data to temporary disk.

## Before you start: write down these two public URLs

Open Render and copy the public URL for each service. With the current Blueprint,
they should be:

```text
Frontend: https://traintrace-web.onrender.com
Backend:  https://traintrace-api.onrender.com
```

Use the URLs shown in your Render dashboard if they differ. Do not add a trailing
slash. The Google callback below uses the **frontend URL**, because the frontend
routes `/api/*` requests to the backend.

## 1. Create Neon Postgres and Object Storage

1. Sign in to [Neon](https://neon.tech/) and create a Free project. Choose a
   region supported by Neon Object Storage (Singapore is supported); if possible,
   keep it near the Render API service.
2. In **Connect**, copy the pooled PostgreSQL connection string for the `main`
   branch. Keep the full string private; it contains the database password.
3. Open the project's **Storage** connection tab and create a private bucket named
   `traintrace-artifacts` on the same branch.
4. Create or reveal a branch credential with both `storage:read` and
   `storage:write` scopes. Copy the S3 endpoint, region, access key ID, and secret
   access key. The secret is shown only once. Keep it private.
5. Do not paste database or storage secrets into chat, source code, GitHub, or the
   frontend service.

TrainTrace creates its Postgres tables automatically at startup. Neon Object
Storage is S3-compatible, so the backend can write and read checkpoint artifacts
without a separate Cloudflare account. See [Neon's Object Storage setup guide](https://neon.com/docs/storage/get-started).

## 3. Configure Google OAuth in Google Cloud Console

The current TrainTrace code requests only Google identity (`openid`, `email`, and
`profile`) to sign in. It does not need Drive, Gmail, or other Google APIs enabled.

### Create and configure the OAuth app

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a
   project, or select the project where your existing OAuth credentials live.
2. Open **Google Auth Platform**. Depending on the console layout, this may appear
   under **APIs & Services** as the OAuth consent screen.
3. In **Branding**, enter the app name `TrainTrace`, your user support email, and
   your developer contact email. Use an email address you can receive messages at.
4. In **Audience**, choose **External** if Google accounts outside your own
   organization must be able to sign in. For initial testing, keep the app in
   **Testing** and add your Google account under **Test users**. Internal is only
   for accounts in one Google Workspace organization.
5. In **Data Access**, keep only the basic identity scopes used by TrainTrace:
   `openid`, `email`, and `profile`. Do not add extra Google API scopes.
6. Open **Clients** and choose **Create client**. Select **Web application**.
7. Give the client a name such as `TrainTrace Render`.
8. Add this under **Authorized JavaScript origins**:

   ```text
   https://traintrace-web.onrender.com
   ```

9. Add this exact string under **Authorized redirect URIs**:

   ```text
   https://traintrace-web.onrender.com/api/v1/auth/google/callback
   ```

   The string must match exactly, including `https`, hostname, path, and the lack
   of a trailing slash. If your Render frontend URL is different, replace the
   hostname in both fields. Google rejects a mismatch.

10. Create the client. Copy its **Client ID** and **Client secret**. Keep the
    secret private; it belongs only in Render's backend environment.

For your own sign-in testing, Testing mode plus your test-user email is enough.
For wider public access, change the app to **In production** after you are ready.
Because TrainTrace requests only basic identity scopes, it does not request
sensitive Google data scopes; Google may still require brand verification for
public branding details. Check the status shown in Google Auth Platform.

Google requires the redirect URI in the request to exactly match the URI listed
on the web client. See Google's [web-server OAuth instructions](https://developers.google.com/identity/protocols/oauth2/web-server).

## 4. Add settings to the Render backend

Open **Render Dashboard → traintrace-api → Environment**. Add or update these
variables. Add them to the **backend service**, not the static frontend service.

| Variable | What to enter |
| --- | --- |
| `DATABASE_URL` | Neon pooled PostgreSQL URI copied in step 1 |
| `AWS_ENDPOINT_URL_S3` | Neon Object Storage S3 endpoint |
| `AWS_REGION` | Storage region copied from Neon |
| `AWS_ACCESS_KEY_ID` | Neon storage credential ID |
| `AWS_SECRET_ACCESS_KEY` | Neon storage secret; keep it private |
| `TRAINTRACE_OBJECT_BUCKET` | `traintrace-artifacts` |
| `TRAINTRACE_AUTH_ENABLED` | `1` |
| `TRAINTRACE_AUTH_SECRET` | A stable random secret; see below |
| `TRAINTRACE_FRONTEND_URL` | `https://traintrace-web.onrender.com` |
| `TRAINTRACE_COOKIE_SECURE` | `1` |
| `TRAINTRACE_CORS_ORIGINS` | `https://traintrace-web.onrender.com` |
| `GOOGLE_CLIENT_ID` | Google web client ID |
| `GOOGLE_CLIENT_SECRET` | Google web client secret |
| `GOOGLE_REDIRECT_URI` | `https://traintrace-web.onrender.com/api/v1/auth/google/callback` |

Generate a random authentication secret in your Mac Terminal:

```sh
openssl rand -hex 32
```

Copy the output directly into Render's `TRAINTRACE_AUTH_SECRET` field. Do not
regenerate it for each deploy. TrainTrace uses it to sign OAuth state; changing it
invalidates sign-in attempts already in progress. Keep it in Render only, not in
GitHub or frontend settings.

The non-secret values are also declared in `render.yaml`. If Render asks to sync
the Blueprint, preserve the values you entered for variables marked `sync: false`.
Those are intentionally supplied through the dashboard. Save the environment
changes. Render will restart or redeploy the API.

### Optional Kaggle setting

`TRAINTRACE_CALLBACK_URL` is separate from Google OAuth. It is the base address
used by the Kaggle runner to send training updates back to TrainTrace. If you use
Kaggle training, set it to:

```text
https://traintrace-api.onrender.com
```

It is not the Google redirect URI. If you only run local training, it can remain
unset.

## 5. Redeploy in the safe order

1. Create the Neon project and private storage bucket first.
2. Create the Google web client using the exact callback above.
3. Add the Neon database, storage, auth, and Google values to the Render **backend**.
4. Push/deploy the TrainTrace code containing the Postgres/Neon persistence support
   and `/health` endpoint. Render keeps the API on the Free plan; no disk upgrade is
   needed.
5. Wait for the backend deploy to finish. If it fails, read the first startup
   error in **Render → traintrace-api → Logs**. Missing database or storage settings
   are intentionally fatal so data is not silently written to temporary storage.
6. Open `https://traintrace-api.onrender.com/health`. It should respond with:

   ```json
   {"status":"ok","database":"connected"}
   ```

7. Open the frontend URL, sign in with Google, and confirm it returns to the
   TrainTrace dashboard. Then create a small run and confirm its metrics and
   checkpoint are listed.

### Google sign-in troubleshooting

- **`redirect_uri_mismatch`:** compare Render's `GOOGLE_REDIRECT_URI` character
  for character with the URI in Google Auth Platform → Clients. Use the frontend
  URL with `/api/v1/auth/google/callback`, not the backend hostname.
- **Google says the app is in testing:** add the account under Audience → Test
  users, or publish the OAuth app when ready for broader access.
- **Sign-in returns to login or stops working after a restart:** confirm
  `TRAINTRACE_AUTH_SECRET` is set and has not changed, `TRAINTRACE_FRONTEND_URL`
  is the frontend URL, and `TRAINTRACE_COOKIE_SECURE=1`.
- **Google button says OAuth is not configured:** confirm both client ID and
  client secret are set on `traintrace-api`, then redeploy that service.
- **You changed the Render domain:** update the JavaScript origin, Google
  redirect URI, `GOOGLE_REDIRECT_URI`, `TRAINTRACE_FRONTEND_URL`, and
  `TRAINTRACE_CORS_ORIGINS` to the new frontend URL.

## 6. Add UptimeRobot monitoring

UptimeRobot checks a URL; it does not connect directly to Neon. TrainTrace's
public `/health` endpoint makes a lightweight `SELECT 1` against the configured
database and returns 503 if that database cannot be reached. Therefore a
successful check verifies both the Render API and its database connection, and
the database query counts as real database activity.

1. Sign in to [UptimeRobot](https://uptimerobot.com/) and choose **Add New
   Monitor**.
2. Choose **HTTP(s)**.
3. Set a monitor name such as `TrainTrace API + database`.
4. Set the URL to:

   ```text
   https://traintrace-api.onrender.com/health
   ```

5. On the Free plan, choose its 5-minute interval. Add an email alert contact and
   save the monitor.
6. Confirm UptimeRobot reports the monitor as **Up**. A 503 means the API could
   not reach its database; check both Render logs and the Neon project status.

**What this does and does not do:** checks can keep the Render API awake, using
its runtime allowance. They also keep Neon compute active more often and use its
monthly compute allowance. Neon otherwise scales compute to zero while idle and
wakes on the next request, which may take longer.

UptimeRobot is monitoring, not backup. Keep a separate copy of important local
data before migration, and export important hosted records/artifacts periodically.

## 7. Move existing local data (optional)

The first hosted database is empty. It will not automatically contain older local
runs. If your Mac still has the old TrainTrace storage directory, preserve it and
run the migration command from the project root after configuring the destination
Postgres and Neon Object Storage credentials in your shell environment:

```sh
python backend/scripts/migrate_sqlite_to_cloud.py --storage-dir backend/storage
```

If your old storage directory is somewhere else, replace `backend/storage` with
that directory. The migration refuses to mix records into a non-empty destination
and leaves the source files in place. Do not run it against a Render service's
`/tmp` directory. A file already lost when Render restarted cannot be recovered
by this migration.

## Free-tier behavior and limits

- Render Free services spin down after 15 minutes without inbound traffic. Their
  filesystem is ephemeral, and Render can restart the service at any time.
- Neon Free has finite database compute, database storage, and Object Storage
  allowances. Review usage before keeping many large checkpoints.
- UptimeRobot is monitoring, not backup. Keep a separate copy of important
  experiments and model checkpoints.

## Provider references

- [Render Free services and ephemeral filesystems](https://render.com/docs/free)
- [Neon plans and free limits](https://neon.com/docs/introduction/plans)
- [Neon Object Storage setup](https://neon.com/docs/storage/get-started)
- [UptimeRobot monitoring intervals](https://help.uptimerobot.com/en/articles/11360876-what-is-a-monitoring-interval-in-uptimerobot)
- [Google web-server OAuth and exact redirect URI matching](https://developers.google.com/identity/protocols/oauth2/web-server)
