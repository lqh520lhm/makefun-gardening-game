// main.js — game loop, state machine (title / play / night / over), URL
// handling (?seed=, ?shot=), and dispatch(): the single entry point every
// action goes through — live clicks, keys, and the scripted screenshot
// driver alike. Simulation state lives in one Game object; rendering only
// reads it, and Date.now() is used for frame timing only, never for game
// state, so the same seed + actions always replay to the same garden.

import { CONFIG } from './config.js';
import { cropDef } from './crops.js';
import {
  advanceNight,
  applyDawnWeather,
  canPlant,
  countMature,
  countPlanted,
  dayInSeason,
  harvest as gardenHarvest,
  newGarden,
  plant as gardenPlant,
  refill as gardenRefill,
  restorePlot,
  seasonFor,
  water as gardenWater,
} from './garden.js';
import {
  addHarvest,
  basketValue,
  grantRecoverySeed,
  isBroke,
  newEconomy,
  pay as economyPay,
  results as economyResults,
  sellBasket,
  takeOrBuySeed,
} from './economy.js';
import { deriveSeed, mulberry32 } from './random.js';
import { aphidOnPlot, biteTargets, spawnAphids, squash as squashAphid } from './pests.js';
import { buildSchedule, weatherFor } from './weather.js';
import { bindInput } from './input.js';
import { drawFrame, hitTest, layout } from './render.js';
import { newAudio, playSfx, setMuted as setAudioMuted, unlockAudio } from './audio.js';
import { runShot, SHOT_SEED } from './shots.js';

export function createGame(seed) {
  const schedule = buildSchedule(seed);
  const game = {
    seed,
    day: 1,
    phase: 'title',
    schedule,
    weatherToday: weatherFor(schedule, 1),
    weatherTomorrow: weatherFor(schedule, 2),
    garden: newGarden(),
    economy: newEconomy(),
    aphids: [],
    nightReport: null,
    results: null,
    selectedSeed: 'sprout',
    tool: 'spade',
    message: 'Welcome! Pick a seed (1-5), then click a plot to plant.',
    hoverPlot: -1,
    cursor: null,
    muted: false,
  };
  return game;
}

function pruneAphids(game) {
  game.aphids = game.aphids.filter((a) => {
    const plot = game.garden.plots[a.plot];
    return plot && plot.crop !== null;
  });
}

function startDay(game) {
  game.weatherToday = weatherFor(game.schedule, game.day);
  game.weatherTomorrow = weatherFor(game.schedule, Math.min(game.day + 1, CONFIG.totalDays));
  applyDawnWeather(game.garden, game.weatherToday);
  const rng = mulberry32(deriveSeed(game.seed, 'pests', game.day));
  game.aphids = spawnAphids(game.day, game.garden.plots, rng);
  if (game.weatherToday === 'rain') {
    game.message = `Day ${game.day}: rain soaked every plot — no watering needed!`;
  } else if (game.weatherToday === 'heat') {
    game.message = `Day ${game.day}: heatwave! The soil dried a little — water well.`;
  } else {
    game.message = `Day ${game.day} of 15 — ${CONFIG.seasonNames[seasonFor(game.day)]}. Plant, water, harvest!`;
  }
  // Dead-end recovery: no gold, no seeds, no crops, empty basket.
  if (isBroke(game.economy, countPlanted(game.garden))) {
    grantRecoverySeed(game.economy);
    game.message = 'Times are tough — a neighbour gifted you a free Sprout seed!';
  }
}

function endDay(game) {
  const bites = biteTargets(game.aphids);
  const report = advanceNight(game.garden, game.weatherToday, bites);
  game.aphids = [];
  report.rained = game.weatherToday === 'rain';
  report.heat = game.weatherToday === 'heat';
  game.nightReport = report;
  if (game.day >= CONFIG.totalDays) {
    // Final day: auto-collect every mature crop and sell the basket once,
    // then show the results screen.
    let collected = 0;
    game.garden.plots.forEach((plot, i) => {
      if (plot.crop && plot.crop.progress >= plot.crop.required) {
        const lot = gardenHarvest(game.garden, i, game.day);
        if (lot) {
          addHarvest(game.economy, lot);
          collected += 1;
        }
      }
    });
    if (basketValue(game.economy) > 0) sellBasket(game.economy);
    game.results = economyResults(game.economy);
    game.phase = 'over';
    game.message = collected > 0 ? `Final harvest: ${collected} crops collected and sold.` : 'The season ends.';
    return ['over'];
  }
  game.day += 1;
  game.phase = 'night';
  return ['night'];
}

