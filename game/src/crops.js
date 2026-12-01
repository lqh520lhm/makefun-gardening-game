// crops.js — crop definitions and the small pure rules around them:
// how many nights a crop needs, which growth stage it shows, and what one
// harvested unit sells for. Prices are latched at harvest time, so a crop
// planted in spring but harvested in summer pays the harvest season's price.

import { CONFIG } from './config.js';

export function cropDef(id) {
  const def = CONFIG.crops.find((c) => c.id === id);
  if (!def) throw new Error(`unknown crop ${id}`);
  return def;
}

export function cropIds() {
  return CONFIG.crops.map((c) => c.id);
}

// Nights of watered growth a planting needs. An exhausted plot grows one
// night slower; the requirement is latched when the seed goes in.
export function growDays(id, exhausted) {
  return cropDef(id).growDays + (exhausted ? 1 : 0);
}

// Growth stage 0..3 (sprout -> seedling -> flowering -> mature) from nights
// of growth so far against the latched requirement.
export function growthStage(progress, required) {
  if (progress <= 0) return 0;
  if (progress >= required) return 3;
  if (required <= 1) return 3;
  // Split the pre-mature nights evenly across stages 1 and 2.
  if (progress >= required - 1) return 2;
  return 1;
}

export function isMature(progress, required) {
  return progress >= required;
}

// Sale price of one unit harvested in the given season. The seasonal bonus
// doubles the base price when the crop's bonus season matches harvest season.
export function sellPrice(id, season) {
  const def = cropDef(id);
  return def.sellPrice * (def.bonusSeason === season ? 2 : 1);
}

export function waterNeed(id) {
  return cropDef(id).waterNeed;
}
