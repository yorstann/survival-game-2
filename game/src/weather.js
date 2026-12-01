// Day/night cycle and weather for Emberfall Isle II.
// One job: the clock, the light of each part of the day, and the weather
// that changes what is safe and what grows.

import { DAY_LEN, clamp } from './state.js';

// dayT segments: 0.00 dawn, 0.06–0.45 day, 0.45–0.62 dusk, 0.62–0.94 night, 0.94–1 dawn
export function phaseOf(dayT) {
  if (dayT < 0.06) return 'dawn';
  if (dayT < 0.45) return 'day';
  if (dayT < 0.62) return 'dusk';
  if (dayT < 0.94) return 'night';
  return 'dawn';
}

export function isNight(dayT) {
  const ph = phaseOf(dayT);
  return ph === 'night' || ph === 'dusk';
}

// Sky light: 1 = bright noon, 0.16 = deep night. Also returns a tint color.
export function skyLight(state) {
  const t = state.dayT;
  let light, tint;
  if (t < 0.06) { light = 0.45 + t / 0.06 * 0.35; tint = '#ffb37a'; }
  else if (t < 0.45) { light = 0.8 + Math.sin((t - 0.06) / 0.39 * Math.PI) * 0.2; tint = '#fff3d6'; }
  else if (t < 0.62) { light = 0.8 - (t - 0.45) / 0.17 * 0.45; tint = '#ff9a5c'; }
  else if (t < 0.94) { light = 0.32 - Math.sin((t - 0.62) / 0.32 * Math.PI) * 0.14; tint = '#5a76c9'; }
  else { light = 0.18 + (t - 0.94) / 0.06 * 0.3; tint = '#ff9a7a'; }
  if (state.weather === 'rain') light *= 0.75;
  if (state.weather === 'storm') light *= 0.55;
  if (state.weather === 'fog') light *= 0.8;
  return { light: clamp(light, 0.12, 1), tint };
}

const WEATHERS = ['clear', 'clear', 'clear', 'rain', 'fog', 'storm'];

export function updateWeather(state, dt) {
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    const next = WEATHERS[Math.floor(Math.random() * WEATHERS.length)];
    state.weather = next;
    state.weatherT = 50 + Math.random() * 90;
    if (next === 'rain') state.messages.push({ text: 'Rain moves in — crops drink, hunger drains faster', t: 0, color: '#8fd0ff' });
    if (next === 'storm') state.messages.push({ text: 'A storm rolls in — shades hunt in the dark', t: 0, color: '#c9a8ff' });
    if (next === 'fog') state.messages.push({ text: 'Fog settles over the isle', t: 0, color: '#d8d8d8' });
    if (next === 'clear') state.messages.push({ text: 'The sky clears', t: 0, color: '#ffe9a8' });
  }
  // Rain waters every farm plot.
  if (state.weather === 'rain' || state.weather === 'storm') {
    for (const f of state.farms) f.watered = true;
  }
}

export function updateClock(state, dt) {
  state.time += dt;
  state.dayT += dt / DAY_LEN;
  if (state.dayT >= 1) {
    state.dayT -= 1;
    state.day++;
    state.messages.push({ text: `Day ${state.day} — the rescue boat is ${Math.max(0, 7 - state.day)} dawns away`, t: 0, color: '#ffe9a8' });
    if (state.day >= 7 && state.phase === 'play') {
      // Dawn of day 7: the rescue boat arrives — if the player is alive, they win.
      state.messages.push({ text: 'A sail on the horizon — the rescue boat!', t: 0, color: '#ffd94d' });
      state.rescueArrived = true;
    }
  }
  // Crops grow while watered.
  for (const f of state.farms) {
    if (f.crop && f.stage > 0 && f.stage < 3 && f.watered) {
      f.growT += dt;
      if (f.growT > 55) { f.stage++; f.growT = 0; f.watered = false; }
    }
  }
  // Toasts fade.
  for (const m of state.messages) m.t += dt;
  state.messages = state.messages.filter((m) => m.t < 6);
  // Floating combat text fades.
  for (const fl of state.floats) fl.t += dt;
  state.floats = state.floats.filter((fl) => fl.t < 1.1);
}
