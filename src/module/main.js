import { MODULE_ID, registerSettings } from './settings.js';
import { onRenderTokenHUD } from './toolbar.js';
import { togglePalette } from './palette.js';

Hooks.once('init', () => {
  console.log(`[${MODULE_ID}] init`);
});

Hooks.once('ready', () => {
  registerSettings();
  // For other modules (foundry-table-mode's token menu): open the palette for a token.
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = { openPalette: (token, position) => togglePalette({ token, position }) };
  console.log(`[${MODULE_ID}] ready — user=${game.user?.name} gm=${game.user?.isGM}`);
});

Hooks.on('renderTokenHUD', onRenderTokenHUD);
