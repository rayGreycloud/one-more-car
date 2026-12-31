import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, chooseEquipment, makeDeck, handTotal, payout, pocket, pocketValue, hit, stand, toss, advance, bustRisk, getawayLadder, knownNext, vaultOffer, enterVault, CARS, TRAINS, VAULT } from '../src/game.js';
import { getGuideMessage, getTrainBriefing, glimpseVerdict } from '../src/guide.js';

const card = (rank, suit = 'clubs') => makeDeck().find((item) => item.rank === rank && item.suit === suit);
function playing(cards, { car = 'passenger', gear = [], next = [], seed = 42 } = {}) {
  const camp = createRun(seed);
  const state = chooseEquipment(camp, camp.offers[0]);
  state.gear = gear;
  state.carId = car;
  state.hand = cards.map(([rank, suit]) => card(rank, suit));
  const upcoming = next.map(([rank, suit]) => card(rank, suit));
  const used = new Set([...state.hand, ...upcoming].map((item) => item.id));
  // The last card in the deck is drawn first.
  state.deck = [...makeDeck().filter((item) => !used.has(item.id)), ...upcoming.reverse()];
  return state;
}
function clearedTrain(options, trainLoot = 300) {
  const state = playing([['K', 'clubs'], ['9', 'hearts']], options);
  state.carriageIndex = 2;
  state.trainLoot = trainLoot;
  state.totalLoot = trainLoot;
  return stand(state);
}

test('every train opens in a passenger car, then offers two fresh doors at each stop', () => {
  for (let seed = 0; seed < 200; seed++) {
    let state = createRun(seed);
    state = stand(chooseEquipment(state, state.offers[0]));
    assert.equal(state.history[0].carId, 'passenger');
    const first = state.doors;
    assert.equal(new Set(first).size, 2);
    state = stand(advance(state, [], first[1]));
    assert.equal(state.history[1].carId, first[1]);
    assert.equal(new Set([...first, ...state.doors]).size, 4, 'no door repeats on one train');
    for (const id of [...first, ...state.doors]) assert.ok(CARS.find((car) => car.id === id).door);
    state = stand(advance(state));
    assert.deepEqual(state.doors, []);
  }
});

test('the chosen door never changes which cards are dealt, and unknown doors fall back safely', () => {
  let state = createRun(9);
  state = stand(chooseEquipment(state, state.offers[0]));
  const [left, right] = state.doors.map((id) => advance(state, [], id));
  assert.deepEqual(left.hand.map((item) => item.id), right.hand.map((item) => item.id));
  assert.deepEqual(left.deck, right.deck);
  assert.equal(advance(state, [], 'vault').carId, state.doors[0]);
});

test('mail and parlor cars add printed loot to matching cards as they are drawn', () => {
  let state = hit(playing([['2', 'clubs']], { car: 'mail', next: [['6', 'hearts']] }));
  assert.equal(state.hand[1].loot, card('6', 'hearts').loot + 12);
  state = hit(playing([['2', 'clubs']], { car: 'mail', next: [['A', 'hearts']] }));
  assert.equal(state.hand[1].loot, card('A', 'hearts').loot, 'aces are not small parcels');
  state = hit(playing([['2', 'clubs']], { car: 'parlor', next: [['K', 'spades']] }));
  assert.equal(state.hand[1].loot, card('K', 'spades').loot + 12);
  state = hit(playing([['2', 'clubs']], { car: 'parlor', next: [['10', 'spades']] }));
  assert.equal(state.hand[1].loot, card('10', 'spades').loot, 'tens are not face cards');
});

test('baggage raises the pocket multiplier and stacks with False Bottom', () => {
  const state = playing([['10', 'clubs'], ['8', 'hearts']], { car: 'baggage' });
  assert.equal(pocketValue(state, state.hand[0].id).multiplier, 3.5);
  state.gear = ['false-bottom'];
  assert.equal(pocketValue(state, state.hand[0].id).multiplier, 4.5);
});

test('express pays a flat bounty at 19 through 21 only', () => {
  const at = (cards) => payout(playing(cards, { car: 'express' }));
  assert.equal(at([['10', 'clubs'], ['8', 'hearts']]).bounty, 0);
  const score = at([['10', 'clubs'], ['9', 'hearts']]);
  assert.equal(score.bounty, 45);
  assert.equal(score.amount, Math.floor(score.base * 2.5) + 45);
  assert.equal(at([['A', 'clubs'], ['K', 'hearts']]).bounty, 45);
  assert.equal(at([['10', 'clubs'], ['9', 'hearts'], ['5', 'clubs']]).bounty, 0);
});

