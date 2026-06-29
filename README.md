# UI Lab — drop-in live theme / effects editor

A single-file, **non-destructive** UI tuning panel you can drop into any
HTML/JS project to dial in the look (spacing, rounding, shadows, glow,
gradients, colour palette, plus a pile of graphical effects) — live, with
sliders. When you've found the look, hit **Copy CSS**, paste the result into
your app, and delete the lab. The app is unchanged.

## Why it's safe to leave in (and trivial to remove)

The lab **never edits your app's stylesheet**. It only:

1. sets existing `:root` CSS variables on `<html>`, and
2. writes generated rules into one injected `<style id="uilab-overrides">`.

At default values it emits **nothing**, so the app looks identical until you
move a control. `UILab.teardown()` (the panel's **Disable** button) removes
both and the app is byte-for-byte its original self.

## Install (any project)

```html
<!-- near the end of <body> -->
<script src="ui-lab.js"></script>
```

Open it any of these ways:

- `UILab.toggle()` from a button / menu entry
- press **Ctrl + Shift + L**

That's the entire footprint. **To remove completely:** delete the `<script>`
line (and the menu entry if you added one). Optionally clear the
`localStorage` key (`uilab:<path>`).

## Configure per project (optional)

Set `window.UILAB_CONFIG` **before** the script loads to point the geometry
controls at your own class names:

```html
<script>
window.UILAB_CONFIG = {
  storageKey: 'uilab:myapp',
  sel: {
    radiusLg: ['.card', '.modal', '.popover'],   // big containers
    radiusSm: ['.btn', '.input', '.chip'],        // small controls
    gradient: ['.toolbar', '.fab']                // elements to flatten
  }
};
</script>
<script src="ui-lab.js"></script>
```

The colour/palette/effects controls work on any project out of the box —
they drive standard `:root` variables (`--bg0..--bg4`, `--border`, `--text1`,
`--accent`, etc.) and an `#app` filter/zoom. The geometry controls
(radius / density / gradient-flatten) use the selector lists above, so map
those to your markup for best results.

## Controls

- **Mode — Global / Individual.** *Global* changes affect the whole app.
  *Individual* turns on a live element picker: a glowing green cursor and a
  green box latch onto whatever element your pointer finds; click to select it,
  then an **Individual edit** section appears with per-element options — change
  text/background colour, apply a gradient (two colours + angle), insert a
  **resizable JPEG**, add a filter effect, and insert widgets (panel, switch,
  button, badge, divider, label, progress bar, image, gradient block, icon).
  While in Individual mode the global tuning sections are **paused** (greyed
  out) so edits only touch the selected element — switch back to Global to
  change everything again. Individual edits are undone by Reset / Disable.
- **Presets** — Default, Clean (flat grey, no glow/gradient), Soft, Terminal,
  Neon, Synthwave.
- **Blend default ↔ preset** — a crossfade slider that interpolates numbers and
  colours between the baseline and the selected preset (0 % = default,
  100 % = full preset).
- **Quick actions** — **Undo** (steps back through your changes),
  **Slightly change** (nudges the current look a little), **Randomize all**
  (a fresh random look), and **Randomize one** (changes a single random aspect).
- **Keep while randomizing** — lock chips (Colour, Shade, Hue, Surfaces, Shape)
  that pin a base you like so randomize leaves it alone and changes everything
  else. e.g. set a dark shade and lock **Shade**, or a shiny look and lock
  **Surfaces**, then randomize the rest. An installed background asset is always
  preserved by Randomize.
- **Save / load presets** — name the current look and save it; saved presets
  appear below the built-ins (click to load, 🗑 to delete). Stored in
  `localStorage` (`uilab:presets`).
- **Layout & Spacing** — density, corner radius, border width, UI scale,
  sidebar width, font.
- **Surfaces & Color** — generate a full dark palette from hue / saturation /
  darkness, plus accent + accent-2 pickers.
- **Depth & Impact** — shadow depth, accent glow, gradients on/off.
- **Assets** — one-click links to free / open-source libraries (Lucide,
  Tabler, SVG Repo, Hero Patterns, Transparent Textures, SVG Backgrounds,
  unDraw, Unsplash, Pexels, Google Fonts). Download an asset, then insert it
  as a background via **Image…** (local file) or a pasted URL, with
  fit (cover / contain / tile), opacity, darken-scrim and blur. Once an asset
  is installed a **Randomize asset** button appears that shuffles its
  presentation (fit / opacity / scrim / blur) while keeping your image. The
  inserted background sits behind the app's content surfaces and is removed
  cleanly on Reset / Disable. Customise the link list via
  `UILAB_CONFIG.assetSites`.
- **Effects** — hue-rotate, saturate, contrast, brightness, blur, invert, plus
  scanlines, noise, vignette and animated accent — each with an **intensity
  slider** so you can mix the effect in at less than 100 % (raising a slider
  from zero auto-enables that effect).
- **Special Effects** — neon edges, chromatic aberration, rainbow cycle,
  glitch, CRT screen, film grain, light sweep, pulse glow.
- **Reset** (back to baseline) · **Disable** (full teardown) · **Copy CSS**
  (export the chosen `:root` + override rules).

> Individual-mode edits use inline styles + inserted nodes tracked for clean
> removal; they apply for the session and are wiped by Reset / Disable (they are
> not persisted across reloads).

## Files

- `ui-lab.js` — the module (this is the only file you need).
- `demo.html` — standalone playground to try it without a host app.

The canonical copy lives here; projects that use it (e.g. `car-data-logger`)
keep their own copy next to `index.html` so it loads over `file://` / a static
server.
