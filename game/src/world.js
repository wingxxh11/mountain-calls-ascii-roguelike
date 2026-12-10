// world.js — builds the seeded mountain pass: nine connected regions
// in a 3x3 macro grid, corridors carved between region centres so the
// whole pass is walkable, gear placed before the dangers it gates,
// and the return-journey changes (avalanche, meltwater, moved wolves)
// applied once the quest is done.

export const MAP_W = 54;
export const MAP_H = 30;
export const REGION_W = 18;
export const REGION_H = 10;

const REGION_TYPES = [
  { key: 'foothills', name: 'Foothills', floor: '.', scatter: [',', ','], scatterP: 0.12, danger: null },
  { key: 'pinewood', name: 'Pinewood', floor: '.', scatter: ['T', 'T', '^'], scatterP: 0.22, danger: 'wolves' },
  { key: 'scree', name: 'Scree Slope', floor: '.', scatter: [':', '^'], scatterP: 0.2, danger: 'rockfall' },
  { key: 'icefall', name: 'Icefall', floor: '~', scatter: ['~', '^'], scatterP: 0.16, danger: 'wraith' },
  { key: 'chasm', name: 'The Chasm', floor: '.', scatter: ['^'], scatterP: 0.1, danger: 'rockfall', chasm: true },
  { key: 'cave', name: 'Dark Cave', floor: '*', scatter: ['#'], scatterP: 0.14, danger: 'bats', dark: true },
  { key: 'shrine', name: 'Shrine Steps', floor: '.', scatter: ['+', '^'], scatterP: 0.12, danger: 'wolves' },
  { key: 'den', name: 'Beast Hollow', floor: '.', scatter: ['T', '%'], scatterP: 0.16, danger: 'wolves' },
  { key: 'summit', name: 'Summit Shoulder', floor: '.', scatter: ['^', '^'], scatterP: 0.24, danger: 'rockfall' },
];

export function regionIndexAt(x, y) {
  const rx = Math.min(2, Math.floor(x / REGION_W));
  const ry = Math.min(2, Math.floor(y / REGION_H));
  return ry * 3 + rx;
}

function carveCorridor(grid, x0, y0, x1, y1, rng) {
  let x = x0;
  let y = y0;
  const horizontalFirst = rng.chance(0.5);
  const stepX = () => { x += Math.sign(x1 - x); grid[y][x] = '.'; };
  const stepY = () => { y += Math.sign(y1 - y); grid[y][x] = '.'; };
  if (horizontalFirst) {
    while (x !== x1) stepX();
    while (y !== y1) stepY();
  } else {
    while (y !== y1) stepY();
    while (x !== x1) stepX();
  }
  grid[y][x] = '.';
}

