import { TRAINS, SIDE_JOBS, SUITS, GEAR, VAULT, handTotal, payout, pocket, toss, bustRisk, knownNext, vaultOffer } from './game.js';

const money = (value) => `${value < 0 ? '−' : ''}$${Math.abs(value).toLocaleString('en-US')}`;
const cardName = (card) => `${card.rank}${SUITS.find((suit) => suit.id === card.suit).symbol}`;
const times = (value) => `×${Number(value.toFixed(3))}`;
const message = (mood, eyebrow, title, text, hint, emphasis = null) => ({ mood, eyebrow, title, text, hint, emphasis });

export function getTrainBriefing(trainIndex, carried = 0) {
  if (!Number.isInteger(trainIndex) || !TRAINS[trainIndex]) throw new RangeError('Unknown train.');
  const train = TRAINS[trainIndex];
  const rule = train.modifier === 'none'
    ? 'Draw cards for more loot, then cash out at 21 or less.' : train.description;
  return message('welcome', `JOB ${trainIndex + 1} OF ${TRAINS.length}`, train.name,
    `You need ${money(train.target)} across three carriages.${carried > 0 ? ` The ${money(carried)} you carried over already counts.` : carried < 0 ? ` That vault left us ${money(-carried)} in the hole.` : ''} ${rule}`,
    'Choose one free piece of gear. The cash target is required; the side job is optional.');
}

// What was waiting behind the door you did not open.
export function glimpseVerdict(state) {
  const seen = state.result?.glimpse;
  if (!seen) return null;
  const { loose, alarm } = state.result;
  const gap = seen.amount - loose;
  const text = seen.total > 21 ? `You’d have busted at ${seen.total}. Good nose for trouble.`
    : seen.total === 21 && alarm !== 21 ? `That was 21, for ${money(seen.amount)}. Ouch.`
      : gap > 0 ? `That made ${seen.total}, for ${money(gap)} more.`
        : 'No better than what you took. Nice timing.';
  const comesNext = state.carriageIndex < 2 || Boolean(vaultOffer(state));
  return { card: seen.card, text, missed: seen.total <= 21 && gap > 0, next: comesNext ? 'It opens the next hand on this train.' : '' };
}

function vaultResult(state) {
  const { result } = state;
  const nextTrain = TRAINS[state.trainIndex + 1];
  const onward = nextTrain ? `Next up: ${nextTrain.name}. ${nextTrain.description}` : 'That was the last train. We’re heading west.';
  if (result.cracked) return message('cheer', 'VAULT CRACKED', 'She’s open! Fill the bags!', `${money(result.total)} from the vault, and your ${money(state.stake)} stake comes home.`, onward);
  return message('concern', 'VAULT SEALED', result.busted ? 'They were waiting for us.' : 'She wouldn’t budge.',
    `The ${money(result.forfeited)} stake is gone${result.secured ? `, though your pocketed ${money(result.secured)} is safe` : ''}. The train still counts as cleared.`,
    state.trainLoot < TRAINS[state.trainIndex].target && nextTrain ? `We board the next train ${money(TRAINS[state.trainIndex].target - state.trainLoot)} in the hole. ${onward}` : onward);
}

