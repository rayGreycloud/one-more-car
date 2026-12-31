import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, vaultOffer, handTotal, TRAINS } from '../src/game.js';
import { applyMove, newRun, replayRun, saveRun, loadRun, clearRun, dailySeed, dayStamp, DAILY_UNLOCKS, RUN_KEY, RULES_VERSION } from '../src/run.js';
import { outlawName, deeds, shareText, trainMarks } from '../src/legend.js';
import { freshProfile, normalizeProfile, recordRun } from '../src/profile.js';

function storage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}

function choose(state) {
  if (state.phase === 'camp') return ['equip', state.offers[0]];
  if (state.phase === 'result') return vaultOffer(state) ? ['vault'] : ['advance', DAILY_UNLOCKS, state.doors[1]];
  const total = handTotal(state.hand);
  if (!state.pocketedId && total >= 14) return ['pocket', state.hand[0].id];
  if (state.tossesLeft && total >= 16 && state.hand.length > 2) return ['toss', state.hand.at(-1).id];
  return total < 17 ? ['hit'] : ['stand'];
}

function playOut(seed, check = () => {}) {
  const run = newRun(seed, DAILY_UNLOCKS);
  let state = createRun(seed, run.unlocked);
  while (!['won', 'lost'].includes(state.phase)) {
    const move = choose(state);
    state = applyMove(state, move);
    run.moves.push(move);
    if (!['won', 'lost'].includes(state.phase)) check(run, state);
  }
  return { run, state };
}

test('a saved run resumes to the identical state after every single move', () => {
  for (let seed = 0; seed < 25; seed++) {
    const store = storage();
    const { run } = playOut(seed, (current, state) => {
      assert.equal(saveRun(store, current), true);
      const resumed = loadRun(store);
      assert.deepEqual(resumed.state, state);
      assert.deepEqual(resumed.run, JSON.parse(JSON.stringify(current)));
    });
    assert.equal(replayRun(run), null, 'finished runs are not offered again');
  }
});

test('tampered, outdated, and unreadable saves are ignored instead of breaking the game', () => {
  const store = storage();
  assert.equal(loadRun(store), null);
  const good = newRun(7);
  saveRun(store, good);
  assert.ok(loadRun(store));
  clearRun(store);
  assert.equal(loadRun(store), null);
  for (const bad of [
    { ...good, version: RULES_VERSION - 1 }, { ...good, seed: -1 }, { ...good, seed: 'x' }, { ...good, daily: '<img>' }, { ...good, daily: undefined },
    { ...good, moves: [['hit']] }, { ...good, moves: [['constructor']] }, { ...good, moves: ['hit', null] }, { ...good, moves: 'hit' },
    { ...good, unlocked: null }, [], 5, null,
  ]) {
    store.setItem(RUN_KEY, JSON.stringify(bad));
    assert.equal(loadRun(store), null, JSON.stringify(bad));
  }
  store.setItem(RUN_KEY, '{nope');
  assert.equal(loadRun(store), null);
  const blocked = { getItem() { throw new Error('Blocked'); }, setItem() { throw new Error('Blocked'); }, removeItem() { throw new Error('Blocked'); } };
  assert.equal(loadRun(blocked), null);
  assert.equal(saveRun(blocked, good), false);
  assert.equal(clearRun(blocked), false);
  assert.equal(loadRun(null), null);
});

test('today’s train is the same for everybody and changes daily', () => {
  const day = dayStamp(new Date(2026, 11, 31, 23, 59));
  assert.equal(day, '2026-12-31');
  assert.equal(dailySeed(day), dailySeed('2026-12-31'));
  assert.notEqual(dailySeed(day), dailySeed('2027-01-01'));
  const run = newRun(dailySeed(day), DAILY_UNLOCKS, day);
  assert.equal(replayRun(run).daily, day);
});

test('daily results keep the day’s best and survive storage; ordinary runs leave them alone', () => {
  let profile = recordRun(freshProfile(), { phase: 'lost', totalLoot: 300, daily: '2026-12-31' });
  profile = recordRun(profile, { phase: 'lost', totalLoot: 120, daily: '2026-12-31' });
  assert.deepEqual(profile.daily, { day: '2026-12-31', best: 300 });
  profile = recordRun(profile, { phase: 'lost', totalLoot: 900 });
  assert.equal(profile.daily.best, 300);
  assert.deepEqual(normalizeProfile(JSON.parse(JSON.stringify(profile))), profile);
  profile = recordRun(profile, { phase: 'lost', totalLoot: 50, daily: '2027-01-01' });
  assert.deepEqual(profile.daily, { day: '2027-01-01', best: 50 });
  const { daily, ...older } = freshProfile();
  assert.deepEqual(normalizeProfile(older).daily, daily, 'profiles saved before this version still load');
  assert.deepEqual(normalizeProfile({ ...freshProfile(), daily: { day: '<b>', best: 5 } }).daily, daily);
});

test('every finished run earns a name, some deeds, and a poster worth sharing', () => {
  const names = new Set();
  for (let seed = 0; seed < 120; seed++) {
    const { state } = playOut(seed);
    names.add(outlawName(state).replace(/\w+$|^\w+(?= the)/, ''));
    const list = deeds(state);
    assert.ok(list.length >= 1 && list.length <= 4);
    assert.ok(list.every((deed) => !/undefined|NaN/.test(deed)));
    const marks = trainMarks(state);
    assert.equal(marks.length, state.trainIndex + 1);
    assert.equal(marks.reduce((sum, train) => sum + [...train.marks].length, 0), state.history.length);
    const text = shareText(state, 'https://example.test/?seed=1');
    assert.ok(text.includes(outlawName(state)));
    assert.ok(text.endsWith('https://example.test/?seed=1'));
    assert.ok(text.includes(TRAINS[0].name.replace('The ', '')));
  }
  assert.ok(names.size >= 4, `play style changes the name: ${[...names]}`);
});
