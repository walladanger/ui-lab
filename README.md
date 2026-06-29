# UI Lab — drop-in live theme / effects editor

A single-file, **non-destructive** UI tuning panel you can drop into any
HTML/JS project to dial in the look (spacing, rounding, shadows, glow,
gradients, color palette, plus a pile of graphical effects) — live, with
sliders **and editable number boxes** (type an exact value or drag). When
you've found the look, hit **Copy CSS**, paste the result into your app, and
delete the lab. The app is unchanged.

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

> Already running UI Lab somewhere else? Open the **File** panel and use the
> **Snippet** button (copies the `<script>` line) and the **ui-lab.js** button
> (downloads the current file). Drop both into another project — done.
> Full step-by-step: [INSTALL.md](INSTALL.md).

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

The color/palette/effects controls work on any project out of the box —
they drive standard `:root` variables (`--bg0..--bg4`, `--border`, `--text1`,
`--accent`, etc.) and an `#app` filter/zoom. The geometry controls
(radius / density / gradient-flatten) use the selector lists above, so map
those to your markup for best results.

## Controls

Every panel shows a one-line description under its title, and hovering the
title pops up a deeper explanation. Every slider has an **editable number box**
next to it — drag the slider or type an exact value (out-of-range values clamp).

- **Mode — Global / Individual.** *Global* changes affect the whole app.
  *Individual* turns on a live element picker: a glowing green cursor and a
  green box latch onto whatever element your pointer finds; click to select it.
  Once selected, the green box becomes the interaction surface — **drag the
  box body to move**, **drag a corner handle to resize**, and **drag the top
  handle to rotate (twist)** the element directly. Arrow keys nudge the
  selection by 1px (Shift+Arrow = 10px); Delete removes it; Esc deselects.
  The box then **locks onto your selection and shows its name** until you're
  done, and an **Individual edit** section appears with the **full control set**
  applied to just that element — geometry (radius / padding / border + color),
  text & background color, a **gradient fill** (paint-bucket style, with a
  draggable **direction pad**), depth & transform (glow, shadow, opacity,
  scale), filters (brightness / saturate / blur + an effect preset), plus insert
  a **resizable image** or a widget (panel, switch, button, badge, divider,
  label, progress bar, image, icon). Edits are inline and reversible via
  **Reset element** / **Done** / Reset / Disable.
- **File** — **Load** / **Save** the current look (and your saved presets) as a
  `.json` file on disk, **Undo** / **Redo** through this session's changes,
  **Reset** to the app baseline, **Disable** to fully remove UI Lab, and
  **Copy CSS** (copies the generated `:root` variables + override rules to your
  clipboard — paste into your app's stylesheet to bake the look in).
- **Presets** — pick from a dropdown of **20 built-ins** (Default, Clean, Soft,
  Terminal, Neon, Synthwave, Midnight, Graphite, Nord, Dracula, Solarized,
  Matrix, Amber CRT, Ocean, Forest, Sunset, Mono, Cyberpunk, Vaporwave, Crimson)
  plus any you've saved. **Blend default ↔ preset** smoothly crossfades every
  number and color between the baseline (0 %) and the chosen preset (100 %) —
  drag or type the exact percentage.
- **Quick actions** — **Slightly change** (nudges the look), **Randomize all**
  (a fresh random look), **Randomize one** (one random aspect).
- **Keep while randomizing** — lock chips (Color, Shade, Hue, Surfaces, Shape)
  that pin a base you like so randomize leaves it alone and changes everything
  else. An installed background asset is always preserved by Randomize.
- **Save / load presets** — name the current look and save it; saved presets
  appear in the dropdown and in a delete list. Kept in `localStorage`
  (`uilab:presets`) **and** travel inside Save/Load files.
- **Layout & Spacing** — density (**0.5×–3.0×**), corner radius, border width,
  UI scale (uses `zoom`, which reflows layout so nothing overflows or clips),
  sidebar width, and font. The Font dropdown ships with a **curated set of
  Google Fonts** as ready-to-pick presets (Sans / Serif / Mono / Display /
  Handwriting) — selecting one auto-loads the webfont from the Google Fonts CDN.
  **Load font** still pulls in any other Google font by name (or a stylesheet
  URL). Override the curated list via `UILAB_CONFIG.googleFonts`.
- **Color** — accent + accent-2 pickers, a **Surface fill** color, and a
  text-color override. Surface fill has two ways to apply it: the **Fill toggle**
  paints every surface one flat color, while the **paint-bucket icon** is a
  click-to-fill tool — click it, then click any area in the app to fill just that
  element with the chosen color (a labelled highlight box follows your pointer;
  Esc stops; fills are reversible via Reset / Disable). Every color swatch (here
  and in Individual edit) opens a built-in picker (saturation/value square + hue
  strip + hex field) with an **OK** button to close it — no native OS dialog.
- **Surfaces** — generate a full dark palette from hue / saturation / darkness.
- **Depth & Impact** — shadow depth, **accent glow (0–6)** — the active/glow
  ring is drawn so it stays **solid all the way around** (never clipped by an
  `overflow:hidden` container) — and gradients on/off.
- **Assets** — one-click links to free / open-source libraries (Lucide,
  Tabler, SVG Repo, Hero Patterns, Transparent Textures, SVG Backgrounds,
  unDraw, Unsplash, Pexels, Google Fonts). Download an asset, then insert it
  as a background via **Image…** (local file) or a pasted URL, with
  fit (cover / contain / tile), opacity, darken-scrim and blur. Once an asset
  is installed a **Randomize asset** button appears that shuffles its
  presentation while keeping your image. The inserted background sits behind the
  app's content surfaces and is removed cleanly on Reset / Disable. Customize
  the link list via `UILAB_CONFIG.assetSites`.
- **Effects** — a **Bypass all** toggle, plus hue-rotate, saturate, contrast,
  brightness, blur, invert, and scanlines / noise / vignette / animated accent.
  Every option is a **single slider** (no separate on/off switch) — drag it to
  the far left (zero) to turn that effect off.
- **Special Effects** — a **Bypass all** toggle, plus neon edges, chromatic
  aberration, rainbow cycle, glitch, CRT screen, film grain, light sweep and
  pulse glow — each a single intensity slider (zero = off). All effect ranges go
  twice as far as before for more extreme looks.

- **UI Lab Settings** (amber section, visually distinct so it isn't confused
  with the theming controls) — these change UI Lab itself, not your app: panel
  **transparency**, **contrast**, **scale**, **dock side** (left/right), hover
  **help popups on/off**, **help transparency**, plus a **Reset UI Lab
  settings** button. Persisted under their own `uilab:settings` key, so the
  app's Reset / Disable doesn't wipe them.

> Individual-mode edits use inline styles + inserted nodes tracked for clean
> removal; they apply for the session and are wiped by Reset / Disable (they are
> not persisted across reloads). Bypass toggles silence a whole section while
> keeping your values.

## Files

- `ui-lab.js` — the module (this is the only file you need).
- `demo.html` — standalone playground to try it without a host app.

The canonical copy lives here; projects that use it (e.g. `car-data-logger`)
keep their own copy next to `index.html` so it loads over `file://` / a static
server.
