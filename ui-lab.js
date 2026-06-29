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
    bgSurfaces: ['#app', '#body', '#main', '#chart-area']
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

  /* ---- baseline (what the app ships with) -------------------------------- */
  var BASE = {
    radius: 11, density: 1, shadow: 1, glow: 1, gradients: true, borderW: 1,
    scale: 1, fontFamily: '',
    hueRotate: 0, saturate: 1, contrast: 1, brightness: 1, blur: 0, invert: 0,
    scanlines: false, noise: false, vignette: false, animateAccent: false,
    scanlinesAmt: 0.4, noiseAmt: 0.15, vignetteAmt: 0.55, animateAccentAmt: 1,
    paletteOn: false, h: 232, s: 30, l: 8,
    accent: '', accent2: '', sidebarW: 248,
    bgImage: '', bgFit: 'cover', bgOpacity: 1, bgScrim: 0, bgBlur: 0,
    // special effects
    neon: false, chroma: 0, rainbow: false, glitch: false,
    crt: false, grain: false, sweep: false, pulse: false
  };

  function rootVar(n) {
    return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  }
  // capture true baseline so Reset/teardown restore exactly
  BASE.accent = rootVar('--accent') || '#5b6bf8';
  BASE.accent2 = rootVar('--accent2') || BASE.accent;
  BASE.sidebarW = parseInt(rootVar('--sidebar-w'), 10) || 248;

  /* ---- presets ----------------------------------------------------------- */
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
      hueRotate: 0, saturate: 1.3, vignette: true, scanlines: true }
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

  /* ---- apply (variables) ------------------------------------------------- */
  function applyVars() {
    var r = document.documentElement.style;
    var ac = S.accent || BASE.accent, ac2 = S.accent2 || ac, rgb = hexToRgb(ac);
    r.setProperty('--accent', ac);
    r.setProperty('--accent2', ac2);
    r.setProperty('--accent-bg', 'rgba(' + rgb + ',0.12)');
    r.setProperty('--accent-border', 'rgba(' + rgb + ',0.3)');
    r.setProperty('--sidebar-w', px(S.sidebarW));

    if (S.paletteOn) {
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
      r.setProperty('--text1', hsl(h, s * 0.4, 84));
      r.setProperty('--text2', hsl(h, s * 0.35, 62));
      r.setProperty('--text3', hsl(h, s * 0.3, 44));
      r.setProperty('--steel1', hsl(h, s + 4, l + 8));
      r.setProperty('--steel2', hsl(h, s, l + 1));
      r.setProperty('--steel-edge', hsl(h, s + 8, l + 14));
    } else {
      ['--bg0', '--bg1', '--bg2', '--bg3', '--bg4', '--border', '--border2',
        '--panel', '--panel-edge', '--text1', '--text2', '--text3',
        '--steel1', '--steel2', '--steel-edge'].forEach(function (v) { r.removeProperty(v); });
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
    if (S.glow !== 1) {
      var g = S.glow, rgb = hexToRgb(S.accent || BASE.accent);
      if (g === 0) {
        css += '.view-btn.active{box-shadow:none!important}';
        css += '.preset-card.active,.ch-item.glow,.split-panel.is-top{box-shadow:0 0 0 1px var(--accent-border)!important}';
        css += '.tb-btn:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,0.06)!important}';
      } else {
        css += '.preset-card.active{box-shadow:0 0 0 1px var(--accent-border),0 0 ' + px(12 * g) + ' rgba(' + rgb + ',' + (0.25 * g).toFixed(2) + ')!important}';
        css += '.ch-item.glow{box-shadow:0 0 0 1px var(--accent-border),0 0 ' + px(12 * g) + ' rgba(' + rgb + ',' + (0.28 * g).toFixed(2) + ')!important}';
        css += '.split-panel.is-top{box-shadow:0 0 0 1px var(--accent-border),0 0 ' + px(16 * g) + ' rgba(' + rgb + ',' + (0.22 * g).toFixed(2) + ')!important}';
        css += '.view-btn.active{box-shadow:0 1px ' + px(4 * g) + ' rgba(' + rgb + ',' + (0.4 * g).toFixed(2) + ')!important}';
      }
    }
    if (!S.gradients)
      css += SEL.gradient.join(',') + '{background-image:none!important;background-color:var(--bg3)!important}';
    if (S.bgImage) {
      css += '#app{position:relative;z-index:1}';
      css += SEL.bgSurfaces.join(',') + '{background-color:transparent!important;background-image:none!important}';
    }
    if (S.fontFamily) css += '#app{font-family:' + S.fontFamily + '!important}';

    /* ---- special effects ---- */
    if (S.neon) {
      css += '.panel-card,.view-btn-group,.menu-pop{box-shadow:0 0 0 1px var(--accent-border),0 0 14px var(--accent-bg),inset 0 0 12px rgba(0,0,0,0.4)!important;border-color:var(--accent)!important}';
      css += '.pc-title,.header-logo{text-shadow:0 0 8px var(--accent)}';
    }
    if (S.pulse) css += '.preset-card.active,.ch-item.glow,.view-btn.active{animation:uilab-pulse 1.8s ease-in-out infinite}';

    var app = [];
    if (S.scale !== 1) app.push('zoom:' + S.scale);
    var f = [];
    if (S.hueRotate) f.push('hue-rotate(' + S.hueRotate + 'deg)');
    if (S.saturate !== 1) f.push('saturate(' + S.saturate + ')');
    if (S.contrast !== 1) f.push('contrast(' + S.contrast + ')');
    if (S.brightness !== 1) f.push('brightness(' + S.brightness + ')');
    if (S.blur) f.push('blur(' + S.blur + 'px)');
    if (S.invert) f.push('invert(' + S.invert + ')');
    if (S.chroma) f.push('drop-shadow(' + S.chroma + 'px 0 rgba(255,0,40,0.6)) drop-shadow(-' + S.chroma + 'px 0 rgba(0,220,255,0.6))');
    if (f.length) app.push('filter:' + f.join(' '));
    var anims = [];
    if (S.rainbow) anims.push('uilab-rainbow 7s linear infinite');
    if (S.glitch) anims.push('uilab-glitch 1.6s steps(2,end) infinite');
    if (anims.length) app.push('animation:' + anims.join(','));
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
    overlay('uilab-scan', S.scanlines, 'background:repeating-linear-gradient(0deg,#000 0px,#000 1px,transparent 1px,transparent 3px);mix-blend-mode:multiply;opacity:' + S.scanlinesAmt);
    overlay('uilab-noise', S.noise, 'background-image:' + NOISE + ';mix-blend-mode:overlay;opacity:' + S.noiseAmt);
    overlay('uilab-vig', S.vignette, 'background:radial-gradient(ellipse at center,transparent 55%,#000 100%);opacity:' + S.vignetteAmt);
  }

  /* ---- special-effects keyframes (injected once) ------------------------- */
  function ensureKeyframes() {
    if (document.getElementById('uilab-keyframes')) return;
    var k = document.createElement('style'); k.id = 'uilab-keyframes';
    k.textContent =
      '@keyframes uilab-rainbow{0%{filter:hue-rotate(0deg)}100%{filter:hue-rotate(360deg)}}' +
      '@keyframes uilab-glitch{0%,100%{transform:translate(0,0)}20%{transform:translate(-2px,1px)}40%{transform:translate(2px,-1px)}60%{transform:translate(-1px,-1px)}80%{transform:translate(1px,1px)}}' +
      '@keyframes uilab-pulse{0%,100%{box-shadow:0 0 0 1px var(--accent-border),0 0 6px var(--accent-bg)}50%{box-shadow:0 0 0 1px var(--accent),0 0 20px var(--accent)}}' +
      '@keyframes uilab-flicker{0%,100%{opacity:.10}50%{opacity:.16}52%{opacity:.07}}' +
      '@keyframes uilab-grain{0%{transform:translate(0,0)}25%{transform:translate(-4%,2%)}50%{transform:translate(3%,-3%)}75%{transform:translate(-2%,4%)}100%{transform:translate(0,0)}}' +
      '@keyframes uilab-sweep{0%{transform:translateX(-120%) skewX(-18deg)}100%{transform:translateX(220%) skewX(-18deg)}}';
    document.head.appendChild(k);
  }

  /* ---- special-effects overlays (CRT / grain / light sweep) -------------- */
  function applyFx() {
    ensureKeyframes();
    overlay('uilab-crt', S.crt, 'background:repeating-linear-gradient(0deg,rgba(0,0,0,0.22) 0px,rgba(0,0,0,0.22) 1px,transparent 1px,transparent 3px),radial-gradient(ellipse at center,transparent 60%,rgba(0,0,0,0.6) 100%);mix-blend-mode:multiply;animation:uilab-flicker .12s steps(2) infinite');
    overlay('uilab-grain', S.grain, 'background-image:' + NOISE + ';background-size:180px;opacity:0.10;mix-blend-mode:overlay;animation:uilab-grain .5s steps(3) infinite');
    var sw = document.getElementById('uilab-sweep');
    if (S.sweep && !sw) {
      sw = document.createElement('div'); sw.id = 'uilab-sweep';
      sw.style.cssText = 'position:fixed;top:0;bottom:0;left:0;width:40%;pointer-events:none;z-index:90001;' +
        'background:linear-gradient(90deg,transparent,rgba(255,255,255,0.10),transparent);animation:uilab-sweep 4.5s ease-in-out infinite';
      document.body.appendChild(sw);
    } else if (!S.sweep && sw) { sw.remove(); }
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
  function applyAnim() {
    if (S.animateAccent && !accentTimer) {
      var hue = 0;
      accentTimer = setInterval(function () {
        hue = (hue + 2) % 360;
        var sat = Math.round(85 * (S.animateAccentAmt == null ? 1 : S.animateAccentAmt));
        var c = 'hsl(' + hue + ',' + sat + '%,65%)';
        document.documentElement.style.setProperty('--accent', c);
        document.documentElement.style.setProperty('--accent-bg', c.replace(')', ' / 0.12)').replace('hsl', 'hsl'));
        document.documentElement.style.setProperty('--accent-border', 'hsl(' + hue + ',85%,65% / 0.4)');
      }, 60);
    } else if (!S.animateAccent && accentTimer) {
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
      '--bg0', '--bg1', '--bg2', '--bg3', '--bg4', '--border', '--border2',
      '--panel', '--panel-edge', '--text1', '--text2', '--text3',
      '--steel1', '--steel2', '--steel-edge'].forEach(function (v) { r.removeProperty(v); });
    if (styleEl) styleEl.textContent = '';
    ['uilab-scan', 'uilab-noise', 'uilab-vig', 'uilab-bg', 'uilab-bg-scrim',
      'uilab-crt', 'uilab-grain', 'uilab-sweep'].forEach(function (id) {
      var e = document.getElementById(id); if (e) e.remove();
    });
    if (accentTimer) { clearInterval(accentTimer); accentTimer = null; }
    restoreIndividual();
  }

  /* ===================== PANEL UI ======================================== */
  var panel, fileInput, indFile, mounted = false;
  var history = [], mode = 'global', selectedPreset = null,
    blend = 1, blendBase = null, blendTarget = null,
    selectedEl = null, origStyles = [], pickBox = null, pickDot = null,
    UPKEY = (CFG.presetsKey || 'uilab:presets'),
    locks = { accent: false, dark: false, hue: false, surfaces: false, shape: false };

  var PANEL_CSS =
    '#uilab-panel{position:fixed;top:0;right:0;width:312px;height:100vh;z-index:99999;' +
    'background:#15161c;border-left:1px solid #2a2c34;color:#cfd2dd;' +
    'font:12px/1.4 "Inter",system-ui,sans-serif;display:flex;flex-direction:column;' +
    'box-shadow:-8px 0 30px rgba(0,0,0,0.5);transform:translateX(100%);transition:transform .22s ease}' +
    '#uilab-panel.open{transform:none}' +
    '#uilab-panel *{box-sizing:border-box}' +
    '.ul-head{display:flex;align-items:center;gap:8px;padding:11px 13px;border-bottom:1px solid #25272f;flex-shrink:0}' +
    '.ul-head b{font-size:12.5px;font-weight:600;color:#eceef5;letter-spacing:.02em;flex:1}' +
    '.ul-tag{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#7e8aff;border:1px solid #303a6e;background:#1a1f3a;padding:2px 6px;border-radius:5px}' +
    '.ul-x{background:none;border:none;color:#7c8092;cursor:pointer;font-size:16px;line-height:1;padding:3px 5px;border-radius:5px}' +
    '.ul-x:hover{background:#23252e;color:#fff}' +
    '.ul-body{flex:1;overflow-y:auto;padding:6px 13px 20px}' +
    '.ul-body::-webkit-scrollbar{width:9px}.ul-body::-webkit-scrollbar-thumb{background:#2c2f3a;border-radius:5px;border:2px solid #15161c}' +
    '.ul-sec{border-top:1px solid #23252e;padding:10px 0 4px}' +
    '.ul-sec:first-child{border-top:none}' +
    '.ul-sec h4{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.07em;color:#6f7384;margin:0 0 8px;cursor:pointer;display:flex;align-items:center;gap:6px;user-select:none}' +
    '.ul-sec h4 . chev{margin-left:auto}' +
    '.ul-sec.col .ul-rows{display:none}' +
    '.ul-row{display:flex;align-items:center;gap:8px;margin:0 0 9px}' +
    '.ul-row label{flex:1;color:#a6aab8;font-size:11px}' +
    '.ul-row input[type=range]{flex:1.4;accent-color:#6b78f0;height:3px;cursor:pointer}' +
    '.ul-num{width:42px;text-align:right;color:#dfe2ec;font-size:10.5px;font-variant-numeric:tabular-nums;flex-shrink:0}' +
    '.ul-row input[type=color]{width:30px;height:22px;padding:0;border:1px solid #34373f;border-radius:5px;background:#15161c;cursor:pointer;flex-shrink:0}' +
    '.ul-row select{flex:1.4;background:#1d1f27;border:1px solid #313440;color:#dfe2ec;border-radius:6px;padding:4px 6px;font:inherit;cursor:pointer}' +
    '.ul-sw{position:relative;width:34px;height:18px;border-radius:10px;background:#33363f;cursor:pointer;flex-shrink:0;transition:background .15s}' +
    '.ul-sw::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#9aa0b2;transition:.15s}' +
    '.ul-sw.on{background:#3a46c8}.ul-sw.on::after{left:18px;background:#fff}' +
    '.ul-note{font-size:10px;color:#6f7384;line-height:1.4;margin:0 0 8px}' +
    '.ul-links{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:11px}' +
    '.ul-link{background:#1d1f27;border:1px solid #2e313c;color:#aeb3c2;border-radius:6px;padding:4px 8px;font-size:10px;cursor:pointer;transition:.13s}' +
    '.ul-link:hover{background:#262934;border-color:#3b4ad0;color:#fff}' +
    '.ul-link .k{color:#6b7cf0;font-size:8.5px;text-transform:uppercase;letter-spacing:.04em;margin-left:5px;opacity:.8}' +
    '.ul-mini{background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:6px;padding:5px 9px;font:inherit;font-size:10.5px;cursor:pointer}' +
    '.ul-mini:hover{background:#262934;color:#fff}' +
    '.ul-url{flex:1.4;background:#1d1f27;border:1px solid #313440;color:#dfe2ec;border-radius:6px;padding:5px 7px;font:inherit;font-size:10.5px;outline:none}' +
    '.ul-presets{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:2px}' +
    '.ul-preset{background:#1d1f27;border:1px solid #2e313c;color:#bcc0cc;border-radius:7px;padding:7px 4px;font-size:10.5px;cursor:pointer;transition:.13s}' +
    '.ul-preset:hover{background:#262934;border-color:#3b4ad0;color:#fff}' +
    '.ul-foot{display:flex;gap:7px;padding:10px 13px;border-top:1px solid #25272f;flex-shrink:0}' +
    '.ul-btn{flex:1;background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:7px;padding:8px;font:inherit;font-size:11px;cursor:pointer;transition:.13s}' +
    '.ul-btn:hover{background:#262934;color:#fff}' +
    '.ul-btn.pri{background:#2c39b8;border-color:#3a46c8;color:#fff}.ul-btn.pri:hover{background:#3543d0}' +
    '#uilab-toast{position:fixed;bottom:18px;right:330px;background:#222633;border:1px solid #3a46c8;color:#fff;padding:8px 14px;border-radius:8px;font:12px Inter,sans-serif;z-index:99999;opacity:0;transform:translateY(6px);transition:.2s;pointer-events:none}' +
    '#uilab-toast.show{opacity:1;transform:none}' +
    /* mode segmented + quick action grid + blend + user presets */
    '.ul-seg{display:flex;background:#1b1d24;border:1px solid #2b2e38;border-radius:8px;padding:2px;gap:2px;margin:0 0 9px}' +
    '.ul-seg button{flex:1;background:none;border:none;color:#9aa0b2;font:inherit;font-size:11px;padding:6px;border-radius:6px;cursor:pointer}' +
    '.ul-seg button.on{background:#2c39b8;color:#fff}' +
    '.ul-seg button[data-mode="individual"].on{background:#13a85a}' +
    /* in Individual mode the global tuning sections are disabled */
    '#uilab-panel.mode-ind .ul-sec{opacity:.32;pointer-events:none;filter:saturate(.35)}' +
    '#uilab-panel.mode-ind .ul-ind{outline:1px solid rgba(43,255,136,.4);outline-offset:3px;border-radius:6px}' +
    '.ul-mode-note{font-size:10px;color:#56d18a;margin:0 0 9px;display:none}' +
    '#uilab-panel.mode-ind .ul-mode-note{display:block}' +
    '.ul-acts{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:9px 0 2px}' +
    '.ul-act{background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:7px;padding:7px 6px;font:inherit;font-size:10.5px;cursor:pointer;transition:.13s;display:flex;align-items:center;justify-content:center;gap:5px}' +
    '.ul-act:hover{background:#262934;color:#fff;border-color:#3b4ad0}' +
    '.ul-act.wide{grid-column:1/-1;width:100%}' +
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
    '.ul-ind.disabled{opacity:.45;pointer-events:none}' +
    '.ul-things{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:4px}' +
    '.ul-thing{background:#1d1f27;border:1px solid #2e313c;color:#c5c9d4;border-radius:6px;padding:6px 5px;font:inherit;font-size:10px;cursor:pointer}' +
    '.ul-thing:hover{background:#262934;color:#fff;border-color:#3b4ad0}' +
    /* live element picker */
    '#uilab-pick-box{position:fixed;z-index:99990;pointer-events:none;border:2px solid #2bff88;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.4),0 0 14px rgba(43,255,136,.7),inset 0 0 12px rgba(43,255,136,.25);background:rgba(43,255,136,.06);transition:all .04s linear;display:none}' +
    '#uilab-pick-box.locked{border-style:solid;border-color:#13c46a;box-shadow:0 0 0 1px rgba(0,0,0,.5),0 0 18px rgba(43,255,136,.9)}' +
    '#uilab-pick-box .tag{position:absolute;top:-18px;left:-2px;background:#13c46a;color:#04210f;font:600 9px Inter,sans-serif;padding:1px 6px;border-radius:4px;white-space:nowrap}' +
    '#uilab-pick-dot{position:fixed;z-index:99991;pointer-events:none;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle,#7dffba,#2bff88 55%,transparent 72%);box-shadow:0 0 12px 3px rgba(43,255,136,.8);transform:translate(-50%,-50%);display:none}' +
    'body.uilab-picking{cursor:crosshair!important}' +
    '.uilab-inserted{box-sizing:border-box}';

  function slider(key, label, min, max, step, unit, mul) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="range" data-k="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '">' +
      '<span class="ul-num" data-num="' + key + '"></span></div>';
  }
  function color(key, label) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="color" data-c="' + key + '"></div>';
  }
  function toggleRow(key, label) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<div class="ul-sw" data-t="' + key + '"></div></div>';
  }
  // effect row: intensity slider in front of an on/off toggle
  function fxRow(key, amtKey, label) {
    return '<div class="ul-row"><label>' + label + '</label>' +
      '<input type="range" data-k="' + amtKey + '" min="0" max="1" step="0.05" style="flex:1.1">' +
      '<div class="ul-sw" data-t="' + key + '"></div></div>';
  }
  function sec(title, rows, collapsed) {
    return '<div class="ul-sec' + (collapsed ? ' col' : '') + '"><h4 data-sec>' + title +
      '<span class="chev" style="margin-left:auto;opacity:.6">▾</span></h4><div class="ul-rows">' + rows + '</div></div>';
  }

  function buildPanel() {
    var st = document.createElement('style');
    st.id = 'uilab-style'; st.textContent = PANEL_CSS;
    document.head.appendChild(st);

    panel = document.createElement('div');
    panel.id = 'uilab-panel';

    var presetBtns = Object.keys(PRESETS).map(function (n) {
      return '<button class="ul-preset" data-preset="' + n + '">' + n + '</button>';
    }).join('');

    panel.innerHTML =
      '<div class="ul-head"><b>UI Lab</b><span class="ul-tag">dev</span>' +
      '<button class="ul-x" title="Close">✕</button></div>' +
      '<div class="ul-body">' +

      '<div class="ul-seg"><button data-mode="global" class="on">Global</button>' +
      '<button data-mode="individual">Individual</button></div>' +
      '<div class="ul-mode-note">Individual mode: global controls are paused. Click an element, then edit just that element below. Switch to <b>Global</b> to change everything again.</div>' +

      '<div class="ul-sec"><h4 data-sec>Presets<span class="chev" style="margin-left:auto;opacity:.6">▾</span></h4>' +
      '<div class="ul-rows">' +
      '<div class="ul-presets">' + presetBtns + '</div>' +
      '<div class="ul-row" style="margin-top:9px"><label>Blend default↔preset</label>' +
      '<input type="range" data-blend min="0" max="1" step="0.02" value="1">' +
      '<span class="ul-num" data-blendnum>100%</span></div>' +
      '<div class="ul-acts">' +
      '<button class="ul-act" data-x="undo">↶ Undo</button>' +
      '<button class="ul-act" data-x="nudge">✦ Slightly change</button>' +
      '<button class="ul-act" data-x="random">🎲 Randomize all</button>' +
      '<button class="ul-act" data-x="randomone">🎯 Randomize one</button>' +
      '</div>' +
      '<div class="ul-locks"><span class="lk-label">Keep while randomizing:</span>' +
      '<button class="ul-lock" data-lock="accent">Colour</button>' +
      '<button class="ul-lock" data-lock="dark">Shade</button>' +
      '<button class="ul-lock" data-lock="hue">Hue</button>' +
      '<button class="ul-lock" data-lock="surfaces">Surfaces</button>' +
      '<button class="ul-lock" data-lock="shape">Shape</button>' +
      '</div>' +
      '<div class="ul-row" style="margin-top:9px"><input class="ul-url" id="ul-preset-name" type="text" placeholder="my preset name…">' +
      '<button class="ul-mini" data-x="savepreset">Save</button></div>' +
      '<div id="ul-userpresets"></div>' +
      '</div></div>' +

      sec('Layout &amp; Spacing',
        slider('density', 'Density', 0.6, 1.5, 0.02) +
        slider('radius', 'Corner radius', 0, 22, 1) +
        slider('borderW', 'Border width', 0, 3, 0.5) +
        slider('scale', 'UI scale', 0.7, 1.3, 0.01) +
        slider('sidebarW', 'Sidebar width', 180, 360, 2) +
        '<div class="ul-row"><label>Font</label><select data-sel="fontFamily">' +
        '<option value="">Inter (default)</option>' +
        '<option value="ui-monospace, Consolas, monospace">Monospace</option>' +
        '<option value="Georgia, serif">Serif</option>' +
        '<option value="system-ui, sans-serif">System</option>' +
        '</select></div>') +

      sec('Surfaces &amp; Color',
        toggleRow('paletteOn', 'Generate palette') +
        slider('h', 'Base hue', 0, 360, 1) +
        slider('s', 'Saturation', 0, 60, 1) +
        slider('l', 'Darkness', 2, 22, 0.5) +
        color('accent', 'Accent') +
        color('accent2', 'Accent 2')) +

      sec('Depth &amp; Impact',
        slider('shadow', 'Shadow depth', 0, 2.5, 0.1) +
        slider('glow', 'Accent glow', 0, 3, 0.1) +
        toggleRow('gradients', 'Gradients')) +

      sec('Assets',
        '<div class="ul-note">Open a free / open-source library, download an asset, then insert it as a background below.</div>' +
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
        slider('bgBlur', 'Image blur', 0, 12, 0.5) +
        '<button class="ul-act wide" id="ul-randasset" data-x="randasset" style="display:none;margin-top:4px">🎲 Randomize asset</button>', true) +

      sec('Effects',
        slider('hueRotate', 'Hue rotate', 0, 360, 1) +
        slider('saturate', 'Saturate', 0, 2.5, 0.05) +
        slider('contrast', 'Contrast', 0.5, 1.8, 0.02) +
        slider('brightness', 'Brightness', 0.5, 1.6, 0.02) +
        slider('blur', 'Blur', 0, 6, 0.2) +
        slider('invert', 'Invert', 0, 1, 0.05) +
        fxRow('scanlines', 'scanlinesAmt', 'Scanlines') +
        fxRow('noise', 'noiseAmt', 'Noise') +
        fxRow('vignette', 'vignetteAmt', 'Vignette') +
        fxRow('animateAccent', 'animateAccentAmt', 'Animate accent'), true) +

      sec('Special Effects',
        toggleRow('neon', 'Neon edges') +
        slider('chroma', 'Chromatic aberration', 0, 6, 0.5) +
        toggleRow('rainbow', 'Rainbow cycle') +
        toggleRow('glitch', 'Glitch') +
        toggleRow('crt', 'CRT screen') +
        toggleRow('grain', 'Film grain') +
        toggleRow('sweep', 'Light sweep') +
        toggleRow('pulse', 'Pulse glow'), true) +

      '<div class="ul-ind disabled" id="ul-ind"><h4 data-sec>Individual edit' +
      '<span class="chev" style="margin-left:auto;opacity:.6">▾</span></h4><div class="ul-rows" id="ul-ind-body">' +
      '<div class="pick-hint">Switch to <b>Individual</b> mode, then click any element in the app. The green box latches onto what your pointer finds.</div>' +
      '</div></div>' +
      '</div>' +

      '<div class="ul-foot">' +
      '<button class="ul-btn" data-act="reset">Reset</button>' +
      '<button class="ul-btn" data-act="disable">Disable</button>' +
      '<button class="ul-btn pri" data-act="copy">Copy CSS</button>' +
      '</div>';

    document.body.appendChild(panel);

    fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.style.display = 'none';
    fileInput.addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) { return; }
      var rd = new FileReader();
      rd.onload = function () { S.bgImage = rd.result; if (S.bgOpacity === 0) S.bgOpacity = 1; apply(); toast('Background inserted'); };
      rd.readAsDataURL(f); this.value = '';
    });
    document.body.appendChild(fileInput);

    indFile = document.createElement('input');
    indFile.type = 'file'; indFile.accept = 'image/*'; indFile.style.display = 'none';
    indFile.addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f || !selectedEl) { return; }
      var rd = new FileReader();
      rd.onload = function () { insertResizableImage(selectedEl, rd.result); toast('Resizable image inserted'); };
      rd.readAsDataURL(f); this.value = '';
    });
    document.body.appendChild(indFile);

    wire();
    wireExt();
    renderUserPresets();
    syncControls();
    mounted = true;
  }

  /* ---- wiring ------------------------------------------------------------ */
  function wire() {
    panel.querySelector('.ul-x').onclick = close;
    panel.addEventListener('input', function (e) {
      var t = e.target, k = t.getAttribute('data-k'), c = t.getAttribute('data-c'),
        sl = t.getAttribute('data-sel'), u = t.getAttribute('data-url');
      if (k) {
        S[k] = parseFloat(t.value);
        // raising an effect's intensity auto-enables its toggle
        if (/Amt$/.test(k)) { var bk = k.replace(/Amt$/, ''); if (bk in S && typeof S[bk] === 'boolean') S[bk] = S[k] > 0; }
        apply();
      }
      else if (c) { S[c] = t.value; apply(); }
      else if (sl) { S[sl] = t.value; apply(); }
      else if (u) { S[u] = t.value.trim(); apply(); }
      else if (t.hasAttribute('data-blend')) { blendInto(parseFloat(t.value)); }
    });
    panel.addEventListener('click', function (e) {
      var t = e.target;
      var sw = t.closest('.ul-sw');
      if (sw) { var k = sw.getAttribute('data-t'); S[k] = !S[k]; apply(); return; }
      var p = t.closest('[data-preset]');
      if (p) { applyPreset(p.getAttribute('data-preset')); return; }
      var h4 = t.closest('h4[data-sec]');
      if (h4) { h4.parentNode.classList.toggle('col'); return; }
      var link = t.closest('[data-open]');
      if (link) { window.open(link.getAttribute('data-open'), '_blank', 'noopener,noreferrer'); return; }
      var act = t.getAttribute('data-act');
      if (act === 'bgfile') { fileInput.click(); }
      else if (act === 'bgclear') { S.bgImage = ''; apply(); toast('Background cleared'); }
      else if (act === 'reset') { S = clone(BASE); teardown(); apply(); toast('Reset to baseline'); }
      else if (act === 'disable') { teardown(); toast('Lab disabled — app pristine'); }
      else if (act === 'copy') { copyCSS(); }
    });
  }

  function syncControls() {
    if (!panel) return;
    panel.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k'); el.value = S[k];
      var num = panel.querySelector('[data-num="' + k + '"]');
      if (num) num.textContent = (k === 'sidebarW' ? Math.round(S[k]) + 'px'
        : k === 'radius' || k === 'borderW' ? S[k] + 'px'
          : k === 'hueRotate' ? S[k] + '°' : S[k]);
    });
    panel.querySelectorAll('[data-c]').forEach(function (el) {
      el.value = S[el.getAttribute('data-c')] || BASE.accent;
    });
    panel.querySelectorAll('[data-sel]').forEach(function (el) {
      el.value = S[el.getAttribute('data-sel')] || '';
    });
    panel.querySelectorAll('[data-url]').forEach(function (el) {
      var v = S[el.getAttribute('data-url')] || '';
      // don't dump a huge inline data: URL into the text field
      el.value = /^data:/.test(v) ? '' : v;
      el.placeholder = /^data:/.test(v) ? 'inserted image ✓' : 'https://…';
    });
    panel.querySelectorAll('[data-t]').forEach(function (el) {
      el.classList.toggle('on', !!S[el.getAttribute('data-t')]);
    });
    var bl = panel.querySelector('[data-blend]');
    if (bl) { bl.value = blend; var bn = panel.querySelector('[data-blendnum]'); if (bn) bn.textContent = Math.round(blend * 100) + '%'; }
    panel.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mode') === mode); });
    panel.classList.toggle('mode-ind', mode === 'individual');
    var ind = panel.querySelector('#ul-ind'); if (ind) ind.classList.toggle('disabled', mode !== 'individual');
    panel.querySelectorAll('[data-lock]').forEach(function (b) { b.classList.toggle('on', !!locks[b.getAttribute('data-lock')]); });
    var ra = panel.querySelector('#ul-randasset'); if (ra) ra.style.display = S.bgImage ? 'block' : 'none';
  }

  function applyPreset(name) {
    var target = resolvePreset(name); if (!target) return;
    selectedPreset = name; blendBase = clone(BASE); blendTarget = target; blend = 1;
    S = clone(target);
    teardown(); apply(); toast(name + ' applied');
  }

  /* ---- export ------------------------------------------------------------ */
  function copyCSS() {
    var lines = [], r = document.documentElement.style;
    ['--accent', '--accent2', '--accent-bg', '--accent-border', '--sidebar-w',
      '--bg0', '--bg1', '--bg2', '--bg3', '--bg4', '--border', '--border2',
      '--panel', '--panel-edge', '--text1', '--text2', '--text3',
      '--steel1', '--steel2', '--steel-edge'].forEach(function (v) {
        var val = r.getPropertyValue(v); if (val) lines.push('  ' + v + ': ' + val.trim() + ';');
      });
    var out = '/* UI Lab export — paste into :root and the overrides below */\n' +
      ':root{\n' + lines.join('\n') + '\n}\n\n' + buildCSS().replace(/}/g, '}\n');
    var done = function () { toast('CSS copied to clipboard'); };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(out).then(done, function () { fallbackCopy(out); done(); });
    else { fallbackCopy(out); done(); }
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea'); ta.value = t;
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  function toast(msg) {
    var el = document.getElementById('uilab-toast');
    if (!el) { el = document.createElement('div'); el.id = 'uilab-toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  /* ===================== EXTENSIONS ====================================== */

  /* ---- history / undo ---------------------------------------------------- */
  function pushHistory() { history.push(clone(S)); if (history.length > 60) history.shift(); }
  function undo() {
    if (!history.length) { toast('Nothing to undo'); return; }
    S = history.pop(); blend = 1; teardown(); apply(); toast('Undid last change');
  }

  /* ---- colour + state interpolation (blend slider) ----------------------- */
  function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function hexArr(h) { var s = hexToRgb(h).split(','); return [+s[0], +s[1], +s[2]]; }
  function arrHex(a) { return '#' + a.map(function (n) { return ('0' + clampNum(Math.round(n), 0, 255).toString(16)).slice(-2); }).join(''); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpHex(a, b, t) { var x = hexArr(a), y = hexArr(b); return arrHex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]); }
  var COLOR_KEYS = { accent: 1, accent2: 1 };
  function resolvePreset(name) {
    if (PRESETS[name]) return Object.assign(clone(BASE), PRESETS[name]);
    var up = getUserPresets(); if (up[name]) return Object.assign(clone(BASE), up[name]);
    return null;
  }
  function lerpStates(a, b, t) {
    var out = clone(a);
    Object.keys(BASE).forEach(function (k) {
      var av = a[k], bv = b[k];
      if (k === 'bgImage') { out[k] = S.bgImage; return; }
      if (COLOR_KEYS[k]) { out[k] = lerpHex(av || BASE.accent, bv || BASE.accent, t); }
      else if (typeof av === 'number' && typeof bv === 'number') { out[k] = Math.round(lerp(av, bv, t) * 1000) / 1000; }
      else if (typeof av === 'boolean' || typeof bv === 'boolean') { out[k] = t >= 0.5 ? bv : av; }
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
      density: Math.round(rand(0.75, 1.3) * 100) / 100,
      radius: Math.round(rand(0, 20)),
      borderW: [0, 1, 1, 1.5, 2][Math.floor(rand(0, 5))],
      scale: 1, shadow: Math.round(rand(0, 2.2) * 10) / 10, glow: Math.round(rand(0, 2.5) * 10) / 10,
      gradients: Math.random() < 0.5,
      paletteOn: true, h: Math.round(rand(0, 360)), s: Math.round(rand(6, 52)), l: Math.round(rand(4, 15)),
      accent: randHex(), accent2: randHex(),
      neon: Math.random() < 0.3, pulse: Math.random() < 0.2,
      chroma: Math.random() < 0.25 ? Math.round(rand(1, 4)) : 0
    });
    applyLocks(keep);
    // never wipe an installed asset when randomizing the theme
    S.bgImage = keep.bgImage; S.bgFit = keep.bgFit; S.bgOpacity = keep.bgOpacity;
    S.bgScrim = keep.bgScrim; S.bgBlur = keep.bgBlur;
    teardown(); apply(); toast('Randomized 🎲' + lockSummary());
  }
  // re-apply any "kept" (locked) aspects from a previous state
  function applyLocks(keep) {
    if (locks.accent) { S.accent = keep.accent; S.accent2 = keep.accent2; }
    if (locks.hue) { S.h = keep.h; }
    if (locks.dark) { S.l = keep.l; S.paletteOn = keep.paletteOn; }
    if (locks.surfaces) { S.gradients = keep.gradients; S.glow = keep.glow; S.shadow = keep.shadow; S.neon = keep.neon; }
    if (locks.shape) { S.radius = keep.radius; S.density = keep.density; S.borderW = keep.borderW; }
  }
  function lockSummary() {
    var on = Object.keys(locks).filter(function (k) { return locks[k]; });
    return on.length ? ' (kept ' + on.join(', ') + ')' : '';
  }
  // randomize a single random aspect (respecting locks)
  function randomizeOne() {
    pushHistory();
    var pool = [];
    if (!locks.accent) pool.push(['accent', function () { S.accent = randHex(); S.accent2 = randHex(); }]);
    if (!locks.hue) pool.push(['hue', function () { S.paletteOn = true; S.h = Math.round(rand(0, 360)); }]);
    if (!locks.dark) pool.push(['shade', function () { S.paletteOn = true; S.l = Math.round(rand(4, 16)); }]);
    pool.push(['saturation', function () { S.paletteOn = true; S.s = Math.round(rand(6, 52)); }]);
    if (!locks.shape) pool.push(['radius', function () { S.radius = Math.round(rand(0, 20)); }]);
    if (!locks.shape) pool.push(['density', function () { S.density = Math.round(rand(0.75, 1.3) * 100) / 100; }]);
    if (!locks.surfaces) pool.push(['glow', function () { S.glow = Math.round(rand(0, 2.5) * 10) / 10; }]);
    if (!locks.surfaces) pool.push(['shadow', function () { S.shadow = Math.round(rand(0, 2.2) * 10) / 10; }]);
    if (!locks.surfaces) pool.push(['gradients', function () { S.gradients = !S.gradients; }]);
    if (!pool.length) { toast('Everything is locked'); return; }
    var pick = pool[Math.floor(Math.random() * pool.length)];
    pick[1](); teardown(); apply(); toast('Randomized: ' + pick[0]);
  }
  // randomize how an installed background asset is presented (keeps the image)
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
    S.density = clampNum(S.density * rand(0.93, 1.07), 0.6, 1.5);
    S.radius = clampNum(S.radius + Math.round(rand(-2, 2)), 0, 22);
    S.glow = clampNum(S.glow + rand(-0.3, 0.3), 0, 3);
    S.shadow = clampNum(S.shadow + rand(-0.25, 0.25), 0, 2.5);
    S.h = (S.h + Math.round(rand(-16, 16)) + 360) % 360;
    S.s = clampNum(S.s + Math.round(rand(-5, 5)), 0, 60);
    S.l = clampNum(S.l + rand(-1, 1), 2, 22);
    S.accent = lerpHex(S.accent || BASE.accent, randHex(), 0.18);
    teardown(); apply(); toast('Slightly changed ✦');
  }
  /* ---- user presets (save / load / delete) ------------------------------ */
  function getUserPresets() { try { return JSON.parse(localStorage.getItem(UPKEY)) || {}; } catch (e) { return {}; } }
  function setUserPresets(o) { try { localStorage.setItem(UPKEY, JSON.stringify(o)); } catch (e) {} }
  function saveUserPreset() {
    var inp = panel.querySelector('#ul-preset-name'); var name = (inp.value || '').trim();
    if (!name) { toast('Name your preset first'); inp.focus(); return; }
    var up = getUserPresets(); up[name] = clone(S); setUserPresets(up);
    inp.value = ''; renderUserPresets(); toast('Saved "' + name + '"');
  }
  function deleteUserPreset(name) {
    var up = getUserPresets(); delete up[name]; setUserPresets(up); renderUserPresets(); toast('Deleted "' + name + '"');
  }
  function renderUserPresets() {
    var box = panel && panel.querySelector('#ul-userpresets'); if (!box) return;
    var up = getUserPresets(), names = Object.keys(up);
    box.innerHTML = names.length ? names.map(function (n) {
      var safe = n.replace(/"/g, '&quot;');
      return '<div class="ul-up"><span data-up="' + safe + '" title="Load">' + n + '</span>' +
        '<button data-upd="' + safe + '" title="Delete">🗑</button></div>';
    }).join('') : '';
  }

  /* ---- global / individual mode + live element picker -------------------- */
  function setMode(m) {
    mode = m;
    if (m === 'individual') enterIndividual(); else exitIndividual();
    syncControls();
  }
  function enterIndividual() {
    document.body.classList.add('uilab-picking');
    if (!pickBox) {
      pickBox = document.createElement('div'); pickBox.id = 'uilab-pick-box';
      pickBox.innerHTML = '<div class="tag"></div>'; document.body.appendChild(pickBox);
      pickDot = document.createElement('div'); pickDot.id = 'uilab-pick-dot'; document.body.appendChild(pickDot);
    }
    pickDot.style.display = 'block';
    document.addEventListener('mousemove', onPickMove, true);
    document.addEventListener('click', onPickClick, true);
  }
  function exitIndividual() {
    document.body.classList.remove('uilab-picking');
    document.removeEventListener('mousemove', onPickMove, true);
    document.removeEventListener('click', onPickClick, true);
    if (pickBox) pickBox.style.display = 'none';
    if (pickDot) pickDot.style.display = 'none';
  }
  function inLab(el) { return !el || (panel && panel.contains(el)) || (el.id && String(el.id).indexOf('uilab') === 0) || (el.closest && el.closest('#uilab-panel,#uilab-toast')); }
  function descEl(el) {
    var s = el.tagName.toLowerCase();
    if (el.id && String(el.id).indexOf('uilab') !== 0) s += '#' + el.id;
    else if (el.className && typeof el.className === 'string') { var c = el.className.trim().split(/\s+/)[0]; if (c) s += '.' + c; }
    return s;
  }
  function onPickMove(e) {
    if (pickDot) { pickDot.style.left = e.clientX + 'px'; pickDot.style.top = e.clientY + 'px'; }
    var el = e.target;
    if (inLab(el)) { pickBox.style.display = 'none'; return; }
    var r = el.getBoundingClientRect();
    pickBox.style.display = 'block';
    pickBox.style.left = r.left + 'px'; pickBox.style.top = r.top + 'px';
    pickBox.style.width = r.width + 'px'; pickBox.style.height = r.height + 'px';
    pickBox.querySelector('.tag').textContent = descEl(el);
  }
  function onPickClick(e) {
    if (inLab(e.target)) return; // let panel clicks work normally
    e.preventDefault(); e.stopPropagation();
    selectElement(e.target);
  }
  function selectElement(el) {
    selectedEl = el;
    pickBox.classList.add('locked');
    renderIndividual();
    var ind = panel.querySelector('#ul-ind');
    if (ind) ind.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    toast('Selected ' + descEl(el));
  }
  function ensureOrig(el) {
    for (var i = 0; i < origStyles.length; i++) if (origStyles[i].el === el) return;
    origStyles.push({ el: el, style: el.getAttribute('style') || '' });
  }
  function restoreIndividual() {
    exitIndividual();
    origStyles.forEach(function (o) { if (o.style) o.el.setAttribute('style', o.style); else o.el.removeAttribute('style'); });
    origStyles = [];
    Array.prototype.slice.call(document.querySelectorAll('.uilab-inserted')).forEach(function (n) { n.remove(); });
    selectedEl = null; mode = 'global';
    var ind = panel && panel.querySelector('#ul-ind'); if (ind) ind.classList.add('disabled');
  }
  var IND_EFFECTS = [['', 'none'], ['blur(2px)', 'Blur'], ['brightness(1.4)', 'Brighten'],
    ['grayscale(1)', 'Grayscale'], ['drop-shadow(0 0 10px var(--accent))', 'Glow'],
    ['saturate(2)', 'Saturate'], ['invert(1)', 'Invert'], ['sepia(0.7)', 'Sepia']];
  var IND_THINGS = ['Panel', 'Switch', 'Button', 'Badge', 'Divider', 'Label', 'Progress', 'Image', 'Gradient', 'Icon'];
  function renderIndividual() {
    var body = panel.querySelector('#ul-ind-body'); if (!body) return;
    body.innerHTML =
      '<div class="pick-hint">Editing <b>' + descEl(selectedEl) + '</b></div>' +
      '<div class="ul-row"><label>Text colour</label><input type="color" data-ind="color"></div>' +
      '<div class="ul-row"><label>Background</label><input type="color" data-ind="bg"></div>' +
      '<div class="ul-row"><label>Gradient</label><input type="color" id="ind-g1" value="#5b6bf8">' +
      '<input type="color" id="ind-g2" value="#ff4fa3"><button class="ul-mini" data-ind="gradient">Apply</button></div>' +
      '<div class="ul-row"><label>Gradient angle</label><input type="range" id="ind-gang" min="0" max="360" step="5" value="135"></div>' +
      '<div class="ul-row"><label>Insert JPEG</label><button class="ul-mini" data-ind="image">Choose…</button><span style="font-size:10px;color:#6f7384">resizable</span></div>' +
      '<div class="ul-row"><label>Add effect</label><select data-ind="effect">' +
      IND_EFFECTS.map(function (e) { return '<option value="' + e[0] + '">' + e[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="pick-hint" style="margin-top:6px">Insert into element</div>' +
      '<div class="ul-things">' + IND_THINGS.map(function (t) { return '<button class="ul-thing" data-thing="' + t + '">+ ' + t + '</button>'; }).join('') + '</div>' +
      '<div class="ul-row" style="margin-top:8px"><button class="ul-mini" data-ind="clearedits">Reset element</button>' +
      '<button class="ul-mini" data-ind="done">Done</button></div>';
  }
  function insertResizableImage(host, url) {
    var w = document.createElement('div'); w.className = 'uilab-inserted';
    w.style.cssText = 'resize:both;overflow:hidden;width:180px;height:120px;min-width:40px;min-height:40px;' +
      'border:1px solid var(--border2,#333);border-radius:8px;margin:6px 0;background-position:center;background-size:cover;' +
      'background-image:url("' + String(url).replace(/"/g, '%22') + '")';
    host.appendChild(w);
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
      case 'Gradient': n.style.cssText = base + 'width:100%;height:48px;border-radius:8px;background:linear-gradient(90deg,var(--accent,#5b6bf8),#ff4fa3)'; break;
      case 'Icon': n.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--accent,#5b6bf8)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>'; n.style.cssText = base; break;
      default: n.textContent = type;
    }
    host.appendChild(n);
  }
  function indAction(name, t) {
    if (!selectedEl) { toast('Pick an element first'); return; }
    ensureOrig(selectedEl);
    if (name === 'gradient') {
      var g1 = panel.querySelector('#ind-g1').value, g2 = panel.querySelector('#ind-g2').value,
        ang = panel.querySelector('#ind-gang').value;
      selectedEl.style.backgroundImage = 'linear-gradient(' + ang + 'deg,' + g1 + ',' + g2 + ')';
    } else if (name === 'image') { indFile.click(); }
    else if (name === 'clearedits') {
      var o = origStyles.filter(function (x) { return x.el === selectedEl; })[0];
      if (o) { o.style ? selectedEl.setAttribute('style', o.style) : selectedEl.removeAttribute('style'); }
      Array.prototype.slice.call(selectedEl.querySelectorAll('.uilab-inserted')).forEach(function (n) { n.remove(); });
      toast('Element reset');
    } else if (name === 'done') { var b = panel.querySelector('#ul-ind-body'); if (pickBox) pickBox.classList.remove('locked'); }
  }

  /* ---- wiring for the extension controls --------------------------------- */
  function wireExt() {
    // snapshot before any style-changing interaction (for Undo)
    panel.addEventListener('pointerdown', function (e) {
      // one undo-snapshot per gesture on continuous controls, presets & preset loads
      // (randomize / randomize-one / nudge push their own history inside the function)
      if (e.target.closest('input[type=range],input[type=color],select,.ul-sw,.ul-preset,[data-blend],[data-up]')) pushHistory();
    }, true);

    panel.addEventListener('click', function (e) {
      var m = e.target.closest('[data-mode]'); if (m) { setMode(m.getAttribute('data-mode')); return; }
      var lk = e.target.closest('[data-lock]');
      if (lk) { var lkk = lk.getAttribute('data-lock'); locks[lkk] = !locks[lkk]; lk.classList.toggle('on', locks[lkk]); return; }
      var x = e.target.closest('[data-x]');
      if (x) {
        var a = x.getAttribute('data-x');
        if (a === 'undo') undo();
        else if (a === 'random') randomize();
        else if (a === 'randomone') randomizeOne();
        else if (a === 'nudge') slightlyChange();
        else if (a === 'randasset') randomizeAsset();
        else if (a === 'savepreset') saveUserPreset();
        return;
      }
      var up = e.target.closest('[data-up]'); if (up) { applyPreset(up.getAttribute('data-up')); return; }
      var upd = e.target.closest('[data-upd]'); if (upd) { deleteUserPreset(upd.getAttribute('data-upd')); return; }
      var th = e.target.closest('[data-thing]'); if (th) { if (!selectedEl) { toast('Pick an element first'); return; } ensureOrig(selectedEl); insertThing(th.getAttribute('data-thing'), selectedEl); return; }
      var ind = e.target.closest('[data-ind]');
      if (ind && (ind.tagName === 'BUTTON')) { indAction(ind.getAttribute('data-ind'), ind); return; }
    });

    panel.addEventListener('input', function (e) {
      var ind = e.target.getAttribute('data-ind');
      if (!ind || !selectedEl) return;
      ensureOrig(selectedEl);
      if (ind === 'color') selectedEl.style.color = e.target.value;
      else if (ind === 'bg') selectedEl.style.backgroundColor = e.target.value;
      else if (ind === 'effect') selectedEl.style.filter = e.target.value;
    });
  }

  // initialise blend endpoints so the slider works before a preset is chosen
  blendBase = clone(BASE); blendTarget = resolvePreset('Clean');

  /* ---- open / close ------------------------------------------------------ */
  function open() { if (!mounted) buildPanel(); requestAnimationFrame(function () { panel.classList.add('open'); }); }
  function close() { if (panel) panel.classList.remove('open'); }
  function toggle() { if (panel && panel.classList.contains('open')) close(); else open(); }

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) { e.preventDefault(); toggle(); }
  });

  /* re-apply persisted look on load (so it survives reloads while tuning) */
  if (load()) apply();

  window.UILab = { open: open, close: close, toggle: toggle, apply: apply,
    teardown: teardown, undo: undo, randomize: randomize, setMode: setMode,
    reset: function () { S = clone(BASE); blend = 1; selectedPreset = null; teardown(); apply(); },
    get state() { return S; } };
})();
