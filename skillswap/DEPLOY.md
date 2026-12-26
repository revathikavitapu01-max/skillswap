# Publish SkillSwap online — GitHub → Render + Vercel + MongoDB Atlas

Total time: about 20–30 minutes. Everything here is free tier.
Final result: a public link (like `https://skillswap.vercel.app`) that
anyone can open, create an account, match, chat and join sessions —
your laptop does not need to stay on.

| Piece | Service | Folder |
|---|---|---|
| Code | GitHub | whole repo |
| Backend (API) | Render | `backend/` |
| Frontend (website) | Vercel | `frontend/` |
| Database | MongoDB Atlas | — |

> **Never put secrets in git.** No `.env` file, no MongoDB password, no
> JWT secret in the repo. Secrets go only into the Render/Vercel
> dashboards. The included `.gitignore` already blocks `.env` files.

---

## Step 1 — Create the GitHub repo

1. Go to <https://github.com> and log in (create an account if needed).
2. Click **+** (top right) → **New repository**.
3. Repository name: `skillswap`
4. Keep it **Public** (or Private — Render/Vercel can use either).
5. Do **not** tick "Add a README file" — the repo must be empty.
6. Click **Create repository**. Keep the page open; you need the repo URL,
   which looks like `https://github.com/YOUR-USERNAME/skillswap.git`.

## Step 2 — Push the code from your laptop

1. Extract the project zip and open the extracted `skillswap` folder in
   VS Code (**File → Open Folder**). Do not open the zip itself.
2. Open the terminal in VS Code (**Terminal → New Terminal**). It should
   already be inside the `skillswap` folder.
3. Check git is installed:

   ```powershell
   git --version
   ```

   If that errors, install Git from <https://git-scm.com/download/win>,
   then restart VS Code and try again.

4. First time only, tell git who you are (use your GitHub email):

   ```powershell
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   ```

5. Push the project (replace `YOUR-USERNAME` with your GitHub username):

   ```powershell
   git init
   git add .
   git commit -m "SkillSwap: publish-ready (Render + Vercel + MongoDB Atlas)"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/skillswap.git
   git push -u origin main
   ```

6. A GitHub login window may pop up — log in there. When the push
   finishes, refresh the GitHub repo page: you should see `backend/`,
   `frontend/`, `render.yaml`, `DEPLOY.md` and `README.md`.
   You should **not** see any `.env` file or `node_modules` folder.

## Step 3 — MongoDB Atlas (database)

1. Go to <https://cloud.mongodb.com> and log in / sign up.
2. Create a free cluster (**M0**) if you don't have one. Pick any region.
3. **Database Access** (left menu) → add a database user with a username
   and password. Save the password somewhere safe.
   - ⚠️ If this password ever appeared in a screenshot or chat, change it
     now: **Database Access → Edit → Edit Password**, and use the new one.
4. **Network Access** (left menu) → **Add IP Address** →
   **Allow access from anywhere** (`0.0.0.0/0`) → Confirm.
   (Render's servers don't have one fixed IP, so this is required.)
5. Go to your cluster → **Connect** → **Drivers** → copy the connection
   string. It looks like:

   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

6. Edit it: replace `<password>` with your real database password, and
   put `/skillswap` before the `?` so the data lands in a database
   named `skillswap`:

   ```text
   mongodb+srv://<username>:YOUR-PASSWORD@cluster0.xxxxx.mongodb.net/skillswap?retryWrites=true&w=majority
   ```

   This full string is your `MONGODB_URI`. Keep it private.

## Step 4 — Render (backend)

1. Go to <https://render.com> and sign up with your GitHub account.
2. **New +** → **Web Service** → connect your `skillswap` repo.
3. Fill in:
   - **Name:** `skillswap-api` (this becomes part of your URL)
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. Scroll to **Environment Variables** and add:

   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | your Atlas connection string from Step 3 |
   | `JWT_SECRET` | a long random string (see below) |
   | `ADMIN_EMAIL` | your email — this becomes the site admin login |
   | `ADMIN_PASSWORD` | a strong password only you know |

   For `JWT_SECRET`, run this in PowerShell and paste the result —
   don't share it with anyone:

   ```powershell
   [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
   ```

   Leave `CORS_ORIGIN` for Step 6 — we don't know the frontend URL yet.

5. Click **Create Web Service** and wait for the first deploy.
   In the **Logs** tab you should see `SkillSwap backend v1.3.0` and
   `[db] Connected to MongoDB via Mongoose`.
6. Your backend URL is shown at the top, like
   `https://skillswap-api.onrender.com`. Open
   `https://skillswap-api.onrender.com/api/health` in the browser —
   it should show `{"ok":true,...}`.

