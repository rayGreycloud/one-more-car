import './style.css';
import { createRun, handTotal, payout, bustRisk, pocket, pocketValue, toss, knownNext, getawayLadder, vaultOffer, EQUIPMENT, TRAINS, SIDE_JOBS, CARS, SUITS, VAULT } from './game.js';
import { mountGame } from './scene.js';
import { SoundEngine } from './audio.js';
import { RANKS, freshProfile, loadProfile, saveProfile, rankProgress, unlockedEquipment, earnReputation, recordRun } from './profile.js';
import { getGuideMessage, getTrainBriefing, glimpseVerdict } from './guide.js';
import { applyMove, newRun, saveRun, loadRun, clearRun, dailySeed, dayStamp, DAILY_UNLOCKS } from './run.js';
import { outlawName, deeds, trainMarks, shareText, runStats } from './legend.js';

const $ = (selector) => document.querySelector(selector);
const money = (value) => `${value < 0 ? '−' : ''}$${Math.abs(value).toLocaleString('en-US')}`;
const carOf = (state) => CARS.find((item) => item.id === (state?.carId ?? 'passenger'));
const suitOf = (card) => SUITS.find((item) => item.id === card.suit);
const cardLabel = (card) => `${card.rank}${suitOf(card).symbol}`;
const times = (value) => `×${Number(value.toFixed(3))}`;
const icons = {
  train: '<path d="M4 16h17v-6h-7V4H8v8H4z"/><path d="M9 5h4v4H9zM3 16h19M15 10V7h3v3"/><circle cx="8" cy="19" r="2"/><circle cx="17" cy="19" r="2"/>',
  bag: '<path d="m8 3 1 5c-8 8-6 13 3 13s11-5 3-13l1-5-4 1zM8 8h8M12 11v7m-3-5h5m-4 3h5"/>',
  bolt: '<path d="m14 2-9 12h7l-2 8 10-13h-7z"/>',
  star: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  hand: '<path d="M6 13V7a2 2 0 0 1 4 0v5-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v7l2-2c2-2 4 0 2 3l-5 7H9l-6-6c-2-3 0-5 3-2z"/>',
  diamond: '<path d="m3 8 5-5h8l5 5-9 14zM3 8h18M8 3l4 19 4-19"/>',
  shoe: '<path d="M5 3h4v10c0 5 6 5 6 0V3h4v10c0 11-14 11-14 0zM6 7h2m8 0h2M6 11h2m8 0h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
  crown: '<path d="m3 7 4 5 5-8 5 8 4-5-2 12H5z"/>',
  safe: '<rect x="3" y="3" width="18" height="16" rx="2"/><circle cx="12" cy="11" r="4"/><path d="M12 7v2m0 4v2m-4-4h2m4 0h2M6 19v2m12-2v2"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-4 1-8z"/>',
  window: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16M12 3v18"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  deck: '<rect x="7" y="3" width="13" height="17" rx="2"/><path d="M4 6H3v16h13M14 7l3 5-3 5-3-5z"/>',
  sound: '<path d="m3 9 4 0 5-5v16l-5-5H3zM16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
  mute: '<path d="m3 9 4 0 5-5v16l-5-5H3zM17 9l5 6m0-6-5 6"/>',
};
function icon(name, size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.star}</svg>`;
}

$('#app').innerHTML = `
  <div class="page-shell">
    <header class="masthead">
      <a class="brand" href="./" aria-label="One More Car home"><span class="brand-mark">${icon('train', 31)}</span><span><span class="eyebrow">A BORDERLAND ORIGINAL</span><span class="wordmark">ONE MORE CAR<span class="brand-dot">.</span></span></span></a>
      <nav aria-label="Game controls"><button class="text-button" data-action="rules">How to play <span class="help-mark">?</span></button><button class="icon-button" id="sound-button" data-action="sound" aria-label="Enable sound" title="Enable sound">${icon('mute', 20)}</button><button class="icon-button" data-action="restart" aria-label="Start a new run" title="New run">↻</button></nav>
    </header>
    <div class="edition-line"><span>A LITTLE LUCK. A LITTLE LARCENY.</span><span>BLACKJACK • TRAIN ROBBERIES • BAD DECISIONS</span></div>
    <div class="rail-route" id="rail-route" aria-label="Your three-train route"></div>
    <main id="main-menu" class="main-menu" aria-labelledby="menu-title" hidden></main>
    <main class="game-layout">
      <aside class="sidebar" aria-label="Run progress and equipment">
        <section class="job-ticket">
          <div class="ticket-art" aria-hidden="true"></div>
          <div class="eyebrow ticket-label">THE JOB <span id="train-number">01 / 03</span></div>
          <h1 id="train-name">The Sundown Local</h1>
          <p class="route" id="train-route">DRY CREEK → RED ROCK</p>
          <div class="ticket-perforation"></div>
          <div class="target-label"><span>TRAIN HAUL</span><span id="target-label">TARGET $200</span></div>
          <div class="haul-total" id="train-loot">$0<span> / $200</span></div>
          <div class="progress-track" role="progressbar" id="target-progress" aria-label="Train cash target" aria-valuemin="0" aria-valuemax="200" aria-valuenow="0"><span></span></div>
          <p class="target-note" id="target-note">Make the target in three carriages.</p>
          <div class="carriages" id="carriages" aria-label="Carriage progress"></div>
        </section>
        <button class="reputation-card" data-action="reputation" aria-label="View outlaw ranks and unlocks"><span class="eyebrow">YOUR REPUTATION <span id="rank-level">LV. 1</span></span><span class="rank-name" id="rank-name">Greenhorn</span><span class="reputation-track"><span id="reputation-fill"></span></span><span id="rank-progress">0 / 20 REP</span><small id="rank-unlock">Next: Steady Nerves</small></button>
        <section class="kit-section"><div class="section-heading"><h2>YOUR KIT</h2><span id="kit-count">0 / 3</span></div><div id="equipment-list"></div></section>
        <button class="shoe-button" data-action="shoe">${icon('deck', 23)}<span><strong id="shoe-count">52 cards in the shoe</strong><small>Inspect the remaining ranks</small></span><span>↗</span></button>
        <p class="sidebar-note">“Enough” is a word for honest folk.</p>
      </aside>
      <section class="play-area" aria-label="Blackjack table">
        <div class="table-heading"><div><span class="eyebrow" id="carriage-label">CARRIAGE 01 OF 03</span><h2 id="carriage-title">Passenger Car</h2><p class="car-twist" id="car-twist"></p></div><div class="table-meta"><span class="rule-tag" id="rule-tag">★ AN EASY MARK</span><button class="mini-rank" id="mini-rank" data-action="reputation">LV. 1 · Greenhorn</button></div></div>
        <div class="mobile-target" id="mobile-target">Train haul $0 / $200</div>
        <div class="side-job" id="side-job"><span class="side-job-icon">${icon('star', 19)}</span><div><strong>There’s more to a job than the gold.</strong><span>Complete side jobs to grow your reputation.</span></div><span class="side-job-reward">+10 REP</span></div>
        <div class="table-frame"><div id="game-table" role="img" aria-label="Playing cards on a train carriage table. Card controls are available immediately after the canvas."></div></div>
        <div id="hand-access" class="hand-access" aria-label="Select a card to pocket"></div>
        <div class="table-ledger">
          <div class="alarm-block"><span class="eyebrow">HAND TOTAL · KEEP ≤ 21</span><div><strong id="alarm-value">—</strong><span class="out-of"> / 21</span><span class="risk-label" id="risk-label">WAITING TO BOARD</span></div></div>
          <div class="payout-block"><span class="eyebrow">CASH OUT NOW</span><strong id="escape-value">$0</strong><span id="escape-math">Loose loot × getaway bonus</span></div>
          <div class="secured-block"><span class="eyebrow">ALREADY SAFE</span><strong id="secured-value">$0</strong><span id="secured-note">Yours, even if you bust.</span></div>
        </div>
        <div class="ladder" id="ladder" role="group"></div>
        <div class="action-panel" id="action-panel">
          <div class="action-buttons"><button class="button button-primary" id="hit-button" data-action="hit" disabled><span class="action-copy"><strong>Draw a card</strong><small id="draw-detail">More loot. More risk.</small></span><kbd>H</kbd></button><button class="button button-escape" id="stand-button" data-action="stand" disabled><span class="action-copy"><strong id="cashout-label">Cash out</strong><small id="cashout-detail">End this hand safely</small></span><kbd>S</kbd></button><button class="button button-pocket" id="pocket-button" data-action="pocket" disabled>${icon('bag', 19)}<span class="action-copy"><strong id="pocket-label">Pocket a card</strong><small id="pocket-detail">Select a card first</small></span><kbd>P</kbd></button><button class="button button-toss" id="toss-button" data-action="toss" disabled>${icon('window', 19)}<span class="action-copy"><strong id="toss-label">Toss a card</strong><small id="toss-detail">Select a card first</small></span><kbd>T</kbd></button></div>
          <p class="action-hint" id="action-hint"></p>
        </div>
        <div class="result-panel" id="result-panel" tabindex="-1" role="group" aria-label="Carriage result" hidden></div>
        <div class="bonus-strip" id="bonus-strip" aria-label="Active bonuses" hidden></div>
        <section class="guide-panel" id="guide-panel" aria-label="Dusty’s advice">
          <div class="dusty-portrait mood-welcome" id="guide-portrait" aria-hidden="true"></div>
          <div class="guide-copy"><span class="guide-name">DUSTY <span>YOUR GETAWAY GUIDE</span></span><strong id="guide-title"></strong><p id="guide-text"></p><small id="guide-hint"></small></div>
        </section>
        <p class="table-footnote"><span>POCKET ONCE. PUSH YOUR LUCK. DON’T GET GREEDY.</span><span>21 = PERFECT GETAWAY</span></p>
      </section>
    </main>
    <footer class="page-footer"><span>ONE MORE CAR <span class="footer-star">✦</span> THE FRONTIER DEMO</span><span id="run-stamp">THREE TRAINS BETWEEN YOU & FREEDOM</span></footer>
    <div id="announcement" class="sr-only" role="status" aria-live="polite"></div>
    <div id="reward-toast" class="reward-toast" role="status" hidden></div>
    <p id="save-notice" class="save-notice" hidden>Progress is saved for this session only. Browser storage is unavailable.</p>
  </div>
  <dialog id="game-dialog" aria-labelledby="dialog-title"><div id="dialog-content"></div></dialog>
