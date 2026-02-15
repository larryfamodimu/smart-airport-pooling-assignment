import { config } from "../../config.js";

export type Point = { lat: number; lng: number };

export function haversineKm(a: Point, b: Point): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sa =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(sa));
}

export function routeDistanceKm(stops: Point[], airport: Point): number {
  if (stops.length === 0) return 0;
  let dist = 0;
  for (let i = 0; i < stops.length - 1; i++) dist += haversineKm(stops[i], stops[i + 1]);
  dist += haversineKm(stops[stops.length - 1], airport);
  return dist;
}

// direct: pickup -> airport
export function directDistanceKm(pickup: Point, airport: Point): number {
  return haversineKm(pickup, airport);
}

export function withinRadiusKm(p: Point, q: Point, radiusKm: number): boolean {
  return haversineKm(p, q) <= radiusKm;
}

export function airportPoint(): Point {
  return { lat: config.airportLat, lng: config.airportLng };
}
