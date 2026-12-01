// economy.js — gold, seed stock, the harvest basket and the market stall.
// Planting spends an owned seed first and only buys one when the stock is
// empty; the caller checks canPlant() before any charge, so a failed plant
// never costs gold. Basket lots carry the unit price latched at harvest, and
// "best crop" is judged by total sale revenue, ties broken by seed order.

import { CONFIG } from './config.js';
import { cropDef, sellPrice } from './crops.js';

export function newEconomy() {
  return {
    gold: CONFIG.startGold,
    seeds: { sprout: 0, berry: 0, tomato: 0, moonmelon: 0, pumpkin: 0 },
    basket: [], // [{ id, qty, unitPrice }]
    harvestCount: 0,
    revenueByCrop: {}, // id -> gold earned from sales
    soldGold: 0,
  };
}

// Take one seed for planting: owned stock first, otherwise buy at seed
// price when the player can afford it. Returns false when neither works.
export function takeOrBuySeed(economy, cropId) {
  if (economy.seeds[cropId] > 0) {
    economy.seeds[cropId] -= 1;
    return true;
  }
  const price = cropDef(cropId).seedPrice;
  if (economy.gold < price) return false;
  economy.gold -= price;
  return true;
}

export function buySeed(economy, cropId) {
  const price = cropDef(cropId).seedPrice;
  if (economy.gold < price) return false;
  economy.gold -= price;
  economy.seeds[cropId] += 1;
  return true;
}

export function pay(economy, amount) {
  if (economy.gold < amount) return false;
  economy.gold -= amount;
  return true;
}

// Deposit a harvested lot. The unit price is latched from the harvest season.
export function addHarvest(economy, lot) {
  const unitPrice = sellPrice(lot.id, lot.season);
  const existing = economy.basket.find((b) => b.id === lot.id && b.unitPrice === unitPrice);
  if (existing) existing.qty += 1;
  else economy.basket.push({ id: lot.id, qty: 1, unitPrice });
  economy.harvestCount += 1;
}

export function basketCount(economy) {
  return economy.basket.reduce((sum, b) => sum + b.qty, 0);
}

export function basketValue(economy) {
  return economy.basket.reduce((sum, b) => sum + b.qty * b.unitPrice, 0);
}

// Sell everything in the basket at the market stall. Returns gold earned.
export function sellBasket(economy) {
  const value = basketValue(economy);
  for (const lot of economy.basket) {
    economy.revenueByCrop[lot.id] = (economy.revenueByCrop[lot.id] ?? 0) + lot.qty * lot.unitPrice;
  }
  economy.gold += value;
  economy.soldGold += value;
  economy.basket = [];
  return value;
}

export function bestCrop(economy) {
  let best = null;
  let bestRevenue = 0;
  for (const crop of CONFIG.crops) {
    const revenue = economy.revenueByCrop[crop.id] ?? 0;
    if (revenue > bestRevenue) {
      bestRevenue = revenue;
      best = crop.id;
    }
  }
  return best === null ? null : { id: best, revenue: bestRevenue };
}

export function results(economy) {
  return {
    gold: economy.gold,
    harvestCount: economy.harvestCount,
    soldGold: economy.soldGold,
    best: bestCrop(economy),
    reachedGoal: economy.gold >= CONFIG.goalGold,
    reachedBronze: economy.gold >= CONFIG.bronzeGold,
  };
}

// Dead-end recovery: when gold, seeds, live crops and basket are all empty,
// the player could never move again. Grant one free sprout seed (and say so).
export function isBroke(economy, plantedCount) {
  if (economy.gold > 0) return false;
  if (basketCount(economy) > 0) return false;
  if (plantedCount > 0) return false;
  return CONFIG.crops.every((c) => economy.seeds[c.id] <= 0);
}

export function grantRecoverySeed(economy) {
  economy.seeds.sprout += 1;
}
