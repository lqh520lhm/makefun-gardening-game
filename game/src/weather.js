// weather.js — the weather schedule. All 15 days are drawn once when the
// game is created, from the weather RNG stream, so the forecast the player
// sees can never disagree with the weather that actually arrives. A day's
// weather is drawn once per day, never once per forecast display.

import { CONFIG } from './config.js';
import { deriveSeed, mulberry32, weightedPick } from './random.js';

export function rollWeather(rng) {
  return weightedPick(CONFIG.weatherWeights, rng);
}

// Precompute the full 15-day schedule from the game seed.
export function buildSchedule(seed) {
  const schedule = [];
  for (let day = 1; day <= CONFIG.totalDays; day++) {
    const rng = mulberry32(deriveSeed(seed, 'weather', day));
    schedule.push(rollWeather(rng));
  }
  return schedule;
}

export function weatherFor(schedule, day) {
  return schedule[day - 1] ?? 'sun';
}
