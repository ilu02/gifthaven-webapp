# GiftHeaven web app

Phase 1 of an event styling, décor and gifting portfolio for GiftHeaven.zm in Lusaka. The stack is React, Vite, TypeScript, React Router and the Supabase JavaScript SDK.

This workspace is the project root. The application lives in `frontend/`, and future Supabase work is reserved under `supabase/`.

## Run

With Node.js 24 LTS and npm installed:

```sh
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173**.

On this machine, where Node/npm are not installed globally, project-local tooling can use the Node runtime bundled with the installed Visual Studio Code app. From the project root:

```sh
export PATH="$PWD/.tools/bin:$PATH"
cd frontend
npm run dev
```

The ignored `.tools/` directory is local development tooling, not application source or a backend. Other developers should install standard Node.js and npm, then use the first commands above.

## Validate and build

From `frontend/`:

```sh
npm run typecheck
npm run build
npm run preview
```

Production output is written to `frontend/dist/`. When deploying, configure the static host to serve `index.html` for client-side routes such as `/services` and `/plan-your-event`.

## Supabase configuration

Copy `frontend/.env.example` to `frontend/.env` when a project is available:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_WHATSAPP_NUMBER=
```

Only use the project URL and a browser-safe anon/publishable key. Never put a service-role or secret key in frontend variables. Restart Vite after changing `.env`.

`src/lib/supabase.ts` defines a lazy singleton client and an `isSupabaseConfigured` flag. Missing credentials do not prevent the public interface from rendering. No components call Supabase in Phase 1. No database, storage buckets, policies, authentication, or admin access have been created.

