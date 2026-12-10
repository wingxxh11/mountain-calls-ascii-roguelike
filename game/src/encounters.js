// encounters.js — ordinary encounters with a real tactical choice.
// Family A (the shipped game): every encounter offers three ways out
// whose costs differ by the gear you carry and the ground you stand
// on, so the same wolves end differently on ice, in pines, or at a
// choke point. Family B (the gated alternative): wolves are glyphs
// on the grid that hunt you turn by turn; position, not a menu,
// decides. Both change how the run ends: hit points, rations, storm
// time and warmth all carry forward.
//
// R2 revision (lane 0116): each choice now carries a consequence
// preview line (HP / stamina / storm turns / warmth / rations) so
// the tactical tradeoff reads at a glance in the panel, and a
// fourth, gear-gated way out appears when you carry the gear that
// opens it — gear visibly shapes the choice set itself, not only
// the price of the standing options.

export function encounterChoices(kind, state) {
  const { gear, onIce, rations } = state;
  if (kind === 'wolves') {
    const choices = [
      {
        key: '1',
        label: 'Throw salted meat',
        detail: rations > 0 ? 'safe pass, -1 ration' : 'no rations left — they will not wait',
        apply(s) {
          if (s.rations <= 0) return 'You reach for meat you do not have. The pack closes in: -4 HP.';
          s.rations -= 1;
          return 'The pack falls on the meat. You walk past, unhurried. -1 ration.';
        },
        hp(s) { return s.rations > 0 ? 0 : -4; },
      },
      {
        key: '2',
        label: 'Fight them off',
        detail: onIce && !gear.has('crampons')
          ? 'on ice without crampons: footing betrays you (-6 HP), but a pelt means warmth'
          : 'hard fight (-3 HP), a pelt means warmth +2',
        apply(s) {
          s.warmth += 2;
          return 'Steel and teeth. You win, bleeding, and take a pelt. Warmth +2.';
        },
        hp() { return onIce && !gear.has('crampons') ? -6 : -3; },
      },
      {
        key: '3',
        label: 'Back into the choke point',
        detail: 'wolves cannot surround you there: safe, but +6 storm turns, -2 stamina',
        apply(s) {
          s.turns += 6;
          s.stamina -= 2;
          return 'You give ground to the narrows. One wolf at a time is no wolf at all. The storm gains on you.';
        },
        hp() { return 0; },
      },
    ];
    if (gear.has('lantern')) {
      choices.push({
        key: '4',
        label: 'Gear: blaze the lantern',
        detail: 'wolves shy from the flare: safe, -2 warmth (oil burned)',
        apply(s) {
          s.warmth -= 2;
          return 'You swing the lantern wide. Eyes flinch back into the pines. -2 warmth.';
        },
        hp() { return 0; },
      });
    }
    return choices;
  }
  if (kind === 'rockfall') {
    return [
      {
        key: '1',
        label: 'Dash through the fall',
        detail: gear.has('rope') ? 'rope-anchored dash: -2 stamina, safe' : 'unanchored dash: -3 stamina, -3 HP if a stone finds you',
        apply(s) {
          s.stamina -= gear.has('rope') ? 2 : 3;
          return gear.has('rope')
            ? 'Anchored to the rope, you run the gauntlet clean.'
            : 'You run it loose and a stone clips your shoulder.';
        },
        hp() { return gear.has('rope') ? 0 : -3; },
      },
      {
        key: '2',
        label: 'Wait it out under the overhang',
        detail: 'safe, but +8 storm turns',
        apply(s) {
          s.turns += 8;
          return 'You watch the slope empty itself. Safe, and the storm is closer.';
        },
        hp() { return 0; },
      },
      {
        key: '3',
        label: 'Climb around the fall',
        detail: gear.has('crampons') || gear.has('rope') ? 'your gear makes the climb honest: -2 stamina' : 'bare-handed climb: -4 HP',
        apply(s) {
          s.stamina -= 2;
          return gear.has('crampons') || gear.has('rope')
            ? 'Crampons and rope turn the detour into a staircase.'
            : 'You climb on fingernails and luck, and pay for both.';
        },
        hp() { return gear.has('crampons') || gear.has('rope') ? 0 : -4; },
      },
    ];
  }
  if (kind === 'wraith') {
    return [
      {
        key: '1',
        label: 'Ring the shrine bell',
        detail: gear.has('bell') ? 'the bell banishes it: blessing, +3 HP' : 'you carry no bell — it laughs in frost',
        apply(s) {
          if (gear.has('bell')) s.hp = Math.min(s.maxHp, s.hp + 3);
          return gear.has('bell')
            ? 'One clear note. The wraith comes apart like breath on glass. +3 HP.'
            : 'No bell. The cold goes through you like a nail.';
        },
        hp() { return gear.has('bell') ? 0 : -5; },
      },
      {
        key: '2',
        label: 'Fight the wraith',
        detail: onIce && !gear.has('crampons') ? 'on ice without crampons: -7 HP' : 'a grim fight: -4 HP, and the ice calms',
        apply() { return 'You shatter its shape against the ice. It will not reform today.'; },
        hp() { return onIce && !gear.has('crampons') ? -7 : -4; },
      },
      {
        key: '3',
        label: 'Flee downhill',
        detail: 'safe, but you drop a ration in the snow',
        apply(s) {
          if (s.rations > 0) s.rations -= 1;
          s.turns += 3;
          return 'You slide away downhill, lighter by one ration.';
        },
        hp() { return 0; },
      },
    ];
  }
  // bats
  return [
    {
      key: '1',
      label: 'Flare the lantern',
      detail: gear.has('lantern') ? 'light empties the cave roof: safe' : 'no lantern — darkness keeps its teeth',
      apply() {
        return gear.has('lantern')
          ? 'Lantern high, you walk under a storm of wings that will not touch the light.'
          : 'You wave at darkness. The darkness bites back.';
      },
      hp() { return gear.has('lantern') ? 0 : -3; },
    },
    {
      key: '2',
      label: 'Swing through the swarm',
      detail: '-3 HP, but you keep your pace and your rations',
      apply() { return 'You beat a path through wings and noise, scratched but moving.'; },
      hp() { return -3; },
    },
    {
      key: '3',
      label: 'Crawl low and slow',
      detail: 'safe, -2 stamina, +4 storm turns',
      apply(s) {
        s.stamina -= 2;
        s.turns += 4;
        return 'Belly to the cave floor, you crawl under the swarm. Slow, safe, filthy.';
      },
      hp() { return 0; },
    },
  ];
}

