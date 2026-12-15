/**
 * Fallback animation picker for spells JB2A has no spell-named asset for.
 *
 * JB2A Free ships named assets for only a few dozen spells (fire_bolt,
 * eldritch_blast, ...). Everything else is generic (impacts, runes, energy
 * strands). Name-matching alone leaves most spells unmapped, so this module
 * picks a generic asset from the spell's element (damage/healing type) or,
 * for spells without damage, from its school.
 *
 * Every path below was checked against the JB2A Free 0.9.5 Sequencer
 * database. Paths are resolved at runtime too (`pathExists`) so a missing
 * pack degrades to "unmapped" instead of a broken animation.
 */

const DAMAGE_TYPES = [
  'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic',
  'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'
];
const PHYSICAL = new Set(['bludgeoning', 'piercing', 'slashing']);

const SCHOOLS = {
  abj: 'abjuration', con: 'conjuration', div: 'divination', enc: 'enchantment',
  evo: 'evocation', ill: 'illusion', nec: 'necromancy', trs: 'transmutation'
};

/**
 * Element → kind → candidate paths (first one that exists wins).
 * `physical` covers bludgeoning/piercing/slashing.
 * marker = persistent, so loop assets; melee/self = one-shot assets.
 */
const ELEMENT_TABLE = {
  fire: {
    range: ['jb2a.fire_bolt.orange', 'jb2a.scorching_ray.01.orange'],
    cone: ['jb2a.burning_hands.01.orange', 'jb2a.breath_weapons.fire.cone.orange.01'],
    melee: ['jb2a.impact.fire.01.orange', 'jb2a.explosion.01.orange'],
    marker: ['jb2a.flames.04.loop.orange', 'jb2a.flames.01.orange'],
    self: ['jb2a.shield_themed.above.fire.01.orange']
  },
  cold: {
    range: ['jb2a.ray_of_frost.blue', 'jb2a.spell_projectile.ice_shard.blue'],
    cone: ['jb2a.cone_of_cold.blue', 'jb2a.breath_weapons.cold.cone.blue'],
    melee: ['jb2a.impact.frost.white.01', 'jb2a.impact_themed.ice_shard.blue'],
    marker: ['jb2a.markers.snowflake.blue'],
    self: ['jb2a.shield_themed.above.ice.01.blue']
  },
  lightning: {
    range: ['jb2a.witch_bolt.blue', 'jb2a.chain_lightning.primary.blue'],
    cone: ['jb2a.template_cone_5e.lightning.01.loop.bluepurple'],
    melee: ['jb2a.static_electricity.01.blue', 'jb2a.lightning_strike.blue'],
    marker: ['jb2a.static_electricity.03.blue'],
    self: ['jb2a.static_electricity.02.blue']
  },
  thunder: {
    range: ['jb2a.energy_beam.normal.blue.01'],
    cone: ['jb2a.template_cone_5e.001.001.purplered'],
    melee: ['jb2a.thunderwave.center.blue', 'jb2a.soundwave.01.blue'],
    marker: ['jb2a.soundwave.02.blue'],
    self: ['jb2a.thunderwave.center.blue']
  },
  necrotic: {
    range: ['jb2a.energy_strands.range.standard.purple.01', 'jb2a.eldritch_blast.purple'],
    cone: ['jb2a.template_cone_5e.001.001.purplered'],
    melee: ['jb2a.toll_the_dead.green.complete', 'jb2a.markers.skull.purple'],
    marker: ['jb2a.magic_signs.circle.02.necromancy.loop.dark_green'],
    self: ['jb2a.shield_themed.above.eldritch_web.01.dark_purple']
  },
  radiant: {
    range: ['jb2a.guiding_bolt.01.blueyellow'],
    cone: ['jb2a.detect_magic.cone.blue'],
    melee: ['jb2a.sacred_flame.target.yellow', 'jb2a.divine_smite.target.blueyellow'],
    marker: ['jb2a.markers.light.loop.blue'],
    self: ['jb2a.bless.400px.intro.yellow']
  },
  psychic: {
    range: ['jb2a.energy_strands.range.multiple.bluepink.02', 'jb2a.energy_strands.range.multiple.purple.01'],
    cone: ['jb2a.template_cone_5e.001.001.purplered'],
    melee: ['jb2a.markers.fear.dark_purple', 'jb2a.markers.horror.purple'],
    marker: ['jb2a.markers.horror.purple'],
    self: ['jb2a.markers.fear.dark_purple']
  },
  force: {
    range: ['jb2a.magic_missile.purple', 'jb2a.energy_beam.normal.bluepink.02'],
    cone: ['jb2a.template_cone_5e.001.001.purplered'],
    melee: ['jb2a.impact.004.blue', 'jb2a.particle_burst.01.circle.bluepurple'],
    marker: ['jb2a.energy_field.01.blue'],
    self: ['jb2a.shield.01.complete.01.blue']
  },
  acid: {
    range: ['jb2a.ranged.04.projectile.01.green', 'jb2a.disintegrate.green'],
    cone: ['jb2a.breath_weapons.poison.cone.green'],
    melee: ['jb2a.liquid.splash.blue', 'jb2a.markers.poison.dark_green'],
    marker: ['jb2a.markers.poison.dark_green'],
    self: ['jb2a.markers.poison.dark_green']
  },
  poison: {
    range: ['jb2a.arrow.poison.green.01', 'jb2a.ranged.04.projectile.01.green'],
    cone: ['jb2a.breath_weapons.poison.cone.green'],
    melee: ['jb2a.markers.poison.dark_green'],
    marker: ['jb2a.markers.poison.dark_green'],
    self: ['jb2a.markers.poison.dark_green']
  },
  physical: {
    range: ['jb2a.ranged.01.projectile.01.dark_orange', 'jb2a.bolt.physical.orange'],
    cone: ['jb2a.volley_of_projectiles_Cone5e.arrow.001.001.orangeyellow'],
    melee: ['jb2a.impact.005.orange', 'jb2a.melee_generic'],
    marker: ['jb2a.markers.runes.orange'],
    self: ['jb2a.shield_themed.above.molten_earth.01.orange']
  },
  healing: {
    range: ['jb2a.ranged.04.projectile.01.green'],
    cone: ['jb2a.template_cone_5e.001.001.purplered'],
    melee: ['jb2a.healing_generic.400px.green', 'jb2a.cure_wounds'],
    marker: ['jb2a.healing_generic.loop.greenorange'],
    self: ['jb2a.healing_generic.burst.greenorange', 'jb2a.healing_generic.400px.green']
  }
};