`;

let state = null;
let run = null;
let reveal = null;
let resultShownAt = 0;
let atMainMenu = false;
let selectedId = null;
let scene = null;
let dialogKind = '';
let soundEnabled = false;
const soundEngine = new SoundEngine();
let storage = null;
try { storage = window.localStorage; } catch { /* Private modes can refuse storage; the game still plays. */ }
const profileLoad = storage ? loadProfile(storage) : { profile: freshProfile(), available: false };
let profile = profileLoad.profile;
let storageAvailable = profileLoad.available;
let recentPromotion = null;
let toastTimer;
let guideKey = '';
const cashCounters = new WeakMap();
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const dialog = $('#game-dialog');
const querySeed = new URLSearchParams(window.location.search).get('seed');
const linkedSeed = querySeed !== null && /^\d{1,10}$/.test(querySeed) && Number(querySeed) <= 0xffffffff ? Number(querySeed) : null;

function announce(message) { $('#announcement').textContent = message; }
function randomSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]; }

function showMoney(element, value) {
  const previous = cashCounters.get(element);
  if (previous?.target === value) return;
  if (previous?.frame) cancelAnimationFrame(previous.frame);
  const counter = { target: value, value: previous?.value ?? value, frame: null };
  cashCounters.set(element, counter);
  if (!previous || reduceMotion.matches) { element.textContent = money(value); counter.value = value; return; }
  const from = counter.value;
  const started = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - started) / 480);
    counter.value = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
    element.textContent = money(counter.value);
    if (progress < 1) counter.frame = requestAnimationFrame(tick);
  };
  counter.frame = requestAnimationFrame(tick);
}

function persistProfile() {
  storageAvailable = saveProfile(storage, profile);
  $('#save-notice').hidden = storageAvailable;
}

async function enableSound(enabled) {
  try {
    soundEnabled = await soundEngine.setEnabled(enabled);
    profile.sound = soundEnabled;
    persistProfile();
    renderSoundButton();
  } catch { announce('Sound could not be enabled in this browser. Try the sound button again.'); }
}

function renderSoundButton() {
  $('#sound-button').innerHTML = icon(soundEnabled ? 'sound' : 'mute', 20);
  $('#sound-button').setAttribute('aria-label', soundEnabled ? 'Mute sound' : 'Enable sound');
  $('#sound-button').title = soundEnabled ? 'Mute sound' : 'Enable sound';
}

function rewardToast(title, detail) {
  const toast = $('#reward-toast');
  clearTimeout(toastTimer);
  toast.innerHTML = `<div class="dusty-portrait mood-cheer" aria-hidden="true"></div><div><strong>${title}</strong><span>${detail}</span></div>`;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5500);
}

function promotionBanner() {
  return recentPromotion ? `<div class="promotion-banner">${icon('star', 25)}<div><strong>Level ${recentPromotion.level} · ${recentPromotion.name}</strong><span>${recentPromotion.reward}</span></div></div>` : '';
}

function profileSummary() {
  const { rank, next } = rankProgress(profile);
  return `<div class="career-summary"><strong>LV. ${rank.level} ${rank.name} · ${profile.reputation} REP</strong><span>${next ? `${next.reputation - profile.reputation} REP until ${next.name}` : 'Frontier Legend · keep chasing your best take'}</span></div>`;
}

function guideMarkup(message, extraClass = '') {
  return `<div class="guide-panel modal-guide ${extraClass}"><div class="dusty-portrait mood-${message.mood}" aria-hidden="true"></div><div class="guide-copy"><span class="guide-name">DUSTY <span>YOUR GETAWAY GUIDE</span></span><strong>${message.title}</strong><p>${message.text}</p>${message.hint ? `<small>${message.hint}</small>` : ''}</div></div>`;
}

function renderGuide() {
  const message = getGuideMessage(state, selectedId);
  const nextKey = JSON.stringify(message);
  if (guideKey !== nextKey) {
    guideKey = nextKey;
    $('#guide-portrait').className = `dusty-portrait mood-${message.mood}`;
    $('#guide-title').textContent = message.title;
    $('#guide-text').textContent = message.text;
    $('#guide-hint').textContent = message.hint;
    $('#guide-hint').hidden = !message.hint;
    $('#guide-panel').dataset.mood = message.mood;
    if (!reduceMotion.matches) $('#guide-portrait').animate([{ transform: 'translateY(5px) rotate(-3deg)' }, { transform: 'translateY(0) rotate(0)' }], { duration: 320, easing: 'ease-out' });
  }
  for (const action of ['hit', 'stand', 'pocket', 'toss']) $(`#${action}-button`).classList.toggle('guide-suggested', state?.phase === 'playing' && message.emphasis === action);
}

