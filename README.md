# Restaurant Admin Panel

A Next.js (App Router) + TypeScript + Tailwind admin dashboard for the `restaurant-backend` Fastify API.

## Features
- Staff login (admin/manager only) using the backend's JWT auth
- Dashboard: today's orders/revenue snapshot + status breakdown
- Orders: list, filter by status, view detail, move through the status workflow (accept/reject/preparing/ready/served/complete)
- Menu: categories + items (create/edit/delete, availability toggle)
- Tables: create tables, regenerate QR tokens, delete
- Staff: add/deactivate/remove staff (admin only)
- Customers: guest sessions with order counts and spend
- Reports: date-range sales chart, top items, payment breakdown
- Settings: restaurant profile, tax/service charge, open/closed toggle (admin only)

## Setup

```bash
npm install
cp .env.local.example .env.local   # point NEXT_PUBLIC_API_URL at your backend
npm run dev
```

The app expects the `restaurant-backend` server running (default `http://localhost:4000`) with `CORS_ORIGIN` including this app's origin (e.g. `http://localhost:3000`).

Log in with the seeded admin (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from the backend's `.env`, default `admin@restaurant.com` / `Admin@12345`).

## Structure
- `src/lib/api.ts` — fetch wrapper, JWT storage, error handling
- `src/lib/auth-context.tsx` — auth state, login/logout, guards non-admin/manager roles out
- `src/lib/types.ts` — TypeScript types mirroring backend responses
- `src/app/(protected)/*` — dashboard pages behind the auth guard, rendered inside `Sidebar`
- `src/app/login` — login page

## Notes
- Only `admin` and `manager` staff roles can sign in here; waiter/kitchen accounts are rejected client-side (the backend itself still enforces role checks on every admin route).
- Menu item images and add-on groups exist on the backend but aren't wired into the UI yet — the `MenuItem`/`AddonGroup` types are ready if you want to extend the menu page.
