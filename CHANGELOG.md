# Changelog

All notable changes to Mellow Spell Launcher (until 0.8.4: Foundry Spell Launcher) are documented here.

## [0.9.2] — 2026-12-19

### Fixed
- Cancelling an area while you aim it (right-click or Esc on a cone or an area spell) now cancels the cast. Before, Sequencer's old crosshair came up instead, and it filled the console with Foundry v14 deprecation warnings.

## [0.9.1] — 2026-12-16

### Added
- The GM gets a message at start-up when neither JB2A (free) nor JB2A Patreon is active, since no animation can play without one of them.

### Changed
- README rewritten for a first-time user: requirements (JB2A in practice), how to cast, mapping, lasting effects.

## [0.9.0] — 2026-12-16

### Changed — new name: Mellow Spell Launcher
The module is now **Mellow Spell Launcher**, id `mellow-spell-launcher`, repo `github.com/mellowism/mellow-spell-launcher`. Foundry sees it as a new module:
1. Uninstall *Foundry Spell Launcher*.
2. Install from `https://raw.githubusercontent.com/mellowism/mellow-spell-launcher/main/module.json` and enable it in the world.

On the first load the GM's client copies the old **spell library** (hand-saved mappings included) and the **sounds** setting over. Lasting effects cast with the old version still show in **Effects** and can be removed there. For other modules: `game.modules.get("mellow-spell-launcher").api.openPalette(...)`.

## [0.8.4] — 2026-12-16

### Changed — ready to share
Manifest: Spell Launcher is declared for the **dnd5e** system (5.0+), since it reads dnd5e activities and spell data. **PSFX** (sounds) is now listed as recommended next to JB2A; Sequencer stays required.

## [0.8.3] — 2026-12-16

### Added — API for other modules
`game.modules.get("foundry-spell-launcher").api.openPalette(token, position?)` opens (or closes) the spell palette for a token. foundry-table-mode's token menu uses it for its **Spells** entry, since that menu replaces the token HUD where the palette button lives.

## [0.8.2] — 2026-12-15

### Fixed — Area placement snaps to whole squares while you place it

Foundry's region placement (used by dnd5e 6 for spell areas) snaps to half squares and highlights every square the area touches, so a 20 ft Entangle held half a square off lit up 5×5 squares during placement. While a spell area is being placed, the launcher now hooks the placement's `onMove` and snaps to whole squares: squares and cubes put their corner on a grid intersection; circles centre on an intersection when an even number of squares across (Moonbeam) and on a square's centre when odd. Cones, lines and emanations are unchanged. Hold Shift to place freely. Square grids only.

0.8.1's template-removal change addressed a different symptom (the area was in fact always removed); it is kept as a harmless hardening.

## [0.8.1] — 2026-12-15

### Fixed — Placed area templates are removed

After an area spell was placed, dnd5e's highlighted area stayed on the scene at its unsnapped position, next to the grid-snapped animation (Entangle placed between squares showed the pink area half a square off the vines). The removal was an un-awaited `delete()` inside a `try`, so any failure was silent, and only the first of the placed documents was targeted. Now every document from the placement is deleted through the scene, the result is checked, it is retried once after a second, and failures are logged. Applies to cones too.

## [0.8.0] — 2026-12-15

### Added — Spell sounds (PSFX)

Spells now play sounds from PSFX (Peri's Sound Effects) when it is installed. Like animations: a PSFX sound named after the spell if there is one (Eldritch Blast, Mind Sliver, Fire Bolt, Moonbeam, Shield, ...), otherwise a generic cast sound per kind plus an impact sound per damage type ~0.45 s later. Range sounds pick the distance variant that matches the cast distance; variant groups pick at random and skip "outro" parts. Sounds request Foundry's interface channel where Sequencer supports it.

Per spell, the configure dialog has a **Sound** field: empty = automatic, `none` = silent, or a PSFX path — with **Choose…** opening the picker in sound mode (search + audio preview). A world setting **Spell sounds** turns all sounds off.

### Changed — Auras look like auras

Lasting self-spells now get aura assets where JB2A Free has them (Armor of Agathys → orbiting ice ring; nature/metal rings, fire/eldritch shields, energy field otherwise), drawn **below** the token at 2× token size so the figure stays visible.

### Changed — Automatic mappings are refreshed

Mappings made by auto-map (name match or generic guess) are re-detected each time the palette opens, so improvements like the aura table reach existing worlds. Mappings saved by hand in the configure dialog are never touched.

## [0.7.1] — 2026-12-15

### Fixed — Area spells snap to whole grid squares

dnd5e's template placement also allows half-square positions, so a 20 ft Entangle could cover half squares. On square grids, area animations now snap their top-left corner to the nearest grid intersection (even-sized areas sit on an intersection, odd-sized ones on a square's centre). Applies to placed areas, the crosshair fallback and Move. Gridless and hex scenes are unchanged.

