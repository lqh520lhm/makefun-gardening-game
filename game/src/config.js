// config.js — every tunable number for Four-Season Plot lives here.
// Balance target (GPT review 2026-12-02): a skilled player reaches ~700 gold
// by day 13; 120 gold is only a bronze milestone, not the harvest goal.
export const CONFIG = Object.freeze({
  canvasWidth: 1280,
  canvasHeight: 720,
  daysPerSeason: 5,
  totalDays: 15,
  goalGold: 700,
  bronzeGold: 120,
  startGold: 12,
  canCapacity: 6,
  compostPrice: 3,
  aphidStartDay: 4,
  aphidMaxPerDay: 2,
  // Moisture is 0..2 per plot. Ordinary crops need >= 1 to grow at night;
  // Moonmelon needs 2. Rain sets every plot to 2; heatwave dries 1 at dawn.
  moistureMax: 2,
  // A plot that goes 2 dry nights in a row loses its crop.
  dryNightsToWither: 2,
  // After this many consecutive harvests a plot is exhausted (grows 1 day slower)
  // until it rests one empty night or gets compost.
  harvestsBeforeExhausted: 2,
  weatherWeights: Object.freeze({ sun: 50, rain: 20, heat: 15, wind: 15 }),
  seasons: Object.freeze(['spring', 'summer', 'autumn']),
  seasonNames: Object.freeze({ spring: 'Spring 春', summer: 'Summer 夏', autumn: 'Autumn 秋' }),
  weatherNames: Object.freeze({ sun: 'Sunny 晴', rain: 'Rainy 雨', heat: 'Heatwave 热浪', wind: 'Windy 风' }),
  crops: Object.freeze([
    Object.freeze({ id: 'sprout', name: 'Sprout', cn: '快菜', growDays: 1, seedPrice: 1, sellPrice: 3, bonusSeason: null, waterNeed: 1, color: '#7ec850', dark: '#4a8c2f', sprout: '#a8e063' }),
    Object.freeze({ id: 'berry', name: 'Berry', cn: '浆果', growDays: 2, seedPrice: 2, sellPrice: 6, bonusSeason: 'spring', waterNeed: 1, color: '#c94f7c', dark: '#8e2f52', sprout: '#7ec850' }),
    Object.freeze({ id: 'tomato', name: 'Tomato', cn: '番茄', growDays: 3, seedPrice: 3, sellPrice: 9, bonusSeason: 'summer', waterNeed: 1, color: '#e4572e', dark: '#a8321b', sprout: '#7ec850' }),
    Object.freeze({ id: 'moonmelon', name: 'Moonmelon', cn: '月瓜', growDays: 4, seedPrice: 4, sellPrice: 14, bonusSeason: null, waterNeed: 2, color: '#7fb3d5', dark: '#4a7ba6', sprout: '#a8d8a8' }),
    Object.freeze({ id: 'pumpkin', name: 'Pumpkin', cn: '南瓜', growDays: 5, seedPrice: 5, sellPrice: 18, bonusSeason: 'autumn', waterNeed: 1, color: '#f59e0b', dark: '#b45309', sprout: '#7ec850' }),
  ]),
});

export function getConfig() {
  return CONFIG;
}
