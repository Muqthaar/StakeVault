# StakeVault

### Discover Ideas. Support Innovation. Build What Matters.

StakeVault is a full-stack student project marketplace built with Next.js. It provides a centralized platform where students can showcase innovative projects, connect with mentors, receive simulated financial backing, and track project progress through milestones and updates.

The platform brings students, faculty, mentors, and administrators together in a structured ecosystem designed to encourage student innovation and help transform academic ideas into meaningful projects.

> **Important:** StakeVault is an educational simulation, not a financial platform. It does not process real payments, issue securities, or facilitate actual investments. All wallet balances, project units, valuations, and backing amounts are simulated.

---

## Overview

Traditional academic projects often lack a centralized platform for visibility, mentorship, collaboration, and structured support.

StakeVault addresses this by providing an ecosystem where student teams can present their projects, attract virtual backing, demonstrate progress, and connect with people who can contribute their expertise.

The platform combines project discovery, simulated investment mechanics, mentorship, milestone tracking, and institutional governance in one application.

## Key Features

### Project Discovery & Management
- Explore, search, filter, compare, and watch approved student projects.
- Submit projects through a structured, seven-step submission wizard.
- Automatically save project drafts.
- Manage project information, milestones, updates, and submissions.
- Track project progress through milestones and project updates.

### Simulated Investment System
- Back student projects using virtual wallet balances.
- Buy and sell simulated project units.
- Enforce a 24-hour lock on simulated unit sales.
- Track portfolio holdings and transaction history.
- Maintain an append-only financial ledger.
- Support recurring pledges and wallet notifications.

### Mentorship & Collaboration
- Request access to mentorship opportunities.
- Allow approved experts to offer their time and expertise.
- Connect mentors with student project teams.
- Support project discussions and collaboration.

### Faculty & Administrative Governance
- Verify faculty identities and project affiliations.
- Assign projects to faculty members for review.
- Review and approve submitted projects.
- Manage project valuations and administrative decisions.
- Moderate users and project content.
- Maintain administrative audit logs.
- Support administrative exports and wallet adjustments.

### Security & User Experience
- Role-based authentication and authorization.
- Email verification and session-version invalidation.
- JWT authentication using HTTP-only cookies.
- Server-side permission checks for privileged actions.
- Private file access controls and rate limiting.
- Responsive dark and light themes.
- Accessible controls and motion preferences.
- Progressive Web App (PWA) metadata.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Backend | Next.js App Router, Server Actions, Route Handlers |
| Database | SQLite, PostgreSQL schema variant |
| ORM | Prisma 5 |
| Authentication | jose (JWT), bcryptjs |
| Validation | Zod |
| Charts & Visualization | Recharts |
| Animations | Motion |
| Icons | Lucide |
| Notifications | Sonner |
| Testing | Vitest |
| File Storage | Local Disk, Supabase Storage |

---

## System Architecture

StakeVault uses the Next.js App Router architecture, with Server Actions and Route Handlers communicating with the authentication layer, Prisma database client, and storage backend.

```mermaid
flowchart TD
    A[Browser / Client] --> B[Next.js App Router]

    B --> C[Server Actions]
    B --> D[Route Handlers]

    C --> E[Authentication & Authorization]
    D --> E

    E --> F[Prisma ORM]

    F --> G[(SQLite / PostgreSQL)]

    D --> H[File Storage]
    H --> I[Local Disk / Supabase Storage]

    C --> J[Application Operations]
    J --> K[Ledger Entries]
    J --> L[Audit Logs]
    J --> M[Notifications]

    K --> F
    L --> F
    M --> F
```

### Architectural Components

- **Next.js App Router:** Handles application routing and the frontend experience.
- **Server Actions:** Handle application operations and authenticated user interactions.
- **Route Handlers:** Provide server-side API functionality.
- **Authentication Layer:** Validates JWT sessions and enforces role-based permissions.
- **Prisma ORM:** Provides database access and transaction management.
- **Database:** Stores users, projects, wallets, transactions, milestones, and other application records.
- **Storage Layer:** Supports local-disk and Supabase Storage backends.

---

## Database Design

StakeVault uses Prisma ORM to manage its relational data model.

The application includes entities for users, wallets, projects, project memberships, milestones, transactions, holdings, ledger entries, notifications, audit logs, and uploaded files.

### Selected Entity Relationships