test('the sleeper car shows exactly the card that is drawn, and nowhere else does', () => {
  const state = playing([['10', 'clubs'], ['6', 'hearts']], { car: 'sleeper', next: [['5', 'spades']] });
  assert.equal(knownNext(state).id, 'spades-5');
  assert.equal(bustRisk(state), 0);
  assert.equal(getawayLadder(state).find((rung) => rung.id === 'perfect').chance, 1);
  assert.equal(hit(state).hand.at(-1).id, 'spades-5');
  assert.equal(payout(state).amount, Math.floor(payout({ ...state, carId: 'passenger' }).base * 1.75 * 0.75));
  assert.equal(knownNext({ ...state, carId: 'passenger' }), null);
  assert.match(getGuideMessage(state).text, /5♠ comes next. It makes 21/);
  const doomed = playing([['10', 'clubs'], ['6', 'hearts']], { car: 'sleeper', next: [['K', 'spades']] });
  assert.equal(bustRisk(doomed), 1);
  assert.equal(getGuideMessage(doomed).emphasis, 'stand');
});

test('powder pays more, but a bust burns the pocket and the books still balance', () => {
  let state = playing([['10', 'clubs'], ['8', 'hearts']], { car: 'powder', next: [['K', 'spades']] });
  assert.equal(payout(state).amount, Math.floor(payout(state).base * 2.5 * 1.5));
  state = pocket(state, state.hand[0].id);
  const { secured } = state;
  assert.ok(secured > 0);
  assert.match(getGuideMessage(state).text, /a bust in here burns it/);
  state = hit(state);
  assert.equal(state.result.burned, secured);
  assert.equal(state.result.total, 0);
  assert.equal(state.trainLoot, 0);
  assert.equal(state.totalLoot, 0);
});

test('a throw removes a card’s noise and loot, once per train, and never the pocketed card', () => {
  const state = playing([['10', 'clubs'], ['6', 'hearts'], ['3', 'spades']]);
  const lighter = toss(state, 'clubs-10');
  assert.equal(handTotal(lighter.hand), 9);
  assert.equal(payout(lighter).base, state.hand[1].loot + state.hand[2].loot);
  assert.equal(lighter.deck.length, state.deck.length, 'the card is gone, not reshuffled');
  assert.equal(toss(lighter, 'hearts-6'), lighter);
  assert.equal(state.hand.length, 3, 'the original state is untouched');
  assert.equal(toss(state, 'missing'), state);
  const pocketed = pocket(state, 'clubs-10');
  assert.equal(toss(pocketed, 'clubs-10'), pocketed);
  assert.equal(toss(pocketed, 'hearts-6').hand.length, 2);
  const single = playing([['10', 'clubs']]);
  assert.equal(toss(single, 'clubs-10'), single);
  assert.equal(toss(stand(state), 'clubs-10').hand.length, 3);
});

test('the throw comes back on the next train', () => {
  let state = clearedTrain({});
  state.tossesLeft = 0;
  state = advance(state);
  assert.equal(state.phase, 'camp');
  assert.equal(state.tossesLeft, 1);
  assert.equal(state.carId, 'passenger');
});

test('the ladder’s odds cover every card left and mark where you stand', () => {
  for (let seed = 0; seed < 50; seed++) {
    const camp = createRun(seed);
    const state = chooseEquipment(camp, camp.offers[0]);
    const rungs = getawayLadder(state);
    assert.ok(Math.abs(rungs.reduce((sum, rung) => sum + rung.chance, 0) - 1) < 1e-9);
    assert.equal(rungs.filter((rung) => rung.current).length, 1);
    assert.equal(rungs.at(-1).chance, bustRisk(state));
  }
  const escorted = playing([['10', 'clubs'], ['6', 'hearts']], { gear: ['steady-nerves', 'lucky-horseshoe'] });
  escorted.trainIndex = 2;
  assert.deepEqual(getawayLadder(escorted).map((rung) => rung.multiplier), [0.5, 0.625, 0.875, 3.25, 10, 0]);
});

test('a clean escape glimpses the true next card and what it would have paid; a bust sees nothing', () => {
  let state = playing([['10', 'clubs'], ['6', 'hearts']], { next: [['5', 'spades'], ['2', 'clubs']] });
  const missed = payout(hit(state)).amount;
  state = stand(state);
  assert.equal(state.result.glimpse.card.id, 'spades-5');
  assert.equal(state.result.glimpse.amount, missed);
  assert.match(glimpseVerdict(state).text, /That was 21/);
  assert.equal(glimpseVerdict(state).missed, true);
  assert.equal(advance(state).hand[0].id, 'spades-5', 'it opens the next hand');
  state = stand(playing([['10', 'clubs'], ['6', 'hearts']], { next: [['K', 'spades']] }));
  assert.match(glimpseVerdict(state).text, /busted at 26/);
  state = hit(playing([['10', 'clubs'], ['6', 'hearts']], { next: [['K', 'spades']] }));
  assert.equal(state.result.glimpse, null);
  assert.equal(glimpseVerdict(state), null);
});

