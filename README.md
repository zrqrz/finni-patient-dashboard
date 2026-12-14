# Finni Patient Dashboard

A patient management dashboard for providers. Practice staff can add patients, find them quickly,
and keep their details and status up to date: name, date of birth, status (Inquiry, Onboarding,
Active, Churned) and address.

**Live demo:** https://finni-patient-dashboard.onrender.com

> Runs on a free instance, so the first load after a period of inactivity can take about a minute.
> It holds demo data from the seed script only. Auth is stubbed, so everyone who opens the link
> sees the same demo practice.

![Patient list](docs/patients.png)

<img src="docs/add-patient.png" alt="Add patient form with validation errors" width="320">

## Quick start

Prerequisites: Node 22+ and Docker.

```bash
npm install
cp api/.env.example api/.env
npm run db:up        # Postgres 16 in Docker, on port 5433
npm run db:migrate   # apply the migrations
npm run db:seed      # 25 patients for the demo practice, 5 for a second practice
npm run dev          # API on :3001, web app on http://localhost:5173
```

Tests (the Docker database must be running):

```bash
npm test -w shared   # validation schema
npm test -w api      # API tests against a separate patients_test database
```

## Features

- **Patient list:** status badge, date of birth with age, and full address.
- **Find patients:** search by name, filter by status, sort, and paginate.
  - Search is case-insensitive and works across first, middle and last name. With several words, each word must match ("ada smith").
- **Status counts:** shown across the top. Click a count to filter by that status; click it again to clear the filter.
- **Add and edit:** in a side drawer. Validation errors appear next to the field they belong to.
- **Loading, empty and error states:**
  - Skeleton rows while loading.
  - Two different empty states: "no patients yet" and "no matching patients".
  - An error message with a retry button.
  - A toast on save.
- **Accessibility:**
  - Every input has a label.
  - Invalid fields are announced to screen readers.
  - Status filters are toggle buttons.
  - A status is never shown by color alone.
- **Narrow screens:** the address column is hidden, and the address stays available in the edit drawer.

## Architecture

```
shared/  Zod schemas and TypeScript types, used by both web and api
api/     Express 5, Prisma 6, PostgreSQL 16
web/     React 19, Vite, TanStack Query, shadcn/ui (Tailwind CSS)
```

The web app calls `/api/*` on its own origin:

- **In development,** Vite proxies those calls to the API.
- **In production,** one Node process serves both the API and the built web app.

The API checks the provider, validates input with the shared schemas, and reads and writes
Postgres through Prisma.

Because `shared/` defines the patient schema once, the form and the API reject exactly the same
input. Validation messages from the server use the same per-field format as the client's, so the
form displays both the same way.

## API

Every `/api/patients` route requires an `X-Provider-Id` header (the auth stub; see Assumptions).

| Method | Path                                                    | Description                                                                                         |
| ------ | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| GET    | `/api/patients?q=&status=&sort=&order=&page=&pageSize=` | List patients with search, filter, sort and pagination. Returns `{ items, total, page, pageSize }`. |
| GET    | `/api/patients/stats`                                   | Count of patients in each status.                                                                   |
| GET    | `/api/patients/:id`                                     | One patient. Returns 404 if the patient belongs to another provider.                                |
| POST   | `/api/patients`                                         | Create a patient. Returns 201.                                                                      |
| PATCH  | `/api/patients/:id`                                     | Update some fields. Status changes are recorded in the status history.                              |
| GET    | `/api/health`                                           | Health check that also pings the database.                                                          |

Errors share one shape: `{ "error": { "code", "message", "fields"? } }`. The status codes are:

- 400 for validation errors, with per-field messages
- 401 for a missing or unknown provider
- 404 for a missing patient or route
- 500 for anything else, without leaking internals

## Design decisions

- **Provider isolation.** Every query filters by the provider from the request; a client can never
  supply a provider id in the body. Asking for another provider's patient returns 404, not 403, so
  the API doesn't reveal that the patient exists.
- **Date of birth is a `DATE`, not a timestamp.** A birthday is a calendar date, not a moment in
  time. In the browser, `new Date("1990-01-02")` is parsed as UTC midnight and shows as January 1
  in US time zones. To avoid that, the UI works with the year, month and day parts directly.
