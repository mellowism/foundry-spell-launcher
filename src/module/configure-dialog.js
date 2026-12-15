import { MODULE_ID, SPELL_KINDS, setSpellMapping, removeSpellMapping, getSpellLibrary } from './settings.js';
import { inferKindFromSpell, findJB2APath, findSpellItem, detectMapping } from './auto-map.js';
import { fallbackCandidates, pathExists } from './fallback.js';
import { openAssetPicker } from './asset-picker.js';
import { resolveSpellSounds, findNamedSound } from './sound.js';

export class SpellConfigureDialog extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'spell-launcher-configure',
    classes: ['spell-launcher-configure'],
    tag: 'form',
    window: {
      frame: true,
      positioned: true
    },
    position: {
      width: 460,
      height: 'auto'
    }
  };

  constructor(options = {}) {
    const name = options.spellName ?? '';
    const existing = getSpellLibrary()[name];
    super({
      ...options,
      window: { ...(options.window ?? {}), title: `Configure spell: ${name}` }
    });
    this._spellName = name;
    this._actor = options.actor ?? null;
    this._currentKind = existing?.kind ?? 'range';
    this._currentFile = existing?.file ?? '';
    this._currentPersist = typeof existing?.persist === 'boolean' ? String(existing.persist) : 'auto';
    this._currentSound = typeof existing?.sound === 'string' ? existing.sound : '';
    this._onSaved = options.onSaved ?? null;
  }

  async _renderHTML() {
    const kindOptions = SPELL_KINDS.map(k => {
      const sel = k === this._currentKind ? ' selected' : '';
      return `<option value="${k}"${sel}>${k}</option>`;
    }).join('');
    const file = this._currentFile.replace(/"/g, '&quot;');
    const persistOptions = [
      ['auto', 'Auto — from the spell\'s duration'],
      ['true', 'Yes — stays until removed'],
      ['false', 'No — plays once']
    ].map(([v, label]) => `<option value="${v}"${v === this._currentPersist ? ' selected' : ''}>${label}</option>`).join('');
    const showPersist = ['marker', 'self'].includes(this._currentKind);
    const hasExisting = !!getSpellLibrary()[this._spellName];
    const hasActor = !!this._actor;

    return `
      <div class="cfg-row">
        <label>Spell name</label>
        <div class="cfg-readonly">${this._spellName}</div>
      </div>
      ${hasActor ? `
      <div class="cfg-row cfg-autodetect">
        <button type="button" class="cfg-autodetect-btn">
          <i class="fas fa-magic"></i> Auto-detect from spell metadata + JB2A
        </button>
        <div class="cfg-hint">Reads spell properties on the actor and searches JB2A for matching assets.</div>
      </div>
      ` : ''}
      <div class="cfg-row">
        <label for="cfg-kind">Kind</label>
        <select id="cfg-kind" name="kind">${kindOptions}</select>
        <div class="cfg-hint">
          <strong>range</strong> = projectile (Fire Bolt) ·
          <strong>cone</strong> = cone from caster (Burning Hands) ·
          <strong>marker</strong> = persistent rune on target/location (Hunter's Mark, Moonbeam, Entangle) ·
          <strong>teleport</strong> = poof + move caster (Misty Step) ·
          <strong>melee</strong> = on target token (Cure Wounds, Shocking Grasp) ·
          <strong>self</strong> = on caster, no click target (Bless, Mage Armor)
        </div>
      </div>
      <div class="cfg-row cfg-persist-row"${showPersist ? '' : ' hidden'}>
        <label for="cfg-persist">Stays on the map</label>
        <select id="cfg-persist" name="persist">${persistOptions}</select>
        <div class="cfg-hint">
          Markers stay where they land; self-spells become an aura that follows the caster.
          Remove or move them under <strong>Effects</strong>.
        </div>
      </div>
      <div class="cfg-row">
        <label for="cfg-file">Sequencer / JB2A asset path</label>
        <div class="cfg-file-row">
          <input id="cfg-file" type="text" name="file" value="${file}" placeholder="jb2a.spell_name.color" />
          <button type="button" class="cfg-pick"><i class="fas fa-film"></i> Choose…</button>
        </div>
        <div class="cfg-hint">Search and preview animations, or type a Sequencer path.</div>
      </div>
      <div class="cfg-row">
        <label for="cfg-sound">Sound</label>
        <div class="cfg-file-row">
          <input id="cfg-sound" type="text" name="sound" value="${this._currentSound.replace(/"/g, '&quot;')}" placeholder="auto" />
          <button type="button" class="cfg-pick-sound"><i class="fas fa-volume-up"></i> Choose…</button>
        </div>
        <div class="cfg-hint">
          Empty = automatic (PSFX sound named after the spell, else one by damage type) ·
          <strong>none</strong> = silent · or a PSFX path.
          <button type="button" class="cfg-sound-off">Silence</button>
        </div>
      </div>
      <div class="cfg-actions">
        ${hasExisting ? '<button type="button" class="cfg-delete">Remove mapping</button>' : '<span></span>'}
        <div class="cfg-actions-right">
          <button type="button" class="cfg-cancel">Cancel</button>
          <button type="button" class="cfg-save">Save</button>
        </div>
      </div>
    `;
  }

  async _replaceHTML(html, content) {
    content.innerHTML = html;

    content.querySelector('.cfg-autodetect-btn')?.addEventListener('click', () => {
      if (!this._actor) return;
      const item = findSpellItem(this._actor, this._spellName);
      if (!item) {
        ui.notifications.warn(`${this._spellName} not found on ${this._actor.name}.`);
        return;
      }
      const detected = detectMapping(item);
      const kind = detected?.kind ?? inferKindFromSpell(item);
      const file = detected?.file ?? null;
      const kindSel = content.querySelector('#cfg-kind');
      const fileInp = content.querySelector('#cfg-file');
      if (kindSel) kindSel.value = kind;
      if (fileInp) fileInp.value = file ?? fileInp.value;
      kindSel?.dispatchEvent(new Event('change'));
      this._currentKind = kind;
      this._currentFile = file ?? this._currentFile;
      if (detected?.auto === 'name') {
        ui.notifications.info(`Detected: kind=${kind}, file=${file}`);
      } else if (file) {
        ui.notifications.info(`No JB2A asset named after "${this._spellName}" — picked a generic one: ${file}`);
      } else {
        ui.notifications.warn(`Detected kind=${kind} but found no animation. Use Choose… to pick one.`);
      }
    });

    content.querySelector('.cfg-pick')?.addEventListener('click', () => {
      const fileInp = content.querySelector('#cfg-file');
      const kind = content.querySelector('#cfg-kind')?.value ?? this._currentKind;
      const item = this._actor ? findSpellItem(this._actor, this._spellName) : null;
      const suggestions = [
        fileInp?.value?.trim(),
        findJB2APath(this._spellName, kind),
        ...(item ? fallbackCandidates(item, kind).filter(pathExists) : [])
      ].filter(Boolean);
      openAssetPicker({
        spellName: this._spellName,
        current: fileInp?.value?.trim() || null,
        suggestions: [...new Set(suggestions)],
        onPick: (path) => {
          if (fileInp) fileInp.value = path;
          this._currentFile = path;
        }
      });
    });

    content.querySelector('.cfg-sound-off')?.addEventListener('click', () => {
      const inp = content.querySelector('#cfg-sound');
      if (inp) inp.value = 'none';
    });

    content.querySelector('.cfg-pick-sound')?.addEventListener('click', () => {
      const inp = content.querySelector('#cfg-sound');
      const kind = content.querySelector('#cfg-kind')?.value ?? this._currentKind;
      const item = this._actor ? findSpellItem(this._actor, this._spellName) : null;
      const current = inp?.value?.trim();
      const auto = resolveSpellSounds(this._spellName, { kind }, item);
      const suggestions = [
        current && current !== 'none' ? current : null,
        findNamedSound(this._spellName),
        auto.cast,
        auto.impact
      ].filter(Boolean);
      openAssetPicker({
        mode: 'sound',
        spellName: this._spellName,
        current: current && current !== 'none' ? current : null,
        suggestions: [...new Set(suggestions)],
        onPick: (path) => { if (inp) inp.value = path; }
      });
    });

    const kindSelect = content.querySelector('#cfg-kind');
    const syncPersistRow = () => {
      const row = content.querySelector('.cfg-persist-row');
      if (row) row.hidden = !['marker', 'self'].includes(kindSelect?.value);
    };
    kindSelect?.addEventListener('change', syncPersistRow);

    content.querySelector('.cfg-cancel')?.addEventListener('click', () => this.close());

    content.querySelector('.cfg-delete')?.addEventListener('click', async () => {
      await removeSpellMapping(this._spellName);
      ui.notifications.info(`Removed mapping for ${this._spellName}`);
      await this.close();
      this._onSaved?.();
    });

    content.querySelector('.cfg-save')?.addEventListener('click', async () => {
      const kind = content.querySelector('#cfg-kind')?.value?.trim();
      const file = content.querySelector('#cfg-file')?.value?.trim();
      console.log(`[${MODULE_ID}] saving mapping`, { spell: this._spellName, kind, file });
      if (!kind || !SPELL_KINDS.includes(kind)) {
        ui.notifications.warn(`Invalid kind. Pick one of: ${SPELL_KINDS.join(', ')}`);
        return;
      }
      if (!file) {
        ui.notifications.warn('Asset path is required.');
        return;
      }
      const persistRaw = content.querySelector('#cfg-persist')?.value ?? 'auto';
      const mapping = { kind, file };
      if (['marker', 'self'].includes(kind) && persistRaw !== 'auto') mapping.persist = persistRaw === 'true';
      const sound = content.querySelector('#cfg-sound')?.value?.trim();
      if (sound) mapping.sound = sound;
      await setSpellMapping(this._spellName, mapping);
      ui.notifications.info(`Saved ${this._spellName} as kind=${kind}`);
      await this.close();
      this._onSaved?.();
    });
  }
}

export function openConfigureDialog(spellName, opts = {}) {
  const dlg = new SpellConfigureDialog({ spellName, ...opts });
  return dlg.render({ force: true });
}
