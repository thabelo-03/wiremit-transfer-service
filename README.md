# Wiremit Transfers Service

First version of Wiremit's USD transfers service. Customers send money in USD (between USD 10.00 and USD 1,000.00) to their saved recipients, paying a 3% fee with a USD 2.00 minimum.

## Where I focused and why

I focused on **backend correctness, data integrity, security/authorization, and a reproducible Docker/CI setup**, paired with a **clean web UI**:

- **Exact money arithmetic**: All fee and total calculations run in integer cents (`src/money.js`, `src/fee.js`) and are stored in PostgreSQL as `NUMERIC(12, 2)`, avoiding floating-point drift.
- **Database-enforced invariants**: `db/schema.sql` uses a composite foreign key `(customer_id, recipient_id)` so the database itself guarantees a recipient belongs to the sending customer, plus `CHECK` constraints for status values, amount bounds, and `total = amount + fee`.
- **Safe concurrency**: `PATCH /transfers/:id/cancel` uses a single atomic `UPDATE ... WHERE id = $1 AND status = 'PENDING'`, tested with concurrent requests so two simultaneous cancels cannot both succeed.
- **Security & authorization**: Signed HMAC-SHA256 session tokens (`HttpOnly; SameSite=Strict` cookies and `Bearer` headers), customer-scoped ownership checks (`403 Forbidden` if a signed-in customer accesses another customer's transfers or recipients), login rate limiting, and strict security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
- **Web UI (`public/`)**: A lightweight single-page app served at `http://localhost:3000/` with sign-in, live fee calculation, input validation, status filtering, and transfer cancellation.
- **Real integration tests**: Tests run against a real PostgreSQL database (reset from `schema.sql` and `seed.sql` on every run) as well as unit tests for fee logic, auth tokens, and health checks, wired into GitHub Actions alongside a full Docker Compose smoke test.

## Assumptions

- **Currency**: All amounts are in USD with at most 2 decimal places.
- **Fee rounding**: 3% of the amount is rounded half-up to the nearest cent (e.g. `75.50` -> `2.265` -> `2.27`), with a minimum fee of `2.00`.
- **Monthly totals (`db/queries.sql` query b)**: "This month" uses `Africa/Harare` (UTC+2) calendar month boundaries rather than the database server's timezone, and includes only `PENDING` and `PAID` transfers (excluding `FAILED` and `CANCELLED` where no money moved).
- **Authentication & authorization**: The web UI signs in via `POST /auth/login` using the `DEMO_PASSCODE` configured in `.env` (copied from `.env.example`) and enforces customer ownership (`403` on cross-customer access). `AUTH_REQUIRED` defaults to `false` so the unauthenticated API contract in Task 3 works out of the box; set `AUTH_REQUIRED=true` in `.env` to require authentication (`401`) on all transfer and customer endpoints.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) (with Docker Compose)
- Node.js 20+ (only needed if running tests or the API directly outside Docker)

## Start the service (Docker Compose)

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

2. Start PostgreSQL and the API with one command:

   ```bash
   docker compose up -d --build --wait
   ```

   On first start, PostgreSQL automatically loads `db/schema.sql` and `db/seed.sql`.

3. Verify the service is healthy and open the web UI:

   ```bash
   curl http://localhost:3000/health
   ```

   Expected response: `{"status":"ok"}`.
   Open **http://localhost:3000/** in your browser to use the web app (sign in with any seeded customer email from `db/seed.sql` and the `DEMO_PASSCODE` set in your `.env`).

To stop and remove the containers (add `-v` to wipe the database volume and start completely fresh):

```bash
docker compose down -v
```

## Run the tests

Unit tests run without a database; integration tests create and reset `TEST_DB_NAME` (`wiremit_test` by default) in PostgreSQL using the connection settings in `.env`.

Make sure PostgreSQL is running (e.g. `docker compose up -d db --wait`) and `.env` is present, then run:

```bash
npm install
npm test
```

You can also run them separately:

```bash
npm run test:unit
npm run test:integration
```

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns `{"status":"ok"}` or `503` if PostgreSQL is unreachable |
| `POST` | `/auth/login` | Signs in a customer and sets an `HttpOnly; SameSite=Strict` session cookie + token |
| `POST` | `/auth/logout` | Clears the session cookie |
| `GET` | `/auth/me` | Returns the currently signed-in customer (`401` if not signed in) |
| `POST` | `/transfers` | Creates a `PENDING` transfer (`201`) or `400` on invalid input |
| `GET` | `/transfers/:id` | Returns a single transfer (`200`) or `404` |
| `PATCH` | `/transfers/:id/cancel` | Cancels a `PENDING` transfer (`200`), or `409` if not `PENDING` |
| `GET` | `/customers/:id/transfers` | Lists a customer's transfers newest first; optional `?status=` filter |
| `GET` | `/customers/:id/recipients` | Lists a customer's saved recipients (used by the web UI) |

### Quick walkthrough

```bash
# Create a transfer
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"customerId": 1, "recipientId": 1, "amount": 66.67}'

# Try an invalid transfer (recipient 3 belongs to customer 2, not 1)
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"customerId": 1, "recipientId": 3, "amount": 100}'

# Cancel a PENDING transfer (replace <id> with the created id)
curl -X PATCH http://localhost:3000/transfers/<id>/cancel

# List customer 2's transfers, optionally filtered by status
curl "http://localhost:3000/customers/2/transfers?status=PENDING"
```

## Run the reporting queries

With the Docker Compose stack running:

```bash
docker compose exec -T db psql -U wiremit -d wiremit < db/queries.sql
```

*(In PowerShell: `Get-Content db/queries.sql | docker compose exec -T db psql -U wiremit -d wiremit`)*

## Project structure

```text
├── .github/workflows/ci.yml   # Runs unit + integration tests and Docker Compose smoke test
├── db/
│   ├── schema.sql             # Tables, constraints, and indexes
│   ├── seed.sql               # Sample customers, recipients, and transfers
│   └── queries.sql            # Reporting queries (a), (b), and (c)
├── src/
│   ├── routes/                # Express route handlers (health, transfers, customers)
│   ├── app.js                 # Express app factory (injectable db)
│   ├── config.js              # Environment-based configuration
│   ├── db.js                  # PostgreSQL connection pool
│   ├── errors.js              # HTTP error classes and JSON error handler
│   ├── fee.js                 # Fee calculation in integer cents
│   ├── money.js               # Cents conversion and formatting
│   ├── server.js              # HTTP server entrypoint + graceful shutdown
│   ├── transferService.js     # Transfer business logic and parameterised SQL
│   └── validation.js          # Request validation helpers
├── tests/
│   ├── unit/                  # Fee calculation and health endpoint tests
│   └── integration/           # Full API tests against PostgreSQL
├── .env.example
├── docker-compose.yml
└── Dockerfile
```

## What I would do next

1. **Idempotency keys** on `POST /transfers` so client retries after a network timeout cannot create duplicate transfers.
2. **Per-user password hashing & MFA** (e.g. `argon2id` password hashes in `customers` and `AUTH_REQUIRED=true` by default) to replace the demo passcode used for local review.
3. **Database migrations** (e.g. `node-pg-migrate`) instead of relying on `docker-entrypoint-initdb.d` for schema changes after initial deployment.
4. **Pagination** (`limit` / cursor) on `GET /customers/:id/transfers` as transfer history grows.
5. **Structured JSON logging & request IDs** for tracing requests in production.
6. **Payment processor integration** (background worker / webhook handler) to transition `PENDING` transfers to `PAID` or `FAILED`.
