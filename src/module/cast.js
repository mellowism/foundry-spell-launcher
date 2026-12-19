import { MODULE_ID, getSpellLibrary } from './settings.js';
import { findSpellItem } from './auto-map.js';
import { playSpellSounds, distanceFt } from './sound.js';

const PERSIST_PREFIX = `${MODULE_ID}::`;

/** previewSpellTemplate's answer when the user cancelled the placement (right-click / Esc). */
const CANCELLED = Symbol('cancelled');

/**
 * Use dnd5e's built-in AbilityTemplate preview to let the user place a
 * rotating cone template (same UX as Automated Animations). Returns the
 * placed Region (v14) or MeasuredTemplate (v13) document; CANCELLED when the
 * user cancelled (v14); null when no area can be placed, so the caller falls
 * back to the crosshair.
 */
async function previewSpellTemplate(actor, spellName) {
  // Foundry v14 + dnd5e 6.x: Measured Templates are gone. dnd5e places
  // area-of-effect templates as Scene Regions via TemplatePlacement, which
  // awaits the user's placement and returns the created RegionDocument[].
  const TP = globalThis.dnd5e?.canvas?.TemplatePlacement;
  if (typeof TP?.fromActivity === 'function') {
    try {
      const item = findSpellItem(actor, spellName);
      const activity = findTemplateActivity(item);
      if (!activity) {
        console.warn(`[${MODULE_ID}] previewSpellTemplate: no activity with a template`, { actor: actor?.name, spellName });
        return null;
      }
      const regions = await withWholeSquareSnapping(() => TP.fromActivity(activity));
      const all = (Array.isArray(regions) ? regions : [regions]).filter(Boolean);
      const placed = all[0];
      if (!placed) {
        // Nothing placed: the user cancelled. Stop here; the crosshair is only for when no area can be placed at all.
        console.log(`[${MODULE_ID}] template placement cancelled`);
        return CANCELLED;
      }
      placedGroups.set(placed, all);
      console.log(`[${MODULE_ID}] template captured via TemplatePlacement`, { docIds: all.map(d => d?.id) });
      return placed;
    } catch (e) {
      console.error(`[${MODULE_ID}] TemplatePlacement failed`, e);
      return null;
    }
  }
  return previewSpellTemplateV13(actor, spellName);
}

/**
 * Whole-square origin for a template shape being placed, or null to leave
 * Foundry's default. Rectangles put their top-left corner on a grid
 * intersection; circles centre on an intersection when they are an even
 * number of squares across (Moonbeam, 10 ft) and on a square's centre when
 * odd. Cones, lines and emanations keep the default.
 */
function wholeSquareOrigin(shape, position) {
  const grid = canvas?.grid;
  const M = CONST.GRID_SNAPPING_MODES;
  if (!grid?.isSquare || !M) return null;
  if (shape?.type === 'rectangle') return grid.getSnappedPoint(position, { mode: M.VERTEX });
  if (shape?.type === 'circle' && Number.isFinite(shape.radius)) {
    const squares = Math.round((2 * shape.radius) / grid.size);
    return grid.getSnappedPoint(position, { mode: squares % 2 === 0 ? M.VERTEX : M.CENTER });
  }
  return null;
}

/**
 * Run `fn` (a dnd5e template placement) with whole-square snapping while
 * the area follows the cursor. Foundry's placement snaps to half squares
 * and highlights every square the area touches, so a 20 ft square placed
 * half a square off lights up 5×5 squares. Hooks Foundry's `onMove` option
 * of RegionLayer#placeRegions for the duration of the call; Shift still
 * places freely.
 */
async function withWholeSquareSnapping(fn) {
  const layer = canvas?.regions;
  if (typeof layer?.placeRegions !== 'function' || !canvas?.grid?.isSquare) return fn();
  const hadOwn = Object.prototype.hasOwnProperty.call(layer, 'placeRegions');
  const original = layer.placeRegions;
  layer.placeRegions = function (data, options = {}) {
    const innerOnMove = options.onMove;
    return original.call(this, data, {
      ...options,
      onMove: (ctx) => {
        if (innerOnMove?.(ctx) === false) return false;
        if (!ctx.snap) return undefined;
        const origin = wholeSquareOrigin(ctx.shape, ctx.position);
        if (!origin) return undefined;
        ctx.shape.move(origin, { snap: false });
        return false;
      }
    });
  };
  try {
    return await fn();
  } finally {
    if (hadOwn) layer.placeRegions = original;
    else delete layer.placeRegions;
  }
}