Future database operations belong in `src/services/`, with Row Level Security configured in an explicitly approved later phase. Supabase setup follows its [JavaScript initialization documentation](https://supabase.com/docs/reference/javascript/initializing).

## Main folders

| Folder | Purpose |
| --- | --- |
| `frontend/public/` | Static public files, including supplied portfolio imagery. |
| `frontend/src/assets/` | Reserved for imported images and icons. |
| `frontend/src/components/` | Shared visual elements such as navigation, footer and cards. |
| `frontend/src/pages/` | Route-level screens. `Admin/` is reserved only. |
| `frontend/src/forms/EventForm/` | Reserved for the later multi-step quotation form. |
| `frontend/src/lib/` | Central Supabase client configuration. |
| `frontend/src/services/` | Reserved for later API/database access. |
| `frontend/src/context/`, `hooks/`, `types/` | Shared application state, hooks and TypeScript types as needed. |
| `frontend/src/styles/` | Global responsive theme. |
| `supabase/migrations/` | Reserved for later approved schema and RLS migrations. |
| `supabase/functions/` | Reserved for any later Edge Functions. |
| `supabase/seed.sql` | Comment-only placeholder. It creates no data. |

Empty reserved folders contain `.gitkeep` files. They do not contain stub authentication or pretend backend operations.

## Phase 1 scope

The Home page establishes the visual direction and includes services, portfolio previews, process, a reviews placeholder, Instagram, and calls to action. Services and Gallery are intentionally preliminary. Plan Your Event is a page shell outlining the forthcoming enquiry journey; it does not collect or submit customer information.

The goal is a quotation enquiry experience, not instant booking or automatic pricing. Authentication, admin management, database tables, RLS policies, enquiry submissions and image uploads require approval for a later phase.

## Real content still needed

- Original high-resolution portfolio photos and confirmed category/caption information. Current previews use visual crops of the supplied Instagram screenshot.
- Verified customer testimonials and permission to publish them. No reviews have been invented.
- Actual business WhatsApp number and enquiry email. No placeholder phone number is used.
- Owner-approved service descriptions, event budget ranges and About copy.
- Final logo/brand assets if available.
- Supabase project URL and public anon key when integration is approved.

## Team Development

Use one private GitHub repository named `gifthaven-webapp` for the entire project. The frontend and future Supabase migrations belong in this same repository. This project does not need a root `package.json`.

### Clone the repository

```sh
git clone <repository-url> gifthaven-webapp
cd gifthaven-webapp
```

Use the actual repository URL supplied by the owner. Do not put a GitHub token inside the clone URL.

### Install frontend dependencies

Install Node.js 24 LTS and npm, then:

```sh
cd frontend
npm install
```

The committed `package-lock.json` records dependency versions. Use `npm ci` for a clean install from that lockfile, particularly in automated builds.

### Environment setup

From `frontend/`, copy the empty example:

```sh
cp .env.example .env
```

Fill in the required local values:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_WHATSAPP_NUMBER=
```

The Supabase URL and anon/publishable key are for the approved development project. `VITE_WHATSAPP_NUMBER` is reserved for the verified business number; the current Phase 1 UI still uses its static contact configuration, so this variable is not wired into the UI yet. Never insert service-role credentials or private keys. All `VITE_` variables are browser-visible when used by the application.

`.env` is ignored by Git; `.env.example` is committed with empty values. Share sensitive credentials through an approved private channel, never commits, issues or pull requests. The Phase 1 preview runs without Supabase credentials.

### Start frontend

```sh
npm run dev
```

Open `http://127.0.0.1:5173`. Before requesting review, run:

```sh
npm run typecheck
npm run build
```

No Supabase CLI workflow has been initialized or used yet. There are no project-specific `supabase start`, `db push`, or migration commands to run at this stage. Agree on a development Supabase project and migration workflow in the approved integration phase before making database changes.

### Branching strategy

| Branch | Purpose |
| --- | --- |
| `main` | Stable, tested, production-ready code. Do not normally develop directly here. |
| `develop` | Integration branch. Completed features merge here first. |
| `feature/*` | One focused piece of work per branch. |

Before starting a new feature, from the repository root:

```sh
git checkout develop
git pull origin develop
git checkout -b feature/feature-name
```

For example:

```sh
git checkout -b feature/event-form
```

After making changes, inspect the diff and confirm no secrets or generated files are included:

```sh
git status
git diff
git add .
git diff --cached
git commit -m "feat: add multi-step event enquiry form"
git push -u origin feature/event-form
```

Create a pull request from `feature/event-form` to `develop`. Once `develop` is stable and tested, open a separate pull request from `develop` to `main`. Use the repository's PR template and address review conversations before merging. Do not force-push or rewrite shared history.

### Commit convention

Use small, focused Conventional Commits:

| Prefix | Example |
| --- | --- |
| `feat:` | `feat: add event enquiry form` |
| `fix:` | `fix: prevent duplicate enquiry submission` |
| `refactor:` | `refactor: separate Supabase queries from UI components` |
| `style:` | `style: improve mobile navigation` |
| `docs:` | `docs: add team setup instructions` |
| `test:` | `test: cover event form validation` |
| `chore:` | `chore: configure GitHub repository` |

Avoid large commits containing unrelated changes.

### Collaborators and branch protection

The owner should invite teammates through **Repository → Settings → Collaborators → Add people** using their actual GitHub accounts.

Configure branch protection or repository rules where the GitHub plan and permissions support them:

- `main`: require pull requests, at least one approval, and conversation resolution; disallow force pushes and branch deletion.
- `develop`: require pull requests and disallow force pushes.

These are recommended settings, not a claim that remote protections have already been configured. If the private repository's plan does not support a rule, keep the documented PR workflow and do not block local development.

### Suggested responsibilities

These are optional examples, not fixed assignments or permission rules:

- Developer 1: homepage and shared UI components (`feature/homepage`).
- Developer 2: Plan Your Event form (`feature/event-form`).
- Developer 3: Supabase database and storage (`feature/supabase`).
- Developer 4: admin dashboard (`feature/admin-dashboard`).
- Developer 5: gallery, services and responsive testing (`feature/gallery`, `feature/responsive-design`).

Use `feature/authentication` for the agreed Supabase Auth work. Coordinate shared files before starting overlapping features. Application phases beyond Phase 1 still require owner approval.

### Supabase team safety

- Never commit a Supabase service-role key, database password, private API key, personal access token or GitHub token.
- Never put service-role credentials in Vite environment variables. Frontend code may use only approved public/publishable Supabase credentials.
- Keep Row Level Security enabled when the database is introduced. Never disable it to bypass a failing policy.
- Commit every schema and policy change as a migration in `supabase/migrations/`.
- Do not manually change production structure without creating the matching migration. Migrations make database changes reproducible for the whole team.
- Review any future privileged operations separately and keep their secrets server-side in Supabase Edge Functions or the appropriate secret store.

### First remote setup

If GitHub CLI is unavailable, create an **empty private** repository named `gifthaven-webapp` on GitHub. Do not initialize it with another README, license or `.gitignore`. Replace `YOUR_GITHUB_USERNAME` below with the owning user or organization:

```sh
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/gifthaven-webapp.git
git push -u origin main
git checkout develop
git push -u origin develop
```

The local `develop` branch must exist before the last two commands. If it has not been created, run `git checkout -b develop` after the first push instead. If `origin` already exists when you run these instructions, inspect `git remote -v` and use the existing correct remote instead of adding or replacing it. Never force-push to resolve a mismatch.

If the owner has GitHub CLI installed, the equivalent authenticated setup is:

```sh
gh auth login --hostname github.com --git-protocol https --web
git checkout main
gh repo create gifthaven-webapp --private --source=. --remote=origin
git push -u origin main
git checkout develop
git push -u origin develop
```

Run repository creation only once, after checking `git remote -v` and confirming the repository does not already exist. For future clones, use the actual private repository URL and make sure the owner has invited each teammate.