function showDialog(kind, html) {
  dialogKind = kind;
  const saved = state && !['won', 'lost'].includes(state.phase);
  $('#dialog-content').innerHTML = `<div class="dialog-toolbar"><span>${saved ? 'Your run is saved as you go.' : 'Earned reputation stays with you.'}</span><button class="button button-escape" data-action="quit" title="Return to the main menu">${saved ? 'Save & quit' : 'Quit game'}</button></div>${html}`;
  if (!dialog.open) dialog.showModal();
  const first = dialog.querySelector('[autofocus]') || dialog.querySelector('.modal-body button');
  first?.focus({ preventScroll: true });
  dialog.scrollTop = 0;
}

function closeDialog() {
  dialog.close();
  dialogKind = '';
}

async function quitGame() {
  closeDialog();
  const saved = loadRun(storage);
  state = null;
  selectedId = null;
  recentPromotion = null;
  atMainMenu = true;
  clearTimeout(toastTimer);
  $('#reward-toast').hidden = true;
  // Stop playback without changing the player's saved sound preference.
  soundEnabled = await soundEngine.setEnabled(false);
  renderSoundButton();
  $('#main-menu').innerHTML = `<div class="camp-art railroad-illustration"><span>THE FRONTIER CAN WAIT</span><strong>Back at camp.</strong></div><div class="modal-body welcome-body"><h1 id="menu-title" tabindex="-1">Thanks for riding, partner.</h1>${guideMarkup({ mood: 'welcome', title: 'We’ll ride again another day.', text: saved ? `I’ll hold your seat on ${TRAINS[saved.state.trainIndex].name}. Your haul and gear are safe with me.` : 'Your earned reputation and unlocked gear stay with you.', hint: saved ? 'You can close this tab and pick up right where you left off.' : 'You can close this tab, or start a fresh run whenever you’re ready.' })}${profileSummary()}<button class="button button-primary wide" data-action="welcome">${saved ? 'Back to the trail' : 'Play again'} ${icon('arrow', 20)}</button></div>`;
  render();
  window.scrollTo({ top: 0 });
  $('#menu-title').focus({ preventScroll: true });
  announce(`${saved ? 'Run saved.' : 'Game ended.'} Your earned reputation and unlocks are kept. Main menu.`);
}

function showWelcome() {
  const saved = loadRun(storage)?.state;
  const today = dayStamp(new Date());
  const best = profile.daily.day === today ? `Your best today: ${money(profile.daily.best)}` : 'One deal, the same for everybody. All gear in play.';
  const buttons = `${saved ? `<button class="button button-primary wide" data-action="continue" autofocus><span class="action-copy"><strong>Continue your run</strong><small>${TRAINS[saved.trainIndex].name} · ${money(saved.trainLoot)} of ${money(TRAINS[saved.trainIndex].target)}</small></span>${icon('arrow', 20)}</button>` : ''}<div class="welcome-buttons"><button class="button ${saved ? 'button-escape' : 'button-primary'}" data-action="start" ${saved ? '' : 'autofocus'}><span class="action-copy"><strong>${saved ? 'Start a fresh run' : 'Let’s ride'}</strong><small>${linkedSeed === null ? 'A new deal every time' : `Seed ${linkedSeed} from your link`}</small></span>${icon('arrow', 20)}</button><button class="button button-escape" data-action="daily"><span class="action-copy"><strong>Today’s Train</strong><small>${best}</small></span>${icon('star', 19)}</button></div>`;
  showDialog('welcome', `<div class="welcome-art railroad-illustration"><span>THREE TRAINS BETWEEN YOU & FREEDOM</span></div><div class="modal-body welcome-body"><span class="eyebrow">BLACKJACK WITH A GETAWAY PLAN</span><h2 id="dialog-title">Howdy, partner.</h2>${guideMarkup({ mood: 'welcome', title: 'I’m Dusty. I’ll show you the ropes.', text: `Collect loot without going over 21. Take ${money(TRAINS[0].target)} from the first train’s three hands to reach the next stop. Anything extra rides with you.`, hint: 'The card number adds to your hand. The dollar amount is its loot.' })}${saved ? '' : `<div class="welcome-rules"><span><b>01</b> <strong>Draw a card</strong> for more loot and a bigger hand.</span><span><b>02</b> <strong>Cash out</strong> before your hand goes over 21.</span><span><b>03</b> <strong>Pocket one card</strong> to lock in its cash, even in a bust.</span><span><b>04</b> <strong>Choose your next carriage</strong>, and know when to stop.</span></div>`}${profile.reputation ? profileSummary() : ''}<label class="sound-choice"><input type="checkbox" id="welcome-sound" ${profile.sound ? 'checked' : ''}> Sound effects & quiet train ambience</label>${buttons}<p class="modal-fine">5–10 minutes per run. Earn reputation and unlock gear. No real money.</p></div>`);
}

function showCamp() {
  const train = TRAINS[state.trainIndex];
  const job = SIDE_JOBS.find((item) => item.id === state.sideJobId);
  showDialog('camp', `<div class="camp-art railroad-illustration"><span>TRAIN ${state.trainIndex + 1} OF 3</span><strong>${train.name}</strong></div><div class="modal-body"><span class="eyebrow">${state.trainIndex === 0 ? 'BEFORE YOU BOARD' : `TRAIN CLEARED · +8 REPUTATION${state.carriedIn > 0 ? ` · ${money(state.carriedIn)} RIDES WITH YOU` : state.carriedIn < 0 ? ` · ${money(-state.carriedIn)} IN THE HOLE` : ''}`}</span><h2 id="dialog-title">Pick your free gear.</h2>${guideMarkup(getTrainBriefing(state.trainIndex, state.carriedIn))}${promotionBanner()}<div class="gear-choices">${state.offers.map((id) => {
    const gear = EQUIPMENT.find((item) => item.id === id);
    return `<button class="gear-choice" data-action="equip" data-id="${id}"><span class="gear-choice-icon">${icon(gear.icon, 30)}</span><span class="eyebrow">${gear.label}</span><strong>${gear.name}</strong><span>${gear.description}</span><span class="choose-label">TAKE IT ${icon('arrow', 15)}</span></button>`;
  }).join('')}</div><div class="next-job"><span>${icon('star', 29)}</span><div><strong>Optional side job · ${job.name} · +${job.reward} REP</strong><p>${job.description}</p></div></div><p class="modal-fine">Pick one item to board. Equipment works automatically and stays for this run.</p></div>`);
}