## [0.7.0] — 2026-12-15

### Fixed — Area spells fill their real area

Marker spells were scaled to the crosshair (one grid square), so Entangle's 20 ft square showed as ~5 ft. Marker spells with an area now use dnd5e's own template placement (same as cones): place the area at its true size and shape, the animation fills it, the template is removed. Without a placeable template the crosshair path sizes the effect from the spell's area data. Spells without an area (Hex, Hunter's Mark) still use the crosshair and attach to a token.

### Changed — Persistence follows the spell's duration

Whether a marker stays on the map now follows the spell's duration: instantaneous spells (Shatter) play once, lasting ones (Entangle, Moonbeam) stay. Override per spell in the configure dialog ("Stays on the map": Auto / Yes / No).

### Added — Auras that follow the caster

Self-spells that last (Armor of Agathys, Mirror Image) now stay as an aura attached to the caster and move with the token. Casting again on the same caster removes it; it also shows under Effects.

### Added — Move persistent effects

The Effects dialog has a Move button for effects placed on the map (Moonbeam): pick a new spot with the crosshair and the effect is replayed there at the same size. Effects attached to a token follow the token and have no Move button. Token-attached effects are now labelled with the token's name.

### Changed — Palette search

The "All N spells mapped" line is replaced by a search field: matching spells glow, the rest fade. Enter casts when exactly one spell matches; Escape clears, then leaves the field. Only an "N unmapped" note remains when something is unmapped.

## [0.6.0] — 2026-12-15

### Added — Generic fallback animations

JB2A Free only ships assets named after a few dozen spells, so name-matching left most spells unmapped (15 of 19 on Balbor). Auto-map now falls back to a generic asset when no spell-named asset exists, picked from the spell's element (damage type, or healing) and then its school, per kind: e.g. fire → fire bolt / fire impact / flames loop, psychic → pink energy strands / fear marker, illusion → purple rune circle. All fallback paths were checked against the JB2A Free 0.9.5 database and are re-checked at runtime, so a missing asset leaves the spell unmapped instead of broken. JB2A Patreon uses the same `jb2a.*` paths, so name-matching simply hits more often there.

Fallback-mapped spells show an amber border and a "≈" badge in the palette; the header counts them. Right-click to replace a guess. Spells you configured by hand are never touched.

### Added — Animation picker

The configure dialog's "Open Sequencer DB Viewer" button is replaced by **Choose…**: a search over the Sequencer database (space-separated words, all must match — "fire cone", "necromancy loop") with a looping video preview. Suggestions for the spell (current, name match, fallbacks) are shown as chips at the top. Double-click or "Use this" fills the asset path.

## [0.5.0] — 2026-12-12

### Changed — Foundry v14 + dnd5e 6.x support

Measured Templates are gone in v14; dnd5e 6.x places area templates as Scene Regions via `dnd5e.canvas.TemplatePlacement.fromActivity()`. The cone path now uses that API when available and reads the placed Region's `shapes[0]` (x, y, radius in px, rotation in degrees). The v13 `AbilityTemplate` path is kept as a fallback. Compatibility: minimum 13, verified 14.

## [0.4.9] — 2026-05-14

### Fixed — Cone animation uses raw template document coordinates

v0.4.8 captured the placed template via hook successfully but no animation played. Root cause: passing the MeasuredTemplate document to Sequencer's `atLocation()` raced the canvas placeable — in the `createMeasuredTemplate` hook frame, the document exists but its `.object` (PIXI placeable) hasn't been added to the canvas yet. Sequencer couldn't resolve a position from a docless-placeable doc.

**Fix:** compute the cone origin + tip in pixel coordinates directly from `placed.x`, `placed.y`, `placed.direction`, `placed.distance`. No reliance on the placeable object. Cone direction trig is canonical (cos/sin of direction in radians).

Added try/catch + logging around the Sequencer call so future failures are visible (`cone animation play() threw`).

Template deletion is now delayed by 1500ms so the animation is visible before the template vanishes — previously the delete fired immediately after `play()` returned (which is when the animation STARTS, not finishes).

## [0.4.8] — 2026-05-14

### Fixed — Template placement: race three resolution sources

v0.4.7 only listened to the `createMeasuredTemplate` hook, but on Carl's install neither the hook nor `drawPreview()`'s return value resolved after placement — so the promise hung until the 60s timeout.

v0.4.8 races three sources, first non-null wins:

1. **`drawPreview()` return value** — some dnd5e versions resolve directly to the placed document
2. **`createMeasuredTemplate` hook** — V13 + some dnd5e versions
3. **`createRegion` hook** — V13 routes some AoE spells through Region documents instead of MeasuredTemplate (Automated Animations explicitly hooks createRegion for this reason)

