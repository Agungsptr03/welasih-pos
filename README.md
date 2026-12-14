# Welasih Coffee POS

Full-stack point-of-sale system for Welasih Coffee, built with Next.js 14, React 18, Express.js, Chart.js, and Node.js built-in tests. The frontend runs in local demo mode by default and can connect to the Express API when `NEXT_PUBLIC_API_URL` is configured and the API is reachable.

## Architecture

- `frontend/`: Next.js App Router UI, POS terminal, dashboard, reports, inventory, customer and team management.
- `frontend/lib/store.js`: localStorage-backed demo data, BOM stock checks, order lifecycle, loyalty, and reporting.
- `frontend/lib/api.js`: API client with local demo fallback.
- `backend/`: Express API, in-memory store, password hashing, signed bearer tokens, rate limiting, and role guards.
- `backend/data/`: Welasih Coffee products, ingredient catalog, employees, customers, discounts, and settings.

## Roles

| Capability | Admin | Cashier |
|---|---:|---:|
| Read catalog, customers, discounts | Yes | Yes |
| Create orders and manage shifts | Yes | Yes |
| Create/update/delete products and ingredients | Yes | No |
| Stock opname | Yes | No |
| Create/update/delete discounts | Yes | No |
| Employee and role management | Yes | No |
| Void completed orders | Yes | No |
| Read audit logs | Yes | No |

## BOM and HPP

Products contain recipes with ingredient quantities. Variant recipes are checked independently. The cart stock engine sums shared ingredient usage across all cart lines before allowing a quantity increase. Unit HPP is the recipe quantity multiplied by each ingredient's `costPerUnit`; gross profit is net sales less HPP, and margin is gross profit divided by net sales.

## Security

- Passwords use salted `scryptSync` hashes and constant-time verification.
- Bearer tokens are HMAC-SHA256 signed and include subject, role, and expiry.
- Protected routes authenticate tokens; admin-only actions enforce role checks.
- Employee responses omit password hashes.
- Product, employee, discount, customer, and settings writes use explicit field whitelists.
- Express applies security headers, strict single-origin CORS, JSON size limits, and in-memory IP rate limits.

## Local Run

Install dependencies:

```sh
cd backend && npm install
cd ../frontend && npm install
```

Run the API in one terminal:

```sh
cd backend
npm start
```

Run Next.js in another terminal:

```sh
cd frontend
npm run dev
```

The demo login buttons work without the backend. Backend demo credentials: `admin` / `admin123` and `ratna` / `kasir123`. Set `JWT_SECRET` to a long random value outside local development.

## Tests and Build

```sh
cd backend && npm test
cd ../frontend && npm run lint && npm test && npm run build
```

## Vercel Deployment

Deploy `frontend/` with **Root Directory: `frontend`**. Leave `NEXT_PUBLIC_API_URL` unset to use local demo mode, or set it to an HTTPS Express API origin to enable hybrid API mode. The Express API is a separate deployment and should use a strong `JWT_SECRET` and matching `CORS_ORIGIN`.