function showEnd() {
  const won = state.phase === 'won';
  const { escapes, perfects, vaults } = runStats(state);
  const daily = Boolean(state.daily);
  showDialog('end', `<div class="modal-body end-body"><div class="poster ${won ? 'poster-won' : ''}"><span class="poster-wanted">WANTED</span><span class="poster-crime">FOR ROBBING ${state.history.length} CARRIAGES OF THE BORDERLAND RAILROAD</span><div class="poster-frame"><div class="dusty-portrait mood-${won ? 'cheer' : 'concern'}" aria-hidden="true"></div></div><small>LAST SEEN WITH A COYOTE</small><h2 id="dialog-title">${outlawName(state)}</h2><ul class="poster-deeds">${deeds(state).map((deed) => `<li>${deed}</li>`).join('')}</ul><div class="poster-marks">${trainMarks(state).map((train) => `<span><b aria-hidden="true">${train.marks}</b>${train.name}</span>`).join('')}</div><span class="poster-reward">REWARD</span><strong class="poster-bounty">${money(state.totalLoot)}</strong><small>${won ? 'ESCAPED WEST · WHEREABOUTS UNKNOWN' : `CORNERED ON ${TRAINS[state.trainIndex].name.toUpperCase()}`}</small></div><button class="button button-primary wide" data-action="new-run" autofocus>Ride again ${icon('arrow', 18)}</button><div class="end-links"><button class="text-button" data-action="share">Copy your poster</button><button class="text-button" data-action="replay">${daily ? 'Retry today’s train' : 'Replay this seed'}</button>${daily ? '' : '<button class="text-button" data-action="daily">Ride Today’s Train</button>'}</div><p class="dusty-quote">“${getGuideMessage(state).text}” <span>— Dusty</span></p><div class="end-score"><small>${escapes} clean ${escapes === 1 ? 'escape' : 'escapes'} · ${perfects} perfect · ${vaults} ${vaults === 1 ? 'vault' : 'vaults'} cracked</small><b class="earned-rep">+${state.reputationEarned} REPUTATION THIS RUN</b><small>${daily ? `Today’s best ${money(profile.daily.best)} · ` : ''}Best take ${money(profile.bestTake)} · ${profile.wins} successful ${profile.wins === 1 ? 'run' : 'runs'}</small></div>${promotionBanner()}${profileSummary()}</div>`);
}

async function sharePoster(button) {
  const link = new URL(window.location.pathname, window.location.origin);
  if (!state.daily) link.searchParams.set('seed', state.seed);
  try {
    await navigator.clipboard.writeText(shareText(state, link.href));
    button.textContent = 'Copied. Go brag.';
    announce('Wanted poster copied to the clipboard.');
  } catch {
    button.textContent = 'Couldn’t reach the clipboard';
    announce('The poster could not be copied in this browser.');
  }
}

function reconcileDialog() {
  if (!state) { if (!atMainMenu && dialogKind !== 'welcome') showWelcome(); }
  else if (state.phase === 'camp') { if (dialogKind !== 'camp') showCamp(); }
  else if (['won', 'lost'].includes(state.phase)) { if (dialogKind !== 'end') showEnd(); }
}