/**
 * School → { color, range } for spells with no damage or healing.
 * Rune circles exist for all eight schools in JB2A Free.
 */
const SCHOOL_TABLE = {
  abjuration:    { color: 'blue',        range: 'jb2a.ranged.03.projectile.01.bluegreen' },
  conjuration:   { color: 'yellow',      range: 'jb2a.ranged.02.projectile.01.yellow' },
  divination:    { color: 'blue',        range: 'jb2a.ranged.03.projectile.01.bluegreen' },
  enchantment:   { color: 'pink',        range: 'jb2a.energy_strands.range.multiple.bluepink.02' },
  evocation:     { color: 'red',         range: 'jb2a.ranged.01.projectile.01.dark_orange' },
  illusion:      { color: 'purple',      range: 'jb2a.energy_strands.range.standard.purple.01' },
  necromancy:    { color: 'green',       range: 'jb2a.energy_strands.range.standard.purple.01' },
  transmutation: { color: 'yellow',      range: 'jb2a.ranged.02.projectile.01.yellow' }
};

/**
 * Element → asset for lasting self-spells (auras that follow the caster).
 * Rings and fields that read well under a token.
 */
const AURA_TABLE = {
  cold: ['jb2a.aura_themed.01.orbit.loop.cold.01.blue'],
  fire: ['jb2a.shield_themed.below.fire.01.orange'],
  physical: ['jb2a.aura_themed.01.orbit.loop.metal.01.grey'],
  poison: ['jb2a.aura_themed.01.orbit.loop.nature.01.green'],
  acid: ['jb2a.aura_themed.01.orbit.loop.nature.01.green'],
  healing: ['jb2a.aura_themed.01.orbit.loop.nature.01.green'],
  necrotic: ['jb2a.shield_themed.below.eldritch_web.01.dark_purple'],
  psychic: ['jb2a.shield_themed.below.eldritch_web.01.dark_purple'],
  radiant: ['jb2a.bless.400px.loop.yellow'],
  lightning: ['jb2a.static_electricity.02.blue'],
  thunder: ['jb2a.energy_field.02.below.blue'],
  force: ['jb2a.energy_field.02.below.blue']
};
const AURA_GENERIC = ['jb2a.energy_field.02.below.blue', 'jb2a.markers.circle_of_stars.blue'];

