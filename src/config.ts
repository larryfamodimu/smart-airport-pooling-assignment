import dotenv from "dotenv";
dotenv.config();

function mustNum(key: string, fallback?: number) {
  const v = process.env[key];
  if (v == null) {
    if (fallback != null) return fallback;
    throw new Error(`Missing env: ${key}`);
  }
  const n = Number(v);
  if (Number.isNaN(n)) throw new Error(`Invalid number env: ${key}=${v}`);
  return n;
}

function mustStr(key: string, fallback?: string) {
  const v = process.env[key] ?? fallback;
  if (!v) throw new Error(`Missing env: ${key}`);
  return v;
}

export const config = {
  port: mustNum("PORT", 3000),
  databaseUrl: mustStr("DATABASE_URL"),

  airportLat: mustNum("AIRPORT_LAT", 6.5774),
  airportLng: mustNum("AIRPORT_LNG", 3.3212),

  defaultSeatCapacity: mustNum("DEFAULT_SEAT_CAPACITY", 4),
  defaultLuggageCapacity: mustNum("DEFAULT_LUGGAGE_CAPACITY", 8),

  bucketMinutes: mustNum("MATCH_TIME_BUCKET_MINUTES", 15),
  maxCandidatePools: mustNum("MAX_CANDIDATE_POOLS", 50),
  candidateRadiusKm: mustNum("CANDIDATE_RADIUS_KM", 7),

  baseFee: mustNum("BASE_FEE", 1500),
  kmRate: mustNum("KM_RATE", 250),
  luggageRate: mustNum("LUGGAGE_RATE", 150),
  surgeAlpha: mustNum("SURGE_ALPHA", 0.25),
  surgeBeta: mustNum("SURGE_BETA", 0.6),
  surgeMax: mustNum("SURGE_MAX", 2.5),
  poolDiscountStep: mustNum("POOL_DISCOUNT_STEP", 0.08),
  poolDiscountMin: mustNum("POOL_DISCOUNT_MIN", 0.7),
  priceRound: mustNum("PRICE_ROUND", 50)
};