function render() {
  $('#main-menu').hidden = !atMainMenu;
  $('.game-layout').hidden = atMainMenu;
  $('#rail-route').hidden = atMainMenu;
  const focusedCard = document.activeElement?.closest('#hand-access [data-id]')?.dataset.id;
  const focusedPanel = document.activeElement?.closest('#action-panel, #result-panel')?.id;
  const train = TRAINS[state?.trainIndex || 0];
  const total = state ? handTotal(state.hand) : 0;
  const playing = state?.phase === 'playing';
  const score = state ? payout(state) : { amount: 0, base: 0, escape: 1, gearMultiplier: 1, carMultiplier: 1, bounty: 0 };
  const car = carOf(state);
  const next = state && knownNext(state);
  $('#rail-route').innerHTML = TRAINS.map((stop, index) => {
    const complete = state?.phase === 'won' || index < (state?.trainIndex || 0);
    const current = index === (state?.trainIndex || 0) && !complete;
    return `<div class="rail-stop ${current ? 'current' : ''} ${complete ? 'complete' : ''}" ${current ? 'aria-current="step"' : ''}><span class="stop-number">${complete ? '✓' : `0${index + 1}`}</span><div><strong>${stop.name.replace('The ', '')}</strong><span>${complete ? 'CLEARED' : `${money(stop.target)} TO RIDE ON`}</span></div></div>`;
  }).join('');
  const { rank, next: nextRank, fraction } = rankProgress(profile);
  $('#rank-level').textContent = `LV. ${rank.level}`;
  $('#rank-name').textContent = rank.name;
  $('#reputation-fill').style.width = `${fraction * 100}%`;
  $('#rank-progress').textContent = nextRank ? `${profile.reputation} / ${nextRank.reputation} REP` : `${profile.reputation} REP · LEGEND`;
  $('#rank-unlock').textContent = nextRank ? `Next: ${nextRank.gear ? EQUIPMENT.find((item) => item.id === nextRank.gear).name : 'Golden table'}` : 'The frontier knows your name.';
  $('#mini-rank').textContent = `LV. ${rank.level} · ${rank.name} · ${profile.reputation} REP`;
  $('.page-shell').classList.toggle('legend-rank', rank.level === 4);
  $('#save-notice').hidden = storageAvailable;
  const job = SIDE_JOBS.find((item) => item.id === state?.sideJobId);
  if (job) {
    const ready = playing && !state.sideJobComplete && (job.id === 'inside-job' ? state.pocketedId && total >= 18 : job.id === 'long-game' ? state.hand.length >= 4 : total === 21);
    $('#side-job').classList.toggle('complete', state.sideJobComplete);
    $('#side-job').classList.toggle('ready', Boolean(ready));
    $('#side-job').innerHTML = `<span class="side-job-icon">${state.sideJobComplete ? '✓' : icon('star', 19)}</span><div><strong>${state.sideJobComplete ? 'SIDE JOB COMPLETE' : `OPTIONAL · ${job.name.toUpperCase()}`}</strong><span>${state.sideJobComplete ? `${job.name} · Your name is getting around.` : ready ? 'Ready to claim. Cash out to collect.' : job.description}</span></div><span class="side-job-reward">${state.sideJobComplete ? 'EARNED ' : '+'}${job.reward} REP</span>`;
  }
  $('#train-number').textContent = `${String((state?.trainIndex || 0) + 1).padStart(2, '0')} / 03`;
  $('#train-name').textContent = train.name;
  $('#train-route').textContent = train.place;
  $('#target-label').textContent = `TARGET ${money(train.target)}`;
  $('#train-loot').innerHTML = `${money(state?.trainLoot || 0)}<span> / ${money(train.target)}</span>`;
  const progress = $('#target-progress');
  progress.setAttribute('aria-valuemax', train.target);
  progress.setAttribute('aria-valuenow', Math.max(0, Math.min(state?.trainLoot || 0, train.target)));
  progress.querySelector('span').style.width = `${Math.max(0, Math.min(100, ((state?.trainLoot || 0) / train.target) * 100))}%`;
  $('#target-note').textContent = state?.vault ? state.result?.cracked ? 'Vault cracked. Ride on with the lot.' : state.result ? 'The vault kept your stake. The train still counts.' : `${money(state.stake)} of this haul is at stake.`
    : (state?.trainLoot || 0) >= train.target ? state.carriageIndex === 2 ? 'Target cleared. Finish the job to collect your reward.' : state.sideJobComplete ? 'Both goals met. Leave after this hand, or stay for more.' : 'Target cleared. Finish the side job to leave early, or play the remaining carriages.' : `${money(Math.max(0, train.target - (state?.trainLoot || 0)))} to make the target.${state?.carriedIn > 0 ? ` Includes ${money(state.carriedIn)} carried over.` : state?.carriedIn < 0 ? ` You started ${money(-state.carriedIn)} in the hole.` : ''}`;
  const stops = [0, 1, 2, ...(state?.vault ? [3] : [])];
  $('#carriages').innerHTML = stops.map((i) => {
    const record = state?.history.find((item) => item.trainIndex === state.trainIndex && item.carriageIndex === i);
    const current = i === (state?.carriageIndex || 0);
    const kind = record ? CARS.find((item) => item.id === record.carId) : current ? car : null;
    const failed = record && (record.busted || record.forfeited);
    return `<div class="carriage-stop ${current ? 'current' : ''} ${record ? 'completed' : ''} ${failed ? 'failed' : ''}" title="${kind ? kind.name : `Carriage ${i + 1}`}"><span>${icon(kind?.icon ?? 'train', 19)}</span><small>${record ? record.forfeited ? money(-record.forfeited) : money(record.total) : `CAR ${i + 1}`}</small></div>`;
  }).join('');
  $('#kit-count').textContent = `${state?.gear.length || 0} / 3`;
  $('#equipment-list').innerHTML = [0, 1, 2].map((i) => {
    const gear = EQUIPMENT.find((item) => item.id === state?.gear[i]);
    return gear ? `<div class="kit-item ${score.bonuses?.some((bonus) => bonus.id === gear.id) ? 'active' : ''}"><span class="kit-icon">${icon(gear.icon, 24)}</span><div><strong>${gear.name}</strong><p>${gear.description}</p></div></div>`
      : `<div class="kit-empty"><span>+</span><span>${i === 0 ? 'Your first edge awaits' : `Unlock after train ${i}`}</span></div>`;
  }).join('');
  $('#shoe-count').textContent = `${state?.deck.length ?? 52} cards in the shoe`;
  $('#carriage-label').textContent = state?.vault ? `ONE MORE CAR · TRAIN ${state.trainIndex + 1} OF 3` : `HAND ${(state?.carriageIndex || 0) + 1} OF 3 · TRAIN ${(state?.trainIndex || 0) + 1} OF 3`;
  $('#carriage-title').textContent = car.name;
  $('#car-twist').innerHTML = `${icon(car.icon, 15)}<span>${state?.vault ? `Escape at ${VAULT.minimum}–21 for ×${VAULT.multiplier}, or lose your ${money(state.stake)} stake` : car.short}</span>`;
  $('.play-area').dataset.car = car.id;
  $('#rule-tag').textContent = `★ ${train.rule.toUpperCase()}`;
  $('#rule-tag').title = train.description;
  $('#mobile-target').textContent = `Train haul ${money(state?.trainLoot || 0)} / ${money(train.target)} · ${train.name}${state?.vault && !state.result ? ` · ${money(state.stake)} at stake` : ''}`;
  $('#alarm-value').textContent = state?.hand.length ? total : '—';
  $('#alarm-value').classList.toggle('danger', total > 21);
  $('#risk-label').textContent = playing ? next ? `NEXT: ${cardLabel(next)}` : `${Math.round(bustRisk(state) * 100)}% BUST RISK` : state?.result?.busted ? 'BUSTED' : state?.result ? 'MADE IT OUT' : 'WAITING TO BOARD';
  showMoney($('#escape-value'), state?.result?.loose ?? score.amount);
  $('#escape-math').textContent = `${money(score.base)} ${times(score.escape * score.gearMultiplier * score.carMultiplier)}${score.bounty ? ` + ${money(score.bounty)}` : ''}`;
  $('#secured-note').textContent = state?.carId === 'powder' && playing ? 'A bust in here burns it.' : 'Yours, even if you bust.';
  $('.table-ledger').hidden = state?.phase === 'result';
  $('#ladder').hidden = !playing;
  if (playing) {
    const rungs = getawayLadder(state);
    const share = (rung) => (next ? (rung.chance ? 'NEXT' : '·') : rung.chance ? `${Math.max(1, Math.round(rung.chance * 100))}%` : '·');
    $('#ladder').setAttribute('aria-label', `Getaway multipliers and the odds of the next card landing there. ${rungs.map((rung) => `${rung.label}: ${rung.id === 'bust' ? 'bust' : times(rung.multiplier)}, ${Math.round(rung.chance * 100)} percent`).join('. ')}.`);
    $('#ladder').innerHTML = rungs.map((rung) => `<div class="rung rung-${rung.id} ${rung.current ? 'current' : ''}" style="--chance:${rung.chance}" aria-hidden="true"><span>${rung.label}</span><strong>${rung.id === 'bust' ? 'BUST' : rung.multiplier ? times(rung.multiplier) : 'SEALED'}</strong><small>${share(rung)}</small></div>`).join('');
  }
  showMoney($('#secured-value'), state?.secured || 0);
  const bonuses = score.bonuses || [];
  $('#bonus-strip').hidden = !bonuses.length || !state?.hand.length;
  $('#bonus-strip').innerHTML = bonuses.map((bonus) => `<span class="bonus-badge ${['federal-escort', 'vault-sealed', 'sleeper'].includes(bonus.id) ? 'penalty' : ''}">${bonus.label}<b>${bonus.detail}</b></span>`).join('');
  $('#hit-button').disabled = !playing;
  $('#stand-button').disabled = !playing;
  $('#draw-detail').textContent = !playing ? 'More loot. More risk.' : next ? `${cardLabel(next)} is next: ${handTotal([...state.hand, next])}` : `${Math.round(bustRisk(state) * 100)}% chance to bust`;
  const sealed = playing && state.vault && total < VAULT.minimum;
  $('#cashout-label').textContent = !playing ? 'Cash out' : sealed ? 'Walk away' : `Cash out ${money(score.amount)}`;
  $('#cashout-detail').textContent = sealed ? `Forfeits your ${money(state.stake)} stake` : 'End this hand safely';
  const selected = state?.hand.find((card) => card.id === selectedId);
  const locked = selected && pocketValue(state, selected.id);
  const canPocket = playing && !state.pocketedId;
  const canToss = playing && state.tossesLeft > 0 && state.hand.length > 1;
  const lighter = selected && canToss ? toss(state, selected.id) : null;
  $('#pocket-button').disabled = !canPocket || !selected;
  $('#pocket-label').textContent = state?.pocketedId ? 'Pocket used' : selected ? `Pocket ${money(locked.amount)}` : 'Pocket a card';
  $('#pocket-detail').textContent = state?.pocketedId ? `Locked at ${times(state.pocketMultiplier)}` : selected ? `Locks ${times(locked.multiplier)} · ${state.carId === 'powder' ? 'burns in a bust' : 'safe if you bust'}` : 'Select a card first';
  $('#toss-button').disabled = !lighter;
  $('#toss-label').textContent = state && !state.tossesLeft ? 'Throw used' : lighter ? `Toss the ${cardLabel(selected)}` : 'Toss a card';
  $('#toss-detail').textContent = state && !state.tossesLeft ? 'One per train' : lighter ? `Hand drops ${total} → ${handTotal(lighter.hand)}` : 'Out the window';
  $('#action-hint').textContent = !playing ? '' : selected
    ? [canPocket && `Pocketing changes your cash-out from ${money(score.amount)} to ${money(payout(pocket(state, selectedId)).amount)}.`, lighter && `Tossing changes it to ${money(payout(lighter).amount)}.`].filter(Boolean).join(' ')
    : canPocket && canToss ? 'Tap a card, or drag it up: left to pocket it, right to toss it.'
      : canPocket ? 'Tap a card, or drag it up to pocket it.'
        : canToss ? `${money(state.secured)} pocketed. You can still throw one loose card out the window.` : 'Draw, or cash out.';
  $('#action-panel').hidden = state?.phase === 'result';
  const resultPanel = $('#result-panel');
  resultPanel.hidden = state?.phase !== 'result';
  if (state?.result) {
    resultPanel.classList.toggle('busted', state.result.busted || state.result.forfeited > 0);
    resultPanel.innerHTML = resultMarkup(train, job);
  }
  $('#hand-access').innerHTML = state?.hand.map((card, index) => `<button data-action="select" data-id="${card.id}" aria-pressed="${selectedId === card.id}" ${!canSelect(card.id) ? 'disabled' : ''}>Card ${index + 1}: ${card.rank} of ${card.suit}, loot ${money(card.loot)}${state.pocketedId === card.id ? ', pocketed' : ''}</button>`).join('') || '';
  $('#run-stamp').textContent = state ? `RUN #${state.seed} · TOTAL TAKE ${money(state.totalLoot)}` : 'THREE TRAINS BETWEEN YOU & FREEDOM';
  $('.table-frame').classList.toggle('many-cards', (state?.hand.length || 0) + Number(Boolean(next)) >= 4);
  $('.table-frame').classList.toggle('crowded-cards', (state?.hand.length || 0) + Number(Boolean(next)) >= 7);
  renderGuide();
  scene?.sync(state, selectedId);
  soundEngine.setDanger(playing ? bustRisk(state) : 0);
  soundEngine.setScene(!state ? 'welcome' : ['won', 'lost'].includes(state.phase) ? 'end' : state.phase);
  // The two panels swap places, so carry keyboard focus across instead of dropping it.
  if (focusedPanel === 'action-panel' && state?.phase === 'result') resultPanel.focus({ preventScroll: true });
  if (focusedPanel === 'result-panel' && playing) $('#hit-button').focus({ preventScroll: true });
  if (focusedCard && playing) {
    [...$('#hand-access').children].find((button) => button.dataset.id === focusedCard)?.focus({ preventScroll: true });
  }
}

