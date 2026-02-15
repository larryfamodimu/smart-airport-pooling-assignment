BEGIN;

-- Seed is minimal; you can add more via API.
INSERT INTO cab_pools (pickup_time_bucket, status, seat_capacity, luggage_capacity, seats_used, luggage_used, stops)
VALUES
  (date_trunc('minute', now()) + interval '15 minutes', 'OPEN', 4, 8, 0, 0, '[]'::jsonb)
ON CONFLICT DO NOTHING;

COMMIT;
