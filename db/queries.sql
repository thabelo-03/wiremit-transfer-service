-- Reporting queries for the transfers service.
-- "This month" is the calendar month in Harare time (Africa/Harare, UTC+2),
-- not the database server's time zone.

-- (a) PENDING transfers older than 1 hour, with customer and recipient names.
--     Oldest first, because those are the most urgent to investigate.
SELECT
    t.id                              AS transfer_id,
    c.full_name                       AS customer_name,
    r.full_name                       AS recipient_name,
    t.amount,
    t.fee,
    t.total,
    t.created_at,
    date_trunc('minute', now() - t.created_at) AS pending_for
FROM transfers t
JOIN customers  c ON c.id = t.customer_id
JOIN recipients r ON r.id = t.recipient_id
WHERE t.status = 'PENDING'
  AND t.created_at < now() - interval '1 hour'
ORDER BY t.created_at;


-- (b) Total amount and total fees per customer for this month, highest first.
--     FAILED and CANCELLED transfers are left out: no money moved and no fee
--     was earned. (Remove that line to count every attempt.)
--     Month boundaries are worked out in Harare local time, then compared with
--     created_at directly so the (customer_id, created_at) index stays usable.
WITH this_month AS (
    SELECT date_trunc('month', now() AT TIME ZONE 'Africa/Harare') AS local_start
)
SELECT
    c.id              AS customer_id,
    c.full_name       AS customer_name,
    COUNT(*)          AS transfer_count,
    SUM(t.amount)     AS total_amount,
    SUM(t.fee)        AS total_fees
FROM transfers t
JOIN customers c ON c.id = t.customer_id
CROSS JOIN this_month m
WHERE t.status IN ('PENDING', 'PAID')
  AND t.created_at >= m.local_start AT TIME ZONE 'Africa/Harare'
  AND t.created_at <  (m.local_start + interval '1 month') AT TIME ZONE 'Africa/Harare'
GROUP BY c.id, c.full_name
ORDER BY total_amount DESC, c.id;


-- (c) Customers who have never sent a transfer (of any status).
SELECT
    c.id,
    c.full_name,
    c.email,
    c.created_at
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM transfers t
    WHERE t.customer_id = c.id
)
ORDER BY c.id;