function door({ action, car = '', key, art, eyebrow, name, detail, tone = '' }) {
  return `<button class="door ${tone}" data-action="${action}" data-car="${car}"><span class="door-icon">${icon(art, 26)}</span><span class="door-copy"><span class="eyebrow">${eyebrow}</span><strong>${name}</strong><span>${detail}</span></span><kbd>${key}</kbd></button>`;
}

function resultMarkup(train, job) {
  const { result } = state;
  const verdict = glimpseVerdict(state);
  const offer = vaultOffer(state);
  const cleared = state.vault || state.trainLoot >= train.target;
  const nextTrain = TRAINS[state.trainIndex + 1];
  const surplus = state.trainLoot - train.target;
  const [eyebrow, title, text] = result.cracked ? ['VAULT CRACKED', `${money(result.total)} from the vault.`, `Your ${money(state.stake)} stake comes home too.`]
    : result.forfeited ? ['VAULT SEALED', `${money(result.forfeited)} stake lost.`, result.secured ? `You still pocketed ${money(result.secured)}.` : 'The train still counts as cleared.']
      : result.busted ? ['FORCED TO FLEE', result.secured ? `${money(result.secured)} made it out.` : 'Empty-handed.', result.burned ? `The powder took your pocketed ${money(result.burned)}, too.` : result.secured ? 'Loose loot lost. What you pocketed stays yours.' : 'Loose loot lost, and nothing was pocketed.']
        : [result.perfect ? 'A PERFECT GETAWAY' : 'CLEAN GETAWAY', `${money(result.total)} in the saddlebag.`, `${money(result.loose)} from your escape + ${money(result.secured)} already pocketed.`];
  const doors = state.carriageIndex < 2 ? state.doors.map((id, index) => {
    const car = CARS.find((item) => item.id === id);
    return door({ action: 'advance', car: id, key: index + 1, art: car.icon, eyebrow: car.label, name: car.name, detail: car.short, tone: `door-${id}` });
  }) : [
    door({ action: 'advance', key: 1, art: 'arrow', eyebrow: cleared ? 'TAKE THE MONEY' : 'END OF THE LINE',
      name: !cleared ? 'Finish the job' : nextTrain ? `Ride on to ${nextTrain.name.replace('The ', 'the ')}` : 'Ride west with it all',
      detail: !cleared ? `${money(-surplus)} short of the target` : !nextTrain ? `${money(state.totalLoot)} total take` : surplus < 0 ? `You board ${money(-surplus)} in the hole` : `${money(surplus)} rides with you` }),
    ...(offer ? [door({ action: 'vault', key: 2, art: 'safe', eyebrow: `STAKE ${money(offer.stake)}`, name: 'One more car…', detail: `The Vault. Escape at ${VAULT.minimum}–21 for ×${VAULT.multiplier}. Miss, and the stake is gone.`, tone: 'door-vault' })] : []),
  ];
  const canLeave = state.carriageIndex < 2 && state.sideJobComplete && cleared;
  return `<div class="result-summary"><div class="result-copy"><span class="eyebrow">${eyebrow}</span><h3>${title}</h3><p>${text}</p><span class="result-rep">+${result.reputation} REP${result.sideJobCompleted ? ` · ${job.name} complete!` : ''}</span></div>${verdict ? `<div class="glimpse ${verdict.missed ? 'missed' : ''}"><span class="mini-card ${['diamonds', 'hearts'].includes(verdict.card.suit) ? 'red' : ''}">${verdict.card.rank}<i>${suitOf(verdict.card).symbol}</i></span><div><span class="eyebrow">THE NEXT CARD WAS</span><p>${verdict.text}${verdict.next ? ` <em>${verdict.next}</em>` : ''}</p></div></div>` : ''}</div><div class="doors-heading"><span class="eyebrow">${state.carriageIndex < 2 ? 'TWO DOORS. PICK ONE.' : offer ? 'YOU HAVE ENOUGH TO GET AWAY…' : 'THE END OF THE TRAIN'}</span>${canLeave ? '<button class="text-button" data-action="leave">Both goals met · Leave train now ↗</button>' : ''}</div><div class="doors">${doors.join('')}</div>`;
}

function persistRun() {
  if (['won', 'lost'].includes(state.phase)) clearRun(storage);
  else saveRun(storage, run);
}

function start(seed, daily = null) {
  closeDialog();
  atMainMenu = false;
  selectedId = null;
  recentPromotion = null;
  $('#reward-toast').hidden = true;
  run = newRun(seed, daily ? DAILY_UNLOCKS : unlockedEquipment(profile), daily);
  state = createRun(run.seed, run.unlocked, { daily });
  persistRun();
  render();
  reconcileDialog();
}

function continueRun() {
  const saved = loadRun(storage);
  if (!saved) return showWelcome();
  closeDialog();
  atMainMenu = false;
  selectedId = null;
  recentPromotion = null;
  ({ run, state } = saved);
  render();
  reconcileDialog();
  if (state.phase !== 'camp') showTable();
  announce(`Run resumed. ${getGuideMessage(state).title}`);
}

