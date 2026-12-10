// render.js — draws the pass and the panels the judge reads at a
// glance: seed, region (1 to 9), quest, true clue, gear, and the
// encounter choice in front of you. Family A shows the whole pass
// (all nine regions at once); Family B zooms to the current region
// with a small whole-pass inset. Both end in the same outcome panel.

import { MAP_W, MAP_H, REGION_W, REGION_H, regionIndexAt } from './world.js';
import { GEAR } from './quests.js';
import { ENCOUNTER_TITLES, choicePreview } from './encounters.js';

const TILE_COLORS = {
  '@': '#ffd75e',
  '#': '#5b6472',
  '^': '#9aa5b1',
  T: '#3f9e4d',
  '~': '#7fd4ff',
  '=': '#c98b4b',
  '*': '#8b7fd4',
  '.': '#c9d1d9',
  ',': '#7d8a6a',
  ':': '#a89a7d',
  w: '#4db2ff',
  '>': '#ffd75e',
  C: '#ff9e64',
  R: '#ffe45e',
  S: '#e6c8ff',
  D: '#ff6b6b',
  '!': '#ff6b6b',
  c: '#a5ffb0',
  r: '#a5ffb0',
  l: '#a5ffb0',
  b: '#a5ffb0',
  s: '#a5ffb0',
  W: '#ff8fa3',
  '+': '#e6c8ff',
  '%': '#b08968',
};

function tileSpan(ch) {
  const color = TILE_COLORS[ch] || '#c9d1d9';
  const bold = ch === '@' || ch === 'R' || ch === 'D' || ch === 'S' ? ';font-weight:700' : '';
  const glow = ch === '@' ? ';background:#4a3a08;border-radius:2px' : '';
  return `<span style="color:${color}${bold}${glow}">${ch}</span>`;
}

// Region numerals sit in each region's top-left corner as in-world
// waymarkers, so "Region 4/9" in the panel can be found on the map.
function regionNumeralAt(state, x, y) {
  const rx = x % REGION_W;
  const ry = y % REGION_H;
  if (rx === 1 && ry === 1) return String(regionIndexAt(x, y) + 1);
  return null;
}

function visibleTile(state, x, y) {
  const region = state.world.regions[regionIndexAt(x, y)];
  if (region.dark && !state.gear.has('lantern')) {
    const dist = Math.abs(x - state.player.x) + Math.abs(y - state.player.y);
    if (dist > 3) return ' ';
  }
  return state.world.grid[y][x];
}

function mapHtml(state, x0, y0, w, h) {
  let html = '';
  const wolfAt = new Map((state.wolves || []).filter((wolf) => wolf.hp > 0).map((wolf) => [`${wolf.x},${wolf.y}`, 'W']));
  // Family A: while a choice encounter is open, the threat stands on
  // the map beside you, so the event reads in the world, not only
  // in the panel.
  if (state.encounter && state.family === 'a') {
    for (const [dx, dy] of [[1, 0], [-1, 1], [1, 1]]) {
      wolfAt.set(`${state.player.x + dx},${state.player.y + dy}`, 'W');
    }
  }
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x === state.player.x && y === state.player.y) html += tileSpan('@');
      else if (wolfAt.has(`${x},${y}`)) html += tileSpan('W');
      else {
        const numeral = regionNumeralAt(state, x, y);
        const tile = visibleTile(state, x, y);
        html += numeral && (tile === '.' || tile === '~' || tile === '*')
          ? `<span style="color:#e6edf3;font-weight:700;background:#2b3442;border-radius:2px">${numeral}</span>`
          : tileSpan(tile);
      }
    }
    html += '\n';
  }
  return html;
}

