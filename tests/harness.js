/*
 * Minimal test harness: loads the real site (../index.html) in an iframe and
 * drives it with synthetic keyboard events. No dependencies.
 *
 * - test(name, fn, { reset: false }) registers a test (fn may be async).
 *   Before each test the terminal is reset to a fresh prompt in /home/emerson
 *   with empty history, unless { reset: false }.
 * - Results go to #summary; data-status="pass" | "fail" | "error" is what
 *   tests/run.sh reads.
 */
"use strict";

const frame = document.getElementById("site");
/** The site's window (Terminal, Snake, Power, MobileTerm, $ ...). */
let w;
const tests = [];

function test(name, fn, opts) {
    tests.push({ name, fn, reset: !(opts && opts.reset === false) });
}

// ---------------------------------------------------------------- assertions

function fail(msg) {
    throw new Error(msg);
}

/** Deep equality via JSON — for strings/numbers/arrays/plain objects, not DOM nodes (use ok(a === b)). */
function eq(actual, expected, msg) {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a !== e) fail((msg ? msg + ": " : "") + "expected " + e + ", got " + a);
}

function ok(cond, msg) {
    if (!cond) fail(msg || "expected a truthy value");
}

function contains(haystack, needle, msg) {
    if (!String(haystack).includes(needle)) {
        fail((msg ? msg + ": " : "") + JSON.stringify(needle) + " not found in " + JSON.stringify(haystack));
    }
}

// ------------------------------------------------------------------- timing

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(cond, timeoutMs, label) {
    const start = Date.now();
    while (!cond()) {
        if (Date.now() - start > (timeoutMs || 5000)) fail("timed out waiting for " + (label || "condition"));
        await sleep(20);
    }
}

// ------------------------------------------------------------- site drivers

const KEY = {
    BACKSPACE: 8, TAB: 9, ENTER: 13, ESC: 27, END: 35, HOME: 36,
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, DELETE: 46, A: 65, E: 69,
};

/** Dispatches a keyboard event (keyCode/which set like a real browser) and returns it. */
function key(code, opts) {
    opts = opts || {};
    const e = new w.KeyboardEvent(opts.type || "keydown", {
        bubbles: true,
        cancelable: true,
        ctrlKey: !!opts.ctrl,
    });
    Object.defineProperty(e, "keyCode", { get: () => code });
    Object.defineProperty(e, "which", { get: () => code });
    (opts.target || w.document).dispatchEvent(e);
    return e;
}

/** Types text like a desktop keyboard: keydown, then keypress unless cancelled. */
function type(text) {
    for (const ch of text) {
        const down = key(0);
        if (!down.defaultPrevented) key(ch.charCodeAt(0), { type: "keypress" });
    }
}

function htmlToText(html) {
    const d = document.createElement("div");
    d.innerHTML = html;
    return d.textContent;
}

/** Screen contents as plain-text lines (split on <br>). */
function consoleLines() {
    return w.document.getElementById("console").innerHTML.split(/<br\s*\/?>/i).map(htmlToText);
}

/** Types a command, presses Enter and returns the output lines (without echo and new prompt). */
function run(cmd) {
    const before = consoleLines().length;
    type(cmd);
    key(KEY.ENTER);
    const lines = consoleLines();
    return lines.slice(before, lines.length - 1);
}

/** Current input line with "|" marking the cursor, e.g. "cat |emerson.txt". */
function line() {
    const before = w.document.getElementById("cmd-input").textContent;
    const after = w.document.getElementById("cmd-after").textContent;
    return before + "|" + after;
}

function clearLine() {
    w.Terminal.setInput("");
}

/** Resizes the site's viewport (e.g. below 768px for the mobile input mode). */
async function setViewport(width) {
    frame.style.width = width + "px";
    void frame.offsetWidth; // force layout so the iframe picks up its new size
    // (requestAnimationFrame never fires in headless Chrome with virtual time, so poll instead)
    await waitFor(() => w.MobileTerm.useMobileCapture() === (width <= 768), 3000, "viewport " + width + "px");
    w.$(w).trigger("resize");
}

/**
 * Stands in for the page's AudioContext (see Speaker in index.js): nothing comes out
 * of a test, and what would have is kept. `sources` are the sounds started, in order:
 * { buffer, loop, playbackRate, to, started: { when, offset }, stopped }; a gain is
 * { gain, to }; `to` = the nodes it is connected to; a param keeps its `value` and
 * what was scheduled on it (`events`: ["set", value, time] / ["target", value, time, lag] /
 * ["cancel", time]). `decodes` are the files given to decode: { bytes, done, fail }.
 */
