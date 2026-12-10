// quests.js — the seed's one quest, its true clue, and the gear that
// gates the pass's dangers. Each seed sets exactly one quest: recover
// a relic, break a curse, or drive out a beast. The clue is always
// true: it names where the quest waits and the gear it demands.

export const GEAR = {
  crampons: { glyph: 'c', name: 'crampons', gates: 'ice — without them ice bites and fights turn ugly' },
  rope: { glyph: 'r', name: 'climbing rope', gates: 'chasms and rockfall climbs' },
  lantern: { glyph: 'l', name: 'storm lantern', gates: 'dark cave sight and bat flares' },
  bell: { glyph: 'b', name: 'shrine bell', gates: 'the curse and the ice wraith' },
  salt: { glyph: 's', name: 'salted meat', gates: 'wolves and the beast (also +2 rations)' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goalGlyph: 'R',
    goalName: 'the Sun Relic',
    needs: 'crampons',
    clue: (region) =>
      `Cairn carving: "The relic sleeps in ${region}, where the ice sings. Crampons bite there; bare boots bleed."`,
    doneText: 'You lift the Sun Relic. It is warm as a held coal. Now get back down.',
  },
  curse: {
    title: 'Break the Pass Curse',
    goalGlyph: 'S',
    goalName: 'the cursed shrine',
    needs: 'bell',
    clue: (region) =>
      `Cairn carving: "The curse knots itself at the shrine in ${region}. Only the shrine bell unpicks it."`,
    doneText: 'The bell note rolls down the pass and the curse comes undone like wet rope. Now get back down.',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    goalGlyph: 'D',
    goalName: 'the beast den',
    needs: 'salt',
    clue: (region) =>
      `Cairn carving: "The beast dens in ${region}. It fears salt and fire more than steel. Feed it salt, then drive it out."`,
    doneText: 'Salt-sick and snarling, the beast bolts over the ridge and does not look back. Now get back down.',
  },
};

export function pickQuest(rng) {
  const key = rng.pick(Object.keys(QUESTS));
  return { key, ...QUESTS[key] };
}