All three are wired with cleanup so the unused listeners don't leak. Each resolution path logs which source captured the placement.

## [0.4.7] — 2026-05-14

### Fixed — Template placement captured via createMeasuredTemplate hook

v0.4.6 successfully spawned the preview but `drawPreview()` returned a falsy value after the user clicked to place, so the module thought placement was cancelled and skipped the animation. The placed template just sat on canvas with no follow-up.

Root cause: in Foundry V13 + dnd5e 5.x, the preview methods don't reliably return the placed document — they kick off interactive UI and may resolve before placement OR resolve to null even on success. **Automated Animations works around this by hooking `createRegion` / `createMeasuredTemplate` to catch placements**, not by trusting return values.

v0.4.7 adopts that pattern: kicks off the preview, then awaits the next `createMeasuredTemplate` hook fire (with a 60s timeout for cancel). When the user places the template, the hook fires with the new document → animation triggers immediately.

## [0.4.6] — 2026-05-14

### Fixed — Template preview tries multiple V13 method names

v0.4.5 confirmed `AbilityTemplate.fromActivity` works in dnd5e 5.x and returns a template object — but the object lacks `drawPreview()`. That method was renamed/replaced in V13. v0.4.6 tries `drawPreview()`, then `place()`, then `activate()` in sequence.

Also normalizes `fromActivity`'s return value: it can be a single instance or an array (one activity can spawn multiple templates). Picks the first.

### Added — Template instance diagnostic log

Logs `constructor.name`, all own methods, and all prototype methods of the template object returned by the factory. Lets us see exactly which API the current dnd5e+Foundry version exposes.

## [0.4.5] — 2026-05-14

### Fixed — Template preview tries dnd5e 5.x Activities model

v0.4.4 only called `AbilityTemplate.fromItem(item)` which is the dnd5e 3.x/4.x API. dnd5e 5.x moved spell templates to the Activities system — each spell has an `activities` collection, and templates live on activities (not on the item directly). `fromItem` may return null on 5.x.

**v0.4.5 tries both:**
1. **First:** `AbilityTemplate.fromActivity(activity)` — picks the spell's first activity with a `template.type` defined (dnd5e 5.x path)
2. **Fallback:** `AbilityTemplate.fromItem(item)` — legacy path

Adds deep diagnostic logging — `[foundry-spell-launcher] AbilityTemplate class` lists every method on the class, plus `[foundry-spell-launcher] item activities` shows the activity structure on the spell. Together these reveal exactly which API is needed.

## [0.4.4] — 2026-05-14

### Fixed — Cone uses AA's verified rendering approach (atLocation + rotateTowards + size)

Read the theripper93/autoanimations V13 source — `src/animation-functions/standard-sequences/templateAnimation.js` lines 63–90 show AA's actual cone rendering: `atLocation(template) + rotateTowards(template) + .size({ width, height })` with explicit pixel sizes (`distance × distancePixels`). Not `stretchTo`. My v0.4.3 used stretchTo which deformed cone assets along a line.

v0.4.4 now copies AA's exact approach.

Also: AbilityTemplate lookup now tries 4 possible global paths (`globalThis.dnd5e.canvas`, `game.dnd5e.canvas`, `game.system.canvas`, `CONFIG.DND5E.canvas`) instead of just one. Logs which one resolves.

### Reverted — Hunter's Mark and Bless from v0.4.3's `self` mapping

AA research (jb2a-free-database.js lines 1933–2032, staticAnimation.js) confirms:

- **Hunter's Mark** in AA's canonical Autorec preset is `playOn: target` — anchors to the **quarry**, not the caster. Carl's observation of caster-pulse was from his local Autorec config (playOn: source) or a cast with no target selected. **Reverted to `marker`** (target-anchored persistent rune).
- **Bless** is `static` type, target-anchored typically. **Reverted to `melee`** for the canonical "burst on each ally" visual.

### Improved — KIND_KEYWORDS recognize JB2A's non-dot-wrapped descriptors

JB2A naming isn't consistent — variants are sometimes `.loop.` (with dots), sometimes `eyeloop` (concatenated). v0.4.3 only matched `.loop.` so Hunter's Mark's `pulse` variant got picked over the loop variant when names didn't follow the dot convention. v0.4.4 uses bare `loop` keyword in marker/melee/self preferences.

### Added — Diagnostic: list ALL candidates per findJB2APath call

`[foundry-spell-launcher] findJB2APath candidates { spell, kind, candidates: [...] }` logs every JB2A path matching the spell name before block/preference filtering. Pair this with the existing "chosen" log to see why a particular variant was picked. Helps debug "wrong asset variant" issues without code spelunking.

