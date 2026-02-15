#  Smart Airport Ride Pooling Backend 

![alt text](image.png)

 
### Intelligent, Concurrent, Constraint-Aware Ride Optimization System

A production-grade backend system that dynamically groups airport passengers into shared cabs while optimizing routes, enforcing strict capacity and detour constraints, and maintaining correctness under high concurrency.

Designed for correctness, scalability, and performance.

---

#  Problem Statement

Build a backend system that:

- Groups passengers into shared airport cabs  
- Respects seat and luggage constraints  
- Minimizes total route deviation  
- Enforces per-passenger detour tolerance  
- Handles real-time cancellations  
- Supports 10,000 concurrent users  
- Handles 100 requests per second  
- Maintains latency under 300ms  

---

#  System Overview

Passengers submit ride requests including:

- Pickup coordinates  
- Pickup time  
- Seat requirement  
- Luggage units  
- Detour tolerance  

The system:

1. Buckets requests by pickup time window  
2. Finds compatible candidate pools  
3. Optimizes route insertion with constraint validation  
4. Assigns the passenger atomically  
5. Computes dynamic pricing  

All matching operations are transactionally safe.

---

#  Architecture

```
Client (Web / Mobile)
        |
        v
Express API (Stateless)
        |
        v
Matching Engine (Transactional Logic)
        |
        v
PostgreSQL (Row Locks + Advisory Locks)
```

### Architectural Principles

- Stateless API layer (horizontal scalability)
- Database-enforced consistency
- Bounded matching scope
- Deterministic pricing
- Explicit indexing
- Fail-fast configuration

---

#  Tech Stack & Why It’s the Right Choice

## Node.js (Event-driven concurrency)
- Handles high I/O throughput efficiently
- Excellent for 100+ RPS workloads
- Non-blocking architecture ideal for matching operations

## TypeScript (Safety at Scale)
- Prevents state mutation bugs
- Enforces strict domain modeling
- Reduces runtime failures in concurrency logic

## PostgreSQL (Concurrency Backbone)
- ACID guarantees
- Row-level locking (`FOR UPDATE SKIP LOCKED`)
- Advisory locks for fine-grained coordination
- Strong indexing capabilities
- Battle-tested in production

## Raw SQL Migrations (No ORM)
- Full transparency of locking behavior
- Explicit index control
- No abstraction leaks in performance-critical paths
- Predictable execution plans

---

#  Matching Algorithm (DSA Approach)

### Strategy: Greedy Route Insertion Heuristic

For each pending ride request:

1. Select candidate pools in the same time bucket.
2. Filter by geographic radius.
3. Attempt inserting pickup at every route position.
4. Compute total route distance after insertion.
5. Validate:
   - Seat capacity constraint
   - Luggage capacity constraint
   - Detour tolerance for all passengers
6. Choose pool with minimum deviation increase.
7. If no feasible pool exists → create new pool.

---

#  Time Complexity Analysis

Let:

- **M** = number of candidate pools (bounded)
- **S** = number of stops in a pool (≤ 4–6)

Per pool insertion attempt:  
```
O(S²)
```

Total per request:
```
O(M × S²)
```

Since S is small and M is capped via indexing and radius filtering, worst-case performance remains bounded and consistent under load.

---

#  Concurrency Strategy

Concurrency correctness is enforced at the database level.

## 1️ Row-Level Locking

```sql
SELECT ... FOR UPDATE SKIP LOCKED
```

- Ensures no request is processed twice.
- Allows multiple matchers to run in parallel safely.

## 2️ Advisory Locks

```sql
pg_advisory_xact_lock(bucket, zone)
```

- Locks per time bucket + geographic zone.
- Prevents race conditions between concurrent matchers.

## 3️ Atomic Transactions

Each match operation runs in a single transaction:

- Lock request
- Lock candidate pools
- Validate constraints
- Assign passenger
- Update pool
- Commit

### Guarantees

- No duplicate assignments
- No over-capacity pools
- No partial updates
- No inconsistent state

---

#  Database Design

## ride_requests

- id (UUID)
- pickup_lat / pickup_lng
- seats_required
- luggage_units
- detour_tolerance_pct
- pickup_time_bucket
- status (PENDING / ASSIGNED / CANCELLED / COMPLETED)
- assigned_pool_id
- assigned_price

## cab_pools

- id
- pickup_time_bucket
- seat_capacity
- luggage_capacity
- seats_used
- luggage_used
- stops (JSONB ordered array)

## pool_passengers

- pool_id
- request_id

## cancellation_events

- request_id
- pool_id
- reason

---

#  Indexing Strategy

Performance-critical indexes:

```sql
CREATE INDEX idx_requests_status_bucket_created
ON ride_requests(status, pickup_time_bucket, created_at);

CREATE INDEX idx_pools_status_bucket
ON cab_pools(status, pickup_time_bucket);
```

These enable:

- Fast pending request retrieval
- Efficient candidate pool lookup
- Stable performance under 100 RPS

---

#  Dynamic Pricing Model

Final Price:

```
round_to_step(
  base_fare
  × surge_multiplier
  × pooling_discount
)
```

### Base Fare
```
BASE_FEE + (distance × KM_RATE) + (luggage × LUGGAGE_RATE)
```

### Surge Multiplier
Based on real-time demand/supply ratio within the same time bucket.

Clamped:
```
1.0 – 2.5
```

### Pooling Discount
```
discount = 1 - 0.08 × (pool_size - 1)
minimum floor = 70%
```

Encourages pooling while maintaining profitability.

---

#  Running the Project

## 1️ Start Containers

```bash
docker compose up --build
```
  OR....

## locally
```bash
npm install
npm run dev
```


## 2 Run Migrations

```bash
docker exec -it pooling_api sh
npm run migrate
npm run seed
```

## 3️ Access API

Health Check:
```
http://localhost:3000/health
```

Swagger Docs:
```
http://localhost:3000/docs
```

---

#  Concurrency Validation

Run:

```bash
docker exec -it pooling_api sh
npm run test:concurrency
```

This test:

- Creates multiple ride requests
- Runs parallel matchers
- Verifies:
  - No duplicate assignments
  - No over-capacity pools
  - Correct transactional guarantees

---

#  Performance Considerations

- Matching scope bounded by:
  - Time bucket
  - Geographic radius
  - Max candidate pool limit
- Indexed queries only
- No unbounded loops
- Transaction timeout safeguards
- Stateless API → horizontally scalable

---

#  Production Extensions

- PostGIS for geo-indexed queries
- Redis for rate limiting
- Background worker queue (Kafka / SQS)
- Real routing engine integration (OSRM / Google Maps)
- Pool rebalancing after cancellations
- Multi-airport support

---

#  Assumptions

- All rides target a single airport.
- Distance calculated using haversine approximation.
- 15-minute pickup time buckets.
- Small pool capacity (≤ 4–6 passengers).

---

#  Engineering Summary

This system demonstrates:

- Strong transactional concurrency control  
- Algorithmic optimization with complexity reasoning  
- Explicit schema and indexing design  
- Deterministic pricing strategy  
- Dockerized reproducibility  
- Clean modular architecture  

Designed not just to work - but to scale correctly and safely under real-world load.
