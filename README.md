# One More Car

A playable Old West blackjack roguelike built with **Phaser 3**, vanilla JavaScript, and Vite. Rob three trains, choose which carriage to break into next, throw a find out the window when your hand gets heavy, and decide whether to risk one more car.

## Run locally

Use Node.js 22.12+ (Node.js 24 recommended).

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. The game supports mouse, touch, and keyboard. The welcome screen offers optional sound; audio starts only after pressing **Let’s ride**. The header sound button mutes effects and train ambience, and the choice is remembered.

## Build and preview

```sh
npm test
npm run build
npm run preview
npm run balance   # optional: simulate runs and print win rates
```

The production site is generated in `dist/`. Tests use Node's built-in test runner in the current process and cover scoring, soft aces, pocket insurance, equipment, carriages and doors, throwing cards, the Vault, saved-run replay, finite decks, train progression, one-time reputation rewards, side jobs, unlocks, profile persistence, and accounting across seeded runs. Phaser's bundled engine produces a size warning; the application and engine are separate cached chunks.

## Deploy to Vercel

1. Put this folder in a Git repository and import it into Vercel.
2. Set the project root to the folder containing `package.json`.
3. Use the **Vite** framework preset, **`npm run build`** as the build command, and **`dist`** as the output directory. These settings are also supplied in `vercel.json`.
4. Use Node.js **24.x** and deploy.

The app is a static site. It requires no backend, database, API keys, environment variables, or runtime asset services. Phaser, styles, illustrations, and sound generation are all bundled or generated locally. No deployment has been performed by creating these files.

## How to play

- **Draw a card / H:** draw another card. Above 21, you bust and lose unsecured loot. The button shows the current chance of busting.
- **Cash out / S:** end the hand and collect the displayed loose-loot payout.
- **Pocket / P:** first select a card by clicking it or pressing **1–9**. Once per hand, pocket its printed loot at the getaway multiplier your hand earns right now (never below ×1). The locked cash stays safe through a bust and keeps that multiplier even if your total changes. The card keeps contributing to the hand total and no longer earns loose-loot bonuses. Pocket early for cheap insurance, or wait to lock a bigger multiplier and risk busting first. Dusty explains the exact payout tradeoff before you choose.
- **Toss / T:** once per train, throw a selected card out the window. Its value and its loot both leave your hand, making room for another draw. You need at least two cards, and a pocketed card cannot be thrown.
- **Drag a card up to the window:** the left half pockets it, the right half throws it out. Each half shows what the move would do before you let go.
- **1 / 2:** choose a door after a carriage is resolved. **Enter** moves focus to the first door; press it again to go through.
- **Inspect the shoe:** see the remaining rank counts; draw order stays hidden.
- **Quit game:** available at the top of every pop-up, including the welcome, equipment, and ending screens. Stops audio and returns to the main menu. During a run the button reads **Save & quit**, and the menu offers **Back to the trail**. Quitting does not count as a completed run. To abandon a run, use the restart button in the header.

Aces count as 1 or 11, face cards as 10. Three carriages share a 52-card shoe. Each train starts a fresh shoe and a new cash target ($200, $540, $760). Cash above a target rides with you: the surplus becomes the next train's starting haul, so every carriage matters even after a target is met. Payouts round down to whole dollars.

| Hand total | Base escape multiplier |
| --- | --- |
| 2–11 | ×1 |
| 12–15 | ×1.25 |
| 16–17 | ×1.75 |
| 18–20 | ×2.5 |
| 21 | ×4 |

The **getaway ladder** under the table shows these steps with your current gear and carriage applied, marks where your hand stands, and gives the exact chance that the next card lands on each step.

### Choose your next carriage

Each train opens with a plain Passenger Car. After the first and second hands, you pick between two doors, and every carriage bends one rule. A train never offers the same special carriage twice.

| Carriage | Rule |
| --- | --- |
| Mail Car | Cards 2–6 carry +$12 |
| Parlor Car | Face cards carry +$12 |
| Baggage Car | Pocket at +1 multiplier |
| Express Car | +$45 for escaping at 19–21 |
| Sleeper Car | See every next card; payout ×0.75 |
| Powder Car | Payout ×1.5; a bust burns your pocketed cash too |

When you escape, you glimpse the card you left behind and what it would have done to your hand. That card opens the next hand on the same train, so it is also a hint about which door to take.

### One more car

Clear a train with a clean third escape and a third option appears: stake half of the train's haul on **the Vault**. Escape at 18–21 to keep the stake and collect a doubled payout. Bust, or leave below 18, and the stake is gone. The train still counts as cleared, but you may start the next one below $0.

### Equipment and side jobs

Choose one free equipment item before each train. Gear stacks across the run, with three slots in total. The second train carries richer diamonds; the final train halves escape multipliers below 18. The live payout preview includes active equipment and train modifiers. A pocketed card locks the escape multiplier shown when you pocket it, including Lucky Horseshoe, Steady Nerves, and Federal Escort; False Bottom adds +1 to that locked multiplier.

Each train also has an optional **side job** worth 10 reputation: pocket and escape at 18–21, escape with four cards, or finish at exactly 21. Once both the cash target and side job are complete, you can leave early. Staying earns additional cash and carriage reputation; leaving skips those rewards. Normal train completion requires only the cash target.

