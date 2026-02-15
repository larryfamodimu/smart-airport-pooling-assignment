import { config } from "../../config.js";

export function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step;
}

export function computePrice(params: {
  directKm: number;
  luggageUnits: number;
  poolSizeAfter: number;
  demand: number;
  supply: number;
}): number {
  const base = config.baseFee + params.directKm * config.kmRate + params.luggageUnits * config.luggageRate;

  const supply = Math.max(1, params.supply);
  const surgeRaw = 1 + config.surgeAlpha * ((params.demand - config.surgeBeta * supply) / supply);
  const surge = Math.min(config.surgeMax, Math.max(1, surgeRaw));

  const discount = Math.max(
    config.poolDiscountMin,
    Math.min(1, 1 - config.poolDiscountStep * (params.poolSizeAfter - 1))
  );

  const price = base * surge * discount;
  return roundTo(price, config.priceRound);
}
