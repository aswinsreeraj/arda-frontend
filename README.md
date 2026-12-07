# ARDA Frontend Console

The **ARDA Frontend Console** is the web management interface for the ARDA autonomous agent governance platform. It provides dedicated role-based consoles for platform super administrators, organization administrators, agent developers, and human calibration reviewers.

---

## Current Project Status

- **Role-Based Consoles & Live Telemetry**: Full workspaces for Super Admin (`/platform` with live health checks, tenant controls, cluster config, audit log, and embedded Grafana dashboards), Company Admin (`/org`), Agent Developer (`/agents` & runs), and Reviewer (`/reviews` with tenant-scoped WebSocket streaming via `/ws/reviews`).
- **End-to-End Request Tracing**: Frontend requests propagate W3C TraceContext headers (`services/telemetry.ts`) into the Go API Gateway and downstream services.
- **Automated Testing & Quality Gates**: Configured with **Vitest** (`v5`), **React Testing Library**, **jsdom**, **Oxlint**, and **TypeScript** (`tsc -b`), covering auth, agents, execution, audit trail, review queue, and Grafana dashboard embedding (`src/test/`).
- **Cloud Hosting Ready**: Configured for Vercel deployment ([`vercel.json`](./vercel.json)) with SPA history rewrites and `/temporal-api/*` proxying to the cloud Temporal UI endpoint.

---

## 1. Role-Based Consoles

ARDA enforces strict role-based access control (RBAC). Upon signing in, users are automatically routed to their role's primary operational workspace:

| Role | Landing Path | Core Capabilities |
| :--- | :--- | :--- |
| **Super Admin** | `/platform` | Cluster-wide tenant administration, real-time platform health, organization suspension & reactivation, global cluster configuration, operator provisioning, platform audit trail, and embedded Grafana observability dashboards. |
| **Company Admin** | `/org` | Tenant member directory, role promotions, team invitations, and organization credential management (Vault BYOK). |
| **Agent Developer** | `/agents` | Agent registration, version configuration (LLM provider, execution mode, system prompt, baseline confidence threshold, MCP tool servers), and run inspection. |
| **Reviewer** | `/reviews` | Human-in-the-Loop review queue, live WebSocket escalation updates, confidence gate escalations, precedent similarity inspection, decision resolution (Approve / Reject), and conflict audit trail. |

---

## 2. Tech Stack & Architecture

- **UI Framework**: [React 19](https://react.dev/) with [TypeScript](https://www.typescriptlang.org/)
- **Build Engine**: [Vite](https://vite.dev/) v8 with fast HMR, dev API/WS/Grafana proxies, and optimized production bundles
- **State Management**:
  - **Server State**: [@tanstack/react-query](https://tanstack.com/query) v5 for caching, background refetching, and mutation invalidation
  - **Client State**: [Zustand](https://github.com/pmndrs/zustand) v5 for persistent user identity, JWT session storage, and role routing
- **Forms & Validation**: React Hook Form + Zod (`@hookform/resolvers`)
- **Observability**: `@opentelemetry/api` W3C trace context propagation
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v3 with a dark-mode first, high-density operations palette
- **Testing**: Vitest, React Testing Library, `@testing-library/jest-dom`, `jsdom`
- **Icons**: [Lucide React](https://lucide.dev/)

---

## 3. Getting Started

### Prerequisites

- Node.js 20+
- npm or pnpm
- Running ARDA Gateway service (`http://127.0.0.1:8000`)

### Installation & Development

```bash
# Install dependencies
npm install

# Start local development server (defaults to port 5174)
npm run dev

# Run unit and component tests (Vitest)
npm test

# Run Oxlint static checks
npm run lint

# Type-check (tsc -b) and build for production
npm run build
```

---

## 4. Environment Variables

Create a `.env` or `.env.local` file in the root of `arda-frontend` (see [`.env.example`](./.env.example)):

```env
# URL of the ARDA API Gateway (use relative /api/v1 with Vite proxy in local dev)
VITE_API_BASE_URL=/api/v1

# WebSocket Gateway base URL for live review queue events (client appends /ws/reviews)
VITE_WS_BASE_URL=ws://localhost:8000

# Direct link to Temporal Web UI for workflow execution trees
VITE_TEMPORAL_UI_URL=http://localhost:8233

# Optional Grafana URL for Super Admin embedded dashboards (defaults to http://localhost:3001 in local proxy)
VITE_GRAFANA_URL=http://localhost:3001

# Backend target used by Vite dev server proxy (defaults to http://localhost:8000)
VITE_BACKEND_URL=http://localhost:8000
```

---

## 5. Directory Structure

```
src/
├── app/
│   └── router/          # Route definitions and role-based route guards
├── components/          # TopNav, modals, badges, and shared UI primitives
├── features/
│   ├── agents/          # Agent registration, versioning, MCP configuration
│   ├── audit/           # Execution and tool invocation audit trail
│   ├── auth/            # Auth store, JWT persistence, login & signup state
│   ├── organization/    # Member directory, invitations, role management
│   ├── platform/        # Super admin health, tenant controls, cluster config, Grafana tab
│   ├── resilience/      # Error boundaries and resilience components
│   ├── reviews/         # Human-in-the-Loop review queue, WebSocket hook, case resolution
│   ├── runs/            # Dispatcher modal, run history, and execution inspector
│   └── theme/           # Theme provider and palette utilities
├── pages/
│   ├── auth/            # Login, registration, and OTP verification pages
│   ├── docs/            # Platform reference views
│   ├── guide/           # Interactive developer onboarding guide
│   └── landing/         # ARDA product overview and architecture diagrams
├── services/
│   ├── api.ts           # Axios client configured with JWT & traceparent interceptors
│   └── telemetry.ts     # W3C TraceContext generation & propagation helpers
└── test/                # Vitest + React Testing Library test suites
```
