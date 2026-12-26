# SkillSwap — Peer-to-Peer Skill Exchange Platform

A full-stack web application where students **teach skills they know and learn skills they
want**, without paying for courses. Built from the *Backend Development Fundamentals*
case study: React frontend, Node.js + Express backend, MongoDB (Mongoose) for main data,
SQLite for activity/audit logs, JWT authentication, bcrypt password hashing, REST APIs,
middleware, file uploads and Node streams.

## Features

- **Auth** — register/login with JWT (7-day expiry) + bcrypt-hashed passwords
- **Profile** — name, college, bio, interests, profile-picture upload (multer + `fs`)
- **Skills CRUD** — teach/learn skills with name, category, proficiency, description
- **Explore/search** — case-insensitive skill search, filter by category & proficiency
- **Mutual matching** — finds partners who teach what you want to learn *and* want to
  learn what you teach (e.g. Ananya: Python ⇄ UI/UX Design : Rohan)
- **Exchange requests** — pending / accepted / rejected / cancelled, with message;
  only the receiver can accept/reject, only the sender can cancel
- **Learning sessions** — schedule on accepted requests (future date/time validated,
  duration, online/offline), mark completed/cancelled (final states are locked).
  Every **online session gets its own video room link** (free Jitsi Meet room,
  generated per session) with a prominent **Join session** button and copy-link
  action on the Sessions page and dashboard; offline sessions show the agreed
  meeting place instead. Older sessions get their link backfilled automatically.
- **Messages** — in-app chat between the two students of an accepted exchange:
  conversation list with unread badges, chat bubbles with timestamps, 5-second
  polling, mark-read on open, and a notification for every new message. Only the
  two partners can read a thread — admins stay out of student chats.
- **Reviews** — 1–5 star rating + comment after a completed session, average rating
- **Notifications** — new requests, accept/reject, sessions, reviews, new messages
- **Admin dashboard** — platform stats, user management, remove skill listings,
  SQLite activity log, **CSV activity report generated with Node streams**
- **Activity logging** — logins, skill creation, requests, admin actions etc. are
  recorded in SQLite with parameterized queries

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + React Router |
| Backend | Node.js + Express (REST APIs, middleware) |
| Main database | MongoDB via Mongoose *(see demo mode below)* |
| Activity logs | SQLite via Node's built-in `node:sqlite` (no native build) |
| Auth | JWT + bcrypt (`bcryptjs`, pure-JS bcrypt — same algorithm, no compiler needed) |
| Uploads | Multer + Node `fs` |
| Reports | Node readable/transform streams → CSV download |

## ⚠️ Demo mode vs real MongoDB (read this)

The app runs **out of the box with zero database setup**: if `MONGODB_URI` is not set,
the backend uses a JSON file store (`backend/data/db.json`) behind the exact same
repository interface, and seeds demo accounts automatically. This is a demo fallback so
the project can be shown anywhere — it is **not** MongoDB.

To use **real MongoDB** (local or Atlas), set the connection string and restart:

```bash
cd backend
copy .env.example .env
# edit .env:  MONGODB_URI=mongodb://127.0.0.1:27017/skillswap
#         or  MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/skillswap
npm.cmd start
```

The Mongoose schemas live in `backend/src/models/schemas.js`; controllers are identical
in both modes. The active mode is printed in the backend terminal at startup and returned by
`GET /api/health` (the UI itself carries no demo/tech labels). SQLite activity logging is real in both modes
(`backend/data/activity.db`).

## Publishing online (GitHub → Render + Vercel + MongoDB Atlas)

See **[DEPLOY.md](DEPLOY.md)** for the full step-by-step: push this repo to
GitHub, deploy the backend on Render (`render.yaml` is included), the frontend
on Vercel (`frontend/vercel.json` is included), and point both at a MongoDB
Atlas database. Production env vars: backend `MONGODB_URI`, `JWT_SECRET`,
`CORS_ORIGIN`; frontend `VITE_API_URL` (backend URL + `/api`).

## How to run (Windows PowerShell)

Prerequisite: **Node.js 22.5+** (for built-in `node:sqlite`; Node 24 recommended).
Extract the zip first, then open the extracted `skillswap` folder in VS Code.
On Windows use `npm.cmd` (PowerShell blocks the `npm` script on many machines).

