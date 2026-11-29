> **HackIndia build: Final Round — AI + industry · Judging Round (Sun 9:00 AM)**. This folder always shows this round only; see docs/ROUNDS.md for what each round includes.

# Student360

Centralised student portfolio for skill development, mentorship and opportunity matching.

* **Backend:** Spring Boot 4 (Java 17), Spring Security, JPA, Flyway
* **Database:** MySQL, database **`student360_db`** (separate from `avenza_db`)
* **Frontend:** plain HTML/CSS/JS in `src/main/resources/static`, served by the same app
* **AI Tutor:** Google Gemini, called from the server so the API key stays secret

Round-by-round feature plan: [`docs/ROUNDS.md`](docs/ROUNDS.md)

---

## Run it (IntelliJ)

1. **MySQL must be running** (the same MySQL you use for avenza).
2. Open this folder in IntelliJ: *File → Open → Student360*. Let Maven finish downloading.
3. Open `src/main/java/com/student360/Student360Application.java` and press ▶ **Run**.
4. Open **http://localhost:8080** and click a demo login.

On the first start, Flyway **creates `student360_db` and all tables and loads the demo data** by itself.
You never create tables by hand.

The MySQL username/password default to the same ones your avenza project uses.
If yours differ, or for the AI Tutor, set environment variables in
*Run → Edit Configurations → Student360Application → Environment variables*:

```
DB_USERNAME=root;DB_PASSWORD=your_mysql_password;GEMINI_API_KEY=your_gemini_key;GOOGLE_CLIENT_SECRET=your_google_client_secret
```

> Only one project can use port 8080 at a time. Stop avenza before running Student360 (or set `PORT=8081`).

### Google Sign-In and Calendar / Meet

The provided Web Client ID is configured as the default `GOOGLE_CLIENT_ID` in
`application.properties`; override it through the environment if needed. Google Sign-In
registration uses that public ID in the browser. Calendar authorization and event creation use
the backend OAuth authorization-code flow: set `GOOGLE_CLIENT_SECRET` on the server only. Never
put the secret in JavaScript or commit it. The project `.env` file is Git-ignored and can contain:

```
GOOGLE_CLIENT_ID=479427297083-3s8hqs7pfmmoks1f0m30v38dkv6a3cqi.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:8080/api/google/calendar/callback
```

In Google Cloud Console, enable the Google Calendar API and configure the OAuth consent screen
for `https://www.googleapis.com/auth/calendar.events`. For local use, add
`http://localhost:8080` as an authorized JavaScript origin and
`http://localhost:8080/api/google/calendar/callback` as an authorized redirect URI. For a hosted
deployment, add the site's exact HTTPS origin and set `GOOGLE_REDIRECT_URI` to the exact HTTPS
callback URL served by that deployment. Register each origin and redirect URI in the same Web
OAuth client.

To test Meet scheduling, sign in as faculty, open Meetings, choose an online session, and submit
it. On first use, approve the Calendar permission in Google's popup. Confirm that the event appears
in the authorized Google Calendar with the student invited and a Google Meet conference link, then
confirm the link is saved on the meeting and visible to the student. A scheduled Student360 meeting
alone does not confirm Google Calendar or Meet creation; check the UI error if Google rejects
authorization or event creation.

### Demo logins (password `demo`)

| Role | Email |
|---|---|
| Student | aarav.sharma@glbitm.com |
| Parent | rakesh.sharma@gmail.com |
| Faculty | meenakshi.rao@glbitm.com |
| Recruiter | neha.kapoor@company.com |

---

## Showing one round at a time

All rounds live in this one project and use the same database.
Pick what is visible in `src/main/resources/static/js/core/features.js`:

```js
const DEFAULT_STAGE = 3;   // 0 = MVP, 1 = Round 1, 2 = Round 2, 3 = Final
```

or switch live in the browser: `http://localhost:8080/index.html?stage=1`.
The database already has every table, so switching rounds never needs DB changes.

---

## Database tables

From avenza (same design): `users`, `students`, `faculty`, `parents`, `parent_students`, `recruiters`,
`administrations`, `institutions`, `career_goals`, `skills`, `goal_skills`, `student_skills`,
`academic_scores`, `achievements`, `opportunities`, `opportunity_skills`, `applications`, `meetings`.

New in Student360 (`V8__portfolio_records.sql`):

| Table | Used by |
|---|---|
| `academic_submissions` | Academic Records + faculty verification (Round 2) |
| `cocurricular_activities` | Co-curricular verification (Round 2) |
| `recruitment_offers` | Recruiter "Recruit" offers (Final) |
| `notifications` | Offer notifications on the student's Home (Final) |
| `resume_analyses` | Resume skill analyser results (Round 1) |

Each has `id`, `student_id` (FK → students), `status`, `payload` (the record as JSON), `created_at`, `updated_at`.
`V9__seed_portfolio_records.sql` adds demo academic and co-curricular records.

Check it in MySQL:
```sql
USE student360_db;
SHOW TABLES;
SELECT id, student_id, status FROM academic_submissions;
```

### Start the demo data fresh
```sql
DROP DATABASE student360_db;
```
then run the app again: Flyway rebuilds everything.

---

## API (all under `/api`)

| Area | Endpoints |
|---|---|
| Auth | `GET auth/csrf`, `POST auth/register`, `POST auth/login`, `GET auth/me`, `POST auth/logout` |
| Students | `GET students`, `GET students/{id}`, `PATCH students/{id}`, `PUT students/{id}/skills`, `POST students/{id}/achievements`, `PATCH students/{id}/mentor`, `GET students/directory` |
| Goals / skills | `GET goals`, `GET skills` |
| Opportunities | `GET opportunities`, `POST opportunities/{id}/apply` |
| Meetings | `GET meetings`, `POST meetings`, `PATCH meetings/{id}/status` |
| Faculty / analytics | `GET faculty`, `GET analytics/roster`, `GET analytics/inequality` |
| Records (new) | `GET records/{kind}`, `PUT records/{kind}/{id}`, `DELETE records/{kind}/{id}` where kind = `academic`, `cocurricular`, `notifications`, `recruitments`, `resume` |
| AI Tutor (new) | `GET tutor/health`, `POST tutor/chat` |

Students only see their own records and parents only their child's; faculty and recruiters see all.
