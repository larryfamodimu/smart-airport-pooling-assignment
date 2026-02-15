export type RideRequestStatus = "PENDING" | "ASSIGNED" | "CANCELLED" | "COMPLETED";

export type RideRequest = {
  id: string;
  idempotency_key: string;
  passenger_name: string;
  pickup_lat: number;
  pickup_lng: number;
  seats_required: number;
  luggage_units: number;
  pickup_time: string;
  pickup_time_bucket: string;
  detour_tolerance_pct: number;
  status: RideRequestStatus;
  assigned_pool_id: string | null;
  assigned_price: number | null;
};
