import { MODULE_ID } from './settings.js';
import { playPersistentAt, snapAreaToGrid } from './cast.js';

// Effects cast before the rename (0.8.x) carry the old id; list them too so they can be removed.
const PERSIST_PREFIXES = [`${MODULE_ID}::`, 'foundry-spell-launcher::'];

/**
 * List active spell-launcher persistent effects with parsed metadata.
 */
function listOurPersistentEffects() {
  const mgr = Sequencer?.EffectManager;
  if (!mgr) return [];
  const all = mgr.getEffects?.() ?? [];
  return all
    .filter(e => {
      const n = e?.data?.name ?? e?.name ?? '';
      return PERSIST_PREFIXES.some(p => String(n).startsWith(p));
    })
    .map(e => {
      const name = e?.data?.name ?? e?.name ?? '';
      const parts = name.split('::');
      // mellow-spell-launcher::SpellName (or the old foundry-spell-launcher:: prefix)::tokenId-or-"x,y"[::WxH]
      const spellName = parts[1] ?? 'Unknown';
      const anchor = parts[2] ?? '';
      const onLocation = anchor.includes(',');
      const [w, h] = String(parts[3] ?? '').split('x').map(Number);
      const tokenName = onLocation ? null : canvas?.tokens?.get(anchor)?.name;
      const locationLabel = onLocation ? 'on map' : (tokenName ? `on ${tokenName}` : anchor);
      const file = e?.data?.file ?? e?.file ?? '';
      return {
        seqName: name, spellName, locationLabel, file, onLocation,
        width: Number.isFinite(w) ? w : null,
        height: Number.isFinite(h) ? h : null
      };
    });
}

async function endEffectByName(name) {
  try {
    await Sequencer?.EffectManager?.endEffects?.({ name });
  } catch (e) {
    console.error(`[${MODULE_ID}] endEffects failed for ${name}`, e);
  }
}

/**
 * Move a location-anchored effect (Moonbeam, Entangle): pick a new spot
 * with the crosshair, end the old effect and replay it there at the same
 * size. Token-attached effects follow their token and are never moved.
 */
async function moveEffect(eff) {
  if (!eff.file) {
    ui.notifications.warn(`Cannot move ${eff.spellName}: unknown animation file.`);
    return false;
  }
  let target;
  try {
    target = await Sequencer.Crosshair.show({ icon: { texture: 'icons/svg/target.svg' } });
  } catch (e) {
    console.error(`[${MODULE_ID}] move crosshair error`, e);
    return false;
  }
  if (!target) return false;
  const grid = canvas?.dimensions?.size ?? 100;
  const width = eff.width ?? grid * 1.5;
  const height = eff.height ?? width;
  await endEffectByName(eff.seqName);
  const center = snapAreaToGrid({ x: target.x, y: target.y }, width, height);
  await playPersistentAt(eff.spellName, eff.file, center, width, height);
  return true;
}

export class ManageEffectsDialog extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'spell-launcher-manage-effects',
    classes: ['spell-launcher-manage-effects'],
    tag: 'div',
    window: {
      frame: true,
      positioned: true,
      title: 'Active spell effects'
    },
    position: {
      width: 420,
      height: 'auto'
    }
  };

  constructor(options = {}) {
    super(options);
    this._effects = listOurPersistentEffects();
  }

  async _renderHTML() {
    if (!this._effects.length) {
      return `<div class="mfx-empty">No persistent spell effects on this scene.</div>`;
    }
    const rows = this._effects.map((e, i) => {
      const safeSpell = String(e.spellName).replace(/"/g, '&quot;');
      const safeLoc = String(e.locationLabel).replace(/"/g, '&quot;');
      return `<div class="mfx-row" data-index="${i}">
        <div class="mfx-name">${safeSpell}</div>
        <div class="mfx-loc">${safeLoc}</div>
        ${e.onLocation
          ? '<button type="button" class="mfx-move" data-tooltip="Move this effect"><i class="fas fa-arrows-alt"></i></button>'
          : '<span></span>'}
        <button type="button" class="mfx-remove" data-tooltip="Remove this effect">×</button>
      </div>`;
    }).join('');
    return `
      <div class="mfx-shell">
        <div class="mfx-list">${rows}</div>
        <div class="mfx-actions">
          <button type="button" class="mfx-clear-all">Clear all (${this._effects.length})</button>
        </div>
      </div>
    `;
  }

  async _replaceHTML(html, content) {
    content.innerHTML = html;
    content.querySelectorAll('.mfx-row').forEach(row => {
      const idx = Number(row.dataset.index);
      row.querySelector('.mfx-move')?.addEventListener('click', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const eff = this._effects[idx];
        if (!eff) return;
        this.minimize?.();
        const moved = await moveEffect(eff);
        if (moved) ui.notifications.info(`Moved ${eff.spellName}`);
        await this.maximize?.();
        await this._reload();
      });
      const removeBtn = row.querySelector('.mfx-remove');
      removeBtn?.addEventListener('click', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const eff = this._effects[idx];
        if (!eff) return;
        await endEffectByName(eff.seqName);
        ui.notifications.info(`Removed ${eff.spellName}`);
        await this._reload();
      });
    });
    content.querySelector('.mfx-clear-all')?.addEventListener('click', async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const count = this._effects.length;
      for (const eff of this._effects) {
        await endEffectByName(eff.seqName);
      }
      ui.notifications.info(`Cleared ${count} effect(s).`);
      await this._reload();
    });
  }

  async _reload() {
    this._effects = listOurPersistentEffects();
    if (!this._effects.length) {
      await this.close();
      return;
    }
    return this.render({ force: true });
  }
}

export function openManageEffectsDialog() {
  const dlg = new ManageEffectsDialog();
  return dlg.render({ force: true });
}