// Every move goes through here: the rules decide, the run log remembers, then the table catches up.
function play(move, options) {
  const next = applyMove(state, move);
  if (next === state) return;
  run.moves.push(move);
  updateState(next, options);
}

function showTable() {
  const cramped = window.matchMedia('(min-width: 821px) and (max-height: 680px)').matches;
  $(cramped ? '.table-frame' : '.play-area').scrollIntoView({ block: 'start' });
}

function finishReveal() {
  if (!reveal) return;
  clearTimeout(reveal.timer);
  const { present } = reveal;
  reveal = null;
  present();
}

function updateState(next, { cue = null, wait = 0 } = {}) {
  const boarding = next.phase === 'playing' && (state.phase === 'camp' || next.carriageIndex !== state.carriageIndex);
  const rewards = next.rewards.filter((item) => !state.rewards.some((old) => old.id === item.id));
  const amount = rewards.reduce((sum, item) => sum + item.amount, 0);
  const earned = earnReputation(profile, amount);
  profile = earned.profile;
  if (['won', 'lost'].includes(next.phase) && next.phase !== state.phase) profile = recordRun(profile, next);
  if (amount || ['won', 'lost'].includes(next.phase)) persistProfile();
  if (earned.promotions.length) recentPromotion = earned.promotions.at(-1);
  state = next;
  persistRun();
  if (!state.hand.some((card) => card.id === selectedId) || !canSelect(selectedId)) selectedId = null;
  const present = () => presentState({ boarding, amount, promotions: earned.promotions, cue });
  if (!wait || !scene || reduceMotion.matches) { present(); return; }
  // Let the card turn over before the page gives the outcome away. Any key or click skips ahead.
  scene.sync(state, selectedId, { reveal: wait });
  reveal = { present, timer: setTimeout(finishReveal, wait) };
}

function presentState({ boarding, amount, promotions, cue }) {
  if (state.phase === 'result') resultShownAt = performance.now();
  render();
  reconcileDialog();
  if (boarding) showTable();
  const { result } = state;
  const resultCue = state.phase === 'won' ? 'win' : state.phase === 'lost' ? 'lose' : state.phase !== 'result' ? cue
    : result.cracked ? 'vault' : result.busted || result.forfeited ? 'bust' : result.perfect ? 'perfect' : 'escape';
  const finalCue = promotions.length ? 'levelup' : state.phase === 'result' && result.sideJobCompleted ? 'contract' : resultCue;
  if (finalCue) soundEngine.play(finalCue, { value: result?.total });
  if (promotions.length) rewardToast(`LEVEL UP · ${recentPromotion.name.toUpperCase()}`, recentPromotion.reward);
  else if (state.phase === 'result' && result.sideJobCompleted) {
    rewardToast('SIDE JOB COMPLETE · +10 REP', SIDE_JOBS.find((item) => item.id === state.sideJobId).name);
  }
  const guide = getGuideMessage(state, selectedId);
  const verdict = state.phase === 'result' && glimpseVerdict(state);
  announce(`${boarding ? `${carOf(state).name}. ${carOf(state).short}. ` : ''}Dusty: ${guide.title} ${guide.text} ${guide.hint}${verdict ? ` The next card was ${verdict.card.rank} of ${verdict.card.suit}. ${verdict.text}` : ''}${amount ? ` ${amount} reputation earned.` : ''}`);
}

function drawCard() {
  const risk = bustRisk(state);
  // A card you have already seen needs no suspense; a dangerous one gets a long look.
  const suspense = risk >= 0.3 && !knownNext(state);
  const wait = knownNext(state) ? 0 : suspense ? 950 : 300;
  soundEngine.play('deal');
  if (suspense && !reduceMotion.matches) soundEngine.play('suspense', { strength: 0.6 + risk * 0.4 });
  play(['hit'], { wait });
}

function moveOn(name, carId = null) {
  if (state.phase !== 'result' || performance.now() - resultShownAt < 350) return;
  const cue = name === 'leave' ? 'deal' : 'door';
  if (name === 'vault') return play(['vault'], { cue });
  let unlocked = state.daily ? DAILY_UNLOCKS : unlockedEquipment(profile);
  // Train-clear reputation may unlock gear for this very camp. Preview the pure
  // transition first, so no reward or RNG draw is applied twice.
  const preview = applyMove(state, [name, unlocked, carId]);
  if (preview.phase === 'camp' && !state.daily) {
    unlocked = unlockedEquipment(earnReputation(profile, preview.reputationEarned - state.reputationEarned).profile);
  }
  play([name, unlocked, carId], { cue });
}

function canSelect(id) {
  if (state?.phase !== 'playing' || !state.hand.some((card) => card.id === id) || id === state.pocketedId) return false;
  return !state.pocketedId || (state.tossesLeft > 0 && state.hand.length > 1);
}

function selectCard(id) {
  if (reveal) return finishReveal();
  if (dialog.open || !canSelect(id)) return;
  selectedId = selectedId === id ? null : id;
  render();
  if (selectedId) announce(`Card selected. ${state.pocketedId ? '' : 'Press P to pocket it. '}${state.tossesLeft && state.hand.length > 1 ? 'Press T to toss it out the window.' : ''}`);
}

// Cards dragged up to the window arrive here from the canvas.
function dropCard(zone, id) {
  if (reveal || dialog.open || !canSelect(id)) return render();
  play([zone, id], { cue: zone });
}

function showRules() {
  showDialog('rules', `<div class="modal-body"><div class="modal-heading"><span class="eyebrow">DUSTY’S FIELD GUIDE</span><button class="icon-button" data-action="close" aria-label="Close instructions">×</button></div><h2 id="dialog-title">Know when to leave.</h2><div class="how-card"><div class="sample-card"><strong>9 ♦</strong><span>$27 LOOT</span></div><p><b>Two numbers. Two jobs.</b><br>The 9 adds to your hand total. The $27 adds to your loot. Keep your total at 21 or less.</p></div><div class="rules-list"><p><b>Draw a card</b> for more loot. Number cards count as printed, faces as 10, and aces as 1 or 11. Aces adjust automatically. Above 21, you bust and lose loose loot.</p><p><b>Cash out</b> to end the hand and keep the payout shown. The closer you get to 21, the better the multiplier.</p><p><b>Pocket one card</b> by selecting it first. It locks in the getaway multiplier your hand earns right now (at least ×1), and that cash is safe even in a bust. Pocket early for insurance, or wait for a better multiplier and risk losing it. The card still counts toward 21, but no longer earns loose-loot bonuses. The preview shows the tradeoff before you choose.</p><p><b>Toss one card per train</b> out the window. Its value and its loot both leave your hand, making room for another draw. Select a card and press Toss, or drag it to the right side of the window. Drag it to the left side to pocket it.</p><p><b>Choose your carriage.</b> After the first hand on each train you pick between two doors, and every carriage bends one rule. When you escape, you also glimpse the card you left behind: it opens the next hand, so choose a door that suits it.</p><p><b>One more car?</b> Clear a train with a clean third escape and you can stake half its haul on the Vault. Escape at 18–21 for double the payout. Bust or leave early, and the stake is gone. The train still counts as cleared, but you may start the next one in the hole.</p><p><b>Clear three trains.</b> Each has three hands and its own cash target. Cash above a target rides with you and counts toward the next one. Choose free gear before boarding; it works automatically and stacks throughout the run. Side jobs earn extra reputation, but are optional.</p></div><div class="multiplier-table"><span>TOTAL</span><span>2–11</span><span>12–15</span><span>16–17</span><span>18–20</span><span>21</span><b>PAYOUT</b><b>×1</b><b>×1.25</b><b>×1.75</b><b>×2.5</b><b>×4</b></div><div class="car-list">${CARS.filter((car) => car.door).map((car) => `<span>${icon(car.icon, 18)}<span><b>${car.name}</b> ${car.short}</span></span>`).join('')}</div><p class="modal-fine">Gear, carriages, and the Federal Escort can change these multipliers. The payout preview includes them. Fractional dollars round down. Each train starts a fresh 52-card deck, shared across its three hands.</p><p class="keyboard-guide"><kbd>H</kbd> Draw <kbd>S</kbd> Cash out <kbd>1–9</kbd> Select a card <kbd>P</kbd> Pocket <kbd>T</kbd> Toss <kbd>1</kbd><kbd>2</kbd> Choose a door</p><button class="button button-escape wide" data-action="close">Got it. Let’s ride.</button></div>`);
}

