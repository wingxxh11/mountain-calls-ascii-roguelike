// main.js — game state and turn loop for When the Mountain Calls.
// Keyboard turns: each step is a turn, the storm clock advances,
// hazards check the gear you carry, encounters open their choice,
// and finishing the quest changes the pass for the way back down.

import { makeRng } from './random.js';
import { buildWorld, changePass, isWalkable, regionIndexAt } from './world.js';
import { pickQuest, GEAR } from './quests.js';
import { encounterChoices, stepWolves } from './encounters.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { bindKeyboard } from './input.js';

const els = {
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  status: document.getElementById('status'),
};

const params = new URLSearchParams(location.search);
const family = params.get('family') === 'b' ? 'b' : 'a';

function newRun(seed) {
  const rng = makeRng(seed);
  const quest = pickQuest(rng);
  const world = buildWorld(rng, quest);
  const state = {
    seed,
    family,
    rng,
    quest,
    world,
    player: { ...world.start },
    hp: 20,
    maxHp: 20,
    stamina: 10,
    rations: 3,
    warmth: 0,
    turns: 0,
    gear: new Set(),
    visited: new Set([6]),
    clueKnown: false,
    clueText: quest.clue(`Region ${world.goalRegion.number} (${world.goalRegion.name})`),
    questDone: false,
    encounter: null,
    wolves: [],
    banner: '',
    outcome: null,
    log: [
      `Seed ${seed}: the pass holds nine regions and one quest — ${quest.title}.`,
      'Find the cairn (C) for the true clue. Gear gates danger: watch the Gear line.',
    ],
  };
  return state;
}

let state = newRun(params.get('seed') || 'mountain-1');

function say(text) {
  state.log.push(text);
  els.status.textContent = text;
}

function tileAt(x, y) {
  return state.world.grid[y] && state.world.grid[y][x];
}

function endRun(win, text) {
  state.outcome = { win, text };
  state.encounter = null;
  say(text);
}

function applyHp(delta, cause) {
  state.hp += delta;
  if (state.hp <= 0) endRun(false, `Death ends the run: ${cause}. The pass keeps its secret this time.`);
}

function finishQuest() {
  state.questDone = true;
  say(state.quest.doneText);
  const change = changePass(state.world, state.rng);
  state.banner = `THE PASS HAS CHANGED: an avalanche sealed ${change.sealedRegion.name}; meltwater floods ${change.floodedRegion.name}. The way back is not the way up.`;
  say(state.banner);
}

function openEncounter(enc) {
  if (family === 'b') {
    // Positional wolves: three glyphs hunt you on the grid.
    state.wolves = [
      { x: enc.x + 2, y: enc.y, hp: 4 },
      { x: enc.x - 2, y: enc.y + 1, hp: 4 },
      { x: enc.x, y: enc.y + 2, hp: 4 },
    ].filter((w) => isWalkable(tileAt(w.x, w.y), state.gear));
    say('Wolves! They hunt on the grid — a one-wide corridor lets only one reach you. Bump a wolf to strike it.');
    enc.spent = true;
    return;
  }
  const onIce = tileAt(state.player.x, state.player.y) === '~';
  state.encounter = {
    kind: enc.kind,
    choices: encounterChoices(enc.kind, { gear: state.gear, onIce, rations: state.rations }),
    ref: enc,
  };
  say(`Danger on the trail. Choose: ${state.encounter.choices.map((c) => c.key).join(', ')} — the panel previews each cost.`);
}

function resolveChoice(key) {
  const choice = state.encounter.choices.find((c) => c.key === key);
  if (!choice) return;
  const hpBefore = state.hp;
  const text = choice.apply(state);
  const delta = choice.hp(state);
  state.encounter.ref.spent = true;
  state.encounter = null;
  state.turns += 1;
  say(text);
  if (delta) applyHp(delta, 'the encounter');
  if (state.hp !== hpBefore && !state.outcome) say(`HP ${Math.max(0, state.hp)}/${state.maxHp}.`);
}