class FakeAudio {
    constructor() {
        this.currentTime = 0;
        this.sampleRate = 8000;
        this.state = "running";
        this.destination = { to: [] };
        this.sources = [];
        this.decodes = [];
    }
    param(value) {
        return {
            value, events: [],
            setValueAtTime(v, t) { this.value = v; this.events.push(["set", v, t]); },
            setTargetAtTime(v, t, lag) { this.events.push(["target", v, t, lag]); },
            cancelScheduledValues(t) { this.events.push(["cancel", t]); }
        };
    }
    node(more) {
        return Object.assign({ to: [], connect(other) { this.to.push(other); return other; } }, more);
    }
    createGain() {
        return this.node({ gain: this.param(1) });
    }
    createBufferSource() {
        const source = this.node({
            buffer: null, loop: false, playbackRate: this.param(1), started: null, stopped: null,
            start(when, offset) { this.started = { when: when || 0, offset: offset || 0 }; },
            stop(when) { this.stopped = when || 0; }
        });
        this.sources.push(source);
        return source;
    }
    createBuffer(channels, length, sampleRate) {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (c) => data[c] };
    }
    decodeAudioData(bytes, done, fail) {
        this.decodes.push({ bytes, done, fail });
    }
    resume() {
        this.state = "running";
        return Promise.resolve();
    }
}

/**
 * What the record player's loudspeaker (Speaker in index.js) did in this test: `made` =
 * the audio contexts it made (FakeAudio: at most one), `asked` = the files it asked
 * for ({ url, done }: call `done(bytes)` for the file to arrive; none is fetched).
 * `get` is the page's own way of fetching one.
 */
let sound = null;

/**
 * How the 3D monitor was when the page had just loaded, before any test moved the camera:
 * { view, pose, pressed, steams } (pressed = the views whose menu button was down;
 * steams = whether the steam over the mug was left to move by itself).
 */
let start = null;

/** Camera of the 3D monitor: { theta, phi, radius, target } (theta 0 = straight in front). */
function pose() {
    return w.Monitor3D.pose();
}

/**
 * Mouse wheel over an element of the site (deltaY < 0 = scroll up / zoom in), with the
 * pointer at the page point `at`, or else in the middle of the element.
 */
function wheel(target, deltaY, at) {
    const r = target.getBoundingClientRect();
    const e = new w.WheelEvent("wheel", {
        bubbles: true, cancelable: true, deltaY,
        clientX: at ? at.x : r.left + r.width / 2, clientY: at ? at.y : r.top + r.height / 2,
    });
    target.dispatchEvent(e);
    return e;
}

/**
 * Mouse drag by (dx, dy) pixels starting on `target`: at its top-left corner + 5px, or at
 * the page point `from`. `button`: 0 = left (the default), 2 = right.
 */
function drag(target, dx, dy, from, button) {
    button = button || 0;
    const stage = w.Monitor3D.stage();
    // synthetic pointers can't be captured; OrbitControls only needs the events
    stage.setPointerCapture = stage.releasePointerCapture = () => {};
    const r = target.getBoundingClientRect();
    const fire = (el, type, x, y) => el.dispatchEvent(new w.PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true,
        button, buttons: type === "pointerup" ? 0 : button === 2 ? 2 : 1, clientX: x, clientY: y,
    }));
    const x = from ? from.x : r.left + 5, y = from ? from.y : r.top + 5;
    fire(target, "pointerdown", x, y);
    fire(w.document, "pointermove", x + dx / 2, y + dy / 2);
    fire(w.document, "pointermove", x + dx, y + dy);
    fire(w.document, "pointerup", x + dx, y + dy);
}

/** Clicks a language button (en/pt/es) and waits for the terminal to reboot in it. */
async function switchLang(code) {
    w.document.querySelector("#lang-switch [data-lang='" + code + "']").click();
    eq(w.I18n.lang, code);
    await waitFor(() => w.Terminal.isActive, 20000, "reboot in " + code);
}

