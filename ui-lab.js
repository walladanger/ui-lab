/* ============================================================================
 * UI LAB — live, non-destructive theme/effects editor  (drop-in dev tool)
 * ----------------------------------------------------------------------------
 * HOW IT STAYS NON-DESTRUCTIVE:
 *   It never edits the host app's stylesheet. It only:
 *     (1) sets existing :root CSS variables on <html>, and
 *     (2) writes generated rules into ONE injected <style id="uilab-overrides">.
 *   At default values it emits nothing -> the app looks identical.
 *   UILab.teardown() removes both -> app is byte-for-byte its original self.
 *
 * REMOVE COMPLETELY:
 *   delete the  <script src="ui-lab.js">  line and the "UI Lab" menu entry.
 *   (and optionally clear the localStorage key below). Nothing else changes.
 *
 * REUSE IN ANOTHER PROJECT:
 *   copy this file in, add the <script>, call UILab.toggle() from anywhere.
 *   Override selectors/defaults per project via  window.UILAB_CONFIG = {...}
 *   BEFORE this script loads.
 * ==========================================================================*/
(function () {
  'use strict';
  if (window.UILab) return;

  var CFG = window.UILAB_CONFIG || {};
  var LSKEY = CFG.storageKey || ('uilab:' + (location.pathname || 'app'));

  /* ---- selectors this app uses (override via UILAB_CONFIG.sel) ------------ */
  var SEL = Object.assign({
    radiusLg: ['.panel-card', '.menu-pop', '.preset-card', '.ch-item',
      '.split-panel.is-top', '#loupe', '#tooltip', '#desc-pop',
      '.view-btn-group', '.replay-modal-inner', '.expl-modal'],
    radiusSm: ['.view-btn', '.menu-item', '.menu-btn', '.sidebar-action-btn',
      '.rp-btn', '.tb-btn', '.pc-ico', '.preset-icon', '.ch-link',
      '.header-filename', '.header-menu-btn', '.sidebar-search input',
      '.menu-sel', '.vc-select', '.rp-sel', '.preset-badge', '.ch-check'],
    gradient: ['.pc-ico', '.tb-btn', '.nav-toolbar', '.nav-wrap', '.nav-arrow',
      '.ch-link', '.split-panel.is-top', '.view-btn.active'],
    // surfaces made transparent so an inserted background asset shows through
    bgSurfaces: ['#app', '#body', '#main', '#chart-area'],
    // elements that get the active/glow ring (kept solid all the way around)
    glowTargets: ['.preset-card.active', '.ch-item.glow'],
    glowTargetsBtn: ['.view-btn.active'],
    glowTargetsPanel: ['.split-panel.is-top'],
    // non-scrolling ancestors whose clipping cuts the soft outer bloom — these
    // are un-clipped (only while glow is active) so the halo isn't cut off.
    // NB: deliberately excludes scroll containers (e.g. .sidebar-scroll) since
    // overflow:visible there would break scrolling — the inset ring already
    // guarantees the glow is solid all the way around regardless of clipping.
    glowClip: ['.pc-body', '.channel-list', '.menu-pop'],
    // host-app scroll containers — the scrollbar styling controls target these
    scroll: ['#sidebar', '.sidebar-scroll', '#main']
  }, CFG.sel || {});

  /* curated open-source / free asset libraries (open in a new tab) */
  var ASSET_SITES = CFG.assetSites || [
    ['Lucide', 'https://lucide.dev/icons/', 'icons'],
    ['Tabler', 'https://tabler.io/icons', 'icons'],
    ['SVG Repo', 'https://www.svgrepo.com/', 'icons'],
    ['Hero Patterns', 'https://heropatterns.com/', 'patterns'],
    ['Transparent Textures', 'https://www.transparenttextures.com/', 'textures'],
    ['SVG Backgrounds', 'https://www.svgbackgrounds.com/', 'backgrounds'],
    ['unDraw', 'https://undraw.co/illustrations', 'illustrations'],
    ['Unsplash', 'https://unsplash.com/', 'photos'],
    ['Pexels', 'https://www.pexels.com/', 'photos'],
    ['Google Fonts', 'https://fonts.google.com/', 'fonts']
  ];

  /* curated Google Fonts offered as ready-to-pick presets in the Font selector.
   * Picking one sets the font stack; ensureFonts() auto-injects the webfont from
   * the Google Fonts CDN. Override/extend via UILAB_CONFIG.googleFonts. */
  var GOOGLE_FONTS = CFG.googleFonts || {
    Sans: ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins',
      'Raleway', 'Nunito', 'Work Sans', 'Rubik', 'DM Sans', 'Manrope', 'Outfit'],
    Serif: ['Merriweather', 'Playfair Display', 'Lora', 'Roboto Slab', 'PT Serif', 'Bitter'],
    Mono: ['Roboto Mono', 'JetBrains Mono', 'Fira Code', 'Space Mono', 'IBM Plex Mono', 'Source Code Pro'],
    Display: ['Oswald', 'Bebas Neue', 'Anton', 'Righteous', 'Archivo Black'],
    Handwriting: ['Pacifico', 'Caveat', 'Dancing Script']
  };
  var GF_FALLBACK = { Sans: 'sans-serif', Serif: 'serif', Mono: 'monospace', Display: 'sans-serif', Handwriting: 'cursive' };
  var GOOGLE_FAMILIES = {};
  Object.keys(GOOGLE_FONTS).forEach(function (cat) {
    GOOGLE_FONTS[cat].forEach(function (f) { GOOGLE_FAMILIES[f] = GF_FALLBACK[cat] || 'sans-serif'; });
  });
  function gfStack(family) { return "'" + family + "', " + (GOOGLE_FAMILIES[family] || 'sans-serif'); }
  function fontOptions() {
    var html = '<option value="">Inter (default)</option>' +
      '<option value="ui-monospace, Consolas, monospace">Monospace (system)</option>' +
      '<option value="Georgia, serif">Serif (system)</option>' +
      '<option value="system-ui, sans-serif">System UI</option>';
    Object.keys(GOOGLE_FONTS).forEach(function (cat) {
      html += '<optgroup label="Google · ' + cat + '">';
      GOOGLE_FONTS[cat].forEach(function (f) { html += '<option value="' + gfStack(f) + '">' + f + '</option>'; });
      html += '</optgroup>';
    });
    return html;
  }

  /* Google Material Symbols — UI Lab's own icon set, also available to insert
   * or use in the Individual "replace" tool. Override via UILAB_CONFIG.icons. */
  function ensureMSFont() {
    if (document.getElementById('uilab-ms-font')) return;
    var l = document.createElement('link'); l.id = 'uilab-ms-font'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block';
    document.head.appendChild(l);
  }
  function icon(name, size) { return '<span class="ms"' + (size ? ' style="font-size:' + size + 'px"' : '') + '>' + name + '</span>'; }
  var CURATED_ICONS = CFG.icons || ['home', 'dashboard', 'search', 'settings', 'tune', 'menu',
    'close', 'add', 'remove', 'edit', 'delete', 'check', 'done', 'star', 'favorite',
    'arrow_back', 'arrow_forward', 'arrow_upward', 'arrow_downward', 'expand_more', 'refresh',
    'sync', 'download', 'upload', 'folder', 'folder_open', 'save', 'content_copy', 'share',
    'play_arrow', 'pause', 'stop', 'fast_forward', 'volume_up', 'visibility', 'lock', 'key',
    'person', 'group', 'mail', 'call', 'calendar_today', 'schedule', 'location_on', 'map',
    'bolt', 'speed', 'whatshot', 'bar_chart', 'show_chart', 'timeline', 'analytics', 'monitoring',
    'build', 'code', 'terminal', 'bug_report', 'wifi', 'bluetooth', 'battery_full', 'cloud',
    'warning', 'error', 'info', 'help', 'light_mode', 'dark_mode', 'palette', 'brush', 'colorize',
    'format_color_fill', 'image', 'photo_camera', 'videocam', 'music_note', 'grid_view', 'view_list',
    'filter_list', 'sort', 'directions_car', 'local_gas_station', 'thermostat', 'water_drop',
    'air', 'ev_station', 'car_repair', 'rocket_launch', 'flag', 'bookmark', 'notifications'];

  /* ---- baseline (what the app ships with) -------------------------------- */
  var BASE = {
    radius: 11, density: 1, shadow: 1, glow: 1, gradients: true, borderW: 1,
    scale: 1, fontFamily: '', loadedFonts: [],
    hueRotate: 0, saturate: 1, contrast: 1, brightness: 1, blur: 0, invert: 0,
    fxBypass: false, sfxBypass: false,
    // texture overlays — intensity only; >0 = on (slider hard-left = off)
    scanlinesAmt: 0, noiseAmt: 0, vignetteAmt: 0, animateAccentAmt: 0,
    animateAccentMode: 'spectrum', animateAccentColors: ['#5b6bf8', '#ff4fa3', '#22d3ee'], animateAccentSpeed: 1,
    paletteOn: false, h: 232, s: 30, l: 8,
    accent: '', accent2: '', sidebarW: 248,
    fillOn: false, fillColor: '#15161c', textColor: '',
    bgImage: '', bgFit: 'cover', bgOpacity: 1, bgScrim: 0, bgBlur: 0,
    // scrollbar (off by default → emits nothing → browser default preserved)
    scrollOn: false, scrollW: 11, scrollRadius: 6, scrollThumb: '', scrollTrack: '',
    // special effects — intensity only; >0 = on (slider hard-left = off)
    neonAmt: 0, chroma: 0, rainbowAmt: 0, glitchAmt: 0, crtAmt: 0, grainAmt: 0,
    sweepAmt: 0, pulseAmt: 0
  };

  function rootVar(n) {
    return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  }
  // capture true baseline so Reset/teardown restore exactly
  BASE.accent = rootVar('--accent') || '#5b6bf8';
  BASE.accent2 = rootVar('--accent2') || BASE.accent;
  BASE.sidebarW = parseInt(rootVar('--sidebar-w'), 10) || 248;

  /* ---- presets (20) ------------------------------------------------------ */
  var PRESETS = {
    'Default': {},
    'Clean': { radius: 6, density: 0.94, shadow: 0, glow: 0, gradients: false,
      borderW: 1, paletteOn: true, h: 230, s: 6, l: 9, accent: '#7c8190',
      accent2: '#7c8190' },
    'Soft': { radius: 14, density: 1.12, shadow: 1.3, glow: 0.6,
      gradients: true, paletteOn: true, h: 225, s: 16, l: 11 },
    'Terminal': { radius: 2, density: 0.9, shadow: 0, glow: 0, gradients: false,
      paletteOn: true, h: 150, s: 8, l: 4, accent: '#33dd88',
      accent2: '#33dd88', fontFamily: 'ui-monospace, "Cascadia Code", Consolas, monospace' },
    'Neon': { radius: 10, glow: 2.2, shadow: 1.4, gradients: true,
      paletteOn: true, h: 265, s: 45, l: 7, accent: '#b14bff', accent2: '#4ad2ff',
      saturate: 1.25 },
    'Synthwave': { radius: 12, glow: 1.8, shadow: 1.6, paletteOn: true,
      h: 285, s: 50, l: 9, accent: '#ff4fa3', accent2: '#7a4af8',
      saturate: 1.3, vignetteAmt: 0.5, scanlinesAmt: 0.3 },
    'Midnight': { radius: 10, paletteOn: true, h: 220, s: 35, l: 6,
      accent: '#4f7cff', accent2: '#7aa2ff', glow: 0.8, shadow: 1.2 },
    'Graphite': { radius: 6, paletteOn: true, h: 220, s: 4, l: 12,
      accent: '#9aa3b2', accent2: '#9aa3b2', glow: 0, gradients: false, shadow: 0.6 },
    'Nord': { radius: 9, paletteOn: true, h: 215, s: 18, l: 14,
      accent: '#88c0d0', accent2: '#81a1c1', glow: 0.5, shadow: 0.9 },
    'Dracula': { radius: 10, paletteOn: true, h: 265, s: 22, l: 11,
      accent: '#bd93f9', accent2: '#ff79c6', glow: 1.1, shadow: 1.2 },
    'Solarized': { radius: 8, paletteOn: true, h: 195, s: 25, l: 9,
      accent: '#268bd2', accent2: '#2aa198', glow: 0.6 },
    'Matrix': { radius: 2, density: 0.92, paletteOn: true, h: 135, s: 30, l: 4,
      accent: '#39ff14', accent2: '#00cc44', glow: 1.6, gradients: false,
      fontFamily: 'ui-monospace, "Cascadia Code", Consolas, monospace',
      scanlinesAmt: 0.25 },
    'Amber CRT': { radius: 3, paletteOn: true, h: 35, s: 35, l: 6,
      accent: '#ffb000', accent2: '#ff8c00', glow: 1.3,
      scanlinesAmt: 0.3, vignetteAmt: 0.5,
      fontFamily: 'ui-monospace, Consolas, monospace' },
    'Ocean': { radius: 12, paletteOn: true, h: 200, s: 40, l: 10,
      accent: '#22d3ee', accent2: '#3b82f6', glow: 1.0, shadow: 1.3 },
    'Forest': { radius: 10, paletteOn: true, h: 150, s: 28, l: 9,
      accent: '#34d399', accent2: '#10b981', glow: 0.7, shadow: 1.1 },
    'Sunset': { radius: 14, paletteOn: true, h: 20, s: 35, l: 10,
      accent: '#fb7185', accent2: '#f59e0b', glow: 1.2, shadow: 1.4, gradients: true },
    'Mono': { radius: 4, paletteOn: true, h: 0, s: 0, l: 11,
      accent: '#cccccc', accent2: '#888888', glow: 0, gradients: false, shadow: 0.5 },
    'Cyberpunk': { radius: 6, paletteOn: true, h: 300, s: 45, l: 7,
      accent: '#fde047', accent2: '#22d3ee', glow: 2.2, neonAmt: 0.8,
      chroma: 1.5, saturate: 1.2 },
    'Vaporwave': { radius: 16, paletteOn: true, h: 280, s: 40, l: 12,
      accent: '#ff6ad5', accent2: '#8be9fd', glow: 1.6, gradients: true,
      vignetteAmt: 0.4, saturate: 1.15 },
    'Crimson': { radius: 8, paletteOn: true, h: 350, s: 35, l: 8,
      accent: '#ef4444', accent2: '#f87171', glow: 1.2, shadow: 1.3 }
  };

  /* ---- state ------------------------------------------------------------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load() { try { return JSON.parse(localStorage.getItem(LSKEY)); } catch (e) { return null; } }
  function save() {
    try { localStorage.setItem(LSKEY, JSON.stringify(S)); }
    catch (e) { // quota: most likely a large inline image — persist everything else
      try { var c = Object.assign({}, S); c.bgImage = ''; localStorage.setItem(LSKEY, JSON.stringify(c)); } catch (e2) {}
    }
  }

  var S = Object.assign(clone(BASE), load() || {});

  /* ---- UI Lab's OWN settings (separate from host-app look) ----------------
   * Persisted under their own key, so Reset / Disable on the host app don't
   * wipe your preferred panel opacity, contrast, hotkey, etc. */
  var LSKEY_SETTINGS = (CFG.settingsKey || 'uilab:settings');
  var LAB_DEFAULTS = {
    panelOpacity: 1, panelContrast: 1, panelScale: 1,
    helpOn: true, helpOpacity: 1, side: 'right',
    hotkey: 'Ctrl+Shift+L',
    // snap-to-grid for Individual direct manipulation
    snapEnabled: false, snapSize: 8, snapAngle: 15
  };
  function loadLab() { try { return Object.assign({}, LAB_DEFAULTS, JSON.parse(localStorage.getItem(LSKEY_SETTINGS)) || {}); } catch (e) { return clone(LAB_DEFAULTS); } }
  function saveLab() { try { localStorage.setItem(LSKEY_SETTINGS, JSON.stringify(L)); } catch (e) {} }
  var L = loadLab();
  function applyLab() {
    if (!panel) return;
    panel.style.opacity = L.panelOpacity;
    panel.style.filter = L.panelContrast !== 1 ? 'contrast(' + L.panelContrast + ')' : '';
    // panel scale via CSS zoom (doesn't conflict with the slide-in transform)
    panel.style.zoom = (L.panelScale !== 1 ? L.panelScale : '');
    // dock side: flip the close-state transform direction to match
    if (L.side === 'left') {
      panel.classList.add('ul-left');
      panel.style.left = '0'; panel.style.right = 'auto';
      panel.style.borderRight = '1px solid #2a2c34'; panel.style.borderLeft = 'none';
      panel.style.boxShadow = '8px 0 30px rgba(0,0,0,0.5)';
    } else {
      panel.classList.remove('ul-left');
      panel.style.left = 'auto'; panel.style.right = '0';
      panel.style.borderLeft = '1px solid #2a2c34'; panel.style.borderRight = 'none';
      panel.style.boxShadow = '-8px 0 30px rgba(0,0,0,0.5)';
    }
    var help = document.getElementById('uilab-help'); if (help) help.style.opacity = L.helpOpacity;
    saveLab();
  }

  /* ---- helpers ----------------------------------------------------------- */
  function px(v) { return Math.round(v) + 'px'; }
  function hsl(h, s, l) { return 'hsl(' + Math.round(h) + ',' + Math.round(s) + '%,' + Math.round(l * 10) / 10 + '%)'; }
  function hexToRgb(hex) {
    hex = (hex || '').replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var n = parseInt(hex, 16);
    if (isNaN(n)) return '91,107,248';
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }
  function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function hexArr(h) { var s = hexToRgb(h).split(','); return [+s[0], +s[1], +s[2]]; }
  function arrHex(a) { return '#' + a.map(function (n) { return ('0' + clampNum(Math.round(n), 0, 255).toString(16)).slice(-2); }).join(''); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpHex(a, b, t) { var x = hexArr(a), y = hexArr(b); return arrHex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]); }
  function lighten(hex, t) { return lerpHex(hex, '#ffffff', t); }
  function luminance(hex) { var a = hexArr(hex); return (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) / 255; }
  function hexToHsv(hex) {
    var a = hexArr(hex), r = a[0] / 255, g = a[1] / 255, b = a[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return { h: h, s: mx ? d / mx : 0, v: mx };
  }
  function hsvToHex(h, s, v) {
    var c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return arrHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
  }

  /* ---- apply (variables) ------------------------------------------------- */
  var PAL_VARS = ['--bg0', '--bg1', '--bg2', '--bg3', '--bg4', '--border', '--border2',
    '--panel', '--panel-edge', '--text1', '--text2', '--text3',
    '--steel1', '--steel2', '--steel-edge'];

  function applyVars() {
    var r = document.documentElement.style;
    var ac = S.accent || BASE.accent, ac2 = S.accent2 || ac, rgb = hexToRgb(ac);
    r.setProperty('--accent', ac);
    r.setProperty('--accent2', ac2);
    r.setProperty('--accent-bg', 'rgba(' + rgb + ',0.12)');
    r.setProperty('--accent-border', 'rgba(' + rgb + ',0.3)');
    r.setProperty('--sidebar-w', px(S.sidebarW));
    // animation intensity helpers (consumed by keyframes)
    r.setProperty('--uilab-gl', (2 * (S.glitchAmt == null ? 1 : S.glitchAmt)) + 'px');
    r.setProperty('--uilab-pulse', (S.pulseAmt == null ? 1 : S.pulseAmt));

    if (S.fillOn && S.fillColor) {
      // flat single-color fill across all surfaces (a quick alternative to the palette)
      var fc = S.fillColor;
      r.setProperty('--bg0', fc);
      r.setProperty('--bg1', lighten(fc, 0.03));
      r.setProperty('--bg2', lighten(fc, 0.06));
      r.setProperty('--bg3', lighten(fc, 0.10));
      r.setProperty('--bg4', lighten(fc, 0.14));
      r.setProperty('--panel', lighten(fc, 0.02));
      r.setProperty('--panel-edge', lighten(fc, 0.16));
      r.setProperty('--border', lighten(fc, 0.18));
      r.setProperty('--border2', lighten(fc, 0.26));
      r.setProperty('--steel1', lighten(fc, 0.18));
      r.setProperty('--steel2', lighten(fc, 0.01));
      r.setProperty('--steel-edge', lighten(fc, 0.22));
      var t1 = S.textColor || (luminance(fc) > 0.5 ? '#161616' : '#e8eaf2');
      r.setProperty('--text1', t1);
      r.setProperty('--text2', lerpHex(t1, fc, 0.32));
      r.setProperty('--text3', lerpHex(t1, fc, 0.52));
    } else if (S.paletteOn) {
      var h = S.h, s = S.s, l = S.l;
      r.setProperty('--bg0', hsl(h, s, l));
      r.setProperty('--bg1', hsl(h, s, l + 1.4));
      r.setProperty('--bg2', hsl(h, s, l + 2.8));
      r.setProperty('--bg3', hsl(h, s, l + 4.6));
      r.setProperty('--bg4', hsl(h, s, l + 6.6));
      r.setProperty('--border', hsl(h, s + 4, l + 8));
      r.setProperty('--border2', hsl(h, s + 6, l + 13));
      r.setProperty('--panel', hsl(h, s, l + 2));
      r.setProperty('--panel-edge', hsl(h, s + 6, l + 11));
      r.setProperty('--text1', S.textColor || hsl(h, s * 0.4, 84));
      r.setProperty('--text2', hsl(h, s * 0.35, 62));
      r.setProperty('--text3', hsl(h, s * 0.3, 44));
      r.setProperty('--steel1', hsl(h, s + 4, l + 8));
      r.setProperty('--steel2', hsl(h, s, l + 1));
      r.setProperty('--steel-edge', hsl(h, s + 8, l + 14));
    } else {
      PAL_VARS.forEach(function (v) { r.removeProperty(v); });
      if (S.textColor) r.setProperty('--text1', S.textColor);
    }
  }

  /* ---- apply (override stylesheet) --------------------------------------- */
  function buildCSS() {
    var css = '';
    if (S.radius !== BASE.radius) {
      var sm = Math.max(1, Math.round(S.radius * 0.55));
      css += SEL.radiusLg.join(',') + '{border-radius:' + px(S.radius) + '!important}';
      css += SEL.radiusSm.join(',') + '{border-radius:' + px(sm) + '!important}';
    }
    if (S.borderW !== BASE.borderW)
      css += '.panel-card,.preset-card,.ch-item,.menu-pop,.sidebar-search input,.menu-sel,.vc-select,.view-btn-group{border-width:' + px(S.borderW) + '!important}';
    if (S.density !== 1) {
      var d = S.density;
      css += '.sidebar-scroll{gap:' + px(9 * d) + '!important;padding:' + px(9 * d) + ' ' + px(8 * d) + '!important}';
      css += '.pc-head{padding:' + px(9 * d) + ' ' + px(11 * d) + '!important}';
      css += '.pc-body{padding:2px ' + px(9 * d) + ' ' + px(9 * d) + '!important}';
      css += '#preset-panel{gap:' + px(6 * d) + '!important}';
      css += '.preset-card{padding:' + px(7 * d) + ' ' + px(9 * d) + '!important}';
      css += '.ch-row{padding:' + px(6 * d) + ' ' + px(9 * d) + '!important}';
      css += '.menu-item{padding:' + px(7 * d) + ' ' + px(10 * d) + '!important}';
      css += '.channel-list{gap:' + px(4 * d) + '!important}';
    }
    if (S.shadow !== 1) {
      if (S.shadow === 0) css += '.panel-card,.menu-pop,#loupe,#tooltip,#desc-pop{box-shadow:none!important}';
      else {
        var s = S.shadow;
        css += '.panel-card{box-shadow:0 ' + px(2 * s) + ' ' + px(10 * s) + ' rgba(0,0,0,' + (0.32 * s).toFixed(2) + ')!important}';
        css += '.menu-pop{box-shadow:0 ' + px(6 * s) + ' ' + px(26 * s) + ' rgba(0,0,0,' + Math.min(0.85, 0.6 * s).toFixed(2) + ')!important}';
      }
    }
    /* ---- accent glow ----
     * The ring is drawn with an INSET box-shadow so it sits inside the element's
     * border-box and can never be clipped by an overflow:hidden ancestor — it is
     * always solid all the way around. A modest outer bloom is added on top, and
     * the clipping ancestors are un-clipped (only while glow is active) so the
     * soft halo shows fully. Intensity is capped so a bright accent at glow 6
     * doesn't blow out. */
    if (S.glow !== 1) {
      var g = S.glow, grgb = hexToRgb(S.accent || BASE.accent);
      if (g === 0) {
        css += SEL.glowTargetsBtn.join(',') + '{box-shadow:none!important}';
        css += SEL.glowTargets.concat(SEL.glowTargetsPanel).join(',') +
          '{box-shadow:inset 0 0 0 1px var(--accent-border)!important}';
      } else {
        var ringA = Math.min(0.95, 0.4 + 0.09 * g);
        var bloomA = Math.min(0.85, 0.16 + 0.11 * g);
        var blur = Math.min(22, 5 + 3.4 * g);
        var ring = 'inset 0 0 0 1px rgba(' + grgb + ',' + ringA.toFixed(2) + ')';
        var innerGlow = 'inset 0 0 ' + px(blur * 0.55) + ' rgba(' + grgb + ',' + (bloomA * 0.45).toFixed(2) + ')';
        var outerGlow = '0 0 ' + px(blur) + ' rgba(' + grgb + ',' + bloomA.toFixed(2) + ')';
        css += SEL.glowTargets.join(',') + '{box-shadow:' + ring + ',' + innerGlow + ',' + outerGlow + '!important}';
        css += SEL.glowTargetsPanel.join(',') + '{box-shadow:' + ring + ',' + outerGlow + '!important}';
        css += SEL.glowTargetsBtn.join(',') + '{box-shadow:' + ring + ',0 1px ' + px(4 * g) + ' rgba(' + grgb + ',' + bloomA.toFixed(2) + ')!important}';
        // un-clip the glow path so the outer bloom isn't cut off at the edges
        if (SEL.glowClip.length) css += SEL.glowClip.join(',') + '{overflow:visible!important}';
      }
    }
    if (!S.gradients)
      css += SEL.gradient.join(',') + '{background-image:none!important;background-color:var(--bg3)!important}';
    /* ---- custom scrollbars (off by default; emits nothing at defaults) ---- */
    if (S.scrollOn && SEL.scroll.length) {
      var sw = Math.max(0, S.scrollW), thumb = S.scrollThumb || 'var(--border2,#2a2c34)', track = S.scrollTrack || 'transparent';
      var sels = SEL.scroll.join(',');
      // Chromium / WebKit
      css += sels + '::-webkit-scrollbar{width:' + sw + 'px;height:' + sw + 'px}';
      css += sels + '::-webkit-scrollbar-track{background:' + track + '}';
      css += sels + '::-webkit-scrollbar-thumb{background:' + thumb + ';border-radius:' + Math.max(0, S.scrollRadius) + 'px;border:2px solid ' + (track === 'transparent' ? 'rgba(0,0,0,0)' : track) + '}';
      css += sels + '::-webkit-scrollbar-corner{background:' + track + '}';
      // Firefox / modern standard
      var widthKw = sw === 0 ? 'none' : sw < 9 ? 'thin' : 'auto';
      css += sels + '{scrollbar-width:' + widthKw + ';scrollbar-color:' + thumb + ' ' + (track === 'transparent' ? 'transparent' : track) + '}';
    }
    if (S.bgImage) {
      css += '#app{position:relative;z-index:1}';
      css += SEL.bgSurfaces.join(',') + '{background-color:transparent!important;background-image:none!important}';
    }

    /* ---- special effects (skipped when bypassed; >0 = on) ---- */
    if (!S.sfxBypass) {
      if (S.neonAmt > 0) {
        var na = S.neonAmt;
        css += '.panel-card,.view-btn-group,.menu-pop{box-shadow:0 0 0 1px var(--accent-border),0 0 ' + px(14 * na) + ' var(--accent-bg),inset 0 0 ' + px(12 * na) + ' rgba(0,0,0,0.4)!important;border-color:var(--accent)!important}';
        css += '.pc-title,.header-logo{text-shadow:0 0 ' + px(8 * na) + ' var(--accent)}';
      }
      if (S.pulseAmt > 0) css += '.preset-card.active,.ch-item.glow,.view-btn.active{animation:uilab-pulse 1.8s ease-in-out infinite}';
    }

    /* ---- #app block: scale, filters, animations, font ---- */
    var app = [];
    // UI scale uses `zoom`: it reflows layout so nothing overflows or clips.
    // (transform:scale leaves an oversized layout box -> scrollbars/artifacts,
    // and would also make #app a containing block for the app's fixed overlays.)
    if (S.scale !== 1) app.push('zoom:' + S.scale);
    var f = [];
    if (!S.fxBypass) {
      if (S.hueRotate) f.push('hue-rotate(' + S.hueRotate + 'deg)');
      if (S.saturate !== 1) f.push('saturate(' + S.saturate + ')');
      if (S.contrast !== 1) f.push('contrast(' + S.contrast + ')');
      if (S.brightness !== 1) f.push('brightness(' + S.brightness + ')');
      if (S.blur) f.push('blur(' + S.blur + 'px)');
      if (S.invert) f.push('invert(' + S.invert + ')');
    }
    if (!S.sfxBypass && S.chroma)
      f.push('drop-shadow(' + S.chroma + 'px 0 rgba(255,0,40,0.6)) drop-shadow(-' + S.chroma + 'px 0 rgba(0,220,255,0.6))');
    if (f.length) app.push('filter:' + f.join(' '));
    var anims = [];
    if (!S.sfxBypass) {
      if (S.rainbowAmt > 0) anims.push('uilab-rainbow ' + (7 / S.rainbowAmt).toFixed(2) + 's linear infinite');
      if (S.glitchAmt > 0) anims.push('uilab-glitch ' + (1.6 / S.glitchAmt).toFixed(2) + 's steps(2,end) infinite');
    }
    if (anims.length) app.push('animation:' + anims.join(','));
    if (S.fontFamily) app.push('font-family:' + S.fontFamily);
    if (app.length) css += '#app{' + app.join(';') + '}';
    return css;
  }

  /* ---- overlays (scanlines / noise / vignette) -------------------------- */
  function overlay(id, on, styleText) {
    var el = document.getElementById(id);
    if (on) {
      if (!el) { el = document.createElement('div'); el.id = id; document.body.appendChild(el); }
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90000;' + styleText;
    } else if (el) { el.remove(); }
  }
  var NOISE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";
  function applyOverlays() {
    var fx = !S.fxBypass;
    overlay('uilab-scan', fx && S.scanlinesAmt > 0, 'background:repeating-linear-gradient(0deg,#000 0px,#000 1px,transparent 1px,transparent 3px);mix-blend-mode:multiply;opacity:' + Math.min(1, S.scanlinesAmt));
    overlay('uilab-noise', fx && S.noiseAmt > 0, 'background-image:' + NOISE + ';mix-blend-mode:overlay;opacity:' + Math.min(1, S.noiseAmt));
    overlay('uilab-vig', fx && S.vignetteAmt > 0, 'background:radial-gradient(ellipse at center,transparent 55%,#000 100%);opacity:' + Math.min(1, S.vignetteAmt));
  }

  /* ---- special-effects keyframes (injected once) ------------------------- */
  function ensureKeyframes() {
    if (document.getElementById('uilab-keyframes')) return;
    var k = document.createElement('style'); k.id = 'uilab-keyframes';
    k.textContent =
      '@keyframes uilab-rainbow{0%{filter:hue-rotate(0deg)}100%{filter:hue-rotate(360deg)}}' +
      '@keyframes uilab-glitch{0%,100%{transform:translate(0,0)}20%{transform:translate(calc(var(--uilab-gl,2px) * -1),calc(var(--uilab-gl,2px) * 0.5))}40%{transform:translate(var(--uilab-gl,2px),calc(var(--uilab-gl,2px) * -0.5))}60%{transform:translate(calc(var(--uilab-gl,2px) * -0.5),calc(var(--uilab-gl,2px) * -0.5))}80%{transform:translate(calc(var(--uilab-gl,2px) * 0.5),calc(var(--uilab-gl,2px) * 0.5))}}' +
      '@keyframes uilab-pulse{0%,100%{box-shadow:0 0 0 1px var(--accent-border),0 0 6px var(--accent-bg)}50%{box-shadow:0 0 0 1px var(--accent),0 0 calc(20px * var(--uilab-pulse,1)) var(--accent)}}' +
      '@keyframes uilab-flicker{0%,100%{opacity:.10}50%{opacity:.16}52%{opacity:.07}}' +
      '@keyframes uilab-grain{0%{transform:translate(0,0)}25%{transform:translate(-4%,2%)}50%{transform:translate(3%,-3%)}75%{transform:translate(-2%,4%)}100%{transform:translate(0,0)}}' +
      '@keyframes uilab-sweep{0%{transform:translateX(-120%) skewX(-18deg)}100%{transform:translateX(220%) skewX(-18deg)}}' +
      '@keyframes uilab-ind-spin{to{transform:rotate(360deg)}}' +
      '@keyframes uilab-ind-wobble{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}' +
      '@keyframes uilab-ind-pop{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}' +
      '@keyframes uilab-ind-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}' +
      '@keyframes uilab-ind-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}' +
      '@keyframes uilab-ind-heart{0%,30%,70%,100%{transform:scale(1)}15%,55%{transform:scale(1.15)}}' +
      '@keyframes uilab-ind-rainbow{to{filter:hue-rotate(360deg)}}' +
      '@keyframes uilab-ind-jelly{0%,100%{transform:scale(1,1)}25%{transform:scale(1.15,0.85)}50%{transform:scale(0.9,1.1)}75%{transform:scale(1.05,0.95)}}';
    document.head.appendChild(k);
  }

  /* ---- special-effects overlays (CRT / grain / light sweep) -------------- */
  function applyFx() {
    ensureKeyframes();
    var on = !S.sfxBypass;
    overlay('uilab-crt', on && S.crtAmt > 0, 'background:repeating-linear-gradient(0deg,rgba(0,0,0,0.22) 0px,rgba(0,0,0,0.22) 1px,transparent 1px,transparent 3px),radial-gradient(ellipse at center,transparent 60%,rgba(0,0,0,0.6) 100%);mix-blend-mode:multiply;opacity:' + Math.min(1, S.crtAmt) + ';animation:uilab-flicker .12s steps(2) infinite');
    overlay('uilab-grain', on && S.grainAmt > 0, 'background-image:' + NOISE + ';background-size:180px;opacity:' + Math.min(1, 0.18 * S.grainAmt).toFixed(3) + ';mix-blend-mode:overlay;animation:uilab-grain .5s steps(3) infinite');
    var sw = document.getElementById('uilab-sweep');
    if (on && S.sweepAmt > 0) {
      if (!sw) {
        sw = document.createElement('div'); sw.id = 'uilab-sweep';
        document.body.appendChild(sw);
      }
      sw.style.cssText = 'position:fixed;top:0;bottom:0;left:0;width:40%;pointer-events:none;z-index:90001;' +
        'opacity:' + Math.min(1, S.sweepAmt) + ';' +
        'background:linear-gradient(90deg,transparent,rgba(255,255,255,0.10),transparent);animation:uilab-sweep 4.5s ease-in-out infinite';
    } else if (sw) { sw.remove(); }
  }

  /* ---- loaded fonts ------------------------------------------------------ */
  function injectFont(family, url) {
    var id = 'uilab-font-' + family.replace(/[^a-z0-9]/gi, '');
    if (document.getElementById(id)) return;
    var link = document.createElement('link');
    link.id = id; link.rel = 'stylesheet';
    link.href = url || ('https://fonts.googleapis.com/css2?family=' +
      encodeURIComponent(family).replace(/%20/g, '+') + ':wght@300;400;500;600;700&display=swap');
    document.head.appendChild(link);
  }
  // the Google family referenced by a font stack like "'Roboto Mono', monospace"
  function gfFamilyOf(stack) { var m = (stack || '').match(/^\s*'([^']+)'/); return m && GOOGLE_FAMILIES[m[1]] ? m[1] : null; }
  function ensureFonts() {
    (S.loadedFonts || []).forEach(function (f) { injectFont(f.family, f.url); });
    // a preset Google font selected from the dropdown auto-loads its webfont
    var fam = gfFamilyOf(S.fontFamily);
    if (fam) injectFont(fam, '');
  }

  /* ---- inserted background asset ----------------------------------------- */
  function applyBackground() {
    var img = document.getElementById('uilab-bg'), scr = document.getElementById('uilab-bg-scrim');
    if (S.bgImage) {
      if (!img) { img = document.createElement('div'); img.id = 'uilab-bg'; document.body.insertBefore(img, document.body.firstChild); }
      var safe = String(S.bgImage).replace(/"/g, '%22');
      var tile = S.bgFit === 'repeat';
      img.style.cssText = 'position:fixed;inset:0;z-index:0;pointer-events:none;' +
        'background-image:url("' + safe + '");background-position:center;' +
        (tile ? 'background-repeat:repeat;background-size:auto;' : 'background-repeat:no-repeat;background-size:' + S.bgFit + ';') +
        'opacity:' + S.bgOpacity + ';' + (S.bgBlur ? 'filter:blur(' + S.bgBlur + 'px);transform:scale(1.04);' : '');
      if (S.bgScrim > 0) {
        if (!scr) { scr = document.createElement('div'); scr.id = 'uilab-bg-scrim'; document.body.insertBefore(scr, img.nextSibling); }
        scr.style.cssText = 'position:fixed;inset:0;z-index:0;pointer-events:none;background:rgba(0,0,0,' + S.bgScrim + ')';
      } else if (scr) { scr.remove(); }
    } else {
      if (img) img.remove(); if (scr) scr.remove();
    }
  }

  /* ---- animated accent --------------------------------------------------- */
  var accentTimer = null;
  function setAccentColor(c) {
    var r = document.documentElement.style;
    r.setProperty('--accent', c);
    if (/^#/.test(c)) { var rgb = hexToRgb(c); r.setProperty('--accent-bg', 'rgba(' + rgb + ',0.12)'); r.setProperty('--accent-border', 'rgba(' + rgb + ',0.4)'); }
    else { r.setProperty('--accent-bg', c.replace(/\)$/, ' / 0.12)')); r.setProperty('--accent-border', c.replace(/\)$/, ' / 0.4)')); }
  }
  function applyAnim() {
    var want = S.animateAccentAmt > 0 && !S.fxBypass;
    if (want && !accentTimer) {
      var t = 0;
      accentTimer = setInterval(function () {
        t += 0.02 * (S.animateAccentSpeed || 1);
        var cols = (S.animateAccentColors || []).filter(function (x) { return x; });
        var c;
        if (S.animateAccentMode === 'pulse' && cols.length >= 1) {
          var k = Math.sin(t) * 0.5 + 0.5;            // 0..1 ease
          c = lerpHex(cols[0], cols[1] || cols[0], k);
        } else if (S.animateAccentMode === 'cycle' && cols.length >= 1) {
          var n = cols.length, pos = (t * 0.5) % n, i = Math.floor(pos);
          c = lerpHex(cols[i], cols[(i + 1) % n], pos - i);
        } else {                                       // spectrum (full hue cycle)
          var hue = Math.round((t * 36) % 360), sat = Math.round(85 * Math.min(1, S.animateAccentAmt));
          c = 'hsl(' + hue + ',' + sat + '%,65%)';
        }
        setAccentColor(c);
      }, 50);
    } else if (!want && accentTimer) {
      clearInterval(accentTimer); accentTimer = null; applyVars();
    }
  }

  /* ---- master apply ------------------------------------------------------ */
  var styleEl;
  function ensureStyle() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'uilab-overrides';
      document.head.appendChild(styleEl);
    }
    return styleEl;
  }
  function apply() {
    ensureFonts();
    applyVars();
    ensureStyle().textContent = buildCSS();
    applyOverlays();
    applyBackground();
    applyFx();
    applyAnim();
    save();
    syncControls();
  }

  /* ---- teardown (full pristine) ----------------------------------------- */
  function teardown() {
    var r = document.documentElement.style;
    ['--accent', '--accent2', '--accent-bg', '--accent-border', '--sidebar-w',
      '--uilab-gl', '--uilab-pulse'].concat(PAL_VARS).forEach(function (v) { r.removeProperty(v); });
    if (styleEl) styleEl.textContent = '';
    ['uilab-scan', 'uilab-noise', 'uilab-vig', 'uilab-bg', 'uilab-bg-scrim',
      'uilab-crt', 'uilab-grain', 'uilab-sweep'].forEach(function (id) {
      var e = document.getElementById(id); if (e) e.remove();
    });
    Array.prototype.slice.call(document.querySelectorAll('link[id^="uilab-font-"]')).forEach(function (n) { n.remove(); });
    if (accentTimer) { clearInterval(accentTimer); accentTimer = null; }
    restoreIndividual();
  }

  /* ===================== PANEL UI ======================================== */
  var panel, fileInput, loadInput, mounted = false;
  var history = [], redoStack = [], mode = 'global', selectedPreset = null,
    blend = 1, blendBase = null, blendTarget = null,
    selectedEl = null, origStyles = [], pickBox = null, pickDot = null,
    indMap = (typeof WeakMap !== 'undefined' ? new WeakMap() : null),
    UPKEY = (CFG.presetsKey || 'uilab:presets'),
    locks = { accent: false, dark: false, hue: false, surfaces: false, shape: false };

  var PANEL_CSS =
    '#uilab-panel{position:fixed;top:0;right:0;width:320px;height:100vh;z-index:99999;' +
    'background:#15161c;border-left:1px solid #2a2c34;color:#cfd2dd;' +
    'font:13px/1.45 "Inter",system-ui,sans-serif;display:flex;flex-direction:column;' +
    'box-shadow:-8px 0 30px rgba(0,0,0,0.5);transform:translateX(100%);transition:transform .22s ease}' +
    '#uilab-panel.ul-left{transform:translateX(-100%)}' +
    '#uilab-panel.open{transform:none}' +
    '#uilab-panel.ul-left.open{transform:none}' +
    '#uilab-panel *{box-sizing:border-box}' +
    '.ul-head{display:flex;align-items:center;gap:8px;padding:8px 13px;border-bottom:1px solid #25272f;flex-shrink:0}' +
    '.ul-head .ul-logo{display:flex;align-items:center;gap:7px;flex:1;min-width:0}' +
    '.ul-head .ul-logo-icon{width:28px;height:28px;border-radius:7px;background:linear-gradient(135deg,#5b6bf8,#22d3ee);display:flex;align-items:center;justify-content:center;flex-shrink:0}' +
    '.ul-head .ul-logo-text{font:700 18px/1 "Inter",system-ui,sans-serif;color:#eceef5;letter-spacing:.01em}' +
    '.ul-head .ul-logo-ver{font:500 9px/1 "Inter",system-ui,sans-serif;color:#6f7384;letter-spacing:.03em;margin-left:2px}' +
    '.ul-scroll-arrow{background:#1e2028;border:1px solid #2a2c34;color:#6f7384;width:100%;height:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .12s}' +
    '.ul-scroll-arrow:hover{background:#282a34;color:#cfd2dd}' +
    /* about card (flip) */
    '.ul-about-wrap{perspective:600px;flex-shrink:0;margin:0 0 2px}' +
    '.ul-about{position:relative;width:100%;min-height:64px;transition:transform .5s ease;transform-style:preserve-3d;cursor:pointer}' +
    '.ul-about.flipped{transform:rotateY(180deg)}' +
    '.ul-about-front,.ul-about-back{backface-visibility:hidden;-webkit-backface-visibility:hidden;width:100%;padding:10px 13px;border-bottom:1px solid #25272f;background:#12131a}' +
    '.ul-about-front{display:flex;align-items:center;gap:10px}' +
    '.ul-about-front .ul-af-info{flex:1;min-width:0}' +
    '.ul-about-front .ul-af-title{font:700 16px/1.2 "Inter",system-ui,sans-serif;color:#eceef5}' +
    '.ul-about-front .ul-af-stats{font:400 10px/1.4 "Inter",system-ui,sans-serif;color:#6f7384;margin-top:3px}' +
    '.ul-about-front .ul-af-hint{font:italic 400 9px/1.3 "Inter",system-ui,sans-serif;color:#4a4d5e;margin-top:4px}' +
    '.ul-about-back{position:absolute;top:0;left:0;transform:rotateY(180deg);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 13px;text-align:center}' +
    '.ul-about-back .ul-ab-title{font:600 11px/1 "Inter",system-ui,sans-serif;color:#6f7384;text-transform:uppercase;letter-spacing:.06em}' +
    '.ul-about-back .ul-ab-row{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}' +
    '.ul-ab-btn{background:#1a1f3a;border:1px solid #303a6e;color:#8b96ff;border-radius:6px;padding:4px 10px;cursor:pointer;font:500 10px "Inter",system-ui,sans-serif;display:flex;align-items:center;gap:4px;transition:all .12s}' +
    '.ul-ab-btn:hover{background:#252c50;color:#b0b8ff;border-color:#4a58a0}' +
    '.ul-release-btn{background:#2a0a0a;border:2px solid #ff3b3b;color:#ff5252;border-radius:6px;padding:3px 8px;cursor:pointer;font:600 10px "Inter",system-ui,sans-serif;display:flex;align-items:center;gap:3px;box-shadow:0 0 10px rgba(255,59,59,.7),0 0 25px rgba(255,59,59,.45),0 0 50px rgba(255,59,59,.2);transition:all .15s;animation:ul-release-pulse 1.5s ease-in-out infinite}' +
    '@keyframes ul-release-pulse{0%,100%{box-shadow:0 0 10px rgba(255,59,59,.7),0 0 25px rgba(255,59,59,.45),0 0 50px rgba(255,59,59,.2)}50%{box-shadow:0 0 14px rgba(255,59,59,.9),0 0 35px rgba(255,59,59,.6),0 0 60px rgba(255,59,59,.3)}}' +
    '.ul-release-btn:hover{background:#ff3b3b;color:#fff;box-shadow:0 0 16px rgba(255,59,59,1),0 0 40px rgba(255,59,59,.7),0 0 70px rgba(255,59,59,.35)}' +
    '.ul-release-btn[hidden]{display:none}' +
    '.ul-x{background:none;border:none;color:#7c8092;cursor:pointer;font-size:16px;line-height:1;padding:3px 5px;border-radius:5px}' +
    '.ul-x:hover{background:#23252e;color:#fff}' +
    '.ul-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:6px 13px 32px}' +
    '.ul-body::-webkit-scrollbar{width:9px}.ul-body::-webkit-scrollbar-thumb{background:#2c2f3a;border-radius:5px;border:2px solid #15161c}' +
    '.ul-sec{border-top:1px solid #23252e;padding:10px 0 4px}' +
    '.ul-sec:first-child{border-top:none}' +
    '.ul-sec h4{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:#6f7384;margin:0 0 3px;cursor:pointer;display:flex;align-items:center;gap:6px;user-select:none}' +
    '.ul-sub{font-size:10px;color:#5d616f;line-height:1.35;margin:0 0 8px}' +
    '.ul-sec.col .ul-sub{display:none}' +
    '.ul-sec.col .ul-rows{display:none}' +
    '.ul-row{display:flex;align-items:center;gap:8px;margin:0 0 9px}' +
    '.ul-row label{flex:1;min-width:0;color:#a6aab8;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    /* fixed slider length so every slider is identical regardless of label/unit */
    '.ul-row input[type=range]{flex:0 0 104px;accent-color:#6b78f0;height:6px;cursor:pointer;border-radius:3px}' +
    '.ul-numwrap{position:relative;flex:0 0 58px;display:flex}' +
    '.ul-num{width:100%;text-align:right;background:#1d1f27;border:1px solid #313440;color:#dfe2ec;border-radius:5px;padding:3px 17px 3px 5px;font:inherit;font-size:10.5px;font-variant-numeric:tabular-nums;-moz-appearance:textfield}' +
    '.ul-num::-webkit-outer-spin-button,.ul-num::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}' +
    '.ul-num:focus{outline:none;border-color:#3b4ad0}' +
    /* unit now lives INSIDE the value box, right-aligned */
    '.ul-unit{position:absolute;right:6px;top:50%;transform:translateY(-50%);color:#6f7384;font-size:9px;pointer-events:none}' +
    '.ul-row input[type=color]{width:30px;height:22px;padding:0;border:1px solid #34373f;border-radius:5px;background:#15161c;cursor:pointer;flex-shrink:0}' +
    '.ul-row select{flex:1.4;background:#1d1f27;border:1px solid #313440;color:#dfe2ec;border-radius:6px;padding:4px 6px;font:inherit;cursor:pointer;min-width:0}' +
    '.ul-sw{position:relative;width:34px;height:18px;border-radius:10px;background:#33363f;cursor:pointer;flex-shrink:0;transition:background .15s}' +
    '.ul-sw::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#9aa0b2;transition:.15s}' +
    '.ul-sw.on{background:#3a46c8}.ul-sw.on::after{left:18px;background:#fff}' +
    '.ul-note{font-size:10px;color:#6f7384;line-height:1.4;margin:0 0 8px}' +
    '.ul-links{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:11px}' +
    '.ul-link{background:#1d1f27;border:1px solid #2e313c;color:#aeb3c2;border-radius:6px;padding:4px 8px;font-size:10px;cursor:pointer;transition:.13s}' +
    '.ul-link:hover{background:#262934;border-color:#3b4ad0;color:#fff}' +
    '.ul-link .k{color:#6b7cf0;font-size:8.5px;text-transform:uppercase;letter-spacing:.04em;margin-left:5px;opacity:.8}' +
    '.ul-mini{background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:6px;padding:5px 9px;font:inherit;font-size:10.5px;cursor:pointer;flex-shrink:0}' +
    '.ul-mini:hover{background:#262934;color:#fff}' +
    '.ul-mini.on{background:#2c39b8;border-color:#3a46c8;color:#fff}' +
    '.ul-mini .ms{font-size:14px;margin-right:2px}' +
    '.ul-url{flex:1.4;background:#1d1f27;border:1px solid #313440;color:#dfe2ec;border-radius:6px;padding:5px 7px;font:inherit;font-size:10.5px;outline:none;min-width:0}' +
    '.ul-foot{display:flex;gap:7px;padding:10px 13px;border-top:1px solid #25272f;flex-shrink:0}' +
    '.ul-btn{flex:1;background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:7px;padding:8px;font:inherit;font-size:11px;cursor:pointer;transition:.13s}' +
    '.ul-btn:hover{background:#262934;color:#fff}' +
    '.ul-btn.pri{background:#2c39b8;border-color:#3a46c8;color:#fff}.ul-btn.pri:hover{background:#3543d0}' +
    '.ul-filegrid{display:grid;grid-template-columns:1fr 1fr;gap:6px}' +
    '.ul-filegrid .ul-act.wide{grid-column:1/-1}' +
    '#uilab-toast{position:fixed;bottom:18px;right:340px;background:#222633;border:1px solid #3a46c8;color:#fff;padding:8px 14px;border-radius:8px;font:12px Inter,sans-serif;z-index:100001;opacity:0;transform:translateY(6px);transition:.2s;pointer-events:none}' +
    '#uilab-toast.show{opacity:1;transform:none}' +
    '#uilab-help{position:fixed;z-index:100002;max-width:230px;background:#1b1d26;border:1px solid #3a3f52;color:#cfd2dd;font:11px/1.45 Inter,sans-serif;padding:9px 11px;border-radius:8px;box-shadow:0 8px 26px rgba(0,0,0,.55);pointer-events:none;opacity:0;transition:opacity .12s;display:none}' +
    '#uilab-help.show{opacity:1;display:block}' +
    '#uilab-help b{color:#aeb6ff;display:block;margin-bottom:3px;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em}' +
    /* custom color popover (with an OK button to close it out) */
    '#uilab-cpop{position:fixed;z-index:100003;width:188px;background:#1b1d26;border:1px solid #3a3f52;border-radius:10px;padding:10px;box-shadow:0 10px 30px rgba(0,0,0,.6);display:none}' +
    '#uilab-cpop.show{display:block}' +
    '#uilab-cpop *{box-sizing:border-box}' +
    '.cp-sv{position:relative;width:168px;height:118px;border-radius:6px;cursor:crosshair}' +
    '.cp-hue{position:relative;width:168px;height:14px;border-radius:7px;margin-top:9px;cursor:pointer;background:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}' +
    '.cp-knob{position:absolute;width:12px;height:12px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.55);transform:translate(-50%,-50%);pointer-events:none}' +
    '.cp-hue .cp-knob{top:50%;width:14px;height:14px}' +
    '.cp-foot{display:flex;gap:6px;align-items:center;margin-top:9px}' +
    '.cp-hex{flex:1;min-width:0;background:#15161c;border:1px solid #313440;color:#dfe2ec;border-radius:6px;padding:5px 7px;font:inherit;font-size:11px;outline:none;text-transform:uppercase}' +
    '.cp-hex:focus{border-color:#3b4ad0}' +
    '.cp-ok{background:#2c39b8;border:1px solid #3a46c8;color:#fff;border-radius:6px;padding:5px 14px;font:inherit;font-size:11px;cursor:pointer}' +
    '.cp-ok:hover{background:#3543d0}' +
    /* mode segmented + quick action grid + blend + user presets */
    '.ul-seg{display:flex;background:#1b1d24;border:1px solid #2b2e38;border-radius:8px;padding:2px;gap:2px;margin:0 0 9px}' +
    '.ul-seg button{flex:1;background:none;border:none;color:#9aa0b2;font:inherit;font-size:11px;padding:6px;border-radius:6px;cursor:pointer}' +
    '.ul-seg button.on{background:#2c39b8;color:#fff}' +
    '.ul-seg button[data-mode="individual"].on{background:#13a85a}' +
    '.ul-mode-note{font-size:10px;color:#56d18a;margin:0 0 9px;display:none}' +
    '#uilab-panel.mode-ind .ul-mode-note{display:block}' +
    '.ul-acts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:9px 0 2px}' +
    '.ul-act{background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:7px;padding:7px 6px;font:inherit;font-size:10.5px;cursor:pointer;transition:.13s;display:flex;align-items:center;justify-content:center;gap:5px}' +
    '.ul-act:hover{background:#262934;color:#fff;border-color:#3b4ad0}' +
    '.ul-act.wide{grid-column:1/-1;width:100%}' +
    '.ul-act.danger:hover{border-color:#c8434f;color:#ff9aa6}' +
    '.ul-act.pri-act{background:#2c39b8;border-color:#3a46c8;color:#fff}.ul-act.pri-act:hover{background:#3543d0;color:#fff}' +
    '.ul-locks{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:9px 0 2px}' +
    '.lk-label{font-size:10px;color:#6f7384;width:100%;margin-bottom:1px}' +
    '.ul-lock{background:#1b1d24;border:1px solid #2b2e38;color:#9aa0b2;border-radius:20px;padding:4px 10px;font:inherit;font-size:10px;cursor:pointer;transition:.13s}' +
    '.ul-lock:hover{border-color:#3b4ad0;color:#fff}' +
    '.ul-lock.on{background:#13a85a;border-color:#13a85a;color:#04210f;font-weight:600}' +
    '.ul-up{display:flex;align-items:center;gap:6px;background:#191b22;border:1px solid #2a2d36;border-radius:7px;padding:5px 6px 5px 9px;margin-bottom:5px}' +
    '.ul-up span{flex:1;font-size:11px;color:#c8ccd6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}' +
    '.ul-up button{background:none;border:none;color:#6f7384;cursor:pointer;font-size:13px;padding:2px 5px;border-radius:5px}.ul-up button:hover{color:#ff6b8a;background:#2a1d22}' +
    '.ul-ind{border-top:1px solid #23252e;padding:10px 0 4px}' +
    '.ul-ind .pick-hint{font-size:10.5px;color:#56d18a;line-height:1.4;margin-bottom:9px}' +
    '.ul-ind.disabled{opacity:.45}' +
    '.ul-ind.disabled .ul-rows{pointer-events:none}' +
    '.ul-igroup{font-size:9.5px;text-transform:uppercase;letter-spacing:.06em;color:#5d616f;margin:8px 0 6px;border-top:1px dashed #25272f;padding-top:7px}' +
    '.ul-pad{width:74px;height:74px;border:1px solid #34373f;border-radius:8px;background:#1a1c24;position:relative;cursor:crosshair;flex-shrink:0}' +
    '.ul-pad .pad-dot{position:absolute;width:8px;height:8px;border-radius:50%;background:var(--accent,#5b6bf8);transform:translate(-50%,-50%);box-shadow:0 0 6px var(--accent,#5b6bf8)}' +
    '.ul-pad .pad-line{position:absolute;left:50%;top:50%;height:2px;background:linear-gradient(90deg,transparent,var(--accent,#5b6bf8));transform-origin:left center}' +
    '.ul-things{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:4px}' +
    '.ul-thing{background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:6px;padding:6px 5px;font:inherit;font-size:10px;cursor:pointer}' +
    '.ul-thing:hover{background:#262934;color:#fff;border-color:#3b4ad0}' +
    /* live element picker */
    '#uilab-pick-box{position:fixed;z-index:99990;pointer-events:none;border:2px solid #2bff88;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.4),0 0 14px rgba(43,255,136,.7),inset 0 0 12px rgba(43,255,136,.25);background:rgba(43,255,136,.06);transition:all .04s linear;display:none}' +
    /* once locked, the box becomes the interaction surface — drag to move,
     * corner handles to resize, top handle to rotate (twist) */
    '#uilab-pick-box.locked{border-style:solid;border-color:#13c46a;pointer-events:auto;cursor:move;box-shadow:0 0 0 1px rgba(0,0,0,.5),0 0 18px rgba(43,255,136,.9);transition:none;background:transparent}' +
    '#uilab-pick-box .tag{position:absolute;top:-18px;left:-2px;background:#13c46a;color:#04210f;font:600 9px Inter,sans-serif;padding:1px 6px;border-radius:4px;white-space:nowrap;pointer-events:none}' +
    '#uilab-pick-box .handle{position:absolute;width:10px;height:10px;background:#04210f;border:2px solid #2bff88;border-radius:50%;box-shadow:0 0 6px rgba(43,255,136,.9);display:none}' +
    '#uilab-pick-box.locked .handle{display:block}' +
    '#uilab-pick-box .h-nw{top:-6px;left:-6px;cursor:nwse-resize}' +
    '#uilab-pick-box .h-ne{top:-6px;right:-6px;cursor:nesw-resize}' +
    '#uilab-pick-box .h-sw{bottom:-6px;left:-6px;cursor:nesw-resize}' +
    '#uilab-pick-box .h-se{bottom:-6px;right:-6px;cursor:nwse-resize}' +
    '#uilab-pick-box .h-rot{top:-26px;left:50%;transform:translateX(-50%);cursor:grab;background:#2bff88;border-color:#04210f}' +
    '#uilab-pick-box .h-rot::after{content:"";position:absolute;top:9px;left:50%;width:2px;height:14px;background:#2bff88;transform:translateX(-50%)}' +
    '#uilab-pick-dot{position:fixed;z-index:99991;pointer-events:none;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle,#7dffba,#2bff88 55%,transparent 72%);box-shadow:0 0 12px 3px rgba(43,255,136,.8);transform:translate(-50%,-50%);display:none}' +
    'body.uilab-picking{cursor:crosshair!important}' +
    /* paint-bucket fill tool */
    '.ul-icobtn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:22px;background:#1d1f27;border:1px solid #2e313c;color:#aeb3c2;border-radius:5px;cursor:pointer;flex-shrink:0;padding:0}' +
    '.ul-icobtn:hover{background:#262934;color:#fff;border-color:#3b4ad0}' +
    '.ul-icobtn.on{background:#13a85a;border-color:#2bff88;color:#fff}' +
    '.ul-icobtn svg{width:14px;height:14px;display:block}' +
    'body.uilab-filling,body.uilab-filling *{cursor:crosshair!important}' +
    '#uilab-fill-box{position:fixed;z-index:99990;pointer-events:none;border:2px solid #2bff88;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.4),0 0 14px rgba(43,255,136,.55);background:rgba(43,255,136,.1);transition:all .04s linear;display:none}' +
    '#uilab-fill-box .tag{position:absolute;top:-18px;left:-2px;background:#2bff88;color:#04210f;font:600 9px Inter,sans-serif;padding:1px 6px;border-radius:4px;white-space:nowrap}' +
    /* Google Material Symbols icon font + icon picker */
    '.ms{font-family:"Material Symbols Outlined";font-weight:400;font-style:normal;font-size:16px;line-height:1;letter-spacing:normal;text-transform:none;display:inline-block;white-space:nowrap;direction:ltr;-webkit-font-feature-settings:"liga";font-feature-settings:"liga";-webkit-font-smoothing:antialiased;vertical-align:middle}' +
    '.ul-act .ms,.ul-btn .ms{font-size:15px;margin-right:2px}' +
    '#uilab-iconpop{position:fixed;z-index:100003;width:236px;background:#1b1d26;border:1px solid #3a3f52;border-radius:10px;padding:9px;box-shadow:0 10px 30px rgba(0,0,0,.6);display:none}' +
    '#uilab-iconpop.show{display:block}' +
    '#uilab-iconpop .ip-search{width:100%;background:#15161c;border:1px solid #313440;color:#dfe2ec;border-radius:6px;padding:5px 7px;font:inherit;font-size:11px;outline:none;margin-bottom:7px}' +
    '#uilab-iconpop .ip-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:3px;max-height:200px;overflow-y:auto}' +
    '#uilab-iconpop .ip-ico{display:flex;align-items:center;justify-content:center;height:32px;background:#1d1f27;border:1px solid #2a2d36;border-radius:6px;color:#c5c9d4;cursor:pointer}' +
    '#uilab-iconpop .ip-ico:hover{background:#2c39b8;color:#fff;border-color:#3a46c8}' +
    '#uilab-iconpop .ip-ico .ms{font-size:19px}' +
    '.ul-menu{position:absolute;z-index:100004;background:#1b1d26;border:1px solid #3a3f52;border-radius:8px;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.55);display:none}' +
    '.ul-menu.show{display:block}' +
    '.ul-menu button{display:flex;align-items:center;gap:7px;width:100%;background:none;border:none;color:#c5c9d4;font:inherit;font-size:11px;padding:6px 10px;border-radius:5px;cursor:pointer;white-space:nowrap}' +
    '.ul-menu button:hover{background:#262934;color:#fff}' +
    /* "Lab Settings" — UI Lab's own settings, visually distinct from theming
     * sections (amber accent vs the usual blue) so they can't be confused. */
    '.ul-sec.ul-labsec{background:linear-gradient(180deg,rgba(43,255,136,0.05),transparent 60%);border-top:1px solid #1f4a2f;margin-top:6px;border-radius:6px;padding-left:9px;padding-right:9px}' +
    '.ul-sec.ul-labsec h4{color:#2bff88}' +
    '.ul-sec.ul-labsec .ul-sub{color:#7a9d8a}' +
    '.ul-sec.ul-labsec input[type=range]{accent-color:#2bff88}' +
    '.ul-sec.ul-labsec .ul-num:focus{border-color:#2bff88}' +
    '.ul-sec.ul-labsec .ul-sw.on{background:#13a85a}' +
    /* install dialog (editable snippet) */
    '#uilab-install{position:fixed;inset:0;z-index:100005;display:none;align-items:center;justify-content:center;background:rgba(4,5,12,.65);backdrop-filter:blur(4px)}' +
    '#uilab-install.show{display:flex}' +
    '#uilab-install .box{width:min(560px,92vw);max-height:88vh;display:flex;flex-direction:column;background:#15161c;border:1px solid #3a3f52;border-radius:12px;box-shadow:0 16px 50px rgba(0,0,0,.7)}' +
    '#uilab-install h3{font:600 12px/1 Inter,sans-serif;color:#eceef5;padding:13px 16px;border-bottom:1px solid #25272f;display:flex;align-items:center;gap:8px}' +
    '#uilab-install h3 .x{margin-left:auto;background:none;border:none;color:#7c8092;cursor:pointer;font-size:18px;line-height:1;padding:0 4px;border-radius:4px}' +
    '#uilab-install h3 .x:hover{background:#23252e;color:#fff}' +
    '#uilab-install .sub{padding:8px 16px 0;color:#6f7384;font-size:11px;line-height:1.5}' +
    '#uilab-install .sub b{color:#aeb3c2}' +
    '#uilab-install textarea{flex:1;margin:10px 16px;background:#0e0f15;border:1px solid #2a2d36;color:#dfe2ec;font:11px/1.55 ui-monospace,Consolas,monospace;padding:10px 12px;border-radius:8px;outline:none;resize:vertical;min-height:160px;tab-size:2}' +
    '#uilab-install textarea:focus{border-color:#3b4ad0}' +
    '#uilab-install .row{display:flex;align-items:center;gap:6px;padding:8px 16px 14px;flex-wrap:wrap}' +
    '#uilab-install .row .grow{flex:1}' +
    '#uilab-install .preset-sel{background:#1d1f27;border:1px solid #313440;color:#dfe2ec;font:inherit;font-size:11px;padding:5px 8px;border-radius:6px;outline:none;cursor:pointer}' +
    '.uilab-inserted{box-sizing:border-box}';

  /* ---- control builders -------------------------------------------------- */
  function slider(key, label, min, max, step, unit) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="range" data-k="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      '<span class="ul-numwrap"><input type="number" class="ul-num" data-num="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      (unit ? '<span class="ul-unit">' + unit + '</span>' : '') + '</span></div>';
  }
  function color(key, label) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="color" data-c="' + key + '"></div>';
  }
  function toggleRow(key, label) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<div class="ul-sw" data-t="' + key + '"></div></div>';
  }
  /* Lab-settings slider — bound to L, not S, so it survives Reset/Disable */
  function lslider(key, label, min, max, step, unit) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="range" data-lk="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      '<span class="ul-numwrap"><input type="number" class="ul-num" data-lknum="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      (unit ? '<span class="ul-unit">' + unit + '</span>' : '') + '</span></div>';
  }
  function ltoggle(key, label) {
    return '<div class="ul-row"><label>' + label + '</label><div class="ul-sw" data-lt="' + key + '"></div></div>';
  }
  function sec(title, sub, help, rows, collapsed) {
    return '<div class="ul-sec' + (collapsed ? ' col' : '') + '" data-help="' + (help || '').replace(/"/g, '&quot;') + '">' +
      '<h4 data-sec>' + title + '<span class="chev" style="margin-left:auto;opacity:.6">' + icon('expand_more', 16) + '</span></h4>' +
      '<div class="ul-sub">' + sub + '</div>' +
      '<div class="ul-rows">' + rows + '</div></div>';
  }

  function presetOptions() {
    var built = Object.keys(PRESETS).map(function (n) {
      return '<option value="' + n + '">' + n + '</option>';
    }).join('');
    var up = getUserPresets(), names = Object.keys(up);
    var mine = names.length ? '<optgroup label="My presets">' + names.map(function (n) {
      return '<option value="' + n.replace(/"/g, '&quot;') + '">' + n + '</option>';
    }).join('') + '</optgroup>' : '';
    return '<option value="" disabled selected>Choose a preset…</option>' + built + mine;
  }

  function buildPanel() {
    ensureMSFont();
    var st = document.createElement('style');
    st.id = 'uilab-style'; st.textContent = PANEL_CSS;
    document.head.appendChild(st);

    panel = document.createElement('div');
    panel.id = 'uilab-panel';

    panel.innerHTML =
      '<div class="ul-head">' +
      '<div class="ul-logo"><span class="ul-logo-icon">' + icon('palette', 14) + '</span>' +
      '<span class="ul-logo-text">UI Lab</span><span class="ul-logo-ver">v0.9</span></div>' +
      '<button class="ul-release-btn" id="ul-release" hidden data-act="release" title="Release Individual mode">' + icon('deselect', 13) + 'Release</button>' +
      '<button class="ul-x" title="Close">' + icon('close', 17) + '</button></div>' +

      '<div class="ul-about-wrap"><div class="ul-about" id="ul-about">' +
      '<div class="ul-about-front">' +
      '<span class="ul-logo-icon" style="width:36px;height:36px;border-radius:9px">' + icon('palette', 20) + '</span>' +
      '<div class="ul-af-info"><div class="ul-af-title">UI Lab <span style="font-size:10px;font-weight:500;color:#6f7384">v0.9.1</span></div>' +
      '<div class="ul-af-stats" id="ul-about-stats">Build 20260629 · Single-file · Non-destructive</div>' +
      '<div class="ul-af-hint">Click this panel for more details</div></div></div>' +
      '<div class="ul-about-back">' +
      '<div class="ul-ab-title">Support &amp; Contact</div>' +
      '<div class="ul-ab-row">' +
      '<button class="ul-ab-btn" data-about="email">' + icon('mail', 13) + 'Email me</button>' +
      '<button class="ul-ab-btn" data-about="tip-cashapp">' + icon('payments', 13) + 'Cash App</button>' +
      '<button class="ul-ab-btn" data-about="tip-btc">' + icon('currency_bitcoin', 13) + 'Bitcoin</button>' +
      '<button class="ul-ab-btn" data-about="tip-xmr">' + icon('toll', 13) + 'XMR</button>' +
      '</div><div class="ul-af-hint" style="color:#4a4d5e;margin-top:2px">Click to flip back</div>' +
      '</div></div></div>' +

      '<button class="ul-scroll-arrow" data-scroll="up">' + icon('keyboard_arrow_up', 14) + '</button>' +
      '<div class="ul-body">' +

      '<div class="ul-seg"><button data-mode="global" class="on">Global</button>' +
      '<button data-mode="individual">Individual</button></div>' +
      '<div class="ul-mode-note">Individual mode: click an element, then edit just that element below with the full control set. Switch to <b>Global</b> to change everything again.</div>' +

      // FILE panel
      sec('File',
        'Load / save a look, step history, reset or export.',
        'Load and Save read/write a .json file on disk holding the current look (and your saved presets). Undo/Redo step through changes this session. Reset returns to the app baseline; Disable fully removes UI Lab so the app is byte-for-byte original. Copy CSS copies the generated :root variables + override rules to your clipboard so you can paste them into your app\'s stylesheet and bake the look in.',
        '<div class="ul-filegrid">' +
        '<button class="ul-act" data-act="load">' + icon('folder_open') + 'Load</button>' +
        '<button class="ul-act" data-act="save">' + icon('save') + 'Save</button>' +
        '<button class="ul-act" data-act="getsnippet">' + icon('integration_instructions') + 'Add to project</button>' +
        '<button class="ul-act" data-act="getfile">' + icon('download') + 'ui-lab.js</button>' +
        '<button class="ul-act" data-act="undo">' + icon('undo') + 'Undo</button>' +
        '<button class="ul-act" data-act="redo">' + icon('redo') + 'Redo</button>' +
        '<button class="ul-act" data-act="reset">' + icon('restart_alt') + 'Reset</button>' +
        '<button class="ul-act danger" data-act="disable">' + icon('power_settings_new') + 'Disable</button>' +
        '<button class="ul-act wide pri-act" data-act="copy">' + icon('content_copy') + 'Save / Bake CSS…</button>' +
        '</div>' +
        '<div class="ul-note">Save / Bake CSS… opens a menu: <b>Copy</b> (clipboard), <b>Save</b> (.css file), or <b>Bake into a file</b> (writes the look into a CSS file you choose, wrapped in /* UI Lab */ markers so re-baking replaces the previous block). <b>Add to project</b> opens an editable install snippet.</div>') +

      // PRESETS
      sec('Presets',
        'Pick a starting look, then blend it toward the default.',
        'Choose from 20 built-in presets (plus any you save). The Blend slider crossfades every number and color between the app default (0%) and the chosen preset (100%). Save names the current look; saved presets live in your browser (localStorage) and also travel inside Save/Load files.',
        '<div class="ul-row"><label>Preset</label><select id="ul-preset-sel" data-presetsel>' + presetOptions() + '</select></div>' +
        '<div class="ul-row"><label>Blend default↔preset</label>' +
        '<input type="range" data-blend min="0" max="1" step="0.01" value="1">' +
        '<span class="ul-numwrap"><input type="number" class="ul-num" data-blendnum min="0" max="100" step="1" value="100"><span class="ul-unit">%</span></span></div>' +
        '<div class="ul-acts">' +
        '<button class="ul-act" data-x="nudge">' + icon('auto_fix_high') + 'Slightly change</button>' +
        '<button class="ul-act" data-x="random">' + icon('casino') + 'Randomize all</button>' +
        '<button class="ul-act wide" data-x="randomone">' + icon('shuffle') + 'Randomize one</button>' +
        '</div>' +
        '<div class="ul-locks"><span class="lk-label">Keep while randomizing:</span>' +
        '<button class="ul-lock" data-lock="accent">Color</button>' +
        '<button class="ul-lock" data-lock="dark">Shade</button>' +
        '<button class="ul-lock" data-lock="hue">Hue</button>' +
        '<button class="ul-lock" data-lock="surfaces">Surfaces</button>' +
        '<button class="ul-lock" data-lock="shape">Shape</button>' +
        '</div>' +
        '<div class="ul-row" style="margin-top:9px"><input class="ul-url" id="ul-preset-name" type="text" placeholder="my preset name…">' +
        '<button class="ul-mini" data-x="savepreset">Save</button></div>' +
        '<div id="ul-userpresets"></div>') +

      // LAYOUT
      sec('Layout &amp; Spacing',
        'Density, corner radius, borders, UI scale, sidebar, font.',
        'Density multiplies padding and gaps (0.5 = very tight, 3.0 = very roomy). Corner radius and border width reshape containers and controls. UI scale zooms the whole app (using transform-scale with size compensation so nothing is clipped). Sidebar width and Font round it out.',
        slider('density', 'Density', 0.5, 3.0, 0.05) +
        slider('radius', 'Corner radius', 0, 22, 1, 'px') +
        slider('borderW', 'Border width', 0, 3, 0.5, 'px') +
        slider('scale', 'UI scale', 0.7, 1.3, 0.01, '×') +
        slider('sidebarW', 'Sidebar width', 180, 360, 2, 'px') +
        '<div class="ul-row"><label>Font</label><select data-sel="fontFamily">' +
        fontOptions() +
        '</select></div>' +
        '<div class="ul-row"><label>Load font</label><input class="ul-url" id="ul-font-name" type="text" placeholder="any Google font name…">' +
        '<button class="ul-mini" data-x="loadfont">Load</button></div>') +

      // SCROLLBAR — custom width / radius / thumb + track color
      sec('Scrollbar',
        'Restyle the app\'s scrollbars (width, radius, colors).',
        'Customizes scrollbars on the host app\'s scroll containers (sidebar, main, .sidebar-scroll). Off by default — flip the toggle to enable. Targets are configurable via UILAB_CONFIG.sel.scroll. Restored cleanly on Reset / Disable.',
        toggleRow('scrollOn', 'Customize') +
        slider('scrollW', 'Width', 0, 22, 1, 'px') +
        slider('scrollRadius', 'Thumb radius', 0, 12, 1, 'px') +
        color('scrollThumb', 'Thumb color') +
        color('scrollTrack', 'Track color'), true) +

      // COLOR
      sec('Color',
        'Accent colors, a flat surface fill, and text color.',
        'Accent and Accent 2 drive highlights, active states and gradients. Surface fill paints every background surface a single flat color (a quick alternative to the HSL palette in Surfaces); toggle Fill on to use it. Text color overrides the primary text shade. Use the Fill picker like a paint-bucket for the whole app chrome.',
        color('accent', 'Accent') +
        color('accent2', 'Accent 2') +
        '<div class="ul-row"><label>Surface fill</label><input type="color" data-c="fillColor">' +
        '<button class="ul-icobtn" data-act="fillpick" title="Paint bucket — click, then click an area in the app to fill it with this color">' +
        icon('format_color_fill', 15) + '</button>' +
        '<div class="ul-sw" data-t="fillOn"></div></div>' +
        '<div class="ul-note">Fill toggle paints every surface; the paint-bucket fills one area you click (reversible).</div>' +
        color('textColor', 'Text color')) +

      // SURFACES
      sec('Surfaces',
        'Generate a full dark palette from hue / saturation / darkness.',
        'When Generate palette is on, UI Lab derives every background, border and text shade from a single hue, saturation and darkness — a fast way to recolor the whole app. (Surface fill in the Color panel overrides this when enabled.)',
        toggleRow('paletteOn', 'Generate palette') +
        slider('h', 'Base hue', 0, 360, 1, '°') +
        slider('s', 'Saturation', 0, 60, 1) +
        slider('l', 'Darkness', 2, 22, 0.5)) +

      // DEPTH
      sec('Depth &amp; Impact',
        'Shadow depth, accent glow strength, gradients on/off.',
        'Shadow depth controls card/popover drop shadows. Accent glow lights up active items with a ring + halo (the ring is drawn so it is never clipped — solid all the way around). Gradients toggles subtle gradient fills on toolbars and chips.',
        slider('shadow', 'Shadow depth', 0, 2.5, 0.1) +
        slider('glow', 'Accent glow', 0, 6, 0.1) +
        toggleRow('gradients', 'Gradients')) +

      // ASSETS
      sec('Assets',
        'Insert a background image from a library, file, or URL.',
        'Open a free / open-source asset library in a new tab, download something, then insert it as a full-screen background via Image… (local file) or a pasted URL. Tune fit, opacity, darken scrim and blur. The background sits behind app surfaces and is removed cleanly on Reset / Disable.',
        '<div class="ul-links">' +
        ASSET_SITES.map(function (a) {
          return '<button class="ul-link" data-open="' + a[1] + '">' + a[0] + '<span class="k">' + a[2] + '</span></button>';
        }).join('') + '</div>' +
        '<div class="ul-row"><label>Background</label>' +
        '<button class="ul-mini" data-act="bgfile">Image…</button>' +
        '<button class="ul-mini" data-act="bgclear">Clear</button></div>' +
        '<div class="ul-row"><label>or URL</label><input class="ul-url" type="text" data-url="bgImage" placeholder="https://…"></div>' +
        '<div class="ul-row"><label>Fit</label><select data-sel="bgFit">' +
        '<option value="cover">Cover</option><option value="contain">Contain</option><option value="repeat">Tile</option>' +
        '</select></div>' +
        slider('bgOpacity', 'Image opacity', 0, 1, 0.05) +
        slider('bgScrim', 'Darken', 0, 0.9, 0.05) +
        slider('bgBlur', 'Image blur', 0, 12, 0.5, 'px') +
        '<button class="ul-act wide" id="ul-randasset" data-x="randasset" style="display:none;margin-top:4px">' + icon('casino') + 'Randomize asset</button>', true) +

      // EFFECTS
      sec('Effects',
        'Color filters and texture overlays — slider to the left = off.',
        'CSS filters (hue, saturation, contrast, brightness, blur, invert) applied to the whole app, plus texture overlays (scanlines, noise, vignette, animated accent). Each is a single slider — drag it to zero to turn that effect off (no separate switch). Flip Bypass all to silence the whole section at once without losing your values.',
        toggleRow('fxBypass', 'Bypass all') +
        slider('hueRotate', 'Hue rotate', 0, 720, 1, '°') +
        slider('saturate', 'Saturate', 0, 5, 0.05) +
        slider('contrast', 'Contrast', 0.5, 3.6, 0.02) +
        slider('brightness', 'Brightness', 0.5, 3.2, 0.02) +
        slider('blur', 'Blur', 0, 12, 0.2, 'px') +
        slider('invert', 'Invert', 0, 2, 0.05) +
        slider('scanlinesAmt', 'Scanlines', 0, 2, 0.05) +
        slider('noiseAmt', 'Noise', 0, 2, 0.05) +
        slider('vignetteAmt', 'Vignette', 0, 2, 0.05) +
        slider('animateAccentAmt', 'Animate accent', 0, 2, 0.05) +
        '<div class="ul-row"><label>· Animate mode</label><select data-sel="animateAccentMode">' +
        '<option value="spectrum">Spectrum (full hue)</option><option value="pulse">Pulse 2 colors</option><option value="cycle">Cycle colors</option></select></div>' +
        '<div class="ul-row"><label>· Animate colors</label>' +
        '<input type="color" data-anim="0"><input type="color" data-anim="1"><input type="color" data-anim="2"></div>' +
        slider('animateAccentSpeed', 'Animate speed', 0.2, 4, 0.1, '×'), true) +

      // SPECIAL EFFECTS
      sec('Special Effects',
        'Showy effects — slider to the left = off.',
        'Heavier, animated effects: neon edges, chromatic aberration, rainbow cycle, glitch, CRT, film grain, light sweep and pulse glow. Each is a single intensity slider — drag it to zero to turn the effect off (no separate switch). Bypass all silences the whole section while keeping your values.',
        toggleRow('sfxBypass', 'Bypass all') +
        slider('neonAmt', 'Neon edges', 0, 4, 0.05) +
        slider('chroma', 'Chromatic aberration', 0, 12, 0.5, 'px') +
        slider('rainbowAmt', 'Rainbow cycle', 0, 4, 0.05) +
        slider('glitchAmt', 'Glitch', 0, 4, 0.05) +
        slider('crtAmt', 'CRT screen', 0, 3, 0.05) +
        slider('grainAmt', 'Film grain', 0, 4, 0.05) +
        slider('sweepAmt', 'Light sweep', 0, 3, 0.05) +
        slider('pulseAmt', 'Pulse glow', 0, 4, 0.05), true) +

      // INDIVIDUAL
      '<div class="ul-sec ul-ind disabled" id="ul-ind" data-help="Pick any element in the app, then restyle just that one element with the full control set — geometry, colors, gradient fill, depth, transform and filters. Edits are inline and reversible (Reset element / Disable).">' +
      '<h4 data-sec>Individual edit<span class="chev" style="margin-left:auto;opacity:.6">' + icon('expand_more', 16) + '</span></h4>' +
      '<div class="ul-sub">Click an element, then style just that one.</div>' +
      '<div class="ul-rows" id="ul-ind-body">' +
      '<div class="pick-hint">Switch to <b>Individual</b> mode, then click any element in the app. The green box latches onto what your pointer finds.</div>' +
      moveTransformHTML(false) +
      '</div></div>' +

      // LAB SETTINGS — UI Lab's own knobs (distinct green styling, always last)
      '<div class="ul-sec ul-labsec col" data-help="These settings are for UI Lab itself, not your app. Change how the panel looks and feels — its opacity, contrast, scale, which side it docks on, and whether hover help popups are shown. Persisted separately so Reset/Disable on the app does not wipe them.">' +
      '<h4 data-sec>' + icon('tune', 14) + ' UI Lab Settings<span class="chev" style="margin-left:auto;opacity:.6">' + icon('expand_more', 16) + '</span></h4>' +
      '<div class="ul-sub">UI Lab\'s own knobs — not the app\'s look.</div>' +
      '<div class="ul-rows">' +
      lslider('panelOpacity', 'Panel transparency', 0.3, 1, 0.02) +
      lslider('panelContrast', 'Panel contrast', 0.7, 1.6, 0.02, '×') +
      lslider('panelScale', 'Panel scale', 0.8, 1.3, 0.02, '×') +
      '<div class="ul-row"><label>Dock side</label><select data-lsel="side">' +
      '<option value="right">Right</option><option value="left">Left</option></select></div>' +
      ltoggle('helpOn', 'Hover help popups') +
      lslider('helpOpacity', 'Help transparency', 0.3, 1, 0.02) +
      ltoggle('snapEnabled', 'Snap to grid') +
      '<div class="ul-row"><label>· Grid size</label>' +
      '<input type="range" data-lk="snapSize" min="1" max="50" step="1">' +
      '<span class="ul-numwrap"><input type="number" class="ul-num" data-lknum="snapSize" min="1" max="50" step="1"><span class="ul-unit">px</span></span></div>' +
      '<div class="ul-row"><label>· Quick sizes</label>' +
      '<button class="ul-mini" data-act="snap" data-snap="4">4</button>' +
      '<button class="ul-mini" data-act="snap" data-snap="8">8</button>' +
      '<button class="ul-mini" data-act="snap" data-snap="10">10</button>' +
      '<button class="ul-mini" data-act="snap" data-snap="16">16</button>' +
      '<button class="ul-mini" data-act="snap" data-snap="24">24</button></div>' +
      '<div class="ul-row"><label>· Rotation snap</label>' +
      '<input type="range" data-lk="snapAngle" min="0" max="90" step="5">' +
      '<span class="ul-numwrap"><input type="number" class="ul-num" data-lknum="snapAngle" min="0" max="90" step="5"><span class="ul-unit">°</span></span></div>' +
      '<button class="ul-act wide" data-act="resetlab" style="margin-top:4px">' + icon('restart_alt', 14) + 'Reset UI Lab settings</button>' +
      '<div class="ul-note" style="margin-top:8px">Snap applies to <b>drag-to-move</b>, <b>resize handles</b>, and <b>arrow-key nudges</b> in Individual edit. Snap-only — no visible grid. Rotation snap 0 = off.</div>' +
      '<div class="ul-note">Hotkey: <b>' + L.hotkey + '</b> toggles UI Lab. Settings here persist across Reset / Disable.</div>' +
      '</div></div>' +

      '</div>' +
      '<button class="ul-scroll-arrow" data-scroll="down">' + icon('keyboard_arrow_down', 14) + '</button>';

    document.body.appendChild(panel);

    // scroll arrows
    panel.querySelectorAll('[data-scroll]').forEach(function (b) {
      b.addEventListener('click', function () {
        var body = panel.querySelector('.ul-body');
        if (body) body.scrollBy({ top: b.getAttribute('data-scroll') === 'up' ? -200 : 200, behavior: 'smooth' });
      });
    });

    // about card flip
    var aboutCard = panel.querySelector('#ul-about');
    if (aboutCard) {
      aboutCard.addEventListener('click', function (e) {
        if (e.target.closest('[data-about]')) return;
        aboutCard.classList.toggle('flipped');
      });
      aboutCard.querySelectorAll('[data-about]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var act = b.getAttribute('data-about');
          if (act === 'email') window.open('mailto:warwick.bartrum@outlook.com', '_blank');
          else if (act === 'tip-cashapp' || act === 'tip-btc' || act === 'tip-xmr') showTipQR(act);
        });
      });
      // populate stats
      var statsEl = panel.querySelector('#ul-about-stats');
      if (statsEl) {
        var secCount = panel.querySelectorAll('.ul-sec').length;
        var sliderCount = panel.querySelectorAll('input[type=range]').length;
        statsEl.textContent = 'Build 20260629 · ' + secCount + ' sections · ' + sliderCount + ' controls · Non-destructive';
      }
    }

    // hidden inputs (created fresh; image picker is rebuilt per use, see indAction)
    fileInput = mkFileInput('image/*', function (f) {
      var rd = new FileReader();
      rd.onload = function () { S.bgImage = rd.result; if (S.bgOpacity === 0) S.bgOpacity = 1; apply(); toast('Background inserted'); };
      rd.readAsDataURL(f);
    });
    loadInput = mkFileInput('.json,application/json', function (f) {
      var rd = new FileReader();
      rd.onload = function () { importLook(rd.result); };
      rd.readAsText(f);
    });

    wire();
    wireExt();
    renderUserPresets();
    syncControls();
    applyLab();
    mounted = true;
  }

  function mkFileInput(accept, onFile) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept; inp.style.display = 'none';
    inp.addEventListener('change', function () {
      var f = this.files && this.files[0]; this.value = '';
      if (f) onFile(f);
    });
    document.body.appendChild(inp);
    return inp;
  }

  /* ---- wiring ------------------------------------------------------------ */
  function wire() {
    panel.querySelector('.ul-x').onclick = close;

    panel.addEventListener('input', function (e) {
      var t = e.target;
      // global range
      if (t.matches && t.matches('input[type=range][data-k]')) {
        var k = t.getAttribute('data-k'); S[k] = parseFloat(t.value); autoEnableAmt(k);
        var n = panel.querySelector('input.ul-num[data-num="' + k + '"]'); if (n) n.value = numText(k, S[k]);
        apply(); return;
      }
      // global number box
      if (t.matches && t.matches('input.ul-num[data-num]')) {
        var k2 = t.getAttribute('data-num'); var v = parseFloat(t.value);
        if (isFinite(v)) {
          S[k2] = v; autoEnableAmt(k2);
          var r = panel.querySelector('input[type=range][data-k="' + k2 + '"]'); if (r) r.value = v;
          apply();
        }
        return;
      }
      // blend slider + its number box
      if (t.hasAttribute('data-blend')) { blendInto(parseFloat(t.value)); return; }
      if (t.hasAttribute('data-blendnum')) { var bv = parseFloat(t.value); if (isFinite(bv)) blendInto(clampNum(bv / 100, 0, 1)); return; }
      // Lab Settings (bound to L, not S)
      if (t.matches && (t.matches('input[type=range][data-lk]') || t.matches('input.ul-num[data-lknum]'))) {
        var lk = t.getAttribute('data-lk') || t.getAttribute('data-lknum');
        var lv = parseFloat(t.value); if (!isFinite(lv)) return;
        L[lk] = lv;
        var lr = panel.querySelector('input[type=range][data-lk="' + lk + '"]'), ln = panel.querySelector('input.ul-num[data-lknum="' + lk + '"]');
        if (lr && lr !== t) lr.value = lv; if (ln && ln !== t) ln.value = lv;
        applyLab(); return;
      }
      if (t.matches && t.matches('select[data-lsel]')) { L[t.getAttribute('data-lsel')] = t.value; applyLab(); return; }
      // animate-accent color slots
      if (t.hasAttribute('data-anim')) { var ai = +t.getAttribute('data-anim'); S.animateAccentColors = (S.animateAccentColors || []).slice(); S.animateAccentColors[ai] = t.value; apply(); return; }
      // colors / selects / urls
      var c = t.getAttribute('data-c'), sl = t.getAttribute('data-sel'), u = t.getAttribute('data-url');
      if (c) { S[c] = t.value; apply(); return; }
      if (sl) { S[sl] = t.value; apply(); return; }
      if (u) { S[u] = t.value.trim(); apply(); return; }
      // individual controls
      if (t.hasAttribute && (t.hasAttribute('data-ik') || t.hasAttribute('data-iknum') || t.hasAttribute('data-ic') || t.hasAttribute('data-ig'))) { indInput(t); return; }
    });

    // clamp number boxes to slider range on commit
    panel.addEventListener('change', function (e) {
      var t = e.target;
      if (t.matches && t.matches('input.ul-num[data-num]')) {
        var k = t.getAttribute('data-num');
        var r = panel.querySelector('input[type=range][data-k="' + k + '"]');
        var mn = r ? parseFloat(r.min) : -1e9, mx = r ? parseFloat(r.max) : 1e9;
        var v = clampNum(parseFloat(t.value) || 0, mn, mx);
        S[k] = v; autoEnableAmt(k); if (r) r.value = v; t.value = numText(k, v); apply();
      } else if (t.hasAttribute('data-presetsel')) {
        if (t.value) applyPreset(t.value);
      } else if (t.hasAttribute('data-ieffect')) {
        indSetEffect(t.value);
      }
    });

    panel.addEventListener('click', function (e) {
      var t = e.target;
      var sw = t.closest('.ul-sw');
      if (sw) {
        if (sw.hasAttribute('data-lt')) { var ltk = sw.getAttribute('data-lt'); L[ltk] = !L[ltk]; sw.classList.toggle('on', L[ltk]); applyLab(); return; }
        var k = sw.getAttribute('data-t'); S[k] = !S[k]; apply(); return;
      }
      var h4 = t.closest('h4[data-sec]');
      if (h4) { h4.parentNode.classList.toggle('col'); return; }
      var link = t.closest('[data-open]');
      if (link) { window.open(link.getAttribute('data-open'), '_blank', 'noopener,noreferrer'); return; }
      var actEl = t.closest('[data-act]');
      if (actEl) {
        var act = actEl.getAttribute('data-act');
        if (act === 'bgfile') fileInput.click();
        else if (act === 'fillpick') toggleFillMode();
        else if (act === 'bgclear') { S.bgImage = ''; apply(); toast('Background cleared'); }
        else if (act === 'load') loadInput.click();
        else if (act === 'save') saveFile();
        else if (act === 'undo') undo();
        else if (act === 'redo') redo();
        else if (act === 'release') { deselectElement(); setMode('global'); }
        else if (act === 'reset') { pushHistory(); S = clone(BASE); blend = 1; selectedPreset = null; teardown(); apply(); toast('Reset to baseline'); }
        else if (act === 'disable') { teardown(); close(); toast('Lab disabled — app pristine'); }
        else if (act === 'copy') {
          showMenu(actEl, [
            [icon('content_copy', 15) + 'Copy to clipboard', copyCSS],
            [icon('download', 15) + 'Save as .css file', saveCSSFile],
            [icon('integration_instructions', 15) + 'Bake into a CSS file…', bakeCSS]
          ]);
        }
        else if (act === 'getsnippet') openInstallDialog();
        else if (act === 'getfile') downloadSelf();
        else if (act === 'resetlab') { L = clone(LAB_DEFAULTS); applyLab(); syncLabControls(); toast('UI Lab settings reset'); }
        else if (act === 'snap') { L.snapSize = parseInt(actEl.getAttribute('data-snap'), 10) || 8; L.snapEnabled = true; applyLab(); syncLabControls(); toast('Snap ' + L.snapSize + 'px'); }
        return;
      }
    });

    // intercept color swatches → open the custom popover (with an OK button)
    // instead of the native OS picker, which has no clear "done" in-panel
    panel.addEventListener('click', function (e) {
      var ci = e.target.closest && e.target.closest('input[type=color]');
      if (ci) { e.preventDefault(); openColorPop(ci); }
    }, true);

    // hover help popovers
    panel.addEventListener('mouseover', function (e) {
      var s = e.target.closest('[data-help]');
      if (s && s.getAttribute('data-help')) showHelp(s);
    });
    panel.addEventListener('mouseout', function (e) {
      var s = e.target.closest('[data-help]');
      if (s && (!e.relatedTarget || !s.contains(e.relatedTarget))) hideHelp();
    });
  }

  function autoEnableAmt(k) {
    if (/Amt$/.test(k)) { var bk = k.replace(/Amt$/, ''); if (bk in S && typeof S[bk] === 'boolean') S[bk] = S[k] > 0; }
  }
  function numText(k, v) {
    if (k === 'sidebarW') return Math.round(v);
    return v;
  }

  /* ---- help popover ------------------------------------------------------ */
  function showHelp(secEl) {
    if (!L.helpOn) return;
    var el = document.getElementById('uilab-help');
    if (!el) { el = document.createElement('div'); el.id = 'uilab-help'; document.body.appendChild(el); }
    var h4 = secEl.querySelector('h4'); var title = h4 ? (h4.firstChild ? h4.firstChild.textContent : h4.textContent).trim() : '';
    el.innerHTML = '<b>' + title + '</b>' + secEl.getAttribute('data-help');
    el.classList.add('show'); el.style.opacity = L.helpOpacity;
    var r = (h4 || secEl).getBoundingClientRect();
    var pr = panel.getBoundingClientRect();
    el.style.top = Math.max(8, Math.min(r.top, window.innerHeight - el.offsetHeight - 8)) + 'px';
    // dock-side aware: popup appears on the OPPOSITE side of the panel
    if (L.side === 'left') { el.style.left = (pr.right + 8) + 'px'; el.style.right = ''; }
    else { el.style.right = (window.innerWidth - pr.left + 8) + 'px'; el.style.left = ''; }
  }
  function hideHelp() { var el = document.getElementById('uilab-help'); if (el) el.classList.remove('show'); }

  /* ---- custom color popover (native swatch replaced; has an OK button) --- */
  var cpop = null;
  function ensureCpop() {
    if (cpop) return cpop;
    var el = document.createElement('div');
    el.id = 'uilab-cpop';
    el.innerHTML =
      '<div class="cp-sv"><div class="cp-knob"></div></div>' +
      '<div class="cp-hue"><div class="cp-knob"></div></div>' +
      '<div class="cp-foot"><input class="cp-hex" maxlength="7" spellcheck="false"><button class="cp-ok">OK</button></div>';
    document.body.appendChild(el);
    cpop = { el: el, target: null, h: 0, s: 0, v: 0,
      sv: el.querySelector('.cp-sv'), hue: el.querySelector('.cp-hue'),
      svKnob: el.querySelector('.cp-sv .cp-knob'), hueKnob: el.querySelector('.cp-hue .cp-knob'),
      hex: el.querySelector('.cp-hex') };

    var dragging = null;
    function svSet(e) { var r = cpop.sv.getBoundingClientRect(); cpop.s = clampNum((e.clientX - r.left) / r.width, 0, 1); cpop.v = clampNum(1 - (e.clientY - r.top) / r.height, 0, 1); cpRender(); cpCommit(); }
    function hueSet(e) { var r = cpop.hue.getBoundingClientRect(); cpop.h = clampNum((e.clientX - r.left) / r.width, 0, 1) * 360; cpRender(); cpCommit(); }
    cpop.sv.addEventListener('mousedown', function (e) { dragging = svSet; svSet(e); e.preventDefault(); });
    cpop.hue.addEventListener('mousedown', function (e) { dragging = hueSet; hueSet(e); e.preventDefault(); });
    document.addEventListener('mousemove', function (e) { if (dragging && cpop.el.classList.contains('show')) dragging(e); });
    document.addEventListener('mouseup', function () { dragging = null; });
    cpop.hex.addEventListener('input', function () {
      var v = this.value.trim().replace(/^#/, '');
      if (!/^[0-9a-fA-F]{6}$/.test(v) && !/^[0-9a-fA-F]{3}$/.test(v)) return;
      var hsv = hexToHsv('#' + v); cpop.h = hsv.h; cpop.s = hsv.s; cpop.v = hsv.v; cpRender(true); cpCommit();
    });
    cpop.el.querySelector('.cp-ok').addEventListener('click', closeCpop);
    // click outside (but not on a color swatch) closes
    document.addEventListener('mousedown', function (e) {
      if (!cpop.el.classList.contains('show')) return;
      if (e.target.closest('#uilab-cpop')) return;
      if (e.target.closest && e.target.closest('input[type=color]')) return;
      closeCpop();
    }, true);
    return cpop;
  }
  function cpRender(skipHex) {
    cpop.sv.style.background = 'linear-gradient(to bottom, transparent, #000), linear-gradient(to right, #fff, transparent), ' + hsvToHex(cpop.h, 1, 1);
    cpop.svKnob.style.left = (cpop.s * 100) + '%';
    cpop.svKnob.style.top = ((1 - cpop.v) * 100) + '%';
    cpop.hueKnob.style.left = ((cpop.h / 360) * 100) + '%';
    if (!skipHex && document.activeElement !== cpop.hex) cpop.hex.value = hsvToHex(cpop.h, cpop.s, cpop.v).toUpperCase();
  }
  function cpCommit() {
    if (!cpop.target) return;
    cpop.target.value = hsvToHex(cpop.h, cpop.s, cpop.v);
    cpop.target.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function openColorPop(input) {
    ensureCpop();
    cpop.target = input;
    var hsv = hexToHsv(input.value || '#000000'); cpop.h = hsv.h; cpop.s = hsv.s; cpop.v = hsv.v;
    cpop.el.classList.add('show'); cpRender();
    var ir = input.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    cpop.el.style.right = (window.innerWidth - pr.left + 8) + 'px';
    cpop.el.style.top = Math.max(8, Math.min(ir.top - 24, window.innerHeight - cpop.el.offsetHeight - 8)) + 'px';
  }
  function closeCpop() { if (cpop) cpop.el.classList.remove('show'); }

  /* ---- icon picker (Google Material Symbols) ----------------------------- */
  var iconPop = null, iconCb = null;
  function ensureIconPop() {
    if (iconPop) return iconPop;
    var el = document.createElement('div'); el.id = 'uilab-iconpop';
    el.innerHTML = '<input class="ip-search" placeholder="filter icons…" spellcheck="false"><div class="ip-grid"></div>';
    document.body.appendChild(el);
    iconPop = el;
    var grid = el.querySelector('.ip-grid'), search = el.querySelector('.ip-search');
    function render(filter) {
      var list = CURATED_ICONS.filter(function (n) { return !filter || n.indexOf(filter) >= 0; });
      grid.innerHTML = list.map(function (n) { return '<div class="ip-ico" data-icon="' + n + '" title="' + n + '">' + icon(n, 19) + '</div>'; }).join('');
    }
    render('');
    search.addEventListener('input', function () { render(this.value.trim().toLowerCase().replace(/\s+/g, '_')); });
    grid.addEventListener('click', function (e) {
      var c = e.target.closest('[data-icon]'); if (!c) return;
      var name = c.getAttribute('data-icon'); closeIconPop(); if (iconCb) iconCb(name);
    });
    document.addEventListener('mousedown', function (e) {
      if (iconPop.classList.contains('show') && !e.target.closest('#uilab-iconpop') && !e.target.closest('[data-iconpick]')) closeIconPop();
    }, true);
    return iconPop;
  }
  function openIconPop(anchor, cb) {
    ensureMSFont(); ensureIconPop(); iconCb = cb;
    iconPop.classList.add('show');
    var r = anchor.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    iconPop.style.right = (window.innerWidth - pr.left + 8) + 'px';
    iconPop.style.top = Math.max(8, Math.min(r.top - 20, window.innerHeight - iconPop.offsetHeight - 8)) + 'px';
    var s = iconPop.querySelector('.ip-search'); s.value = ''; s.dispatchEvent(new Event('input'));
  }
  function closeIconPop() { if (iconPop) iconPop.classList.remove('show'); }

  function syncControls() {
    if (!panel) return;
    panel.querySelectorAll('input[type=range][data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k'); if (S[k] != null) el.value = S[k];
    });
    panel.querySelectorAll('input.ul-num[data-num]').forEach(function (el) {
      var k = el.getAttribute('data-num');
      if (document.activeElement !== el && S[k] != null) el.value = numText(k, S[k]);
    });
    panel.querySelectorAll('[data-c]').forEach(function (el) {
      var k = el.getAttribute('data-c');
      el.value = S[k] || (k === 'textColor' ? '#cfd2dd' : k === 'fillColor' ? '#15161c' : k === 'scrollThumb' ? '#2a2c34' : k === 'scrollTrack' ? '#0e0f15' : BASE.accent);
    });
    panel.querySelectorAll('[data-anim]').forEach(function (el) {
      el.value = (S.animateAccentColors || [])[+el.getAttribute('data-anim')] || '#5b6bf8';
    });
    panel.querySelectorAll('[data-sel]').forEach(function (el) {
      el.value = S[el.getAttribute('data-sel')] || '';
    });
    panel.querySelectorAll('[data-url]').forEach(function (el) {
      var v = S[el.getAttribute('data-url')] || '';
      el.value = /^data:/.test(v) ? '' : v;
      el.placeholder = /^data:/.test(v) ? 'inserted image ✓' : 'https://…';
    });
    panel.querySelectorAll('[data-t]').forEach(function (el) {
      el.classList.toggle('on', !!S[el.getAttribute('data-t')]);
    });
    var bl = panel.querySelector('[data-blend]');
    if (bl) { bl.value = blend; var bn = panel.querySelector('[data-blendnum]'); if (bn && document.activeElement !== bn) bn.value = Math.round(blend * 100); }
    var ps = panel.querySelector('[data-presetsel]'); if (ps && selectedPreset && PRESETS[selectedPreset]) ps.value = selectedPreset;
    panel.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });
    panel.classList.toggle('mode-ind', mode === 'individual');
    var ind = panel.querySelector('#ul-ind'); if (ind) ind.classList.toggle('disabled', mode !== 'individual');
    var rb = panel.querySelector('#ul-release'); if (rb) rb.hidden = mode !== 'individual';
    panel.querySelectorAll('[data-lock]').forEach(function (b) { b.classList.toggle('on', !!locks[b.getAttribute('data-lock')]); });
    var ra = panel.querySelector('#ul-randasset'); if (ra) ra.style.display = S.bgImage ? 'block' : 'none';
    syncFillBtn();
    syncLabControls();
  }
  function syncLabControls() {
    if (!panel) return;
    panel.querySelectorAll('input[type=range][data-lk]').forEach(function (el) { var k = el.getAttribute('data-lk'); if (L[k] != null) el.value = L[k]; });
    panel.querySelectorAll('input.ul-num[data-lknum]').forEach(function (el) { var k = el.getAttribute('data-lknum'); if (L[k] != null && document.activeElement !== el) el.value = L[k]; });
    panel.querySelectorAll('select[data-lsel]').forEach(function (el) { el.value = L[el.getAttribute('data-lsel')] || ''; });
    panel.querySelectorAll('[data-lt]').forEach(function (el) { el.classList.toggle('on', !!L[el.getAttribute('data-lt')]); });
  }

  function applyPreset(name) {
    var target = resolvePreset(name); if (!target) return;
    pushHistory();
    selectedPreset = name; blendBase = clone(BASE); blendTarget = target; blend = 1;
    S = clone(target);
    teardown(); apply(); toast(name + ' applied');
  }

  /* ---- export ------------------------------------------------------------ */
  // markers let "Bake into file" replace the previous UI-Lab block in place
  var UILAB_OPEN = '/* UI Lab — generated; safe to delete (auto-replaced when re-baked) */';
  var UILAB_CLOSE = '/* /UI Lab */';
  function buildExportCSS() {
    var lines = [], r = document.documentElement.style;
    ['--accent', '--accent2', '--accent-bg', '--accent-border', '--sidebar-w'].concat(PAL_VARS).forEach(function (v) {
      var val = r.getPropertyValue(v); if (val) lines.push('  ' + v + ': ' + val.trim() + ';');
    });
    return UILAB_OPEN + '\n' +
      ':root{\n' + lines.join('\n') + '\n}\n\n' +
      buildCSS().replace(/}/g, '}\n') + UILAB_CLOSE;
  }
  function copyCSS() {
    var out = buildExportCSS();
    var done = function () { toast('CSS copied to clipboard'); };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(out).then(done, function () { fallbackCopy(out); done(); });
    else { fallbackCopy(out); done(); }
  }
  function saveCSSFile() { saveText(buildExportCSS(), 'ui-lab-look.css'); }
  function bakeCSS() {
    if (!window.showOpenFilePicker) {
      toast('Bake-in needs Chrome/Edge — downloading the .css instead');
      saveCSSFile(); return;
    }
    var fileName = '';
    window.showOpenFilePicker({
      types: [{ description: 'Stylesheet', accept: { 'text/css': ['.css'] } }],
      excludeAcceptAllOption: false
    }).then(function (handles) {
      var handle = handles[0];
      return handle.getFile().then(function (file) {
        fileName = file.name; return file.text();
      }).then(function (current) {
        // strip any existing UI Lab block then append the fresh one at the bottom
        var re = new RegExp('\\n*' + UILAB_OPEN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?' + UILAB_CLOSE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n*', 'g');
        var stripped = current.replace(re, '\n\n').replace(/\s+$/, '');
        var fresh = stripped + '\n\n' + buildExportCSS() + '\n';
        return handle.createWritable().then(function (w) {
          return w.write(fresh).then(function () { return w.close(); });
        });
      });
    }).then(function () { toast('Baked into ' + fileName); }, function (e) {
      if (e && e.name === 'AbortError') return; // user canceled the picker
      toast('Bake failed: ' + (e && e.message || 'permission denied'));
    });
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea'); ta.value = t;
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  /* ---- save / load look to a local file ---------------------------------- */
  function saveFile() {
    var data = { uilab: 1, state: S, presets: getUserPresets() };
    try {
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'ui-lab-look.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 200);
      toast('Saved ui-lab-look.json');
    } catch (e) { toast('Save failed'); }
  }
  /* ---- install into another project: editable snippet dialog + js download */
  var SNIPPETS = {
    basic:
      '<!-- UI Lab — drop-in non-destructive theme/effects editor. -->\n' +
      '<!-- Open with Ctrl+Shift+L (or call UILab.toggle() from a button). -->\n' +
      '<script src="ui-lab.js"></script>',
    configured:
      '<!-- UI Lab — configured for this project. -->\n' +
      '<script>\n' +
      '  window.UILAB_CONFIG = {\n' +
      '    storageKey: \'uilab:myapp\',                 // localStorage key\n' +
      '    sel: {\n' +
      '      radiusLg: [\'.card\', \'.modal\', \'.popover\'],   // big containers\n' +
      '      radiusSm: [\'.btn\', \'.input\', \'.chip\'],         // small controls\n' +
      '      gradient: [\'.toolbar\', \'.fab\']                  // elements to flatten\n' +
      '    }\n' +
      '    // googleFonts: { Sans: [\'Inter\', \'Roboto\'] },\n' +
      '    // icons: [\'home\', \'settings\', \'palette\']\n' +
      '  };\n' +
      '</script>\n' +
      '<script src="ui-lab.js"></script>',
    cdn:
      '<!-- UI Lab — loaded from a CDN (no file to host). -->\n' +
      '<script src="https://cdn.jsdelivr.net/gh/walladanger/ui-lab@master/ui-lab.js"></script>',
    button:
      '<!-- Optional: a menu button to open the lab (instead of the hotkey). -->\n' +
      '<button onclick="UILab.toggle()">UI Lab</button>\n\n' +
      '<!-- The install line below goes near </body>: -->\n' +
      '<script src="ui-lab.js"></script>'
  };

  var installEl = null;
  function openInstallDialog() {
    if (!installEl) {
      installEl = document.createElement('div'); installEl.id = 'uilab-install';
      installEl.innerHTML =
        '<div class="box">' +
        '<h3>' + icon('integration_instructions', 16) + 'Add UI Lab to a project' +
        '<button class="x" data-close>' + icon('close', 16) + '</button></h3>' +
        '<div class="sub">' +
        'Paste this <b>before <code>&lt;/body&gt;</code></b> in your project, drop <b>ui-lab.js</b> next to it, then press <b>' + L.hotkey + '</b>. ' +
        'Edit the snippet below to taste — add a <code>UILAB_CONFIG</code>, custom selectors, or replace with the CDN URL.' +
        '</div>' +
        '<textarea spellcheck="false"></textarea>' +
        '<div class="row">' +
        '<select class="preset-sel" data-snippet-preset>' +
        '<option value="basic">Basic (one line)</option>' +
        '<option value="configured">With UILAB_CONFIG</option>' +
        '<option value="cdn">From CDN</option>' +
        '<option value="button">With a menu button</option>' +
        '</select>' +
        '<div class="grow"></div>' +
        '<button class="ul-mini" data-snippet-copy>' + icon('content_copy', 14) + 'Copy</button>' +
        '<button class="ul-mini" data-snippet-savehtml>' + icon('html', 14) + 'Save as install.html</button>' +
        '<button class="ul-mini pri-act" data-snippet-savejs>' + icon('download', 14) + 'ui-lab.js</button>' +
        '</div></div>';
      document.body.appendChild(installEl);
      var ta = installEl.querySelector('textarea');
      var sel = installEl.querySelector('[data-snippet-preset]');
      ta.value = SNIPPETS.basic;
      sel.addEventListener('change', function () { ta.value = SNIPPETS[this.value] || ''; ta.focus(); });
      installEl.addEventListener('click', function (e) {
        if (e.target === installEl || e.target.closest('[data-close]')) { closeInstallDialog(); return; }
        if (e.target.closest('[data-snippet-copy]')) { copyText(ta.value); toast('Snippet copied'); return; }
        if (e.target.closest('[data-snippet-savehtml]')) { saveText(ta.value, 'install.html'); return; }
        if (e.target.closest('[data-snippet-savejs]')) { downloadSelf(); return; }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && installEl.classList.contains('show')) closeInstallDialog();
      });
    }
    installEl.classList.add('show');
    setTimeout(function () { var ta = installEl.querySelector('textarea'); ta.focus(); ta.setSelectionRange(0, 0); }, 30);
  }
  function closeInstallDialog() { if (installEl) installEl.classList.remove('show'); }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).catch(function () { fallbackCopy(t); });
    else fallbackCopy(t);
  }
  function saveText(text, filename) {
    try {
      var blob = new Blob([text], { type: 'text/plain' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 200);
      toast('Saved ' + filename);
    } catch (e) { toast('Save failed'); }
  }
  function downloadSelf() {
    // grab the live script source via its <script src=...> URL (cheap + works file://)
    var src = (function () {
      var ss = document.getElementsByTagName('script');
      for (var i = 0; i < ss.length; i++) { var s = ss[i].src || ''; if (/ui-lab\.js(\?|$)/.test(s)) return s; }
      return null;
    })();
    if (!src) { toast('Could not locate ui-lab.js'); return; }
    fetch(src).then(function (r) { return r.text(); }).then(function (text) {
      var blob = new Blob([text], { type: 'text/javascript' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ui-lab.js';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 200);
      toast('Downloaded ui-lab.js');
    }).catch(function () {
      // file:// fallback: open the source in a new tab so the user can Save As
      window.open(src, '_blank', 'noopener,noreferrer');
      toast('Opened ui-lab.js — Save As… to download');
    });
  }
  function importLook(text) {
    try {
      var data = JSON.parse(text);
      if (data.presets) { var up = getUserPresets(); Object.assign(up, data.presets); setUserPresets(up); }
      if (data.state) { pushHistory(); S = Object.assign(clone(BASE), data.state); blend = 1; selectedPreset = null; teardown(); apply(); }
      renderUserPresets(); refreshPresetOptions();
      toast('Look loaded');
    } catch (e) { toast('Could not read that file'); }
  }

  var TIP_QR = { 'tip-cashapp': '', 'tip-btc': '', 'tip-xmr': '' };
  var TIP_LABELS = { 'tip-cashapp': 'Cash App — Tip $5', 'tip-btc': 'Bitcoin — Tip $5', 'tip-xmr': 'XMR (Monero) — Tip $5' };
  function showTipQR(key) {
    var existing = document.getElementById('uilab-tipqr');
    if (existing) existing.remove();
    var el = document.createElement('div'); el.id = 'uilab-tipqr';
    el.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:100001;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center';
    var qrSrc = TIP_QR[key];
    el.innerHTML = '<div style="background:#15161c;border:1px solid #2a2c34;border-radius:14px;padding:24px;text-align:center;max-width:320px;box-shadow:0 8px 40px rgba(0,0,0,.6)">' +
      '<div style="font:600 14px Inter,system-ui,sans-serif;color:#eceef5;margin-bottom:12px">' + (TIP_LABELS[key] || 'Tip') + '</div>' +
      (qrSrc ? '<img src="' + qrSrc + '" style="width:220px;height:220px;border-radius:8px;background:#fff;padding:8px">' : '<div style="width:220px;height:220px;border-radius:8px;background:#1e2028;display:flex;align-items:center;justify-content:center;color:#6f7384;font:500 12px Inter,sans-serif;margin:0 auto">QR code coming soon</div>') +
      '<div style="margin-top:12px"><button style="background:#2a2c34;border:1px solid #3a3c46;color:#cfd2dd;border-radius:8px;padding:6px 20px;cursor:pointer;font:500 12px Inter,sans-serif">Close</button></div></div>';
    el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('button')) el.remove(); });
    document.body.appendChild(el);
  }

  function toast(msg) {
    var el = document.getElementById('uilab-toast');
    if (!el) { el = document.createElement('div'); el.id = 'uilab-toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  /* ===================== EXTENSIONS ====================================== */

  /* ---- history / undo / redo --------------------------------------------- */
  function pushHistory() { history.push(clone(S)); if (history.length > 80) history.shift(); redoStack.length = 0; }
  function undo() {
    if (!history.length) { toast('Nothing to undo'); return; }
    redoStack.push(clone(S)); S = history.pop(); blend = 1; teardown(); apply(); toast('Undid last change');
  }
  function redo() {
    if (!redoStack.length) { toast('Nothing to redo'); return; }
    history.push(clone(S)); S = redoStack.pop(); blend = 1; teardown(); apply(); toast('Redid');
  }

  /* ---- color + state interpolation (blend slider) ------------------------ */
  var COLOR_KEYS = { accent: 1, accent2: 1, fillColor: 1, textColor: 1 };
  function resolvePreset(name) {
    if (PRESETS[name]) return Object.assign(clone(BASE), PRESETS[name]);
    var up = getUserPresets(); if (up[name]) return Object.assign(clone(BASE), up[name]);
    return null;
  }
  function lerpStates(a, b, t) {
    var out = clone(a);
    Object.keys(BASE).forEach(function (k) {
      var av = a[k], bv = b[k];
      if (k === 'bgImage' || k === 'loadedFonts') { out[k] = S[k]; return; }
      if (COLOR_KEYS[k]) { out[k] = lerpHex(av || BASE.accent, bv || BASE.accent, t); }
      else if (typeof av === 'number' && typeof bv === 'number') { out[k] = Math.round(lerp(av, bv, t) * 1000) / 1000; }
      else { out[k] = t >= 0.5 ? bv : av; }
    });
    return out;
  }
  function blendInto(t) {
    blend = t;
    if (!blendBase) blendBase = clone(BASE);
    if (!blendTarget) blendTarget = resolvePreset('Clean');
    S = lerpStates(blendBase, blendTarget, t);
    apply();
  }

  /* ---- randomize / randomize-one / nudge -------------------------------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randHex() { return arrHex([rand(0, 255), rand(0, 255), rand(0, 255)]); }
  function randomize() {
    pushHistory(); selectedPreset = null; blend = 1;
    var keep = clone(S);
    S = Object.assign(clone(BASE), {
      density: Math.round(rand(0.7, 1.8) * 100) / 100,
      radius: Math.round(rand(0, 20)),
      borderW: [0, 1, 1, 1.5, 2][Math.floor(rand(0, 5))],
      scale: 1, shadow: Math.round(rand(0, 2.2) * 10) / 10, glow: Math.round(rand(0, 3.5) * 10) / 10,
      gradients: Math.random() < 0.5,
      paletteOn: true, h: Math.round(rand(0, 360)), s: Math.round(rand(6, 52)), l: Math.round(rand(4, 15)),
      accent: randHex(), accent2: randHex(),
      neonAmt: Math.random() < 0.3 ? Math.round(rand(0.5, 2) * 20) / 20 : 0,
      pulseAmt: Math.random() < 0.2 ? Math.round(rand(0.5, 2) * 20) / 20 : 0,
      chroma: Math.random() < 0.25 ? Math.round(rand(1, 4)) : 0
    });
    applyLocks(keep);
    S.bgImage = keep.bgImage; S.bgFit = keep.bgFit; S.bgOpacity = keep.bgOpacity;
    S.bgScrim = keep.bgScrim; S.bgBlur = keep.bgBlur; S.loadedFonts = keep.loadedFonts;
    teardown(); apply(); toast('Randomized 🎲' + lockSummary());
  }
  function applyLocks(keep) {
    if (locks.accent) { S.accent = keep.accent; S.accent2 = keep.accent2; }
    if (locks.hue) { S.h = keep.h; }
    if (locks.dark) { S.l = keep.l; S.paletteOn = keep.paletteOn; }
    if (locks.surfaces) { S.gradients = keep.gradients; S.glow = keep.glow; S.shadow = keep.shadow; S.neonAmt = keep.neonAmt; }
    if (locks.shape) { S.radius = keep.radius; S.density = keep.density; S.borderW = keep.borderW; }
  }
  function lockSummary() {
    var on = Object.keys(locks).filter(function (k) { return locks[k]; });
    return on.length ? ' (kept ' + on.join(', ') + ')' : '';
  }
  function randomizeOne() {
    pushHistory();
    var pool = [];
    if (!locks.accent) pool.push(['accent', function () { S.accent = randHex(); S.accent2 = randHex(); }]);
    if (!locks.hue) pool.push(['hue', function () { S.paletteOn = true; S.h = Math.round(rand(0, 360)); }]);
    if (!locks.dark) pool.push(['shade', function () { S.paletteOn = true; S.l = Math.round(rand(4, 16)); }]);
    pool.push(['saturation', function () { S.paletteOn = true; S.s = Math.round(rand(6, 52)); }]);
    if (!locks.shape) pool.push(['radius', function () { S.radius = Math.round(rand(0, 20)); }]);
    if (!locks.shape) pool.push(['density', function () { S.density = Math.round(rand(0.6, 2.4) * 100) / 100; }]);
    if (!locks.surfaces) pool.push(['glow', function () { S.glow = Math.round(rand(0, 3.5) * 10) / 10; }]);
    if (!locks.surfaces) pool.push(['shadow', function () { S.shadow = Math.round(rand(0, 2.2) * 10) / 10; }]);
    if (!locks.surfaces) pool.push(['gradients', function () { S.gradients = !S.gradients; }]);
    if (!pool.length) { toast('Everything is locked'); return; }
    var pick = pool[Math.floor(Math.random() * pool.length)];
    pick[1](); teardown(); apply(); toast('Randomized: ' + pick[0]);
  }
  function randomizeAsset() {
    if (!S.bgImage) { toast('Insert an asset first'); return; }
    pushHistory();
    S.bgFit = ['cover', 'contain', 'repeat'][Math.floor(rand(0, 3))];
    S.bgOpacity = Math.round(rand(0.35, 1) * 20) / 20;
    S.bgScrim = Math.round(rand(0, 0.7) * 20) / 20;
    S.bgBlur = Math.round(rand(0, 8) * 2) / 2;
    apply(); toast('Asset randomized');
  }
  function slightlyChange() {
    pushHistory();
    if (!S.paletteOn) S.paletteOn = true;
    S.density = clampNum(S.density * rand(0.93, 1.07), 0.5, 3.0);
    S.radius = clampNum(S.radius + Math.round(rand(-2, 2)), 0, 22);
    S.glow = clampNum(S.glow + rand(-0.3, 0.3), 0, 6);
    S.shadow = clampNum(S.shadow + rand(-0.25, 0.25), 0, 2.5);
    S.h = (S.h + Math.round(rand(-16, 16)) + 360) % 360;
    S.s = clampNum(S.s + Math.round(rand(-5, 5)), 0, 60);
    S.l = clampNum(S.l + rand(-1, 1), 2, 22);
    S.accent = lerpHex(S.accent || BASE.accent, randHex(), 0.18);
    teardown(); apply(); toast('Slightly changed ✦');
  }

  /* ---- fonts ------------------------------------------------------------- */
  function loadFont() {
    var inp = panel.querySelector('#ul-font-name'); var name = (inp.value || '').trim();
    if (!name) { toast('Type a Google font name'); inp.focus(); return; }
    var family, url = '';
    if (/^https?:\/\//i.test(name)) { url = name; family = name.split('/').pop().split('?')[0].replace(/\.(css|woff2?|ttf|otf)$/i, ''); }
    else family = name;
    if (!(S.loadedFonts || []).some(function (f) { return f.family === family; }))
      S.loadedFonts = (S.loadedFonts || []).concat([{ family: family, url: url }]);
    // add to the Font select and select it
    var stack = "'" + family + "', system-ui, sans-serif";
    var selEl = panel.querySelector('select[data-sel="fontFamily"]');
    if (selEl && !Array.prototype.some.call(selEl.options, function (o) { return o.value === stack; })) {
      var opt = document.createElement('option'); opt.value = stack; opt.textContent = family + ' (loaded)';
      selEl.appendChild(opt);
    }
    S.fontFamily = stack; inp.value = '';
    ensureFonts(); apply(); toast('Loaded font: ' + family);
  }

  /* ---- user presets (save / load / delete) ------------------------------ */
  function getUserPresets() { try { return JSON.parse(localStorage.getItem(UPKEY)) || {}; } catch (e) { return {}; } }
  function setUserPresets(o) { try { localStorage.setItem(UPKEY, JSON.stringify(o)); } catch (e) {} }
  function saveUserPreset() {
    var inp = panel.querySelector('#ul-preset-name'); var name = (inp.value || '').trim();
    if (!name) { toast('Name your preset first'); inp.focus(); return; }
    var up = getUserPresets(); up[name] = clone(S); setUserPresets(up);
    inp.value = ''; renderUserPresets(); refreshPresetOptions(); toast('Saved "' + name + '"');
  }
  function deleteUserPreset(name) {
    var up = getUserPresets(); delete up[name]; setUserPresets(up); renderUserPresets(); refreshPresetOptions(); toast('Deleted "' + name + '"');
  }
  function refreshPresetOptions() {
    var ps = panel && panel.querySelector('[data-presetsel]'); if (!ps) return;
    ps.innerHTML = presetOptions();
  }
  function renderUserPresets() {
    var box = panel && panel.querySelector('#ul-userpresets'); if (!box) return;
    var up = getUserPresets(), names = Object.keys(up);
    box.innerHTML = names.length ? names.map(function (n) {
      var safe = n.replace(/"/g, '&quot;');
      return '<div class="ul-up"><span data-up="' + safe + '" title="Load">' + n + '</span>' +
        '<button data-upd="' + safe + '" title="Delete">' + icon('delete', 15) + '</button></div>';
    }).join('') : '';
  }

  /* ---- global / individual mode + live element picker -------------------- */
  function setMode(m) {
    mode = m;
    if (m === 'individual') { exitFillMode(); enterIndividual(); } else exitIndividual();
    syncControls();
  }
  function enterIndividual() {
    document.body.classList.add('uilab-picking');
    if (!pickBox) {
      pickBox = document.createElement('div'); pickBox.id = 'uilab-pick-box';
      pickBox.innerHTML = '<div class="tag"></div>' +
        '<div class="handle h-nw" data-handle="nw"></div><div class="handle h-ne" data-handle="ne"></div>' +
        '<div class="handle h-sw" data-handle="sw"></div><div class="handle h-se" data-handle="se"></div>' +
        '<div class="handle h-rot" data-handle="rot"></div>';
      document.body.appendChild(pickBox);
      wirePickBox();
      pickDot = document.createElement('div'); pickDot.id = 'uilab-pick-dot'; document.body.appendChild(pickDot);
    }
    pickDot.style.display = 'block';
    document.addEventListener('mousemove', onPickMove, true);
    document.addEventListener('click', onPickClick, true);
    document.addEventListener('keydown', onPickKey, true);
    window.addEventListener('scroll', repositionPick, true);
    window.addEventListener('resize', repositionPick, true);
  }
  function exitIndividual() {
    document.body.classList.remove('uilab-picking');
    document.removeEventListener('mousemove', onPickMove, true);
    document.removeEventListener('click', onPickClick, true);
    document.removeEventListener('keydown', onPickKey, true);
    window.removeEventListener('scroll', repositionPick, true);
    window.removeEventListener('resize', repositionPick, true);
    if (pickBox) { pickBox.style.display = 'none'; pickBox.classList.remove('locked'); }
    if (pickDot) pickDot.style.display = 'none';
  }
  function onPickKey(e) {
    if (!selectedEl) return;
    // when snap is on, nudges step by snapSize (Shift = 4× for big moves)
    var step = L.snapEnabled && L.snapSize > 0 ? L.snapSize : 1;
    var nudge = e.shiftKey ? step * 10 : step;
    var d = getInd(selectedEl), changed = false;
    if (e.key === 'ArrowLeft') { ensureOrig(selectedEl); d.tx = (d.tx || 0) - nudge; changed = true; }
    else if (e.key === 'ArrowRight') { ensureOrig(selectedEl); d.tx = (d.tx || 0) + nudge; changed = true; }
    else if (e.key === 'ArrowUp') { ensureOrig(selectedEl); d.ty = (d.ty || 0) - nudge; changed = true; }
    else if (e.key === 'ArrowDown') { ensureOrig(selectedEl); d.ty = (d.ty || 0) + nudge; changed = true; }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteElement(); return; }
    else if (e.key === 'Escape') { e.preventDefault(); deselectElement(); return; }
    if (changed) { e.preventDefault(); applyIndividual(selectedEl); repositionPick(); setIVal('tx', Math.round(d.tx)); setIVal('ty', Math.round(d.ty)); }
  }
  // snap helpers: round a value to the nearest multiple of step (no-op if disabled)
  function snapV(v) { return (L.snapEnabled && L.snapSize > 0) ? Math.round(v / L.snapSize) * L.snapSize : v; }
  function snapA(v) { return (L.snapEnabled && L.snapAngle > 0) ? Math.round(v / L.snapAngle) * L.snapAngle : v; }
  // grid is snap-only — no visual overlay (kept as no-ops so call sites stay tidy)
  function showGrid() {}
  function hideGrid() { var g = document.getElementById('uilab-grid'); if (g) g.remove(); }

  // direct manipulation: drag the green box to move, corner handles to resize, top handle to rotate
  function wirePickBox() {
    if (!pickBox || pickBox._wired) return; pickBox._wired = true;
    var act = null, start, base, baseRect;
    pickBox.addEventListener('mousedown', function (e) {
      if (!selectedEl) return;
      var h = e.target.closest('.handle');
      act = h ? h.getAttribute('data-handle') : 'move';
      ensureOrig(selectedEl);
      var d = getInd(selectedEl);
      start = { x: e.clientX, y: e.clientY };
      base = { tx: d.tx || 0, ty: d.ty || 0, w: d.width != null ? d.width : selectedEl.getBoundingClientRect().width, h: d.height != null ? d.height : selectedEl.getBoundingClientRect().height, rot: d.rotate || 0 };
      baseRect = selectedEl.getBoundingClientRect();
      pushHistory(); showGrid();
      e.preventDefault(); e.stopPropagation();
      document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true);
    });
    function mv(e) {
      if (!act || !selectedEl) return;
      var d = getInd(selectedEl), dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (act === 'move') {
        d.tx = snapV(base.tx + dx); d.ty = snapV(base.ty + dy);
        setIVal('tx', Math.round(d.tx)); setIVal('ty', Math.round(d.ty));
      } else if (act === 'rot') {
        var cx = baseRect.left + baseRect.width / 2, cy = baseRect.top + baseRect.height / 2;
        var ang = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI + 90;
        d.rotate = snapA(Math.round(ang)); setIVal('rotate', d.rotate);
      } else {  // resize
        var sx = act.indexOf('e') >= 0 ? 1 : -1, sy = act.indexOf('s') >= 0 ? 1 : -1;
        d.width = Math.max(10, snapV(base.w + sx * dx)); d.height = Math.max(10, snapV(base.h + sy * dy));
        setIVal('width', Math.round(d.width)); setIVal('height', Math.round(d.height));
      }
      applyIndividual(selectedEl); repositionPick();
    }
    function up() {
      act = null; hideGrid();
      document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true);
    }
  }
  function inLab(el) { return !el || (panel && panel.contains(el)) || (el.id && String(el.id).indexOf('uilab') === 0) || (el.closest && el.closest('#uilab-panel,#uilab-toast,#uilab-help,#uilab-cpop,#uilab-iconpop,#uilab-pick-box,.ul-menu')); }
  function descEl(el) {
    var s = el.tagName.toLowerCase();
    if (el.id && String(el.id).indexOf('uilab') !== 0) s += '#' + el.id;
    else if (el.className && typeof el.className === 'string') { var c = el.className.trim().split(/\s+/)[0]; if (c) s += '.' + c; }
    return s;
  }
  function boxTo(el) {
    var r = el.getBoundingClientRect();
    pickBox.style.display = 'block';
    pickBox.style.left = r.left + 'px'; pickBox.style.top = r.top + 'px';
    pickBox.style.width = r.width + 'px'; pickBox.style.height = r.height + 'px';
    pickBox.querySelector('.tag').textContent = descEl(el);
  }
  function onPickMove(e) {
    if (selectedEl) return; // locked onto a selection — don't chase the pointer
    if (pickDot) { pickDot.style.left = e.clientX + 'px'; pickDot.style.top = e.clientY + 'px'; }
    var el = e.target;
    if (inLab(el)) { pickBox.style.display = 'none'; return; }
    boxTo(el);
  }
  function repositionPick() { if (selectedEl && pickBox) boxTo(selectedEl); }
  function onPickClick(e) {
    if (inLab(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    if (selectedEl) { // a click elsewhere re-selects
      selectElement(e.target);
    } else {
      selectElement(e.target);
    }
  }
  function selectElement(el) {
    selectedEl = el;
    boxTo(el);
    pickBox.classList.add('locked');
    if (pickDot) pickDot.style.display = 'none';
    renderIndividual();
    var ind = panel.querySelector('#ul-ind');
    if (ind) ind.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    toast('Editing ' + descEl(el));
  }
  function deselectElement() {
    selectedEl = null;
    if (pickBox) pickBox.classList.remove('locked');
    if (mode === 'individual' && pickDot) pickDot.style.display = 'block';
    var body = panel.querySelector('#ul-ind-body');
    if (body) body.innerHTML = '<div class="pick-hint">Click another element in the app to edit it. The green box latches onto what your pointer finds.</div>' + moveTransformHTML(false);
  }
  function ensureOrig(el) {
    for (var i = 0; i < origStyles.length; i++) if (origStyles[i].el === el) return;
    origStyles.push({ el: el, style: el.getAttribute('style') || '' });
  }
  function restoreIndividual() {
    exitIndividual();
    exitFillMode();
    teardownAllTaps();
    origStyles.forEach(function (o) { if (o.style) o.el.setAttribute('style', o.style); else o.el.removeAttribute('style'); });
    origStyles = [];
    Array.prototype.slice.call(document.querySelectorAll('.uilab-inserted')).forEach(function (n) { n.remove(); });
    if (indMap) indMap = new WeakMap();
    selectedEl = null; mode = 'global';
    var ind = panel && panel.querySelector('#ul-ind'); if (ind) ind.classList.add('disabled');
  }

  /* ---- paint-bucket fill tool (click an area to fill it with fillColor) --- */
  var fillMode = false, fillBox = null;
  function toggleFillMode() { fillMode ? exitFillMode() : enterFillMode(); }
  function enterFillMode() {
    if (mode === 'individual') { toast('Switch to Global to use the paint bucket'); return; }
    fillMode = true;
    document.body.classList.add('uilab-filling');
    if (!fillBox) { fillBox = document.createElement('div'); fillBox.id = 'uilab-fill-box'; fillBox.innerHTML = '<div class="tag"></div>'; document.body.appendChild(fillBox); }
    fillBox.style.display = 'none';
    document.addEventListener('mousemove', onFillMove, true);
    document.addEventListener('click', onFillClick, true);
    document.addEventListener('keydown', onFillKey, true);
    syncFillBtn();
    toast('Paint bucket: click an area to fill • Esc to stop');
  }
  function exitFillMode() {
    if (!fillMode) { syncFillBtn(); return; }
    fillMode = false;
    document.body.classList.remove('uilab-filling');
    document.removeEventListener('mousemove', onFillMove, true);
    document.removeEventListener('click', onFillClick, true);
    document.removeEventListener('keydown', onFillKey, true);
    if (fillBox) fillBox.style.display = 'none';
    syncFillBtn();
  }
  function onFillKey(e) { if (e.key === 'Escape') { e.preventDefault(); exitFillMode(); } }
  function onFillMove(e) {
    var el = e.target;
    if (inLab(el)) { fillBox.style.display = 'none'; return; }
    var r = el.getBoundingClientRect();
    fillBox.style.display = 'block';
    fillBox.style.left = r.left + 'px'; fillBox.style.top = r.top + 'px';
    fillBox.style.width = r.width + 'px'; fillBox.style.height = r.height + 'px';
    fillBox.querySelector('.tag').textContent = 'fill ' + descEl(el);
  }
  function onFillClick(e) {
    if (inLab(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    var el = e.target;
    ensureOrig(el);
    el.style.backgroundColor = S.fillColor;
    el.style.backgroundImage = 'none';
    toast('Filled ' + descEl(el));
  }
  function syncFillBtn() { var b = panel && panel.querySelector('[data-act="fillpick"]'); if (b) b.classList.toggle('on', fillMode); }

  /* ---- individual edit (full parity, inline + reversible) ---------------- */
  var IND_EFFECTS = [['', 'none'], ['blur(2px)', 'Blur'], ['brightness(1.4)', 'Brighten'],
    ['grayscale(1)', 'Grayscale'], ['drop-shadow(0 0 10px var(--accent))', 'Glow'],
    ['saturate(2)', 'Saturate'], ['invert(1)', 'Invert'], ['sepia(0.7)', 'Sepia']];
  var IND_THINGS = ['Panel', 'Switch', 'Button', 'Badge', 'Divider', 'Label', 'Progress', 'Image', 'Icon'];

  function getInd(el) {
    if (!indMap) indMap = new WeakMap();
    var d = indMap.get(el); if (!d) { d = {}; indMap.set(el, d); } return d;
  }
  function isl(prop, label, min, max, step, unit) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="range" data-ik="' + prop + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      '<span class="ul-numwrap"><input type="number" class="ul-num" data-iknum="' + prop + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      (unit ? '<span class="ul-unit">' + unit + '</span>' : '') + '</span></div>';
  }
  function moveTransformHTML(hasSelection) {
    return '<div class="ul-igroup">Move &amp; transform</div>' +
      '<div class="ul-row"><label>Tools</label>' +
      '<button class="ul-mini" data-ind="grab" title="Drag the element to move it"' + (hasSelection ? '' : ' disabled') + '>' + icon('open_with', 15) + 'Grab</button>' +
      '<button class="ul-mini" data-ind="replace" title="Replace with an image or Google icon"' + (hasSelection ? '' : ' disabled') + '>' + icon('swap_horiz', 15) + 'Replace</button>' +
      '<button class="ul-mini" data-ind="del" title="Delete this element"' + (hasSelection ? '' : ' disabled') + '>' + icon('delete', 15) + '</button></div>' +
      isl('tx', 'Move X', -400, 400, 1, 'px') +
      isl('ty', 'Move Y', -400, 400, 1, 'px') +
      isl('width', 'Resize W', 10, 800, 1, 'px') +
      isl('height', 'Resize H', 10, 500, 1, 'px') +
      isl('rotate', 'Twist', -180, 180, 1, '°') +
      isl('skewX', 'Morph X', -60, 60, 1, '°') +
      isl('skewY', 'Morph Y', -60, 60, 1, '°') +
      isl('scaleX', 'Stretch W', 0.2, 3, 0.05, '×') +
      isl('scaleY', 'Stretch H', 0.2, 3, 0.05, '×') +
      '<div class="ul-row"><label>Flip</label>' +
      '<button class="ul-mini" data-ind="fliph" title="Mirror horizontally"' + (hasSelection ? '' : ' disabled') + '>' + icon('flip', 15) + 'H</button>' +
      '<button class="ul-mini" data-ind="flipv" title="Mirror vertically"' + (hasSelection ? '' : ' disabled') + '>' + icon('flip', 15) + 'V</button>' +
      '<button class="ul-mini" data-ind="reverse" title="Rotate 180°"' + (hasSelection ? '' : ' disabled') + '>' + icon('rotate_right', 15) + '180</button>' +
      '<button class="ul-mini" data-ind="invert" title="Invert colors"' + (hasSelection ? '' : ' disabled') + '>' + icon('invert_colors', 15) + '</button></div>' +
      '<div class="ul-row"><label>Animate</label>' +
      '<button class="ul-mini" data-ind="wobble" title="Wobble"' + (hasSelection ? '' : ' disabled') + '>' + icon('vibration', 15) + '</button>' +
      '<button class="ul-mini" data-ind="spin" title="Spin"' + (hasSelection ? '' : ' disabled') + '>' + icon('refresh', 15) + '</button>' +
      '<button class="ul-mini" data-ind="pop" title="Pop"' + (hasSelection ? '' : ' disabled') + '>' + icon('open_in_full', 15) + '</button>' +
      '<button class="ul-mini" data-ind="float" title="Float"' + (hasSelection ? '' : ' disabled') + '>' + icon('expand_less', 15) + '</button>' +
      '<button class="ul-mini" data-ind="shake" title="Shake"' + (hasSelection ? '' : ' disabled') + '>' + icon('vibration', 15) + 'S</button></div>' +
      '<div class="ul-row"><label>Animate +</label>' +
      '<button class="ul-mini" data-ind="heart" title="Heartbeat"' + (hasSelection ? '' : ' disabled') + '>' + icon('favorite', 15) + '</button>' +
      '<button class="ul-mini" data-ind="jelly" title="Jelly"' + (hasSelection ? '' : ' disabled') + '>' + icon('water_drop', 15) + '</button>' +
      '<button class="ul-mini" data-ind="rainbow" title="Rainbow hue cycle"' + (hasSelection ? '' : ' disabled') + '>' + icon('palette', 15) + '</button></div>' +
      '<div class="ul-row"><label>Tap to animate</label>' +
      '<button class="ul-mini" data-ind="tap" title="Animations only fire when the element is clicked in Global mode; auto-stop after 30 s"' + (hasSelection ? '' : ' disabled') + '>' + icon('touch_app', 15) + 'On click · 30s</button></div>';
  }
  function renderIndividual() {
    var body = panel.querySelector('#ul-ind-body'); if (!body) return;
    var cs = getComputedStyle(selectedEl);
    var d = getInd(selectedEl);
    var cur = function (k, fallback) { return d[k] != null ? d[k] : fallback; };
    body.innerHTML =
      '<div class="pick-hint">Editing <b>' + descEl(selectedEl) + '</b></div>' +

      '<div class="ul-igroup">Geometry</div>' +
      isl('radius', 'Corner radius', 0, 40, 1, 'px') +
      isl('padding', 'Padding', 0, 48, 1, 'px') +
      isl('borderW', 'Border width', 0, 8, 0.5, 'px') +
      '<div class="ul-row"><label>Border color</label><input type="color" data-ic="borderColor"></div>' +

      '<div class="ul-igroup">Color</div>' +
      '<div class="ul-row"><label>Text color</label><input type="color" data-ic="color"></div>' +
      '<div class="ul-row"><label>Background</label><input type="color" data-ic="bg"></div>' +

      '<div class="ul-igroup">Gradient fill</div>' +
      '<div class="ul-row"><label>Type</label><select data-ig="gradType">' +
      '<option value="linear">Linear</option><option value="radial">Radial</option><option value="conic">Conic</option></select></div>' +
      '<div class="ul-row"><label>Colors</label><input type="color" data-ig="g1" value="#5b6bf8">' +
      '<input type="color" data-ig="g2" value="#ff4fa3">' +
      '<input type="color" data-ig="g3" value="#22d3ee">' +
      '<button class="ul-mini" data-ind="grad3" title="Use a 3rd color stop">3rd</button></div>' +
      '<div class="ul-row"><label>Direction</label>' +
      '<div class="ul-pad" id="ind-pad"><div class="pad-line"></div><div class="pad-dot"></div></div>' +
      '<span class="ul-numwrap"><input type="number" class="ul-num" id="ind-gang-num" min="0" max="360" step="5" value="135"><span class="ul-unit">°</span></span></div>' +
      '<div class="ul-row"><label>Apply</label><button class="ul-mini" data-ind="gradon">' + icon('gradient', 14) + 'Fill</button>' +
      '<button class="ul-mini" data-ind="gradoff">Clear</button></div>' +

      '<div class="ul-igroup">Depth &amp; transform</div>' +
      isl('glow', 'Glow', 0, 40, 1, 'px') +
      isl('shadow', 'Shadow', 0, 30, 1, 'px') +
      isl('opacity', 'Opacity', 0.1, 1, 0.05) +
      isl('scale', 'Scale', 0.5, 1.6, 0.02, '×') +

      moveTransformHTML(true) +

      '<div class="ul-igroup">Filters</div>' +
      isl('bright', 'Brightness', 0.4, 2, 0.05) +
      isl('sat', 'Saturate', 0, 3, 0.05) +
      isl('iblur', 'Blur', 0, 10, 0.5, 'px') +
      '<div class="ul-row"><label>Effect</label><select data-ieffect>' +
      IND_EFFECTS.map(function (e) { return '<option value="' + e[0] + '">' + e[1] + '</option>'; }).join('') + '</select></div>' +

      '<div class="ul-igroup">Insert</div>' +
      '<div class="ul-row"><label>Image (JPEG/PNG)</label><button class="ul-mini" data-ind="image">Choose…</button><span style="font-size:10px;color:#6f7384">resizable</span></div>' +
      '<div class="ul-things">' + IND_THINGS.map(function (t) { return '<button class="ul-thing" data-thing="' + t + '">+ ' + t + '</button>'; }).join('') + '</div>' +

      '<div class="ul-row" style="margin-top:10px"><button class="ul-mini" data-ind="clearedits">Reset element</button>' +
      '<button class="ul-mini" data-ind="done">Done</button></div>';

    // seed sliders from current computed values (so they start meaningful)
    setIVal('radius', cur('radius', Math.round(parseFloat(cs.borderRadius) || 0)));
    setIVal('padding', cur('padding', Math.round(parseFloat(cs.paddingTop) || 0)));
    setIVal('borderW', cur('borderW', Math.round((parseFloat(cs.borderTopWidth) || 0) * 2) / 2));
    setIVal('glow', cur('glow', 0));
    setIVal('shadow', cur('shadow', 0));
    setIVal('opacity', cur('opacity', Math.round((parseFloat(cs.opacity) || 1) * 20) / 20));
    setIVal('scale', cur('scale', 1));
    setIVal('bright', cur('bright', 1));
    setIVal('sat', cur('sat', 1));
    setIVal('iblur', cur('iblur', 0));
    setIVal('tx', cur('tx', 0)); setIVal('ty', cur('ty', 0));
    setIVal('width', cur('width', Math.round(parseFloat(cs.width) || 0)));
    setIVal('height', cur('height', Math.round(parseFloat(cs.height) || 0)));
    setIVal('rotate', cur('rotate', 0));
    setIVal('skewX', cur('skewX', 0)); setIVal('skewY', cur('skewY', 0));
    setIVal('scaleX', cur('scaleX', 1)); setIVal('scaleY', cur('scaleY', 1));
    ['fliph', 'flipv', 'reverse', 'invert', 'wobble', 'spin', 'pop', 'float', 'shake', 'heart', 'jelly', 'rainbow', 'tap'].forEach(function (k) {
      var b = body.querySelector('[data-ind="' + k + '"]'); if (b) b.classList.toggle('on', !!d[k]);
    });
    var gn = body.querySelector('#ind-gang-num'); if (gn) gn.value = (d.gradAngle == null ? 135 : d.gradAngle);
    var gt = body.querySelector('[data-ig="gradType"]'); if (gt && d.gradType) gt.value = d.gradType;
    var b3 = body.querySelector('[data-ind="grad3"]'); if (b3) b3.classList.toggle('on', !!d.grad3);
    if (d.g3) { var c3 = body.querySelector('[data-ig="g3"]'); if (c3) c3.value = d.g3; }
    drawPad(d.gradAngle == null ? 135 : d.gradAngle);
    wirePad();
  }
  function setIVal(prop, v) {
    if (v == null) return;
    var r = panel.querySelector('input[data-ik="' + prop + '"]'); if (r) r.value = v;
    var n = panel.querySelector('input[data-iknum="' + prop + '"]'); if (n) n.value = v;
  }
  function indInput(t) {
    if (!selectedEl) return;
    ensureOrig(selectedEl);
    var d = getInd(selectedEl);
    if (t.hasAttribute('data-ik') || t.hasAttribute('data-iknum')) {
      var prop = t.getAttribute('data-ik') || t.getAttribute('data-iknum');
      var v = parseFloat(t.value); if (!isFinite(v)) return;
      d[prop] = v;
      var range = panel.querySelector('input[type=range][data-ik="' + prop + '"]');
      var num = panel.querySelector('input[data-iknum="' + prop + '"]');
      if (range && range !== t) range.value = v;
      if (num && num !== t) num.value = v;
    } else if (t.hasAttribute('data-ic')) {
      d[t.getAttribute('data-ic')] = t.value;
    } else if (t.hasAttribute('data-ig')) {
      d[t.getAttribute('data-ig')] = t.value; if (d.gradOn) buildGrad(d);
    }
    applyIndividual(selectedEl);
  }
  function indSetEffect(v) { if (!selectedEl) return; ensureOrig(selectedEl); getInd(selectedEl).effect = v; applyIndividual(selectedEl); }
  function buildGrad(d) {
    if (!d.g1 || !d.g2) return;
    var stops = d.g1 + ',' + d.g2 + (d.grad3 && d.g3 ? ',' + d.g3 : '');
    var ang = (d.gradAngle == null ? 135 : d.gradAngle);
    if (d.gradType === 'radial') d.grad = 'radial-gradient(circle,' + stops + ')';
    else if (d.gradType === 'conic') d.grad = 'conic-gradient(from ' + ang + 'deg,' + stops + ')';
    else d.grad = 'linear-gradient(' + ang + 'deg,' + stops + ')';
  }
  function applyIndividual(el) {
    var d = getInd(el);
    var s = el.style;
    if (d.radius != null) s.borderRadius = d.radius + 'px';
    if (d.padding != null) s.padding = d.padding + 'px';
    if (d.borderW != null) { s.borderWidth = d.borderW + 'px'; s.borderStyle = 'solid'; }
    if (d.borderColor) s.borderColor = d.borderColor;
    if (d.color) s.color = d.color;
    if (d.bg) s.backgroundColor = d.bg;
    // gradient fill (paint-bucket): fills the element's background
    if (d.gradOn && d.grad) s.backgroundImage = d.grad; else if (d.gradCleared) s.backgroundImage = 'none';
    if (d.opacity != null) s.opacity = d.opacity;
    if (d.width != null) s.width = d.width + 'px';
    if (d.height != null) s.height = d.height + 'px';
    // transform: move / twist / morph / stretch / flip / reverse
    var tf = [];
    if (d.tx || d.ty) tf.push('translate(' + (d.tx || 0) + 'px,' + (d.ty || 0) + 'px)');
    var rot = (d.rotate || 0) + (d.reverse ? 180 : 0);
    if (rot) tf.push('rotate(' + rot + 'deg)');
    if (d.skewX) tf.push('skewX(' + d.skewX + 'deg)');
    if (d.skewY) tf.push('skewY(' + d.skewY + 'deg)');
    var base = (d.scale == null ? 1 : d.scale);
    var sx = (d.fliph ? -1 : 1) * (d.scaleX == null ? 1 : d.scaleX) * base;
    var sy = (d.flipv ? -1 : 1) * (d.scaleY == null ? 1 : d.scaleY) * base;
    if (sx !== 1 || sy !== 1) tf.push('scale(' + sx + ',' + sy + ')');
    s.transform = tf.join(' '); s.transformOrigin = 'center';
    var bs = [];
    if (d.glow) bs.push('0 0 ' + d.glow + 'px var(--accent,#5b6bf8)');
    if (d.shadow) bs.push('0 ' + Math.round(d.shadow * 0.5) + 'px ' + d.shadow + 'px rgba(0,0,0,0.45)');
    s.boxShadow = bs.join(',');
    var f = [];
    if (d.bright != null && d.bright !== 1) f.push('brightness(' + d.bright + ')');
    if (d.sat != null && d.sat !== 1) f.push('saturate(' + d.sat + ')');
    if (d.iblur) f.push('blur(' + d.iblur + 'px)');
    if (d.invert) f.push('invert(1)');
    if (d.effect) f.push(d.effect);
    s.filter = f.join(' ');
    // creative animations: continuous by default; with d.tap, they only fire when
    // the user clicks the element (in Global mode) and auto-stop after 30s
    var anStr = composeAnims(d);
    if (d.tap) { s.animation = ''; setupTap(el); }
    else { teardownTap(el); s.animation = anStr; }
  }
  function composeAnims(d) {
    var an = [];
    if (d.spin) an.push('uilab-ind-spin 3s linear infinite');
    if (d.wobble) an.push('uilab-ind-wobble .6s ease-in-out infinite');
    if (d.pop) an.push('uilab-ind-pop .9s ease-in-out infinite');
    if (d.float) an.push('uilab-ind-float 2.4s ease-in-out infinite');
    if (d.shake) an.push('uilab-ind-shake .25s ease-in-out infinite');
    if (d.heart) an.push('uilab-ind-heart 1.2s ease-in-out infinite');
    if (d.jelly) an.push('uilab-ind-jelly 1.6s ease-in-out infinite');
    if (d.rainbow) an.push('uilab-ind-rainbow 4s linear infinite');
    return an.join(',');
  }
  var tapEls = (typeof Set !== 'undefined') ? new Set() : { add: function () {}, delete: function () {}, forEach: function () {} };
  function setupTap(el) {
    var d = getInd(el);
    if (d._tapHandler) return;          // already attached
    d._tapHandler = function () {
      var anStr = composeAnims(d);
      if (!anStr) return;
      // reset → reflow → set, so a second tap restarts the animation
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = anStr;
      if (d._tapTimer) clearTimeout(d._tapTimer);
      d._tapTimer = setTimeout(function () {
        // gentle fade-out of the running animation, then clear
        el.style.transition = 'filter .5s,opacity .5s'; el.style.animation = '';
        setTimeout(function () { el.style.transition = ''; }, 600);
        d._tapTimer = null;
      }, 30000);
    };
    el.addEventListener('click', d._tapHandler);
    tapEls.add(el);
  }
  function teardownTap(el) {
    var d = getInd(el);
    if (d._tapHandler) { el.removeEventListener('click', d._tapHandler); d._tapHandler = null; }
    if (d._tapTimer) { clearTimeout(d._tapTimer); d._tapTimer = null; }
    tapEls.delete(el);
  }
  function teardownAllTaps() { tapEls.forEach(function (el) { teardownTap(el); el.style.animation = ''; }); }
  /* gradient direction pad */
  function drawPad(angle) {
    var pad = panel.querySelector('#ind-pad'); if (!pad) return;
    var dot = pad.querySelector('.pad-dot'), line = pad.querySelector('.pad-line');
    var rad = (angle - 90) * Math.PI / 180; // 0deg = up in CSS gradients
    var cx = 37, cy = 37, R = 30;
    var x = cx + Math.cos(rad) * R, y = cy + Math.sin(rad) * R;
    dot.style.left = x + 'px'; dot.style.top = y + 'px';
    line.style.width = R + 'px';
    line.style.transform = 'rotate(' + (angle - 90) + 'deg)';
  }
  function wirePad() {
    var pad = panel.querySelector('#ind-pad'); if (!pad || pad._wired) return; pad._wired = true;
    var dragging = false;
    function set(e) {
      var r = pad.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      var ang = Math.round((Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360)) % 360;
      var d = getInd(selectedEl); d.gradAngle = ang;
      var gn = panel.querySelector('#ind-gang-num'); if (gn) gn.value = ang;
      drawPad(ang); if (d.gradOn) { buildGrad(d); ensureOrig(selectedEl); applyIndividual(selectedEl); }
    }
    pad.addEventListener('mousedown', function (e) { dragging = true; set(e); e.preventDefault(); });
    document.addEventListener('mousemove', function (e) { if (dragging) set(e); });
    document.addEventListener('mouseup', function () { dragging = false; });
    var gn = panel.querySelector('#ind-gang-num');
    if (gn) gn.addEventListener('input', function () {
      var a = clampNum(parseFloat(this.value) || 0, 0, 360); var d = getInd(selectedEl); d.gradAngle = a;
      drawPad(a); if (d.gradOn) { buildGrad(d); ensureOrig(selectedEl); applyIndividual(selectedEl); }
    });
  }
  function insertResizableImage(host, url) {
    var w = document.createElement('div'); w.className = 'uilab-inserted';
    w.style.cssText = 'resize:both;overflow:hidden;width:180px;height:120px;min-width:40px;min-height:40px;' +
      'border:1px solid var(--border2,#333);border-radius:8px;margin:6px 0;background-position:center;background-size:cover;' +
      'background-image:url("' + String(url).replace(/"/g, '%22') + '")';
    host.appendChild(w);
  }
  function insertIcon(name, host) {
    var n = document.createElement('span'); n.className = 'uilab-inserted ms';
    n.textContent = name; n.style.cssText = 'font-size:28px;color:var(--accent,#5b6bf8);margin:6px;display:inline-block;vertical-align:middle';
    host.appendChild(n);
  }
  function insertThing(type, host) {
    var n = document.createElement('div'); n.className = 'uilab-inserted';
    var base = 'margin:6px 0;font:12px Inter,system-ui,sans-serif;';
    switch (type) {
      case 'Panel': n.style.cssText = base + 'background:var(--panel,#15161c);border:1px solid var(--panel-edge,#2a2c34);border-radius:10px;padding:12px;color:var(--text1,#ccc)'; n.textContent = 'New panel'; break;
      case 'Switch': n.innerHTML = '<div style="position:relative;width:36px;height:20px;border-radius:11px;background:var(--accent,#5b6bf8)"><div style="position:absolute;top:2px;left:18px;width:16px;height:16px;border-radius:50%;background:#fff"></div></div>'; n.style.cssText = base; break;
      case 'Button': n.style.cssText = base + 'display:inline-block;background:var(--accent,#5b6bf8);color:#fff;border-radius:7px;padding:7px 14px;cursor:pointer'; n.textContent = 'Button'; break;
      case 'Badge': n.style.cssText = base + 'display:inline-block;background:var(--accent-bg,rgba(91,107,248,.12));border:1px solid var(--accent-border,rgba(91,107,248,.3));color:var(--accent,#5b6bf8);border-radius:10px;padding:2px 9px;font-size:10px'; n.textContent = 'badge'; break;
      case 'Divider': n.style.cssText = 'height:1px;background:var(--border,#2a2c34);margin:10px 0'; break;
      case 'Label': n.style.cssText = base + 'color:var(--text2,#8082a4);font-size:11px'; n.textContent = 'Label text'; break;
      case 'Progress': n.innerHTML = '<div style="height:6px;border-radius:4px;background:var(--bg3,#222)"><div style="width:62%;height:100%;border-radius:4px;background:var(--accent,#5b6bf8)"></div></div>'; n.style.cssText = base + 'width:100%'; break;
      case 'Image': n.style.cssText = base + 'width:120px;height:80px;border-radius:8px;background:linear-gradient(135deg,#5b6bf8,#ff4fa3);display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px'; n.textContent = 'image'; break;
      case 'Icon': n.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--accent,#5b6bf8)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>'; n.style.cssText = base; break;
      default: n.textContent = type;
    }
    host.appendChild(n);
  }
  function indAction(name) {
    if (name === 'release') { deselectElement(); return; }
    if (!selectedEl) { toast('Pick an element first'); return; }
    pushHistory();
    var d = getInd(selectedEl);
    if (name === 'gradon') {
      ensureOrig(selectedEl);
      d.g1 = d.g1 || (panel.querySelector('[data-ig="g1"]') || {}).value || '#5b6bf8';
      d.g2 = d.g2 || (panel.querySelector('[data-ig="g2"]') || {}).value || '#ff4fa3';
      d.g3 = d.g3 || (panel.querySelector('[data-ig="g3"]') || {}).value || '#22d3ee';
      d.gradType = d.gradType || (panel.querySelector('[data-ig="gradType"]') || {}).value || 'linear';
      if (d.gradAngle == null) d.gradAngle = 135;
      d.gradOn = true; d.gradCleared = false; buildGrad(d); applyIndividual(selectedEl); toast('Gradient fill applied');
    } else if (name === 'grad3') {
      d.grad3 = !d.grad3;
      var b3 = panel.querySelector('[data-ind="grad3"]'); if (b3) b3.classList.toggle('on', !!d.grad3);
      d.g3 = d.g3 || (panel.querySelector('[data-ig="g3"]') || {}).value || '#22d3ee';
      if (d.gradOn) { ensureOrig(selectedEl); buildGrad(d); applyIndividual(selectedEl); }
    } else if (name === 'gradoff') {
      ensureOrig(selectedEl); d.gradOn = false; d.gradCleared = true; applyIndividual(selectedEl); toast('Gradient cleared');
    } else if (name === 'image') {
      // rebuild a fresh picker each time so the dialog reliably opens
      var picker = mkFileInput('image/*', function (f) {
        var rd = new FileReader();
        rd.onload = function () { ensureOrig(selectedEl); insertResizableImage(selectedEl, rd.result); toast('Resizable image inserted'); };
        rd.readAsDataURL(f);
        setTimeout(function () { picker.remove(); }, 500);
      });
      picker.click();
    } else if (name === 'clearedits') {
      var o = origStyles.filter(function (x) { return x.el === selectedEl; })[0];
      if (o) { o.style ? selectedEl.setAttribute('style', o.style) : selectedEl.removeAttribute('style'); }
      Array.prototype.slice.call(selectedEl.querySelectorAll('.uilab-inserted')).forEach(function (n) { n.remove(); });
      if (indMap) indMap.set(selectedEl, {});
      renderIndividual(); toast('Element reset');
    } else if (name === 'done') {
      deselectElement();
    } else if (name === 'grab') {
      grabElement();
    } else if (name === 'del') {
      deleteElement();
    } else if (name === 'replace') {
      var rb = panel.querySelector('[data-ind="replace"]');
      showMenu(rb, [
        [icon('image', 15) + 'From image file…', pickReplaceImage],
        [icon('emoji_symbols', 15) + 'Pick a Google icon…', function () { openIconPop(rb, replaceWithIcon); }]
      ]);
    } else if (['fliph', 'flipv', 'reverse', 'invert', 'wobble', 'spin', 'pop', 'float', 'shake', 'heart', 'jelly', 'rainbow', 'tap'].indexOf(name) >= 0) {
      ensureOrig(selectedEl); d[name] = !d[name];
      var btn = panel.querySelector('[data-ind="' + name + '"]'); if (btn) btn.classList.toggle('on', !!d[name]);
      applyIndividual(selectedEl);
    }
  }
  /* drag the selected element to move it (sets tx/ty) */
  function grabElement() {
    if (!selectedEl) return;
    ensureOrig(selectedEl); var el = selectedEl, d = getInd(el);
    toast('Drag anywhere to move • release to drop');
    var sx, sy, bx = d.tx || 0, by = d.ty || 0;
    function mv(e) {
      d.tx = bx + (e.clientX - sx); d.ty = by + (e.clientY - sy);
      applyIndividual(el); repositionPick(); setIVal('tx', Math.round(d.tx)); setIVal('ty', Math.round(d.ty));
    }
    function up() {
      document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true);
      // swallow the click that follows the drag so the picker doesn't re-select
      var sw = function (ev) { ev.preventDefault(); ev.stopPropagation(); document.removeEventListener('click', sw, true); };
      document.addEventListener('click', sw, true);
    }
    function start(e) { document.removeEventListener('mousedown', start, true); sx = e.clientX; sy = e.clientY; e.preventDefault(); e.stopPropagation(); document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true); }
    document.addEventListener('mousedown', start, true);
  }
  function deleteElement() {
    if (!selectedEl) return;
    if (selectedEl.classList.contains('uilab-inserted')) { selectedEl.remove(); }
    else { ensureOrig(selectedEl); selectedEl.style.display = 'none'; }
    toast('Deleted ' + descEl(selectedEl)); deselectElement();
  }
  function pickReplaceImage() {
    var picker = mkFileInput('image/*', function (f) {
      var rd = new FileReader();
      rd.onload = function () { replaceWithImage(rd.result); setTimeout(function () { picker.remove(); }, 500); };
      rd.readAsDataURL(f);
    });
    picker.click();
  }
  // overlay a replacement that covers the element (reversible)
  function replaceOverlay(html) {
    if (!selectedEl) return;
    ensureOrig(selectedEl);
    Array.prototype.slice.call(selectedEl.querySelectorAll('.uilab-inserted.uilab-replace')).forEach(function (n) { n.remove(); });
    if (getComputedStyle(selectedEl).position === 'static') selectedEl.style.position = 'relative';
    var ov = document.createElement('div'); ov.className = 'uilab-inserted uilab-replace';
    ov.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:2;overflow:hidden';
    ov.innerHTML = html; selectedEl.appendChild(ov);
  }
  function replaceWithImage(url) {
    if (selectedEl && selectedEl.tagName === 'IMG') { ensureOrig(selectedEl); selectedEl.src = url; toast('Image replaced'); return; }
    replaceOverlay('<img src="' + String(url).replace(/"/g, '%22') + '" style="width:100%;height:100%;object-fit:contain">');
    toast('Replaced with image');
  }
  function replaceWithIcon(name) {
    replaceOverlay('<span class="ms" style="font-size:min(80%,40px);line-height:1;color:var(--accent,#5b6bf8)">' + name + '</span>');
    toast('Replaced with ' + name);
  }
  /* small floating menu (re-usable; remembers the anchor that opened it) */
  var menuEl = null, menuAnchor = null;
  function showMenu(anchor, items) {
    if (!menuEl) {
      menuEl = document.createElement('div'); menuEl.className = 'ul-menu'; document.body.appendChild(menuEl);
      document.addEventListener('mousedown', function (e) {
        if (!menuEl.classList.contains('show')) return;
        if (e.target.closest('.ul-menu')) return;
        if (menuAnchor && (e.target === menuAnchor || menuAnchor.contains(e.target))) return;
        menuEl.classList.remove('show');
      }, true);
    }
    menuAnchor = anchor;
    menuEl.innerHTML = '';
    items.forEach(function (it) { var b = document.createElement('button'); b.innerHTML = it[0]; b.onclick = function () { menuEl.classList.remove('show'); it[1](); }; menuEl.appendChild(b); });
    menuEl.classList.add('show');
    var r = anchor.getBoundingClientRect();
    var mh = menuEl.offsetHeight, mw = menuEl.offsetWidth;
    var top = r.bottom + 4;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
    menuEl.style.top = top + 'px';
    menuEl.style.left = Math.max(8, Math.min(r.left, window.innerWidth - mw - 8)) + 'px';
  }

  /* ---- wiring for the extension controls --------------------------------- */
  function wireExt() {
    panel.addEventListener('pointerdown', function (e) {
      if (e.target.closest('input[type=range][data-k],input.ul-num[data-num],input[type=color][data-c],select[data-sel],.ul-sw,[data-blend],[data-blendnum],[data-up]')) pushHistory();
    }, true);

    panel.addEventListener('click', function (e) {
      var m = e.target.closest('[data-mode]'); if (m) { setMode(m.getAttribute('data-mode')); return; }
      var lk = e.target.closest('[data-lock]');
      if (lk) { var lkk = lk.getAttribute('data-lock'); locks[lkk] = !locks[lkk]; lk.classList.toggle('on', locks[lkk]); return; }
      var x = e.target.closest('[data-x]');
      if (x) {
        var a = x.getAttribute('data-x');
        if (a === 'random') randomize();
        else if (a === 'randomone') randomizeOne();
        else if (a === 'nudge') slightlyChange();
        else if (a === 'randasset') randomizeAsset();
        else if (a === 'savepreset') saveUserPreset();
        else if (a === 'loadfont') loadFont();
        return;
      }
      var up = e.target.closest('[data-up]'); if (up) { applyPreset(up.getAttribute('data-up')); return; }
      var upd = e.target.closest('[data-upd]'); if (upd) { deleteUserPreset(upd.getAttribute('data-upd')); return; }
      var th = e.target.closest('[data-thing]');
      if (th) {
        if (!selectedEl) { toast('Pick an element first'); return; }
        var ty = th.getAttribute('data-thing');
        if (ty === 'Icon') { openIconPop(th, function (ic) { ensureOrig(selectedEl); insertIcon(ic, selectedEl); toast('Inserted ' + ic); }); return; }
        ensureOrig(selectedEl); insertThing(ty, selectedEl); return;
      }
      var ind = e.target.closest('[data-ind]');
      if (ind && ind.tagName === 'BUTTON') { indAction(ind.getAttribute('data-ind')); return; }
    });
  }

  // initialise blend endpoints so the slider works before a preset is chosen
  blendBase = clone(BASE); blendTarget = resolvePreset('Clean');

  /* ---- open / close ------------------------------------------------------ */
  function open() { if (!mounted) buildPanel(); requestAnimationFrame(function () { panel.classList.add('open'); }); }
  function close() { if (panel) panel.classList.remove('open'); hideHelp(); closeCpop(); closeIconPop(); exitFillMode(); hideGrid(); }
  function toggle() { if (panel && panel.classList.contains('open')) close(); else open(); }

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) { e.preventDefault(); toggle(); }
  });

  /* re-apply persisted look on load (so it survives reloads while tuning) */
  if (load()) apply();

  window.UILab = { open: open, close: close, toggle: toggle, apply: apply,
    teardown: teardown, undo: undo, redo: redo, randomize: randomize, setMode: setMode,
    reset: function () { S = clone(BASE); blend = 1; selectedPreset = null; teardown(); apply(); },
    get state() { return S; } };
})();
