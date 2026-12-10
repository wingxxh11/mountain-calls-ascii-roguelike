// shots.js — stages the four screenshot moments from real game
// state (never edited images): the cover is a live encounter with
// its tactical choice open; then the cairn clue and gear gate; then
// the changed pass on the way back; then the run's outcome report.

export function stageShot(state, params, api) {
  const shot = params.get('shot');
  if (!shot) return;
  const { onEnterTile, finishQuest, endRun, say, openEncounter } = api;
  const world = state.world;

  const teleport = (x, y) => {
    state.player.x = x;
    state.player.y = y;
    onEnterTile(x, y);
  };

  if (shot === 'encounter') {
    // Cover: mid-pass, clue read, gear carried, wolves in front of
    // you with the three-way choice open.
    state.clueKnown = true;
    state.gear.add('crampons');
    state.gear.add('rope');
    state.gear.add('lantern');
    state.turns = 37;
    state.hp = 17;
    state.visited = new Set([6, 3, 4]);
    say('Picked up crampons — it gates ice. Picked up climbing rope — it gates chasms. Picked up lantern — it opens a fourth way past wolves.');
    const enc = world.encounters.find((e) => e.kind === 'wolves') || world.encounters[0];
    teleport(enc.x, enc.y);
    if (!state.encounter) openEncounter(enc);
  } else if (shot === 'clue') {
    state.turns = 12;
    teleport(world.cairn.x, world.cairn.y);
    const gearSpot = world.gearSpots[state.quest.needs];
    say(`The gear the clue demands waits nearby: walk to its glyph and pick it up.`);
    state.player.x = gearSpot.x;
    state.player.y = gearSpot.y;
    onEnterTile(gearSpot.x, gearSpot.y);
  } else if (shot === 'return') {
    state.clueKnown = true;
    state.gear.add(state.quest.needs);
    state.gear.add('crampons');
    state.gear.add('rope');
    state.gear.add('lantern');
    state.turns = 88;
    state.hp = 14;
    state.visited = new Set([6, 3, 4, 1, 2, 5]);
    teleport(world.goal.x, world.goal.y);
    if (!state.questDone) finishQuest();
    state.player.x = Math.min(world.goal.x + 2, 52);
    state.player.y = world.goal.y;
  } else if (shot === 'end') {
    state.clueKnown = true;
    state.gear.add(state.quest.needs);
    state.gear.add('crampons');
    state.gear.add('rope');
    state.questDone = true;
    state.turns = 176;
    state.hp = 11;
    state.visited = new Set([6, 3, 4, 1, 2, 5, 7]);
    say(state.quest.doneText);
    say('An avalanche sealed the old corridor; meltwater flooded the low region. You found the new way down.');
    endRun(true, 'You reach the Trailhead alive, quest done, as the storm breaks over the pass. The mountain called; you answered and came back.');
  }
}