## [0.4.3] — 2026-05-14

### Added — Cone uses dnd5e AbilityTemplate preview (AA-style cone)

The `cone` kind now uses dnd5e's built-in `AbilityTemplate.fromItem()` API to render the rotatable cone-template preview that Automated Animations users will recognize: red triangular template with the configured spell distance ("15 ft" for Burning Hands), mouse-rotated, click to lock direction.

Once the user confirms placement, the spell-launcher plays the JB2A animation anchored at the template's origin, stretched to the template's tip (computed from `direction` + `distance` in canvas pixels). Template is auto-deleted after animation triggers.

Falls back to the crosshair-based flow if `dnd5e.canvas.AbilityTemplate` is unavailable or the spell item isn't on the actor.

**Pairs with foundry-table-mode v0.15.x** which hides MeasuredTemplates on the VTT client — the template is GM-side only during placement, animation plays on both sides.

### Changed — Hunter's Mark and Bless are now `self` kind

Reverting v0.4.2's choice. After comparison testing against Automated Animations, both spells in AA pulse / radiate on the **caster** rather than between caster and target:

- Hunter's Mark in AA pulses on the ranger (representing her tracking ability)
- Bless in AA radiates from the cleric (representing the blessing's source)

Matching that convention. Hunter's Mark previously `marker`, Bless previously `melee` — both now `self`.

Hex / Hexblade's Curse / Bestow Curse / Faerie Fire / Bane remain `marker` (they're visually about marking the target, not radiating from the caster).

## [0.4.2] — 2026-05-14

### Added — Expanded NAME_KIND_OVERRIDES (buffs, heals, debuffs)

Bless / Hunter's Mark / Aid / Cure Wounds / Mage Armor / Shield / etc. all default to `range` from raw dnd5e metadata (creature target, ranged), even though visually they belong as marker / melee / self. Hard-coding common spell names by visual intent:

- **marker** (persistent rune on target): Hunter's Mark, Hex, Hexblade's Curse, Bestow Curse, Faerie Fire, Bane + the previous Moonbeam/Spiritual Weapon/Entangle/Hunger of Hadar/Cloud of Daggers/Flaming Sphere set
- **melee** (one-shot on-target burst): Bless, Cure Wounds, Healing Word, Mass Cure Wounds, Mass Healing Word, Lesser Restoration, Aid, Shield of Faith
- **self** (on caster, no crosshair): Mage Armor, Shield, Armor of Agathys, Mirror Image, Blur, Stoneskin, Haste, False Life, Spirit Guardians, Holy Aura, Sanctuary, Death Ward

These are 5e-conventional and reusable across campaigns. Custom homebrew can still be overridden via the configure dialog.

### Fixed — `.intro.` now blocked from range paths

`Bless` (kind: range pre-v0.4.2, now melee) picked `jb2a.bless.200px.intro.yellow` because the range block list didn't exclude `.intro.`. Range projectile shouldn't be the intro phase of a layered effect. Added `.intro.` to range's block list as well.

## [0.4.1] — 2026-05-14

### Fixed — Asset selection now blocks directional variants for static kinds

Root cause for "Hunter's Mark / Bless / Spiritual Weapon render between caster and target": auto-map's keyword preference matched the **directional** JB2A variant (intro/projectile/cast phases) rather than the **static** variant (loop/target phases).

JB2A typically ships multiple phases per spell, e.g.:
- `jb2a.bless.400px.intro.bluegold` (directional intro)
- `jb2a.bless.400px.loop.bluegold` (static overlay) ← what we want
- `jb2a.bless.400px.outro.bluegold` (fadeout)

**Added `KIND_BLOCK` per kind:** marker / melee / self / cone / range / teleport each have a list of substrings that should NOT appear in chosen paths. Block filtering runs before keyword preference. Falls back to unblocked pool if all candidates are blocked.

**Improved `KIND_KEYWORDS`:** more precise patterns — markers prefer `.loop.`, melee prefers `.target.` and `400px`, etc.

### Added — Name-based kind overrides

Some spells have visual conventions that don't follow dnd5e metadata cleanly. Hard-coded overrides in `NAME_KIND_OVERRIDES`:

| Spell name | Forced kind |
|---|---|
| Misty Step, Dimension Door, Thunder Step, Word of Recall, Blink | teleport |
| Moonbeam, Spike Growth, Darkness, Fog Cloud, Wall of Fire, Entangle, Hunger of Hadar | marker |
| Spirit Guardians | self |
| Spiritual Weapon | marker |

Misty Step previously auto-detected as `self` (because dnd5e marks it as self-target). Now correctly snaps to `teleport`.

### Added — findJB2APath logs chosen path