```mermaid
erDiagram
    USER ||--o| WALLET : owns
    USER ||--o{ PROJECT : submits
    PROJECT ||--o{ PROJECT_MEMBER : has
    PROJECT ||--o{ MILESTONE : plans
    PROJECT ||--o{ TRANSACTION : records
    PROJECT ||--o{ HOLDING : tracks
    USER ||--o{ TRANSACTION : makes
    USER ||--o{ HOLDING : owns
    USER ||--o{ LEDGER_ENTRY : receives
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDIT_LOG : acts
    FILE ||--o{ PROJECT_ASSET : attaches
    PROJECT ||--o{ PROJECT_ASSET : contains
```

### Data Integrity

StakeVault incorporates several data-integrity mechanisms:

- Monetary values are represented as integer paise to avoid floating-point precision issues.
- Wallet adjustments and simulated trades generate append-only ledger entries.
- Wallet updates and their corresponding ledger entries are written within the same database transaction.
- Project and administrative audit snapshots are validated and serialized as text.
- Roles and statuses are stored as strings and validated within the application.

`Project.useOfFunds` and audit snapshots use serialized text because SQLite does not support Prisma JSON columns in this project.

---

## User Roles & Permissions

StakeVault implements role-based access control with server-side authorization.

| Role | Permissions |
|---|---|
| Visitor | Browse public, approved projects and public pages. |
| Member | Participate in virtual backing, comment, watch projects, and submit projects without email verification. |
| Project Owner | Manage personal drafts, project updates, milestones, offers, and submissions. |
| Expert | Maintain an approved mentor profile and access mentoring features. |
| Faculty | Verify assigned project affiliations. |
| Admin | Review projects, manage users, moderate content, govern valuations, audit activities, and export records. |

**Authorization principle:** Every privileged route and server action independently verifies the user's identity and permissions. Hiding a user-interface element is not considered an authorization mechanism.

Administrators cannot participate in simulated investing or watchlist activities.

---

## Getting Started

Follow these instructions to run StakeVault locally.

### Prerequisites

- Node.js compatible with Next.js 16
- npm
- Git
- A supported local SQLite environment

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd StakeVault
```

### 2. Install Dependencies

```bash
npm ci
```

### 3. Configure Environment Variables

Create a local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Configure the required local development variables in `.env`:

```env
DATABASE_URL="file:./dev.db"
AUTH_SECRET="your-strong-local-secret"
```

Use your own secure secret values. Never commit your actual `.env` file.

### 4. Initialize the Database

Apply the local Prisma migrations:

```bash
npx prisma migrate dev
```

### 5. Seed Demo Data

Set a unique local administrator password containing at least 12 characters.

```powershell
$env:SEED_ADMIN_PASSWORD = "your-unique-local-admin-password"
npm run seed
```

Development seed output prints demo sign-in details.

You can optionally configure the demo member password using:

```powershell
$env:SEED_DEMO_PASSWORD = "your-demo-member-password"
```

### 6. Start the Development Server

```bash
npm run dev
```

Open the application at:

```text
http://localhost:3000
```

---

## Demo Accounts

StakeVault provides fictional development accounts for testing different user roles.

| Role | Demo Account |
|---|---|
| Administrator | `admin@example.test` |
| Faculty | `faculty@example.test` |
| Expert | `rohan.expert@example.test` |
| Expert | `leena.expert@example.test` |
| Members | `member01@example.test` – `member10@example.test` |

Demo credentials are environment-controlled.

These accounts use fictional `@example.test` email addresses. Credentials must never be reused in production.

### Refresh Demo Projects

To add or refresh the three fictional demo projects without changing existing accounts or activity:

```bash
npm run seed:projects
```

### Reset the Development Database

For a fresh development database reset and seed:

```powershell
$env:SEED_ADMIN_PASSWORD = "your-unique-local-admin-password"
npx prisma migrate reset --force
npm run seed
```

> **Warning:** This operation resets the development database. Never execute it against a production database.

---

## Environment Variables

Configure the following variables according to your deployment environment.

| Variable | Description |
|---|---|
| `DATABASE_URL` | SQLite or PostgreSQL database connection string. |
| `AUTH_SECRET` | JWT signing secret. Production requires at least 32 characters. |
| `APP_URL` | Public HTTPS application origin. |
| `RESEND_API_KEY` | API key for production email verification. |
| `EMAIL_FROM` | Sender address for verification emails. |
| `SEED_ADMIN_PASSWORD` | Required secure administrator password when seeding. |
| `SEED_DEMO_PASSWORD` | Optional local demo-user password. |
| `STORAGE_BACKEND` | File storage backend: `local` or `supabase`. |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role credential. |
| `SUPABASE_STORAGE_BUCKET` | Supabase Storage bucket. |
| `PLEDGE_CRON_SECRET` | Secret header value for the protected pledge scheduler endpoint. |

**Security:** Never commit `.env` files, production credentials, service-role keys, password hashes, or private user files.

---

## Available Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm test` | Run Vitest tests. |
| `npm run build` | Create a production build. |
| `npm run reconcile` | Run the project's reconciliation utility. |
| `npm run cleanup:files` | Run file cleanup utility. |
| `npm run seed` | Seed development data. |
| `npm run seed:projects` | Add or refresh demo projects. |
| `npm run db:generate:postgres` | Generate the PostgreSQL Prisma Client. |
| `npm run db:deploy:postgres` | Apply reviewed PostgreSQL migrations. |