function onEnterTile(x, y) {
  const tile = tileAt(x, y);
  const region = state.world.regions[regionIndexAt(x, y)];
  if (!state.visited.has(region.index)) {
    state.visited.add(region.index);
    say(`Region ${region.number}/9: ${region.name}.`);
  }
  if (tile === 'C' && !state.clueKnown) {
    state.clueKnown = true;
    say(state.clueText);
  }
  const gearKey = { c: 'crampons', r: 'rope', l: 'lantern', b: 'bell', s: 'salt' }[tile];
  if (gearKey && !state.gear.has(gearKey)) {
    state.gear.add(gearKey);
    state.world.grid[y][x] = '.';
    say(`Picked up ${GEAR[gearKey].name} — it gates ${GEAR[gearKey].gates}.`);
    if (gearKey === 'salt') state.rations += 2;
  }
  if (tile === '~' && !state.gear.has('crampons') && state.rng.chance(0.3)) {
    say('Ice bites through bare boots: -1 HP. Crampons would gate this.');
    applyHp(-1, 'the ice');
    if (state.outcome) return;
  }
  if (tile === 'w') {
    state.stamina -= 1;
    say('Meltwater soaks your boots: -1 stamina.');
  }
  if (tile === state.quest.goalGlyph && !state.questDone) {
    if (state.gear.has(state.quest.needs)) finishQuest();
    else say(`The ${state.quest.goalName} is here, but it demands ${GEAR[state.quest.needs].name}. The clue told true: fetch the gear first.`);
  }
  const enc = state.world.encounters.find((e) => !e.spent && e.x === x && e.y === y);
  if (enc && !state.outcome) openEncounter(enc);
  if (tile === '>' && state.questDone) {
    endRun(true, 'You reach the Trailhead alive, quest done, as the storm breaks over the pass. The mountain called; you answered and came back.');
  }
}

function move(dx, dy) {
  if (state.outcome || state.encounter) return;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const tile = tileAt(nx, ny);
  if (tile === undefined) return;
  if (family === 'b') {
    const wolf = state.wolves.find((w) => w.hp > 0 && w.x === nx && w.y === ny);
    if (wolf) {
      wolf.hp -= 2;
      state.turns += 1;
      say(wolf.hp <= 0 ? 'The wolf breaks and runs.' : 'You strike the wolf; it circles, snarling.');
      const dmg = stepWolves(state.wolves, state.player, (x, y) => isWalkable(tileAt(x, y), state.gear));
      if (dmg) applyHp(-dmg, 'the wolves');
      render(state, els);
      return;
    }
  }
  if (!isWalkable(tile, state.gear)) {
    if (tile === '=') say('A chasm. Without the climbing rope, this gates you out.');
    return;
  }
  state.player.x = nx;
  state.player.y = ny;
  state.turns += 1;
  if (state.turns % 40 === 0 && state.warmth < 2) {
    say('The storm deepens. Exposed and cold: -1 HP. Warmth (a pelt) would gate this.');
    applyHp(-1, 'the storm');
    if (state.outcome) { render(state, els); return; }
  }
  onEnterTile(nx, ny);
  if (family === 'b' && state.wolves.some((w) => w.hp > 0)) {
    const dmg = stepWolves(state.wolves, state.player, (x, y) => isWalkable(tileAt(x, y), state.gear));
    if (dmg) applyHp(-dmg, 'the wolves');
  }
  render(state, els);
}

bindKeyboard({
  encounterOpen: () => Boolean(state.encounter),
  choose: (key) => { resolveChoice(key); render(state, els); },
  restart: () => { state = newRun(state.seed); render(state, els); },
  newSeed: () => { state = newRun(`mountain-${Math.floor(Math.random() * 100000)}`); render(state, els); },
  move,
});

stageShot(state, params, { move, onEnterTile, finishQuest, endRun, say, openEncounter });
render(state, els);
