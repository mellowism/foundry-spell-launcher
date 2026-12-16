import { MODULE_ID, SETTINGS } from './settings.js';

/**
 * Until 0.8.4 this module was "Foundry Spell Launcher" (id foundry-spell-launcher).
 * World settings of an uninstalled module stay in the world, so on the first
 * load after the rename the GM copies them over: the spell library (including
 * hand-saved mappings) and the sounds switch. A value already set under the new
 * id is never overwritten, so this runs at most once per setting.
 */
const OLD_ID = 'foundry-spell-launcher';

export async function migrateFromOldId() {
  if (!game.user?.isGM) return;
  const world = game.settings.storage.get('world');
  if (!world?.getSetting) return;
  let moved = 0;
  for (const key of Object.values(SETTINGS)) {
    const oldDoc = world.getSetting(`${OLD_ID}.${key}`);
    if (!oldDoc || oldDoc.value === null || oldDoc.value === undefined) continue;
    if (world.getSetting(`${MODULE_ID}.${key}`)) continue;
    let value = oldDoc.value;
    if (key === SETTINGS.SPELL_LIBRARY && typeof value === 'object') value = JSON.stringify(value, null, 2);
    await game.settings.set(MODULE_ID, key, value);
    moved++;
  }
  if (moved) {
    console.log(`[${MODULE_ID}] copied ${moved} setting(s) from ${OLD_ID}`);
    ui.notifications.info(`Mellow Spell Launcher: settings copied from the old Foundry Spell Launcher.`);
  }
}
