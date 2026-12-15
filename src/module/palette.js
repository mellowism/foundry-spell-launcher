import { MODULE_ID, getSpellLibrary } from './settings.js';
import { castSpell } from './cast.js';
import { openConfigureDialog } from './configure-dialog.js';
import { effectiveSpellLevel, isPactMagic } from './dnd5e-compat.js';
import { autoMapActorSpells } from './auto-map.js';
import { openManageEffectsDialog } from './manage-effects.js';

let _instance = null;

function buildActorSpellList(token) {
  const actor = token?.actor;
  if (!actor) return { tokenId: token?.id ?? null, actorName: null, groups: [] };

  const library = getSpellLibrary();
  const items = actor.items?.contents ?? actor.items ?? [];

  const byLevel = new Map();
  for (const item of items) {
    if (item?.type !== 'spell') continue;
    const level = effectiveSpellLevel(item, actor);
    const pact = isPactMagic(item);
    const libEntry = library[item.name];
    if (!byLevel.has(level)) byLevel.set(level, []);
    byLevel.get(level).push({
      name: item.name,
      icon: item.img || 'icons/svg/mystery-man.svg',
      mapped: !!libEntry,
      guess: libEntry?.auto === 'fallback',
      kind: libEntry?.kind,
      file: libEntry?.file,
      pact
    });
  }

  const sortedLevels = [...byLevel.keys()].sort((a, b) => a - b);
  const groups = sortedLevels.map(level => {
    const spells = byLevel.get(level);
    const seen = new Set();
    const unique = spells.filter(s => {
      if (seen.has(s.name)) return false;
      seen.add(s.name);
      return true;
    }).sort((a, b) => a.name.localeCompare(b.name));
    const anyPact = unique.some(s => s.pact);
    const label = level === 0
      ? 'Cantrips'
      : anyPact
        ? `Pact Magic — ${ordinal(level)} Level`
        : `${ordinal(level)} Level`;
    return { level, label, spells: unique };
  });

  return { tokenId: token.id, actorName: actor.name, groups };
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export class SpellPalette extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'spell-launcher-palette',
    classes: ['spell-launcher-palette'],
    tag: 'div',
    window: {
      frame: true,
      positioned: true
    },
    position: {
      width: 380,
      height: 'auto'
    }
  };

  constructor(options = {}) {
    const token = options.token ?? null;
    const data = buildActorSpellList(token);
    const titleSuffix = data.actorName ? ` — ${data.actorName}` : '';
    super({
      ...options,
      window: { ...(options.window ?? {}), title: `Spells${titleSuffix}` }
    });
    this._token = token;
    this._data = data;
  }

  /**
   * Run auto-map silently against this actor's unmapped spells, then rebuild
   * the spell list so the render reflects new mappings. Idempotent — only
   * adds mappings for spells that have no library entry.
   */
  async _autoMapOnOpen() {
    const actor = this._token?.actor;
    if (!actor) return;
    try {
      const result = await autoMapActorSpells(actor);
      if (result.mapped.length > 0) {
        console.log(`[${MODULE_ID}] auto-map on open: +${result.mapped.length} mapped, ${result.skipped.length} skipped`, result);
        // Rebuild data with new library state
        this._data = buildActorSpellList(this._token);
      }
    } catch (e) {
      console.warn(`[${MODULE_ID}] auto-map on open failed`, e);
    }
  }

  _refresh() {
    this._data = buildActorSpellList(this._token);
    return this.render({ force: true });
  }

  async _renderHTML() {
    if (!this._data.groups.length) {
      const msg = this._data.actorName
        ? `<div class="palette-empty">${this._data.actorName} has no spell items.</div>`
        : `<div class="palette-empty">No token selected.</div>`;
      return msg;
    }

    const unmappedCount = this._data.groups.reduce((a, g) => a + g.spells.filter(s => !s.mapped).length, 0);
    const unmappedHtml = unmappedCount > 0
      ? `<span class="palette-unmapped" data-tooltip="Click or right-click a grey spell to configure it">${unmappedCount} unmapped</span>`
      : '';
    const query = (this._query ?? '').replace(/"/g, '&quot;');
    const headerHtml = `<div class="palette-header">
      <input type="search" class="palette-search" placeholder="Search spells… (Enter casts a single match)" value="${query}" autocomplete="off" />
      ${unmappedHtml}
      <div class="palette-header-actions">
        <button type="button" class="palette-manage-effects" data-tooltip="Manage persistent spell effects on this scene">
          <i class="fas fa-list"></i> Effects
        </button>
      </div>
    </div>`;

    const groupsHtml = this._data.groups.map(group => {
      const cells = group.spells.map(s => {
        const safeName = (s.name ?? '').replace(/"/g, '&quot;');
        const tooltip = !s.mapped
          ? `${safeName} — click to configure`
          : s.guess ? `${safeName} — generic animation, right-click to change` : safeName;
        const cls = s.mapped ? `spell-icon mapped${s.guess ? ' guess' : ''}` : 'spell-icon unmapped';
        return `<button type="button" class="${cls}" data-spell-name="${safeName}" data-mapped="${s.mapped}" data-tooltip="${tooltip}">
          <img src="${s.icon}" alt="${safeName}" onerror="this.src='icons/svg/mystery-man.svg'" />
        </button>`;
      }).join('');
      return `<div class="palette-group">
        <div class="group-label">${group.label}</div>
        <div class="group-row">${cells}</div>
      </div>`;
    }).join('');

    return `<div class="palette-shell">${headerHtml}${groupsHtml}</div>`;
  }

  /**
   * Highlight spells whose name contains the query and dim the rest.
   * Returns the matching buttons.
   */
  _applySearch(content) {
    const q = (this._query ?? '').trim().toLowerCase();
    const matches = [];
    content.querySelectorAll('button[data-spell-name]').forEach(btn => {
      const hit = !!q && btn.dataset.spellName.toLowerCase().includes(q);
      btn.classList.toggle('search-hit', hit);
      btn.classList.toggle('search-dim', !!q && !hit);
      if (hit) matches.push(btn);
    });
    return matches;
  }

  async _replaceHTML(html, content) {
    content.innerHTML = html;

    const search = content.querySelector('.palette-search');
    if (search) {
      search.addEventListener('input', () => {
        this._query = search.value;
        this._applySearch(content);
      });
      search.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          const matches = this._applySearch(content);
          if (matches.length === 1) matches[0].click();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          if (search.value) {
            search.value = '';
            this._query = '';
            this._applySearch(content);
          } else {
            search.blur();
          }
        }
      });
      this._applySearch(content);
      search.focus();
    }

    content.querySelector('.palette-manage-effects')?.addEventListener('click', async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openManageEffectsDialog();
    });

    content.querySelectorAll('button[data-spell-name]').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const name = btn.dataset.spellName;
        if (!name) return;
        const mapped = btn.dataset.mapped === 'true';
        if (mapped) {
          await this.close();
          await castSpell(name, { token: this._token });
        } else {
          openConfigureDialog(name, {
            actor: this._token?.actor ?? null,
            onSaved: () => this._refresh()
          });
        }
      });
      // Right-click on any spell (mapped or unmapped) → edit mapping
      btn.addEventListener('contextmenu', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const name = btn.dataset.spellName;
        if (!name) return;
        openConfigureDialog(name, {
          actor: this._token?.actor ?? null,
          onSaved: () => this._refresh()
        });
      });
    });
  }
}

export async function togglePalette({ position, token } = {}) {
  console.log(`[${MODULE_ID}] togglePalette`, { position, token: token?.id, hadInstance: !!_instance?.rendered });
  if (_instance?.rendered) {
    await _instance.close();
    _instance = null;
    return;
  }
  _instance = new SpellPalette({ token });
  // Auto-map silently before render so the palette opens with everything
  // already mapped that we know how to map. Idempotent — touches only
  // spells with no library entry.
  await _instance._autoMapOnOpen();
  const renderOpts = { force: true };
  if (position && (Number.isFinite(position.left) || Number.isFinite(position.top))) {
    renderOpts.position = {};
    if (Number.isFinite(position.left)) renderOpts.position.left = Math.max(8, position.left);
    if (Number.isFinite(position.top)) renderOpts.position.top = Math.max(8, position.top);
  }
  await _instance.render(renderOpts);
}