## Reputation and replay

Reputation is awarded immediately: +2 for finishing a carriage (including busts), +2 more for escaping safely, +3 more for a perfect 21, +10 per completed side job, +8 for cracking a vault, +8 per cleared train, and +12 for winning a run. These rewards stack and are granted once per event.

| Rank | Career reputation | Reward |
| --- | --- | --- |
| Greenhorn | 0 | Six starting equipment choices |
| Bandit | 20 | Steady Nerves: escapes at 18–20 pay ×3.25 |
| Outlaw | 70 | Mixed Cargo: three unsecured suits give ×2.5 |
| Legend | 150 | Golden table and badge |

Unlocks add equipment choices; each run still starts with an empty kit. Promotions during a run put a newly unlocked item in the next camp's offers. The reputation panel shows ranks, unlocks, and reward amounts. The ending screen shows this run's reputation, career best take, and completed wins.

Every finished run prints a **wanted poster** with a nickname and a list of deeds based on how you played. **Copy your poster** puts a short text version on the clipboard, with a link to the same seed.

**Today's Train** is one deal per calendar day, the same for every player, with all equipment in play whatever your rank. Your best take of the day is kept, and you can retry as often as you like.

Reputation, unlocks, completed-run records, and sound preference are saved locally in this browser (`one-more-car.profile.v1`). There is no account or cloud sync. If browser storage is unavailable, the game reports that progress lasts only for the current session. **The active run is saved after every move** (`one-more-car.run.v1`) and can be continued from the welcome screen. The save holds the seed and the list of moves, which are replayed through the rules, so a damaged or outdated save is discarded rather than loaded. Raise `RULES_VERSION` in `src/run.js` whenever a rule change would make old runs play out differently.

For a reproducible deal, append an unsigned 32-bit seed to the URL, for example `/?seed=42`. The same seed, unlock pool, equipment choices, and actions reproduce the run. Doors are drawn separately from the cards, so choosing a different door never changes the deal. Unlocking more equipment changes camp randomization and subsequent deals. The ending screen can replay the same seed with current unlocks.

## Game feel and accessibility

Dusty, a cartoon coyote guide, welcomes the player, explains the current risk and pocketing tradeoff, reacts to hand results, and introduces each train's cash target and special rule. His welcome, cheer, and concern expressions match the advice. Suggested actions receive a visual highlight, and updates are announced through the existing screen-reader status region. Guidance uses the real scoring and remaining deck, including soft aces; it does not know the next card.

An illustrated train runs through the welcome screen, camp, and job ticket. Cargo cards have distinct gold, freight, contraband, and provisions artwork, with blackjack value and printed loot labeled separately. The route shows all three trains and marks completed stops. Artwork sources and generation prompts are recorded in [ASSETS.md](ASSETS.md).

When a draw carries at least a 30% chance of busting, the card hangs face down for a moment before it turns; any button or key skips the wait. A posse rides alongside the train and closes in as your hand gets closer to 21, and the sky moves from day to dusk to night over the three trains.

Cards deal and turn over, pocketed loot flies into the saddlebag, escapes shower coins, perfect hands sparkle, and busts shake the table. A moving desert, passing frontier buildings, steam, and an alarm lantern bring the train to life. Synthesized card, coin, whistle, reward, and rank-up sounds require no downloaded audio. Train ambience grows slightly quicker as bust risk rises; hiding the tab or muting stops it.

Active equipment bonuses appear beside the payout. Selecting a card previews the exact insurance-versus-payout tradeoff. Keyboard card controls and status announcements accompany the canvas. The app respects the operating system's **reduced motion** preference, including card effects and cash counters.

## Project layout

- `src/game.js`: deterministic game rules, train data, and equipment effects.
- `src/scene.js`: Phaser canvas, card interaction, procedural landscape, and card illustrations.
- `src/main.js`: accessible controls, dialogs, keyboard input, progression UI, and run flow.
- `src/guide.js`: rule-aware Dusty dialogue, result explanations, and train briefings.
- `src/run.js`: saved runs (seed plus move list, replayed through the rules) and the daily seed.
- `src/legend.js`: outlaw nicknames, deeds, and the shareable poster text.
- `src/profile.js`: validated career profile, rank thresholds, unlocks, and local storage helpers.
- `src/audio.js`: procedural sound effects and train ambience with mute/visibility lifecycle handling.
- `src/style.css`: responsive layout and Old West presentation.
- `test/`: automated tests for rules, carriages and the Vault, saved runs and posters, career progress, and guidance.
- `scripts/balance.js`: plays simulated runs in parallel and reports win rates by strategy, door, gear, and carriage.
- `public/assets/`: generated character expressions and frontier train illustration.
- `one-more-car.md`: the original concept; implementation values are defined in `src/game.js`.

Gear values, carriage rules, and cash targets come from simulating full runs with `npm run balance`. The simulated player knows the exact odds of the next card, so treat its win rate as a ceiling for a careful human: about 42% in plain carriages only, and about 73% when it also chooses doors and throws cards. With all the choices in play, every piece of gear lands between roughly 69% and 76%, and every door between 71% and 74%. Values are set in `GEAR`, `CARS`, `VAULT`, and `TRAINS` in `src/game.js`. The key playtest question is whether equipment changes which card you pocket and when you choose to escape.