/** Placed template doc → every doc dnd5e created in the same placement. */
const placedGroups = new WeakMap();

/**
 * Remove the template(s) dnd5e placed for a cast, after `delayMs` so the
 * animation is visible first. Deletes through the scene (Region or
 * MeasuredTemplate), checks they are gone and tries once more if not;
 * failures are logged instead of being swallowed.
 */
function removePlacedTemplates(placed, delayMs) {
  const docs = placedGroups.get(placed) ?? [placed];
  const scene = placed?.parent ?? canvas?.scene;
  const byType = new Map();
  for (const d of docs) {
    if (!d?.id || !d.documentName) continue;
    if (!byType.has(d.documentName)) byType.set(d.documentName, []);
    byType.get(d.documentName).push(d.id);
  }
  const remaining = () => [...byType].flatMap(([type, ids]) =>
    ids.filter(id => scene?.getEmbeddedCollection?.(type)?.has(id)).map(id => [type, id]));
  const attempt = async (label) => {
    const left = remaining();
    if (!left.length) return true;
    for (const [type, ids] of byType) {
      const stillThere = ids.filter(id => left.some(([t, i]) => t === type && i === id));
      if (!stillThere.length) continue;
      try {
        await scene.deleteEmbeddedDocuments(type, stillThere);
      } catch (e) {
        console.warn(`[${MODULE_ID}] removing placed ${type} failed (${label})`, e);
      }
    }
    return remaining().length === 0;
  };
  setTimeout(async () => {
    if (await attempt('first try')) return;
    setTimeout(async () => {
      if (!(await attempt('retry'))) {
        console.warn(`[${MODULE_ID}] placed template still on the scene`, remaining());
      }
    }, 1000);
  }, delayMs);
}

/** Find the activity on a spell item that defines an area template. */
function findTemplateActivity(item) {
  const activities = item?.system?.activities;
  const list = activities?.contents
    ?? (activities instanceof Map ? [...activities.values()] : Object.values(activities ?? {}));
  return list?.find?.(a => a?.target?.template?.type) ?? null;
}

/**
 * Read origin, direction and length (pixels) from a placed template.
 * Handles both a v14 RegionDocument (shapes[0]: cone/line/circle/...) and a
 * v13 MeasuredTemplateDocument (x, y, direction, distance in grid units).
 */
function templateGeometry(doc) {
  const dims = canvas?.dimensions;
  const pixelsPerUnit = dims ? dims.size / dims.distance : 1;
  const shape = doc?.shapes?.[0];
  if (shape) {
    const lengthPx = shape.radius ?? shape.length ?? (15 * pixelsPerUnit);
    return {
      origin: { x: shape.x ?? 0, y: shape.y ?? 0 },
      direction: shape.rotation ?? 0,
      lengthPx
    };
  }
  return {
    origin: { x: doc?.x ?? 0, y: doc?.y ?? 0 },
    direction: doc?.direction ?? 0,
    lengthPx: (doc?.distance ?? 15) * pixelsPerUnit
  };
}

/**
 * Centre and pixel size of a placed area template (sphere, cube, cylinder,
 * square, ...). v14 Region shapes: circle/ellipse (x, y = centre, radius),
 * rectangle (x, y + width/height, anchorX/anchorY say which point x, y is),
 * polygon (flat points array). v13 MeasuredTemplate: circle = centre +
 * radius, rect = corner + diagonal.
 */
