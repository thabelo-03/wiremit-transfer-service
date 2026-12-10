-- Sample data (fictional people, example.com emails, made-up phone numbers).
--
-- Loaded straight after schema.sql into an empty database, so the identity
-- columns hand out ids 1, 2, 3... in insert order. The ids used below rely on that.
--
-- Transfer dates are relative to now() so the queries in queries.sql always
-- have something to show, whenever the data is loaded.

INSERT INTO customers (full_name, email, phone) VALUES
    ('Thabelo Dumani',     'thabelo.dumani@example.com',     '+263771000001'),  -- id 1
    ('Rudo Chikwanha',  'rudo.chikwanha@example.com',  '+263771000002'),  -- id 2
    ('Farai Ndlovu',    'farai.ndlovu@example.com',    '+263771000003'),  -- id 3
    ('Nyasha Mutasa',   'nyasha.mutasa@example.com',   '+263771000004');  -- id 4, never sends

INSERT INTO recipients (customer_id, full_name, phone, country_code) VALUES
    (1, 'Chipo Moyo',         '+263772000001', 'ZW'),  -- id 1
    (1, 'Thabelo Dumani',       '+263772000002', 'ZW'),  -- id 2
    (2, 'Blessing Chikwanha', '+27820000003',  'ZA'),  -- id 3
    (3, 'Kudzai Ndlovu',      '+263772000004', 'ZW'),  -- id 4
    (4, 'Simba Mutasa',       '+263772000005', 'ZW');  -- id 5

-- fee = max(2.00, 3% of amount rounded to the cent); total = amount + fee
INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status, created_at, updated_at) VALUES
    (1, 1,  100.00,  3.00,  103.00, 'PAID',      now() - interval '3 days',     now() - interval '3 days'),
    (1, 2,   50.00,  2.00,   52.00, 'PAID',      now() - interval '2 days',     now() - interval '2 days'),
    (1, 1,  250.00,  7.50,  257.50, 'PENDING',   now() - interval '3 hours',    now() - interval '3 hours'),
    (1, 2, 1000.00, 30.00, 1030.00, 'CANCELLED', now() - interval '1 day',      now() - interval '23 hours'),
    (2, 3,   66.67,  2.00,   68.67, 'PENDING',   now() - interval '90 minutes', now() - interval '90 minutes'),
    (2, 3,  500.00, 15.00,  515.00, 'PAID',      now() - interval '4 days',     now() - interval '4 days'),
    (2, 3,   10.00,  2.00,   12.00, 'FAILED',    now() - interval '6 hours',    now() - interval '6 hours'),
    (2, 3,  300.00,  9.00,  309.00, 'PENDING',   now() - interval '10 minutes', now() - interval '10 minutes'),
    (3, 4,   75.50,  2.27,   77.77, 'PAID',      now() - interval '1 day',      now() - interval '1 day'),
    (3, 4,  200.00,  6.00,  206.00, 'PAID',      now() - interval '45 days',    now() - interval '45 days'),
    (3, 4,  120.00,  3.60,  123.60, 'PENDING',   now() - interval '30 minutes', now() - interval '30 minutes'),
    (1, 1,  400.00, 12.00,  412.00, 'PAID',      now() - interval '60 days',    now() - interval '60 days');