export function buildWorld(rng, quest) {
  // Region 6 (bottom-left, index 6) is always the Trailhead start.
  const types = rng.shuffle(REGION_TYPES.slice());
  const startType = types.findIndex((t) => t.key === 'foothills');
  [types[6], types[startType]] = [types[startType], types[6]];
  const regions = types.map((t, i) => ({
    index: i,
    number: i + 1,
    ...t,
    cx: (i % 3) * REGION_W + Math.floor(REGION_W / 2),
    cy: Math.floor(i / 3) * REGION_H + Math.floor(REGION_H / 2),
  }));

  const grid = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      const region = regions[regionIndexAt(x, y)];
      let tile = region.floor;
      if (rng.chance(region.scatterP)) tile = rng.pick(region.scatter);
      row.push(tile);
    }
    grid.push(row);
  }
  // Rock borders between regions, opened by the corridors below.
  for (let x = REGION_W - 1; x < MAP_W; x += REGION_W) {
    for (let y = 0; y < MAP_H; y++) grid[y][x] = '#';
  }
  for (let y = REGION_H - 1; y < MAP_H; y += REGION_H) {
    for (let x = 0; x < MAP_W; x++) grid[y][x] = '#';
  }
  // Connect every region centre to its right and lower neighbour.
  for (const r of regions) {
    const rx = r.index % 3;
    const ry = Math.floor(r.index / 3);
    if (rx < 2) carveCorridor(grid, r.cx, r.cy, regions[r.index + 1].cx, regions[r.index + 1].cy, rng);
    if (ry < 2) carveCorridor(grid, r.cx, r.cy, regions[r.index + 3].cx, regions[r.index + 3].cy, rng);
  }

  const start = { x: regions[6].cx, y: regions[6].cy };
  grid[start.y][start.x] = '>';

  // The quest goal sits in a far region (top row or far right).
  const farRegions = regions.filter((r) => [0, 1, 2, 5].includes(r.index));
  const goalRegion = rng.pick(farRegions);
  const goal = { x: goalRegion.cx + rng.int(-3, 3), y: goalRegion.cy + rng.int(-2, 2) };
  grid[goal.y][goal.x] = quest.goalGlyph;
  if (quest.key === 'relic') {
    // The relic sleeps on ice: paint its neighbourhood as icefall floor.
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const gx = goal.x + dx;
        const gy = goal.y + dy;
        if (grid[gy] && grid[gy][gx] === '.') grid[gy][gx] = '~';
      }
    }
    grid[goal.y][goal.x] = quest.goalGlyph;
  }

  // The chasm cuts its region in two: '=' tiles need the rope.
  const chasmRegion = regions.find((r) => r.chasm);
  if (chasmRegion) {
    const cy = chasmRegion.cy;
    const x0 = (chasmRegion.index % 3) * REGION_W + 1;
    for (let x = x0; x < x0 + REGION_W - 2; x++) {
      if (grid[cy][x] === '.') grid[cy][x] = '=';
    }
  }

  // Gear: the quest's needed gear waits in a near region (1-5 steps
  // from the trailhead side); the rest scatter through middle regions.
  const nearRegions = regions.filter((r) => [3, 4, 6, 7].includes(r.index));
  const midRegions = regions.filter((r) => [1, 3, 4, 5, 7].includes(r.index));
  const gearSpots = {};
  const place = (region, glyph) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = (region.index % 3) * REGION_W + rng.int(1, REGION_W - 2);
      const y = Math.floor(region.index / 3) * REGION_H + rng.int(1, REGION_H - 2);
      if (grid[y][x] === '.' || grid[y][x] === '*') {
        grid[y][x] = glyph;
        return { x, y };
      }
    }
    grid[region.cy][region.cx] = glyph;
    return { x: region.cx, y: region.cy };
  };
  gearSpots[quest.needs] = place(rng.pick(nearRegions), { crampons: 'c', rope: 'r', lantern: 'l', bell: 'b', salt: 's' }[quest.needs]);
  for (const [gearKey, glyph] of [['crampons', 'c'], ['rope', 'r'], ['lantern', 'l'], ['bell', 'b'], ['salt', 's']]) {
    if (!gearSpots[gearKey]) gearSpots[gearKey] = place(rng.pick(midRegions), glyph);
  }

  // The true clue: a cairn in a near region, on the way up.
  const cairn = place(rng.pick(nearRegions), 'C');

  // Encounter triggers: one danger tile per dangerous region.
  const encounters = [];
  for (const r of regions) {
    if (!r.danger) continue;
    const spot = place(r, '!');
    encounters.push({ ...spot, kind: r.danger, region: r.index, spent: false });
  }

  return { grid, regions, start, goal, goalRegion, gearSpots, cairn, encounters, changed: false };
}

// The way back is not the way up: an avalanche seals one corridor,
// meltwater floods low tiles, and wolves move to a new region.
export function changePass(world, rng) {
  const { grid, regions } = world;
  const sealed = rng.pick(regions.filter((r) => r.index !== 6));
  const x0 = (sealed.index % 3) * REGION_W;
  const y0 = Math.floor(sealed.index / 3) * REGION_H;
  let sealedCount = 0;
  for (let y = y0; y < y0 + REGION_H; y++) {
    for (let x = x0; x < x0 + REGION_W; x++) {
      if (grid[y][x] === '.' && sealedCount < 14 && rng.chance(0.5)) {
        // Avalanche debris reads as '%' rubble, distinct from the
        // '^' rock that was always there, so the changed pass is
        // visible at a glance on the return map.
        grid[y][x] = '%';
        sealedCount++;
      }
    }
  }
  const flooded = regions[7];
  const fx = (flooded.index % 3) * REGION_W;
  const fy = Math.floor(flooded.index / 3) * REGION_H;
  for (let y = fy; y < fy + REGION_H; y++) {
    for (let x = fx; x < fx + REGION_W; x++) {
      if (grid[y][x] === '.' && rng.chance(0.3)) grid[y][x] = 'w';
    }
  }
  // Re-carve one guaranteed route home so the return is hard, not impossible.
  carveCorridor(grid, world.goal.x, world.goal.y, world.start.x, world.start.y, rng);
  grid[world.start.y][world.start.x] = '>';
  world.changed = true;
  return { sealedRegion: sealed, floodedRegion: flooded };
}

export function isWalkable(tile, gear) {
  if (tile === '#' || tile === 'T' || tile === '^' || tile === '%') return false;
  if (tile === '=') return gear.has('rope');
  return true;
}
