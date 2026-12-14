# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal landing page for Emerson Mendes, served by GitHub Pages at https://emersonmendes.github.io/ (custom domain `www.emersonmendes.com.br` via `CNAME`). It renders a retro CRT monitor showing a fake terminal: on load it "types out" `emerson.txt`, then hands control to an interactive shell with a few commands and a Snake game. On desktop the monitor is a 3D model (three.js), standing on an office desk with a PC tower beside it, that can be rotated and zoomed; on mobile, or when WebGL / three.js isn't available, it is the flat CSS monitor.

Plain static site: `index.html` + `index.css` + `index.js` + `monitor3d.js` + `emerson.txt` (plus its translations `emerson.pt.txt`, `emerson.es.txt`). No build step, package manager, or linter. `_config.yml` (Jekyll hacker theme) exists only for GitHub Pages; the page doesn't use Jekyll layouts.

## Running locally

`emerson.txt` is fetched via `$.get`, so opening `index.html` from `file://` won't work. Serve the directory over HTTP:

```sh
python3 -m http.server 8000
```

Deploy = push to `master` (GitHub Pages).

## Tests

**Rule: every new feature or bug fix must come with tests in `tests/tests.js` covering the new behavior, and `tests/run.sh` must pass before committing.** When changing existing behavior, update the affected tests in the same change.

```sh
tests/run.sh            # whole suite in headless Chrome; exit 0 = all passed
tests/run.sh "Tab"      # only tests whose name contains "Tab" (case-insensitive)
```

Or open http://localhost:8000/tests/ (optionally `?grep=Tab`) with the local server running to see results in the browser. Needs `python3` and Chrome/Chromium (`CHROME=...` to override), plus network access for the jQuery and three.js CDNs (WebGL runs on Chrome's software renderer).

How it works: `tests/index.html` loads the real `index.html` in an iframe; `tests/harness.js` drives it with synthetic `KeyboardEvent`s (with `keyCode`/`which` patched in, since the site reads those) and reads results from the DOM. Before each test it resets the terminal to an empty prompt in `/home/emerson` with empty history. The iframe loads `index.html?lang=en`, so tests run in English whatever the browser language; tests that switch language with `switchLang(code)` must switch back to `"en"` in a `finally`. Useful helpers: `run(cmd)` returns the output lines, `line()` returns the input line with `|` at the cursor (e.g. `"cat |emerson.txt"`), `type`, `key(KEY.X, {ctrl, target})`, `consoleLines`, `setViewport(px)` (≤768 switches to mobile input). Headless Chrome runs with virtual time, so `setTimeout` waits are instant, but `requestAnimationFrame` never fires (poll with `waitFor` instead) and CSS transitions never advance (the harness disables them, so computed styles show the final value immediately). `tests/` is excluded from the published site in `_config.yml`.

The suite runs with the 3D monitor on (the harness waits for `Monitor3D.ready` and sets `Monitor3D.animate = false`, so camera moves jump instead of easing), and puts the camera back in the starting view before each test. So element rectangles are perspective projections: use layout sizes (`offsetWidth`) for exact values. Helpers for the 3D part: `pose()` (camera `theta`/`phi`/`radius`), `wheel(el, deltaY)`, `drag(el, dx, dy)`; nothing is drawn by itself (no `requestAnimationFrame`), so call `w.Monitor3D.render()` after moving the camera by hand. `setViewport(≤768)` also switches back to the CSS monitor.

## Architecture (`index.js`)

jQuery **1.4.2** loaded from the Google CDN — use the old API (`bind`/`unbind`, namespaced events like `.mobileterm` / `.crtscr`), not `on`/`off`. Code is ES5 with global singleton objects that call each other directly:

- **I18n** – UI language: `en`, `pt` or `es`. Starting language is `?lang=` in the URL, then the choice saved in `localStorage` (`lang`), then the first supported browser language (`navigator.languages`), else English (`pick`/`detect`). All user-facing strings live in `I18n.strings` and are read with `I18n.t(key, vars)` (`{name}` placeholders); every new string needs all three languages. **Commands, paths, file names and technical words (`root`, `home`, `snake`…) are never translated.** The EN/PT/ES keys on the monitor case (`#lang-switch`) call `I18n.change()`, which saves the choice, updates `<html lang>`/aria labels (`apply`) and replays `Boot.start()` in the new language (stopping Snake first; if the monitor is off it only switches, and the next boot uses it).
- **Boot** – boot sequence: runs `Typer` on an interval until `emerson.txt` is fully typed, then calls `Terminal.init()`. `Boot.stop()` clears every timer (Typer, boot, terminal cursor).
- **Typer** – loads `emerson.txt` for the current language (`Typer.files`: `emerson.txt` / `emerson.pt.txt` / `emerson.es.txt`, cached in `Typer.cache`; inside the terminal it is always called `emerson.txt`) and progressively renders it into `#console` (newlines → `<br/>`). `emerson.txt` is **HTML**, not plain text: it contains `<span class="term-host">…` prompt markup, links, and `<p>` tags. Keep the prompt markup in sync with `Terminal.getPromptHtml()`, and keep the three language files in sync with each other (same markup and links, only the prose translated).
- **Terminal** – the interactive shell. A tiny virtual FS where only `/`, `/home`, `/home/emerson`, and `emerson.txt` exist (`listDirAt`, `isValidPath`, `isEmersonFile`); path arguments go through `resolvePath` (absolute or relative, `.`/`..`). Commands are a single `if/else` chain in `processCommand()`; adding a command means adding a branch there **and** a line in the `help` output. `rm emerson.txt` is deliberately refused. Line editing state is `input` + `cursorPos`; change it through `setInput`/`insertText`/`deleteChar`/`moveCursorTo` so the display stays in sync. The input line is `#cmd-input` (text before cursor) + `#cursor` + `#cmd-after` (`inputLineHtml()` / `removeInputLine()`); `processCommand` replaces it with the echoed command and appends a fresh prompt. Also has Tab completion (`complete`) and ↑/↓ history (`history`, `historyIndex`, `historyDraft`).
- **Snake** – takes over `#console` and the keyboard (unbinds terminal handlers), renders an ASCII grid; on game over/ESC it calls `Terminal.init()` to restore the shell. `Snake.stop()` tears the game down without restoring the shell (used by Power and I18n).
- **Power** – monitor power button; toggles CRT off/on CSS animation classes (`powering-off`, `is-off`, `powering-on`) on `.crt-screen` and replays `Boot.start()` when turned back on. Must tear down Snake/Terminal state when turning off.
- **Computer** – the PC the monitor is plugged into (the tower of the 3D scene). `#pc-power` toggles it and `#pc-reset` restarts it. Off = `halt()` (stops boot/terminal/snake and their key handlers) and the monitor, if on, shows the "no signal" message (`showNoSignal`, a `.no-signal` box in `#console`); on or reset = `Boot.start()`. It only draws when `screenReady()` (monitor on and not mid-animation); otherwise `Power.turnOn` decides what appears: boot if the computer is on, no signal if not. `I18n.change` likewise only re-translates the message while it is off. Reset does nothing while off. The buttons exist only on the 3D tower, so `Monitor3D.disable()` switches the computer back on.
- **CrtScroll** – custom scrollbar for `#crt-content` (drag/click on track), kept in sync via a `MutationObserver` on `#console`.
- **MobileTerm** – at `max-width: 768px`, keyboard input comes from the hidden `#terminal-mobile-input` (to open the virtual keyboard) and is mirrored (value and caret) into `Terminal.input`/`cursorPos`, instead of document `keydown`/`keypress`. Toggles `body.mobile-term-active` / `body.mobile-snake`, which `index.css` uses in its mobile media query.

## 3D monitor (`monitor3d.js`)

ES module (the only one; `three` and its addons come from a pinned CDN version through the import map in `index.html`). It is a progressive enhancement and **never touches the terminal logic**: it does not redraw the terminal, it moves the real DOM onto a model.