// dispatch(game, action) -> events the caller feeds to audio. Every action
// is validated against the current state; a failed action returns an
// 'error' event and changes nothing.
export function dispatch(game, action) {
  const events = [];
  switch (action.type) {
    case 'title-start': {
      if (game.phase !== 'title') break;
      game.phase = 'play';
      startDay(game);
      events.push('night');
      break;
    }
    case 'selectSeed': {
      if (!cropDef(action.crop)) break;
      game.selectedSeed = action.crop;
      game.tool = 'spade';
      game.message = `${cropDef(action.crop).name} selected — click an empty plot to plant (${cropDef(action.crop).seedPrice}g each).`;
      break;
    }
    case 'selectTool': {
      game.tool = action.tool;
      break;
    }
    case 'tool-cycle': {
      const order = ['spade', 'can', 'basket'];
      game.tool = order[(order.indexOf(game.tool) + 1) % order.length];
      game.message = `Tool: ${game.tool === 'spade' ? 'spade (plant)' : game.tool === 'can' ? 'watering can' : 'basket (harvest)'}.`;
      break;
    }
    case 'clickPlot': {
      if (game.phase !== 'play') break;
      const plot = game.garden.plots[action.plot];
      if (!plot) break;
      // Squashing an aphid always comes first, before the tool is used.
      if (aphidOnPlot(game.aphids, action.plot)) {
        squashAphid(game.aphids, action.plot);
        game.message = 'Squashed an aphid! The crop is safe.';
        events.push('squash');
        break;
      }
      if (game.tool === 'can') {
        if (gardenWater(game.garden, action.plot)) {
          game.message = 'Watered. The soil drinks it in.';
          events.push('water');
        } else if (game.garden.can <= 0) {
          game.message = 'The can is empty — click the well to refill!';
          events.push('error');
        } else {
          game.message = 'That plot is already soaked.';
          events.push('error');
        }
      } else if (game.tool === 'spade') {
        if (plot.crop) {
          if (plot.crop.progress >= plot.crop.required) {
            game.message = 'That crop is ripe — switch to the basket tool to harvest it.';
          } else {
            game.message = 'Something is already growing here.';
          }
          events.push('error');
        } else if (!canPlant(game.garden, action.plot)) {
          events.push('error');
        } else if (!takeOrBuySeed(game.economy, game.selectedSeed)) {
          game.message = `Not enough gold for a ${cropDef(game.selectedSeed).name} seed!`;
          events.push('error');
        } else {
          gardenPlant(game.garden, action.plot, game.selectedSeed);
          game.message = `${cropDef(game.selectedSeed).name} planted. Water it so it grows tonight!`;
          events.push('plant');
        }
      } else {
        // Basket tool: harvest a ripe crop.
        if (plot.crop && plot.crop.progress >= plot.crop.required) {
          const lot = gardenHarvest(game.garden, action.plot, game.day);
          if (lot) {
            addHarvest(game.economy, lot);
            pruneAphids(game);
            game.message = `${cropDef(lot.id).name} harvested — into the basket! Sell it at the market.`;
            events.push('harvest');
          }
        } else if (plot.crop) {
          game.message = 'Not ripe yet — wait for tonight’s growth.';
          events.push('error');
        } else {
          game.message = 'Nothing to harvest on this plot.';
          events.push('error');
        }
      }
      break;
    }
    case 'plant': {
      // Primitive used by the screenshot driver (same checks as a click).
      if (game.phase !== 'play') break;
      if (!canPlant(game.garden, action.plot)) break;
      if (!takeOrBuySeed(game.economy, action.crop)) break;
      gardenPlant(game.garden, action.plot, action.crop);
      events.push('plant');
      break;
    }
    case 'water': {
      if (game.phase !== 'play') break;
      if (gardenWater(game.garden, action.plot)) events.push('water');
      break;
    }
    case 'harvest': {
      if (game.phase !== 'play') break;
      const plot = game.garden.plots[action.plot];
      if (plot && plot.crop && plot.crop.progress >= plot.crop.required) {
        const lot = gardenHarvest(game.garden, action.plot, game.day);
        if (lot) {
          addHarvest(game.economy, lot);
          pruneAphids(game);
          events.push('harvest');
        }
      }
      break;
    }
    case 'squash': {
      if (game.phase !== 'play') break;
      if (squashAphid(game.aphids, action.plot)) events.push('squash');
      break;
    }
    case 'refill': {
      if (game.phase !== 'play') break;
      gardenRefill(game.garden);
      game.message = 'Can refilled at the well.';
      events.push('water');
      break;
    }
    case 'sell': {
      if (game.phase !== 'play') break;
      const value = sellBasket(game.economy);
      if (value > 0) {
        game.message = `Sold the basket for ${value} gold!`;
        events.push('coin');
      } else {
        game.message = 'The basket is empty — harvest something first.';
        events.push('error');
      }
      break;
    }
    case 'compost': {
      if (game.phase !== 'play') break;
      const plot = game.garden.plots[action.plot];
      if (plot && plot.exhausted) {
        if (economyPay(game.economy, CONFIG.compostPrice)) {
          restorePlot(game.garden, action.plot);
          game.message = 'Compost worked — the soil is rich again!';
          events.push('plant');
        } else {
          game.message = `Compost costs ${CONFIG.compostPrice} gold — not enough.`;
          events.push('error');
        }
      } else {
        game.message = 'That soil is fine — compost is only for tired plots.';
        events.push('error');
      }
      break;
    }
    case 'endDay': {
      if (game.phase !== 'play') break;
      events.push(...endDay(game));
      events.push('night');
      break;
    }
    case 'continue': {
      if (game.phase !== 'night') break;
      game.phase = 'play';
      startDay(game);
      events.push('night');
      break;
    }
    case 'restart': {
      const fresh = createGame(game.seed);
      // Keep the same object identity so render keeps working.
      for (const key of Object.keys(fresh)) game[key] = fresh[key];
      game.phase = 'play';
      startDay(game);
      events.push('night');
      break;
    }
    default:
      break;
  }
  return events;
}