function resultMessage(state) {
  if (state.vault) return vaultResult(state);
  const train = TRAINS[state.trainIndex];
  const result = state.result;
  const shortfall = Math.max(0, train.target - state.trainLoot);
  const left = Math.max(0, 2 - state.carriageIndex);
  const nextTrain = TRAINS[state.trainIndex + 1];
  let text = result.busted
    ? result.secured > 0
      ? `The loose loot is gone, but your pocketed ${money(result.secured)} stayed safe.`
      : result.burned ? `The powder went up, and your pocketed ${money(result.burned)} went with it.`
        : 'The guards took the loose loot. Nothing was pocketed this time.'
    : `${money(result.total)} kept: ${money(result.loose)} cashed out and ${money(result.secured)} already pocketed.`;
  let hint;
  if (shortfall > 0) {
    hint = left > 0
      ? `${money(shortfall)} still needed, with ${left} ${left === 1 ? 'carriage' : 'carriages'} left. The side job is optional.`
      : `${money(shortfall)} short of the target. Finish the job to end this run; your reputation stays.`;
  } else {
    text += nextTrain
      ? ` Next up: ${nextTrain.name}. ${nextTrain.description}`
      : ' This is the final train—finish it to win the run.';
    if (left === 0) {
      hint = `Target cleared. Finish the job to ${nextTrain ? 'ride to the next train' : 'win'}. No side job required.${vaultOffer(state) ? ' Or… there is one more car.' : ''}`;
    } else if (state.sideJobComplete) {
      hint = `Both goals met. Leave now to ${nextTrain ? 'ride on' : 'win'}, or play ${left} more ${left === 1 ? 'carriage' : 'carriages'} for extra rewards.`;
    } else {
      hint = `Cash target met.${nextTrain ? ' Anything extra rides with you to the next train.' : ''} Play the remaining ${left} ${left === 1 ? 'carriage' : 'carriages'} to ${nextTrain ? 'ride on' : 'win'}, or complete the optional side job to leave early.`;
    }
  }
  return message(result.busted ? 'concern' : 'cheer', `CARRIAGE ${state.carriageIndex + 1} RESULT`,
    result.busted ? result.secured > 0 ? 'Good thing we hid some cash.' : 'Well, the guards noticed.'
      : result.perfect ? 'The perfect getaway, partner.' : 'Money in the saddlebag!',
    text, hint);
}