function areaGeometry(doc) {
  const dims = canvas?.dimensions;
  const ppu = dims ? dims.size / dims.distance : 1;
  const shape = doc?.shapes?.[0];
  if (shape) {
    if (Number.isFinite(shape.radius)) {
      return { center: { x: shape.x, y: shape.y }, width: shape.radius * 2, height: shape.radius * 2 };
    }
    if (Number.isFinite(shape.radiusX) && Number.isFinite(shape.radiusY)) {
      return { center: { x: shape.x, y: shape.y }, width: shape.radiusX * 2, height: shape.radiusY * 2 };
    }
    if (Number.isFinite(shape.width) && Number.isFinite(shape.height)) {
      const ax = shape.anchorX ?? 0;
      const ay = shape.anchorY ?? 0;
      return {
        center: { x: shape.x + shape.width * (0.5 - ax), y: shape.y + shape.height * (0.5 - ay) },
        width: shape.width,
        height: shape.height
      };
    }
    const pts = shape.points;
    if (Array.isArray(pts) && pts.length >= 4) {
      const xs = pts.filter((_, i) => i % 2 === 0);
      const ys = pts.filter((_, i) => i % 2 === 1);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      return { center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, width: maxX - minX, height: maxY - minY };
    }
  }
  // v13 MeasuredTemplate
  const t = doc?.t ?? doc?.shape?.type;
  const distPx = (doc?.distance ?? 5) * ppu;
  if (t === 'rect') {
    const side = distPx / Math.SQRT2;
    return { center: { x: (doc.x ?? 0) + side / 2, y: (doc.y ?? 0) + side / 2 }, width: side, height: side };
  }
  return { center: { x: doc?.x ?? 0, y: doc?.y ?? 0 }, width: distPx * 2, height: distPx * 2 };
}

/**
 * Pixel size of a spell's area from its item data, for the crosshair path
 * (no template placed). Radius shapes double; square/cube use the side.
 * Returns null when the spell defines no area.
 */
function areaSizeFromItem(item) {
  const tpl = findTemplateActivity(item)?.target?.template ?? item?.system?.target?.template;
  const size = Number(tpl?.size);
  if (!tpl?.type || !Number.isFinite(size) || size <= 0) return null;
  const dims = canvas?.dimensions;
  const ppu = dims ? dims.size / dims.distance : 1;
  const radial = ['sphere', 'cylinder', 'radius', 'circle', 'emanation'].includes(String(tpl.type));
  return size * ppu * (radial ? 2 : 1);
}

/**
 * Snap an area to whole grid squares on a square grid: the area's top-left
 * corner goes to the nearest grid intersection. For areas a whole number of
 * squares wide this puts even-sized areas (10 ft Moonbeam, 20 ft Entangle)
 * on an intersection and odd-sized ones on a square's centre. dnd5e's own
 * placement also allows half-square positions. Gridless and hex scenes are
 * left alone.
 */
export function snapAreaToGrid(center, width, height = width) {
  const grid = canvas?.dimensions?.size;
  const square = canvas?.grid?.type === CONST.GRID_TYPES.SQUARE;
  if (!grid || !square) return center;
  const snap = (v) => Math.round(v / grid) * grid;
  const left = snap(center.x - width / 2);
  const top = snap(center.y - height / 2);
  return { x: left + width / 2, y: top + height / 2 };
}

/**
 * Whether a marker/self spell stays on the map. Explicit per-spell setting
 * wins; otherwise follow the spell's duration (instantaneous = one-shot).
 * Without an item to read, markers persist and self-spells don't (the
 * pre-0.7 behaviour).
 */
function shouldPersist(spell, item) {
  if (typeof spell.persist === 'boolean') return spell.persist;
  const units = item?.system?.duration?.units;
  if (units) return units !== 'inst';
  return spell.kind === 'marker';
}

/**
 * Play a persistent, named effect at a location with an explicit pixel
 * size. The size is stored in the effect name so "Move" in the Effects
 * dialog can replay it elsewhere at the same size.
 */
export async function playPersistentAt(spellName, file, center, widthPx, heightPx = widthPx) {
  const w = Math.round(widthPx);
  const h = Math.round(heightPx);
  const seqName = `${PERSIST_PREFIX}${spellName}::${Math.round(center.x)},${Math.round(center.y)}::${w}x${h}`;
  await new Sequence()
    .effect()
      .name(seqName)
      .file(file)
      .atLocation(center)
      .size({ width: w, height: h })
      .persist()
    .play();
}

