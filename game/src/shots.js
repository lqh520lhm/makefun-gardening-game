// shots.js — scripted screenshot scenes. Every shot drives the REAL game
// through the same dispatch() actions a player uses, with the fixed shot
// seed 7, so each screenshot is a true render of real rules, never a
// composited mock. Days are absolute: summer is day 8, autumn is day 14,
// harvest is the real end-of-game screen after a full 15-day playthrough.

import { CONFIG } from './config.js';
import { cropDef } from './crops.js';

export const SHOT_IDS = ['spring', 'summer', 'autumn', 'harvest'];
export const SHOT_SEED = 7;

function gameOf(driver) {
  return driver.getGame();
}

function squashAll(driver) {
  const game = gameOf(driver);
  for (const aphid of [...game.aphids]) {
    driver.dispatch({ type: 'squash', plot: aphid.plot });
  }
}

function harvestMature(driver) {
  const game = gameOf(driver);
  game.garden.plots.forEach((plot, i) => {
    if (plot.crop && plot.crop.progress >= plot.crop.required) {
      driver.dispatch({ type: 'harvest', plot: i });
    }
  });
}

function sell(driver) {
  driver.dispatch({ type: 'sell' });
}

function waterAll(driver) {
  const game = gameOf(driver);
  game.garden.plots.forEach((plot, i) => {
    if (!plot.crop) return;
    const need = cropDef(plot.crop.id).waterNeed;
    while (plot.moisture < need) {
      if (gameOf(driver).garden.can <= 0) driver.dispatch({ type: 'refill' });
      const before = gameOf(driver).garden.plots[i].moisture;
      driver.dispatch({ type: 'water', plot: i });
      if (gameOf(driver).garden.plots[i].moisture === before) break;
    }
  });
}

function plantAll(driver, cropId) {
  const game = gameOf(driver);
  game.garden.plots.forEach((plot, i) => {
    if (!plot.crop) driver.dispatch({ type: 'plant', plot: i, crop: cropId });
  });
}

function plantPlots(driver, cropId, indexes) {
  for (const i of indexes) {
    if (!gameOf(driver).garden.plots[i].crop) {
      driver.dispatch({ type: 'plant', plot: i, crop: cropId });
    }
  }
}

function endDay(driver) {
  driver.dispatch({ type: 'endDay' });
  if (gameOf(driver).phase === 'night') driver.dispatch({ type: 'continue' });
}

// One morning: squash pests, harvest what is ripe, sell the basket.
function morning(driver) {
  squashAll(driver);
  harvestMature(driver);
  sell(driver);
}

function shotSpring(driver) {
  driver.dispatch({ type: 'selectSeed', crop: 'berry' });
  driver.dispatch({ type: 'selectTool', tool: 'can' });
  plantPlots(driver, 'sprout', [0, 1, 2, 3, 4, 5]);
  plantPlots(driver, 'berry', [6, 7, 8]);
  waterAll(driver);
  // Leave the can in hand and the berry seed selected: the cover shows the
  // garden just planted, the seed stock, and the spring calendar.
}

function shotSummer(driver) {
  // Days 1-4: sprouts, then spring berries, then a rest day.
  plantAll(driver, 'sprout');
  waterAll(driver);
  endDay(driver);
  morning(driver);
  plantAll(driver, 'berry');
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  morning(driver);
  endDay(driver); // day 4: rest clears exhaustion
  // Day 5-7: staggered planting so day 8 shows every growth stage.
  plantPlots(driver, 'tomato', [0, 1, 2, 3]);
  waterAll(driver);
  endDay(driver);
  plantPlots(driver, 'tomato', [4, 5, 6, 7]);
  plantPlots(driver, 'berry', [8, 9]);
  waterAll(driver);
  endDay(driver);
  plantPlots(driver, 'berry', [10]);
  waterAll(driver);
  endDay(driver);
  // Day 8 morning: one fresh sprout for a stage-0 plant, water everything.
  plantPlots(driver, 'sprout', [11]);
  waterAll(driver);
  squashAll(driver);
  driver.dispatch({ type: 'selectTool', tool: 'can' });
}

function shotAutumn(driver) {
  // Same opening as summer through day 7.
  plantAll(driver, 'sprout');
  waterAll(driver);
  endDay(driver);
  morning(driver);
  plantAll(driver, 'berry');
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  morning(driver);
  endDay(driver);
  plantPlots(driver, 'tomato', [0, 1, 2, 3]);
  waterAll(driver);
  endDay(driver);
  plantPlots(driver, 'tomato', [4, 5, 6, 7]);
  plantPlots(driver, 'berry', [8, 9]);
  waterAll(driver);
  endDay(driver);
  plantPlots(driver, 'berry', [10]);
  waterAll(driver);
  endDay(driver);
  // Day 8: harvest the early crop, sell, plant tomatoes + pumpkins.
  morning(driver);
  plantPlots(driver, 'tomato', [0, 1, 2, 3]);
  plantPlots(driver, 'pumpkin', [8, 9, 11]);
  waterAll(driver);
  endDay(driver);
  // Day 9: the day-6 tomatoes and berry are ripe — harvest, sell, and plant
  // pumpkins on the freed plots (they ripen exactly on day 14).
  morning(driver);
  plantPlots(driver, 'pumpkin', [4, 5, 6, 7, 10]);
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  // Day 11: tomatoes ripe — harvest, sell, replant tomatoes for day 14.
  morning(driver);
  plantPlots(driver, 'tomato', [0, 1, 2, 3]);
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  // Day 13: pumpkins ripe — harvest into the basket, do NOT sell, so the
  // basket is full for the shot; plant berries for mid-stage plants.
  squashAll(driver);
  harvestMature(driver);
  plantPlots(driver, 'berry', [8, 9]);
  waterAll(driver);
  endDay(driver);
  // Day 14 morning: squash pests, plant one fresh sprout for a stage-0
  // plant, water everything for wet soil.
  squashAll(driver);
  plantPlots(driver, 'sprout', [11]);
  waterAll(driver);
  driver.dispatch({ type: 'selectTool', tool: 'basket' });
}

function shotHarvest(driver) {
  // The full skilled line: sprouts -> spring berries -> rest -> tomatoes
  // -> autumn pumpkins. Ends on the real results screen (~708 gold).
  plantAll(driver, 'sprout');
  waterAll(driver);
  endDay(driver);
  morning(driver);
  plantAll(driver, 'berry');
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  morning(driver);
  endDay(driver); // day 4: rest clears exhaustion
  plantAll(driver, 'tomato');
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  waterAll(driver);
  endDay(driver);
  morning(driver);
  plantAll(driver, 'pumpkin');
  waterAll(driver);
  endDay(driver);
  for (let d = 9; d <= 12; d++) {
    squashAll(driver);
    waterAll(driver);
    endDay(driver);
  }
  morning(driver); // day 13: pumpkin harvest, sold
  endDay(driver);
  endDay(driver); // day 14: rest, then day 15 ends the game
  endDay(driver);
}

export function runShot(id, driver) {
  if (!SHOT_IDS.includes(id)) throw new Error(`unknown shot ${id}`);
  driver.reset(SHOT_SEED);
  if (id === 'spring') shotSpring(driver);
  else if (id === 'summer') shotSummer(driver);
  else if (id === 'autumn') shotAutumn(driver);
  else shotHarvest(driver);
  // The boot code draws the frame twice and then sets window.__shotReady.
}