export function boot() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number(params.get('seed'));
  const seed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam >>> 0 : SHOT_SEED;
  const shot = params.get('shot');
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame(seed);
  const audio = newAudio();
  const l = layout();
  let tick = 0;

  const driver = {
    reset(nextSeed) {
      const fresh = createGame(nextSeed >>> 0);
      for (const key of Object.keys(fresh)) game[key] = fresh[key];
      game.phase = 'play';
      startDay(game);
    },
    dispatch(action) {
      const events = dispatch(game, action);
      for (const e of events) playSfx(audio, e);
      return events;
    },
    getGame() {
      return game;
    },
    draw() {
      drawFrame(ctx, game, l, { cursor: game.cursor, tick });
    },
  };

  if (shot) {
    // Screenshot mode: no live loop, no input — run the scripted scene,
    // draw it twice (settling any first-frame work), then signal readiness.
    runShot(shot, driver);
    tick = 120;
    drawFrame(ctx, game, l, { cursor: null, tick });
    drawFrame(ctx, game, l, { cursor: null, tick });
    window.__shotReady = true;
    return { game, driver };
  }

  game.phase = 'title';

  bindInput(canvas, (intent) => {
    unlockAudio(audio);
    if (intent.type === 'hover') {
      game.cursor = { x: intent.x, y: intent.y };
      const hit = hitTest(l, intent, game.phase);
      game.hoverPlot = hit && hit.kind === 'plot' ? hit.index : -1;
      return;
    }
    if (intent.type === 'click') {
      unlockAudio(audio);
      const hit = hitTest(l, intent, game.phase);
      if (!hit) return;
      let events = [];
      if (hit.kind === 'title') events = dispatch(game, { type: 'title-start' });
      else if (hit.kind === 'night-continue') events = dispatch(game, { type: 'continue' });
      else if (hit.kind === 'over-restart') events = dispatch(game, { type: 'restart' });
      else if (hit.kind === 'plot') events = dispatch(game, { type: 'clickPlot', plot: hit.index });
      else if (hit.kind === 'well') events = dispatch(game, { type: 'refill' });
      else if (hit.kind === 'market') events = dispatch(game, { type: 'sell' });
      else if (hit.kind === 'endDay') events = dispatch(game, { type: 'endDay' });
      else if (hit.kind === 'seed') {
        const crop = CONFIG.crops[hit.index];
        if (crop) events = dispatch(game, { type: 'selectSeed', crop: crop.id });
      }
      for (const e of events) playSfx(audio, e);
      return;
    }
    let events = [];
    if (intent.type === 'seed') {
      const crop = CONFIG.crops[intent.index];
      if (crop) events = dispatch(game, { type: 'selectSeed', crop: crop.id });
    } else if (intent.type === 'tool-cycle') {
      events = dispatch(game, { type: 'tool-cycle' });
    } else if (intent.type === 'confirm') {
      if (game.phase === 'play') events = dispatch(game, { type: 'endDay' });
      else if (game.phase === 'night') events = dispatch(game, { type: 'continue' });
      else if (game.phase === 'title') events = dispatch(game, { type: 'title-start' });
    } else if (intent.type === 'restart') {
      events = dispatch(game, { type: 'restart' });
    } else if (intent.type === 'mute') {
      game.muted = !game.muted;
      setAudioMuted(audio, game.muted);
      game.message = game.muted ? 'Sound off.' : 'Sound on.';
    } else if (intent.type === 'compost') {
      if (game.hoverPlot >= 0) events = dispatch(game, { type: 'compost', plot: game.hoverPlot });
    }
    for (const e of events) playSfx(audio, e);
  });

  const loop = () => {
    tick += 1;
    drawFrame(ctx, game, l, { cursor: game.cursor, tick });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return { game, driver };
}

if (typeof window !== 'undefined') {
  boot();
}