/** Foundry v13 / dnd5e 5.x path (AbilityTemplate + MeasuredTemplate). */
async function previewSpellTemplateV13(actor, spellName) {
  try {
    const AT =
      globalThis.dnd5e?.canvas?.AbilityTemplate
      ?? game?.dnd5e?.canvas?.AbilityTemplate
      ?? game?.system?.canvas?.AbilityTemplate
      ?? CONFIG?.DND5E?.canvas?.AbilityTemplate
      ?? null;

    // Deep diagnostic on the class itself — see exactly which factory
    // methods are available in this dnd5e version.
    const classMethods = AT
      ? Object.getOwnPropertyNames(AT).filter(n => typeof AT[n] === 'function')
      : [];
    console.log(`[${MODULE_ID}] AbilityTemplate class`, {
      resolved: !!AT,
      classMethods,
      hasFromItem: typeof AT?.fromItem === 'function',
      hasFromActivity: typeof AT?.fromActivity === 'function'
    });
    if (!AT) return null;

    const item = findSpellItem(actor, spellName);
    if (!item) {
      console.warn(`[${MODULE_ID}] previewSpellTemplate: item not found`, { actor: actor?.name, spellName });
      return null;
    }

    // dnd5e 5.x moved templates to the Activities system. A spell can have
    // multiple activities (cast, attack, save, ...) and the template is on
    // a specific activity. Find the activity with a template config.
    const activities = item.system?.activities;
    const activityList = activities?.contents
      ?? (activities instanceof Map ? [...activities.values()] : Object.values(activities ?? {}));
    const activityWithTemplate = activityList?.find?.(a => a?.target?.template?.type);
    console.log(`[${MODULE_ID}] item activities`, {
      hasActivities: !!activities,
      activityCount: activityList?.length,
      activityTypes: activityList?.map?.(a => a?.type),
      foundTemplateActivity: !!activityWithTemplate,
      templateType: activityWithTemplate?.target?.template?.type
    });

    let template = null;

    // Strategy 1: dnd5e 5.x — fromActivity
    if (!template && typeof AT.fromActivity === 'function' && activityWithTemplate) {
      try {
        template = AT.fromActivity(activityWithTemplate);
        console.log(`[${MODULE_ID}] fromActivity result`, { template: !!template });
      } catch (e) {
        console.warn(`[${MODULE_ID}] fromActivity threw`, e);
      }
    }

    // Strategy 2: legacy dnd5e 3.x/4.x — fromItem
    if (!template && typeof AT.fromItem === 'function') {
      try {
        template = AT.fromItem(item);
        console.log(`[${MODULE_ID}] fromItem result`, { template: !!template });
      } catch (e) {
        console.warn(`[${MODULE_ID}] fromItem threw`, e);
      }
    }

    if (!template) {
      console.warn(`[${MODULE_ID}] previewSpellTemplate: no factory produced a template`);
      return null;
    }

    // fromActivity may return a single instance OR an array (one activity can
    // spawn multiple templates). Normalize to an array.
    const templates = Array.isArray(template) ? template : [template];
    const tpl = templates[0];
    if (!tpl) return null;

    // Diagnostic — log methods/props on the template object so we can find
    // the V13/dnd5e5.x equivalent of drawPreview if it's been renamed.
    const ownMethods = Object.getOwnPropertyNames(tpl).filter(n => typeof tpl[n] === 'function');
    const protoMethods = Object.getOwnPropertyNames(Object.getPrototypeOf(tpl) ?? {})
      .filter(n => typeof tpl[n] === 'function');
    console.log(`[${MODULE_ID}] template instance`, {
      constructor: tpl?.constructor?.name,
      ownMethods,
      protoMethods,
      hasDrawPreview: typeof tpl.drawPreview === 'function',
      hasPlace: typeof tpl.place === 'function',
      hasActivate: typeof tpl.activate === 'function',
      hasDraw: typeof tpl.draw === 'function'
    });

    // Race three resolution sources:
    //   1. drawPreview()'s return value (some dnd5e versions return the doc)
    //   2. createMeasuredTemplate hook (V13 + some dnd5e versions)
    //   3. createRegion hook (V13 AoE spells routed to Regions)
    // Plus a 60s timeout fallback. First non-null wins, others are aborted.
    const placed = await new Promise((resolve) => {
      let resolved = false;
      const hookIds = [];
      const cleanup = () => {
        for (const { name, id } of hookIds) {
          try { Hooks.off(name, id); } catch (_) {}
        }
      };
      const finish = (doc, source) => {
        if (resolved) return;
        resolved = true;
        cleanup();
        clearTimeout(timer);
        console.log(`[${MODULE_ID}] template captured via ${source}`, { docId: doc?.id });
        resolve(doc);
      };
      const timer = setTimeout(() => {
        if (resolved) return;
        resolved = true;
        cleanup();
        console.log(`[${MODULE_ID}] template preview timed out (60s)`);
        resolve(null);
      }, 60_000);

      hookIds.push({ name: 'createMeasuredTemplate', id: Hooks.on('createMeasuredTemplate', (doc) => finish(doc, 'createMeasuredTemplate')) });
      hookIds.push({ name: 'createRegion',          id: Hooks.on('createRegion',          (doc) => finish(doc, 'createRegion')) });

      const fn = tpl.drawPreview ?? tpl.place ?? tpl.activate;
      if (typeof fn !== 'function') {
        resolved = true;
        cleanup();
        clearTimeout(timer);
        console.warn(`[${MODULE_ID}] template instance has no known preview method`);
        resolve(null);
        return;
      }

      // Race: drawPreview() may itself resolve to the placed doc
      Promise.resolve(fn.call(tpl)).then((result) => {
        if (resolved) return;
        if (result && (Array.isArray(result) ? result.length : true)) {
          const doc = Array.isArray(result) ? result[0] : result;
          finish(doc, 'drawPreview-return');
        } else {
          console.log(`[${MODULE_ID}] drawPreview resolved to ${result} — still awaiting hooks`);
        }
      }).catch((e) => {
        console.warn(`[${MODULE_ID}] preview method threw`, e);
      });
    });

    if (!placed) {
      console.log(`[${MODULE_ID}] no template was placed (cancelled or timeout)`);
      return null;
    }
    return placed;
  } catch (e) {
    console.error(`[${MODULE_ID}] previewSpellTemplate failed`, e);
    return null;
  }
}