`[foundry-spell-launcher] findJB2APath { spell, kind, chosen, candidatesCount, poolCount }` logs to console on every auto-map. Lets you diagnose mismatches without code spelunking — paste the log if a spell still picks the wrong asset.

## [0.4.0] — 2026-05-14

### Added — Two new kinds: `melee` and `self`

**`melee`** — touch / on-target spells. Animation plays attached to the clicked target token (so it follows if the token moves). Examples: Cure Wounds, Shocking Grasp, Inflict Wounds, weapon-as-spell touch attacks. If the click lands on empty canvas, falls back to that location.

**`self`** — buff spells that animate on the caster. **No crosshair shown** — the spell fires immediately on the controlled token. Examples: Bless, Mage Armor, Shield, Armor of Agathys.

`inferKindFromSpell` updated:
- `range.units === 'touch'` → `melee`
- `target.affects.type === 'self'` OR `range.units === 'self'` → `self`

`KIND_KEYWORDS` extended so auto-map prefers melee-flavored paths (`touch`, `strike`, `cure_wounds`, `healing.generic`) for melee kind, and self-flavored paths (`bless`, `mage_armor`, `shield_spell`) for self kind.

### Fixed — Marker now attaches to clicked tokens

Previously `marker` placed effects at the raw `x,y` of the crosshair click — even when the click landed on a token. Hunter's Mark on a moving enemy stayed at the original square instead of following.

**Fix:** when the crosshair hit a token, marker now uses `attachTo(token)` instead of `atLocation(x,y)`. The rune follows the token. Location-anchored placements (Moonbeam, Entangle on empty squares) still use `atLocation`.

### Fixed — Teleport actually moves the caster

Previously `teleport` played two poofs (at source + destination) but did not move the caster token. Now after the animation starts, the caster token's position is updated to the click point (grid-snapped).

### Fixed — Range now strictly between source and target token

When the crosshair hit a token, `range` (stretch) now uses the token as the destination explicitly. This corrects edge cases where the click coordinates were inside the token but the stretch terminated short.

### Reference — kind selection logic

| Kind | Target | Animation behaviour | dnd5e auto-detect signal |
|------|--------|---------------------|--------------------------|
| range | projectile to a point/token | stretches caster→click | creature target, ranged |
| cone | directional fan | stretches caster→click | template.type = cone |
| melee | on target | attached to clicked token | range.units = touch |
| self | on caster | no crosshair, plays on caster | target = self |
| marker | persistent on target/location | attached to token if hit, else at point | sphere/cube/radius template |
| teleport | move caster | poof+poof + actual token move | (configured manually) |

## [0.3.4] — 2026-05-14

### Changed — Cone uses stretchTo (AA-like directional cone)

The `cone` kind handler previously used `atLocation(source) + rotateTowards(click) + scaleToObject(3)` — a fixed-scale rotation. For JB2A assets where the natural shape isn't strongly directional, this rendered as a square/target rather than a cone.

**New behaviour:** `cone` uses `atLocation(source).stretchTo(crosshairResult)`. The asset stretches from the caster to the click point, giving:
- Directional shape (forces alignment along the caster→click axis)
- Length scales with click distance (click far = long cone, click near = short)
- Same Sequencer call as `range` — the difference between kinds is now the JB2A asset choice, not the call

This matches the Automated Animations template-flow feel without requiring a Foundry MeasuredTemplate preview step. Click distance becomes the visual length control.

Future v0.4 may add a true template-preview cone flow if Carl wants the rotating-preview-then-confirm UX from AA.

## [0.3.3] — 2026-05-14

### Fixed — inferKindFromSpell reads dnd5e 5.x schema

dnd5e 5.x relocated the spell AoE-shape from `system.target.type` to `system.target.template.type`. The "affects" sub-object holds creature/enemy/ally targeting. v0.3.2 still read the legacy path, so Burning Hands (and other AoE spells) auto-detected as `range` instead of `cone`.

**Fix:** read both `system.target.template.type` (new) and `system.target.type` (legacy), preferring template. Same for `affects.type`. Added `circle`, `object`, `space`, `wall` to the recognized type set.

Added a `[foundry-spell-launcher] inferKind` console log per call so future schema shifts are visible without code spelunking.

### Added — Save-mapping diagnostic log

Saving a mapping now logs `[foundry-spell-launcher] saving mapping { spell, kind, file }` so users can verify the dropdown value is actually being captured (a v0.3.2 user reported the dropdown change wasn't sticking — log will confirm whether it's a read issue or a render issue).

Save notification also now includes the kind: `Saved Burning Hands as kind=cone`.

## [0.3.2] — 2026-05-14

### Removed — "Auto-map" header button

Auto-map runs silently on every palette open (v0.3.1). The explicit button is redundant. Header now only shows stats + an "Effects" button. Stats hint now nudges the user toward right-click to configure when there are unmapped spells.

