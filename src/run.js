import { createRun, chooseEquipment, hit, stand, pocket, toss, advance, leaveTrain, enterVault, EQUIPMENT } from './game.js';

export const RUN_KEY = 'one-more-car.run.v1';
// Bump whenever rules, targets, or dealing change: an old move list would replay differently.
export const RULES_VERSION = 2;

const MOVES = {
  equip: (state, id) => chooseEquipment(state, id),
  hit: (state) => hit(state),
  stand: (state) => stand(state),
  pocket: (state, id) => pocket(state, id),
  toss: (state, id) => toss(state, id),
  advance: (state, unlocked, carId) => advance(state, unlocked, carId),
  leave: (state, unlocked) => leaveTrain(state, unlocked),
  vault: (state) => enterVault(state),
};

export function applyMove(state, [name, ...args]) {
  if (!Object.hasOwn(MOVES, name)) throw new RangeError(`Unknown move: ${name}`);
  return MOVES[name](state, ...args);
}

export function newRun(seed, unlocked = [], daily = null) {
  return { version: RULES_VERSION, seed, unlocked, daily, moves: [] };
}

// The rules are deterministic, so a run is just its seed and the moves made.
// Replaying also validates: any move the rules reject means the save is not usable.
export function replayRun(run) {
  if (run?.version !== RULES_VERSION || !Array.isArray(run.unlocked) || !Array.isArray(run.moves)) return null;
  if (run.daily !== null && !/^\d{4}-\d{2}-\d{2}$/.test(run.daily)) return null;
  try {
    let state = createRun(run.seed, run.unlocked, { daily: run.daily });
    for (const move of run.moves) {
      const next = applyMove(state, move);
      if (next === state) return null;
      state = next;
    }
    return ['won', 'lost'].includes(state.phase) ? null : state;
  } catch { return null; }
}

export function saveRun(storage, run) {
  try { storage.setItem(RUN_KEY, JSON.stringify(run)); return true; }
  catch { return false; }
}

export function clearRun(storage) {
  try { storage.removeItem(RUN_KEY); return true; }
  catch { return false; }
}

export function loadRun(storage) {
  try {
    const run = JSON.parse(storage.getItem(RUN_KEY) ?? 'null');
    const state = replayRun(run);
    return state ? { run, state } : null;
  } catch { return null; }
}

// Today's Train: the same seed and the full equipment pool for everybody, whatever their rank.
export const DAILY_UNLOCKS = EQUIPMENT.map((item) => item.id);

export function dayStamp(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function dailySeed(day) {
  let hash = 0x811c9dc5;
  for (const char of `one-more-car/${day}`) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  return hash >>> 0;
}