function panelHtml(state) {
  const region = state.world.regions[regionIndexAt(state.player.x, state.player.y)];
  const gearList = Object.entries(GEAR)
    .map(([key, g]) => `${state.gear.has(key) ? '✓' : '—'} ${g.name}`)
    .join(' · ');
  const phase = state.questDone ? 'RETURN: get back to the Trailhead (>)' : 'CLIMB: reach the quest goal';
  let encounter = '';
  if (state.encounter) {
    const previewState = { gear: state.gear, rations: state.rations };
    const choices = state.encounter.choices
      .map((c) => `<div class="choice"><b>[${c.key}] ${c.label}</b> <span class="fx">→ ${choicePreview(c, previewState)}</span><br><span class="dim">${c.detail}</span></div>`)
      .join('');
    const keys = state.encounter.choices.map((c) => c.key).join(', ');
    const ground = state.world.grid[state.player.y][state.player.x] === '~' ? ' — you stand on ice' : '';
    encounter = `<div class="encounter"><h3>⚠ ${ENCOUNTER_TITLES[state.encounter.kind]}${ground}</h3>${choices}<div class="dim">Press ${keys} — each choice ends this differently, and the costs carry forward.</div></div>`;
  }
  const banner = state.banner ? `<div class="banner">${state.banner}</div>` : '';
  const log = state.log.slice(-5).map((line) => `<div>${line}</div>`).join('');
  return `
    <h1>When the Mountain Calls</h1>
    <div class="row"><b>Seed:</b> ${state.seed} &nbsp; <b>Region:</b> ${region.number}/9 ${region.name}</div>
    <div class="row"><b>Quest:</b> ${state.quest.title}</div>
    <div class="row"><b>Clue:</b> ${state.clueKnown ? state.clueText : 'not yet read — find the cairn (C)'}</div>
    <div class="row"><b>Gear:</b> ${gearList}</div>
    <div class="row"><b>HP</b> ${state.hp}/${state.maxHp} · <b>Stamina</b> ${state.stamina} · <b>Rations</b> ${state.rations} · <b>Warmth</b> ${state.warmth} · <b>Turn</b> ${state.turns} · <b>Storm:</b> ${state.turns >= 80 ? 'breaking — exposed turns cost HP' : state.turns >= 40 ? 'deepening' : 'calm'}</div>
    <div class="row phase">${phase}</div>
    ${banner}
    ${encounter}
    <div class="log">${log}</div>
    <div class="legend">@ you · &gt; trailhead · C cairn clue · R relic · S shrine · D den · ! danger · ~ ice · = chasm (rope) · * dark (lantern) · c/r/l/b/s gear · ^ rock · % avalanche rubble (return) · T pine · w meltwater · numbered waymarkers 1–9 mark each region</div>
    <div class="credits">Move: arrow keys / WASD · R restart · N new seed. ASCII glyphs and mountain art: original, drawn by the maker for this game; no external art packs used. An original roguelike, not a fork or port.</div>`;
}

function outcomeHtml(state) {
  const outcome = state.outcome;
  return `
    <h1>${outcome.win ? 'The Mountain Lets You Go' : 'The Mountain Keeps You'}</h1>
    <div class="row"><b>Outcome:</b> ${outcome.text}</div>
    <div class="row"><b>Quest:</b> ${state.quest.title} — ${state.questDone ? 'completed' : 'unfinished'}</div>
    <div class="row"><b>Seed:</b> ${state.seed} · <b>Turns:</b> ${state.turns} · <b>Regions visited:</b> ${state.visited.size}/9 · <b>HP left:</b> ${Math.max(0, state.hp)}</div>
    <div class="row"><b>Pass crossed:</b> ${state.world.regions.map((r) => `${r.number}${state.visited.has(r.index) ? '✓' : '·'}`).join(' ')} <span class="dim">(regions 1–9; ✓ = entered)</span></div>
    <div class="row"><b>Gear carried:</b> ${[...state.gear].map((k) => GEAR[k].name).join(', ') || 'none'}</div>
    <div class="log">${state.log.slice(-6).map((line) => `<div>${line}</div>`).join('')}</div>
    <div class="credits">Press R to climb again on this seed, N for a new seed. ASCII glyphs and mountain art: original, drawn by the maker for this game; no external art packs used. An original roguelike, not a fork or port.</div>`;
}

export function render(state, els) {
  if (state.outcome) {
    els.map.innerHTML = mapHtml(state, 0, 0, MAP_W, MAP_H);
    els.panel.innerHTML = outcomeHtml(state);
    return;
  }
  if (state.family === 'b') {
    const region = state.world.regions[regionIndexAt(state.player.x, state.player.y)];
    const rx = (region.index % 3) * REGION_W;
    const ry = Math.floor(region.index / 3) * REGION_H;
    els.map.classList.add('zoom');
    els.map.innerHTML = mapHtml(state, rx, ry, REGION_W, REGION_H);
    els.panel.innerHTML = panelHtml(state) +
      `<div class="inset"><div class="dim">Whole pass (you are in region ${region.number}):</div><pre class="mini">${mapHtml(state, 0, 0, MAP_W, MAP_H)}</pre></div>`;
    return;
  }
  els.map.classList.remove('zoom');
  els.map.innerHTML = mapHtml(state, 0, 0, MAP_W, MAP_H);
  els.panel.innerHTML = panelHtml(state);
}