### Changed — Per-effect removal via Manage dialog

The previous "Clear effects" button cleared ALL persistent spell effects at once. v0.3.2 replaces it with an "Effects" button that opens a manage dialog listing each active persistent effect with its own `×` remove button. A "Clear all (N)" button at the bottom is still available for bulk action.

The dialog parses each effect's Sequencer name (`foundry-spell-launcher::SpellName::locationId`) so you see which spell + where without having to identify by canvas position.

### Improved — Kind-aware JB2A path selection (cone fix)

Auto-map's `findJB2APath` now takes a `kindHint` argument. Each kind has a set of keywords that JB2A path components tend to contain (cone: `cone`, `fire_cone`; range: `projectile`, `ray`, `bolt`; marker: `rune`, `circle`, `persistent`, `loop`; teleport: `portal`, `poof`). When multiple paths match a spell name, the auto-mapper prefers the one whose path contains a kind-appropriate keyword.

**Fix:** Burning Hands (kind: cone) should now select a path containing `cone` rather than a generic target-style asset. Same logic applies to other spells where JB2A offers multiple shapes.

If you have a wrong auto-map from a previous version: right-click the spell → Auto-detect → it'll pick the kind-appropriate variant.

## [0.3.1] — 2026-05-14

### Added — Auto-map on palette open (no button needed)

Auto-map now runs silently every time the palette opens. Library mappings are added in the background for any of the actor's spells that don't yet have one. Idempotent — existing mappings are never touched. The "Auto-map" button stays as an explicit re-run option.

**Risk discussion:** If a user explicitly removes a mapping via the configure dialog, re-opening the palette will re-add it. This is an edge case — for now we accept it. v0.4+ may track a "deliberately unmapped" set if it becomes annoying.

### Added — Right-click any spell to edit mapping

Right-click on a spell icon (mapped or unmapped) → opens the configure dialog directly. Left-click on mapped still casts. Lets you fix wrong auto-mappings without a roundabout flow.

### Added — Clear effects button

Palette header now has a "Clear effects" (broom icon, red-ish) button that ends ALL persistent Sequencer effects spawned by this module on the current scene. Useful for stuck Moonbeams, Hunter's Mark runes, Entangle vines, etc. that you can't easily click-to-remove.

The clear targets only effects whose Sequencer name starts with `foundry-spell-launcher::` — does not touch effects from other modules (Sequencer, JB2A, Automated Animations, ...).

## [0.3.0] — 2026-05-14

### Added — Auto-map (Sequencer DB + dnd5e metadata)

Major UX win. Two new auto-detection paths so you (almost) never need to manually configure spells.

**Palette header — "Auto-map all" button** appears whenever any spell on the actor is unmapped. Click it and the module:
1. Reads each unmapped spell's dnd5e metadata (target type, range, units)
2. Picks a Kind (range / cone / marker / teleport) from the metadata
3. Searches `Sequencer.Database.publicFlattenedEntries` for a JB2A path matching the spell name (`jb2a.{snake_case_name}.*`, shortest match wins)
4. Saves the mapping if a path is found; skips spells with no JB2A asset
5. Re-renders the palette so every successfully-matched spell is now clickable

Notification reports counts: `Auto-mapped N spell(s). M skipped (no JB2A asset found)`. Console log lists the skipped names so you know what to manually configure.

**Configure dialog — "Auto-detect from spell metadata + JB2A" button** appears when the dialog is opened with an actor context. One click pre-fills both Kind and Asset path. You can then edit either before saving.

### Added — `auto-map.js` module

New file exporting `inferKindFromSpell(item)`, `findJB2APath(name)`, `findSpellItem(actor, name)`, and `autoMapActorSpells(actor)`. Public API so other modules / macros can reuse the same logic.

### Changed — Configure dialog accepts `actor` option

Passed end-to-end from the palette button click so the dialog can run auto-detect for the right actor's spell list.

### Notes

The auto-mapper uses the `publicFlattenedEntries` getter on `Sequencer.Database`, which exists in current Sequencer versions. If your Sequencer is older and the getter is missing, auto-map gracefully reports zero matches and you can still configure manually.

## [0.2.2] — 2026-05-14

### Fixed — CSS cache hell (versioned stylesheet filename)

v0.2.0 + v0.2.1 shipped new CSS but the file path stayed `src/styles/spell-launcher.css` between releases. Browser/HTTP/Electron caches happily served the old CSS, so the new `.unmapped`-styling and forced grid-width never reached the client even after Foundry reload. JS works (versioned bundle filename) but CSS didn't get the same treatment.

**Fix:** `sync-manifest.mjs` now copies `src/styles/spell-launcher.css` to `dist/spell-launcher-v{version}.css` on every build and updates `module.json` `styles` accordingly. Same pattern as the JS bundle — unique URL per release, no cache layer can serve stale.