function ensureSequencer() {
  if (typeof Sequencer === 'undefined' || !Sequencer?.Crosshair) {
    ui.notifications.error(game.i18n.localize('SPELL_LAUNCHER.Notifications.SequencerMissing'));
    return false;
  }
  return true;
}

/**
 * Cast a spell by name.
 *
 * @param {string} name — spell name (must exist in library)
 * @param {{ token?: Token }} [opts] — caster token. Falls back to controlled[0].
 */
export async function castSpell(name, opts = {}) {
  const lib = getSpellLibrary();
  const spell = lib[name];
  if (!spell) {
    ui.notifications.error(game.i18n.format('SPELL_LAUNCHER.Notifications.SpellNotFound', { name }));
    return;
  }
  if (!ensureSequencer()) return;

  const source = opts.token ?? canvas.tokens.controlled[0];
  // Marker spells can be cast without a caster (Moonbeam doesn't need source).
  // Self / melee / cone / range / teleport all need a caster.
  if (spell.kind !== 'marker' && !source) {
    ui.notifications.warn(game.i18n.localize('SPELL_LAUNCHER.Palette.SelectCaster'));
    return;
  }

  const item = findSpellItem(source?.actor, name);

  // Self-kind: animation on caster, no crosshair needed. Spells that last
  // (Armor of Agathys, Mirror Image) become an aura attached to the caster:
  // Sequencer moves attached effects with the token. Casting again on the
  // same caster removes the aura.
  if (spell.kind === 'self') {
    if (!shouldPersist(spell, item)) {
      playSpellSounds(name, spell, item);
      await new Sequence()
        .effect()
          .file(spell.file)
          .attachTo(source)
          .scaleToObject(1.5)
        .play();
      return;
    }
    const seqName = `${PERSIST_PREFIX}${name}::${source.id}`;
    if (Sequencer.EffectManager.getEffects({ name: seqName }).length) {
      await Sequencer.EffectManager.endEffects({ name: seqName });
      ui.notifications.info(game.i18n.format('SPELL_LAUNCHER.Notifications.MarkerRemoved', { name }));
      return;
    }
    playSpellSounds(name, spell, item);
    await new Sequence()
      .effect()
        .name(seqName)
        .file(spell.file)
        .attachTo(source)
        .scaleToObject(2)
        .belowTokens()
        .persist()
      .play();
    return;
  }

  // Area markers (Entangle, Moonbeam, Shatter): place dnd5e's own area
  // template so the size and shape match the spell, then fill it with the
  // animation. The template is removed afterwards; the animation marks the
  // area. Spells without an area (Hex, Hunter's Mark) use the crosshair.
  if (spell.kind === 'marker' && findTemplateActivity(item)) {
    const placed = await previewSpellTemplate(source?.actor, name);
    if (placed === CANCELLED) return;
    if (placed) {
      const geom = areaGeometry(placed);
      const { width, height } = geom;
      const center = snapAreaToGrid(geom.center, width, height);
      const rawShape = placed.shapes?.[0];
      console.log(`[${MODULE_ID}] area marker`, {
        file: spell.file, placedCenter: geom.center, center, width, height,
        shape: rawShape?.toObject?.() ?? rawShape
      });
      playSpellSounds(name, spell, item, { distance: distanceFt(source, center) });
      try {
        if (shouldPersist(spell, item)) {
          await playPersistentAt(name, spell.file, center, width, height);
        } else {
          await new Sequence()
            .effect()
              .file(spell.file)
              .atLocation(center)
              .size({ width, height })
            .play();
        }
      } catch (e) {
        console.error(`[${MODULE_ID}] area marker play() threw`, e);
      }
      removePlacedTemplates(placed, 300);
      return;
    }
    console.log(`[${MODULE_ID}] area marker: template unavailable, falling back to crosshair`);
  }

  // Cone-kind: use dnd5e's AbilityTemplate preview when available — gives
  // the AA-style rotatable cone-template UX. The animation then plays
  // anchored at the template's origin, stretched to the template's tip.
  // Falls back to crosshair + stretchTo if dnd5e API or spell item is
  // unavailable.
  if (spell.kind === 'cone') {
    const placed = await previewSpellTemplate(source?.actor, name);
    if (placed === CANCELLED) return;
    if (placed) {
      // Compute animation anchors from raw document fields. Passing the doc
      // directly to Sequencer's atLocation() can race the canvas placeable
      // object (it isn't rendered yet in the createMeasuredTemplate hook
      // frame). Raw x/y/direction always works.
      // Works for both a v14 Region and a v13 MeasuredTemplate.
      const { origin, direction, lengthPx } = templateGeometry(placed);
      const rad = direction * (Math.PI / 180);
      const tip = {
        x: origin.x + Math.cos(rad) * lengthPx,
        y: origin.y + Math.sin(rad) * lengthPx
      };
      console.log(`[${MODULE_ID}] cone animation`, {
        file: spell.file,
        docType: placed.documentName,
        origin, tip, lengthPx, direction
      });
      playSpellSounds(name, spell, item, { distance: lengthPx / ((canvas.dimensions.size / canvas.dimensions.distance) || 1) });
      try {
        await new Sequence()
          .effect()
            .file(spell.file)
            .atLocation(origin)
            .rotateTowards(tip)
            .size({ width: lengthPx, height: lengthPx })
          .play();
        console.log(`[${MODULE_ID}] cone animation play() completed`);
      } catch (e) {
        console.error(`[${MODULE_ID}] cone animation play() threw`, e);
      }
      // Brief delay so the animation is visible before the template vanishes.
      removePlacedTemplates(placed, 1500);
      return;
    }
    console.log(`[${MODULE_ID}] cone: template preview unavailable, falling back to crosshair`);
    // Fall through to crosshair-based fallback below
  }

  let crosshairResult;
  try {
    crosshairResult = await Sequencer.Crosshair.show({
      icon: { texture: 'icons/svg/target.svg' }
    });
  } catch (e) {
    console.error(`[${MODULE_ID}] Crosshair error`, e);
    return;
  }
  if (!crosshairResult) return;

  // Resolve crosshair-token if click landed on one
  const crosshairToken = crosshairResult?.id
    ? canvas.tokens.get(crosshairResult.id)
    : null;

  // Sounds for the crosshair paths. A marker cast on a token that already
  // carries it removes the marker instead, so stays silent.
  const removingMarker = spell.kind === 'marker' && crosshairToken
    && Sequencer.EffectManager.getEffects({ name: `${PERSIST_PREFIX}${name}::${crosshairToken.id}` }).length > 0;
  if (!removingMarker) {
    playSpellSounds(name, spell, item, { distance: distanceFt(source, crosshairToken ?? crosshairResult) });
  }

  switch (spell.kind) {
    case 'range':
      await new Sequence()
        .effect()
          .file(spell.file)
          .atLocation(source)
          .stretchTo(crosshairToken ?? crosshairResult)
        .play();
      return;

    case 'melee':
      // Touch / on-target spells (Cure Wounds, Shocking Grasp). Plays on the
      // target token if the crosshair hit one; falls back to the clicked
      // location otherwise. Uses attachTo so the effect follows the target
      // if it moves during play.
      if (crosshairToken) {
        await new Sequence()
          .effect()
            .file(spell.file)
            .attachTo(crosshairToken)
            .scaleToObject(1.5)
          .play();
      } else {
        await new Sequence()
          .effect()
            .file(spell.file)
            .atLocation(crosshairResult)
            .scaleToObject(1.5)
          .play();
      }
      return;

    case 'cone':
      // stretchTo gives an AA-template-like cone: the asset stretches from
      // caster to crosshair point. Length scales with click distance, which
      // matches the GM's intent (click far = long cone, click near = short).
      // Previous impl (atLocation + rotateTowards + scaleToObject(3)) used a
      // fixed scale rotated toward the click, which often looked like a
      // square/target rather than a directional cone.
      await new Sequence()
        .effect()
          .file(spell.file)
          .atLocation(source)
          .stretchTo(crosshairResult)
        .play();
      return;

    case 'marker': {
      // If crosshair hit a token, attach the marker to the token so it
      // follows when moved (Hunter's Mark on a fleeing enemy). Otherwise
      // anchor at the clicked location, sized to the spell's area if it has
      // one. Casting again on the same token removes the marker.
      const areaPx = crosshairToken ? null : areaSizeFromItem(item);
      const persist = shouldPersist(spell, item);
      if (!persist) {
        const seq = new Sequence().effect().file(spell.file);
        if (crosshairToken) seq.attachTo(crosshairToken).scaleToObject(1.5);
        else if (areaPx) seq.atLocation(snapAreaToGrid(crosshairResult, areaPx)).size(areaPx);
        else seq.atLocation(crosshairResult).scaleToObject(1.5);
        await seq.play();
        return;
      }
      if (!crosshairToken && areaPx) {
        await playPersistentAt(name, spell.file, snapAreaToGrid(crosshairResult, areaPx), areaPx);
        return;
      }
      const anchorId = crosshairToken?.id
        ?? `${Math.round(crosshairResult.x ?? 0)},${Math.round(crosshairResult.y ?? 0)}`;
      const seqName = `${PERSIST_PREFIX}${name}::${anchorId}`;
      const existing = Sequencer.EffectManager.getEffects({ name: seqName });
      if (existing.length) {
        await Sequencer.EffectManager.endEffects({ name: seqName });
        ui.notifications.info(game.i18n.format('SPELL_LAUNCHER.Notifications.MarkerRemoved', { name }));
        return;
      }
      const seq = new Sequence()
        .effect()
          .name(seqName)
          .file(spell.file)
          .scaleToObject(1.5)
          .persist();
      if (crosshairToken) {
        seq.attachTo(crosshairToken);
      } else {
        seq.atLocation(crosshairResult);
      }
      await seq.play();
      return;
    }

    case 'teleport': {
      // Play poof at source, poof at destination, then actually move the
      // caster token to the click point. Snap to grid so token aligns.
      await new Sequence()
        .effect()
          .file(spell.file)
          .atLocation(source)
          .scaleToObject(1.5)
        .effect()
          .file(spell.file)
          .atLocation(crosshairResult)
          .scaleToObject(1.5)
          .delay(150)
        .play();
      // Move token after animation starts. Snap to grid.
      try {
        const gridSize = canvas?.dimensions?.size ?? 100;
        const tw = source?.document?.width ?? 1;
        const th = source?.document?.height ?? 1;
        const offsetX = (tw * gridSize) / 2;
        const offsetY = (th * gridSize) / 2;
        // crosshairResult.x/y are the center coords; convert to top-left
        const targetX = Math.round((crosshairResult.x - offsetX) / gridSize) * gridSize;
        const targetY = Math.round((crosshairResult.y - offsetY) / gridSize) * gridSize;
        await source.document.update(
          { x: targetX, y: targetY },
          { animation: { duration: 0 } }
        );
      } catch (e) {
        console.warn(`[${MODULE_ID}] teleport: token move failed`, e);
      }
      return;
    }

    default:
      console.warn(`[${MODULE_ID}] Unknown spell kind: ${spell.kind}`);
  }
}