function showShoe() {
  if (!state || state.phase === 'camp') return;
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  showDialog('shoe', `<div class="modal-body"><div class="modal-heading"><span class="eyebrow">COUNTING ISN’T CHEATING</span><button class="icon-button" data-action="close" aria-label="Close remaining deck">×</button></div><h2 id="dialog-title">What’s left in the shoe.</h2><p>${state.deck.length} cards remain. Every drawn card stays out until the next train.</p><div class="rank-grid">${ranks.map((rank) => `<div><strong>${rank}</strong><span>${state.deck.filter((card) => card.rank === rank).length} left</span></div>`).join('')}</div><p class="modal-fine">Bust risk is calculated from these remaining cards and your current hand. The draw order stays hidden.</p><button class="button button-escape wide" data-action="close">Back to the job</button></div>`);
}

function showReputation() {
  const current = rankProgress(profile).rank;
  showDialog('reputation', `<div class="modal-body"><div class="modal-heading"><span class="eyebrow">A NAME THAT TRAVELS</span><button class="icon-button" data-action="close" aria-label="Close reputation">×</button></div><h2 id="dialog-title">From greenhorn to legend.</h2><p>Every carriage builds your reputation, even when the job goes wrong. Your rank and equipment unlocks stay between runs.</p>${profileSummary()}<div class="rank-trail">${RANKS.map((rank) => `<div class="rank-stop ${current.level >= rank.level ? 'unlocked' : ''}"><span class="rank-badge">${current.level >= rank.level ? '★' : rank.level}</span><div><strong>${rank.name} <small>${rank.reputation} REP</small></strong><p>${rank.reward}</p></div></div>`).join('')}</div><div class="rep-guide"><span>Finish a carriage <b>+2</b></span><span>Clean getaway <b>+2</b></span><span>Perfect 21 <b>+3</b></span><span>Side job <b>+10</b></span><span>Clear a train <b>+8</b></span><span>Crack a vault <b>+8</b></span><span>Make it west <b>+12</b></span></div><p class="modal-fine">Rewards add together. New equipment is offered at camp; every run starts with an empty kit. Leave a train early only after its cash target and side job are complete—you skip the remaining carriage rewards and any extra cash they could carry forward. Progress is stored in this browser.</p><button class="button button-escape wide" data-action="close">Back to the trail</button></div>`);
}

const TABLE_MOVES = new Set(['hit', 'stand', 'pocket', 'toss', 'select', 'advance', 'vault', 'leave']);

async function action(name, element) {
  // The first press during a slow reveal only turns the card over.
  if (reveal) { finishReveal(); if (TABLE_MOVES.has(name)) return; }
  if (name === 'quit') return quitGame();
  if (name === 'welcome') return showWelcome();
  if (['start', 'continue', 'daily'].includes(name)) {
    const choice = $('#welcome-sound');
    if (choice) await enableSound(choice.checked);
    if (!dialog.open || !element.isConnected) return;
    if (name === 'continue') return continueRun();
    if (name === 'daily') { const day = dayStamp(new Date()); return start(dailySeed(day), day); }
    return start(linkedSeed ?? randomSeed());
  }
  if (name === 'share') return sharePoster(element);
  if (name === 'new-run') return start(randomSeed());
  if (name === 'replay') return start(state.seed, state.daily);
  if (name === 'equip') { recentPromotion = null; closeDialog(); return play(['equip', element.dataset.id], { cue: 'equip' }); }
  if (name === 'close') { closeDialog(); return reconcileDialog(); }
  if (name === 'rules') return showRules();
  if (name === 'shoe') return showShoe();
  if (name === 'reputation') return showReputation();
  if (name === 'restart') {
    if (!state) return showWelcome();
    return showDialog('restart', `<div class="modal-body"><span class="eyebrow">LEAVING SO SOON?</span><h2 id="dialog-title">Start a fresh run?</h2><p>Your current haul and equipment will be left behind. Earned reputation and unlocks stay with you.</p><div class="confirm-buttons"><button class="button button-primary" data-action="new-run">New run</button><button class="button button-escape" data-action="close" autofocus>Keep riding</button></div></div>`);
  }
  if (name === 'sound') {
    await enableSound(!soundEnabled);
    if (soundEnabled) soundEngine.play('pocket');
    return;
  }
  if (dialog.open) return;
  if (name === 'select') return selectCard(element.dataset.id);
  if (!state) return;
  if (name === 'hit' && state.phase === 'playing') return drawCard();
  if (name === 'stand') return play(['stand']);
  if (['pocket', 'toss'].includes(name) && selectedId) return play([name, selectedId], { cue: name });
  if (['advance', 'vault', 'leave'].includes(name)) return moveOn(name, element?.dataset.car);
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button && !button.disabled) action(button.dataset.action, button);
});

document.addEventListener('keydown', (event) => {
  if (dialog.open || event.repeat || event.ctrlKey || event.metaKey || event.altKey || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
  const key = event.key.toLowerCase();
  const doors = state?.phase === 'result' && !reveal ? [...$('#result-panel').querySelectorAll('.door')] : [];
  if (doors[Number(key) - 1]) { event.preventDefault(); doors[Number(key) - 1].click(); return; }
  if (/^[1-9]$/.test(key) && state?.phase === 'playing' && state.hand[Number(key) - 1]) { event.preventDefault(); selectCard(state.hand[Number(key) - 1].id); }
  const commands = { h: 'hit', s: 'stand', p: 'pocket', t: 'toss' };
  if (commands[key]) { event.preventDefault(); action(commands[key]); }
  // Enter goes to the choice, and a second Enter takes it. A door is never opened by accident.
  if (key === 'enter' && doors.length && event.target.tagName !== 'BUTTON') { event.preventDefault(); doors[0].focus(); }
});

dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  if (['rules', 'shoe', 'restart', 'reputation'].includes(dialogKind)) { closeDialog(); reconcileDialog(); }
});

mountGame(selectCard, dropCard, (readyScene) => {
  scene = readyScene;
  $('#game-table canvas')?.setAttribute('aria-hidden', 'true');
  render();
});
render();
showWelcome();
