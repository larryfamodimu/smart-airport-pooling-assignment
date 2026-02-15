BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE request_status AS ENUM ('PENDING','ASSIGNED','CANCELLED','COMPLETED');
CREATE TYPE pool_status AS ENUM ('OPEN','DISPATCHED','CANCELLED');

CREATE TABLE IF NOT EXISTS ride_requests ( 
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 
    idempotency_key TEXT UNIQUE NOT NULL,

    passenger_name TEXT NOT NULL,
  pickup_lat DOUBLE PRECISION NOT NULL,
  pickup_lng DOUBLE PRECISION NOT NULL,

  seats_required INT NOT NULL CHECK (seats_required >= 1 AND seats_required <= 4),
  luggage_units INT NOT NULL CHECK (luggage_units >= 0 AND luggage_units <= 20),

  pickup_time TIMESTAMPTZ NOT NULL,
  pickup_time_bucket TIMESTAMPTZ NOT NULL,

  detour_tolerance_pct DOUBLE PRECISION NOT NULL CHECK (detour_tolerance_pct >= 0 AND detour_tolerance_pct <= 2),

  status request_status NOT NULL DEFAULT 'PENDING',

  assigned_pool_id UUID NULL,
  assigned_price INT NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cab_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  pickup_time_bucket TIMESTAMPTZ NOT NULL,
  status pool_status NOT NULL DEFAULT 'OPEN',

  seat_capacity INT NOT NULL,
  luggage_capacity INT NOT NULL,

  seats_used INT NOT NULL DEFAULT 0,
  luggage_used INT NOT NULL DEFAULT 0,

  -- ordered stops as request IDs
  stops JSONB NOT NULL DEFAULT '[]'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pool_passengers (
  pool_id UUID NOT NULL REFERENCES cab_pools(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES ride_requests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (pool_id, request_id),
  UNIQUE (request_id)
);

CREATE TABLE IF NOT EXISTS cancellation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES ride_requests(id) ON DELETE CASCADE,
  pool_id UUID NULL REFERENCES cab_pools(id) ON DELETE SET NULL,
  reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_requests_status_bucket_created
  ON ride_requests(status, pickup_time_bucket, created_at);

CREATE INDEX IF NOT EXISTS idx_requests_bucket
  ON ride_requests(pickup_time_bucket);

CREATE INDEX IF NOT EXISTS idx_pools_status_bucket
  ON cab_pools(status, pickup_time_bucket);

CREATE INDEX IF NOT EXISTS idx_pool_passengers_pool
  ON pool_passengers(pool_id);

-- Trigger-like updated_at (simple approach: app updates updated_at)
COMMIT;

