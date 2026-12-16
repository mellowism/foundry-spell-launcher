import { MODULE_ID, registerSettings } from './settings.js';
import { onRenderTokenHUD } from './toolbar.js';
import { togglePalette } from './palette.js';
import { migrateFromOldId } from './migrate.js';

Hooks.once('init', () => {
  console.log(`[${MODULE_ID}] init`);
});

Hooks.once('ready', () => {
  registerSettings();
  // For other modules (foundry-table-mode's token menu): open the palette for a token.
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = { openPalette: (token, position) => togglePalette({ token, position }) };
  migrateFromOldId().catch(e => console.error(`[${MODULE_ID}] migration failed`, e));
  // Animations come from JB2A (free or Patreon); Foundry can't require "one of two", so say it here.
  if (game.user?.isGM && !['JB2A_DnD5e', 'jb2a_patreon'].some(id => game.modules.get(id)?.active)) {
    ui.notifications.warn(game.i18n.localize('SPELL_LAUNCHER.Notifications.Jb2aMissing'), { permanent: true });
  }
  console.log(`[${MODULE_ID}] ready — user=${game.user?.name} gm=${game.user?.isGM}`);
});

Hooks.on('renderTokenHUD', onRenderTokenHUD);
