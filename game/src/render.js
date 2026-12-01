// render.js — everything the player sees, drawn procedurally on one canvas:
// the garden plots, crops at each growth stage, the season calendar, the
// watering can, seed stock, harvest basket, well, market stall, and the
// title / night / harvest screens. One layout() owns every rectangle, and
// hitTest() reuses the same geometry for picking, so what you see is what
// you click. No images, no external assets; flat vector style, warm soil
// and leaf greens, plots are the hero of the frame.

import { CONFIG } from './config.js';
import { cropDef, growthStage } from './crops.js';
import { dayInSeason, seasonFor } from './garden.js';
import { aphidOffset } from './pests.js';
import { basketCount, basketValue } from './economy.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

export function layout() {
  const plotW = 200;
  const plotH = 118;
  const gapX = 16;
  const gapY = 14;
  const gridW = 4 * plotW + 3 * gapX;
  const gridX = Math.floor((W - gridW) / 2);
  const gridY = 92;
  const plots = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      plots.push({
        x: gridX + col * (plotW + gapX),
        y: gridY + row * (plotH + gapY),
        w: plotW,
        h: plotH,
      });
    }
  }
  const seeds = [];
  const seedW = 148;
  const seedH = 104;
  for (let i = 0; i < 5; i++) {
    seeds.push({ x: 20 + i * (seedW + 10), y: 545, w: seedW, h: seedH });
  }
  return {
    plots,
    well: { cx: 108, cy: 300, r: 52 },
    market: { x: 1152, y: 232, w: 108, h: 140 },
    endDay: { x: 1070, y: 545, w: 190, h: 104 },
    seeds,
    basket: { x: 830, y: 545, w: 220, h: 104 },
    can: { x: 20, y: 14, w: 220, h: 44 },
    gold: { x: 470, y: 8, w: 340, h: 52 },
    calendar: { x: 820, y: 10, w: 440, h: 52 },
    message: { x: 0, y: 505, w: W, h: 30 },
    nightPanel: { x: 340, y: 150, w: 600, h: 380 },
    nightButton: { x: 540, y: 470, w: 200, h: 56 },
    overPanel: { x: 290, y: 110, w: 700, h: 460 },
    titleButton: { x: 490, y: 480, w: 300, h: 64 },
  };
}