- **One validation schema.** The same Zod schema validates the form and the API, so the rules
  can't drift apart.
- **Append-only status history.** The `patient_status_history` table gets a row every time a
  patient is created or their status changes. That row is written in the same transaction as the
  change. The history is recorded but not shown in the UI yet.
- **Stable pagination.** Only whitelisted fields can be used for sorting, and `id` breaks ties, so
  a patient never shows up on two pages or on none. Sorting by status follows the pipeline order
  (Inquiry → Churned), not the alphabet.
- **No hard delete.** Medical records shouldn't disappear. Churned is the end state.
- **Postgres over Firebase.** The data is relational and benefits from an enum for status, real
  constraints, transactions and indexes such as `(provider_id, last_name)`.
- **Tests run against a real database.**
  - The API tests use a separate `patients_test` database, so they exercise the real queries and
    constraints and never touch development data.
  - The only mock simulates a database outage, to check that the API returns a clean 500.
- **Deployment.**
  - One Render service serves both the API and the static web app, so everything is same-origin
    and needs no CORS setup.
  - The database is Neon (Postgres 16).
  - Migrations run with `prisma migrate deploy` on every build.

## Assumptions

1. **Users and access.** The users are providers, meaning practice staff. Each provider sees only
   their own patients.
2. **Authentication is a stub.** The provider is identified by an `X-Provider-Id` header and must
   exist in the database. Real authentication is the next step (see below).
3. **Addresses are US-only.** The state is a 2-letter code (including DC), and the ZIP is either
   `12345` or `12345-6789`.
4. **Names.** The middle name is optional; first and last names are required.
5. **Date of birth.** It must be a real date, not in the future, and not before 1900. Recent dates
   are allowed because many patients are children.
6. **Status changes.** Status can move between any two values. For example, a churned patient can
   come back as an inquiry. Every change is recorded.
7. **No deletion.** Patients are never deleted.
8. **Patient data is PHI.** This project does not implement HIPAA controls. Production would need:
   - real authentication and authorization
   - audit logs of who viewed or changed what
   - encryption at rest
   - a signed Business Associate Agreement (BAA) with every hosting provider

## With more time

- **Real authentication,** for example by verifying a Firebase ID token and mapping it to a
  provider.
- **A patient detail page** with a status history timeline. The data is already being recorded.
- **Optimistic locking for concurrent edits.** Today, if two people edit the same patient, the
  last save wins.
- **Changes for much larger practices:**
  - trigram indexes (`pg_trgm`) for fast fuzzy name search
  - cursor-based pagination instead of page numbers
- **Filters, sort and page in the URL,** so they survive a refresh and can be shared.
- **More frontend work:**
  - tests for form validation and date formatting
  - ESLint and CI
  - a card layout for phones

## How I used AI tools

I used AI tools throughout, but built the project step by step myself so that I understand every
part of it. The git history shows that progression: each commit is one working step with passing
tests.

- **Claude Code** was my pair programmer and reviewer:
  - It helped me plan the order of the steps.
  - It explained concepts I was less familiar with
  - It reviewed each step before I committed it.
  - It helped me debug problems along the way.
- **Cursor** helped me write parts of the frontend, tests and documentation.
- **Generated or copied rather than hand-written:**
  - configuration files
  - the shadcn/ui components in `web/src/components/ui/`, added with the shadcn CLI
  - files created by CLIs such as `prisma init`
- **How I checked the output:** I ran the tests and the type checker at every step, read every
  diff, and tested the UI by hand. Some problems the review caught:
  - The first health-check test used a mocked database, so it couldn't fail. I changed it to use
    the real database and added a separate test for the outage case.
  - The seed script's dates drifted every day because Faker uses "now" by default. I pinned a
    reference date so the demo data is deterministic.
  - A migration was edited after it had been applied. I learned to create migrations with
    `--create-only` and edit the SQL before applying them.
  - An "A–Z" label on the status sort was wrong, because Postgres sorts an enum in declaration
    order, not alphabetically.