/** Fresh terminal: prompt in /home/emerson, empty screen, input and history. */
function reset() {
    const T = w.Terminal;
    T.history = [];
    T.historyIndex = -1;
    T.historyDraft = "";
    T.path = ["home", "emerson"];
    w.$("#console").html("");
    w.Keyboard.reset(); // no key left down, locks as the computer starts with
    w.Mouse.reset(); // in the middle of its pad, and no arrow on the screen yet
    w.Turntable.reset(); // the record player off, its arm on its rest, the record still
    w.Guitar.reset(); // the guitar's strings still and silent
    w.Medal.reset(); // the medal hanging straight and still
    w.Pennants.reset(); // and so the pennants on the door
    w.Drive.reset(); // the tray of the tower's CD-ROM drive shut, the drive idle
    w.Drawers.reset(); // the desk's drawers shut
    w.Stuff.reset(); // what lies in them where it lay at first, with nothing written on it
    w.Plugs.reset(); // the power cords of the computer and the monitor in their sockets
    w.Lid.reset(); // the record player's dust cover open
    w.Blind.reset(); // the window's blind down, its slats open
    w.Lamp.reset(); // the ceiling lamp on
    if (w.Monitor3D.foliage) w.Monitor3D.calm(); // and every leaf where it grew
    // and its loudspeaker as it was before it ever sounded, with nothing real behind it
    const heard = sound = { made: [], asked: [], get: sound ? sound.get : w.Speaker.get };
    Object.assign(w.Speaker, {
        ctx: null, out: null, noise: null, thump: null, side: null, voice: null, asked: false,
        Context: function () {
            const ctx = new FakeAudio();
            heard.made.push(ctx);
            return ctx;
        },
        get: (url, done) => heard.asked.push({ url, done })
    });
    Object.assign(w.Guitar, { tones: [], voices: [] }); // (its tones were made for the context that is gone)
    w.Medal.clink = w.Medal.clack = null; // (and so were the medal's knocks)
    T.init();
    // camera back to the three-quarter view, where everything on the desk can be seen and clicked
    // (the page itself starts in the front view: see `start`)
    if (w.Monitor3D.enabled) w.Monitor3D.setView("free");
}

// ------------------------------------------------------------------- runner

async function runTests() {
    const summary = document.getElementById("summary");
    const grep = (new URLSearchParams(location.search).get("grep") || "").toLowerCase();
    // ?shard=2/5: only the second fifth of the tests (every 5th one), to run the suite in several browsers at once
    const [shard, shards] = (new URLSearchParams(location.search).get("shard") || "1/1").split("/").map(Number);
    const report = [];
    let passed = 0;
    let failed = 0;

    try {
        await waitFor(() => frame.contentWindow && frame.contentWindow.Terminal && frame.contentWindow.Typer, 20000, "site scripts");
        w = frame.contentWindow;
        w.Typer.speed = 1e6; // skip the typing animation
        // The 3D monitor (monitor3d.js) loads after the page: wait until it is on (or has fallen back to CSS)
        await waitFor(() => w.Monitor3D && w.Monitor3D.ready, 20000, "3D monitor");
        w.Monitor3D.animate = false; // camera moves are driven by requestAnimationFrame: jump instead
        if (w.Monitor3D.enabled) {
            start = {
                view: w.Monitor3D.view,
                pose: w.Monitor3D.pose(),
                pressed: [...w.document.querySelectorAll("#view-menu .view-btn[aria-pressed='true']")].map((b) => b.getAttribute("data-view")),
                steams: w.Monitor3D.steams
            };
        }
        // nothing draws by itself during the tests: the steam over the mug only moves when a test says so
        w.Monitor3D.steams = false;
        // CSS transitions never advance in headless Chrome with virtual time; make styles apply instantly
        const noTransitions = w.document.createElement("style");
        noTransitions.textContent = "*, *::before, *::after { transition: none !important; }";
        w.document.head.appendChild(noTransitions);
        await waitFor(() => w.Terminal.isActive, 20000, "boot to finish");

        for (const [n, t] of tests.entries()) {
            if (n % shards !== shard - 1) continue;
            if (grep && !t.name.toLowerCase().includes(grep)) continue;
            summary.textContent = "running: " + t.name;
            try {
                // Let the page's own tasks run between tests: dozens of WebGL frames drawn
                // in one long task leave the iframe's timers stuck under virtual time
                await sleep(0);
                if (t.reset) reset();
                await t.fn();
                passed++;
                report.push("<span class='pass'>✓ " + escapeHtml(t.name) + "</span>");
            } catch (err) {
                failed++;
                report.push("<span class='fail'>✗ " + escapeHtml(t.name) + "\n    " + escapeHtml(err && err.message || String(err)) + "</span>");
            }
        }
        try {
            w.localStorage.removeItem(w.I18n.STORAGE_KEY); // don't leave the tests' language choice behind
        } catch (e) {}
        report.push("", passed + " passed, " + failed + " failed");
        summary.dataset.status = failed || !passed ? "fail" : "pass";
        if (!passed && !failed) report.push("no tests matched " + JSON.stringify(grep));
    } catch (err) {
        report.push("<span class='fail'>harness error: " + escapeHtml(err && err.message || String(err)) + "</span>");
        summary.dataset.status = "error";
    }
    summary.innerHTML = report.join("\n");
}

function escapeHtml(s) {
    const d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
}
