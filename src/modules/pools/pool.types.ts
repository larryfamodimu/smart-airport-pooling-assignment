export type PoolStatus = "OPEN" | "DISPATCHED" | "CANCELLED";

export type CabPool = {
  id: string;
  pickup_time_bucket: string;
  status: PoolStatus;
  seat_capacity: number;
  luggage_capacity: number;
  seats_used: number;
  luggage_used: number;
  stops: string[]; // request IDs
};