// Consequence preview: the exact state deltas a choice will apply,
// shown in the panel before the player commits. HP comes from the
// choice's own hp() so the preview can never drift from the result;
// the other deltas mirror each apply() above.
export function choicePreview(choice, state) {
  const parts = [];
  const hp = choice.hp(state);
  parts.push(hp === 0 ? 'HP ±0' : `HP ${hp > 0 ? '+' : ''}${hp}`);
  const extra = {
    'Throw salted meat': state.rations > 0 ? ['rations -1'] : [],
    'Fight them off': ['warmth +2'],
    'Back into the choke point': ['storm +6 turns', 'stamina -2'],
    'Gear: blaze the lantern': ['warmth -2'],
    'Dash through the fall': [state.gear.has('rope') ? 'stamina -2' : 'stamina -3'],
    'Wait it out under the overhang': ['storm +8 turns'],
    'Climb around the fall': ['stamina -2'],
    'Ring the shrine bell': state.gear.has('bell') ? ['HP +3 (blessing)'] : [],
    'Fight the wraith': ['ice calms'],
    'Flee downhill': ['rations -1', 'storm +3 turns'],
    'Flare the lantern': [],
    'Swing through the swarm': ['pace kept'],
    'Crawl low and slow': ['stamina -2', 'storm +4 turns'],
  }[choice.label] || [];
  return [...parts, ...extra].join(' · ');
}

export const ENCOUNTER_TITLES = {
  wolves: 'Wolves on the trail',
  rockfall: 'Rockfall above you',
  wraith: 'The ice wraith',
  bats: 'Bats in the dark',
};

// Family B: positional wolves. Each turn every wolf steps greedily
// toward the adventurer; standing in a one-wide corridor means only
// one wolf can reach you, and bumping a wolf attacks it.
export function stepWolves(wolves, player, walkable) {
  let damage = 0;
  for (const wolf of wolves) {
    if (wolf.hp <= 0) continue;
    const dx = Math.sign(player.x - wolf.x);
    const dy = Math.sign(player.y - wolf.y);
    const tries = Math.abs(player.x - wolf.x) >= Math.abs(player.y - wolf.y)
      ? [[wolf.x + dx, wolf.y], [wolf.x, wolf.y + dy]]
      : [[wolf.x, wolf.y + dy], [wolf.x + dx, wolf.y]];
    for (const [nx, ny] of tries) {
      if (nx === player.x && ny === player.y) {
        damage += 2;
        break;
      }
      if (walkable(nx, ny)) {
        wolf.x = nx;
        wolf.y = ny;
        break;
      }
    }
  }
  return damage;
}
