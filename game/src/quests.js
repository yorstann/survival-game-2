// Quest chain and the trader for Emberfall Isle II.
// One job: the seven-step story that leads from shipwreck to rescue,
// and Old Maren's dockside trade.

import { ITEMS, toast, addScore } from './state.js';

export const QUESTS = [
  { id: 'wood',   title: 'First Light',        text: 'Gather 5 wood from the trees',        check: (s) => (s.player.inv.wood || 0) + s.gatheredWood >= 5 },
  { id: 'axe',    title: 'Tools of the Trade',  text: 'Craft a stone axe at a workbench',    check: (s) => !!s.player.tools.axe },
  { id: 'fire',   title: 'Warmth',             text: 'Build a campfire',                    check: (s) => s.buildings.some((b) => b.type === 'campfire') },
  { id: 'meal',   title: 'A Full Belly',       text: 'Cook and eat a hot meal',             check: (s) => s.eatenCooked > 0 },
  { id: 'trade',  title: "The Trader's Price", text: 'Trade once with Old Maren at the dock', check: (s) => s.traded > 0 },
  { id: 'roots',  title: 'Roots in the Ash',   text: 'Harvest a crop, or mine 3 ember ore', check: (s) => s.harvestedCrops > 0 || (s.oreMined || 0) >= 3 },
  { id: 'beacon', title: 'Light the Beacon',   text: 'Beat the Ashen Drake, then light the beacon', check: (s) => s.beacon.lit },
];

export function updateQuests(state) {
  // Complete every quest whose condition already holds (a player can
  // satisfy two steps at once — e.g. building the campfire they need).
  let guard = 0;
  while (guard++ < QUESTS.length) {
    const q = QUESTS[state.questIdx];
    if (!q || !q.check(state)) break;
    state.questsDone.push(q.id);
    state.questIdx++;
    addScore(state, 50, 'quest done');
    toast(state, `Quest complete: ${q.title}! (+50)`, '#ffd94d');
    const next = QUESTS[state.questIdx];
    if (next) toast(state, `New quest: ${next.title} — ${next.text}`, '#ffe9a8');
    else toast(state, 'All quests done — light the beacon!', '#ffd94d');
  }
}

// --- Trader: Old Maren sells seeds and supplies, buys your catch. ---
export const TRADE_SELL = [
  { give: { fish: 3 }, get: { coin: 2 }, label: '3 Fish → 2 Coins' },
  { give: { ore: 2 },  get: { coin: 3 }, label: '2 Ember Ore → 3 Coins' },
  { give: { hide: 2 }, get: { coin: 2 }, label: '2 Hide → 2 Coins' },
  { give: { shell: 3 },get: { coin: 1 }, label: '3 Shells → 1 Coin' },
  { give: { wood: 5 }, get: { coin: 1 }, label: '5 Wood → 1 Coin' },
];
export const TRADE_BUY = [
  { give: { coin: 2 }, get: { seed: 3 },   label: '2 Coins → 3 Seeds' },
  { give: { coin: 3 }, get: { cooked: 1 }, label: '3 Coins → Cooked Meal' },
  { give: { coin: 2 }, get: { pumpkin: 1 },label: '2 Coins → Pumpkin' },
  { give: { coin: 5 }, get: { lantern: 1 },label: '5 Coins → Lantern' },
  { give: { coin: 1 }, get: { herb: 2 },   label: '1 Coin → 2 Herbs' },
  { give: { coin: 3 }, get: { heart: 0 },  label: '3 Coins → Drake Map (reveals the lair)', map: true },
];

export function doTrade(state, entry, kind) {
  const p = state.player;
  const ok = Object.entries(entry.give).every(([item, n]) => (p.inv[item] || 0) >= n);
  if (!ok) { toast(state, `Not enough: ${Object.entries(entry.give).map(([i, n]) => `${n} ${ITEMS[i].name}`).join(', ')}`, '#ffd94d'); return false; }
  for (const [item, n] of Object.entries(entry.give)) p.inv[item] -= n;
  if (entry.map) {
    state.mapRevealed = true;
    toast(state, 'Maren marks the Drake’s lair on your map — north-east wastes', '#ffd94d');
  } else {
    for (const [item, n] of Object.entries(entry.get)) {
      if (item === 'lantern') { p.tools.lantern = true; p.tool = 'lantern'; }
      else p.inv[item] = (p.inv[item] || 0) + n;
    }
  }
  state.traded++;
  addScore(state, 15, 'traded');
  toast(state, `Traded: ${entry.label}`, '#ffd94d');
  return true;
}
