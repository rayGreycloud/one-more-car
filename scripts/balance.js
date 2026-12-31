// Plays seeded runs with a sensible, card-counting player and reports win rates.
// Scenarios run side by side in worker threads, on at most half of the machine's cores.
// Usage: npm run balance [-- runs]
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRun, chooseEquipment, handTotal, payout, pocket, pocketValue, hit, stand, toss, advance, enterVault, vaultOffer, bustRisk, carLoot, knownNext, CARS, EQUIPMENT, TRAINS, VAULT } from '../src/game.js';

const RUNS = isMainThread ? Number(process.argv[2]) || 1000 : workerData.runs;
const ALL_GEAR = EQUIPMENT.map((item) => item.id);
const needed = (state) => TRAINS[state.trainIndex].target - state.trainLoot;

// On a train's last hand only reaching the target matters; before that, money is money.
const worth = (state, gained) => gained + (state.carriageIndex === 2 && gained >= needed(state) ? 400 : 0);
const standWorth = (state) => worth(state, payout(state).amount) - (state.vault && handTotal(state.hand) < VAULT.minimum ? state.stake : 0);
const bustWorth = (state) => -(state.carId === 'powder' ? state.secured : 0) - state.stake;

function drawWorth(state, depth = 1) {
  const known = knownNext(state);
  const cards = known ? [known] : state.deck;
  let sum = 0;
  for (const card of cards) {
    const hand = [...state.hand, { ...card, loot: card.loot + carLoot(state, card), boosted: state.boostNext }];
    const total = handTotal(hand);
    if (total > 21) { sum += bustWorth(state); continue; }
    const next = { ...state, hand, boostNext: false };
    sum += total <= 11 && depth ? Math.max(standWorth(next), drawWorth(next, 0)) : standWorth(next);
  }
  return cards.length ? sum / cards.length : -Infinity;
}

function playHand(state, options) {
  while (state.phase === 'playing') {
    const drawing = drawWorth(state);
    const standing = standWorth(state);
    const current = Math.max(drawing, standing);
    let best = { value: current, act: () => (drawing > standing ? hit(state) : stand(state)) };
    if (bustRisk(state) > 0) {
      // Cheap previews only; the real transition runs once, for the chosen move.
      if (!state.pocketedId) for (const card of state.hand) {
        const { amount } = pocketValue(state, card.id);
        const next = { ...state, pocketedId: card.id, secured: amount, trainLoot: state.trainLoot + amount, boostNext: state.gear.includes('fast-hands') };
        const value = amount + Math.max(standWorth(next), drawWorth(next));
        if (value > current + 1 && value > best.value) best = { value, act: () => pocket(state, card.id) };
      }
      if (options.toss && state.tossesLeft && state.hand.length > 1) {
        // Hold the single throw for a meaningful gain while other hands remain.
        const threshold = state.carriageIndex < 2 ? 14 : 1;
        for (const card of state.hand) {
          if (card.id === state.pocketedId) continue;
          const next = { ...state, hand: state.hand.filter((item) => item !== card) };
          const value = Math.max(standWorth(next), drawWorth(next));
          if (value > current + threshold && value > best.value) best = { value, act: () => toss(state, card.id) };
        }
      }
    }
    state = best.act();
  }
  return state;
}

function simulate(options) {
  const stats = { wins: 0, take: 0, cars: {}, lostOn: [0, 0, 0], vaults: 0, cracked: 0 };
  for (let seed = 0; seed < RUNS; seed++) {
    let state = createRun(seed, ALL_GEAR);
    while (!['won', 'lost'].includes(state.phase)) {
      if (state.phase === 'camp') {
        state = chooseEquipment(state, state.offers.includes(options.gear) ? options.gear : state.offers[0]);
      } else if (state.phase === 'playing') {
        state = playHand(state, options);
        const car = (stats.cars[state.carId] ??= { hands: 0, cash: 0, busts: 0 });
        car.hands++;
        car.cash += state.result.total - state.result.forfeited;
        car.busts += Number(state.result.busted);
        if (state.vault) { stats.vaults++; stats.cracked += Number(state.result.cracked); }
      } else {
        const offer = vaultOffer(state);
        const takeVault = offer && (options.vault === 'always' || (options.vault === 'ahead' && -needed(state) > offer.stake));
        const plain = options.plain && state.carriageIndex < 2;
        const door = state.doors.includes(options.door) ? options.door : state.doors[seed % 2];
        state = takeVault ? enterVault(state) : advance(plain ? { ...state, doors: ['passenger'] } : state, ALL_GEAR, plain ? 'passenger' : door);
      }
    }
    stats.wins += Number(state.phase === 'won');
    stats.take += state.totalLoot;
    if (state.phase === 'lost') stats.lostOn[state.trainIndex]++;
  }
  return stats;
}

const percent = (count, total, digits = 0) => `${(count / total * 100).toFixed(digits)}%`;

if (!isMainThread) {
  parentPort.on('message', (scenario) => parentPort.postMessage(simulate(scenario)));
} else {
  const scenarios = [
    { label: 'Plain carriages only', plain: true },
    { label: 'Doors at random' },
    { label: '+ throws', toss: true },
    { label: '+ vault when well ahead', toss: true, vault: 'ahead' },
    { label: '+ vault every time', toss: true, vault: 'always' },
    ...CARS.filter((car) => car.door).map((car) => ({ label: `Door: ${car.name}`, toss: true, door: car.id })),
    ...EQUIPMENT.map((gear) => ({ label: `Gear: ${gear.name}`, toss: true, gear: gear.id })),
  ];
  const results = [];
  let cursor = 0;
  const workers = Math.min(scenarios.length, Math.max(1, Math.floor(availableParallelism() / 2)));
  await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { runs: RUNS } });
    let index;
    const next = () => {
      if (cursor === scenarios.length) { worker.terminate(); resolve(); return; }
      index = cursor++;
      worker.postMessage(scenarios[index]);
    };
    worker.on('message', (stats) => { results[index] = stats; next(); });
    worker.on('error', reject);
    next();
  })));
  console.log(`${RUNS} runs each. Win rates vary by about ±${(196 * Math.sqrt(0.24 / RUNS)).toFixed(1)} points.\n`);
  scenarios.forEach(({ label }, index) => {
    const stats = results[index];
    const vaults = stats.vaults ? `   vaults cracked ${percent(stats.cracked, stats.vaults)}` : '';
    console.log(`${label.padEnd(28)} win ${percent(stats.wins, RUNS, 1).padStart(6)}   take $${String(Math.round(stats.take / RUNS)).padStart(5)}   lost on train 1/2/3: ${stats.lostOn.map((count) => percent(count, RUNS)).join(' ')}${vaults}`);
  });
  console.log('\nAverage result by carriage (vault every time)');
  for (const [id, car] of Object.entries(results[4].cars)) {
    console.log(`  ${id.padEnd(12)} $${(car.cash / car.hands).toFixed(0).padStart(4)} a hand   ${percent(car.busts, car.hands).padStart(4)} bust   ${car.hands} hands`);
  }
}