Terminal 1 — backend (http://localhost:5000):

```powershell
cd skillswap\backend
npm.cmd install
npm.cmd start
```

Wait for the `SkillSwap backend` banner. Opening http://localhost:5000 shows a styled
status page with a link into the app.

Terminal 2 — frontend (http://localhost:5173), click `+` for a new terminal:

```powershell
cd skillswap\frontend
npm.cmd install
npm.cmd run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` and `/uploads` to the
backend, so no CORS setup is needed.

Other commands: `npm.cmd run seed` (backend, seeds/restores demo accounts),
`npm.cmd test` (backend smoke test, 72 checks), `npm.cmd run build` (frontend production build).

**Both terminals must stay running** — frontend alone cannot log in. If the backend
terminal is stopped, the app says so clearly instead of failing silently.

**After updating from a new zip, restart BOTH terminals from the new folder.**
If the backend terminal is still running an older copy, newer pages (such as
Messages) fail with "Route not found" — the app now detects this and tells you
to stop the backend terminal (Ctrl+C) and run `npm.cmd start` again from the
new `skillswap\backend` folder. The backend banner and `GET /api/health` show
the running version (v1.3.0) so you can confirm which copy is live.

Demo accounts are listed only here (not in the UI) and self-heal on backend start:
if a demo account was deleted or its password changed, restarting the backend
restores it, so the logins below always work.

## Demo accounts (auto-seeded on first start)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@skillswap.demo` | `admin123` |
| Student (teaches Python/Java, learns UI/UX) | `ananya@skillswap.demo` | `student123` |
| Student (teaches UI/UX/Photography, learns Python) | `rohan@skillswap.demo` | `student123` |
| Student (teaches React/Video Editing, learns Photography/Guitar) | `priya@skillswap.demo` | `student123` |
| Student (teaches Guitar/Public Speaking, learns React) | `kiran@skillswap.demo` | `student123` |

Ananya ⇄ Rohan (Python ⇄ UI/UX) and Priya ⇄ Kiran (React ⇄ Guitar) are mutual
matches — log in as Ananya or Priya and open **Matches** to see it.
Ananya and Rohan also start with an **accepted exchange, a sample conversation
and an upcoming online session**, so the demo flow is: log in as Ananya →
**Messages** to chat with Rohan → **Sessions** → **Join session** to enter the
video room (Rohan joins from the same button on his account).
The admin account sees only the admin console (Overview / Users / Skill listings /
Activity log) plus Notifications and Profile; student pages redirect admins there,
and students cannot open the admin console.
To reset all data, stop the backend and delete `backend/data/`.

## API endpoints

All responses are JSON. Protected routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health + active data-store mode |
| POST | `/api/auth/register` | Register (name, email, password, college) |
| POST | `/api/auth/login` | Login → JWT |
| GET | `/api/auth/me` | Current user |
| PUT | `/api/profile` | Update profile |
| POST | `/api/profile/avatar` | Upload profile picture (multipart, field `avatar`) |
| GET | `/api/users/:id` | Public profile + skills + reviews + avg rating |
| POST / GET | `/api/skills`, `/api/skills/mine` | Create skill / list my skills |
| PUT / DELETE | `/api/skills/:id` | Update / delete own skill (admin can delete any) |
| GET | `/api/explore?q=&category=&proficiency=` | Search teach-skills (case-insensitive) |
| GET | `/api/matches` | Mutual matches for current user |
| POST / GET | `/api/requests` | Send request / list sent+received |
| PATCH | `/api/requests/:id/status` | accepted / rejected (receiver), cancelled (sender) |
| POST / GET | `/api/sessions?status=` | Schedule session / list my sessions (online sessions include `meetingLink`, offline include `location`) |
| PATCH | `/api/sessions/:id/status` | upcoming / completed / cancelled |
| GET | `/api/messages/conversations` | My conversations (accepted exchanges) + unread counts |
| GET / POST | `/api/messages/:requestId` | Read thread (marks incoming read) / send message (partners only) |
| POST / GET | `/api/reviews`, `/api/reviews/mine` | Review partner / my reviews + average |
| GET / PATCH | `/api/notifications`, `/api/notifications/read-all`, `/api/notifications/:id/read` | Notifications |
| GET | `/api/admin/stats` | Admin: platform statistics |
| GET / DELETE | `/api/admin/users`, `/api/admin/users/:id` | Admin: list / remove users |
| GET | `/api/admin/skills` | Admin: all skill listings |
| GET | `/api/admin/activity` | Admin: recent SQLite activity log |
| GET | `/api/admin/activity.csv` | Admin: CSV report (Node streams) |

## Project structure

```
skillswap/
├── backend/
│   ├── .env.example
│   ├── src/
│   │   ├── server.js            # entry point (init DB → seed → listen)
│   │   ├── app.js               # Express app, CORS, static uploads, error handler
│   │   ├── config/db.js         # MongoDB (Mongoose) or JSON demo store selection
│   │   ├── config/sqlite.js     # SQLite activity log (parameterized queries)
│   │   ├── models/schemas.js    # Mongoose schemas (User, Skill, Request, …)
│   │   ├── store/               # repository layer: mongoStore + jsonStore
│   │   ├── middleware/          # auth (JWT), requireRole, validation, errors
│   │   ├── controllers/         # auth, skills, requests, sessions, messages, reviews, admin
│   │   ├── routes/index.js      # all REST routes + multer upload config
│   │   ├── utils/helpers.js     # JWT signing, notifications, id generation
│   │   └── seed.js              # demo accounts + skills
│   └── test/smoke.js            # automated end-to-end API smoke test
└── frontend/
    └── src/
        ├── api.js               # fetch wrapper with JWT handling
        ├── components/          # Layout (nav), SendRequest form, UI helpers
        └── pages/               # Login, Register, Dashboard, Explore, Matches,
                                 # MySkills, Requests, Sessions, Messages, Reviews,
                                 # Notifications, Profile, Admin
```

## Testing

```bash
cd backend && npm test
```

Runs 71 automated checks against a throwaway database: registration, duplicate-email
and wrong-password rejection, skill CRUD, case-insensitive search + filters, mutual
matching, request send/accept with ownership rules, chat send/read/unread with
partner-only access (admin and non-participants blocked), notifications, session
schedule/complete with join-link generation and backfill, offline location,
reviews (+ duplicate rejection), profile update, auth guard,
admin role guard, admin stats, SQLite activity log and the streamed CSV report.

## Viva talking points (mapping to the case study)

- **Client–server architecture**: React SPA ↔ Express REST API ↔ MongoDB + SQLite.
- **Authentication**: passwords hashed with bcrypt (never stored in plain text);
  JWT issued at login and verified by auth middleware on every protected route.
- **Authorization**: role middleware (`requireRole('admin')`) plus ownership checks —
  e.g. only the receiver can accept a request, only partners can schedule sessions
  or review each other.
- **Matching algorithm**: compare my *learn* list with others' *teach* list and my
  *teach* list with others' *learn* list; both directions matching = mutual match.
- **Two databases, two jobs**: MongoDB documents for flexible app data (profiles,
  skills, requests, sessions, reviews); SQLite relational table for structured
  activity/audit records, always with parameterized queries (SQL-injection safe).
- **Middleware chain**: CORS → JSON body parsing → JWT auth → role check →
  validation → controller → central error handler.
- **File handling & streams**: multer saves profile pictures via `fs`; the admin CSV
  report pipes SQLite rows through a `Transform` stream to the HTTP response instead
  of building one large string in memory.
- **REST conventions**: GET/POST/PUT/PATCH/DELETE with JSON responses and proper
  status codes (201 created, 400 validation, 401 unauthenticated, 403 forbidden,
  404 not found, 409 conflict).

## Limitations / future work

- Demo mode (no `MONGODB_URI`) stores data in a JSON file — fine for a classroom demo,
  not for production concurrency. Set `MONGODB_URI` for real MongoDB.
- Chat uses 5-second polling rather than websockets, and video sessions run in
  free Jitsi Meet rooms linked per session (no account or API key needed); there
  are no email notifications or recommendation engine (future scope).
- Change `JWT_SECRET` in `.env` before any real deployment; demo passwords are public.

## Design

The interface was redesigned with its own identity: an ink sidebar, porcelain
workspace, cobalt action colour with lime as a signal highlight, Bricolage Grotesque
display type with Public Sans body text and Space Mono micro-labels. The backend
home page (http://localhost:5000) and startup banner use the same identity, and API
errors consistently return `{ error, message, status }`.
