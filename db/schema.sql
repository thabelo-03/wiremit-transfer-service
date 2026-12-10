-- Wiremit transfers service: database schema (PostgreSQL 12+)
--
-- Money is stored as NUMERIC(12, 2): exact decimal arithmetic, never floats.
-- All timestamps are TIMESTAMPTZ so they represent an exact moment in time,
-- whatever the server or client time zone is.

CREATE TABLE customers (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name   VARCHAR(150) NOT NULL CHECK (btrim(full_name) <> ''),
    email       VARCHAR(255) NOT NULL UNIQUE,
    phone       VARCHAR(20),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE recipients (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id  BIGINT       NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    full_name    VARCHAR(150) NOT NULL CHECK (btrim(full_name) <> ''),
    phone        VARCHAR(20)  NOT NULL,
    country_code CHAR(2)      NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),

    -- Lets transfers reference (customer_id, recipient_id) as a pair, so the
    -- database itself guarantees a recipient belongs to the sending customer.
    UNIQUE (customer_id, id)
);

CREATE INDEX idx_recipients_customer_id ON recipients (customer_id);

CREATE TABLE transfers (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id   BIGINT        NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    recipient_id  BIGINT        NOT NULL,
    amount        NUMERIC(12, 2) NOT NULL CHECK (amount BETWEEN 10.00 AND 1000.00),
    fee           NUMERIC(12, 2) NOT NULL CHECK (fee >= 0),
    total         NUMERIC(12, 2) NOT NULL,
    status        VARCHAR(10)   NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),

    CONSTRAINT transfers_total_is_amount_plus_fee CHECK (total = amount + fee),
    CONSTRAINT transfers_recipient_belongs_to_customer
        FOREIGN KEY (customer_id, recipient_id)
        REFERENCES recipients (customer_id, id) ON DELETE RESTRICT
);

-- "A customer's transfers, newest first" (GET /customers/{id}/transfers, query b).
CREATE INDEX idx_transfers_customer_created ON transfers (customer_id, created_at DESC);

-- "PENDING transfers older than 1 hour" (query a). Partial index stays small
-- because most transfers leave the PENDING state quickly.
CREATE INDEX idx_transfers_pending_created ON transfers (created_at) WHERE status = 'PENDING';