/** True for spells that last beyond the moment they're cast. */
export function isLasting(item) {
  const units = item?.system?.duration?.units;
  return !!units && units !== 'inst';
}

const GENERIC = {
  range: ['jb2a.energy_strands.range.standard.purple.01'],
  cone: ['jb2a.template_cone_5e.001.001.purplered'],
  melee: ['jb2a.particle_burst.01.circle.bluepurple'],
  marker: ['jb2a.markers.simple.001.loop.001.purple'],
  self: ['jb2a.on_token_buff.001.001.bluepurple'],
  teleport: ['jb2a.misty_step.01.blue', 'jb2a.teleport.01.blue']
};

function schoolPaths(school, kind) {
  const s = SCHOOL_TABLE[school];
  if (!s) return [];
  const circle = (phase) => `jb2a.magic_signs.circle.02.${school}.${phase}.${s.color}`;
  switch (kind) {
    case 'range': return [s.range];
    case 'marker': return [circle('loop'), `jb2a.magic_signs.rune.${school}.loop.${s.color}`];
    case 'melee':
    case 'self': return [circle('complete'), `jb2a.magic_signs.rune.${school}.complete.${s.color}`];
    default: return [];
  }
}

function activitiesOf(item) {
  const acts = item?.system?.activities;
  if (!acts) return [];
  if (Array.isArray(acts)) return acts;
  if (Array.isArray(acts.contents)) return acts.contents;
  if (typeof acts.values === 'function') return [...acts.values()];
  return Object.values(acts);
}

function toArray(types) {
  if (!types) return [];
  if (types instanceof Set) return [...types];
  if (Array.isArray(types)) return types;
  return [types];
}

/**
 * Element of a spell: first damage type found, 'healing' for heal
 * activities, or null. Reads dnd5e 4+ activities, then the legacy
 * `system.damage.parts` shape.
 */
export function spellElement(item) {
  const found = [];
  for (const act of activitiesOf(item)) {
    if (act?.type === 'heal') {
      found.push('healing');
    }
    for (const part of act?.damage?.parts ?? []) {
      found.push(...toArray(part?.types ?? part?.type));
    }
  }
  for (const part of item?.system?.damage?.parts ?? []) {
    if (Array.isArray(part)) found.push(part[1]);
  }
  for (const t of found) {
    const type = String(t ?? '').toLowerCase();
    if (type === 'healing' || type === 'temphp') return 'healing';
    if (PHYSICAL.has(type)) return 'physical';
    if (DAMAGE_TYPES.includes(type)) return type;
  }
  return null;
}

export function spellSchool(item) {
  const raw = String(item?.system?.school ?? '').toLowerCase();
  return SCHOOLS[raw] ?? (Object.values(SCHOOLS).includes(raw) ? raw : null);
}

/**
 * True if `path` resolves in Sequencer's database, either as an entry or
 * as a parent of entries (Sequencer picks a random child for those).
 */
export function pathExists(path) {
  const db = globalThis.Sequencer?.Database;
  if (!db || !path) return false;
  try {
    if (typeof db.entryExists === 'function' && db.entryExists(path)) return true;
  } catch (_) { /* fall through */ }
  const all = db.publicFlattenedEntries ?? [];
  const low = path.toLowerCase();
  return all.some(p => {
    const lp = p.toLowerCase();
    return lp === low || lp.startsWith(`${low}.`);
  });
}

/**
 * Ordered fallback candidates for a spell + kind, most specific first.
 * Used by auto-map (first existing path wins) and by the asset picker's
 * suggestion row.
 */
export function fallbackCandidates(item, kind) {
  const element = spellElement(item);
  const school = spellSchool(item);
  const out = [];
  if (kind === 'self' && isLasting(item)) {
    if (element) out.push(...(AURA_TABLE[element] ?? []));
    out.push(...AURA_GENERIC);
  }
  if (kind === 'teleport') out.push(...GENERIC.teleport);
  if (element) out.push(...(ELEMENT_TABLE[element]?.[kind] ?? []));
  if (school) out.push(...schoolPaths(school, kind));
  out.push(...(GENERIC[kind] ?? []));
  return [...new Set(out)];
}

/**
 * Best fallback path for a spell, or null if none of the candidates exist
 * in the installed Sequencer database.
 */
export function findFallbackPath(item, kind) {
  return fallbackCandidates(item, kind).find(pathExists) ?? null;
}
