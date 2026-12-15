import { MODULE_ID } from './settings.js';
import { resolveSoundUrl } from './sound.js';

const MAX_RESULTS = 150;

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

/**
 * All pickable Sequencer paths. Range entries are stored per distance
 * (`.05ft`, `.30ft`, ...) but Sequencer picks the distance itself, so the
 * distance suffix is stripped and duplicates dropped.
 */
function allPaths(mode = 'animation') {
  const all = globalThis.Sequencer?.Database?.publicFlattenedEntries ?? [];
  const out = new Set();
  for (const p of all) {
    const isSound = p.startsWith('psfx.');
    if ((mode === 'sound') !== isSound) continue;
    out.add(p.replace(/\.\d+ft$/i, ''));
  }
  return [...out].sort();
}

/**
 * A playable file URL for previewing `path`. Sequencer returns a file, an
 * array of variants, or a distance map for range assets; take something in
 * the middle of a distance map so projectiles preview at a sensible length.
 */
export function previewUrl(path) {
  let entry;
  try {
    entry = Sequencer.Database.getEntry(path, { softFail: true });
  } catch (_) {
    return null;
  }
  const pick = (v) => {
    if (!v) return null;
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return pick(v[0]);
    if (typeof v === 'object') {
      if ('file' in v) return pick(v.file);
      const vals = Object.values(v);
      return pick(vals[Math.floor(vals.length / 2)]);
    }
    return null;
  };
  return pick(entry);
}

/**
 * Searchable, previewable picker over the Sequencer database. Replaces
 * "open the Database Viewer and type the path by hand".
 *
 * Search: space-separated words, all must appear in the path
 * ("fire cone", "necromancy loop").
 */
export class AssetPicker extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: 'spell-launcher-asset-picker',
    classes: ['spell-launcher-asset-picker'],
    tag: 'div',
    window: { frame: true, positioned: true, resizable: true },
    position: { width: 720, height: 560 }
  };

  constructor(options = {}) {
    const mode = options.mode === 'sound' ? 'sound' : 'animation';
    super({
      ...options,
      window: { ...(options.window ?? {}), title: `Choose ${mode}${options.spellName ? `: ${options.spellName}` : ''}` }
    });
    this._mode = mode;
    this._paths = allPaths(mode);
    this._suggestions = (options.suggestions ?? []).filter(Boolean);
    this._selected = options.current || this._suggestions[0] || '';
    this._query = options.query ?? '';
    this._onPick = options.onPick ?? null;
  }

  _filtered() {
    const words = this._query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return this._paths.filter(p => {
      const low = p.toLowerCase();
      return words.every(w => low.includes(w));
    });
  }

  _rowHtml(p) {
    const sel = p === this._selected ? ' selected' : '';
    return `<li class="ap-row${sel}" data-path="${escapeHtml(p)}">${escapeHtml(p.replace(/^(jb2a|psfx)\./, ''))}</li>`;
  }

  _resultsHtml() {
    const hits = this._filtered();
    if (!this._query.trim()) {
      return this._mode === 'sound'
        ? '<div class="ap-empty">Type to search, e.g. <em>fire</em>, <em>impacts</em>, <em>casting</em>.</div>'
        : '<div class="ap-empty">Type to search, e.g. <em>fire</em>, <em>necromancy loop</em>, <em>impact blue</em>.</div>';
    }
    if (!hits.length) return '<div class="ap-empty">No matches.</div>';
    const more = hits.length > MAX_RESULTS
      ? `<div class="ap-more">${hits.length - MAX_RESULTS} more — narrow the search</div>` : '';
    return `<ul class="ap-list">${hits.slice(0, MAX_RESULTS).map(p => this._rowHtml(p)).join('')}</ul>${more}`;
  }

  async _renderHTML() {
    const chips = this._suggestions.map(p => {
      const sel = p === this._selected ? ' selected' : '';
      return `<button type="button" class="ap-chip${sel}" data-path="${escapeHtml(p)}">${escapeHtml(p.replace(/^(jb2a|psfx)\./, ''))}</button>`;
    }).join('');
    return `
      <div class="ap-shell">
        <div class="ap-left">
          ${chips ? `<div class="ap-section-label">Suggested</div><div class="ap-chips">${chips}</div>` : ''}
          <input type="search" class="ap-search" placeholder="Search ${this._mode === 'sound' ? 'sounds' : 'animations'}…" value="${escapeHtml(this._query)}" />
          <div class="ap-results">${this._resultsHtml()}</div>
        </div>
        <div class="ap-right">
          <div class="ap-preview"></div>
          <div class="ap-selected-path"></div>
          <div class="ap-actions">
            <button type="button" class="ap-cancel">Cancel</button>
            <button type="button" class="ap-use"><i class="fas fa-check"></i> Use this</button>
          </div>
        </div>
      </div>`;
  }

  _showPreview(content, path) {
    const box = content.querySelector('.ap-preview');
    const label = content.querySelector('.ap-selected-path');
    if (label) label.textContent = path || '—';
    if (!box) return;
    if (this._mode === 'sound') {
      const url = path ? resolveSoundUrl(path) : null;
      box.innerHTML = url
        ? `<div class="ap-audio"><i class="fas fa-volume-up"></i><audio src="${escapeHtml(url)}" controls autoplay></audio></div>`
        : `<div class="ap-empty">${path ? 'No preview available' : 'Pick a sound'}</div>`;
      return;
    }
    const url = path ? previewUrl(path) : null;
    if (!url) {
      box.innerHTML = `<div class="ap-empty">${path ? 'No preview available' : 'Pick an animation'}</div>`;
      return;
    }
    box.innerHTML = `<video src="${escapeHtml(url)}" autoplay loop muted playsinline></video>`;
  }

  _select(content, path) {
    this._selected = path;
    content.querySelectorAll('[data-path]').forEach(el => {
      el.classList.toggle('selected', el.dataset.path === path);
    });
    this._showPreview(content, path);
  }

  _bindRows(content, root) {
    root?.querySelectorAll('[data-path]').forEach(el => {
      el.addEventListener('click', () => this._select(content, el.dataset.path));
      el.addEventListener('dblclick', () => this._use());
    });
  }

  async _use() {
    if (!this._selected) {
      ui.notifications.warn(`Pick ${this._mode === 'sound' ? 'a sound' : 'an animation'} first.`);
      return;
    }
    console.log(`[${MODULE_ID}] asset picked`, this._selected);
    this._onPick?.(this._selected);
    await this.close();
  }

  async _replaceHTML(html, content) {
    content.innerHTML = html;
    this._bindRows(content, content.querySelector('.ap-chips'));
    this._bindRows(content, content.querySelector('.ap-results'));
    this._showPreview(content, this._selected);

    const search = content.querySelector('.ap-search');
    let timer = null;
    search?.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        this._query = search.value;
        const results = content.querySelector('.ap-results');
        if (results) results.innerHTML = this._resultsHtml();
        this._bindRows(content, results);
      }, 120);
    });
    search?.focus();

    content.querySelector('.ap-cancel')?.addEventListener('click', () => this.close());
    content.querySelector('.ap-use')?.addEventListener('click', () => this._use());
  }
}

export function openAssetPicker(opts = {}) {
  if (!globalThis.Sequencer?.Database) {
    ui.notifications.error('Sequencer database not available.');
    return null;
  }
  return new AssetPicker(opts).render({ force: true });
}