---

## Testing & Continuous Integration

StakeVault uses Vitest for automated testing.

The GitHub Actions workflow runs:

- Prisma Client generation.
- ESLint checks.
- TypeScript type checking.
- Vitest test execution.

The production build uses a bundled local Inter font and does not depend on Google Fonts network access.

The application can be validated locally using:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Playwright end-to-end coverage and first-load bundle measurement require additional tooling, a migrated database, and a running application. They are not included in every development environment.

---

## PostgreSQL Deployment

StakeVault currently uses SQLite through `prisma/schema.prisma` for local development and maintains a separate PostgreSQL schema variant under:

```text
prisma/postgresql/
```

Prisma schema providers are compile-time configuration, not runtime environment switches. Therefore, the appropriate schema must be selected when generating the Prisma Client and managing migrations.

### Deployment Preparation

1. Configure the production database connection using `DATABASE_URL`.
2. Configure `APP_URL`, `AUTH_SECRET`, email provider credentials, and a private storage backend.
3. Generate the PostgreSQL Prisma Client.
4. Apply reviewed PostgreSQL migrations.
5. Transfer existing data using an explicit migration script.
6. Preserve identifiers, timestamps, monetary values in paise, ledger ordering, and verification states.
7. Reconcile wallet balances before enabling production writes.
8. Configure private file storage, pledge scheduling, backups, and audit retention.
9. Deploy the Next.js application and verify authorization and private-file access.

### PostgreSQL Commands

Generate the PostgreSQL Prisma Client:

```bash
npm run db:generate:postgres
```

Create a PostgreSQL development migration:

```bash
npm run db:migrate:postgres -- --name <migration>
```

Apply reviewed production migrations:

```bash
npm run db:deploy:postgres
```

For complete migration instructions, refer to:

[PostgreSQL Migration Guide](./docs/POSTGRES_MIGRATION.md)

**Note:** The SQLite and PostgreSQL schema variants must remain aligned.

---

## Current Limitations & Future Improvements

The following deployment considerations should be addressed before operating StakeVault as a production, multi-instance application:

- **Database scalability:** SQLite is intended for local or single-instance development, not concurrent multi-instance production.
- **Storage durability:** Local file storage is not durable across ephemeral hosting deployments.
- **Distributed rate limiting:** Current rate limiting is process-local and requires a shared store for multi-instance deployments.
- **Storage security:** Supabase Storage integration uses a service-role key. Production deployments should apply appropriate access controls and private buckets.
- **End-to-end testing:** Playwright coverage and bundle-size measurement require additional tooling and environment configuration.
- **Schema maintenance:** SQLite and PostgreSQL schema variants must remain synchronized.

Simulated valuations, project backing totals, and leaderboards are educational indicators. They are not financial advice, investment recommendations, or predictions of actual financial performance.

---

## Project Structure

```text
StakeVault/
│
├── .github/
│   └── workflows/
│
├── docs/
│   ├── POSTGRES_MIGRATION.md
│   └── screenshots/
│
├── prisma/
│   ├── migrations/
│   ├── postgresql/
│   └── schema.prisma
│
├── public/
│   └── project-images/
│
├── src/
│   ├── app/
│   ├── actions/
│   ├── components/
│   ├── lib/
│   └── scripts/
│
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── package-lock.json
├── README.md
├── tsconfig.json
└── vitest.config.ts
```

*The tree highlights the main project areas; individual files and additional directories are omitted for readability.*

---

## Screenshots

Add screenshots of the actual application to `docs/screenshots/` to showcase its interface.

| Screenshot | Suggested Content |
|---|---|
| `explore.png` | Project discovery and exploration page. |
| `project-detail.png` | Project details, milestones, and simulated backing. |
| `admin-review.png` | Administrative project review interface. |

---

## Disclaimer

StakeVault is an educational software project developed to demonstrate full-stack application development, project management workflows, simulated financial transactions, role-based authorization, and database design.

It does not provide financial services, process real payments, issue securities, or facilitate actual investments.

All financial values and transactions are simulated.

---

**StakeVault — A platform for student ideas, collaboration, and innovation.**