> Note: `render.yaml` in the repo contains these same settings. If you
> prefer, **New + → Blueprint** reads it automatically and only asks
> you for the secret values.

## Step 5 — Vercel (frontend)

1. Go to <https://vercel.com> and sign up with your GitHub account.
2. **Add New… → Project** → import your `skillswap` repo.
3. Fill in:
   - **Root Directory:** click **Edit** and choose `frontend`
   - **Framework Preset:** Vite (auto-detected)
   - Build command / output directory: leave the defaults
     (`frontend/vercel.json` already handles page routing).
4. Open **Environment Variables** and add:

   | Key | Value |
   |---|---|
   | `VITE_API_URL` | your Render URL + `/api`, e.g. `https://skillswap-api.onrender.com/api` |

5. Click **Deploy** and wait. Your website URL appears, like
   `https://skillswap.vercel.app`.

## Step 6 — Connect frontend ↔ backend (CORS)

The backend only accepts browser calls from origins listed in
`CORS_ORIGIN`, so now give it your Vercel URL:

1. Render dashboard → your `skillswap-api` service → **Environment**.
2. Add:

   | Key | Value |
   |---|---|
   | `CORS_ORIGIN` | your Vercel URL, e.g. `https://skillswap.vercel.app` (no trailing `/`) |

3. Click **Save Changes** — Render redeploys automatically.
   Wait until the deploy shows **Live**.

## Step 7 — Test the published site

1. Open your Vercel URL. **First load may take 30–60 seconds** —
   Render's free tier sleeps when idle and needs time to wake up.
   This is normal; later loads are fast.
2. **Create an account** (Account 1). Add a teach skill and a learn
   skill in **My skills**.
3. Open the site in a private/incognito window (or on your phone) and
   **create a second account** with matching skills
   (Account 1 teaches Python / learns Guitar ⇄ Account 2 teaches
   Guitar / learns Python).
4. Account 1 → **Mutual matches** → send a request.
   Account 2 → **Requests** → accept.
5. Both accounts → **Messages** → chat with each other.
6. Schedule a session → **Sessions** → **Join session** opens the
   video room. 
7. Log in with your `ADMIN_EMAIL` / `ADMIN_PASSWORD` from Step 4 to
   see the admin console.

If all of that works, SkillSwap is published. 🎉
Share the Vercel link with anyone — they just create an account.

---

## Good to know

- **Free-tier sleep:** Render free services sleep after ~15 minutes of
  no traffic. The next visitor waits 30–60 seconds for the first page
  load. Nothing is broken.
- **Demo accounts are off in production** (their passwords are printed
  in the README, so anyone could log in as admin). Use your
  `ADMIN_EMAIL` account instead. If you really want the demo accounts
  online for a viva, add `SEED_DEMO=true` on Render — and remove it
  afterwards.
- **Profile pictures** are stored on Render's disk, which is wiped on
  every redeploy. Avatars may disappear after a deploy; users can
  re-upload. (Main data — accounts, skills, chats — is safe in Atlas.)
- **Activity log** (SQLite) also resets on redeploy. That's fine; it is
  only an audit log.
- **Updating the site later:** change code → `git add .` →
  `git commit -m "what changed"` → `git push`. Render and Vercel
  redeploy automatically.
- **Changing `VITE_API_URL`** needs a Vercel redeploy (it is baked in
  at build time): Vercel → Deployments → **Redeploy**.
- **Login suddenly failing for everyone** after a deploy usually means
  `JWT_SECRET` changed — old tokens stop working, users just log in
  again.

## Troubleshooting

| Problem | Fix |
|---|---|
| Site loads but login says "Cannot reach the SkillSwap server" | Backend still waking up (wait a minute), or `VITE_API_URL` on Vercel is wrong — it must be the Render URL + `/api`, then redeploy Vercel. |
| Login fails with a CORS error in the browser console | `CORS_ORIGIN` on Render must exactly match your Vercel URL (https, no trailing `/`). Save and wait for redeploy. |
| Render logs show `MONGODB_URI is not set` or connection errors | Check the Atlas string: real password (not `<password>`), `/skillswap` before `?`, and Network Access allows `0.0.0.0/0`. |
| Render logs show `JWT_SECRET is not set` | Add `JWT_SECRET` in Render → Environment. Logins reset once; that's expected. |
| Refreshing a page like `/messages` gives 404 on Vercel | Root Directory must be `frontend` so `vercel.json` is used. |
| `git push` asks for a password and rejects it | Use the browser login popup, or create a GitHub personal access token (GitHub → Settings → Developer settings) and paste it as the password. |
