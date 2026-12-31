import { CARS, TRAINS } from './game.js';

const NAMES = ['Pete', 'Mae', 'Hank', 'Josie', 'Clem', 'Ruth', 'Silas', 'Belle', 'Amos', 'Nell'];
const TIMES = ['', 'once', 'twice', 'three times', 'four times'];
const money = (value) => `${value < 0 ? '−' : ''}$${Math.abs(value).toLocaleString('en-US')}`;
const carName = (id) => CARS.find((car) => car.id === id)?.name ?? 'train';
const count = (state, test) => state.history.filter(test).length;

export function runStats(state) {
  return {
    carriages: state.history.length,
    escapes: count(state, (hand) => !hand.busted),
    busts: count(state, (hand) => hand.busted),
    perfects: count(state, (hand) => hand.perfect),
    vaults: count(state, (hand) => hand.cracked),
    tossed: state.tossed,
  };
}

// The way you played decides what the papers call you.
export function outlawName(state) {
  const { busts, perfects, vaults, carriages } = runStats(state);
  const name = NAMES[state.seed % NAMES.length];
  const visits = (id) => count(state, (hand) => hand.carId === id);
  if (state.phase === 'won' && busts === 0) return `${name} the Ghost`;
  if (vaults >= 2) return `Safecracker ${name}`;
  if (perfects >= 3) return `Twenty-One ${name}`;
  if (busts * 2 > carriages) return `Butterfingers ${name}`;
  if (visits('powder') >= 2) return `Short-Fuse ${name}`;
  if (visits('sleeper') >= 2) return `Tiptoe ${name}`;
  if (state.tossed >= 3) return `Open-Window ${name}`;
  if (vaults) return `One-More-Car ${name}`;
  return state.phase === 'won' ? `Westbound ${name}` : `Hard-Luck ${name}`;
}

export function deeds(state) {
  const { perfects, tossed, busts } = runStats(state);
  const list = [];
  for (const hand of state.history) if (hand.cracked) list.push(`Cracked the vault on ${TRAINS[hand.trainIndex].name}`);
  if (perfects) list.push(`Slipped away at exactly 21, ${TIMES[perfects] ?? `${perfects} times`}`);
  const best = state.history.filter((hand) => hand.total > 0).sort((a, b) => b.total - a.total)[0];
  if (best) list.push(`Lifted ${money(best.total)} from one ${carName(best.carId)}`);
  const burned = state.history.reduce((sum, hand) => sum + hand.burned, 0);
  if (burned) list.push(`Blew up ${money(burned)} of their own money`);
  const lost = state.history.reduce((sum, hand) => sum + hand.forfeited, 0);
  if (lost) list.push(`Left ${money(lost)} behind a vault door`);
  if (tossed) list.push(`Threw ${tossed === 1 ? 'a perfectly good find' : `${tossed} perfectly good finds`} off a moving train`);
  if (!busts && state.history.length) list.push('Never once got caught');
  if (busts) list.push(`Chased off by the guards, ${TIMES[busts] ?? `${busts} times`}`);
  return list.slice(0, 4);
}

const mark = (hand) => (hand.carriageIndex === 3 ? (hand.cracked ? '🔓' : '🔒') : hand.busted ? '💥' : hand.perfect ? '⭐' : '💰');

export function trainMarks(state) {
  return TRAINS.map((train, index) => ({
    name: train.name.replace('The ', ''),
    marks: state.history.filter((hand) => hand.trainIndex === index).map(mark).join(''),
  })).filter((train) => train.marks);
}

export function shareText(state, url) {
  return [
    `ONE MORE CAR · ${state.daily ? `Today’s Train ${state.daily}` : `Run #${state.seed}`}`,
    `WANTED: ${outlawName(state)} · ${money(state.totalLoot)}`,
    ...trainMarks(state).map((train) => `${train.marks} ${train.name}`),
    state.phase === 'won' ? 'Made it west 🌵' : 'End of the line',
    url,
  ].join('\n');
}