export function getGuideMessage(state, selectedId = null) {
  if (!state) {
    return message('welcome', 'YOUR TRAIL GUIDE', "I'm Dusty. Let's ride!",
      'Draw cards for loot. Cash out at 21 or less. Pocket one find to lock in its cash at the current multiplier, even if you bust.',
      'Clear each train’s cash target to ride on. Side jobs are optional.');
  }
  if (state.phase === 'won') {
    return message('cheer', 'ALL TRAINS CLEARED', 'We made it west!',
      `${money(state.totalLoot)} earned and ${state.reputationEarned} REP gained this run. That’s a story worth telling.`,
      'Your reputation and gear unlocks carry into the next run.');
  }
  if (state.phase === 'lost') {
    const train = TRAINS[state.trainIndex];
    return message('concern', 'END OF THE LINE', 'A new trail next time.',
      `We banked ${money(state.trainLoot)} of the ${money(train.target)} needed on ${train.name}.`,
      'Your reputation stays. Try another gear choice on your next run.');
  }
  if (state.phase === 'camp') {
    const briefing = getTrainBriefing(state.trainIndex, state.carriedIn);
    const job = SIDE_JOBS.find((item) => item.id === state.sideJobId);
    return { ...briefing, hint: `Choose one free piece of gear. ${job.name} is an optional side job worth ${job.reward} REP.` };
  }
  if (state.phase === 'result') return resultMessage(state);

  const total = handTotal(state.hand);
  const score = payout(state).amount;
  const risk = bustRisk(state);
  const percent = Math.round(risk * 100);
  const selected = !state.pocketedId && state.hand.find((card) => card.id === selectedId);
  if (selected) {
    const secured = pocket(state, selected.id);
    return message('welcome', 'POCKET PREVIEW', 'Here’s the tradeoff.',
      `Pocket the ${selected.rank} of ${selected.suit} to lock its ${money(selected.loot)} at ${times(secured.pocketMultiplier)}: ${money(secured.secured)} safe cash. Cash-out payout changes from ${money(score)} to ${money(payout(secured).amount)}.`,
      `${total === 21 ? `Your hand total stays ${total}. That card still counts toward 21.`
        : `Your hand total stays ${total}. Waiting could lock a bigger multiplier, if you don’t bust first.`}${state.carId === 'powder' ? ' Careful: a bust in the Powder Car burns your pocket too.' : ''}${state.tossesLeft ? ` Or toss it out the window to drop to ${handTotal(toss(state, selected.id).hand)}.` : ''}`, 'pocket');
  }
  const throwable = state.pocketedId && state.tossesLeft && state.hand.find((card) => card.id === selectedId && card.id !== state.pocketedId);
  if (throwable) {
    const lighter = toss(state, throwable.id);
    return message('welcome', 'TOSS PREVIEW', 'Out the window with it?',
      `Losing the ${cardName(throwable)} drops your hand from ${total} to ${handTotal(lighter.hand)}. Cash-out payout changes from ${money(score)} to ${money(payout(lighter).amount)}.`,
      'You get one throw per train. The card is gone for good.', 'toss');
  }
  const next = knownNext(state);
  if (next) {
    const after = handTotal([...state.hand, next]);
    const better = after <= 21 && payout({ ...state, hand: [...state.hand, { ...next, boosted: state.boostNext }] }).amount >= score;
    return message(after > 21 ? 'concern' : 'welcome', 'LIGHTS OUT', after > 21 ? 'Shh. That one’s trouble.' : 'Shh. I can see the next one.',
      after > 21 ? `The ${cardName(next)} comes next, and it busts us at ${after}. Cash out ${money(score)}, or toss something to make room.`
        : `The ${cardName(next)} comes next. It makes ${after}.`,
      'Everybody in the Sleeper Car is dreaming. Payouts here are ×0.75.', after > 21 ? 'stand' : better ? 'hit' : null);
  }
  if (state.vault) {
    const ready = total >= VAULT.minimum;
    return message(ready ? 'cheer' : 'concern', 'ONE MORE CAR', ready ? 'I heard it click. Go, go!' : 'Listen for the tumblers.',
      ready ? `At ${total} the vault opens. Cash out for ${money(score)}, and your ${money(state.stake)} stake comes home.`
        : `You’re at ${total}. The vault needs ${VAULT.minimum}–21, and leaving now forfeits your ${money(state.stake)} stake.`,
      ready ? `Another card has a ${percent}% bust risk.` : `${percent}% bust risk on the next card.${state.tossesLeft ? ' You still have a throw if you need room.' : ''}`, ready ? 'stand' : 'hit');
  }
  if (total === 21) {
    return message('cheer', 'PERFECT TOTAL', 'Twenty-one. Time to vanish.',
      `Cash out ${money(score)} now.${state.secured ? ` Your pocketed ${money(state.secured)} is already safe.` : ''}`,
      risk === 1 ? 'Every remaining card would bust this hand.' : '21 earns the best getaway multiplier. You can collect it now.', 'stand');
  }
  if (state.pocketedId) {
    const hint = risk === 0
      ? 'The next card cannot bust this hand. Draw a card for more loot.'
      : risk >= 0.6
        ? `${percent}% chance of busting on the next draw. Cash out ${money(score)} to keep the loose loot too.`
        : `Cash out ${money(score)}, or draw a card with a ${percent}% bust risk.`;
    const powder = state.carId === 'powder';
    return message(risk >= 0.6 ? 'concern' : 'welcome', 'POCKET USED', state.boostNext ? 'Fast hands, careful feet.' : powder ? 'Mind the dynamite.' : 'Your stash is safe.',
      `${money(state.secured)} is locked in at ${times(state.pocketMultiplier)}${powder ? ', but a bust in here burns it' : ' and stays yours even if you bust'}. The pocketed card still counts toward 21.${state.boostNext ? ` Your next drawn card earns ×${GEAR.fastHands} loose loot.` : ''}`,
      hint, risk === 0 ? 'hit' : risk >= 0.6 ? 'stand' : null);
  }
  if (risk === 0) {
    return message('welcome', 'ROOM FOR ONE MORE', 'A safe next step.',
      `Your hand totals ${total}. None of the remaining cards can bust you on this draw.`,
      'Draw a card for more loot. A later draw may still bust, so check again afterward.', 'hit');
  }
  if (risk >= 0.6) {
    return message('concern', 'WATCH YOUR STEP', 'Getting mighty close.',
      `${percent}% of the remaining cards would bust this hand. Cash out now to collect ${money(score)}.`,
      state.tossesLeft ? 'Or select a card and toss it out the window to make room. You get one throw per train.'
        : state.gear.includes('all-or-nothing') ? `Pocketing now would forfeit All or Nothing’s ×${GEAR.allOrNothing} payout.`
        : 'Still feeling bold? Pocket a find first to lock in this multiplier.', 'stand');
  }
  return message('welcome', 'YOUR NEXT MOVE', 'A promising haul, partner.',
    `Your hand totals ${total}. Cash out ${money(score)}, or draw a card with a ${percent}% bust risk.`,
    state.carId === 'powder' ? 'Everything pays ×1.5 in here, but a bust burns your pocket as well as the loose loot.'
      : 'You can pocket one find first. It locks in this multiplier and survives a bust; its card still counts toward 21.');
}