test('one more car needs a cleared train and a clean third escape', () => {
  const state = clearedTrain({});
  assert.equal(vaultOffer(state).stake, Math.floor(state.trainLoot / 2));
  assert.equal(vaultOffer({ ...state, trainLoot: TRAINS[0].target - 1 }), null);
  assert.equal(vaultOffer({ ...state, carriageIndex: 1 }), null);
  assert.equal(vaultOffer({ ...state, result: { ...state.result, busted: true } }), null);
  const refused = { ...state, trainLoot: 10 };
  assert.equal(enterVault(refused), refused);
  const vault = enterVault(state);
  assert.equal(vault.phase, 'playing');
  assert.equal(vault.carId, 'vault');
  assert.equal(vault.hand[0].id, state.result.glimpse.card.id);
  assert.equal(vault.trainLoot, state.trainLoot, 'the stake is only lost if the vault stays shut');
});

test('cracking the vault doubles the payout; walking away early or busting costs the stake', () => {
  const before = clearedTrain({});
  const enter = (cards, next = []) => {
    const state = enterVault(before);
    return { ...state, hand: cards.map(([rank, suit]) => card(rank, suit)), deck: next.map(([rank, suit]) => card(rank, suit)) };
  };
  let state = enter([['10', 'spades'], ['8', 'spades']]);
  assert.equal(payout(state).amount, payout(state).base * 2.5 * VAULT.multiplier);
  state = stand(state);
  assert.equal(state.result.cracked, true);
  assert.equal(state.trainLoot, before.trainLoot + state.result.total);
  assert.equal(state.rewards.filter((reward) => reward.id.endsWith('vault')).length, 1);
  assert.equal(state.result.reputation, 4 + VAULT.reputation);

  for (const failed of [stand(enter([['10', 'spades'], ['7', 'spades']])), hit(enter([['10', 'spades'], ['7', 'spades']], [['K', 'hearts']]))]) {
    const { stake } = failed;
    assert.equal(failed.result.cracked, false);
    assert.equal(failed.result.forfeited, stake);
    assert.equal(failed.trainLoot, before.trainLoot - stake);
    assert.equal(failed.totalLoot, before.totalLoot - stake);
    assert.equal(vaultOffer(failed), null, 'only one vault per train');
    const next = advance(failed);
    assert.equal(next.phase, 'camp', 'the train still counts as cleared');
    assert.equal(next.trainIndex, 1);
    assert.equal(next.carriedIn, before.trainLoot - stake - TRAINS[0].target);
    assert.ok(next.carriedIn < 0);
    assert.match(getTrainBriefing(1, next.carriedIn).text, /in the hole/);
    assert.equal(next.vault, false);
    assert.equal(next.stake, 0);
  }
});

test('losing the last vault still wins the run, with a smaller take', () => {
  let state = clearedTrain({}, TRAINS[2].target);
  state.trainIndex = 2;
  const take = state.totalLoot;
  state = enterVault(state);
  state = { ...state, hand: [card('10', 'spades'), card('2', 'spades')] };
  state = advance(stand(state));
  assert.equal(state.phase, 'won');
  assert.equal(state.totalLoot, take - Math.floor(state.stake));
});

test('accounting and card conservation hold through full runs with throws, doors, and vaults', () => {
  let vaults = 0;
  for (let seed = 0; seed < 200; seed++) {
    let state = createRun(seed, ['steady-nerves', 'mixed-cargo']);
    for (let step = 0; step < 200 && !['won', 'lost'].includes(state.phase); step++) {
      if (state.phase === 'camp') state = chooseEquipment(state, state.offers[seed % 3]);
      else if (state.phase === 'result') {
        if (vaultOffer(state)) { vaults++; state = enterVault(state); } else state = advance(state, [], state.doors[step % 2]);
      } else {
        const total = handTotal(state.hand);
        if (!state.pocketedId && total >= 14) state = pocket(state, state.hand[0].id);
        else if (total >= 15 && toss(state, state.hand.at(-1).id) !== state) state = toss(state, state.hand.at(-1).id);
        else state = total < 18 ? hit(state) : stand(state);
      }
      const seen = [...state.deck, ...state.hand].map((item) => item.id);
      assert.equal(new Set(seen).size, seen.length);
      const settled = state.history.reduce((sum, hand) => sum + hand.total - hand.forfeited, 0);
      assert.equal(state.totalLoot, settled + (state.phase === 'playing' ? state.secured : 0));
      assert.ok(state.totalLoot >= 0);
      assert.ok(state.trainIndex === 0 || state.trainLoot >= -TRAINS[state.trainIndex - 1].target);
    }
    assert.ok(['won', 'lost'].includes(state.phase));
  }
  assert.ok(vaults > 20);
});
