export type CandidatePoolEval = {
  poolId: string;
  newStops: string[];
  distanceIncreaseKm: number;
  seatsUsed: number;
  luggageUsed: number;
};

export type MatchResult =
  | { matched: false; reason: "NO_PENDING" | "NO_FIT" }
  | { matched: true; requestId: string; poolId: string; price: number; stops: string[] };
