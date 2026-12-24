# Teamloom — Multi-Tenant SaaS Project Management Platform

[![CI Pipeline](https://github.com/abhishek-k11/Teamloom/actions/workflows/ci.yml/badge.svg)](https://github.com/abhishek-k11/Teamloom/actions/workflows/ci.yml)

Teamloom is a SaaS project management platform built with **Next.js, NestJS, PostgreSQL, Redis, Socket.IO, Stripe, Docker, and CI/CD**.

It includes organization-based multi-tenancy, role-based access control, Kanban task management, real-time notifications, email workflows, Stripe billing, and a responsive dashboard.

**Want to try it?** Follow [Getting started](#getting-started), then log in with the [demo account](#4-log-in): `demo@example.com` / `Demo@12345`.

**Contents:** [Screenshots](#screenshots) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Environment variables](#environment-variables) · [Stripe payments](#stripe-payments) · [Testing](#testing) · [Deployment](#deployment) · [API](#api-endpoints) · [Architecture](#architecture-highlights) · [Known limits](#known-limits)

## Why This Project Stands Out

- **Multi-tenant SaaS architecture** — organization-scoped data isolation
- **Role-based access control** — Admin / Member with guard chain enforcement
- **Kanban board** with drag-and-drop tasks using dnd-kit
- **Real-time notifications** using Socket.IO
- **Email notifications** using Nodemailer
- **Stripe subscription billing** with plans, checkout, customer portal, webhooks, and plan limits (see [Stripe payments](#stripe-payments))
- **JWT auth** with refresh token rotation and theft detection
- **PostgreSQL + Redis** backend architecture
- **Docker-based** local and production setup
- **CI/CD pipeline** with GitHub Actions

---

## Screenshots

### Dashboard & Analytics

**Overview** — Stats cards, task flow over time, and status mix.

![Dashboard overview with metrics and charts](screenshots/dashboard/1.png)

**Operational view** — Workflow health, activity feed, priority mix, deadlines, and "My work."

![Dashboard with workflow health and activity](screenshots/dashboard/2.png)

### Kanban Board

![Kanban task board](screenshots/dashboard/tasks.png)

### Projects

**Project grid** — Workspace projects with search and card layout.

![Projects grid](screenshots/dashboard/projects.png)

**Project detail** — Single project header with board/table switcher and Kanban columns.

![Project detail board view](screenshots/dashboard/project-detail.png)

### Organization Members

**Organizations** — Active workspace, metadata, and team access summary.

![Organizations workspace](screenshots/dashboard/organization.png)

**Team roster** — Members and pending invitations with role badges.

![Team members and invitations](screenshots/dashboard/organization-2.png)

**Invite member** — Modal with email, role, and send invitation.

![Invite member modal](screenshots/dashboard/send-invitation.png)

### Billing

**Plans** — Current plan, usage, and upgrades through Stripe.

![Billing page with plans](screenshots/dashboard/billing.png)

### Real-Time Notifications

![Notification dropdown](screenshots/dashboard/notifications.png)

### Authentication

Split-panel auth with shared branding.

![Login](screenshots/auth/login.png)

![Create workspace — registration](screenshots/auth/register.png)

![Forgot password](screenshots/auth/forgot-password.png)

### Mobile & Responsive

![Mobile dashboard](screenshots/mobile-view/dashboard.png)
![Mobile project list](screenshots/mobile-view/project-list.png)
![Mobile project detail](screenshots/mobile-view/project-detail.png)
![Mobile organizations](screenshots/mobile-view/organization.png)

---

## Use Teamloom as a Reference For

- Building multi-tenant SaaS apps
- Structuring a Next.js + NestJS monorepo
- Implementing organization-based RBAC
- Adding real-time notifications with Socket.IO
- Designing project/task management workflows
- Integrating Stripe billing architecture
- Setting up Docker and CI/CD for full-stack apps

---

## Tech Stack

| Layer                     | Technology                                                  |
| ------------------------- | ----------------------------------------------------------- |
| **Frontend**        | Next.js 15, React 19, TypeScript, Tailwind CSS 4            |
| **State**           | Zustand (client state), TanStack React Query (server state) |
| **Realtime Client** | Socket.IO Client                                            |
| **Drag & Drop**     | dnd-kit                                                     |
| **Backend**         | NestJS 11, TypeScript                                       |
| **Database**        | PostgreSQL 16, TypeORM                                      |
| **Cache**           | Redis 7, ioredis                                            |
| **Queue**           | BullMQ (separate worker process)                            |
| **WebSocket**       | Socket.IO via NestJS Gateway                                |
| **Email**           | Nodemailer with SMTP                                        |
| **Billing**         | Stripe SDK v22                                              |
| **Auth**            | JWT + Passport + argon2                                     |
| **Logging**         | Pino (structured JSON)                                      |

---

## Project Structure

```
Teamloom/
├── frontend/                    # Next.js 15 App Router
│   └── src/
│       ├── app/                 # Pages (auth, dashboard)
│       ├── components/          # UI components + layout
│       ├── features/            # Feature modules (tasks, projects, orgs)
│       ├── hooks/               # Shared hooks
│       ├── lib/                 # API client, utils, socket
│       ├── store/               # Zustand stores
│       └── types/               # TypeScript interfaces
│
├── backend/                     # NestJS 11 API
│   └── src/
│       ├── modules/
│       │   ├── auth/            # JWT, refresh tokens, login/register
│       │   ├── users/           # User management
│       │   ├── organizations/   # Multi-tenant orgs, memberships, invites
│       │   ├── projects/        # Project CRUD
│       │   ├── tasks/           # Task CRUD with assignment
│       │   ├── activity/        # Audit logging
│       │   ├── realtime/        # WebSocket gateway
│       │   ├── notifications/   # In-app notification system
│       │   ├── mail/            # Nodemailer email service
│       │   ├── billing/         # Stripe subscriptions
│       │   └── health/          # Health checks
│       ├── infrastructure/      # Database, Redis, Queue
│       ├── common/              # Guards, filters, decorators
│       └── shared/              # Enums, interfaces, errors
│
├── docs/                        # Product brief, system design, backend guide
├── nginx/                       # Reverse proxy config for production
├── screenshots/                 # Images used in this README
├── scripts/                     # check.ps1, deploy.sh, rollback.sh
├── docker-compose.yml           # Local stack: database, Redis, API, worker
└── docker-compose.prod.yml      # Production stack, behind nginx
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- Docker Desktop, or your own PostgreSQL 16+ and Redis 7+

### 1. Clone and start the database

```bash
git clone https://github.com/abhishek-k11/Teamloom.git
cd Teamloom
docker compose up -d postgres redis
```

Skip the last command if you run PostgreSQL and Redis yourself. In that case, create an empty database named `teamloom` (the default in `.env.example`).

### 2. Start the backend

```bash
cd backend
cp .env.example .env          # Works as it is with the Docker database
npm install
npm run migration:run         # Create database tables
npm run start:dev             # API on port 3000
```

The background worker sends payment-failed emails and is optional in development. Run it in another terminal with `npm run start:worker:dev`.

### 3. Start the frontend

In a second terminal, from the project folder:

```bash
cd frontend
npm install
npm run dev                   # Website on port 3001
```

### 4. Log in

**Quickest: use the demo account.** It comes with a workspace, a team, 4 projects and 24 tasks. Create it once, from the `backend` folder:

```bash
npm run seed:demo
```

Then log in at `http://localhost:3001/login`:

|                    |                      |
| ------------------ | -------------------- |
| **Email**    | `demo@example.com` |
| **Password** | `Demo@12345`       |

The password is public, so the command refuses to run in production.

**Or create your own account:**

1. Open `http://localhost:3001/register` and sign up.
2. Verify your email. If you have set up SMTP, use the link you receive. Without SMTP no email is sent, so mark local accounts as verified instead (development only), from the project folder:
   ```bash
   docker compose exec postgres psql -U postgres -d teamloom -c "UPDATE users SET email_verified_at = now()"
   ```
3. Log in, create a workspace if you don't have one yet, then add a project and tasks.

### Stop the app

Press `Ctrl+C` in each terminal, then run `docker compose down`. Your data is kept.

---

## Environment Variables

### Backend (.env)

```bash
# Server
PORT=3000
NODE_ENV=development
TRUST_PROXY=0                 # Set to 1 behind nginx, so rate limits use the real visitor IP

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=teamloom

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Auth
JWT_SECRET=your-secret-key-at-least-32-characters-long
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d

# Email (SMTP) - Optional, logs emails when not configured
SMTP_HOST=localhost
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=Teamloom <noreply@example.com>

# Stripe (optional in development)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_ID_PRO=
STRIPE_PRICE_ID_ENTERPRISE=
STRIPE_PORTAL_CONFIGURATION_ID=
FRONTEND_URL=http://localhost:3001
```

For cloud PostgreSQL or Redis, see the `DB_SSL`, `REDIS_PASSWORD` and `REDIS_TLS` notes in `backend/.env.example`.

### Frontend (.env.local)

Optional. These are the defaults:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
```

---

## Stripe Payments

Optional. Without Stripe keys the app works fully, the billing page says payments are off, and no plan limits apply.

To try upgrades with test cards and no real money:

1. Create a [Stripe](https://dashboard.stripe.com/register) account and copy the **secret key** of its test environment. It starts with `sk_test_`. In some countries, such as India, new Stripe accounts are [by invitation only](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india).
2. Put it in `backend/.env`. Never commit this file or share the key.
   ```bash
   STRIPE_SECRET_KEY=sk_test_...
   ```
3. From the `backend` folder, create the plans in Stripe. This also saves their IDs in `backend/.env`.
   ```bash
   npm run stripe:setup
   ```
4. Restart the backend, open **Billing** in the app and choose **Upgrade to Pro**.
5. Pay with the test card `4242 4242 4242 4242`, any future date and any CVC.

| Plan | Price per month | Projects | Members, including pending invites |
|------|-----------------|----------|---------|
| Free | $0 | 3 | 5 |
| Pro | $29 | 50 | 50 |
| Enterprise | $99 | 500 | 500 |

Limits stop new projects and invites. They never remove existing ones. The demo workspace has 4 projects, so it is already over the Free limit.

**Webhooks** tell the app about renewals, failed payments and cancellations. They are not needed to try an upgrade, because the billing page checks with Stripe when you come back. To receive them on your computer, run the [Stripe CLI](https://docs.stripe.com/stripe-cli) and put the `whsec_` value it prints in `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:3000/api/v1/billing/webhooks/stripe
```

In production, add that address on your own domain as a webhook in Stripe with these events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`.

---

## Email Notification Setup

### Using Nodemailer with SMTP

Teamloom uses Nodemailer for transactional emails. Configure SMTP credentials in your backend `.env`:

```bash
SMTP_HOST=smtp.gmail.com      # Or any SMTP provider
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=Teamloom <noreply@yourdomain.com>
```

### Testing with Mailtrap/Ethereal

For development, use [Mailtrap](https://mailtrap.io) or [Ethereal](https://ethereal.email):

```bash
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=your-mailtrap-user
SMTP_PASS=your-mailtrap-pass
```

### Email Events

| Event                    | Email Sent To         | Content                                     |
| ------------------------ | --------------------- | ------------------------------------------- |
| User signs up            | Their own email       | Link to verify the account                  |
| Password reset requested | Account email         | Link to choose a new password               |
| Admin invites a user     | Invited email address | Invitation with accept link                 |
| Task assigned to user    | Assigned user's email | Task title, description, priority, due date |
| Task reassigned          | Newly assigned user   | Same as above                               |
| A subscription payment fails | Workspace admins | Date to update the card by, link to billing |

When SMTP is not configured, emails are not sent. The API logs only the recipient and subject.

---

## WebSocket Notifications

Teamloom uses Socket.IO for real-time notifications:

1. **Connection**: Client connects with JWT token in handshake auth
2. **Rooms**: Users join `user:{id}` (personal) and `org:{orgId}` (team) rooms
3. **Events**: Domain events (task.created, task.updated, member.joined) broadcast to org rooms
4. **Notifications**: Task assignments and member joins create persistent notifications
5. **Frontend**: Bell icon with unread count, dropdown with notification list

---

## Testing

```bash
cd backend
npm test                      # Unit tests
npm run lint:check
npm run build

cd ../frontend
npm run type-check
npm run lint
npm run build
```

On Windows, one script checks everything, including a full Docker run with its own temporary data. Close the app and run `docker compose down` first:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check.ps1
```

GitHub Actions checks and builds the backend and the frontend on every push to `main`, then publishes the backend Docker image.

---

## Deployment

The backend runs from the image that GitHub Actions publishes to GitHub Container Registry, behind nginx on port 80:

```bash
cp .env.production.example .env.production    # Fill in real values
bash scripts/deploy.sh                        # Pulls the image, starts it, waits for the health check
```

- `scripts/rollback.sh` returns to an earlier version.
- `docker-compose.prod.yml` starts its own PostgreSQL and Redis.
- Add HTTPS in front of nginx before real use.
- Host the frontend separately, for example on Vercel with `frontend` as the root directory. Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` there to your API address.

---

## API Endpoints

All paths start with `/api/v1`. Import `backend/postman/Teamloom-API.postman_collection.json` into Postman to try them.

### Authentication

| Method     | Path                                | Description                         |
| ---------- | ----------------------------------- | ----------------------------------- |
| POST       | `/auth/register`                  | Create an account                   |
| POST       | `/auth/verify-email`              | Verify email with the emailed token |
| POST       | `/auth/resend-verification-email` | Send the verification email again   |
| POST       | `/auth/login`                     | Log in                              |
| POST       | `/auth/refresh`                   | Get new tokens                      |
| POST       | `/auth/forgot-password`           | Email a password reset link         |
| POST       | `/auth/reset-password`            | Set a new password                  |
| GET, PATCH | `/auth/me`                        | Get or update your profile          |
| POST       | `/auth/logout`                    | Log out                             |

### Organizations and invitations

| Method    | Path                                   | Description                           |
| --------- | -------------------------------------- | ------------------------------------- |
| GET, POST | `/organizations`                     | List yours or create one              |
| POST      | `/organizations/switch`              | Change the active organization        |
| GET       | `/organizations/current`             | Get the active organization           |
| GET       | `/organizations/members`             | List members                          |
| DELETE | `/organizations/members/{userId}` | Remove a member (admin) |
| GET, POST | `/organizations/invites`             | List or send invites (sending: admin) |
| POST      | `/organizations/invites/{id}/resend` | Send an invite again (admin)          |
| DELETE | `/organizations/invites/{id}` | Cancel an invite (admin) |
| GET       | `/invitations/validate`              | Check an invite token                 |
| POST      | `/invitations/accept`                | Join with an invite token             |

### Projects, tasks and activity

| Method             | Path                     | Description                                     |
| ------------------ | ------------------------ | ----------------------------------------------- |
| GET, POST          | `/projects`            | List or create projects                         |
| GET, PATCH, DELETE | `/projects/{id}`       | Get, update or delete a project (delete: admin) |
| GET, POST          | `/projects/{id}/tasks` | List or create tasks in a project               |
| GET                | `/tasks`               | List all tasks, with filters                    |
| GET, PATCH, DELETE | `/tasks/{id}`          | Get, update or delete a task                    |
| GET                | `/activity`            | Activity feed                                   |

### Notifications

| Method | Path                            | Description        |
| ------ | ------------------------------- | ------------------ |
| GET    | `/notifications`              | List notifications |
| GET    | `/notifications/unread-count` | Get unread count   |
| POST   | `/notifications/{id}/read`    | Mark as read       |
| POST   | `/notifications/read-all`     | Mark all as read   |

### Billing and health

| Method | Path | Description |
|--------|------|-------------|
| GET | `/billing/overview` | Plan, usage and available plans |
| GET | `/billing/plans` | List plans |
| GET | `/billing/subscription` | Current subscription |
| GET | `/billing/entitlements`, `/billing/usage` | Plan limits and usage |
| POST | `/billing/checkout-session` | Start a Stripe checkout (admin) |
| POST | `/billing/portal-session` | Open the Stripe customer portal (admin) |
| POST | `/billing/sync` | Refresh the plan from Stripe (admin) |
| POST | `/billing/webhooks/stripe` | Stripe webhook |
| GET | `/health` | Database and Redis health |

---

## Architecture Highlights

### Request Flow

```
Client -> Next.js -> NestJS API
                        |
                   Guard Chain:
                   Throttler -> JWT -> OrgMembership -> Roles
                        |
                   Service Layer -> PostgreSQL
                        |
                   Domain Event Bus
                    /          \
              BullMQ         Socket.IO
              Queue          Broadcast
                |
              Worker
           (audit log)
```

### Multi-Tenant Isolation

- Organization ID validated at guard layer, not query layer
- Services read org context from validated request, never from user input
- Membership checked with 3-tier cache for performance

### Event-Driven Architecture

- All mutations emit domain events
- Events consumed by: Activity Logger, WebSocket Broadcaster, Notification Creator, Email Sender
- The background worker sends payment-failed emails from a queue, and tries again if the mail server is down

---

## Known Limits

- **No real payment has been made yet.** Billing is tested against a local stand-in for Stripe, so try it with a test key before taking real money.
- **Test coverage is small.** Unit tests cover login token reuse, Stripe billing, plan limits and workspace members only.

---

## Contributing

Contributions are welcome! Please read the [Contributing Guide](CONTRIBUTING.md) before submitting a pull request.

See the [open issues](https://github.com/abhishek-k11/Teamloom/issues) for a list of known issues and planned features.

---

## License

[MIT](LICENSE)
