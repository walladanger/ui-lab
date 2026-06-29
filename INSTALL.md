# Installing UI Lab in another project

UI Lab is **one file** (`ui-lab.js`) and a **one-line `<script>` tag**. There is
nothing to build, no package to install, no dependencies. It works in any HTML
page — vanilla, React, Vue, static, served, file://, anywhere.

It is **non-destructive by design**: at default values it emits nothing, your
app looks identical until you move a control, and `UILab.teardown()` (or the
panel's **Disable** button) restores the app byte-for-byte.

---

## The 30-second install

1. **Get `ui-lab.js`.** Either:
   - Open UI Lab in a project that already has it → **File** panel →
     **ui-lab.js** button (downloads the current file), or
   - Grab the raw file from GitHub:
     <https://raw.githubusercontent.com/walladanger/ui-lab/master/ui-lab.js>
2. **Drop it into the target project**, next to the HTML that loads it
   (e.g. `index.html`).
3. **Add this `<script>` near the end of `<body>`:**

   ```html
   <!-- UI Lab — drop-in non-destructive theme/effects editor. Press Ctrl+Shift+L to open. -->
   <script src="ui-lab.js"></script>
   ```

   *(The **Snippet** button in the File panel copies this to your clipboard.)*

4. **Reload the app and press `Ctrl+Shift+L`.** The panel slides in. That's it.

To remove later: delete the `<script>` line. There are no other edits to undo.

---

## Optional: a one-click "UI Lab" menu entry

If you'd rather open it from a menu than a hotkey, add a button somewhere:

```html
<button onclick="UILab.toggle()">UI Lab</button>
```

`UILab` is the global the script defines. Other methods:
`UILab.open()`, `UILab.close()`, `UILab.reset()`, `UILab.teardown()`,
`UILab.state` (read the current look).

---

## Optional: configure per-project selectors

UI Lab targets a default set of class names for geometry controls (corner
radius, density, gradients, glow). If your project uses different class names,
set `window.UILAB_CONFIG` **before** the `<script>` line:

```html
<script>
  window.UILAB_CONFIG = {
    storageKey: 'uilab:myapp',          // localStorage key (defaults to current path)
    sel: {
      radiusLg: ['.card', '.modal', '.popover'],   // big containers
      radiusSm: ['.btn', '.input', '.chip'],        // small controls
      gradient: ['.toolbar', '.fab']                // elements to flatten
    }
  };
</script>
<script src="ui-lab.js"></script>
```

Colour/palette/effects controls work on any project out of the box — they drive
standard `:root` variables (`--bg0..--bg4`, `--border`, `--text1`, `--accent`,
etc.) and an `#app` filter/zoom.

You can also override the curated Google Fonts and icons:

```js
window.UILAB_CONFIG = {
  googleFonts: { Sans: ['Inter', 'Roboto'], Mono: ['JetBrains Mono'] },
  icons: ['home', 'settings', 'palette', /* … */]
};
```

---

## Optional: load from a CDN instead of vendoring the file

```html
<script src="https://cdn.jsdelivr.net/gh/walladanger/ui-lab@master/ui-lab.js"></script>
```

(Pin a commit or release tag for stability:
`@master` → `@<commit-sha>` or `@v1.0.0`.)

---

## What does *non-destructive* actually mean?

- UI Lab **never edits your app's stylesheet.** It only (a) sets CSS variables
  on `<html>` and (b) writes generated rules into one injected
  `<style id="uilab-overrides">`.
- At default values it emits **nothing** — the app looks identical until you
  move a control.
- Settings are stored in `localStorage` under
  `uilab:<path>` (or `UILAB_CONFIG.storageKey`).
- **Disable** (or `UILab.teardown()`) removes the inline variables, the style
  block, every overlay, and any inserted nodes. The app is byte-for-byte the
  original.

When you're done tuning the look, use **Copy CSS** to export the chosen
`:root` variables + override rules. Paste that into your app's stylesheet to
bake the look in, then delete the `<script>` line.

---

## How to install it again later

Open the **File** panel in any UI Lab instance:

- **Snippet** — copies the `<script>` line to your clipboard.
- **ui-lab.js** — downloads the current `ui-lab.js` file.

That gives you exactly what you need to drop into a new project.

---

## Troubleshooting

- **Nothing happens on `Ctrl+Shift+L`.** The script didn't load — check the
  browser console for a 404 on `ui-lab.js`.
- **Controls do nothing visible on geometry.** Your app's classes don't match
  the defaults. Set `UILAB_CONFIG.sel` (see above). The colour/palette
  controls will still work either way.
- **Doesn't open over `file://`.** Some browsers block local-file fetches.
  Run a tiny dev server: `npx serve .` or
  `python -m http.server 8000`.
- **Settings persist when I don't want them to.** Press **Disable** in the
  panel (full teardown) or `localStorage.removeItem('uilab:<path>')`.