This is the second time the same lesson has bitten us; the `foundry-table-mode` learnings document this for JS only — the same versioning needs to apply to CSS when stylesheet content changes meaningfully between releases.

## [0.2.1] — 2026-05-14

### Fixed — Visual gaps in v0.2.0 palette

Three CSS/layout issues from v0.2.0 prod test:

- **Vertical-list layout (1 column):** window `position.width: 'auto'` collapsed below 8-column grid threshold. Forced `width: 380` to guarantee 8×36px columns + gaps fit. Grid CSS rules tagged `!important` to defeat any Foundry-side overrides.
- **Unmapped spells not visibly grayed:** stronger styling — `opacity: 0.55 !important` on the button itself, `grayscale(1)` on the image, dashed border in `#555`, and a bright orange `+` badge in the corner. Hover lights it up to almost-full color. Unmistakable.
- **Mapped spells now have a soft green border** (`#4a5`) so the visual distinction between mapped/unmapped is obvious even before hover.

### Added — Diagnostic log on palette render

`[foundry-spell-launcher] palette render` logs library keys, actor, total spell count, and mapped count on every open. If mapped count is 0 when it shouldn't be, the cause is now visible without code inspection.

## [0.2.0] — 2026-05-14

### Added — Show all spells + inline configure dialog (zero-JSON)

The palette now shows **all** of the selected actor's spells, not only those mapped in the library. Spells without a library mapping render **grayed out** with a small `+` overlay indicating they can be configured.

**Click an unmapped spell** → an inline configure dialog opens:
- Spell name (read-only, prefilled)
- Kind dropdown: range / cone / marker / teleport (with one-line semantics per kind)
- Asset path text input with **"Open Sequencer DB Viewer"** button — opens Sequencer's built-in asset browser
- Save / Cancel / Remove

After save, the palette re-renders and the spell is now clickable. No JSON editing required.

### Added — Pact-aware spell grouping (Warlocks)

Warlock pact spells are now grouped under "**Pact Magic — Nth Level**" using the actor's pact slot level (matches the dnd5e character sheet display), instead of base spell level. Non-warlock spells still group by `system.level`.

### Changed — dnd5e 5.1+ API

Migrated `system.preparation.mode` → `system.method` and `system.preparation.prepared` → `system.prepared` via a small `dnd5e-compat.js` shim. Removes the deprecation warning that fired on every palette open.

### Changed — Default library trimmed

