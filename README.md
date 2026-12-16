# Mellow Spell Launcher

**Spell effects without the spell-card overhead.** Pick a caster, click a spell icon, click the target, and a JB2A animation with sound plays on the map. Pure visuals for tables that track the rules on paper or D&D Beyond.

> Until 0.8.4 this was *Foundry Spell Launcher* (`foundry-spell-launcher`). Uninstall that one and install this; the spell library is copied over on first load.

## Requirements

| | |
|---|---|
| **Foundry** | v13 or v14 |
| **System** | dnd5e 5.0+ (it reads the caster's spells and their range, area and duration) |
| **Needs** | [Sequencer](https://foundryvtt.com/packages/sequencer) (plays the animations) |
| **Needs, in practice** | [JB2A](https://foundryvtt.com/packages/JB2A_DnD5e): the free version or Patreon. All animations, the automatic mapping and the fallbacks come from JB2A; without it nothing plays. Foundry can't require "one of two modules", so it is listed as recommended, and the module tells the GM at start-up when neither is active |
| **Recommended** | [PSFX](https://foundryvtt.com/packages/psfx) (Peri's Sound Effects) for spell sounds |

## Install

Add-on Modules → Install Module → paste the manifest URL:

```
https://raw.githubusercontent.com/mellowism/mellow-spell-launcher/main/module.json
```

## Use (GM)

1. Right-click a caster's token and press the **wand** button in the Token HUD (or **Spells** in [Foundry Table Mode](https://github.com/mellowism/foundry-table-mode)'s token menu).
2. The palette shows the actor's spells. Type to search; Enter casts when one spell matches.
3. Click a spell, then click the target. The animation and sound play. Areas (Entangle, Moonbeam) are placed at their real size with dnd5e's own template placement and snap to whole squares; cones aim from the caster.

No spell cards, no slots, no rolls: only what the table sees and hears.

## Mapping spells to animations

Spells are mapped automatically: a JB2A animation named after the spell if there is one, otherwise a generic animation picked from the spell's damage type or school (shown with an amber border and **≈**). The kind (bolt, cone, area, aura on the caster …) comes from the spell's range, area and duration.

**Right-click** a spell in the palette to change it: kind, animation (**Choose…** searches the Sequencer database with a video preview), sound (empty = automatic, `none` = silent) and whether it stays on the map. What you save by hand is never overwritten by the automatic mapping.

## Lasting effects

Spells with a duration stay: Moonbeam stays on the map, Hunter's Mark sticks to its target, Armor of Agathys is an aura that moves with the caster. **Effects** in the palette lists them; remove one there, or **Move** an effect placed on the map. Casting the same marker spell on the same target again removes it.

## Settings

- **Spell sounds:** turn all spell sounds off.
- **Spell Library:** the saved mappings as JSON, for backup or sharing between worlds.

## API

```js
game.modules.get("mellow-spell-launcher").api.openPalette(token, { left, top });
```

Opens (or closes) the palette for a token. Foundry Table Mode uses it for its **Spells** entry.

## License

MIT. See LICENSE.