export function hitTest(l, pos, phase) {
  const inside = (r) => pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h;
  if (phase === 'title') {
    if (inside(l.titleButton)) return { kind: 'title' };
    return null;
  }
  if (phase === 'night') {
    if (inside(l.nightButton)) return { kind: 'night-continue' };
    return null;
  }
  if (phase === 'over') {
    if (inside({ x: l.overPanel.x + 250, y: l.overPanel.y + 380, w: 200, h: 56 })) return { kind: 'over-restart' };
    return null;
  }
  for (let i = 0; i < l.plots.length; i++) {
    if (inside(l.plots[i])) return { kind: 'plot', index: i };
  }
  const dx = pos.x - l.well.cx;
  const dy = pos.y - l.well.cy;
  if (dx * dx + dy * dy <= l.well.r * l.well.r) return { kind: 'well' };
  if (inside(l.market)) return { kind: 'market' };
  if (inside(l.endDay)) return { kind: 'endDay' };
  for (let i = 0; i < l.seeds.length; i++) {
    if (inside(l.seeds[i])) return { kind: 'seed', index: i };
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#fff8e7';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#6b4a2b';
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawCropPlant(ctx, def, stage, cx, baseY, size) {
  const s = size / 40;
  ctx.strokeStyle = '#3f7a2e';
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  if (stage === 0) {
    // Two little sprout leaves.
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - 10 * s, baseY - 14 * s, cx - 16 * s, baseY - 12 * s);
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + 10 * s, baseY - 14 * s, cx + 16 * s, baseY - 12 * s);
    ctx.stroke();
    ctx.fillStyle = def.sprout;
    ctx.beginPath();
    ctx.ellipse(cx - 13 * s, baseY - 12 * s, 7 * s, 4 * s, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 13 * s, baseY - 12 * s, 7 * s, 4 * s, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const stemH = stage === 1 ? 22 : stage === 2 ? 30 : 26;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + 4 * s, baseY - stemH * s * 0.6, cx, baseY - stemH * s);
  ctx.stroke();
  // Leaves.
  ctx.fillStyle = '#5da244';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * 12 * s, baseY - stemH * s * 0.55, 11 * s, 5 * s, dir * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 2) {
    // Flower: white petals, yellow heart.
    ctx.fillStyle = '#fff6c9';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 8 * s, baseY - stemH * s - 6 * s + Math.sin(a) * 8 * s, 5 * s, 5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.arc(cx, baseY - stemH * s - 6 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Mature fruit, drawn in the crop's own colour so each stage is readable.
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 2 * s;
  if (def.id === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(cx, baseY - stemH * s - 4 * s, 16 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, baseY - stemH * s - 16 * s);
    ctx.lineTo(cx + 3 * s, baseY - stemH * s - 22 * s);
    ctx.stroke();
  } else if (def.id === 'tomato') {
    for (const [ox, oy] of [[-9, -2], [9, -4], [0, -12]]) {
      ctx.beginPath();
      ctx.arc(cx + ox * s, baseY - stemH * s + oy * s, 7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (def.id === 'berry') {
    for (const [ox, oy] of [[-8, 0], [8, -3], [0, -10], [-2, -16]]) {
      ctx.beginPath();
      ctx.arc(cx + ox * s, baseY - stemH * s + oy * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (def.id === 'moonmelon') {
    ctx.beginPath();
    ctx.ellipse(cx, baseY - stemH * s - 2 * s, 11 * s, 8 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath();
    ctx.ellipse(cx - 3 * s, baseY - stemH * s - 5 * s, 4 * s, 3 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sprout crop: a leafy bunch.
    ctx.fillStyle = def.color;
    for (const [ox, oy] of [[-10, -4], [10, -4], [0, -14]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * s, baseY - stemH * s + oy * s, 8 * s, 5 * s, ox * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlot(ctx, plot, rect, aphid, visualTick) {
  // Soil: wet plots are darker, dry plots pale and cracked-looking.
  const wet = plot.moisture >= 1;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fillStyle = plot.exhausted ? '#7a6a55' : wet ? '#7d4f2a' : '#a9713f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5d3a1e';
  ctx.stroke();
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i++) {
    const y = rect.y + (rect.h / 3) * i;
    ctx.beginPath();
    ctx.moveTo(rect.x + 10, y);
    ctx.lineTo(rect.x + rect.w - 10, y);
    ctx.stroke();
  }
  const cx = rect.x + rect.w / 2;
  const baseY = rect.y + rect.h - 18;
  if (plot.crop) {
    const def = cropDef(plot.crop.id);
    const stage = growthStage(plot.crop.progress, plot.crop.required);
    drawCropPlant(ctx, def, stage, cx, baseY, 40);
    // Moisture dots under the plant: blue = watered, grey = dry.
    for (let i = 0; i < CONFIG.moistureMax; i++) {
      ctx.fillStyle = i < plot.moisture ? '#4aa3df' : 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(rect.x + 16 + i * 16, rect.y + rect.h - 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 3) {
      text(ctx, 'READY!', cx, rect.y + 16, 15, '#ffe14d', 'center', true);
    }
  } else {
    text(ctx, plot.exhausted ? 'TIRED SOIL — press C for compost (3g)' : 'empty plot', cx, rect.y + rect.h / 2, 14, 'rgba(255,248,231,0.75)');
  }
  if (plot.exhausted && plot.crop) {
    text(ctx, 'TIRED', rect.x + rect.w - 34, rect.y + 16, 12, '#ffd27d', 'center', true);
  }
  if (aphid) {
    const off = aphidOffset(aphid, visualTick);
    const ax = cx + 26 + off.x;
    const ay = rect.y + 34 + off.y;
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ax, ay, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ax + dir * 5, ay - 3);
      ctx.lineTo(ax + dir * 11, ay - 8);
      ctx.moveTo(ax + dir * 5, ay + 3);
      ctx.lineTo(ax + dir * 11, ay + 8);
      ctx.stroke();
    }
    text(ctx, 'APHID!', ax, ay - 18, 12, '#ff5a5a', 'center', true);
  }
}

function drawCalendar(ctx, game, rect) {
  panel(ctx, rect.x, rect.y, rect.w, rect.h);
  const season = seasonFor(game.day);
  const cellW = 17;
  const cellH = 30;
  const y = rect.y + 11;
  text(ctx, 'Day ' + game.day + '/15', rect.x + 46, rect.y + rect.h / 2, 15, '#3a2a18', 'center', true);
  let x = rect.x + 92;
  for (const s of CONFIG.seasons) {
    for (let d = 1; d <= CONFIG.daysPerSeason; d++) {
      const absDay = CONFIG.seasons.indexOf(s) * CONFIG.daysPerSeason + d;
      const current = absDay === game.day;
      ctx.fillStyle = current ? '#f59e0b' : s === season ? '#d9ead3' : '#eee3c8';
      roundRect(ctx, x, y, cellW - 3, cellH, 4);
      ctx.fill();
      ctx.lineWidth = current ? 3 : 1;
      ctx.strokeStyle = current ? '#7a4a12' : '#b09a6a';
      ctx.stroke();
      text(ctx, String(d), x + (cellW - 3) / 2, y + cellH / 2, 11, '#3a2a18', 'center', current);
      x += cellW;
    }
    x += 5;
  }
  const weatherIcon = { sun: '☀', rain: '🌧', heat: '🔥', wind: '🍃' }[game.weatherToday] ?? '☀';
  const weatherShort = { sun: 'Sunny', rain: 'Rainy', heat: 'Heat', wind: 'Windy' }[game.weatherToday] ?? 'Sunny';
  text(ctx, weatherIcon + ' ' + weatherShort, rect.x + rect.w - 44, rect.y + rect.h / 2, 14, '#3a2a18', 'center', true);
}

function drawTopBar(ctx, game, l) {
  // Watering can level.
  panel(ctx, l.can.x, l.can.y, l.can.w, l.can.h);
  text(ctx, '💧 Can', l.can.x + 34, l.can.y + l.can.h / 2, 15, '#3a2a18', 'center', true);
  for (let i = 0; i < CONFIG.canCapacity; i++) {
    ctx.fillStyle = i < game.garden.can ? '#4aa3df' : '#e5dcc3';
    roundRect(ctx, l.can.x + 72 + i * 24, l.can.y + 12, 18, 20, 4);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Gold.
  panel(ctx, l.gold.x, l.gold.y, l.gold.w, l.gold.h);
  text(ctx, `🪙 ${game.economy.gold} / ${CONFIG.goalGold} gold`, l.gold.x + l.gold.w / 2, l.gold.y + l.gold.h / 2, 22, '#7a4a12', 'center', true);
  drawCalendar(ctx, game, l.calendar);
}

function drawWell(ctx, l) {
  ctx.fillStyle = '#8d8d8d';
  ctx.beginPath();
  ctx.arc(l.well.cx, l.well.cy, l.well.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b7fa6';
  ctx.beginPath();
  ctx.arc(l.well.cx, l.well.cy, l.well.r - 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(l.well.cx, l.well.cy, l.well.r, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'WELL', l.well.cx, l.well.cy - l.well.r - 14, 14, '#3a2a18', 'center', true);
  text(ctx, 'click: refill', l.well.cx, l.well.cy + l.well.r + 14, 12, '#6b5a3a', 'center');
}

function drawMarket(ctx, l, basketValueGold) {
  panel(ctx, l.market.x, l.market.y, l.market.w, l.market.h);
  ctx.fillStyle = '#b3541e';
  roundRect(ctx, l.market.x + 8, l.market.y + 8, l.market.w - 16, 34, 6);
  ctx.fill();
  text(ctx, 'MARKET', l.market.x + l.market.w / 2, l.market.y + 26, 15, '#fff8e7', 'center', true);
  text(ctx, 'sell basket', l.market.x + l.market.w / 2, l.market.y + 62, 13, '#3a2a18');
  text(ctx, basketValueGold > 0 ? `worth ${basketValueGold}g` : 'basket empty', l.market.x + l.market.w / 2, l.market.y + 88, 13, basketValueGold > 0 ? '#2e7d32' : '#8a7a5a', 'center', true);
  text(ctx, 'click to sell', l.market.x + l.market.w / 2, l.market.y + 114, 12, '#6b5a3a');
}

function drawSeedBar(ctx, game, l) {
  CONFIG.crops.forEach((crop, i) => {
    const r = l.seeds[i];
    const selected = game.selectedSeed === crop.id;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = selected ? '#ffe9a8' : '#fff8e7';
    ctx.fill();
    ctx.lineWidth = selected ? 4 : 2;
    ctx.strokeStyle = selected ? '#f59e0b' : '#6b4a2b';
    ctx.stroke();
    // Seed icon: a small plant in the crop colour.
    drawCropPlant(ctx, crop, 0, r.x + r.w / 2, r.y + 52, 30);
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + 30, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `${i + 1} · ${crop.name}`, r.x + r.w / 2, r.y + 68, 14, '#3a2a18', 'center', true);
    const owned = game.economy.seeds[crop.id];
    text(ctx, owned > 0 ? `owned ${owned}` : `${crop.seedPrice}g each`, r.x + r.w / 2, r.y + 88, 12, owned > 0 ? '#2e7d32' : '#8a7a5a');
  });
}

function drawBasket(ctx, game, l) {
  panel(ctx, l.basket.x, l.basket.y, l.basket.w, l.basket.h);
  text(ctx, `🧺 Basket: ${basketCount(game.economy)} items`, l.basket.x + l.basket.w / 2, l.basket.y + 20, 14, '#3a2a18', 'center', true);
  if (game.economy.basket.length === 0) {
    text(ctx, 'nothing harvested yet', l.basket.x + l.basket.w / 2, l.basket.y + 58, 13, '#8a7a5a');
  } else {
    const lines = game.economy.basket.slice(0, 3).map((b) => `${cropDef(b.id).name} ×${b.qty} @ ${b.unitPrice}g`);
    lines.forEach((line, i) => text(ctx, line, l.basket.x + l.basket.w / 2, l.basket.y + 46 + i * 20, 13, '#3a2a18'));
  }
  text(ctx, `value ${basketValue(game.economy)}g`, l.basket.x + l.basket.w / 2, l.basket.y + l.basket.h - 14, 13, '#2e7d32', 'center', true);
}

function drawToolCursor(ctx, game, view) {
  if (!view.cursor) return;
  const { x, y } = view.cursor;
  const tool = game.tool;
  ctx.save();
  ctx.translate(x + 14, y + 14);
  if (tool === 'can') {
    ctx.fillStyle = '#4aa3df';
    roundRect(ctx, -12, -8, 24, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#2f7fb8';
    ctx.fillRect(8, -4, 10, 4);
    text(ctx, '💧', 0, 24, 14, '#3a2a18');
  } else if (tool === 'spade') {
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(-2, -14, 4, 22);
    ctx.fillStyle = '#c0c0c0';
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-8, 2);
    ctx.lineTo(8, 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#b5893c';
    roundRect(ctx, -12, -6, 24, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#7a5a1e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.quadraticCurveTo(0, -16, 10, -6);
    ctx.stroke();
  }
  ctx.restore();
  const seedName = game.tool === 'spade' ? cropDef(game.selectedSeed).name : tool === 'can' ? 'Watering can' : 'Basket';
  text(ctx, seedName, x + 14, y + 40, 12, '#3a2a18', 'center', true);
}

function drawTitle(ctx, game, l) {
  ctx.fillStyle = 'rgba(60,40,15,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 90, 700, 440);
  text(ctx, '🌱 Four-Season Plot 🌱', 640, 150, 40, '#3a7d2c', 'center', true);
  text(ctx, '四季小圃 — a little gardener, 12 plots, 15 days', 640, 200, 20, '#3a2a18');
  text(ctx, 'Spring · Summer · Autumn — plant, water, chase the seasons,', 640, 250, 17, '#5a4630');
  text(ctx, 'sell the harvest and reach 700 gold before autumn ends.', 640, 278, 17, '#5a4630');
  text(ctx, 'Click a plot to plant / water / harvest · 1–5 pick seeds', 640, 330, 16, '#3a2a18');
  text(ctx, 'Tab switches tool · Space ends the day · C composts tired soil', 640, 358, 16, '#3a2a18');
  text(ctx, 'Well refills the can · Market sells the basket · M mutes', 640, 386, 16, '#3a2a18');
  roundRect(ctx, l.titleButton.x, l.titleButton.y, l.titleButton.w, l.titleButton.h, 12);
  ctx.fillStyle = '#3a7d2c';
  ctx.fill();
  text(ctx, '▶  Start gardening', 640, l.titleButton.y + 32, 22, '#fff8e7', 'center', true);
}

function drawNight(ctx, game, l) {
  ctx.fillStyle = 'rgba(20,20,60,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, l.nightPanel.x, l.nightPanel.y, l.nightPanel.w, l.nightPanel.h);
  const rep = game.nightReport;
  text(ctx, `🌙 Night of Day ${game.day} — ${CONFIG.seasonNames[seasonFor(game.day)]}`, 640, l.nightPanel.y + 40, 24, '#3a2a18', 'center', true);
  const lines = [];
  if (rep) {
    lines.push(`${rep.grown} crop${rep.grown === 1 ? '' : 's'} grew tonight.`);
    if (rep.withered.length > 0) lines.push(`🥀 ${rep.withered.length} crop${rep.withered.length === 1 ? '' : 's'} withered from thirst!`);
    if (rep.bitten.length > 0) lines.push(`🐛 Aphids nibbled ${rep.bitten.length} crop${rep.bitten.length === 1 ? '' : 's'} back a stage.`);
    if (rep.rested > 0) lines.push(`🌿 ${rep.rested} tired plot${rep.rested === 1 ? '' : 's'} rested and recovered.`);
    if (rep.rained) lines.push('🌧 Rain soaked every plot.');
    if (rep.heat) lines.push('🔥 Heatwave dried the soil a little.');
  }
  lines.push(`Tomorrow: ${CONFIG.weatherNames[game.weatherTomorrow]} — plan your watering.`);
  lines.forEach((line, i) => text(ctx, line, 640, l.nightPanel.y + 96 + i * 34, 17, '#3a2a18'));
  roundRect(ctx, l.nightButton.x, l.nightButton.y, l.nightButton.w, l.nightButton.h, 12);
  ctx.fillStyle = '#3a7d2c';
  ctx.fill();
  text(ctx, '☀  Start Day ' + (game.day + 1), 640, l.nightButton.y + 28, 20, '#fff8e7', 'center', true);
}

function drawOver(ctx, game, l) {
  ctx.fillStyle = 'rgba(60,40,15,0.6)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, l.overPanel.x, l.overPanel.y, l.overPanel.w, l.overPanel.h);
  const res = game.results;
  const won = res && res.reachedGoal;
  text(ctx, won ? '🎉 HARVEST! 丰收！🎉' : '🌾 Harvest complete', 640, l.overPanel.y + 52, 36, won ? '#c47f0a' : '#3a2a18', 'center', true);
  text(ctx, won ? `You reached the ${CONFIG.goalGold}-gold harvest goal!` : `The ${CONFIG.goalGold}-gold goal was ${res ? res.gold : 0} gold — so close. Try again!`, 640, l.overPanel.y + 100, 18, '#3a2a18');
  if (res) {
    text(ctx, `💰 Gold: ${res.gold}  (bronze ${CONFIG.bronzeGold} ${res.reachedBronze ? '✓' : '✗'} · goal ${CONFIG.goalGold} ${res.reachedGoal ? '✓' : '✗'})`, 640, l.overPanel.y + 160, 20, '#7a4a12', 'center', true);
    text(ctx, `🧺 Harvested: ${res.harvestCount} crops · Sold: ${res.soldGold} gold`, 640, l.overPanel.y + 200, 20, '#3a2a18');
    text(ctx, res.best ? `⭐ Best crop: ${cropDef(res.best.id).name} (${res.best.revenue} gold)` : '⭐ Best crop: —', 640, l.overPanel.y + 240, 20, '#3a2a18');
    text(ctx, '15 days · 3 seasons · 12 plots — thanks for playing!', 640, l.overPanel.y + 290, 16, '#5a4630');
  }
  roundRect(ctx, l.overPanel.x + 250, l.overPanel.y + 380, 200, 56, 12);
  ctx.fillStyle = '#3a7d2c';
  ctx.fill();
  text(ctx, '↻  Play again (R)', 640, l.overPanel.y + 408, 20, '#fff8e7', 'center', true);
}

export function drawFrame(ctx, game, l, view) {
  // Sky / grass backdrop.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f7ead0');
  sky.addColorStop(1, '#e8c98f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#8fbf6f';
  roundRect(ctx, 180, 78, 920, 420, 18);
  ctx.fill();
  ctx.fillStyle = '#7fb069';
  roundRect(ctx, 190, 88, 900, 400, 14);
  ctx.fill();

  drawTopBar(ctx, game, l);
  game.garden.plots.forEach((plot, i) => {
    const aphid = game.aphids.find((a) => a.plot === i) ?? null;
    drawPlot(ctx, plot, l.plots[i], aphid, view.tick);
  });
  drawWell(ctx, l);
  drawMarket(ctx, l, basketValue(game.economy));
  drawSeedBar(ctx, game, l);
  drawBasket(ctx, game, l);

  // End Day button.
  roundRect(ctx, l.endDay.x, l.endDay.y, l.endDay.w, l.endDay.h, 12);
  ctx.fillStyle = '#3a7d2c';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2c5e20';
  ctx.stroke();
  text(ctx, '🌙 End Day', l.endDay.x + l.endDay.w / 2, l.endDay.y + 38, 20, '#fff8e7', 'center', true);
  text(ctx, '(Space)', l.endDay.x + l.endDay.w / 2, l.endDay.y + 70, 14, '#d9ead3', 'center');

  // Message / toast line (the calendar already shows season, day, weather).
  if (game.message) {
    text(ctx, game.message, W / 2, l.message.y + 15, 16, '#5a2d0c', 'center', true);
  }

  if (game.phase === 'title') drawTitle(ctx, game, l);
  else if (game.phase === 'night') drawNight(ctx, game, l);
  else if (game.phase === 'over') drawOver(ctx, game, l);
  else drawToolCursor(ctx, game, view);
}
