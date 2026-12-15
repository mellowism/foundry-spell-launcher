import { MODULE_ID, SETTINGS } from './settings.js';
import { spellElement } from './fallback.js';

/**
 * Spell sounds from PSFX (Peri's Sound Effects), which registers its
 * library in Sequencer's database under `psfx.*` the same way JB2A does
 * for animations.
 *
 * Per spell there are two slots:
 *   cast   — plays when the spell goes off (or the whole sound, for spells
 *            PSFX has a named sound for)
 *   impact — plays a moment later where it lands; only for generic sounds
 *
 * A mapping's `sound` field: undefined = automatic, 'none' = silent,
 * any other string = that Sequencer path (or file URL) as the cast sound.
 */

const IMPACT_DELAY_MS = 450;
const VOLUME = 0.8;

/** Generic impact sound per element. */
const IMPACT_BY_ELEMENT = {
  fire: 'psfx.impacts.magicaleffects.fire',
  cold: 'psfx.impacts.magicaleffects.cold',
  lightning: 'psfx.impacts.magicaleffects.lightning',
  necrotic: 'psfx.impacts.magicaleffects.necrotic',
  psychic: 'psfx.impacts.magicaleffects.psychic',
  thunder: 'psfx.cantrips.thunderclap',
  physical: 'psfx.impacts.slashing',
  healing: 'psfx.1st-level-spells.cure-wounds',
  acid: 'psfx.cantrips.acid-splash',
  poison: 'psfx.cantrips.poison-spray',
  radiant: 'psfx.cantrips.sacred-flame'
};
const IMPACT_GENERIC = 'psfx.impacts.magicaleffects.generic';

/** Generic cast sound per kind; fire spells get the fire casting sound. */
const CAST_BY_KIND = {
  range: 'psfx.ranged-magic.generic.projectile.ranged',
  cone: 'psfx.casting.generic',
  melee: 'psfx.casting.on-token',
  marker: 'psfx.casting.generic',
  self: 'psfx.casting.on-token',
  teleport: 'psfx.2nd-level-spells.misty-step'
};

function psfxPaths() {
  const all = globalThis.Sequencer?.Database?.publicFlattenedEntries ?? [];
  return all.filter(p => p.startsWith('psfx.'));
}

/** True if any PSFX entry is `path` or lies under it. */
function soundPathExists(path) {
  if (!path) return false;
  return psfxPaths().some(p => p === path || p.startsWith(`${path}.`));
}

function toKebab(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * PSFX path named after the spell, e.g. "Mind Sliver" →
 * "psfx.cantrips.mind-sliver". PSFX calls Shield "shield-spell".
 */
export function findNamedSound(spellName) {
  const kebab = toKebab(spellName);
  if (!kebab) return null;
  const wanted = [kebab, `${kebab}-spell`];
  for (const p of psfxPaths()) {
    const parts = p.split('.');
    const idx = parts.findIndex(part => wanted.includes(part));
    if (idx > 0) return parts.slice(0, idx + 1).join('.');
  }
  return null;
}

/**
 * The sounds to play for one cast: { cast, impact }, each a Sequencer path
 * or null. Named PSFX sounds cover the whole spell, so they get no extra
 * impact sound.
 */
export function resolveSpellSounds(spellName, spell, item) {
  if (spell.sound === 'none') return { cast: null, impact: null };
  if (typeof spell.sound === 'string' && spell.sound) return { cast: spell.sound, impact: null };

  const named = findNamedSound(spellName);
  if (named) return { cast: named, impact: null };

  const element = spellElement(item);
  let cast = CAST_BY_KIND[spell.kind] ?? 'psfx.casting.generic';
  if (element === 'fire' && spell.kind !== 'range') cast = 'psfx.casting.fire';
  const impactKinds = ['range', 'melee', 'cone', 'marker'];
  const impact = impactKinds.includes(spell.kind)
    ? (IMPACT_BY_ELEMENT[element] ?? IMPACT_GENERIC)
    : null;
  return {
    cast: soundPathExists(cast) ? cast : null,
    impact: impact && soundPathExists(impact) ? impact : null
  };
}

/**
 * Resolve a Sequencer path (or a plain file URL) to one playable file URL.
 * PSFX entries can be a file, a list of variants (pick one at random), a
 * distance map ("05ft", "30ft", ... — pick the closest at or above the
 * cast distance) or nested groups (pick one, skipping "outro" parts).
 */
export function resolveSoundUrl(path, distanceFt = 30) {
  if (!path) return null;
  if (/\.(ogg|mp3|wav|webm|m4a|flac)$/i.test(path)) return path;
  let entry;
  try {
    entry = Sequencer.Database.getEntry(path, { softFail: true });
  } catch (_) {
    return null;
  }
  const pick = (v) => {
    if (!v) return null;
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return pick(v[Math.floor(Math.random() * v.length)]);
    if (typeof v !== 'object') return null;
    if ('file' in v) return pick(v.file);
    const keys = Object.keys(v);
    const ftKeys = keys.filter(k => /^\d+ft$/i.test(k)).sort((a, b) => parseInt(a) - parseInt(b));
    if (ftKeys.length) {
      const key = ftKeys.find(k => parseInt(k) >= distanceFt) ?? ftKeys[ftKeys.length - 1];
      return pick(v[key]);
    }
    const preferred = keys.filter(k => !/outro/i.test(k));
    const pool = preferred.length ? preferred : keys;
    return pick(v[pool[Math.floor(Math.random() * pool.length)]]);
  };
  return pick(entry);
}

function soundsEnabled() {
  try {
    return game.settings.get(MODULE_ID, SETTINGS.SOUNDS) !== false;
  } catch (_) {
    return true;
  }
}

/** Distance in feet between two points on the canvas. */
export function distanceFt(a, b) {
  const dims = canvas?.dimensions;
  if (!a || !b || !dims) return 30;
  const ax = a.center?.x ?? a.x, ay = a.center?.y ?? a.y;
  const bx = b.center?.x ?? b.x, by = b.center?.y ?? b.y;
  if (![ax, ay, bx, by].every(Number.isFinite)) return 30;
  return (Math.hypot(bx - ax, by - ay) / dims.size) * dims.distance;
}

async function playOne(url, delayMs = 0) {
  if (!url) return;
  const seq = new Sequence();
  const section = seq.sound().file(url).volume(VOLUME);
  // Play on Foundry's interface channel (the 💥 channel), so the TV's
  // effects volume applies. Older Sequencer versions lack this method.
  if (typeof section.audioChannel === 'function') section.audioChannel('interface');
  if (delayMs) section.delay(delayMs);
  await seq.play();
}

/**
 * Play a spell's sounds. Fire-and-forget: sound failures are logged and
 * never block the animation.
 *
 * @param {object} opts
 * @param {number} [opts.distance] — cast distance in feet, for range sounds
 */
export function playSpellSounds(spellName, spell, item, opts = {}) {
  if (!soundsEnabled() || !globalThis.Sequencer?.Database) return;
  const { cast, impact } = resolveSpellSounds(spellName, spell, item);
  const distance = opts.distance ?? 30;
  const castUrl = resolveSoundUrl(cast, distance);
  const impactUrl = resolveSoundUrl(impact, distance);
  console.log(`[${MODULE_ID}] spell sounds`, { spell: spellName, cast, castUrl, impact, impactUrl });
  playOne(castUrl).catch(e => console.warn(`[${MODULE_ID}] cast sound failed`, e));
  playOne(impactUrl, IMPACT_DELAY_MS).catch(e => console.warn(`[${MODULE_ID}] impact sound failed`, e));
}