- **Layers** – `#stage3d` holds a `CSS3DRenderer` layer and, on top of it, the WebGL canvas with `pointer-events: none`. `.crt-screen`, the power button (+ LED, wrapped in `.power-slot` so `.power-btn.is-on + .power-led` still matches), `#lang-switch` and the tower's `#pc-power` / `#pc-reset` are moved into the CSS3D layer as `CSS3DObject`s, so `index.js` keeps working on the same elements (same handlers, same selectors). The screen mesh is drawn with `NoBlending` and writes alpha 0 plus a little glare (`buildScreen`), which lets the DOM show through the canvas as if behind glass; the rest of the model hides it when the monitor is turned. The case buttons are drawn in WebGL and the real `<button>`s are invisible hit areas on top of them (keep them hit-testable: no `opacity: 0` / `display: none`); LEDs mirror the buttons' classes through a `MutationObserver` (`syncLeds`): `is-on` for the monitor's and the tower's, `is-active` for the language keys.
- **Model** – built in code (`buildMonitor`), no asset files: units are the CSS pixels of the 800×600 screen, origin at the screen centre, z towards the viewer. Frame = extruded rounded rectangle with a hole, lip and housing = `loft()` over `ring()` cross-sections (`HOUSING`), stand = lathe, labels = canvas-texture `decal()`s. Around it: `buildTower()` (one beige-box PC to the right of the monitor; its front and back are canvas textures, `towerFascia` / `towerBack`; its round power button, small reset button and LED are real, see **Computer**) and the decorative `buildDesk()` (laminate top at `GROUND_Y`, steel legs, drawer unit) over `buildFloor()` at `FLOOR_Y`. The groups are in `Monitor3D.parts` (`monitor`, `tower`, `desk`). Placement constants (`TOWER_*`, `DESK_*`) sit at the top of the file; if things move, re-check the key light's shadow frustum in `build()` and the framing of the `"free"` view in `poseOf()`.
- **Camera** – `OrbitControls` on `#stage3d`: drag rotates, wheel/pinch zooms (`minDistance`/`maxDistance`), no pan. `pointerdown`/`contextmenu` on the screen and on the buttons stop propagating, so drags there select text / click instead of rotating; the wheel over `#crt-content` is left to the terminal only while it has something to scroll. Named views live in `poseOf()` (`"free"` = starting three-quarter view of monitor and tower, `"front"` = the monitor alone, centred, straight, fitted to the window) and `setView(name)` eases to them; the floating `#view-menu` buttons (outside the monitor) call it. `Monitor3D.view` becomes `"custom"` as soon as the user moves the camera.
- **Lifecycle** – `Monitor3D.sync()` (on load and on every `resize`, bound through jQuery so triggered resizes count) turns 3D on for desktop viewports and off at `max-width: 768px` or if WebGL fails; `disable()` puts every element back where the CSS monitor had it. `body.is-3d` is set while it is on. `html.m3d-pending` (inline script in `index.html`) hides the CSS monitor while three.js loads; it is removed when 3D starts, fails to load (`onerror`) or after a timeout. Rendering is on demand (`needsRender`), not a constant loop.
- New user-facing strings for it go in `I18n.strings` like any other (`ui.frontView`, `ui.viewHint`, …) and are applied in `I18n.apply()`.

Mode/state is tracked by global flags (`Terminal.isActive`, `Snake.isActive`, `Power.isOn`/`busy`). Each mode switch unbinds document key handlers and binds its own, so any new mode must do the same and restore the terminal on exit. `Terminal.attachEvents()` is re-run on window resize to switch between desktop and mobile input.

## Styling (`index.css`)

Color tokens are CSS variables on `:root` (`--term-green`, `--term-blue`, `--term-pink`, …). CRT effects (scanlines, flicker, power on/off keyframes) and the mobile layout (`@media (max-width: 768px)`) live here. Some inline colors in `Terminal`'s `help` output are hardcoded hex values matching those tokens.

Rules under `body.is-3d` (last section) apply only while the 3D monitor is on: they hide `.scene`, size `.crt-screen` to the model's 800×600 screen, strip the looks of the case buttons (they become hit areas over the 3D ones) and style the floating view menu. The colours of the 3D model itself are constants at the top of `monitor3d.js`.