Default library now ships with only **Fire Bolt** and **Eldritch Blast** — the two paths I have verified work in JB2A Free. The previous defaults (Burning Hands / Hunter's Mark / Misty Step) shipped with wrong paths that 404'd; pulled until verified. Add more spells via the configure dialog.

### Added — Settings helpers

`setSpellMapping(name, mapping)` and `removeSpellMapping(name)` exported from settings module — used by the configure dialog to mutate the library without exposing JSON to users.

## [0.1.5] — 2026-05-14

### Fixed — Palette frame is back (frame: false was the silent-fail cause)

v0.1.4 reverted to `window.frame: false` for "borderless popup" aesthetics. In V13 + dnd5e 5.x, ApplicationV2 with `frame: false` + `width: 'auto'` rendered to a detached or zero-size state — no visible palette. v0.1.3 had worked because `frame: true` gave the window a managed-size frame; reverting the frame ALSO reverted the rendering.

Lesson committed: in this ecosystem, frameless ApplicationV2 popups aren't viable without explicit pixel-sized position config. Title-bar frame is the working pattern.

**Title is now actor-aware:** `Spells — Balbor Darkmore` etc. Makes multi-window state clear.

### Removed
- Redundant in-palette `<div class="palette-actor">` actor-name header. The window title now carries that info, so the body is cleaner.

## [0.1.4] — 2026-05-14

### Changed — Per-actor spell list grouped by level

The palette now reads the **selected token's actor** and shows only spells **that exist on that actor's sheet** AND are mapped in the spell library. Spells are grouped by spell level (Cantrips, 1st Level, 2nd Level, ...). Spell icons in the palette come from the actor's spell items (`item.img`), so the visual matches the character sheet.

**Library data shape changed** from an array of `{name, icon, kind, file}` entries to a name-keyed lookup object `{ "Spell Name": { kind, file } }`. The library is now a lookup table consulted when building the per-actor palette — `icon` field removed because the actor's item image is used instead.

**Example library:**

```json
{
  "Fire Bolt":       { "kind": "range",    "file": "jb2a.fire_bolt.orange" },
  "Eldritch Blast":  { "kind": "range",    "file": "jb2a.eldritch_blast.purple" },
  "Burning Hands":   { "kind": "cone",     "file": "jb2a.burning_hands.orange" },
  "Hunter's Mark":   { "kind": "marker",   "file": "jb2a.markers.runes.purple.outward" },
  "Misty Step":      { "kind": "teleport", "file": "jb2a.misty_step.01.purple" }
}
```

**Behaviour:**
- Spell names must match actor sheet exactly (case-sensitive, including apostrophes).
- Actors with no mapped spells (Barbarian PCs, NPCs without spells, …) get an empty-state message.
- Token reference is passed end-to-end so `cast.js` uses the correct source token regardless of canvas selection state.

### Reverted — Diagnostic flags from v0.1.3

`frame: true`, forced position (300, 300), fixed width — all reverted. Palette is borderless again and positions next to the clicked Token HUD button, as designed in v0.1.1.

## [0.1.3] — 2026-05-14

### Diagnostic — Force-visible palette to isolate rendering bug

v0.1.2 confirmed the click handler fires and togglePalette runs, but the palette wasn't visible — instead the user saw a chat-sidebar toggle. v0.1.3 forces the palette into a worst-case visible state to isolate whether ApplicationV2 is rendering at all:

- **`frame: true`** with title "Spells" — gives the palette a window with title bar + close button. Cannot be hidden by CSS or layout.
- **Forced position (300, 300)** — center-of-screen, ignores caller-supplied position. Eliminates token-HUD overlap as a factor.
- **Forced width 360** — explicit size, no auto-shrink-to-content.
- **DOM-presence log** after render: logs whether `#spell-launcher-palette` exists in DOM, its rect, parent, and visibility.

Once we confirm rendering, v0.1.4 reverts these and resumes proper Token-HUD-positioned frameless layout.

## [0.1.2] — 2026-05-14

### Fixed — Token HUD button now visible + click handler diagnosed

- **Icon swap:** `fa-hat-wizard` is FontAwesome Pro and renders as an empty box on most Foundry installs. Replaced with `fa-magic` (FA Free, bundled with Foundry V13). The button is now visible.
- **stopImmediatePropagation** added to the click handler so the Token HUD's parent click handlers cannot intercept after our handler runs. Was reported in v0.1.1 prod-test that clicking the button "opened chat" — almost certainly a parent-element bubble issue.
- **Diagnostic logs** added: `[foundry-spell-launcher] token-HUD button clicked` on click, `[foundry-spell-launcher] togglePalette` on each open/close. Lets the next bug-hunt round confirm whether click fires before render.

## [0.1.1] — 2026-05-14

### Changed — Trigger moved from scene controls to Token HUD

v0.1.0 registered a scene-controls toolbar category "Spells". This worked but felt off-pattern — casting is a token-bound action. v0.1.1 replaces the scene-controls entry with a Token HUD button (right column), mirroring the "Assign Status Effects" flow: click the token, click the wizard-hat button, an icon-grid palette opens next to the HUD.

### Fixed — Three bugs from v0.1.0 prod-test

- **Palette crash on open:** `setPosition()` was called after `render(true)` before the element attached to DOM, throwing on `null.offsetWidth`. Position is now passed via render options.
- **`onClick`/`onChange` deprecation warning** in V13 scene-controls registration — removed along with the toolbar entry.
- **Three default-icon 404s** (Burning Hands, Hunter's Mark, Misty Step). The `icons/magic/*` paths I chose don't ship with all installs. Replaced with `icons/svg/*` fallbacks which are universal. Also added `onerror` fallback in the palette so user-configured paths gracefully degrade to a known icon if missing.

## [0.1.0] — 2026-05-14

### Added — Initial release

DM-side spell animation launcher. Icon-grid palette popup in the style of Foundry's status-effects overlay. Click spell icon → click target on canvas → Sequencer-driven animation plays. No per-item configuration, no spell-card mechanics, no slot consumption — pure visual.

**Designed for the DM-only Foundry workflow** where players track mechanics outside Foundry (D&D Beyond, paper sheets) and the table TV is a display surface.

**Built-in spell kinds:**
- `range` — projectile from caster to clicked point (Fire Bolt, Eldritch Blast)
- `cone` — cone from caster toward clicked direction (Burning Hands)
- `marker` — persistent rune on clicked location; click same spell again on same target to remove (Hunter's Mark)
- `teleport` — poof at caster + poof at destination (Misty Step)

**Default spell library (5):** Fire Bolt, Eldritch Blast, Burning Hands, Hunter's Mark, Misty Step.

**Config:** world-scoped `spellLibrary` setting (JSON array). Edit in Settings → Module Settings to add/remove/reorder spells.

**Toolbar:** new scene-controls category "Spells" with a single button that opens the palette.

**Dependencies:** Sequencer (required). JB2A (recommended — default spell paths reference JB2A free).
